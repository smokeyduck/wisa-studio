import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { shell } from "electron";
import { type BrowserCommand, type BrowserContent, type BrowserState, isBrowserHandoff } from "../shared/browser";
import {
	BrowserDriver,
	type BrowserDriverApi,
	BrowserHandshakeError,
	type BrowserTaskSession,
	BrowserToolError,
} from "./browser-driver";
import { discoverNeoEndpoints } from "./browser-preferences";
import { detectNeoBrowser, provisionNeoBrowser } from "./browser-provision";

export interface BrowserControllerServices {
	detect(data: string, managedLinux: boolean): string | null;
	provision(data: string, signal: AbortSignal, updateOnly: boolean): Promise<string>;
	discover(): Promise<string[]>;
	connect(
		endpoint: string,
		signal: AbortSignal,
		onClosed: () => void,
		task: BrowserTaskSession,
	): Promise<BrowserDriverApi>;
	open(executable: string): Promise<void>;
}
const productionServices: BrowserControllerServices = {
	detect: (data, managedLinux) => detectNeoBrowser(data, undefined, undefined, undefined, managedLinux),
	provision: provisionNeoBrowser,
	discover: discoverNeoEndpoints,
	connect: BrowserDriver.connect,
	async open(executable) {
		if (process.platform === "darwin") {
			const error = await shell.openPath(executable);
			if (error) throw new Error(error);
			return;
		}
		const { promise, resolve, reject } = Promise.withResolvers<void>();
		const args = executable.endsWith(".AppImage") ? ["--appimage-extract-and-run"] : [];
		const child = spawn(executable, args, { detached: true, stdio: "ignore", env: browserEnvironment() });
		child.once("error", reject);
		child.once("spawn", () => {
			child.unref();
			resolve();
		});
		await promise;
	},
};
function browserEnvironment(): NodeJS.ProcessEnv {
	const env: NodeJS.ProcessEnv = {};
	for (const key of [
		"PATH",
		"HOME",
		"USERPROFILE",
		"APPDATA",
		"LOCALAPPDATA",
		"PROGRAMFILES",
		"ProgramFiles",
		"PROGRAMFILES(X86)",
		"ProgramFiles(x86)",
		"SystemRoot",
		"SYSTEMROOT",
		"WINDIR",
		"COMSPEC",
		"TEMP",
		"TMP",
		"TMPDIR",
		"DISPLAY",
		"WAYLAND_DISPLAY",
		"XAUTHORITY",
		"XDG_RUNTIME_DIR",
		"XDG_CONFIG_HOME",
		"XDG_DATA_HOME",
		"DBUS_SESSION_BUS_ADDRESS",
		"LANG",
		"LC_ALL",
		"LC_CTYPE",
		"BROWSERCLAW_DIR",
	])
		if (process.env[key] !== undefined) env[key] = process.env[key];
	return env;
}

const INSTALL_REQUIRED = "BrowserOS neo is not installed. Ask the user to install it in Wisa Settings → Updates.";
// A native initialize + tools/list can take longer than a loopback TCP probe.
const MCP_HANDSHAKE_MS = 12_000;
const BROWSER_STARTUP_MS = 35_000;

interface BrowserLaunchState {
	opening?: Promise<void>;
	waitUntil?: number;
}

export class BrowserController {
	#driver: BrowserDriverApi | undefined;
	#endpoint = "";
	#task: BrowserTaskSession = {};
	#paused = false;
	#handoff: { resume: () => void; cancel: () => void } | undefined;
	#disposed = false;
	#epoch = 0;
	#active: AbortController | undefined;
	#install: { abort: AbortController; result: Promise<string>; firstInstall: boolean } | undefined;
	#maintenance: ReturnType<typeof setInterval> | undefined;
	#tail: Promise<unknown> = Promise.resolve();
	#commands: Promise<unknown> = Promise.resolve();
	#status: BrowserState["status"] = "ready";
	#error: string | null = null;
	constructor(
		private readonly data: string,
		private readonly onChanged?: (state: BrowserState) => void,
		private readonly services: BrowserControllerServices = productionServices,
		private readonly provisionEnabled = false,
		private readonly launch: BrowserLaunchState = {},
	) {}
	createSession(onChanged: (state: BrowserState) => void): BrowserController {
		return new BrowserController(this.data, onChanged, this.services, this.provisionEnabled, this.launch);
	}

	#open(executable: string, explicit = false): Promise<void> {
		if (this.launch.opening) return this.launch.opening;
		// Native launch can return before BrowserOS publishes MCP. Other Agents
		// poll for their own connection without launching the same app again.
		if (!explicit && performance.now() < (this.launch.waitUntil ?? 0)) return Promise.resolve();
		this.launch.opening = this.services
			.open(executable)
			.then(() => {
				this.launch.waitUntil = performance.now() + BROWSER_STARTUP_MS;
			})
			.finally(() => {
				this.launch.opening = undefined;
			});
		return this.launch.opening;
	}
	getState(): BrowserState {
		const status = this.#install?.firstInstall
			? "installing"
			: this.#status === "starting"
				? "starting"
				: this.#paused
					? "paused"
					: this.#status;
		const installed = Boolean(this.#driver || this.#detect());
		return {
			status: status === "ready" && !installed ? "missing" : status,
			installed,
			engine: this.#driver ? "browseros" : null,
			version: this.#driver?.version ?? null,
			error: this.#error,
			endpoint: this.#endpoint,
		};
	}
	#publish(): BrowserState {
		const state = this.getState();
		if (!this.#disposed) this.onChanged?.(state);
		return state;
	}
	startMaintenance(): void {
		if (!this.provisionEnabled || this.#disposed || this.#maintenance) return;
		const check = () => {
			if (!this.services.detect(this.data, true)?.endsWith(".AppImage")) return;
			void this.#provision(true).catch(error => {
				if (!this.#disposed) console.warn("[BrowserOS neo] Automatic update failed:", error);
			});
		};
		check();
		this.#maintenance = setInterval(check, 6 * 60 * 60_000).unref();
	}

	#detect(): string | null {
		return this.provisionEnabled
			? (this.services.detect(this.data, true) ?? this.services.detect(this.data, false))
			: this.services.detect(this.data, false);
	}

	#executable(): string {
		const installed = this.#detect();
		if (!installed) throw new Error(INSTALL_REQUIRED);
		return installed;
	}

	#provision(updateOnly: boolean): Promise<string> {
		const installed = this.#detect();
		if (!updateOnly && installed) return Promise.resolve(installed);
		if (this.#install) return this.#install.result;
		if (!this.provisionEnabled) return Promise.reject(new Error(INSTALL_REQUIRED));
		const abort = new AbortController();
		if (!updateOnly) this.#error = null;
		const result = this.services.provision(this.data, abort.signal, updateOnly).finally(() => {
			this.#install = undefined;
		});
		this.#install = { abort, result, firstInstall: !updateOnly };
		if (!updateOnly) this.#publish();
		return result;
	}
	async #disconnect(): Promise<void> {
		const driver = this.#driver;
		this.#driver = undefined;
		this.#endpoint = "";
		await driver?.close();
	}
	#interrupt(): void {
		this.#paused = true;
		this.#epoch++;
		if (this.#status === "starting") this.#status = "ready";
		this.#active?.abort();
		this.#publish();
	}
	async #connect(endpoint: string, signal: AbortSignal, epoch: number): Promise<BrowserDriverApi> {
		let closed = false;
		let driver: BrowserDriverApi | undefined;
		driver = await this.services.connect(
			endpoint,
			signal,
			() => {
				closed = true;
				if (!driver || this.#driver !== driver) return;
				this.#driver = undefined;
				this.#endpoint = "";
				this.#status = "ready";
				this.#publish();
			},
			this.#task,
		);
		if (closed || signal.aborted || epoch !== this.#epoch || this.#disposed) {
			await driver.close();
			throw new Error("Browser connection cancelled or closed.");
		}
		this.#driver = driver;
		this.#endpoint = endpoint;
		this.#status = "connected";
		this.#publish();
		return driver;
	}
	async #ensure(signal: AbortSignal, epoch: number): Promise<BrowserDriverApi> {
		if (this.#driver) return this.#driver;
		this.#status = "starting";
		this.#error = null;
		this.#publish();
		const deadline = AbortSignal.any([signal, AbortSignal.timeout(BROWSER_STARTUP_MS)]);
		let detail = "BrowserOS neo did not publish its local MCP endpoint after launch.";
		const connectPublished = async () => {
			const endpoints = await this.services.discover();
			deadline.throwIfAborted();
			for (const endpoint of endpoints) {
				try {
					const handshake = AbortSignal.any([deadline, AbortSignal.timeout(MCP_HANDSHAKE_MS)]);
					return await this.#connect(endpoint, handshake, epoch);
				} catch (error) {
					detail = error instanceof BrowserHandshakeError ? error.message : "BrowserOS neo MCP connection failed.";
					deadline.throwIfAborted();
				}
			}
		};
		try {
			const running = await connectPublished();
			if (running) return running;
			deadline.throwIfAborted();
			await this.#open(this.#executable());
			while (!deadline.aborted) {
				const driver = await connectPublished();
				if (driver) return driver;
				await delay(300, undefined, { signal: deadline });
			}
		} catch (error) {
			if (!deadline.aborted) throw error;
		}
		signal.throwIfAborted();
		throw new Error(`${detail} Check the MCP page in BrowserOS neo, then try again.`);
	}
	command(command: BrowserCommand): Promise<BrowserState> {
		if (this.#disposed) return Promise.reject(new Error("Browser host has closed."));
		if (command.action === "pause") this.#interrupt();
		const epoch = this.#epoch;
		const run = async () => {
			try {
				if (this.#disposed) throw new Error("Browser host has closed.");
				switch (command.action) {
					case "install":
						await this.#provision(false);
						if (this.#status === "error") this.#status = "ready";
						break;
					case "open": {
						const executable = this.#executable();
						if (!this.#disposed) await this.#open(executable, true);
						if (this.#status === "error") this.#status = "ready";
						break;
					}
					case "pause":
						await this.#disconnect();
						break;
					case "resume": {
						if (!this.#paused || epoch !== this.#epoch) break;
						const active = new AbortController();
						this.#active = active;
						try {
							await this.#ensure(active.signal, epoch);
							if (epoch === this.#epoch && !this.#disposed) {
								this.#paused = false;
								this.#handoff?.resume();
							}
						} finally {
							if (this.#active === active) this.#active = undefined;
						}
						break;
					}
				}
				this.#error = null;
			} catch (error) {
				this.#error = error instanceof Error ? error.message : String(error);
				this.#status = "error";
			}
			return this.#publish();
		};
		const result = this.#commands.then(run);
		this.#commands = result.catch(() => {});
		return result;
	}
	async #waitForResume(signal?: AbortSignal): Promise<BrowserContent[]> {
		signal?.throwIfAborted();
		if (this.#disposed) throw new Error("Browser host has closed.");
		if (this.#paused || this.#handoff)
			throw new BrowserToolError("Browser is paused. Only the user can Resume Agent in Wisa's title bar.");
		const { promise, resolve, reject } = Promise.withResolvers<void>();
		const cancel = () => reject(new Error("Browser handoff cancelled."));
		this.#handoff = { resume: resolve, cancel };
		signal?.addEventListener("abort", cancel, { once: true });
		try {
			// Keep Core's original host-tool request open without blocking the browser command queue.
			await Promise.all([this.command({ action: "pause" }), promise]);
			signal?.throwIfAborted();
			return [
				{
					type: "text",
					text: "The user clicked Resume Agent and BrowserOS reconnected. Inspect the current tabs and a fresh snapshot, then continue the original task. This is not approval to submit or take another consequential action.",
				},
			];
		} finally {
			signal?.removeEventListener("abort", cancel);
			this.#handoff = undefined;
		}
	}

	async call(args: Record<string, unknown>, signal?: AbortSignal): Promise<BrowserContent[]> {
		if (args.action === "pause") {
			if (!isBrowserHandoff(args)) {
				throw new BrowserToolError(
					"Pausing requires a specific human handoff reason. Keep working without pausing for routine errors, slow pages, or between steps.",
				);
			}
			return this.#waitForResume(signal);
		}
		if (
			!["tools", "call"].includes(String(args.action)) ||
			!Object.keys(args).every(key => ["action", "tool", "arguments"].includes(key)) ||
			(args.action === "tools" && args.tool !== undefined && (typeof args.tool !== "string" || !args.tool)) ||
			(args.action === "call" &&
				(typeof args.tool !== "string" ||
					!args.tool ||
					!args.arguments ||
					typeof args.arguments !== "object" ||
					Array.isArray(args.arguments)))
		)
			throw new Error(
				"Use action=tools to list names or inspect one tool, then action=call with tool and arguments.",
			);
		const epoch = this.#epoch;
		const run = async (): Promise<BrowserContent[]> => {
			if (this.#disposed) throw new Error("Browser host has closed.");
			if (this.#paused) throw new Error("Browser is paused. Only the user can Resume Agent in Wisa's title bar.");
			if (epoch !== this.#epoch) throw new Error("Browser access changed. Inspect fresh state before continuing.");
			signal?.throwIfAborted();
			const active = new AbortController();
			this.#active = active;
			const cancel = () => active.abort();
			signal?.addEventListener("abort", cancel, { once: true });
			const { promise: cancelled, reject } = Promise.withResolvers<never>();
			active.signal.addEventListener("abort", () => reject(active.signal.reason), { once: true });
			try {
				const operation = async (): Promise<BrowserContent[]> => {
					const driver = await this.#ensure(active.signal, epoch);
					active.signal.throwIfAborted();
					if (args.action === "tools") {
						const tools = await driver.tools(active.signal);
						if (args.tool === undefined) {
							return [{ type: "text", text: JSON.stringify({ tools: tools.map(tool => tool.name) }) }];
						}
						const tool = tools.find(tool => tool.name === args.tool);
						if (!tool) throw new BrowserToolError("Unknown BrowserOS tool. List names with action=tools.");
						return [{ type: "text", text: JSON.stringify(tool) }];
					}
					return driver.call(args.tool as string, args.arguments as Record<string, unknown>, active.signal);
				};
				return await Promise.race([operation(), cancelled]);
			} catch (error) {
				if (active.signal.aborted) {
					// MCP cancels the request; user Pause and disposal own transport teardown.
					if (this.#status === "starting") {
						this.#status = "ready";
						this.#publish();
					}
					throw new Error("Browser action cancelled; inspect fresh state before continuing.");
				}
				// A rejected tool request does not invalidate the MCP session or its tab ownership.
				if (error instanceof BrowserToolError) throw error;
				await this.#disconnect();
				this.#status = "error";
				this.#error = error instanceof Error ? error.message : String(error);
				this.#publish();
				throw error;
			} finally {
				signal?.removeEventListener("abort", cancel);
				if (this.#active === active) this.#active = undefined;
			}
		};
		const result = this.#tail.then(run);
		this.#tail = result.catch(() => {});
		return result;
	}
	async dispose(): Promise<void> {
		this.#disposed = true;
		this.#handoff?.cancel();
		clearInterval(this.#maintenance);
		this.#interrupt();
		const install = this.#install;
		install?.abort.abort();
		await Promise.all([this.#disconnect(), install?.result.catch(() => {})]);
	}
}
