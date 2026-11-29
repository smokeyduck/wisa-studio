import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";
import { APP_PLUGIN_CSP, type AppPluginSdk, appPluginDocument } from "./app-plugin-sdk";

function child() {
	let connect: ((event: unknown) => void) | undefined;
	const parent = {};
	const window = {
		addEventListener: vi.fn((_type: string, callback: (event: unknown) => void) => {
			connect = callback;
		}),
		removeEventListener: vi.fn(),
		setTimeout,
		wisa: undefined as AppPluginSdk | undefined,
	};
	const style = { setProperty: vi.fn() };
	const html = appPluginDocument("<script>window.pluginCode=true</script>");
	const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
	if (!script) throw new Error("SDK script missing");
	runInNewContext(script, { window, parent, document: { documentElement: { style } }, clearTimeout, console });
	return {
		window,
		parent,
		connect: (source: unknown, ports: unknown[]) =>
			connect?.({ source, ports, data: { type: "wisa-plugin:connect" } }),
		style,
		sdk: window.wisa as AppPluginSdk,
	};
}

describe("isolated Plugin SDK document", () => {
	it("places CSP, disabled WebRTC and SDK before Plugin source", () => {
		const html = appPluginDocument("<p>untrusted</p>");
		expect(html.indexOf("Content-Security-Policy")).toBeLessThan(html.indexOf("<p>untrusted"));
		expect(html.indexOf("installChildSdk")).toBeLessThan(html.indexOf("<p>untrusted"));
		expect(APP_PLUGIN_CSP).toContain("connect-src 'none'");
		expect(APP_PLUGIN_CSP).toContain("frame-src 'none'");
		const frame = child();
		expect(Object.getOwnPropertyDescriptor(frame.window, "RTCPeerConnection")).toMatchObject({
			value: undefined,
			writable: false,
			configurable: false,
		});
		expect(Object.getOwnPropertyDescriptor(frame.window, "wisa")).toMatchObject({
			writable: false,
			configurable: false,
		});
	});

	it("admits only one parent channel and handles context, storage, network and errors", async () => {
		const frame = child();
		const port = {
			onmessage: undefined as ((event: { data: unknown }) => void) | undefined,
			start: vi.fn(),
			postMessage: vi.fn(),
		};
		frame.connect({}, [port]);
		expect(port.start).not.toHaveBeenCalled();
		frame.connect(frame.parent, [port]);
		await frame.sdk.ready;
		expect(port.start).toHaveBeenCalledOnce();
		const otherPort = { start: vi.fn() };
		frame.connect(frame.parent, [otherPort]);
		expect(otherPort.start).not.toHaveBeenCalled();
		const callback = vi.fn();
		const unsubscribe = frame.sdk.onContextChanged(callback);
		const context = { theme: { accent: "red" }, language: "vi" };
		port.onmessage?.({ data: { event: "context", value: context } });
		expect(frame.style.setProperty).toHaveBeenCalledWith("--wisa-accent", "red");
		expect(callback).toHaveBeenCalledWith(context);
		unsubscribe();
		port.onmessage?.({ data: { event: "context", value: context } });
		expect(callback).toHaveBeenCalledOnce();
		const get = frame.sdk.storage.get("note");
		await Promise.resolve();
		expect(port.postMessage).toHaveBeenLastCalledWith({ id: 1, method: "storage.get", args: { key: "note" } });
		port.onmessage?.({ data: { id: 1, result: "saved" } });
		await expect(get).resolves.toBe("saved");
		const fetch = frame.sdk.network.fetch("https://example.com", { method: "POST", body: "hello" });
		await Promise.resolve();
		expect(port.postMessage).toHaveBeenLastCalledWith({
			id: 2,
			method: "network.fetch",
			args: { url: "https://example.com", method: "POST", body: "hello" },
		});
		port.onmessage?.({ data: { id: 2, error: "Permission denied" } });
		await expect(fetch).rejects.toThrow("Permission denied");
	});
});
