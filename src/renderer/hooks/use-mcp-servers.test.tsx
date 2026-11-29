import { parseHTML } from "linkedom";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { StoreApi } from "zustand";
import { useStore } from "zustand";
import type { RpcMcpServerInfo, RpcResponse } from "../../shared/rpc-types";
import type * as McpModule from "../stores/mcp";
import { createMcpStore, type McpStore } from "../stores/mcp";
import type * as RuntimeModule from "../stores/session-runtime-context";
import { useMcpServers } from "./use-mcp-servers";

const context = vi.hoisted(() => ({ tabId: "owner", sessionId: "session", status: "ready" }));
vi.mock("../stores/session", () => ({
	useSessionStore: (select: (state: unknown) => unknown) => select({ ...context, cwd: "/project" }),
}));
vi.mock("../stores/tabs", () => ({
	useTabsStore: (select: (state: unknown) => unknown) => select({ activeTabId: "other" }),
}));
vi.mock("../stores/session-runtime-context", async importOriginal => ({
	...(await importOriginal<typeof RuntimeModule>()),
	useRuntimeTabId: () => context.tabId,
	useSessionRuntime: () => context,
}));
vi.mock("./use-active-tab-route", () => ({ useActiveTabRouteReady: () => false }));
vi.mock("../stores/mcp", async importOriginal => ({
	...(await importOriginal<typeof McpModule>()),
	useMcpStore: () => useStore(store),
}));

const { document, window, HTMLElement, Node } = parseHTML("<html><body></body></html>");
Object.assign(globalThis, { document, window, HTMLElement, Node, IS_REACT_ACT_ENVIRONMENT: true });
let store: StoreApi<McpStore>;
let root: Root | null = null;
const server: RpcMcpServerInfo = {
	name: "remote",
	enabled: true,
	status: "connecting",
	transport: "http",
	authed: true,
	toolCount: 0,
};
const result = (servers: RpcMcpServerInfo[]): RpcResponse => ({
	type: "response",
	command: "get_mcp_servers",
	success: true,
	data: { servers },
});
function Consumer({ name, enabled = true }: { name: string; enabled?: boolean }) {
	const state = useMcpServers(enabled);
	return (
		<output data-view={name}>
			{state.data?.map(s => `${s.status}:${s.toolCount}:${s.lastError ?? ""}`).join(",")}
		</output>
	);
}
afterEach(async () => {
	if (root) await act(async () => root?.unmount());
	root = null;
	store?.getState().reset();
	document.body.innerHTML = "";
	vi.useRealTimers();
});

describe("shared MCP consumers", () => {
	it("updates Settings and Overview immediately from the owning runtime, coalesces bursts, and survives one disabled view", async () => {
		vi.useFakeTimers();
		const command = vi.fn(async () => result([server]));
		store = createMcpStore(command);
		let invalidate = (_origin: string) => {};
		const unsubscribe = vi.fn();
		const subscribe = vi.fn((listener: (origin: string) => void) => {
			invalidate = listener;
			return unsubscribe;
		});
		Object.assign(window, {
			omp: {
				events: {
					onTabMcpServersChanged: subscribe,
					onTabConfigUpdate: () => () => {},
				},
			},
		});
		const host = document.createElement("div");
		document.body.appendChild(host);
		root = createRoot(host as unknown as Element);
		await act(async () =>
			root?.render(
				<>
					<Consumer name="settings" />
					<Consumer name="overview" />
				</>,
			),
		);
		expect(host.textContent).toBe("connecting:0:connecting:0:");
		expect(command).toHaveBeenCalledTimes(1);
		expect(subscribe).toHaveBeenCalledTimes(1);
		command.mockResolvedValue(result([{ ...server, status: "connected", toolCount: 4 }]));
		await act(async () => {
			invalidate("other");
			await vi.advanceTimersByTimeAsync(0);
		});
		expect(command).toHaveBeenCalledTimes(1);
		await act(async () => {
			invalidate("owner");
			invalidate("owner");
			await vi.advanceTimersByTimeAsync(0);
		});
		expect(command).toHaveBeenCalledTimes(2);
		expect(host.textContent).toBe("connected:4:connected:4:");
		await act(async () =>
			root?.render(
				<>
					<Consumer enabled={false} name="settings" />
					<Consumer name="overview" />
				</>,
			),
		);
		expect(unsubscribe).not.toHaveBeenCalled();
		command.mockResolvedValue(result([{ ...server, status: "disconnected", lastError: "HTTP 401" }]));
		await act(async () => {
			invalidate("owner");
			await vi.advanceTimersByTimeAsync(0);
		});
		expect(host.querySelector('[data-view="overview"]')?.textContent).toBe("disconnected:0:HTTP 401");
		await act(async () => root?.unmount());
		root = null;
		expect(unsubscribe).toHaveBeenCalledTimes(1);
	});
});
