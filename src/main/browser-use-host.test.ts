import { EventEmitter } from "node:events";
import { describe, expect, it, vi } from "vitest";
import type { BrowserContent, BrowserState } from "../shared/browser";
import type { HostToolCallRequest } from "../shared/rpc-types";
import { BrowserUnavailableError } from "./browser-driver";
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
	const dismissNotice = vi.fn();
	const notify = vi.fn(() => dismissNotice);
	const sidecar = Object.assign(emitter, {
		rpcClient: {},
		allowsInteractiveHostTools: true,
		sendSideChannel,
	}) as unknown as SidecarManager;
	const createSession = () => ({
		command: vi.fn(async () => state),
		call: vi.fn(
			async (_args: Record<string, unknown>, _signal?: AbortSignal): Promise<BrowserContent[]> => [
				{ type: "text", text: 'uid=1_2 button "Continue"' },
			],
		),
		dispose: vi.fn(async () => {}),
	});
	const browser = createSession();
	const sessions: ReturnType<typeof createSession>[] = [];
	const host = new BrowserUseHost(
		{
			getState: () => state,
			command: browser.command,
			dispose: browser.dispose,
			createSession: () => {
				const session = sessions.length === 0 ? browser : createSession();
				sessions.push(session);
				return session;
			},
		},
		undefined,
		notify,
	);
	return { host, browser, sessions, sidecar, sendSideChannel, emitter, notify, dismissNotice };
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

	it("allows only independent public research when native recovery is exhausted", async () => {
		const { host, browser, sidecar, sendSideChannel } = fixture();
		browser.call
			.mockRejectedValueOnce(new BrowserUnavailableError("No native endpoint"))
			.mockRejectedValueOnce(new Error("The tool result was lost; do not replay the call."));
		host.register("tab", sidecar);
		host.handleToolCall(sidecar, request);
		await settled();
		expect(sendSideChannel).toHaveBeenLastCalledWith({
			type: "host_tool_result",
			id: request.id,
			result: {
				content: [
					{ type: "text", text: expect.stringMatching(/No native endpoint.*public HTTP.*Do not use.*handoff/) },
				],
			},
			isError: true,
		});
		host.handleToolCall(sidecar, { ...request, id: "lost" });
		await settled();
		expect(sendSideChannel).toHaveBeenLastCalledWith({
			type: "host_tool_result",
			id: "lost",
			result: { content: [{ type: "text", text: "The tool result was lost; do not replay the call." }] },
			isError: true,
		});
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

	it("runs distinct Agents concurrently, deduplicates delivery and rejects overlap only within one Agent", async () => {
		const { host, browser, sidecar, sendSideChannel, sessions } = fixture();
		const other = fixture();
		const result = Promise.withResolvers<BrowserContent[]>();
		browser.call.mockReturnValueOnce(result.promise);
		host.register("a", sidecar);
		host.register("b", other.sidecar);
		host.handleToolCall(sidecar, request);
		host.handleToolCall(sidecar, request);
		host.handleToolCall(other.sidecar, request);
		await settled();
		expect(browser.call).toHaveBeenCalledTimes(1);
		expect(sessions[1].call).toHaveBeenCalledOnce();
		expect(other.sendSideChannel).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ id: request.id, isError: false }),
		);
		expect(sendSideChannel).not.toHaveBeenCalled();
		host.handleToolCall(sidecar, { ...request, id: "overlap" });
		expect(sendSideChannel).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ id: "overlap", isError: true }),
		);
		result.resolve([{ type: "text", text: "Done" }]);
		await settled();
		host.handleToolCall(sidecar, request);
		expect(browser.call).toHaveBeenCalledTimes(1);
		expect(sendSideChannel).toHaveBeenCalledTimes(2);
		expect(sendSideChannel).toHaveBeenLastCalledWith(expect.objectContaining({ id: request.id, isError: false }));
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
			const { host, browser, sidecar, sendSideChannel, dismissNotice } = fixture();
			const result = Promise.withResolvers<BrowserContent[]>();
			browser.call.mockReturnValueOnce(result.promise);
			host.register("a", sidecar);
			host.handleToolCall(sidecar, handoffRequest);
			const signal = browser.call.mock.calls[0][1];
			host[action]("a");
			expect(dismissNotice).toHaveBeenCalledOnce();
			expect(signal?.aborted).toBe(true);
			expect(host.getState().status).toBe("paused");
			await expect(host.command({ action: "resume" })).resolves.toMatchObject({ status: "ready" });
			result.resolve([{ type: "text", text: "Private old session" }]);
			await settled();
			expect(sendSideChannel).not.toHaveBeenCalled();
			expect(dismissNotice).toHaveBeenCalledOnce();
		}
	});

	it("user pause cancels execution and returns a visible error instead of leaving an Agent waiting", async () => {
		const { host, browser, sidecar, sendSideChannel, notify } = fixture();
		browser.call.mockImplementationOnce(async (_args, signal) => {
			const { promise, reject } = Promise.withResolvers<BrowserContent[]>();
			signal?.addEventListener("abort", () => reject(new Error("Browser paused by user")), { once: true });
			return promise;
		});
		host.register("a", sidecar);
		host.handleToolCall(sidecar, request);
		await expect(host.command({ action: "pause" })).resolves.toMatchObject({ status: "paused" });
		await settled();
		expect(notify).not.toHaveBeenCalled();
		expect(sendSideChannel).toHaveBeenCalledWith(
			expect.objectContaining({
				isError: true,
				result: { content: [{ type: "text", text: "Browser paused by user" }] },
			}),
		);
	});

	it("keeps a handoff with its originating Agent even when another tab tries to browse", async () => {
		const { host, browser, sidecar, sendSideChannel, notify, dismissNotice } = fixture();
		const other = fixture();
		const result = Promise.withResolvers<BrowserContent[]>();
		browser.call.mockReturnValueOnce(result.promise);
		host.register("a", sidecar);
		host.register("b", other.sidecar);
		host.handleToolCall(sidecar, handoffRequest);
		host.handleToolCall(sidecar, handoffRequest);
		host.handleToolCall(other.sidecar, { ...request, id: "other" });
		host.handleToolCall(other.sidecar, { ...handoffRequest, id: "other-pause" });
		expect(notify).toHaveBeenCalledExactlyOnceWith("a", sidecar);
		expect(dismissNotice).not.toHaveBeenCalled();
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
		expect(other.sendSideChannel).toHaveBeenCalledTimes(2);
		expect(dismissNotice).toHaveBeenCalledOnce();
	});

	it("does not notify for an invalid Agent pause", async () => {
		const { host, sidecar, notify } = fixture();
		host.register("a", sidecar);
		host.handleToolCall(sidecar, { ...handoffRequest, arguments: { action: "pause", reason: "loading" } });
		await settled();
		expect(notify).not.toHaveBeenCalled();
	});

	it("Agent cancellation aborts the request and suppresses a late reply", async () => {
		const { host, browser, sidecar, emitter, sendSideChannel, dismissNotice } = fixture();
		const result = Promise.withResolvers<BrowserContent[]>();
		browser.call.mockReturnValueOnce(result.promise);
		host.register("a", sidecar);
		host.handleToolCall(sidecar, handoffRequest);
		emitter.emit("frame", { type: "host_tool_cancel", id: "cancel", targetId: request.id });
		expect(dismissNotice).toHaveBeenCalledOnce();
		expect(browser.call.mock.calls[0][1]?.aborted).toBe(true);
		result.resolve([{ type: "text", text: "Late" }]);
		await settled();
		expect(sendSideChannel).not.toHaveBeenCalled();
		expect(emitter.listenerCount("frame")).toBe(0);
		expect(dismissNotice).toHaveBeenCalledOnce();
	});
});
