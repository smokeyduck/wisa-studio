import { parseHTML } from "linkedom";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SessionStats } from "../../../shared/rpc-types";
import { I18nProvider } from "../../lib/i18n";
import * as windowChrome from "../../lib/window-chrome";
import { en } from "../../locales/en";
import { useMessagesStore } from "../../stores/messages";
import { useSchedulerStore } from "../../stores/scheduler";
import { useSessionStore } from "../../stores/session";
import { useToolsStore } from "../../stores/tools";
import { useTurnNoticesStore } from "../../stores/turn-notices";
import { useUiStore } from "../../stores/ui";
import * as sessionMetrics from "./session-metrics";
import { TitleBar } from "./TitleBar";

const { document, window, Event, HTMLElement, Element, Node } = parseHTML("<html><body></body></html>");
Object.assign(window as unknown as Record<string, number>, { innerHeight: 768, innerWidth: 1024 });
Object.assign(globalThis, { document, window, Event, HTMLElement, Element, Node, IS_REACT_ACT_ENVIRONMENT: true });

interface TestButton {
	title: string;
	click: () => void;
}

interface TestElement {
	textContent: string | null;
	remove: () => void;
	querySelectorAll: (selector: string) => TestButton[];
}

const sessions = {
	list: vi.fn(async () => []),
	delete: vi.fn(async () => {}),
	rename: vi.fn(async () => {}),
};
const events = {
	onSessionsChanged: vi.fn(() => () => {}),
};
const defaultSessionStats = (): { type: "response"; command: string; success: true; data: SessionStats } => ({
	type: "response" as const,
	command: "get_session_stats",
	success: true as const,
	data: {
		sessionId: "session-1",
		userMessages: 1,
		assistantMessages: 1,
		toolCalls: 1,
		toolResults: 1,
		totalMessages: 3,
		tokens: { input: 100, output: 1_100, reasoning: 0, cacheRead: 200, cacheWrite: 100, total: 1_500 },
		premiumRequests: 0,
		cost: 0.1234,
	},
});
const getSessionStats = vi.fn(async () => defaultSessionStats());
(
	window as unknown as {
		omp: { sessions: typeof sessions; events: typeof events; rpc: { getSessionStats: typeof getSessionStats } };
	}
).omp = { sessions, events, rpc: { getSessionStats } };

let container: TestElement;
let root: Root;

async function mount(): Promise<void> {
	container = document.createElement("div") as unknown as TestElement;
	document.body.appendChild(container as never);
	root = createRoot(container as unknown as globalThis.Element);
	await act(async () => {
		root.render(
			<I18nProvider>
				<TitleBar />
			</I18nProvider>,
		);
	});
}

afterEach(async () => {
	if (root) {
		await act(async () => {
			root.unmount();
		});
	}
	container?.remove();
	useSessionStore.getState().reset();
	useMessagesStore.getState().reset();
	useToolsStore.getState().reset();
	useSchedulerStore.setState({ notices: [] });
	useTurnNoticesStore.setState({ notices: [] });
	useUiStore.getState().closeSessionOverlays();
	getSessionStats.mockRestore();
	vi.restoreAllMocks();
	vi.clearAllMocks();
});

describe("TitleBar", () => {
	it("counts scheduled and interactive unread notices and marks a clicked turn read", async () => {
		useSchedulerStore.setState({
			notices: [
				{ id: "report", title: "Daily report", body: "", tone: "done", target: {}, createdAt: 0, read: false },
			],
		});
		useTurnNoticesStore.getState().push({ tabId: "closed-tab", title: "Fix the UI", tone: "done" });
		await mount();
		expect(container.querySelectorAll("[data-notification-count]")[0]).toHaveProperty("textContent", "2");
		const bell = container.querySelectorAll("[data-notification-bell]")[0];
		Object.assign(bell!, { getBoundingClientRect: () => ({ right: 960, bottom: 40 }) });
		await act(async () => bell?.click());
		const rows = Array.from(document.querySelectorAll("[data-notice]"));
		expect(rows[0]?.textContent).toContain("Fix the UI");
		expect(rows[1]?.textContent).toContain("Daily report");
		await act(async () => (rows[0] as unknown as TestButton | undefined)?.click());
		expect(container.querySelectorAll("[data-notification-count]")[0]).toHaveProperty("textContent", "1");
		expect(useTurnNoticesStore.getState().notices[0]?.read).toBe(true);
	});

	it("shows authoritative session usage and merged execution wall time", async () => {
		useSessionStore.setState({ status: "ready", sessionId: "session-1", cwd: "/tmp/project" });
		useMessagesStore.setState({
			messages: [{ role: "assistant", timestamp: 1_000, duration: 2_000 }],
		});
		useToolsStore.setState({
			activeTools: new Map([
				[
					"tool-1",
					{
						toolName: "read",
						args: {},
						status: "done",
						partialResult: null,
						streamingArgs: "",
						result: null,
						isError: false,
						startTime: 3_000,
						endTime: 6_000,
					},
				],
			]),
		});
		await mount();
		await act(async () => Promise.resolve());

		// Cache read/write shares are visible, with exact token counts in the tooltip.
		const metrics = container.querySelectorAll(".omp-session-metrics")[0] as unknown as HTMLElement | undefined;
		expect(metrics?.textContent).toBe("1.5k tokens-5.0s-Cache R 50% · W 25%");
		expect(metrics?.getAttribute("title")).toContain("$0.1234");
		expect(metrics?.getAttribute("title")).toContain("50.0% · 200");
		expect(metrics?.getAttribute("title")).toContain("25.0% · 100");
		expect(getSessionStats).toHaveBeenCalledTimes(1);
	});

	it("shows tree-inclusive cost even before the host records any tokens", async () => {
		useSessionStore.setState({ status: "ready", sessionId: "session-1", cwd: "/tmp/project" });
		const baseline = defaultSessionStats();
		getSessionStats.mockResolvedValueOnce({
			...baseline,
			data: {
				...baseline.data,
				tokens: { input: 0, output: 0, reasoning: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
				cost: 0,
				spend: { own: 0, subagents: 0.75 },
			},
		});
		await mount();
		const metrics = container.querySelectorAll(".omp-session-metrics")[0] as unknown as HTMLElement | undefined;
		expect(metrics?.textContent).toContain("$0.7500");
		expect(metrics?.getAttribute("title")).toContain("$0.7500");
	});

	it("isolates live ticks and ignores payload deltas while reacting to tool timing changes", async () => {
		let now = 10_000;
		vi.spyOn(Date, "now").mockImplementation(() => now);
		const prepare = vi.spyOn(sessionMetrics, "prepareSessionExecutionDuration");
		const shell = vi.spyOn(windowChrome, "headerHasAppMenu");
		useSessionStore.setState({ isStreaming: true, awaitingModelSince: 8_000 });
		useToolsStore.setState({
			activeTools: new Map([
				[
					"tool",
					{
						toolName: "read",
						args: {},
						status: "running",
						partialResult: null,
						streamingArgs: "",
						result: null,
						isError: false,
						startTime: 8_000,
						endTime: null,
					},
				],
			]),
		});
		await mount();
		expect(container.textContent).toContain("2.0s");
		const shellRenders = shell.mock.calls.length;
		const preparations = prepare.mock.calls.length;
		await act(async () => {
			const tool = useToolsStore.getState().activeTools.get("tool")!;
			useToolsStore.setState({
				activeTools: new Map([["tool", { ...tool, partialResult: "chunk", streamingArgs: "{}" }]]),
			});
		});
		expect(prepare).toHaveBeenCalledTimes(preparations);
		expect(shell).toHaveBeenCalledTimes(shellRenders);
		now = 11_000;
		await act(async () => document.dispatchEvent(new Event("visibilitychange")));
		expect(container.textContent).toContain("3.0s");
		expect(prepare).toHaveBeenCalledTimes(preparations);
		expect(shell).toHaveBeenCalledTimes(shellRenders);
		await act(async () => {
			useMessagesStore.setState({ streamingMessage: { role: "assistant", timestamp: 9_000, content: [] } });
		});
		const afterStart = prepare.mock.calls.length;
		await act(async () => {
			useMessagesStore.setState({
				streamingMessage: { role: "assistant", timestamp: 9_000, content: [{ type: "text", text: "more" }] },
			});
		});
		expect(prepare).toHaveBeenCalledTimes(afterStart);
		await act(async () => {
			const tool = useToolsStore.getState().activeTools.get("tool")!;
			useToolsStore.setState({ activeTools: new Map([["tool", { ...tool, status: "done", endTime: 10_000 }]]) });
		});
		expect(prepare.mock.calls.length).toBeGreaterThan(afterStart);
		expect(shell).toHaveBeenCalledTimes(shellRenders);
		await act(async () => {
			useSessionStore.setState({ isStreaming: false, awaitingModelSince: null });
			useMessagesStore.setState({ streamingMessage: null });
		});
		expect(container.textContent).toContain("2.0s");
	});

	it("clears previous-session usage immediately when switching sessions", async () => {
		useSessionStore.setState({ status: "ready", sessionId: "session-1" });
		await mount();
		expect(container.textContent).toContain("1.5k tokens");
		getSessionStats.mockImplementation(() => new Promise(() => {}));
		await act(async () => useSessionStore.setState({ sessionId: "session-2" }));
		expect(container.textContent).not.toContain("1.5k tokens");
		expect(container.querySelectorAll(".omp-session-metrics")).toHaveLength(0);
	});

	it("updates the cost tooltip when spend lands without a transcript entry", async () => {
		let reads = 0;
		getSessionStats.mockImplementation(async () => ({
			type: "response" as const,
			command: "get_session_stats" as const,
			success: true as const,
			data: {
				sessionId: "session-1",
				userMessages: 1,
				assistantMessages: 1,
				toolCalls: 1,
				toolResults: 1,
				totalMessages: 3,
				tokens: { input: 100, output: 1_100, reasoning: 0, cacheRead: 200, cacheWrite: 100, total: 1_500 },
				premiumRequests: 0,
				cost: reads++ === 0 ? 0.1 : 0.25,
			},
		}));
		// Mid-run: the transcript stops growing while subagents keep billing, so
		// only the snapshot pulse can move the figure.
		useSessionStore.setState({
			status: "ready",
			sessionId: "session-1",
			cwd: "/tmp/project",
			isStreaming: true,
		});
		await mount();
		await act(async () => Promise.resolve());
		const metrics = container.querySelectorAll(".omp-session-metrics")[0] as unknown as HTMLElement | undefined;
		expect(metrics?.getAttribute("title")).toContain("$0.1000");
		expect(metrics?.textContent).not.toContain("$");

		await act(async () => {
			useSessionStore.setState(state => ({ statsPulse: state.statsPulse + 1 }));
		});
		await act(async () => Promise.resolve());
		expect(metrics?.getAttribute("title")).toContain("$0.2500");
		expect(metrics?.textContent).not.toContain("$");
		expect(getSessionStats).toHaveBeenCalledTimes(2);
	});

	it("shows no usage figures for a session that has not spent anything yet", async () => {
		useSessionStore.setState({ status: "ready", sessionId: "", cwd: "/tmp/project" });
		await mount();

		expect(container.querySelectorAll(".omp-session-metrics")).toHaveLength(0);
		expect(container.textContent).not.toContain("$0.0000");
	});

	it("opens the worktree dialog from the button immediately before the browser", async () => {
		await mount();
		const worktree = `button[aria-label="${en["tabs.new.worktree"]}"]`;
		expect(container.querySelectorAll(`${worktree} + button[aria-label="${en["browser.open"]}"]`)).toHaveLength(1);
		expect(useUiStore.getState().worktreeDialog).toBeNull();
		await act(async () => container.querySelectorAll(worktree)[0]?.click());
		expect(useUiStore.getState().worktreeDialog).toEqual({});
	});

	it("opens the command center and session actions from visible toolbar buttons", async () => {
		useSessionStore.setState({ status: "ready", sessionId: "session-1", cwd: "/tmp/project" });
		await mount();

		// The sidebar owns the labelled Command Center entry while it is shown.
		expect(container.querySelectorAll("button").find(button => button.title === "Commands")).toBeUndefined();
		await act(async () => useUiStore.setState({ sidebarVisible: false }));
		const buttons = container.querySelectorAll("button");
		const commands = buttons.find(button => button.title === "Commands");
		expect(commands).toBeDefined();
		await act(async () => commands?.click());
		expect(useUiStore.getState().commandPaletteOpen).toBe(true);
		useUiStore.getState().closeCommandPalette();

		const actions = buttons.find(button => button.title === "Session actions");
		expect(actions).toBeDefined();
		await act(async () => actions?.click());
		const importItem = Array.from(document.querySelectorAll("[data-menu-item]")).find(item =>
			item.textContent?.includes(en["cmd.import"]),
		) as unknown as TestButton | undefined;
		expect(importItem).toBeDefined();
		await act(async () => importItem?.click());
		expect(useUiStore.getState().importDialogOpen).toBe(true);
		useUiStore.setState({ sidebarVisible: true });
	});
});
