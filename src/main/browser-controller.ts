import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import type { Tool } from "@modelcontextprotocol/sdk/types.js";
import { shell } from "electron";
import { type BrowserCommand, type BrowserContent, type BrowserState, isBrowserHandoff } from "../shared/browser";
import {
	BrowserDriver,
	type BrowserDriverApi,
	BrowserHandshakeError,
	type BrowserTaskSession,
	BrowserToolError,
	BrowserUnavailableError,
} from "./browser-driver";
import { discoverNeoEndpoints } from "./browser-preferences";
import { neoBrowserExecutables, provisionNeoBrowser } from "./browser-provision";

export interface BrowserControllerServices {
	executables(data: string, preferManaged: boolean): string[];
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
	executables: (data, preferManaged) => neoBrowserExecutables(data, undefined, undefined, undefined, preferManaged),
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

const INSTALL_REQUIRED = "BrowserOS neo is not installed. Ask the user to install it in WISA Settings → Updates.";
// A native initialize + tools/list can take longer than a loopback TCP probe.
const MCP_HANDSHAKE_MS = 12_000;
const BROWSER_STARTUP_MS = 35_000;
const ALTERNATE_INSTALL_MS = 16_000;
const OPEN_REQUEST_MS = 8_000;

interface BrowserLaunchState {
	opening?: Promise<boolean>;
	burst?: { until: number; attempted: Set<string>; nextAt: number };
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

	async #open(executables: string[], signal?: AbortSignal): Promise<void> {
		if (!executables.length) throw new BrowserUnavailableError(INSTALL_REQUIRED);
		if (!signal && !this.launch.opening) this.launch.burst = undefined;
		while (true) {
			signal?.throwIfAborted();
			if (this.launch.opening) {
				if (await this.launch.opening) return;
				continue;
			}
			const now = performance.now();
			let burst = this.launch.burst;
			if (!burst || now >= burst.until) {
				burst = { until: now + BROWSER_STARTUP_MS, attempted: new Set(), nextAt: 0 };
				this.launch.burst = burst;
			}
			if (now < burst.nextAt) return;
			const executable = executables.find(file => !burst.attempted.has(file));
			if (!executable) {
				if (burst.nextAt) return; // A launched copy may still publish its endpoint.
				throw new BrowserUnavailableError(
					"BrowserOS neo could not start from any detected installation. Open it directly to check the OS error.",
				);
			}
			burst.attempted.add(executable);
			const launch = burst;
			const timer = new AbortController();
			this.launch.opening = Promise.race([
				this.services.open(executable).then(
					() => true,
					() => false,
				),
				delay(OPEN_REQUEST_MS, false, { signal: timer.signal, ref: false }),
			])
				.then(opened => {
					if (opened) launch.nextAt = performance.now() + ALTERNATE_INSTALL_MS;
					return opened;
				})
				.finally(() => {
					timer.abort();
					this.launch.opening = undefined;
				});
			// Other Agents can share this launch without inheriting this request's cancellation.
			if (await this.launch.opening) return;
		}
	}
	getState(): BrowserState {
		const status = this.#install?.firstInstall
			? "installing"
			: this.#status === "starting"
				? "starting"
				: this.#paused
					? "paused"
					: this.#status;
		const installed = Boolean(this.#driver || this.#executables()[0]);
		return {
			status: status === "ready" && !installed ? "missing" : status,
			installed,
			engine: this.#driver ? "browseros" : null,
			version: this.#driver?.version ?? null,
			error: this.#error,
			endpoint: this.#driver ? this.#endpoint : "",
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
			if (!this.#executables()[0]?.endsWith(".AppImage")) return;
			void this.#provision(true).catch(error => {
				if (!this.#disposed) console.warn("[BrowserOS neo] Automatic update failed:", error);
			});
		};
		check();
		this.#maintenance = setInterval(check, 6 * 60 * 60_000).unref();
	}

	#executables(): string[] {
		return this.services.executables(this.data, this.provisionEnabled);
	}

	#provision(updateOnly: boolean): Promise<string> {
		const installed = this.#executables()[0];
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
		await driver?.close();
	}
	#interrupt(): void {
		this.#paused = true;
		this.#epoch++;
		if (this.#status === "starting") this.#status = "ready";
		this.#active?.abort();
		this.#publish();
	}
	async #connect(
		endpoint: string,
		signal: AbortSignal,
		epoch: number,
		stopOtherAttempts: AbortController,
	): Promise<BrowserDriverApi> {
		let closed = false;
		let driver: BrowserDriverApi | undefined;
		driver = await this.services.connect(
			endpoint,
			signal,
			() => {
				closed = true;
				if (!driver || this.#driver !== driver) return;
				this.#driver = undefined;
				this.#status = "ready";
				this.#publish();
			},
			this.#task,
		);
		if (closed || signal.aborted || epoch !== this.#epoch || this.#disposed) {
			await driver.close();
			throw new Error("Browser connection cancelled or closed.");
		}
		stopOtherAttempts.abort();
		if (this.#endpoint && this.#endpoint !== endpoint) this.#task.handle = undefined;
		this.#driver = driver;
		this.#endpoint = endpoint;
		this.#status = "connected";
		this.#publish();
		return driver;
	}
	async #ensure(signal: AbortSignal, epoch: number): Promise<BrowserDriverApi> {
		signal.throwIfAborted();
		if (this.#driver) return this.#driver;
		this.#status = "starting";
		this.#error = null;
		this.#publish();
		let detail: string | undefined;
		const connectPublished = async (budget: AbortSignal) => {
			let endpoints = await this.services.discover();
			budget.throwIfAborted();
			if (!endpoints.length) return;
			detail ??= "BrowserOS neo did not complete its MCP handshake.";
			const connect = (candidates: string[]) => {
				const stop = new AbortController();
				const handshake = AbortSignal.any([budget, stop.signal, AbortSignal.timeout(MCP_HANDSHAKE_MS)]);
				return Promise.any(candidates.map(endpoint => this.#connect(endpoint, handshake, epoch, stop)));
			};
			// Keep the Agent's task on its last connected endpoint if it is still published and working.
			const preferred = this.#endpoint;
			if (endpoints.length > 1 && endpoints.includes(preferred)) {
				try {
					return await connect([preferred]);
				} catch {
					budget.throwIfAborted();
					endpoints = endpoints.filter(endpoint => endpoint !== preferred);
				}
			}
			// A stale endpoint can accept TCP and hang at initialize; it must not hold up the live one.
			try {
				return await connect(endpoints);
			} catch (error) {
				budget.throwIfAborted();
				const errors: unknown[] = error instanceof AggregateError ? error.errors : [error];
				const failure = errors.find(candidate => candidate instanceof BrowserHandshakeError);
				detail =
					failure instanceof BrowserHandshakeError ? failure.message : "BrowserOS neo MCP connection failed.";
			}
		};
		const running = await connectPublished(signal);
		if (running) return running;
		const executables = this.#executables();
		if (!executables.length) {
			throw new BrowserUnavailableError(detail ? `${detail} ${INSTALL_REQUIRED}` : INSTALL_REQUIRED);
		}
		const deadline = AbortSignal.any([signal, AbortSignal.timeout(BROWSER_STARTUP_MS)]);
		let interval = 200;
		try {
			while (!deadline.aborted) {
				await this.#open(executables, deadline);
				const driver = await connectPublished(deadline);
				if (driver) return driver;
				await delay(interval, undefined, { signal: deadline });
				interval = Math.min(1000, interval * 2);
			}
		} catch (error) {
			if (!deadline.aborted) throw error;
		}
		signal.throwIfAborted();
		throw new BrowserUnavailableError(
			`${detail ?? "BrowserOS neo did not publish its local MCP endpoint after launch."} Check the MCP page in BrowserOS neo, then try again.`,
		);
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
						await this.#open(this.#executables());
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
			throw new BrowserToolError("Browser is paused. Only the user can Resume Agent in WISA's title bar.");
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
			if (this.#paused) throw new Error("Browser is paused. Only the user can Resume Agent in WISA's title bar.");
			if (epoch !== this.#epoch) throw new Error("Browser access changed. Inspect fresh state before continuing.");
			signal?.throwIfAborted();
			const active = new AbortController();
			this.#active = active;
			const cancel = () => active.abort();
			signal?.addEventListener("abort", cancel, { once: true });
			const { promise: cancelled, reject } = Promise.withResolvers<never>();
			active.signal.addEventListener("abort", () => reject(active.signal.reason), { once: true });
			let dispatched = false;
			try {
				const operation = async (): Promise<BrowserContent[]> => {
					const previousEndpoint = this.#endpoint;
					let driver = await this.#ensure(active.signal, epoch);
					active.signal.throwIfAborted();
					if (args.action === "tools") {
						let tools: Tool[];
						try {
							tools = await driver.tools(active.signal);
						} catch (error) {
							active.signal.throwIfAborted();
							if (error instanceof BrowserToolError) throw error;
							await this.#disconnect();
							driver = await this.#ensure(active.signal, epoch);
							tools = await driver.tools(active.signal);
						}
						if (args.tool === undefined) {
							return [{ type: "text", text: JSON.stringify({ tools: tools.map(tool => tool.name) }) }];
						}
						const tool = tools.find(tool => tool.name === args.tool);
						if (!tool) throw new BrowserToolError("Unknown BrowserOS tool. List names with action=tools.");
						return [{ type: "text", text: JSON.stringify(tool) }];
					}
					if (previousEndpoint && previousEndpoint !== this.#endpoint) {
						throw new BrowserToolError(
							"BrowserOS neo reconnected to a different endpoint. No tool call was sent. List tools and inspect this Agent's tabs and a fresh snapshot before continuing.",
						);
					}
					dispatched = true;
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
				const detail = error instanceof Error ? error.message : String(error);
				this.#error = dispatched ? "BrowserOS neo lost the result of a tool call." : detail;
				this.#publish();
				if (dispatched) {
					throw new Error(
						"BrowserOS neo lost the tool result. Its outcome is unknown. Do not replay the call; reconnect with action=tools and inspect this Agent's tabs and a fresh snapshot.",
						{ cause: error },
					);
				}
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
