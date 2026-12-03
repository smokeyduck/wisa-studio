import { EventEmitter } from "node:events";
import { describe, expect, it, vi } from "vitest";
import type { BrowserContent, BrowserState } from "../shared/browser";
import type { HostToolCallRequest } from "../shared/rpc-types";
import { BrowserUseHost } from "./browser-use-host";
import type { SidecarManager } from "./sidecar";

const state: BrowserState = {
	status: "ready",
	installed: true,
	engine: "browseros",
	version: "1.0.0",
	error: null,
	endpoint: "http://127.0.0.1:9200/mcp",
};
const request: HostToolCallRequest = {
	type: "host_tool_call",
	id: "request-1",
	toolCallId: "tool-1",
	toolName: "browser_use",
	arguments: { action: "tools" },
};
const handoffRequest: HostToolCallRequest = { ...request, arguments: { action: "pause", reason: "sign_in" } };
function fixture() {
	const emitter = new EventEmitter();
	const sendSideChannel = vi.fn();
	const sidecar = Object.assign(emitter, {
		rpcClient: {},
		allowsInteractiveHostTools: true,
		sendSideChannel,
	}) as unknown as SidecarManager;
	const browser = {
		getState: () => state,
		command: vi.fn(async () => state),
		call: vi.fn(
			async (_args: Record<string, unknown>, _signal?: AbortSignal): Promise<BrowserContent[]> => [
				{ type: "text", text: 'uid=1_2 button "Continue"' },
			],
		),
		dispose: vi.fn(async () => {}),
	};
	const host = new BrowserUseHost(browser);
	return { host, browser, sidecar, sendSideChannel, emitter };
}

// Resolve the host's asynchronous result callbacks without timing-dependent polling.
async function settled() {
	await Promise.resolve();
	await Promise.resolve();
	await Promise.resolve();
}

describe("built-in browser host authorization", () => {
	it("returns real driver output only to the registered interactive client", async () => {
		const { host, browser, sidecar, sendSideChannel } = fixture();
		host.register("tab", sidecar);
		host.handleToolCall(sidecar, request);
		await settled();
		expect(browser.call).toHaveBeenCalledWith(request.arguments, expect.any(AbortSignal));
		expect(sendSideChannel).toHaveBeenCalledWith({
			type: "host_tool_result",
			id: request.id,
			result: { content: [{ type: "text", text: 'uid=1_2 button "Continue"' }] },
			isError: false,
		});
		Object.assign(sidecar, { rpcClient: {} });
		host.handleToolCall(sidecar, { ...request, id: "replaced" });
		expect(browser.call).toHaveBeenCalledTimes(1);
	});

	it("does not dispatch tools in restricted sessions or after disposal", async () => {
		const { host, browser, sidecar } = fixture();
		Object.assign(sidecar, { allowsInteractiveHostTools: false });
		expect(host.register("tab", sidecar)).toBe(false);
		host.handleToolCall(sidecar, request);
		expect(browser.call).not.toHaveBeenCalled();
		await host.dispose();
		Object.assign(sidecar, { allowsInteractiveHostTools: true });
		expect(host.register("tab", sidecar)).toBe(false);
		expect(browser.dispose).toHaveBeenCalledTimes(1);
	});

	it("serializes browser mutations across Agent tabs rather than only within one tab", async () => {
		const { host, browser, sidecar, sendSideChannel } = fixture();
		const other = fixture();
		const result = Promise.withResolvers<BrowserContent[]>();
		browser.call.mockReturnValueOnce(result.promise);
		host.register("a", sidecar);
		host.register("b", other.sidecar);
		host.handleToolCall(sidecar, request);
		host.handleToolCall(other.sidecar, { ...request, id: "concurrent" });
		expect(browser.call).toHaveBeenCalledTimes(1);
		expect(other.sendSideChannel).toHaveBeenCalledWith(expect.objectContaining({ id: "concurrent", isError: true }));
		result.resolve([{ type: "text", text: "Done" }]);
		await settled();
		expect(sendSideChannel).toHaveBeenCalledWith(expect.objectContaining({ id: request.id, isError: false }));
	});

	it("accepts the next browser action as soon as the preceding result is delivered", async () => {
		const { host, sidecar, sendSideChannel } = fixture();
		const next = { ...request, id: "request-2", toolCallId: "tool-2", arguments: { action: "tools", tool: "tabs" } };
		const nextReply = Promise.withResolvers<unknown>();
		sendSideChannel
			.mockImplementationOnce(() => host.handleToolCall(sidecar, next))
			.mockImplementationOnce(frame => nextReply.resolve(frame));
		host.register("tab", sidecar);
		host.handleToolCall(sidecar, request);
		await expect(nextReply.promise).resolves.toMatchObject({ id: next.id, isError: false });
	});

	it("revokes a waiting handoff on reset/close without leaking its late result into another session", async () => {
		for (const action of ["reset", "close"] as const) {
			const { host, browser, sidecar, sendSideChannel } = fixture();
			const result = Promise.withResolvers<BrowserContent[]>();
			browser.call.mockReturnValueOnce(result.promise);
			host.register("a", sidecar);
			host.handleToolCall(sidecar, handoffRequest);
			const signal = browser.call.mock.calls[0][1];
			host[action]("a");
			expect(signal?.aborted).toBe(true);
			result.resolve([{ type: "text", text: "Private old session" }]);
			await settled();
			expect(sendSideChannel).not.toHaveBeenCalled();
		}
	});

	it("user pause cancels execution and returns a visible error instead of leaving an Agent waiting", async () => {
		const { host, browser, sidecar, sendSideChannel } = fixture();
		browser.call.mockImplementationOnce(async (_args, signal) => {
			const { promise, reject } = Promise.withResolvers<BrowserContent[]>();
			signal?.addEventListener("abort", () => reject(new Error("Browser paused by user")), { once: true });
			return promise;
		});
		host.register("a", sidecar);
		host.handleToolCall(sidecar, request);
		await host.command({ action: "pause" });
		await settled();
		expect(browser.command).toHaveBeenCalledWith({ action: "pause" });
		expect(sendSideChannel).toHaveBeenCalledWith(
			expect.objectContaining({
				isError: true,
				result: { content: [{ type: "text", text: "Browser paused by user" }] },
			}),
		);
	});

	it("keeps a handoff with its originating Agent even when another tab tries to browse", async () => {
		const { host, browser, sidecar, sendSideChannel } = fixture();
		const other = fixture();
		const result = Promise.withResolvers<BrowserContent[]>();
		browser.call.mockReturnValueOnce(result.promise);
		host.register("a", sidecar);
		host.register("b", other.sidecar);
		host.handleToolCall(sidecar, handoffRequest);
		host.handleToolCall(other.sidecar, { ...request, id: "other" });
		await host.command({ action: "pause" });
		expect(browser.call.mock.calls[0][1]?.aborted).toBe(false);
		expect(sendSideChannel).not.toHaveBeenCalled();
		expect(other.sendSideChannel).toHaveBeenCalledWith(expect.objectContaining({ id: "other", isError: true }));
		await host.command({ action: "resume" });
		result.resolve([{ type: "text", text: "BrowserOS reconnected." }]);
		await settled();
		expect(sendSideChannel).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ id: request.id, isError: false }),
		);
		expect(other.sendSideChannel).toHaveBeenCalledOnce();
	});

	it("Agent cancellation aborts the request and suppresses a late reply", async () => {
		const { host, browser, sidecar, emitter, sendSideChannel } = fixture();
		const result = Promise.withResolvers<BrowserContent[]>();
		browser.call.mockReturnValueOnce(result.promise);
		host.register("a", sidecar);
		host.handleToolCall(sidecar, handoffRequest);
		emitter.emit("frame", { type: "host_tool_cancel", id: "cancel", targetId: request.id });
		expect(browser.call.mock.calls[0][1]?.aborted).toBe(true);
		result.resolve([{ type: "text", text: "Late" }]);
		await settled();
		expect(sendSideChannel).not.toHaveBeenCalled();
		expect(emitter.listenerCount("frame")).toBe(0);
	});
});
