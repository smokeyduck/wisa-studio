import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BrowserContent } from "../shared/browser";
import { BrowserController, type BrowserControllerServices } from "./browser-controller";
import { BrowserHandshakeError, BrowserToolError, BrowserUnavailableError } from "./browser-driver";
import { browserEndpoint, discoverNeoEndpoints } from "./browser-preferences";

vi.mock("electron", () => ({ shell: { openPath: vi.fn() } }));
const directories: string[] = [];
const endpoint = "http://127.0.0.1:19200/mcp";
const executable = "/Applications/BrowserOS neo.app";
afterEach(() => {
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
	for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true });
});
function fixture({ installed = true, running = true, provisionEnabled = false } = {}) {
	const data = mkdtempSync(join(tmpdir(), "wisa-native-browser-"));
	directories.push(data);
	const tools = [
		{ name: "snapshot", inputSchema: { type: "object" as const, properties: { page: { type: "number" } } } },
	];
	const driver = {
		version: "vendor-version",
		tools: vi.fn(async () => tools),
		call: vi.fn(
			async (_name: string, _args: Record<string, unknown>, _signal?: AbortSignal): Promise<BrowserContent[]> => [
				{ type: "image", data: "cG5n", mimeType: "image/png" },
			],
		),
		close: vi.fn(async () => {}),
	};
	const services = {
		executables: vi.fn<BrowserControllerServices["executables"]>(() => (installed ? [executable] : [])),
		provision: vi.fn<BrowserControllerServices["provision"]>(async () => executable),
		discover: vi.fn<BrowserControllerServices["discover"]>(async () => (running ? [endpoint] : [])),
		connect: vi.fn<BrowserControllerServices["connect"]>(async () => driver),
		open: vi.fn<BrowserControllerServices["open"]>(async () => {}),
	};
	const controller = new BrowserController(data, undefined, services, provisionEnabled);
	return { data, tools, driver, services, controller };
}
describe("BrowserOS native MCP host", () => {
	it("only installs on the explicit command and leaves opening the browser to a later action", async () => {
		const { controller, services } = fixture({ installed: false, running: false, provisionEnabled: true });
		const downloaded = Promise.withResolvers<string>();
		services.provision.mockReturnValueOnce(downloaded.promise);
		controller.startMaintenance();
		await expect(controller.call({ action: "tools" })).rejects.toThrow("Settings → Updates");
		await expect(controller.command({ action: "open" })).resolves.toMatchObject({ installed: false });
		expect(services.provision).not.toHaveBeenCalled();
		expect(services.open).not.toHaveBeenCalled();
		const install = controller.command({ action: "install" });
		const duplicate = controller.command({ action: "install" });
		await vi.waitFor(() => expect(controller.getState().status).toBe("installing"));
		services.executables.mockReturnValue([executable]);
		downloaded.resolve(executable);
		await expect(install).resolves.toMatchObject({ status: "ready", installed: true });
		await duplicate;
		expect(services.provision).toHaveBeenCalledExactlyOnceWith(expect.any(String), expect.any(AbortSignal), false);
		expect(services.open).not.toHaveBeenCalled();
		expect(services.connect).not.toHaveBeenCalled();
		await controller.dispose();
	});
	it("does not auto-install in an isolated test profile", async () => {
		const { controller, services } = fixture({ installed: false, running: false });
		controller.startMaintenance();
		expect(controller.getState()).toMatchObject({ status: "missing", endpoint: "" });
		await expect(controller.call({ action: "tools" })).rejects.toThrow("not installed");
		await expect(controller.command({ action: "install" })).resolves.toMatchObject({ installed: false });
		expect(services.provision).not.toHaveBeenCalled();
		expect(services.connect).not.toHaveBeenCalled();
		expect(services.open).not.toHaveBeenCalled();
		await controller.dispose();
	});
	it("opens existing neo without installing, pausing, or changing the Agent connection", async () => {
		const { controller, services, tools } = fixture();
		expect((await controller.command({ action: "open" })).status).toBe("ready");
		expect(services.open).toHaveBeenCalledWith(executable);
		expect(services.provision).not.toHaveBeenCalled();
		expect(services.connect).not.toHaveBeenCalled();
		expect(await controller.call({ action: "tools", tool: "snapshot" })).toEqual([
			{ type: "text", text: JSON.stringify(tools[0]) },
		]);
		expect((await controller.command({ action: "open" })).status).toBe("connected");
		expect(services.connect).toHaveBeenCalledOnce();
		await controller.dispose();
	});
	it("checks for an update in the background without blocking browser use or restarting it", async () => {
		const { controller, services } = fixture({ provisionEnabled: true });
		const image = "/tmp/BrowserOS neo.AppImage";
		services.executables.mockReturnValue([image]);
		const update = Promise.withResolvers<string>();
		services.provision.mockReturnValueOnce(update.promise);
		controller.startMaintenance();
		try {
			expect(services.open).not.toHaveBeenCalled();
			expect(controller.getState().status).toBe("ready");
			await expect(controller.command({ action: "open" })).resolves.toMatchObject({ status: "ready" });
			update.resolve(image);
			expect(services.provision).toHaveBeenCalledExactlyOnceWith(expect.any(String), expect.any(AbortSignal), true);
			expect(services.open).toHaveBeenCalledExactlyOnceWith(image);
		} finally {
			update.resolve(image);
			await controller.dispose();
		}
	});
	it("ignores old browser selection and endpoint files without touching profiles or tokens", async () => {
		const { data, services, controller } = fixture();
		const directory = join(data, "browser");
		mkdirSync(join(directory, "chrome-profile"), { recursive: true });
		const old = JSON.stringify({ defaultBrowser: "chrome", endpoint: "http://127.0.0.1:9180/mcp" });
		writeFileSync(join(directory, "preferences.json"), old);
		writeFileSync(join(directory, "shard-token"), "encrypted-old-token");
		writeFileSync(join(directory, "chrome-profile", "Cookies"), "preserved");
		await controller.call({ action: "tools" });
		expect(services.connect).toHaveBeenCalledExactlyOnceWith(
			endpoint,
			expect.any(AbortSignal),
			expect.any(Function),
			{},
		);
		expect(readFileSync(join(directory, "preferences.json"), "utf8")).toBe(old);
		expect(readFileSync(join(directory, "shard-token"), "utf8")).toBe("encrypted-old-token");
		expect(readFileSync(join(directory, "chrome-profile", "Cookies"), "utf8")).toBe("preserved");
		await controller.dispose();
	});
	it("reuses an already running vendor browser and forwards exact arguments and image content", async () => {
		const { controller, services, driver } = fixture();
		expect(await controller.call({ action: "call", tool: "snapshot", arguments: { page: 4 } })).toEqual([
			{ type: "image", data: "cG5n", mimeType: "image/png" },
		]);
		expect(driver.call).toHaveBeenCalledWith("snapshot", { page: 4 }, expect.any(AbortSignal));
		expect(services.open).not.toHaveBeenCalled();
		expect(services.provision).not.toHaveBeenCalled();
		await controller.dispose();
	});
	it("starts the installed browser when no runtime endpoint has been published", async () => {
		const { controller, services } = fixture({ running: false });
		services.open.mockImplementationOnce(async () => {
			services.discover.mockResolvedValue([endpoint]);
		});
		await expect(controller.call({ action: "tools", tool: "snapshot" })).resolves.toEqual([
			{
				type: "text",
				text: '{"name":"snapshot","inputSchema":{"type":"object","properties":{"page":{"type":"number"}}}}',
			},
		]);
		expect(services.open).toHaveBeenCalledExactlyOnceWith(executable);
		expect(controller.getState()).toMatchObject({ status: "connected", endpoint });
		await controller.dispose();
	});
	it("opens BrowserOS only once when two independent Agents start before MCP is published", async () => {
		const { controller, services } = fixture({ running: false });
		const first = controller.createSession(() => {});
		const second = controller.createSession(() => {});
		const open = Promise.withResolvers<void>();
		services.open.mockReturnValue(open.promise);
		const calls = Promise.all([first.call({ action: "tools" }), second.call({ action: "tools" })]);
		try {
			await vi.waitFor(() => expect(services.discover).toHaveBeenCalledTimes(2));
			services.discover.mockResolvedValue([endpoint]);
			open.resolve();
			await expect(calls).resolves.toEqual([0, 1].map(() => [{ type: "text", text: '{"tools":["snapshot"]}' }]));
			expect(services.open).toHaveBeenCalledExactlyOnceWith(executable);
		} finally {
			open.resolve();
			await Promise.all([first.dispose(), second.dispose(), controller.dispose()]);
		}
	});
	it("recovers a stale endpoint after launch and waits for a slow native MCP handshake", async () => {
		const { controller, services, driver } = fixture();
		const liveEndpoint = "http://127.0.0.1:19201/mcp";
		services.connect.mockRejectedValueOnce(new Error("Connection refused"));
		services.open.mockImplementationOnce(async () => {
			services.discover.mockResolvedValueOnce([]).mockResolvedValue([liveEndpoint]);
		});
		services.connect.mockImplementationOnce(async (_endpoint, signal) => {
			await delay(2_100, undefined, { signal });
			return driver;
		});

		await expect(controller.call({ action: "tools" })).resolves.toEqual([
			{ type: "text", text: '{"tools":["snapshot"]}' },
		]);
		expect(services.open).toHaveBeenCalledExactlyOnceWith(executable);
		expect(services.connect.mock.calls.map(([address]) => address)).toEqual([endpoint, liveEndpoint]);
		expect(controller.getState()).toMatchObject({ status: "connected", endpoint: liveEndpoint });
		await controller.dispose();
	});
	it("uses the live publication even while the stale one still hangs at initialize", async () => {
		const { controller, services } = fixture();
		const liveEndpoint = "http://127.0.0.1:19201/mcp";
		const abandoned = vi.fn();
		services.discover.mockResolvedValue([endpoint, liveEndpoint]);
		services.connect.mockImplementationOnce((_address, signal) => {
			const { promise, reject } = Promise.withResolvers<never>();
			signal.addEventListener(
				"abort",
				() => {
					abandoned();
					reject(signal.reason);
				},
				{ once: true },
			);
			return promise;
		});
		await expect(controller.call({ action: "tools" })).resolves.toEqual([
			{ type: "text", text: '{"tools":["snapshot"]}' },
		]);
		expect(controller.getState()).toMatchObject({ status: "connected", endpoint: liveEndpoint });
		expect(services.open).not.toHaveBeenCalled();
		expect(abandoned).toHaveBeenCalledOnce();
		await controller.command({ action: "pause" });
		await expect(controller.command({ action: "resume" })).resolves.toMatchObject({ endpoint: liveEndpoint });
		expect(services.connect.mock.calls.map(([address]) => address)).toEqual([endpoint, liveEndpoint, liveEndpoint]);
		await controller.dispose();
	});
	it.each(["rejected", "unpublished"])("starts the alternate install when the primary is %s", async primary => {
		const { controller, services } = fixture({ running: false });
		const alternate = "/usr/bin/browserclaw";
		services.executables.mockReturnValue([executable, alternate]);
		const clock = vi.spyOn(performance, "now").mockReturnValue(0);
		services.open.mockImplementation(async file => {
			if (file === alternate) services.discover.mockResolvedValue([endpoint]);
			else if (primary === "rejected") throw new Error("Cannot spawn");
		});
		if (primary === "unpublished") {
			services.discover.mockImplementationOnce(async () => []);
			services.discover.mockImplementationOnce(async () => {
				clock.mockReturnValue(17_000);
				return [];
			});
		}
		try {
			await expect(controller.call({ action: "tools" })).resolves.toEqual([
				{ type: "text", text: '{"tools":["snapshot"]}' },
			]);
			expect(services.open.mock.calls).toEqual([[executable], [alternate]]);
			expect(controller.getState()).toMatchObject({ status: "connected", endpoint });
		} finally {
			await controller.dispose();
		}
	});
	it.each(["unpublished", "handshake"])("distinguishes %s after the startup deadline", async scenario => {
		const { controller, services } = fixture({ running: scenario === "handshake" });
		const timeout = AbortSignal.timeout.bind(AbortSignal);
		vi.spyOn(AbortSignal, "timeout").mockImplementation(ms => timeout(ms === 35_000 ? 50 : ms));
		services.connect.mockRejectedValue(new BrowserHandshakeError("identity", new Error("internal response")));
		try {
			const result = controller.call({ action: "tools" });
			const message = scenario === "handshake" ? "not BrowserOS neo MCP" : "did not publish its local MCP endpoint";
			await expect(result).rejects.toBeInstanceOf(BrowserUnavailableError);
			await expect(result).rejects.toThrow(message);
			expect(controller.getState()).toMatchObject({ status: "error", error: expect.stringContaining(message) });
		} finally {
			await controller.dispose();
		}
	});
	it("reconnects for inventory but does not repeat a native call with an unknown outcome", async () => {
		const { controller, services, driver, tools } = fixture();
		await controller.call({ action: "tools" });
		driver.tools.mockRejectedValueOnce(new Error("Transport closed"));
		await expect(controller.call({ action: "tools", tool: "snapshot" })).resolves.toEqual([
			{ type: "text", text: JSON.stringify(tools[0]) },
		]);
		expect(services.connect).toHaveBeenCalledTimes(2);
		driver.call.mockRejectedValueOnce(new Error("Transport closed after dispatch"));
		await expect(controller.call({ action: "call", tool: "snapshot", arguments: { page: 4 } })).rejects.toThrow(
			"Its outcome is unknown. Do not replay the call",
		);
		expect(driver.call).toHaveBeenCalledOnce();
		expect(services.connect).toHaveBeenCalledTimes(2);
		await expect(controller.call({ action: "tools" })).resolves.toEqual([
			{ type: "text", text: '{"tools":["snapshot"]}' },
		]);
		expect(services.connect).toHaveBeenCalledTimes(3);
		await controller.dispose();
	});
	it("requires fresh tab state before action after switching to a different native endpoint", async () => {
		const { controller, services, driver } = fixture();
		const alternate = "http://127.0.0.1:19201/mcp";
		const initial = await controller.call({ action: "tools" });
		const original = services.connect.mock.calls[0];
		if (!original) throw new Error("Missing original BrowserOS connection");
		const [, , onClosed, task] = original;
		task.handle = "only-valid-on-original-endpoint";
		onClosed();
		services.discover.mockResolvedValue([alternate]);
		await expect(controller.call({ action: "call", tool: "snapshot", arguments: { page: 4 } })).rejects.toThrow(
			"No tool call was sent",
		);
		expect(driver.call).not.toHaveBeenCalled();
		expect(task.handle).toBeUndefined();
		await expect(controller.call({ action: "tools" })).resolves.toEqual(initial);
		expect(controller.getState()).toMatchObject({ status: "connected", endpoint: alternate });
		await controller.dispose();
	});
	it("preserves the native session after a tool rejection without replaying the action", async () => {
		const { controller, services, driver } = fixture();
		driver.call.mockRejectedValueOnce(new BrowserToolError("The tab has closed."));
		await expect(controller.call({ action: "call", tool: "snapshot", arguments: { page: 4 } })).rejects.toThrow(
			"The tab has closed.",
		);
		await expect(controller.call({ action: "tools", tool: "missing" })).rejects.toThrow("Unknown BrowserOS tool");
		await expect(controller.call({ action: "tools" })).resolves.toEqual([
			{ type: "text", text: '{"tools":["snapshot"]}' },
		]);
		expect(controller.getState().status).toBe("connected");
		expect(driver.call).toHaveBeenCalledOnce();
		expect(services.connect).toHaveBeenCalledOnce();
		await controller.dispose();
	});
	it("keeps browsing when Agent pause has no valid handoff, then pauses for a security check", async () => {
		const { controller, services } = fixture();
		await controller.call({ action: "tools" });
		for (const args of [{ action: "pause" }, { action: "pause", reason: "slow_page" }]) {
			await expect(controller.call(args)).rejects.toThrow("specific human handoff reason");
		}
		await expect(controller.call({ action: "tools", tool: "snapshot" })).resolves.toContainEqual({
			type: "text",
			text: expect.stringContaining('"name":"snapshot"'),
		});
		expect(services.connect).toHaveBeenCalledOnce();

		const handoff = controller.call({ action: "pause", reason: "security_check" });
		const completed = vi.fn();
		void handoff.then(completed);
		expect(controller.getState().status).toBe("paused");
		await expect(controller.call({ action: "tools" })).rejects.toThrow("Only the user");
		expect(completed).not.toHaveBeenCalled();
		await expect(controller.command({ action: "resume" })).resolves.toMatchObject({ status: "connected" });
		await expect(handoff).resolves.toContainEqual({
			type: "text",
			text: expect.stringContaining("BrowserOS reconnected"),
		});
		await expect(controller.command({ action: "resume" })).resolves.toMatchObject({ status: "connected" });
		expect(services.connect).toHaveBeenCalledTimes(2);
		expect(completed).toHaveBeenCalledOnce();
		await controller.dispose();
	});
	it("keeps the same handoff pending when reconnect fails and until the next successful Resume", async () => {
		const { controller, services, driver } = fixture();
		const handoff = controller.call({ action: "pause", reason: "sign_in" });
		const completed = vi.fn();
		void handoff.then(completed);
		services.discover.mockRejectedValueOnce(new Error("Native endpoint unavailable"));
		await expect(controller.command({ action: "resume" })).resolves.toMatchObject({
			status: "paused",
			error: "Native endpoint unavailable",
		});
		expect(completed).not.toHaveBeenCalled();
		const connection = Promise.withResolvers<typeof driver>();
		const entered = Promise.withResolvers<void>();
		services.connect.mockImplementationOnce(() => {
			entered.resolve();
			return connection.promise;
		});
		const resume = controller.command({ action: "resume" });
		await entered.promise;
		expect(completed).not.toHaveBeenCalled();
		connection.resolve(driver);
		await expect(resume).resolves.toMatchObject({ status: "connected", error: null });
		await handoff;
		expect(completed).toHaveBeenCalledOnce();
		expect(driver.call).not.toHaveBeenCalled();
		await controller.dispose();
	});
	it("cancels a handoff without resuming it when the turn aborts or the host closes", async () => {
		for (const stop of ["abort", "dispose"]) {
			const { controller, services } = fixture();
			const abort = new AbortController();
			const handoff = controller.call({ action: "pause", reason: "account_choice" }, abort.signal);
			const cancelled = expect(handoff).rejects.toThrow("handoff cancelled");
			if (stop === "abort") abort.abort();
			else await controller.dispose();
			await cancelled;
			expect(services.connect).not.toHaveBeenCalled();
			if (stop === "abort") {
				await expect(controller.call({ action: "tools" })).rejects.toThrow("Only the user");
				await expect(controller.command({ action: "resume" })).resolves.toMatchObject({ status: "connected" });
				await controller.dispose();
			}
		}
	});
	it("disconnects only MCP on pause and resumes only from the explicit user command", async () => {
		const { controller, driver, services } = fixture();
		await controller.call({ action: "tools" });
		expect((await controller.command({ action: "pause" })).status).toBe("paused");
		expect(driver.close).toHaveBeenCalledOnce();
		await expect(controller.call({ action: "tools" })).rejects.toThrow("Only the user");
		for (const action of ["resume", "configure", "navigate", "state"])
			await expect(controller.call({ action })).rejects.toThrow("action=tools");
		expect((await controller.command({ action: "resume" })).status).toBe("connected");
		expect(services.open).not.toHaveBeenCalled();
		await controller.dispose();
	});
	it("a newer pause beats a pending Resume and closes its late MCP connection", async () => {
		const { controller, driver, services } = fixture();
		await controller.command({ action: "pause" });
		const connection = Promise.withResolvers<typeof driver>();
		const entered = Promise.withResolvers<void>();
		services.connect.mockImplementationOnce(() => {
			entered.resolve();
			return connection.promise;
		});
		const resumed = controller.command({ action: "resume" });
		await entered.promise;
		expect(controller.getState().status).toBe("starting");
		const paused = controller.command({ action: "pause" });
		connection.resolve(driver);
		await Promise.all([resumed, paused]);
		expect(controller.getState().status).toBe("paused");
		expect(driver.close).toHaveBeenCalledOnce();
	});
	it("cancels just the active request without reconnecting or replaying it", async () => {
		const { controller, driver, services } = fixture();
		const pending = Promise.withResolvers<BrowserContent[]>();
		const entered = Promise.withResolvers<void>();
		driver.call.mockImplementationOnce(() => {
			entered.resolve();
			return pending.promise;
		});
		const abort = new AbortController();
		const result = controller.call({ action: "call", tool: "snapshot", arguments: {} }, abort.signal);
		await entered.promise;
		abort.abort();
		await expect(result).rejects.toThrow("cancelled");
		expect(controller.getState()).toMatchObject({ status: "connected", error: null });
		expect(driver.close).not.toHaveBeenCalled();
		pending.resolve([{ type: "image", data: "late", mimeType: "image/png" }]);
		await expect(controller.call({ action: "tools" })).resolves.toEqual([
			{ type: "text", text: '{"tools":["snapshot"]}' },
		]);
		expect(services.connect).toHaveBeenCalledOnce();
		expect(driver.call).toHaveBeenCalledOnce();
		await controller.dispose();
	});
	it("returns to ready when startup is cancelled and connects on the next request", async () => {
		const { controller, services } = fixture();
		const entered = Promise.withResolvers<void>();
		services.connect.mockImplementationOnce(async (_endpoint, signal) => {
			const pending = Promise.withResolvers<never>();
			signal.addEventListener("abort", () => pending.reject(signal.reason), { once: true });
			entered.resolve();
			return pending.promise;
		});
		const abort = new AbortController();
		const result = controller.call({ action: "tools" }, abort.signal);
		await entered.promise;
		abort.abort();
		await expect(result).rejects.toThrow("cancelled");
		expect(controller.getState()).toMatchObject({ status: "ready", error: null });
		await expect(controller.call({ action: "tools" })).resolves.toEqual([
			{ type: "text", text: '{"tools":["snapshot"]}' },
		]);
		expect(services.open).not.toHaveBeenCalled();
		await controller.dispose();
	});
	it("keeps setup failure visible and retries only when the user requests installation again", async () => {
		const { controller, services } = fixture({ installed: false, running: false, provisionEnabled: true });
		services.provision.mockRejectedValueOnce(new Error("BrowserOS download failed"));
		await expect(controller.command({ action: "install" })).resolves.toMatchObject({
			status: "error",
			installed: false,
			error: "BrowserOS download failed",
		});
		services.provision.mockImplementationOnce(async () => {
			services.executables.mockReturnValue([executable]);
			return executable;
		});
		expect(await controller.command({ action: "install" })).toMatchObject({ status: "ready", error: null });
		expect(services.open).not.toHaveBeenCalled();
	});
	it("cancels in-flight provisioning on quit and never opens the vendor browser", async () => {
		const { controller, services } = fixture({ installed: false, provisionEnabled: true });
		services.provision.mockImplementationOnce(async (_data, signal) => {
			const { promise, reject } = Promise.withResolvers<string>();
			signal.addEventListener("abort", () => reject(new Error("cancelled")), { once: true });
			return promise;
		});
		const result = controller.command({ action: "install" });
		await vi.waitFor(() => expect(controller.getState().status).toBe("installing"));
		await controller.dispose();
		await expect(result).resolves.toMatchObject({ error: "cancelled" });
		expect(services.open).not.toHaveBeenCalled();
	});
});
describe("native browser boundary", () => {
	it("reads the actual published port without accepting remote or debug URLs", async () => {
		const { data } = fixture();
		vi.stubEnv("BROWSERCLAW_DIR", data);
		const runtime = join(data, "runtime.json");
		for (const url of ["http://127.0.0.1:4777", "http://127.0.0.1:9010"]) {
			writeFileSync(runtime, JSON.stringify({ url }));
			expect(await discoverNeoEndpoints()).toEqual([`${url}/mcp`]);
		}
		for (const url of [
			"http://example.com:1234",
			"ws://127.0.0.1:9222/devtools/browser/id",
			"http://user:pass@localhost:9200",
			"http://localhost:8321/?token=x",
			"http://127.0.0.1",
			"http://localhost:9200/json/version",
		]) {
			writeFileSync(runtime, JSON.stringify({ url }));
			expect(await discoverNeoEndpoints()).toEqual([]);
		}
		writeFileSync(runtime, '{"url":');
		expect(await discoverNeoEndpoints()).toEqual([]);
	});
	it("finds the BrowserOS publication in the Windows profile when HOME is absent", async () => {
		const { data } = fixture();
		const home = join(data, "home");
		const localAppData = join(data, "localAppData");
		const homeRuntime = join(home, ".browserclaw", "runtime.json");
		const profileRuntime = join(
			localAppData,
			"BrowserClaw",
			"User Data",
			".browseros",
			".browserclaw",
			"runtime.json",
		);
		for (const [file, port] of [
			[homeRuntime, 10010],
			[profileRuntime, 10011],
		] as const) {
			mkdirSync(dirname(file), { recursive: true });
			writeFileSync(file, JSON.stringify({ url: `http://127.0.0.1:${port}` }));
		}
		const homeEndpoint = "http://127.0.0.1:10010/mcp";
		const profileEndpoint = "http://127.0.0.1:10011/mcp";
		expect(await discoverNeoEndpoints("win32", { LOCALAPPDATA: localAppData }, home)).toEqual([
			profileEndpoint,
			homeEndpoint,
		]);
		expect(await discoverNeoEndpoints("win32", { HOME: home, LOCALAPPDATA: localAppData }, home)).toEqual([
			homeEndpoint,
			profileEndpoint,
		]);
		const override = { BROWSERCLAW_DIR: data, LOCALAPPDATA: localAppData };
		expect(await discoverNeoEndpoints("win32", override, home)).toEqual([]);
	});
	it("rejects remote hosts, credentials, query tokens and WebSocket URLs at the transport boundary", () => {
		for (const url of [
			"ws://127.0.0.1:9222/devtools/browser/id",
			"http://example.com/mcp",
			"http://127.0.0.1.evil/mcp",
			"http://user:pass@localhost/mcp",
			"http://localhost/mcp?token=x",
			"file:///mcp",
			"http://localhost/json/version",
			"",
		])
			expect(() => browserEndpoint(url)).toThrow();
	});
});
