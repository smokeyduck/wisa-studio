import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BrowserContent } from "../shared/browser";
import { BrowserController, type BrowserControllerServices } from "./browser-controller";
import { browserEndpoint, discoverNeoEndpoint } from "./browser-preferences";

vi.mock("electron", () => ({ shell: { openPath: vi.fn() } }));
const directories: string[] = [];
const endpoint = "http://127.0.0.1:19200/mcp";
const executable = "/Applications/BrowserOS neo.app";
afterEach(() => {
	vi.unstubAllEnvs();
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
		detect: vi.fn<BrowserControllerServices["detect"]>(() => (installed ? executable : null)),
		provision: vi.fn<BrowserControllerServices["provision"]>(async () => executable),
		discover: vi.fn<BrowserControllerServices["discover"]>(async () => (running ? endpoint : null)),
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
		services.detect.mockReturnValue(executable);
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
		services.detect.mockReturnValue(image);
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
		expect(services.connect).toHaveBeenCalledWith(endpoint, expect.any(AbortSignal), expect.any(Function));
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
	it("cancels active native work promptly and drops late results", async () => {
		const { controller, driver } = fixture();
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
		expect(driver.close).toHaveBeenCalledOnce();
		pending.resolve([{ type: "image", data: "late", mimeType: "image/png" }]);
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
			services.detect.mockReturnValue(executable);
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
			expect(await discoverNeoEndpoint()).toBe(`${url}/mcp`);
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
			expect(await discoverNeoEndpoint()).toBeNull();
		}
		writeFileSync(runtime, '{"url":');
		expect(await discoverNeoEndpoint()).toBeNull();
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
