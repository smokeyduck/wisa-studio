/**
 * TabBar render contract: one chip per session tab (title or cwd basename),
 * status label while a tab runs, done state on unreadDone, close × hidden at
 * the single-tab floor, and a context menu for splitting and closing tabs.
 * Same linkedom + react-dom harness as the InputArea tests.
 */

import { parseHTML } from "linkedom";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, type Mock, vi } from "vitest";
import type { IpcSpawnTabPayload, IpcTabInfo, IpcTabStatusPayload, SessionInfo } from "../../../shared/ipc-types";
import type { RpcCommand, RpcResponse } from "../../../shared/rpc-types";
import { buildCurrentCommandMenu } from "../../lib/command-registry";
import { I18nProvider } from "../../lib/i18n";
import { closeActiveTab } from "../../lib/tab-close";
import { useComposerStore } from "../../stores/composer";
import type { ExtensionUiStore } from "../../stores/extension-ui";
import { useMessagesStore } from "../../stores/messages";
import { useModelStore } from "../../stores/model";
import type { PlanApprovalStore } from "../../stores/plan-approval";
import { useQueueStore } from "../../stores/queue";
import { useSessionStore } from "../../stores/session";
import { sessionRuntimeStore } from "../../stores/session-runtime-context";
import { useSidebarPrefs } from "../../stores/sidebar-prefs";
import { useSubagentsStore } from "../../stores/subagents";
import { ensureTabRuntime, replaceTabRuntime } from "../../stores/tab-runtime";
import { useTabsStore } from "../../stores/tabs";
import { useTodoStore } from "../../stores/todo";
import { useToolsStore } from "../../stores/tools";
import { useUiStore } from "../../stores/ui";
import { useWorkspaceMode } from "../../stores/workspace-mode";
import { TabBar } from "./TabBar";

const { document, window, Event, CustomEvent, HTMLElement, Node } = parseHTML("<html><body></body></html>");
const globals = globalThis as Record<string, unknown>;
globals.document = document;
globals.window = window;
globals.Event = Event;
// The strip announces chip drags as a window event.
globals.CustomEvent = CustomEvent;
globals.HTMLElement = HTMLElement;
globals.Node = Node;
globals.IS_REACT_ACT_ENVIRONMENT = true;
globals.requestAnimationFrame = (callback: () => void) => setTimeout(callback, 0);
(window as unknown as { innerHeight: number; innerWidth: number }).innerWidth = 1024;
(window as unknown as { innerHeight: number; innerWidth: number }).innerHeight = 768;
// The switcher is anchored in viewport coordinates, outside the titlebar.
Object.defineProperty(HTMLElement.prototype, "getBoundingClientRect", {
	configurable: true,
	value: () => ({ left: 0, top: 0, right: 200, bottom: 28, width: 200, height: 28 }),
});

interface TestElement {
	textContent: string | null;
	remove(): void;
	getAttribute(name: string): string | null;
	querySelector(selector: string): TestElement | null;
	querySelectorAll(selector: string): TestElement[];
	appendChild(child: TestElement): void;
}

function ok(data: unknown): RpcResponse {
	return { type: "response", command: "test", success: true, data };
}

function listedSession(id: string, overrides: Partial<SessionInfo> = {}): SessionInfo {
	return {
		path: `/sessions/${id}.jsonl`,
		id,
		title: null,
		cwd: "/work/infron",
		created: "2026-08-16T00:00:00Z",
		modified: "2026-08-16T00:00:00Z",
		messageCount: 0,
		size: 512,
		status: "complete",
		firstMessage: "",
		...overrides,
	};
}

interface MockOmp {
	initialLanguage?: "vi";
	sidecar: { defaultWorkspace: Mock<() => Promise<string>> };
	sessions: {
		list: Mock<() => Promise<SessionInfo[]>>;
	};
	tabs: {
		list: Mock<() => Promise<IpcTabInfo[]>>;
		spawn: Mock<(payload: IpcSpawnTabPayload) => Promise<{ tabId: string } | null>>;
		close: Mock<(tabId: string) => Promise<boolean>>;
		setActive: Mock<(tabId: string) => Promise<boolean>>;
		setView: Mock<(tabId: string, visibleTabIds: string[], groups?: unknown) => Promise<boolean>>;
		setOrder: Mock<(tabIds: string[]) => Promise<boolean>>;
	};
	events: {
		onTabStatus: Mock<(callback: (payload: IpcTabStatusPayload) => void) => () => void>;
		onSessionsChanged: Mock<(callback: () => void) => () => void>;
	};
	rpc: {
		getState: Mock<() => Promise<RpcResponse>>;
		getTranscript: Mock<() => Promise<RpcResponse>>;
		getSubagents: Mock<() => Promise<RpcResponse>>;
		getGoal: Mock<() => Promise<RpcResponse>>;
		getLoopMode: Mock<() => Promise<RpcResponse>>;
		getVibeMode: Mock<() => Promise<RpcResponse>>;
		getQueue: Mock<() => Promise<RpcResponse>>;
		setSubagentSubscription: Mock<(level: string) => Promise<RpcResponse>>;
		commandForTab: Mock<(tabId: string, command: RpcCommand) => Promise<RpcResponse>>;
	};
}

function installMockOmp(): MockOmp {
	const omp: MockOmp = {
		sidecar: { defaultWorkspace: vi.fn(async () => "/default/work") },
		sessions: { list: vi.fn(async () => []) },
		tabs: {
			list: vi.fn(async () => []),
			spawn: vi.fn(async () => ({ tabId: "t9" })),
			close: vi.fn(async () => true),
			setActive: vi.fn(async () => true),
			setView: vi.fn(async () => true),
			setOrder: vi.fn(async () => true),
		},
		events: {
			onTabStatus: vi.fn(() => () => {}),
			onSessionsChanged: vi.fn(() => () => {}),
		},
		rpc: {
			getState: vi.fn(async () =>
				ok({
					sessionId: "srv",
					sessionName: null,
					sessionFile: null,
					cwd: "/srv",
					isStreaming: false,
					isCompacting: false,
					contextUsage: null,
					messageCount: 0,
					queuedMessageCount: 0,
					planModeEnabled: false,
					todoPhases: [],
				}),
			),
			getTranscript: vi.fn(async () => ok({ messages: [] })),
			getSubagents: vi.fn(async () => ok({ subagents: [] })),
			getGoal: vi.fn(async () => ok({ enabled: false })),
			getLoopMode: vi.fn(async () => ok({ enabled: false, state: "off" })),
			getVibeMode: vi.fn(async () => ok({ enabled: false })),
			getQueue: vi.fn(async () => ok({ steering: [], followUp: [] })),
			setSubagentSubscription: vi.fn(async () => ok({})),
			commandForTab: vi.fn(async (tabId, command) => {
				switch (command.type) {
					case "get_state":
						return ok({
							sessionId: "srv",
							sessionName: null,
							sessionFile: null,
							cwd: tabId === "t1" ? "/beta" : "/srv",
							isStreaming: false,
							isCompacting: false,
							contextUsage: null,
							messageCount: 0,
							queuedMessageCount: 0,
							planModeEnabled: false,
							todoPhases: [],
						});
					case "get_transcript":
						return ok({ messages: [] });
					case "get_subagents":
						return ok({ subagents: [] });
					case "get_queue":
						return ok({ steering: [], followUp: [] });
					default:
						return ok({ enabled: false });
				}
			}),
		},
	};
	(window as unknown as { omp: MockOmp }).omp = omp;
	return omp;
}

let omp: MockOmp;
let container: TestElement;
let root: Root;

async function flush(): Promise<void> {
	await act(async () => {
		const { promise, resolve } = Promise.withResolvers<void>();
		setTimeout(resolve, 0);
		await promise;
	});
}

async function mount(element: ReactElement, open = true): Promise<void> {
	container = document.createElement("div") as unknown as TestElement;
	document.body.appendChild(container as never);
	root = createRoot(container as unknown as Element);
	await act(async () => {
		root.render(<I18nProvider>{element}</I18nProvider>);
	});
	await flush();
	if (open) await click(container.querySelector("[data-session-switcher-trigger]")!);
}

/** Drive an element's React onClick (linkedom has no synthetic event system). */
async function click(element: TestElement): Promise<void> {
	const record = element as unknown as Record<string, unknown>;
	const propsKey = Object.getOwnPropertyNames(record).find(key => key.startsWith("__reactProps$"));
	const props = propsKey
		? (record[propsKey] as
				| { onClick?: (event: { stopPropagation(): void; preventDefault(): void }) => void }
				| undefined)
		: undefined;
	if (!props?.onClick) throw new Error("element onClick not found");
	await act(async () => props.onClick?.({ stopPropagation: () => {}, preventDefault: () => {} }));
	await flush();
}

/** Drive an element's React onContextMenu (linkedom has no synthetic event system). */
async function rightClick(element: TestElement): Promise<void> {
	const record = element as unknown as Record<string, unknown>;
	const propsKey = Object.getOwnPropertyNames(record).find(key => key.startsWith("__reactProps$"));
	const props = propsKey
		? (record[propsKey] as
				| { onContextMenu?: (event: { clientX: number; clientY: number; preventDefault(): void }) => void }
				| undefined)
		: undefined;
	if (!props?.onContextMenu) throw new Error("element onContextMenu not found");
	await act(async () => props.onContextMenu?.({ clientX: 80, clientY: 40, preventDefault: () => {} }));
	await flush();
}

/** Call one React handler prop of an element with a stand-in event. */
async function fire(element: TestElement, prop: string, event: Record<string, unknown> = {}): Promise<void> {
	const record = element as unknown as Record<string, unknown>;
	const propsKey = Object.getOwnPropertyNames(record).find(key => key.startsWith("__reactProps$"));
	const handler = propsKey ? (record[propsKey] as Record<string, unknown>)[prop] : undefined;
	if (typeof handler !== "function") throw new Error(`element ${prop} not found`);
	await act(async () =>
		handler({ preventDefault: () => {}, stopPropagation: () => {}, currentTarget: element, ...event }),
	);
	await flush();
}

function menuItem(label: string): TestElement | null {
	return (
		(document.body as unknown as TestElement)
			.querySelectorAll('[role="menuitem"]')
			.find(item => item.textContent?.trim() === label) ?? null
	);
}

function chips(): TestElement[] {
	return (document.body as unknown as TestElement).querySelectorAll('#omp-open-sessions [role="tab"]');
}

function tabTitles(): Array<string | null> {
	return chips().map(chip => chip.querySelector("[data-tab-title]")?.textContent ?? null);
}

function tabWorkspaces(): Array<string | null> {
	return chips().map(chip => chip.querySelector("[data-tab-workspace]")?.textContent ?? null);
}

afterEach(async () => {
	if (root) {
		await act(async () => {
			root.unmount();
		});
	}
	container?.remove();
	useTabsStore.getState().reset();
	useComposerStore.getState().reset();
	useSessionStore.getState().reset();
	useSidebarPrefs.getState().reset();
	useWorkspaceMode.setState({ defaultWorkspace: null });
	useMessagesStore.getState().reset();
	useTodoStore.getState().reset();
	useQueueStore.setState({ steering: [], followUp: [] });
	useSubagentsStore.getState().reset();
	useModelStore.getState().reset();
	useToolsStore.getState().reset();
	// The arm-confirm and worktree-prompt flags live in the UI store; a chip left
	// armed by the previous test renders ✓/✕ instead of ×, so the next test's
	// `[aria-label="Close tab"]` query finds nothing.
	useUiStore.setState({ armedCloseTab: null, worktreeClosePrompt: null });
	vi.restoreAllMocks();
	omp = installMockOmp();
});

omp = installMockOmp();

describe("TabBar", () => {
	it("shows only the active session heading until the switcher is requested", async () => {
		useTabsStore.setState({
			tabs: [
				{ kind: "agent", id: "t0", cwd: "/alpha", status: "ready", unreadDone: false, title: "First task" },
				{ kind: "agent", id: "t1", cwd: "/beta", status: "ready", unreadDone: false, title: "Second task" },
			],
			activeTabId: "t0",
		});
		await mount(<TabBar />, false);
		const trigger = container.querySelector("[data-session-switcher-trigger]")!;
		expect(trigger.textContent).toContain("First task");
		expect(trigger.textContent).toContain("alpha");
		expect(chips()).toHaveLength(0);
		await click(trigger);
		expect(chips()).toHaveLength(2);
		await click(chips()[1]!);
		expect(useTabsStore.getState().activeTabId).toBe("t1");
		expect(trigger.textContent).toContain("Second task");
		await click(trigger);
		expect(chips()).toHaveLength(0);
	});
	it("keeps unanswered prompts visible in parked tabs, clears only answered prompts, and follows runtime replacement", async () => {
		useTabsStore.setState({
			tabs: ["t0", "t1"].map(id => ({
				id,
				kind: "agent",
				cwd: "/work",
				title: id,
				status: "ready",
				unreadDone: false,
			})),
			activeTabId: "t0",
		});
		ensureTabRuntime("t0");
		ensureTabRuntime("t1");
		await mount(<TabBar />);
		const extensions = sessionRuntimeStore<ExtensionUiStore>("t1", "extensionUi")!;
		const plan = sessionRuntimeStore<PlanApprovalStore>("t0", "planApproval")!;
		await act(async () =>
			extensions.getState().pushRequest({
				type: "extension_ui_request",
				id: "status",
				method: "setStatus",
				statusKey: "info",
				statusText: "Working",
			}),
		);
		expect(chips().filter(chip => chip.getAttribute("data-needs-reply") !== null)).toHaveLength(0);
		await act(async () =>
			extensions
				.getState()
				.pushRequest({ type: "extension_ui_request", id: "question", method: "input", title: "Answer?" }),
		);
		expect(chips()[1].getAttribute("data-needs-reply")).toBe("true");
		expect(chips()[1].textContent).toContain("Needs reply");
		await act(async () => useTabsStore.setState({ activeTabId: "t1" }));
		expect(chips()[1].getAttribute("data-needs-reply")).toBe("true");
		await act(async () =>
			plan.getState().showProposal({ planFilePath: "/work/plan.md", planContent: "Review", options: ["execute"] }),
		);
		expect(container.querySelector(".omp-tab-attention-jump")?.textContent).toContain("Needs reply · 2");
		await act(async () => extensions.getState().removeRequest("question"));
		expect(chips()[1].getAttribute("data-needs-reply")).toBeNull();
		expect(chips()[0].getAttribute("data-needs-reply")).toBe("true");
		await act(async () => replaceTabRuntime("t0"));
		expect(container.querySelector(".omp-tab-attention-jump")).toBeNull();
		await act(async () =>
			sessionRuntimeStore<ExtensionUiStore>("t0", "extensionUi")!.getState().pushRequest({
				type: "extension_ui_request",
				id: "new-question",
				method: "confirm",
				title: "Continue?",
				message: "Confirm the next action",
			}),
		);
		expect(chips()[0].getAttribute("data-needs-reply")).toBe("true");
		await act(async () =>
			sessionRuntimeStore<ExtensionUiStore>("t0", "extensionUi")!.getState().removeRequest("new-question"),
		);
		expect(container.querySelector(".omp-tab-attention-jump")).toBeNull();
	});

	it("uses the restored session path before session_info arrives and matches the sidebar title", async () => {
		const firstMessage = "当前本地已修改代码,是否可以合并到 main 分支并完成全部验证";
		omp.sessions.list.mockResolvedValue([listedSession("s-infron", { firstMessage, messageCount: 2 })]);
		useTabsStore.setState({
			tabs: [
				{
					kind: "agent",
					id: "t0",
					// Exact restore race: GET_TABS already knows the transcript path,
					// but session_info_update has not supplied sessionId/title yet.
					sessionPath: "/sessions/s-infron.jsonl",
					cwd: "/work/infron",
					status: "ready",
					unreadDone: false,
				},
			],
			activeTabId: "t0",
			bundles: new Map(),
		});

		await mount(<TabBar />);

		expect(chips()[0]?.textContent).toContain(firstMessage);
		expect(chips()[0]?.getAttribute("title")).toBe(`${firstMessage} - infron`);
		expect(chips()[0]?.querySelector(".truncate")).not.toBeNull();
	});

	it("keeps indexed subagent sessions out of the tab strip while retaining their runtime", async () => {
		omp.sessions.list.mockResolvedValue([
			listedSession("parent", { title: "Main conversation" }),
			listedSession("child", { title: "Agent transcript", subagent: true }),
		]);
		useTabsStore.setState({
			tabs: [
				{
					kind: "agent",
					id: "parent-tab",
					sessionId: "parent",
					cwd: "/work/infron",
					status: "ready",
					unreadDone: false,
				},
				{
					kind: "agent",
					id: "child-tab",
					sessionPath: "/sessions/child.jsonl",
					cwd: "/work/infron",
					status: "ready",
					unreadDone: false,
				},
			],
			activeTabId: "parent-tab",
		});

		await mount(<TabBar />);

		expect(tabTitles()).toEqual(["Main conversation"]);
		expect(omp.tabs.close).not.toHaveBeenCalledWith("child-tab");
	});

	it("removes a truly empty startup placeholder after a real session tab exists", async () => {
		omp.sessions.list.mockResolvedValue([
			listedSession("s-empty"),
			listedSession("s-real", { firstMessage: "Real work", messageCount: 2 }),
		]);
		useTabsStore.setState({
			tabs: [
				{
					kind: "chat",
					id: "t-empty",
					sessionId: "s-empty",
					cwd: "/neutral",
					status: "ready",
					placeholder: true,
					unreadDone: false,
				},
				{
					kind: "agent",
					id: "t-real",
					sessionId: "s-real",
					cwd: "/work/infron",
					status: "ready",
					placeholder: false,
					unreadDone: false,
				},
			],
			activeTabId: "t-real",
			bundles: new Map(),
		});

		await mount(<TabBar />);
		await flush();

		expect(omp.tabs.close).toHaveBeenCalledWith("t-empty");
		expect(useTabsStore.getState().tabs.map(tab => tab.id)).toEqual(["t-real"]);
	});

	it("keeps an empty startup tab when it contains an unsent draft", async () => {
		omp.sessions.list.mockResolvedValue([
			listedSession("s-empty"),
			listedSession("s-real", { firstMessage: "Real work", messageCount: 2 }),
		]);
		useTabsStore.setState({
			tabs: [
				{
					kind: "chat",
					id: "t-empty",
					sessionId: "s-empty",
					cwd: "/neutral",
					status: "ready",
					placeholder: true,
					unreadDone: false,
				},
				{
					kind: "agent",
					id: "t-real",
					sessionId: "s-real",
					cwd: "/work/infron",
					status: "ready",
					placeholder: false,
					unreadDone: false,
				},
			],
			activeTabId: "t-empty",
			bundles: new Map(),
		});
		useComposerStore.getState().setDraft("do not lose this");

		await mount(<TabBar />);
		await flush();

		expect(omp.tabs.close).not.toHaveBeenCalled();
		expect(useTabsStore.getState().tabs.map(tab => tab.id)).toEqual(["t-empty", "t-real"]);
	});

	it("renders one chip per tab with title or cwd basename and marks the active tab", async () => {
		useTabsStore.setState({
			tabs: [
				{ kind: "agent", id: "t0", cwd: "/work/alpha", status: "ready", title: "Alpha plan", unreadDone: false },
				{ kind: "agent", id: "t1", cwd: "/work/beta", status: "ready", unreadDone: false },
			],
			activeTabId: "t1",
			bundles: new Map(),
		});
		await mount(<TabBar />);

		const rendered = chips();
		expect(rendered).toHaveLength(2);
		expect(rendered[0]?.textContent).toContain("Alpha plan");
		// No title → cwd basename fallback.
		expect(rendered[1]?.textContent).toContain("beta");
		expect(rendered[1]?.getAttribute("aria-selected")).toBe("true");
		expect(rendered[0]?.getAttribute("aria-selected")).toBe("false");
		expect(tabWorkspaces()).toEqual(["alpha", "beta"]);
	});

	it("exposes a long title and workspace in the tooltip", async () => {
		useTabsStore.setState({
			tabs: [
				{
					kind: "agent",
					id: "t0",
					cwd: "/work/alpha",
					status: "ready",
					title: "A deliberately long session title",
					unreadDone: false,
				},
				{ kind: "agent", id: "t1", cwd: "/work/beta", status: "ready", title: "Short", unreadDone: false },
			],
			activeTabId: "t0",
			bundles: new Map(),
		});
		await mount(<TabBar />);

		const [longChip] = chips();
		expect(longChip?.getAttribute("title")).toBe("A deliberately long session title - alpha");
	});

	it("hides the close button at the single-tab floor and shows it with two tabs", async () => {
		useTabsStore.setState({
			tabs: [{ kind: "agent", id: "t0", cwd: "/alpha", status: "ready", unreadDone: false }],
			activeTabId: "t0",
			bundles: new Map(),
		});
		await mount(<TabBar />);
		expect(chips().flatMap(chip => chip.querySelectorAll("button"))).toHaveLength(0);

		useTabsStore.setState({
			tabs: [
				{ kind: "agent", id: "t0", cwd: "/alpha", status: "ready", unreadDone: false },
				{ kind: "agent", id: "t1", cwd: "/beta", status: "ready", unreadDone: false },
			],
		});
		await flush();
		expect(chips().flatMap(chip => chip.querySelectorAll("button")).length).toBeGreaterThan(0);
	});

	it("renders status dots for running and completed tabs", async () => {
		useTabsStore.setState({
			tabs: [
				{ kind: "agent", id: "t0", cwd: "/alpha", status: "running", unreadDone: false },
				{ kind: "agent", id: "t1", cwd: "/beta", status: "ready", unreadDone: true },
			],
			activeTabId: "t0",
			bundles: new Map(),
		});
		await mount(<TabBar />);

		const rendered = chips();
		expect(rendered.every(chip => chip.querySelector(".omp-tab-signal") !== null)).toBe(true);
		expect(rendered.every(chip => chip.getAttribute("class")?.includes("overflow-hidden"))).toBe(true);
		expect(rendered[0]?.querySelector(".omp-signal-light--active")).not.toBeNull();
		expect(rendered[1]?.querySelector(".omp-signal-light--active")).toBeNull();
		expect(rendered[0]?.querySelector('[aria-label="Working"]')).not.toBeNull();
		expect(rendered[1]?.querySelector('[aria-label="Run completed"]')).not.toBeNull();
		expect(rendered.every(chip => chip.getAttribute("draggable") === "true")).toBe(true);
	});

	it("right-click pairs two tabs into one merged chip and separates them again", async () => {
		useTabsStore.setState({
			tabs: [
				{ kind: "agent", id: "t0", cwd: "/alpha", status: "ready", unreadDone: false },
				{ kind: "agent", id: "t1", cwd: "/beta", status: "ready", unreadDone: false },
				{ kind: "agent", id: "t2", cwd: "/gamma", status: "ready", unreadDone: false },
			],
			activeTabId: "t0",
			split: null,
			bundles: new Map(),
		});
		await mount(<TabBar />);

		await rightClick(chips()[2]!);
		await click(menuItem("Split right")!);
		const pair = { axis: "columns", firstTabId: "t0", secondTabId: "t2", ratio: 0.5 };
		expect(useTabsStore.getState()).toMatchObject({ activeTabId: "t2", split: pair, groups: [pair] });
		expect(omp.tabs.setView).toHaveBeenCalledWith("t2", ["t0", "t2"], [pair]);
		// One merged chip, its halves in pane order, ahead of the single tab.
		const merged = (document.body as unknown as TestElement).querySelectorAll("#omp-open-sessions [data-tab-pair]");
		expect(merged).toHaveLength(1);
		expect(merged[0]?.querySelectorAll('[role="tab"]').map(chip => chip.getAttribute("id"))).toEqual([
			"omp-tab-t0",
			"omp-tab-t2",
		]);
		expect(chips().map(chip => chip.getAttribute("id"))).toEqual(["omp-tab-t0", "omp-tab-t2", "omp-tab-t1"]);

		await click(chips()[2]!);
		expect(document.querySelectorAll("#omp-open-sessions [data-tab-pair]")).toHaveLength(1);
		await click(chips()[1]!);

		await rightClick(chips()[1]!);
		await click(menuItem("Separate pair")!);
		expect(useTabsStore.getState().split).toBeNull();
		expect(useTabsStore.getState().activeTabId).toBe("t2");
		expect(omp.tabs.setView).toHaveBeenLastCalledWith("t2", ["t2"], []);
		expect(document.querySelectorAll("#omp-open-sessions [data-tab-pair]")).toHaveLength(0);
	});

	it("dropping a dragged chip on the near or far half of another moves it there", async () => {
		useTabsStore.setState({
			tabs: ["t0", "t1", "t2"].map(id => ({ kind: "agent", id, cwd: `/${id}`, status: "ready", unreadDone: false })),
			activeTabId: "t0",
			bundles: new Map(),
		});
		await mount(<TabBar />);
		const rect = { left: 100, right: 200, width: 100, top: 0, bottom: 32, height: 32 };
		const over = (chip: TestElement, clientY: number) => ({
			clientY,
			dataTransfer: { dropEffect: "none" },
			currentTarget: { ...chip, getBoundingClientRect: () => rect, contains: () => false },
		});

		await fire(chips()[2]!, "onDragStart", { dataTransfer: { setData: () => {}, effectAllowed: "none" } });
		await fire(chips()[0]!, "onDragOver", over(chips()[0]!, 8));
		expect(chips()[0]?.getAttribute("data-drop")).toBe("before");
		await fire(chips()[0]!, "onDrop", over(chips()[0]!, 8));
		expect(useTabsStore.getState().tabs.map(tab => tab.id)).toEqual(["t2", "t0", "t1"]);

		await fire(chips()[0]!, "onDragStart", { dataTransfer: { setData: () => {}, effectAllowed: "none" } });
		await fire(chips()[1]!, "onDrop", over(chips()[1]!, 24));
		expect(useTabsStore.getState().tabs.map(tab => tab.id)).toEqual(["t0", "t2", "t1"]);
		await vi.waitFor(() => expect(omp.tabs.setOrder).toHaveBeenLastCalledWith(["t0", "t2", "t1"]));
	});

	it("right-click Split with finds a partner by title or workspace without offering the anchor", async () => {
		useTabsStore.setState({
			tabs: [
				{ kind: "agent", id: "t0", cwd: "/alpha", status: "ready", unreadDone: false, title: "Fix login" },
				{ kind: "agent", id: "t1", cwd: "/beta", status: "ready", unreadDone: false, title: "Write docs" },
				{ kind: "agent", id: "t2", cwd: "/gamma", status: "ready", unreadDone: false, title: "Ship release" },
			],
			activeTabId: "t0",
			bundles: new Map(),
		});
		await mount(<TabBar />);

		await rightClick(chips()[2]!);
		await click(menuItem("Split with…")!);
		const body = document.body as unknown as TestElement;
		expect(body.querySelector('[role="dialog"]')?.getAttribute("aria-label")).toBe("Show beside “Ship release”");
		expect(body.querySelectorAll('[role="option"]')).toHaveLength(2);
		const input = body.querySelector('[aria-label="Search tabs"]')!;
		await fire(input, "onChange", { target: { value: "docs" } });
		const options = body.querySelectorAll('[role="option"]');
		expect(options.map(option => option.textContent)).toEqual([expect.stringContaining("Write docs")]);
		await fire(input, "onChange", { target: { value: "alpha" } });
		const workspaceMatch = body.querySelectorAll('[role="option"]');
		expect(workspaceMatch.map(option => option.textContent)).toEqual([expect.stringContaining("Fix login")]);
		await click(workspaceMatch[0]!);

		const pair = { axis: "columns", firstTabId: "t2", secondTabId: "t0", ratio: 0.5 };
		expect(useTabsStore.getState()).toMatchObject({ activeTabId: "t0", split: pair });
		expect(omp.tabs.setView).toHaveBeenCalledWith("t0", ["t2", "t0"], [pair]);
		expect(body.querySelector('[aria-label="Search tabs"]')).toBeNull();
	});

	it("right-click closes tabs to either side or replaces all original tabs", async () => {
		useTabsStore.setState({
			tabs: [
				{ kind: "agent", id: "t0", cwd: "/alpha", status: "ready", unreadDone: false },
				{ kind: "agent", id: "t1", cwd: "/beta", status: "ready", unreadDone: false },
				{ kind: "agent", id: "t2", cwd: "/gamma", status: "ready", unreadDone: false },
				{ kind: "agent", id: "t3", cwd: "/delta", status: "ready", unreadDone: false },
			],
			activeTabId: "t2",
			bundles: new Map(),
		});
		await mount(<TabBar />);

		await rightClick(chips()[2]!);
		expect(menuItem("Close tabs to the left")).not.toBeNull();
		expect(menuItem("Close tabs to the right")).not.toBeNull();
		expect(menuItem("Close all tabs")).not.toBeNull();
		await click(menuItem("Close tabs to the left")!);
		expect(useTabsStore.getState().tabs.map(tab => tab.id)).toEqual(["t2", "t3"]);

		await rightClick(chips()[0]!);
		await click(menuItem("Close tabs to the right")!);
		expect(useTabsStore.getState().tabs.map(tab => tab.id)).toEqual(["t2"]);

		await rightClick(chips()[0]!);
		await click(menuItem("Close all tabs")!);
		await flush();
		expect(omp.tabs.spawn).toHaveBeenCalledWith({ cwd: "/gamma", sessionPath: undefined, kind: "agent" });
		expect(useTabsStore.getState().tabs.map(tab => tab.id)).toEqual(["t9"]);
		expect(omp.tabs.close.mock.calls.map(([id]) => id)).toEqual(["t0", "t1", "t3", "t2"]);
	});

	it("closes background tabs from their context menu without closing either visible split pane", async () => {
		const pair = { axis: "columns", firstTabId: "t0", secondTabId: "t1", ratio: 0.5 } as const;
		useTabsStore.setState({
			tabs: [
				{ kind: "agent", id: "t0", cwd: "/alpha", status: "ready", unreadDone: false },
				{ kind: "agent", id: "t1", cwd: "/beta", status: "ready", unreadDone: false },
				{ kind: "agent", id: "t2", cwd: "/gamma", status: "ready", unreadDone: false },
				{ kind: "agent", id: "t3", cwd: "/delta", status: "running", unreadDone: false },
			],
			activeTabId: "t0",
			split: pair,
			groups: [pair],
			bundles: new Map(),
		});
		await mount(<TabBar />);
		await rightClick(chips()[2]!);

		const action = () => menuItem("Close all inactive tabs")!;
		expect(action().getAttribute("disabled")).not.toBeNull();
		await act(async () => {
			useTabsStore.setState(state => ({
				tabs: state.tabs.map(tab => (tab.id === "t3" ? { ...tab, status: "ready" } : tab)),
			}));
		});
		await click(action());

		expect(useTabsStore.getState().tabs.map(tab => tab.id)).toEqual(["t0", "t1"]);
		expect(useTabsStore.getState()).toMatchObject({ activeTabId: "t0", split: pair });
		await rightClick(chips()[0]!);
		expect(action().getAttribute("disabled")).not.toBeNull();
	});

	it("clicking a chip switches tabs; the New Tab command starts without a project", async () => {
		useTabsStore.setState({
			tabs: [
				{ kind: "agent", id: "t0", cwd: "/alpha", status: "ready", unreadDone: false },
				{ kind: "agent", id: "t1", cwd: "/beta", status: "ready", unreadDone: false },
			],
			activeTabId: "t0",
			bundles: new Map(),
		});
		// Hydrate on the switch pulls the target sidecar's state.
		omp.rpc.getState.mockResolvedValue(
			ok({
				sessionId: "srv",
				sessionName: null,
				sessionFile: null,
				cwd: "/beta",
				isStreaming: false,
				isCompacting: false,
				contextUsage: null,
				messageCount: 0,
				queuedMessageCount: 0,
				planModeEnabled: false,
				todoPhases: [],
			}),
		);
		await mount(<TabBar />);

		await click(chips()[1]!);
		expect(omp.tabs.setActive).toHaveBeenCalledWith("t1");
		expect(useTabsStore.getState().activeTabId).toBe("t1");

		const command = buildCurrentCommandMenu([]).find(item => item.name === "new-tab")?.affordance;
		if (command?.kind !== "action") throw new Error("New Tab command not found");
		await act(async () => {
			await command.run();
		});
		expect(omp.tabs.spawn).toHaveBeenCalledWith({
			cwd: undefined,
			defaultWorkspace: true,
			sessionPath: undefined,
			kind: "agent",
			worktree: undefined,
		});
	});

	it("the New Chat Tab command spawns a chat in the current cwd", async () => {
		useTabsStore.setState({
			tabs: [{ kind: "agent", id: "t0", cwd: "/beta", status: "ready", unreadDone: false }],
			activeTabId: "t0",
			bundles: new Map(),
		});
		useSessionStore.setState({ cwd: "/beta" });
		await mount(<TabBar />);

		const command = buildCurrentCommandMenu([]).find(item => item.name === "new-chat-tab")?.affordance;
		if (command?.kind !== "action") throw new Error("New Chat Tab command not found");
		await act(async () => {
			await command.run();
		});
		expect(omp.tabs.spawn).toHaveBeenCalledWith({ cwd: "/beta", sessionPath: undefined, kind: "chat" });
	});

	it("keeps tab actions and creation shortcuts off the strip", async () => {
		useTabsStore.setState({
			tabs: [
				{ kind: "agent", id: "t0", cwd: "/beta", status: "ready", unreadDone: false },
				{ kind: "agent", id: "t1", cwd: "/alpha", status: "ready", unreadDone: false },
			],
			activeTabId: "t0",
			bundles: new Map(),
		});
		await mount(<TabBar />);

		for (const label of ["New Agent Tab", "New Chat Tab", "New Worktree Tab", "All tabs", "Tab actions"]) {
			expect(container.querySelector(`[aria-label="${label}"]`)).toBeNull();
		}
		expect(container.querySelector('[role="menu"]')).toBeNull();
	});

	it("clicking a background chip's close releases it without switching", async () => {
		useTabsStore.setState({
			tabs: [
				{ kind: "agent", id: "t0", cwd: "/alpha", status: "ready", unreadDone: false },
				{ kind: "agent", id: "t1", cwd: "/beta", status: "ready", unreadDone: false },
			],
			activeTabId: "t0",
			bundles: new Map(),
		});
		await mount(<TabBar />);

		const close = chips()[1]?.querySelector("button");
		expect(close).not.toBeNull();
		await click(close!);

		expect(omp.tabs.close).toHaveBeenCalledWith("t1");
		expect(useTabsStore.getState().tabs.map(tab => tab.id)).toEqual(["t0"]);
		expect(useTabsStore.getState().activeTabId).toBe("t0");
		expect(omp.tabs.setActive).not.toHaveBeenCalled();
	});
});

describe("TabBar close confirm", () => {
	const sleep = (ms: number) => {
		const { promise, resolve } = Promise.withResolvers<void>();
		setTimeout(resolve, ms);
		return promise;
	};

	function seedRunning(): void {
		useTabsStore.setState({
			tabs: [
				{ kind: "agent", id: "t0", cwd: "/alpha", status: "ready", unreadDone: false },
				{ kind: "agent", id: "t1", cwd: "/beta", status: "running", unreadDone: false },
			],
			activeTabId: "t0",
			bundles: new Map(),
		});
	}

	it("closing a running tab arms an inline confirm; the ✓ executes the close", async () => {
		seedRunning();
		await mount(<TabBar />);

		await click(chips()[1]!.querySelector('[aria-label="Close tab"]')!);

		// Armed, not executed: the chip swaps its label for the warning + ✓/✕.
		expect(omp.tabs.close).not.toHaveBeenCalled();
		expect(chips()[1]?.textContent).toContain("Close tab? The running task will be aborted");
		expect(chips()[1]?.querySelector('[aria-label="Close tab"]')).toBeNull();

		await click(chips()[1]!.querySelector('[aria-label="Confirm"]')!);

		expect(omp.tabs.close).toHaveBeenCalledWith("t1");
		expect(useTabsStore.getState().tabs.map(tab => tab.id)).toEqual(["t0"]);
	});

	it("the ✕ cancels the armed close and restores the chip", async () => {
		seedRunning();
		await mount(<TabBar />);

		await click(chips()[1]!.querySelector('[aria-label="Close tab"]')!);
		expect(chips()[1]?.textContent).toContain("Close tab? The running task will be aborted");

		await click(chips()[1]!.querySelector('[aria-label="Cancel"]')!);

		expect(omp.tabs.close).not.toHaveBeenCalled();
		expect(chips()[1]?.textContent).not.toContain("Close tab? The running task will be aborted");
		expect(chips()[1]?.querySelector('[aria-label="Close tab"]')).not.toBeNull();
	});

	it("Escape cancels the armed close and claims the key, so the run it protects keeps going", async () => {
		seedRunning();
		await mount(<TabBar />);
		await click(chips()[1]!.querySelector('[aria-label="Close tab"]')!);

		// App stops the active run on any Escape nobody claimed.
		const keydown = Object.assign(new Event("keydown", { cancelable: true }), { key: "Escape" });
		await act(async () => {
			window.dispatchEvent(keydown);
		});

		expect(keydown.defaultPrevented).toBe(true);
		expect(useUiStore.getState().armedCloseTab).toBeNull();
		expect(chips()[1]?.querySelector('[aria-label="Close tab"]')).not.toBeNull();
		expect(omp.tabs.close).not.toHaveBeenCalled();
	});

	it("the armed close auto-cancels after the timeout", async () => {
		// Real timers + a short injected window (bun-test compatible).
		seedRunning();
		await mount(<TabBar confirmCloseMs={25} />);

		await click(chips()[1]!.querySelector('[aria-label="Close tab"]')!);
		expect(chips()[1]?.textContent).toContain("Close tab? The running task will be aborted");

		await act(async () => {
			await sleep(60);
		});

		expect(omp.tabs.close).not.toHaveBeenCalled();
		expect(chips()[1]?.querySelector('[aria-label="Confirm"]')).toBeNull();
		expect(chips()[1]?.querySelector('[aria-label="Close tab"]')).not.toBeNull();
	});

	it("a starting tab arms, and so does the active tab's live stream", async () => {
		useTabsStore.setState({
			tabs: [
				{ kind: "agent", id: "t0", cwd: "/alpha", status: "ready", unreadDone: false },
				{ kind: "agent", id: "t1", cwd: "/beta", status: "starting", unreadDone: false },
			],
			activeTabId: "t0",
			bundles: new Map(),
		});
		await mount(<TabBar />);

		// t1's sidecar is still booting — closing kills the launch, so it arms.
		await click(chips()[1]!.querySelector('[aria-label="Close tab"]')!);
		expect(omp.tabs.close).not.toHaveBeenCalled();
		expect(chips()[1]?.textContent).toContain("Close tab? The running task will be aborted");

		// The active tab's status push says ready, but the foreground stream is
		// live — foreground knowledge wins and the close arms.
		useSessionStore.setState({ isStreaming: true });
		await flush();
		await click(chips()[0]!.querySelector('[aria-label="Close tab"]')!);
		expect(omp.tabs.close).not.toHaveBeenCalled();
		expect(chips()[0]?.textContent).toContain("Close tab? The running task will be aborted");
	});

	it("closing an idle tab is immediate, active tab included", async () => {
		useTabsStore.setState({
			tabs: [
				{ kind: "agent", id: "t0", cwd: "/alpha", status: "ready", unreadDone: false },
				{ kind: "agent", id: "t1", cwd: "/beta", status: "ready", unreadDone: false },
			],
			activeTabId: "t0",
			bundles: new Map(),
		});
		await mount(<TabBar />);

		// The active-but-idle tab closes with no confirm interlude.
		await click(chips()[0]!.querySelector('[aria-label="Close tab"]')!);
		expect(omp.tabs.close).toHaveBeenCalledWith("t0");
		expect(useTabsStore.getState().tabs.map(tab => tab.id)).toEqual(["t1"]);
	});

	it("⌘W and File → Close Tab leave the chip in exactly the × confirm state", async () => {
		useTabsStore.setState({
			tabs: [
				{ kind: "agent", id: "t0", cwd: "/alpha", status: "running", unreadDone: false },
				{ kind: "agent", id: "t1", cwd: "/beta", status: "ready", unreadDone: false },
			],
			activeTabId: "t0",
			bundles: new Map(),
		});
		await mount(<TabBar />);

		// The keystroke goes through the same rules as the button, so the chip the
		// user sees after ⌘W is the armed one — no second, divergent confirm UI.
		expect(closeActiveTab()).toBe("armed");
		await flush();
		expect(chips()[0]?.querySelector('[aria-label="Close tab"]')).toBeNull();
		expect(chips()[0]?.textContent).toContain("Close tab? The running task will be aborted");
		expect(useUiStore.getState().armedCloseTab).toEqual({ tabId: "t0" });

		// ✓ on that chip finishes the close.
		await click(chips()[0]!.querySelector('[aria-label="Confirm"]')!);
		expect(omp.tabs.close).toHaveBeenCalledWith("t0");
		expect(useUiStore.getState().armedCloseTab).toBeNull();
	});

	it("an idle worktree tab's × routes to the cleanup prompt, never straight to close (plan/20)", async () => {
		useTabsStore.setState({
			tabs: [
				{ kind: "agent", id: "t0", cwd: "/alpha", status: "ready", unreadDone: false },
				{
					kind: "agent",
					id: "t1",
					cwd: "/wt/gui-fix-deadbeef",
					status: "ready",
					unreadDone: false,
					worktree: { name: "fix", branch: "omp/gui/fix", baseCwd: "/alpha" },
				},
			],
			activeTabId: "t0",
			bundles: new Map(),
		});
		await mount(<TabBar />);

		// The chip carries the worktree marker + branch tooltip…
		expect(chips()[1]?.getAttribute("title")).toBe("fix - gui-fix-deadbeef - omp/gui/fix");
		expect(chips()[1]?.textContent).toContain("fix");

		// …and its × opens the cleanup prompt WITHOUT closing the tab.
		await click(chips()[1]!.querySelector('[aria-label="Close tab"]')!);
		expect(omp.tabs.close).not.toHaveBeenCalled();
		expect(useTabsStore.getState().tabs.map(tab => tab.id)).toEqual(["t0", "t1"]);
		expect(useUiStore.getState().worktreeClosePrompt).toEqual({ tabId: "t1" });
	});
});

describe("TabBar chip labels (F-HYDRATE)", () => {
	it("localizes the internal Work workspace without translating project or custom session names", async () => {
		omp.initialLanguage = "vi";
		useTabsStore.setState({
			tabs: [
				{ kind: "agent", id: "t0", cwd: "/default/work", status: "ready", unreadDone: false },
				{ kind: "agent", id: "t1", cwd: "/default/work", status: "ready", unreadDone: false },
				{ kind: "agent", id: "t2", cwd: "/project/work", status: "ready", unreadDone: false },
				{ kind: "agent", id: "t3", cwd: "/default/work", title: "work", status: "ready", unreadDone: false },
			],
			activeTabId: "t0",
			bundles: new Map(),
		});
		await mount(<TabBar />);
		expect(tabTitles()).toEqual(["Phiên mới", "Phiên mới #2", "work", "work"]);
		expect(tabWorkspaces()).toEqual(["Công việc", "Công việc", "work", "Công việc"]);
	});

	it("disambiguates identical untitled labels with an index suffix in tab order", async () => {
		useTabsStore.setState({
			tabs: [
				{ kind: "agent", id: "t0", cwd: "/work/gui", status: "ready", unreadDone: false },
				{ kind: "agent", id: "t1", cwd: "/other/gui", status: "ready", unreadDone: false },
				{ kind: "agent", id: "t2", cwd: "/tmp/gui", status: "ready", unreadDone: false },
			],
			activeTabId: "t0",
			bundles: new Map(),
		});
		await mount(<TabBar />);

		const rendered = chips();
		expect(rendered).toHaveLength(3);
		// First occurrence stays bare; later collisions number from #2.
		expect(tabTitles()).toEqual(["gui", "gui #2", "gui #3"]);
		expect(tabWorkspaces()).toEqual(["gui", "gui", "gui"]);
	});

	it("prefers the session title and never suffixes titled tabs", async () => {
		useTabsStore.setState({
			tabs: [
				{ kind: "agent", id: "t0", cwd: "/work/gui", status: "ready", unreadDone: false },
				{ kind: "agent", id: "t1", cwd: "/other/gui", status: "ready", title: "Release plan", unreadDone: false },
			],
			activeTabId: "t0",
			bundles: new Map(),
		});
		await mount(<TabBar />);

		// The titled tab left the collision set, so the untitled chip stays bare.
		expect(tabTitles()).toEqual(["gui", "Release plan"]);
	});

	it("drops the suffix once a colliding tab gains a title", async () => {
		useTabsStore.setState({
			tabs: [
				{ kind: "agent", id: "t0", cwd: "/work/gui", status: "ready", unreadDone: false },
				{ kind: "agent", id: "t1", cwd: "/other/gui", status: "ready", unreadDone: false },
			],
			activeTabId: "t0",
			bundles: new Map(),
		});
		await mount(<TabBar />);
		expect(tabTitles()).toEqual(["gui", "gui #2"]);

		// The auto-title arrives via TAB_STATUS: labels recompute immediately.
		useTabsStore
			.getState()
			.applyTabStatus({ kind: "agent", tabId: "t1", cwd: "/other/gui", status: "ready", title: "Fix races" });
		await flush();
		expect(tabTitles()).toEqual(["gui", "Fix races"]);
	});

	it("uses the sidebar workspace alias as the visible tab subtitle", async () => {
		useSidebarPrefs.setState({ groupAliases: { "/work/infron": "Production API" } });
		useTabsStore.setState({
			tabs: [{ kind: "agent", id: "t0", cwd: "/work/infron", status: "ready", unreadDone: false }],
			activeTabId: "t0",
			bundles: new Map(),
		});
		await mount(<TabBar />);

		expect(tabWorkspaces()).toEqual(["Production API"]);
	});
});
