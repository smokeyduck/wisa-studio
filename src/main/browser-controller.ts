import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { shell } from "electron";
import type { BrowserCommand, BrowserContent, BrowserState } from "../shared/browser";
import { BrowserDriver, type BrowserDriverApi } from "./browser-driver";
import { discoverNeoEndpoint } from "./browser-preferences";
import { detectNeoBrowser, provisionNeoBrowser } from "./browser-provision";

export interface BrowserControllerServices {
	detect(data: string, managedLinux: boolean): string | null;
	provision(data: string, signal: AbortSignal, updateOnly: boolean): Promise<string>;
	discover(): Promise<string | null>;
	connect(endpoint: string, signal: AbortSignal, onClosed: () => void): Promise<BrowserDriverApi>;
	open(executable: string): Promise<void>;
}
const productionServices: BrowserControllerServices = {
	detect: (data, managedLinux) => detectNeoBrowser(data, undefined, undefined, undefined, managedLinux),
	provision: provisionNeoBrowser,
	discover: discoverNeoEndpoint,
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

export class BrowserController {
	#driver: BrowserDriverApi | undefined;
	#endpoint = "";
	#paused = false;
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
	) {}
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
		driver = await this.services.connect(endpoint, signal, () => {
			closed = true;
			if (!driver || this.#driver !== driver) return;
			this.#driver = undefined;
			this.#endpoint = "";
			this.#status = "ready";
			this.#publish();
		});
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
		const running = await this.services.discover();
		const attempt = (endpoint: string, deadline: AbortSignal) =>
			this.#connect(endpoint, AbortSignal.any([deadline, AbortSignal.timeout(2_000)]), epoch);
		if (running) {
			try {
				return await attempt(running, signal);
			} catch {
				signal.throwIfAborted();
			}
		}
		const executable = this.#executable();
		signal.throwIfAborted();
		await this.services.open(executable);
		const deadline = AbortSignal.any([signal, AbortSignal.timeout(20_000)]);
		try {
			while (!deadline.aborted) {
				const endpoint = await this.services.discover();
				if (endpoint) {
					try {
						return await attempt(endpoint, deadline);
					} catch {
						deadline.throwIfAborted();
					}
				}
				await delay(300, undefined, { signal: deadline });
			}
		} catch (error) {
			if (!deadline.aborted) throw error;
		}
		signal.throwIfAborted();
		throw new Error(
			"BrowserOS neo MCP did not start. Open BrowserOS from Wisa's title bar and check that its browser finished starting.",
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
						const executable = this.#executable();
						if (!this.#disposed) await this.services.open(executable);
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
							if (epoch === this.#epoch && !this.#disposed) this.#paused = false;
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
	async call(args: Record<string, unknown>, signal?: AbortSignal): Promise<BrowserContent[]> {
		if (args.action === "pause") {
			await this.command({ action: "pause" });
			return [
				{
					type: "text",
					text: "Browser paused. Continue in BrowserOS, then click Resume Agent in Wisa's title bar.",
				},
			];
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
			if (this.#disposed || this.#paused || epoch !== this.#epoch)
				throw new Error("Browser is paused or closed. Only the user can Resume Agent in Wisa's title bar.");
			signal?.throwIfAborted();
			const active = new AbortController();
			this.#active = active;
			const cancel = () => active.abort();
			signal?.addEventListener("abort", cancel, { once: true });
			const { promise: cancelled, reject } = Promise.withResolvers<never>();
			active.signal.addEventListener(
				"abort",
				() => reject(new Error("Browser action cancelled; inspect fresh state before continuing.")),
				{ once: true },
			);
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
						if (!tool) throw new Error("Unknown BrowserOS tool. List names with action=tools.");
						return [{ type: "text", text: JSON.stringify(tool) }];
					}
					return driver.call(args.tool as string, args.arguments as Record<string, unknown>, active.signal);
				};
				return await Promise.race([operation(), cancelled]);
			} catch (error) {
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
		clearInterval(this.#maintenance);
		this.#interrupt();
		const install = this.#install;
		install?.abort.abort();
		await Promise.all([this.#disconnect(), install?.result.catch(() => {})]);
	}
}
