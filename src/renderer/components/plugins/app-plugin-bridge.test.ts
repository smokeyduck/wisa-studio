import { afterEach, describe, expect, it, vi } from "vitest";
import type { AppPluginContext } from "../../../shared/app-plugin-sdk";
import type { AppPluginsApi, InstalledAppPlugin } from "../../../shared/app-plugins";
import { createAppPluginBridge } from "./app-plugin-bridge";

const plugin: InstalledAppPlugin = {
	enabled: true,
	revision: "abc",
	manifest: {
		apiVersion: 1,
		id: "demo",
		name: "Demo",
		version: "1",
		description: "Demo",
		contributes: [{ id: "main", title: "Main", kind: "view", entry: "main.html" }],
	},
};
const context: AppPluginContext = {
	apiVersion: 1,
	pluginId: "demo",
	surfaceId: "main",
	surface: plugin.manifest.contributes[0],
	language: "vi",
	theme: { background: "#000", foreground: "#fff", muted: "#aaa", accent: "#abc", border: "#333" },
};

function setup() {
	vi.stubGlobal("window", { setTimeout });
	const port = {
		onmessage: null as ((event: { data: unknown }) => void) | null,
		start: vi.fn(),
		close: vi.fn(),
		postMessage: vi.fn(),
	};
	const api = { request: vi.fn(async () => "value") };
	let admitted = true;
	const open = vi.fn();
	const close = vi.fn();
	const bridge = createAppPluginBridge({
		port: port as unknown as MessagePort,
		plugin,
		api: api as unknown as AppPluginsApi,
		context: () => context,
		isCurrent: () => admitted,
		open,
		close,
	});
	const message = (id: unknown, method: unknown, args: unknown = {}) =>
		port.onmessage?.({ data: { id, method, args } });
	return {
		port,
		api,
		open,
		close,
		bridge,
		message,
		revoke: () => {
			admitted = false;
		},
	};
}

afterEach(() => {
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

describe("Plugin channel admission", () => {
	it("brokers only bounded allowed requests and own declared UI surfaces", async () => {
		const host = setup();
		host.message(1, "context.get");
		host.message(2, "ui.open", { surfaceId: "main" });
		host.message(3, "ui.open", { surfaceId: "other" });
		host.message(4, "storage.get", { key: "notes" });
		host.message(5, "bash", { command: "bad" });
		host.message(6, "storage.get", { key: "notes", extra: "bad" });
		host.message(7, "network.fetch", { url: "https://example.com", headers: { bad: 2 } });
		host.message(8, "storage.set", { key: "large", value: "x".repeat(1_100_000) });
		host.message(9.1, "storage.get", { key: "notes" });
		host.message(4, "storage.get", { key: "notes" });
		await Promise.resolve();
		expect(host.open).toHaveBeenCalledExactlyOnceWith("main");
		expect(host.api.request).toHaveBeenCalledExactlyOnceWith("demo", "abc", "storage.get", { key: "notes" });
		expect(host.port.postMessage).toHaveBeenCalledWith({ id: 1, result: context });
		expect(host.port.postMessage).toHaveBeenCalledWith({ id: 3, error: "Plugin surface unavailable" });
		for (const id of [5, 6, 7, 8])
			expect(host.port.postMessage).toHaveBeenCalledWith({ id, error: "Invalid Plugin request" });
		host.bridge.dispose();
	});

	it("caps in-flight calls, times out, and suppresses late results", async () => {
		vi.useFakeTimers();
		const host = setup();
		const pending = Promise.withResolvers<string>();
		host.api.request.mockImplementation(() => pending.promise);
		for (let id = 1; id <= 33; id++) host.message(id, "storage.get", { key: "notes" });
		expect(host.api.request).toHaveBeenCalledTimes(32);
		expect(host.port.postMessage).toHaveBeenCalledWith({ id: 33, error: "Invalid Plugin request" });
		await vi.advanceTimersByTimeAsync(30_000);
		expect(host.port.postMessage).toHaveBeenCalledWith({ id: 1, error: "Plugin request timed out" });
		const count = host.port.postMessage.mock.calls.length;
		pending.resolve("late");
		await Promise.resolve();
		expect(host.port.postMessage).toHaveBeenCalledTimes(count);
		host.bridge.dispose();
	});

	it("revokes delivery and admission immediately and closes disposed channels", async () => {
		const host = setup();
		const pending = Promise.withResolvers<string>();
		host.api.request.mockImplementation(() => pending.promise);
		host.message(1, "storage.get", { key: "notes" });
		host.revoke();
		host.message(2, "storage.get", { key: "notes" });
		host.bridge.updateContext();
		pending.resolve("private");
		await Promise.resolve();
		expect(host.api.request).toHaveBeenCalledTimes(1);
		expect(host.port.postMessage).not.toHaveBeenCalled();
		host.bridge.dispose();
		expect(host.port.onmessage).toBeNull();
		expect(host.port.close).toHaveBeenCalledOnce();
	});
});
