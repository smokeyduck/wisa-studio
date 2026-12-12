/**
 * Sidebar integration contracts: Work and project sessions,
 * context menus, pinned-first ordering, per-task busy gates, and tab-first opening.
 * Same linkedom + react-dom harness as TabBar.test.tsx.
 */

import { parseHTML } from "linkedom";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, type Mock, vi } from "vitest";
import type { SessionInfo } from "../../../shared/ipc-types";
import type { AgentMessage } from "../../../shared/rpc-types";
import { useSidebarRecency } from "../../hooks/use-sidebar-recency";
import { buildCurrentCommandMenu } from "../../lib/command-registry";
import { I18nProvider } from "../../lib/i18n";
import { useAgentPagesStore } from "../../stores/agent-pages";
import { useAppPluginsStore } from "../../stores/app-plugins";
import type { MessagesStore } from "../../stores/messages";
import { useSessionStore } from "../../stores/session";
import { deleteSessionRuntime, sessionRuntimeStore } from "../../stores/session-runtime-context";
import { useSidebarPrefs } from "../../stores/sidebar-prefs";
import type { SubagentsStore } from "../../stores/subagents";
import { createTabRuntime } from "../../stores/tab-runtime";
import { useTabsStore } from "../../stores/tabs";
import { useToastStore } from "../../stores/toast";
import { useTurnNoticesStore } from "../../stores/turn-notices";
import { useUiStore } from "../../stores/ui";
import { useWorkspaceMode } from "../../stores/workspace-mode";
import { Sidebar } from "./Sidebar";
import { ToolIndexPage } from "./ToolIndexPage";

const { document, window, Event, HTMLElement, Node } = parseHTML("<html><body></body></html>");

const globals = globalThis as Record<string, unknown>;
globals.document = document;
globals.window = window;
globals.Event = Event;
globals.HTMLElement = HTMLElement;
globals.Node = Node;
globals.IS_REACT_ACT_ENVIRONMENT = true;
globals.requestAnimationFrame = (callback: () => void) => setTimeout(callback, 0);
(HTMLElement.prototype as unknown as { select: () => void }).select = () => {};

interface TestElement {
	textContent: string | null;
	remove: () => void;
	getAttribute: (name: string) => string | null;
	querySelector: (selector: string) => TestElement | null;
	querySelectorAll: (selector: string) => TestElement[];
}

interface MockOmp {
	sidecar: {
		defaultWorkspace: Mock<() => Promise<string>>;
		selectProject: Mock<() => Promise<string | null>>;
		setProject: Mock<(cwd: string) => Promise<boolean>>;
	};
	sessions: {
		list: Mock<(scope: string) => Promise<SessionInfo[]>>;
		delete: Mock<(path: string) => Promise<void>>;
		rename: Mock<(path: string, name: string) => Promise<void>>;
		search: Mock<(query: string, scope: string) => Promise<string[]>>;
		openInNewWindow: Mock<(payload: { sessionPath?: string }) => Promise<boolean>>;
	};
	events: {
		onSessionsChanged: Mock<() => () => void>;
		onTabStatus: Mock<() => () => void>;
		onMenuAction: Mock<() => () => void>;
	};
	tabs: {
		list: Mock<() => Promise<unknown[]>>;
		spawn: Mock<(payload: unknown) => Promise<{ tabId: string; cwd?: string } | null>>;
		setActive: Mock<(tabId: string) => Promise<boolean>>;
		close: Mock<(tabId: string) => Promise<boolean>>;
		getSessionOwner: Mock<(path: string) => Promise<null>>;
	};
	prefs: {
		get: Mock<(key: string) => Promise<unknown>>;
		set: Mock<(key: string, value: unknown) => Promise<void>>;
	};
	rpc: Record<string, Mock<(...args: unknown[]) => Promise<unknown>>>;
}

function installMockOmp(sessionList: SessionInfo[]): MockOmp {
	const prefs = new Map<string, unknown>();
	const omp: MockOmp = {
		sidecar: {
			defaultWorkspace: vi.fn(async () => "/default/work"),
			selectProject: vi.fn(async () => null),
			setProject: vi.fn(async () => true),
		},
		sessions: {
			list: vi.fn(async () => sessionList),
			delete: vi.fn(async () => {}),
			rename: vi.fn(async () => {}),
			search: vi.fn(async () => []),
			openInNewWindow: vi.fn(async () => true),
		},
		events: {
			onSessionsChanged: vi.fn(() => () => {}),
			onTabStatus: vi.fn(() => () => {}),
			onMenuAction: vi.fn(() => () => {}),
		},
		tabs: {
			list: vi.fn(async () => []),
			spawn: vi.fn(async payload => ({
				tabId: "t-new",
				...((payload as { defaultWorkspace?: boolean }).defaultWorkspace ? { cwd: "/default/work" } : {}),
			})),
			setActive: vi.fn(async () => true),
			close: vi.fn(async () => true),
			getSessionOwner: vi.fn(async () => null),
		},
		prefs: {
			get: vi.fn(async (key: string) => prefs.get(key) ?? null),
			set: vi.fn(async (key: string, value: unknown) => {
				prefs.set(key, value);
			}),
		},
		rpc: new Proxy({} as MockOmp["rpc"], {
			get: (target, prop) => {
				if (!(prop in target)) {
					(target as Record<string | symbol, unknown>)[prop] = vi.fn(async () => ({
						type: "response",
						command: "mock",
						success: true,
						data: {},
					}));
				}
				return (target as Record<string | symbol, unknown>)[prop];
			},
		}),
	};
	(window as unknown as { omp: MockOmp }).omp = omp;
	return omp;
}

function session(path: string, cwd: string, overrides: Partial<SessionInfo> = {}): SessionInfo {
	return {
		path,
		id: path,
		title: `Session ${path}`,
		cwd,
		created: "2026-01-01T00:00:00Z",
		modified: "2026-01-01T00:00:00Z",
		messageCount: 3,
		size: 100,
		status: "complete",
		firstMessage: "hello",
		...overrides,
	};
}

let container: TestElement;
let root: Root;

async function flush(): Promise<void> {
	await act(async () => {
		const { promise, resolve } = Promise.withResolvers<void>();
		setTimeout(resolve, 0);
		await promise;
	});
}

async function mount(element: ReactElement): Promise<void> {
	container = document.createElement("div") as unknown as TestElement;
	document.body.appendChild(container as never);
	root = createRoot(container as unknown as Element);
	await act(async () => {
		root.render(<I18nProvider>{element}</I18nProvider>);
	});
	await flush();
}

/** Drive a React event prop directly in the linkedom harness. */
async function fire(
	element: Element | TestElement | null,
	prop: "onClick" | "onContextMenu",
	modifiers: {
		metaKey?: boolean;
		shiftKey?: boolean;
	} = {},
): Promise<void> {
	if (!element) throw new Error("fire: element is null");
	const record = element as unknown as Record<string, unknown>;
	const propsKey = Object.getOwnPropertyNames(record).find(key => key.startsWith("__reactProps$"));
	const props = propsKey ? (record[propsKey] as Record<string, (event: unknown) => void> | undefined) : undefined;
	const handler = props?.[prop];
	if (!handler) throw new Error(`fire: ${prop} not found on element`);
	await act(async () =>
		handler({
			stopPropagation: () => {},
			preventDefault: () => {},
			clientX: 20,
			clientY: 30,
			metaKey: false,
			ctrlKey: false,
			shiftKey: false,
			...modifiers,
			currentTarget: element,
		}),
	);
	await flush();
}

function menuItemLabels(): string[] {
	return [...document.body.querySelectorAll('[role="menu"] button')].map(b => (b.textContent ?? "").trim());
}

async function chooseRowAction(row: Element | TestElement | null, label: string) {
	await fire(row, "onContextMenu");
	const item = [...document.body.querySelectorAll('[role="menuitem"]')].find(
		node => node.textContent?.trim() === label,
	);
	await fire(item ?? null, "onClick");
}

afterEach(async () => {
	if (root) {
		await act(async () => {
			root.unmount();
		});
	}
	container?.remove();
	document.body.innerHTML = "";
	useSessionStore.getState().reset();
	useTabsStore.getState().reset();
	useSidebarPrefs.getState().reset();
	useWorkspaceMode.setState({ defaultWorkspace: null });
	useAgentPagesStore.getState().reset();
	useAppPluginsStore.setState({ plugins: [], manager: false, managerTabId: null, selection: null });
	useTurnNoticesStore.setState({ notices: [] });
	useUiStore.getState().returnToConversation();
	useUiStore.setState({
		sidebarVisible: true,
		panelVisible: false,
		sessionPickerOpen: false,
		conversationSearchOpen: false,
		settingsOpen: false,
		hotkeysOpen: false,
		usageOpen: false,
		providersOpen: false,
		statsDashboardOpen: false,
	});
});

const LIST = [
	session("/work/alpha/one.jsonl", "/work/alpha", { modified: "2026-01-02T00:00:00Z" }),
	session("/work/alpha/two.jsonl", "/work/alpha", { modified: "2026-01-01T00:00:00Z" }),
	session("/work/beta/three.jsonl", "/work/beta", { modified: "2026-01-03T00:00:00Z" }),
];

function seedStores(): void {
	useSessionStore.setState({ sessionId: "attached-id", cwd: "/work/alpha", isStreaming: false });
	useTabsStore.setState({
		tabs: [{ id: "t0", cwd: "/work/alpha", status: "ready", kind: "agent", unreadDone: false }],
		activeTabId: "t0",
		bundles: new Map(),
	});
}

function SidebarWithRecency() {
	useSidebarRecency();
	return <Sidebar />;
}

async function reloadSidebar(element = <Sidebar />): Promise<void> {
	await act(async () => root.unmount());
	container.remove();
	useSidebarPrefs.getState().reset();
	await useSidebarPrefs.getState().hydrate();
	await mount(element);
}

describe("Sidebar resize", () => {
	it("paints the latest move once per frame and persists a release before the next frame", async () => {
		const omp = installMockOmp(LIST);
		seedStores();
		await useSidebarPrefs.getState().hydrate();
		await mount(<Sidebar />);

		const rail = document.querySelector('[data-tour="sidebar"]') as unknown as HTMLElement;
		const divider = rail.querySelector<HTMLDivElement>('[role="separator"]');
		if (!divider) throw new Error("Missing sidebar resize handle");
		const record = divider as unknown as Record<string, unknown>;
		const propsKey = Object.getOwnPropertyNames(record).find(key => key.startsWith("__reactProps$"));
		if (!propsKey) throw new Error("Missing sidebar resize handlers");
		const pointer = (prop: string, clientX: number) => {
			const props = record[propsKey] as Record<string, (event: unknown) => void>;
			props[prop]?.({ button: 0, clientX, clientY: 0, currentTarget: divider, pointerId: 1 });
		};
		divider.setPointerCapture = () => {};
		const bounds = vi.fn(() => ({ left: 0 }) as DOMRect);
		rail.getBoundingClientRect = bounds;
		const frames = new Map<number, FrameRequestCallback>();
		let frameId = 0;
		vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
			frames.set(++frameId, callback);
			return frameId;
		});
		vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
		try {
			await act(async () => {
				pointer("onPointerDown", 264);
				pointer("onPointerMove", 270);
				pointer("onPointerMove", 278);
			});
			expect(rail.style.width).toBe("264px");
			expect(bounds).not.toHaveBeenCalled();
			await act(async () => {
				for (const frame of frames.values()) frame(0);
				frames.clear();
			});
			expect(rail.style.width).toBe("278px");
			expect(bounds).toHaveBeenCalledTimes(1);
			await act(async () => {
				pointer("onPointerMove", 290);
				pointer("onPointerUp", 312);
				pointer("onLostPointerCapture", 312);
			});
			expect(rail.style.width).toBe("312px");
			expect(bounds).toHaveBeenCalledTimes(2);
			expect(frames.size).toBe(0);
			expect(omp.prefs.set.mock.calls.filter(([key]) => key === "sidebarWidth")).toEqual([["sidebarWidth", 312]]);
		} finally {
			vi.unstubAllGlobals();
		}
	});
});

describe("Sidebar brand", () => {
	it("hides the sidebar through its brand control", async () => {
		installMockOmp(LIST);
		seedStores();
		useUiStore.setState({ sidebarVisible: true });
		await mount(<Sidebar />);
		await fire(container.querySelector('header button[aria-label="Toggle sidebar"]'), "onClick");
		expect(useUiStore.getState().sidebarVisible).toBe(false);
	});
});

describe("Sidebar menus and pinned ordering", () => {
	it("keeps the sidebar clear by default and persists explicit navigation pins", async () => {
		installMockOmp(LIST);
		seedStores();
		await useSidebarPrefs.getState().hydrate();
		await mount(
			<>
				<Sidebar />
				<ToolIndexPage />
			</>,
		);

		const navigation = () => container.querySelector("[data-sidebar-navigation]");
		const pinned = () => container.querySelector("header [data-sidebar-pinned-tools]");
		const trigger = () => navigation()?.querySelector("#sidebar-tool-index-trigger") ?? null;
		expect(pinned()).toBeNull();
		await fire(trigger(), "onClick");
		await fire(document.querySelector('[aria-label="Pin to top: Agent Packs"]'), "onClick");
		await reloadSidebar();
		const promoted = [...pinned()!.querySelectorAll("button")].find(button =>
			(button.textContent ?? "").includes("Agent Packs"),
		);
		expect(container.querySelector(".omp-sidebar-list [data-sidebar-pinned-tools]")).toBeNull();
		expect(navigation()?.textContent).not.toContain("Agent Packs");
		await fire(promoted ?? null, "onClick");
		expect(useUiStore.getState().workspacePage).toBe("pluginsOpen");
		await fire(pinned()?.querySelector('[aria-label="Unpin: Agent Packs"]') ?? null, "onClick");
		await reloadSidebar();
		expect(pinned()).toBeNull();
	});

	it("keeps the directory open when launching grouped tools", async () => {
		installMockOmp(LIST);
		seedStores();
		await mount(
			<>
				<Sidebar />
				<ToolIndexPage />
			</>,
		);

		const trigger = container.querySelector("#sidebar-tool-index-trigger");
		const index = () => document.querySelector("#sidebar-tool-index");
		const card = (id: string) => index()?.querySelector(`[data-sidebar-index-item="${id}"] button`) ?? null;
		expect(index()).toBeNull();
		await fire(trigger, "onClick");
		expect(trigger?.getAttribute("aria-expanded")).toBe("true");
		expect(index()?.querySelector('section[aria-labelledby="sidebar-tools-workspace"]')?.textContent).toContain(
			"PR Center",
		);
		expect(index()?.querySelector('section[aria-labelledby="sidebar-tools-library"]')?.textContent).toContain(
			"Agent Packs",
		);
		expect(index()?.querySelector('section[aria-labelledby="sidebar-tools-insights"]')?.textContent).toContain(
			"Session stats",
		);
		expect(card("providers")).toBeNull();

		await fire(card("security"), "onClick");
		expect(useUiStore.getState().workspacePage).toBe("security");
		expect(index()).not.toBeNull();
		await fire(card("project-audit"), "onClick");
		expect(useUiStore.getState().workspacePage).toBe("projectAudit");
		await act(async () => useUiStore.getState().closeWorkspacePage());
		await fire(card("app-plugins"), "onClick");
		expect(useAppPluginsStore.getState()).toMatchObject({ manager: true, managerTabId: "t0", selection: null });
		expect(useUiStore.getState().workspacePage).toBeNull();
		await fire(document.querySelector('[role="dialog"] button[aria-label="Close"]'), "onClick");
		expect(trigger?.getAttribute("aria-expanded")).toBe("false");
	});

	it("keeps search accessible without adding a command or notifications row", async () => {
		installMockOmp(LIST);
		seedStores();
		useTurnNoticesStore.getState().push({ tabId: "closed-tab", title: "Finished session", tone: "done" });
		await mount(<Sidebar />);

		expect(container.querySelector("[data-notification-bell]")).toBeNull();
		expect(container.querySelector("footer [data-command-center-entry]")).toBeNull();
		const search = [...container.querySelectorAll("header button")].find(button => button.textContent === "Search");
		await fire(search ?? null, "onClick");
		expect(useUiStore.getState().conversationSearchOpen).toBe(true);
		await fire(container.querySelector("[data-sidebar-settings]"), "onClick");
		expect(useUiStore.getState().settingsOpen).toBe(true);
	});

	it("keeps session order and timestamps when viewing an older session while recording workspace recency", async () => {
		const omp = installMockOmp(LIST);
		await omp.prefs.set("sidebar", {
			sessionLastUsed: { "/work/alpha/two.jsonl": Date.parse("2099-01-01T00:00:00Z") },
		});
		useSessionStore.setState({ sessionId: "", cwd: "/neutral", isStreaming: false });
		useTabsStore.setState({
			tabs: [{ id: "chat", cwd: "/neutral", status: "ready", kind: "chat", unreadDone: false }],
			activeTabId: "chat",
			bundles: new Map(),
		});
		await useSidebarPrefs.getState().hydrate();
		await mount(<SidebarWithRecency />);

		const workspaceOrder = () =>
			[...container.querySelectorAll("[data-workspace-drop-zone]")].map(element =>
				(element as unknown as Element).getAttribute("data-workspace-drop-zone"),
			);
		const alphaSessionRows = () =>
			[...container.querySelectorAll('[data-session-group="/work/alpha"] .omp-sidebar-session-row')].map(row => {
				const element = row as unknown as Element;
				return [
					element.querySelector(".omp-sidebar-title")?.textContent,
					element.querySelector("time")?.getAttribute("dateTime"),
				];
			});
		const contentOrder = [
			["Session /work/alpha/one.jsonl", "2026-01-02T00:00:00.000Z"],
			["Session /work/alpha/two.jsonl", "2026-01-01T00:00:00.000Z"],
		];

		expect(workspaceOrder()).toEqual(["/work/alpha", "/work/beta"]);
		expect(alphaSessionRows()).toEqual(contentOrder);

		await act(async () => {
			useTabsStore.setState({
				tabs: [{ id: "agent", cwd: "/work/alpha", status: "ready", kind: "agent", unreadDone: false }],
				activeTabId: "agent",
			});
			useSessionStore.setState({
				sessionId: "/work/alpha/two.jsonl",
				sessionFile: "/work/alpha/two.jsonl",
				cwd: "/work/alpha",
			});
		});
		await flush();
		expect(alphaSessionRows()).toEqual(contentOrder);

		await act(async () => {
			useTabsStore.setState({
				tabs: [{ id: "beta", cwd: "/work/beta", status: "ready", kind: "agent", unreadDone: false }],
				activeTabId: "beta",
			});
			useSessionStore.setState({
				sessionId: "/work/beta/three.jsonl",
				sessionFile: "/work/beta/three.jsonl",
				cwd: "/work/beta",
			});
		});
		await flush();

		expect(workspaceOrder()).toEqual(["/work/alpha", "/work/beta"]);
		expect(alphaSessionRows()).toEqual(contentOrder);
		expect(useSidebarPrefs.getState().workspaceLastUsed["/work/alpha"]).toBeGreaterThan(0);
		expect(omp.prefs.set).toHaveBeenCalledWith(
			"sidebar",
			expect.objectContaining({
				workspaceLastUsed: expect.objectContaining({ "/work/alpha": expect.any(Number) }),
			}),
		);
		expect(await omp.prefs.get("sidebar")).not.toHaveProperty("sessionLastUsed");
	});

	it("keeps keyboard-reordered projects stable across reload and later activity", async () => {
		const omp = installMockOmp(LIST);
		useSessionStore.setState({ sessionId: "", cwd: "/neutral", isStreaming: false });
		useTabsStore.setState({
			tabs: [{ id: "chat", cwd: "/neutral", status: "ready", kind: "chat", unreadDone: false }],
			activeTabId: "chat",
			bundles: new Map(),
		});
		useSidebarPrefs.setState({ hydrated: true, workspaceOrder: ["/work/beta", "/work/alpha"] });
		await mount(<SidebarWithRecency />);
		const workspaceOrder = () =>
			[...container.querySelectorAll("[data-workspace-drop-zone]")].map(element =>
				(element as unknown as Element).getAttribute("data-workspace-drop-zone"),
			);
		expect(container.querySelector("[data-workspace-sort]")).toBeNull();
		expect(workspaceOrder()).toEqual(["/work/beta", "/work/alpha"]);

		const alpha = container.querySelector('[data-workspace-group="/work/alpha"]');
		await fire(alpha, "onContextMenu");
		const moveUp = [...document.body.querySelectorAll('[role="menuitem"]')].find(
			item => item.textContent?.trim() === "Move workspace up",
		);
		await fire(moveUp ?? null, "onClick");
		expect(workspaceOrder()).toEqual(["/work/alpha", "/work/beta"]);
		expect(omp.prefs.set).toHaveBeenCalledWith(
			"sidebar",
			expect.objectContaining({ workspaceOrder: ["/work/alpha", "/work/beta"] }),
		);

		await act(async () => {
			useTabsStore.setState({
				tabs: [{ id: "agent", cwd: "/work/beta", status: "ready", kind: "agent", unreadDone: false }],
				activeTabId: "agent",
			});
			useSessionStore.setState({
				sessionId: "/work/beta/three.jsonl",
				sessionFile: "/work/beta/three.jsonl",
				cwd: "/work/beta",
			});
		});
		await flush();
		expect(workspaceOrder()).toEqual(["/work/alpha", "/work/beta"]);
		await reloadSidebar();
		expect(workspaceOrder()).toEqual(["/work/alpha", "/work/beta"]);

		await fire(container.querySelector('[data-workspace-group="/work/alpha"]'), "onContextMenu");
		const moveDown = [...document.body.querySelectorAll('[role="menuitem"]')].find(
			item => item.textContent?.trim() === "Move workspace down",
		);
		await fire(moveDown ?? null, "onClick");
		expect(workspaceOrder()).toEqual(["/work/beta", "/work/alpha"]);

		await act(async () => useSidebarPrefs.getState().toggleGroupPin("/work/beta"));
		await fire(container.querySelector('[data-workspace-group="/work/alpha"]'), "onContextMenu");
		const acrossPinBoundary = [...document.body.querySelectorAll('[role="menuitem"]')].find(
			item => item.textContent?.trim() === "Move workspace up",
		);
		expect(acrossPinBoundary?.hasAttribute("disabled")).toBe(true);
		expect(workspaceOrder()).toEqual(["/work/beta", "/work/alpha"]);
	});

	it("opens a new session without a project or a workspace dialog", async () => {
		const sessionList = [...LIST];
		const omp = installMockOmp(sessionList);
		seedStores();
		await mount(<Sidebar />);

		await fire(container.querySelector("[data-sidebar-new-agent]"), "onClick");
		expect(document.querySelector('[role="dialog"]')).toBeNull();

		expect(omp.tabs.spawn).toHaveBeenCalledExactlyOnceWith({
			cwd: undefined,
			sessionPath: undefined,
			kind: "agent",
			defaultWorkspace: true,
			worktree: undefined,
		});
		expect(omp.tabs.setActive).toHaveBeenCalledWith("t-new");
		expect(useTabsStore.getState()).toMatchObject({
			activeTabId: "t-new",
			tabs: expect.arrayContaining([
				expect.objectContaining({ id: "t0", cwd: "/work/alpha" }),
				expect.objectContaining({ id: "t-new", kind: "agent", cwd: "/default/work" }),
			]),
		});
		const workSelector = '[data-session-group="/default/work"]';
		expect(container.querySelector(workSelector)?.querySelector('[aria-current="true"]')?.textContent).toBe(
			"Untitled",
		);

		const indexed = session("/sessions/work.jsonl", "/default/work", { title: "Continue without a project" });
		await act(async () => {
			useTabsStore.setState(({ tabs }) => ({
				tabs: tabs.map(tab =>
					tab.id === "t-new" ? { ...tab, sessionPath: indexed.path, sessionId: indexed.id } : tab,
				),
			}));
		});
		sessionList.push(indexed);
		await reloadSidebar();
		const work = container.querySelector(workSelector);
		expect(work?.querySelectorAll(".omp-sidebar-session-row")).toHaveLength(1);
		expect(work?.textContent).toContain(indexed.title);
	});

	it("uses the same default Work folder for the New Tab command", async () => {
		const omp = installMockOmp(LIST);
		seedStores();
		useUiStore.setState({ sidebarVisible: false });
		const command = buildCurrentCommandMenu([]).find(item => item.name === "new-tab")?.affordance;
		if (command?.kind !== "action") throw new Error("New Tab command not found");
		await command.run();
		expect(omp.tabs.spawn).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ kind: "agent", defaultWorkspace: true }),
		);
		expect(useUiStore.getState().sidebarVisible).toBe(true);
		useUiStore.getState().toggleSidebar();
		expect(useUiStore.getState().sidebarVisible).toBe(false);
	});

	it("creates a project agent tab without re-rooting the current chat", async () => {
		const omp = installMockOmp(LIST);
		useSessionStore.setState({ sessionId: "chat", cwd: "/work/alpha", isStreaming: false });
		useTabsStore.setState({
			tabs: [{ id: "chat", cwd: "/work/alpha", status: "ready", kind: "chat", unreadDone: false }],
			activeTabId: "chat",
			bundles: new Map(),
		});
		await mount(<Sidebar />);

		const workspace = container.querySelector('[data-workspace-group="/work/alpha"]');
		await fire(workspace?.querySelector('button[aria-label="New agent session here"]') ?? null, "onClick");

		expect(omp.tabs.spawn).toHaveBeenCalledWith({
			cwd: "/work/alpha",
			kind: "agent",
			sessionPath: undefined,
			worktree: undefined,
		});
		expect(omp.sidecar.setProject).not.toHaveBeenCalled();
	});

	it("keeps the session picker reachable after the header button was removed", async () => {
		installMockOmp(LIST);
		seedStores();
		await mount(<Sidebar />);

		// The header lost its search button to give the lane switch the full
		// width; the picker is still the store's, opened from the palette.
		expect(container.querySelector('[aria-label="Search sessions"]')).toBeNull();
		useUiStore.getState().openSessionPicker();
		expect(useUiStore.getState().sessionPickerOpen).toBe(true);
	});

	it("does not show an icon for a finished transcript", async () => {
		installMockOmp(LIST);
		seedStores();
		await mount(<Sidebar />);

		const completed = container.querySelector('.omp-sidebar-session-row [aria-label="Completed"]');
		expect(completed).not.toBeNull();
		expect(completed?.querySelector("svg")).toBeNull();
		expect(completed?.querySelector("span")).toBeNull();
	});

	it("uses the open tab's live status instead of the session file's stale completion status", async () => {
		const attached = session("/work/alpha/mine.jsonl", "/work/alpha", { id: "attached-id", status: "complete" });
		installMockOmp([attached]);
		seedStores();
		useTabsStore.setState({
			tabs: [
				{
					id: "t0",
					cwd: "/work/alpha",
					status: "ready",
					kind: "agent",
					sessionId: "attached-id",
					unreadDone: false,
				},
			],
		});
		await mount(<Sidebar />);

		const signal = () => document.querySelector('[data-active="true"] [data-sidebar-session-status]')!;
		expect(signal().getAttribute("aria-label")).toBe("Ready");
		expect(signal().getAttribute("style")).toContain("--omp-dim");

		await act(async () => {
			useTabsStore.setState({ tabs: [{ ...useTabsStore.getState().tabs[0]!, status: "running" }] });
		});
		expect(signal().getAttribute("aria-label")).toBe("Working");
		expect(signal().querySelector("svg")).not.toBeNull();
	});

	it("right-click on a workspace header opens workspace-specific actions, including keyboard reorder", async () => {
		installMockOmp(LIST);
		seedStores();
		await mount(<Sidebar />);

		const header = container.querySelector('[data-workspace-group="/work/alpha"]');
		expect(header).not.toBeUndefined();
		await fire(header as unknown as TestElement, "onContextMenu");

		const labels = menuItemLabels();
		expect(labels.some(label => label.includes("New agent session here"))).toBe(true);
		expect(labels.some(label => label.includes("New chat session here"))).toBe(false);
		expect(labels.some(label => label.includes("New worktree tab here"))).toBe(true);
		expect(labels.some(label => label.includes("Edit project"))).toBe(true);
		expect(labels.some(label => label.includes("Select sessions"))).toBe(true);
		expect(labels.some(label => label.includes("Pin to top"))).toBe(true);
		expect(labels.some(label => label.includes("Delete"))).toBe(true);
		expect(labels).toContain("Move workspace up");
		expect(labels).toContain("Move workspace down");
		expect(labels).toHaveLength(8);
	});

	it("right-click on a session row opens the 7-item session menu", async () => {
		const omp = installMockOmp(LIST);
		seedStores();
		await mount(<Sidebar />);

		const row = [...document.querySelectorAll('div[role="button"]')].find(el =>
			(el.textContent ?? "").includes("Session /work/alpha/one"),
		);
		expect(row).not.toBeUndefined();
		await fire(row as Element, "onContextMenu");

		const labels = menuItemLabels();
		for (const expected of ["Open", "Open in new window", "Rename", "Pin to top", "Archive", "Select", "Delete"]) {
			expect(
				labels.some(label => label.includes(expected)),
				`missing item: ${expected}`,
			).toBe(true);
		}
		expect(labels).toHaveLength(7);

		const pinItem = [...document.body.querySelectorAll('[role="menu"] button')].find(button =>
			(button.textContent ?? "").includes("Pin to top"),
		);
		await fire(pinItem as Element, "onClick");
		expect(omp.rpc.setSessionPinned).toHaveBeenCalledWith("/work/alpha/one.jsonl", true);
	});

	it("rename and delete stay enabled for idle tasks while another task runs", async () => {
		const attached = session("/work/alpha/mine.jsonl", "/work/alpha", { id: "attached-id" });
		const omp = installMockOmp([attached, ...LIST]);
		seedStores();
		useSessionStore.setState({ isStreaming: true });
		await mount(<Sidebar />);

		// The attached running task stays protected.
		const attachedRow = [...document.querySelectorAll('div[role="button"]')].find(el =>
			(el.textContent ?? "").includes("Session /work/alpha/mine"),
		);
		await fire(attachedRow as Element, "onContextMenu");
		const renameItem = [...document.body.querySelectorAll('[role="menu"] button')].find(b =>
			(b.textContent ?? "").includes("Rename"),
		);
		expect((renameItem as HTMLButtonElement | undefined)?.disabled).toBe(true);
		await fire(document.body.querySelector('[role="menu"] button') as Element, "onClick");

		// An idle sibling remains editable and deletable despite the active run.
		const foreignRow = [...document.querySelectorAll('div[role="button"]')].find(el =>
			(el.textContent ?? "").includes("Session /work/alpha/one"),
		);
		await fire(foreignRow as Element, "onContextMenu");
		const foreignMenu = [...document.body.querySelectorAll('[role="menu"] button')];
		const idleRename = foreignMenu.find(b => (b.textContent ?? "").includes("Rename"));
		const idleDelete = foreignMenu.find(b => (b.textContent ?? "").includes("Delete"));
		expect((idleRename as HTMLButtonElement | undefined)?.disabled).toBe(false);
		expect((idleDelete as HTMLButtonElement | undefined)?.disabled).toBe(false);
		await fire(idleRename as Element, "onClick");
		const input = container.querySelector(
			'input[value="Session /work/alpha/one.jsonl"]',
		) as unknown as HTMLInputElement;
		expect(input).not.toBeNull();
		const inputRecord = input as unknown as Record<string, unknown>;
		const propsKey = Object.getOwnPropertyNames(inputRecord).find(key => key.startsWith("__reactProps$"));
		const inputProps = propsKey
			? (inputRecord[propsKey] as {
					onChange: (event: { target: { value: string } }) => void;
					onBlur: (event: { currentTarget: { value: string } }) => void;
				})
			: undefined;
		if (!inputProps) throw new Error("rename input React props missing");
		await act(async () => {
			inputProps.onChange({ target: { value: "Renamed idle task" } });
		});
		await act(async () => {
			inputProps.onBlur({ currentTarget: { value: "Renamed idle task" } });
		});
		await flush();
		expect(omp.sessions.rename).toHaveBeenCalledWith("/work/alpha/one.jsonl", "Renamed idle task");
	});

	it("clicking an idle task opens it in a new tab by default", async () => {
		const omp = installMockOmp(LIST);
		seedStores();
		useSessionStore.setState({ isStreaming: true });
		await mount(<Sidebar />);

		const row = [...document.querySelectorAll('div[role="button"]')].find(el =>
			(el.textContent ?? "").includes("Session /work/alpha/one"),
		);
		await fire(row as unknown as Element, "onClick");

		expect(omp.tabs.spawn).toHaveBeenCalledWith({
			cwd: "/work/alpha",
			kind: "agent",
			sessionPath: "/work/alpha/one.jsonl",
			worktree: undefined,
		});
		expect(omp.sessions.openInNewWindow).not.toHaveBeenCalled();
	});

	it("brings a background tab back from its agent page, found by its session file", async () => {
		const omp = installMockOmp(LIST);
		seedStores();
		// Main reports a tab's session file at once; the sidecar's id comes later.
		useTabsStore.setState({
			tabs: [
				{ id: "t0", cwd: "/work/alpha", status: "ready", kind: "agent", unreadDone: false },
				{
					id: "t1",
					cwd: "/work/alpha",
					status: "ready",
					kind: "agent",
					unreadDone: false,
					sessionPath: "/work/alpha/two.jsonl",
				},
			],
			activeTabId: "t0",
			bundles: new Map(),
		});
		useAgentPagesStore.setState({ pages: { t1: [{ agentId: "a1", pinned: false }] }, shown: { t1: "a1" } });
		const originalSwitch = useTabsStore.getState().switchTab;
		const switchTab = vi.fn(async (_id: string) => {});
		useTabsStore.setState({ switchTab });
		try {
			await mount(<Sidebar />);
			const row = [...document.querySelectorAll('div[role="button"]')].find(el =>
				(el.textContent ?? "").includes("Session /work/alpha/two"),
			);
			await fire(row as unknown as Element, "onClick");

			expect(useAgentPagesStore.getState().shown.t1).toBeNull();
			expect(switchTab).toHaveBeenCalledWith("t1");
			expect(omp.tabs.spawn).not.toHaveBeenCalled();
		} finally {
			useTabsStore.setState({ switchTab: originalSwitch });
		}
	});

	it("groups a moved fork under its own project while its parent stays behind", async () => {
		const parent = session("/work/original/root.jsonl", "/work/original");
		const moved = session("/work/alpha/fork.jsonl", "/work/alpha", { parentSessionPath: parent.path });
		installMockOmp([parent, moved]);
		seedStores();
		await mount(<Sidebar />);
		expect(container.querySelector('[data-session-group="/work/alpha"]')?.textContent).toContain(moved.title);
		expect(container.querySelector('[data-workspace-group="/work/original"]')).not.toBeNull();
	});

	it("lists default agent history in the Work folder and keeps legacy chats off the sidebar", async () => {
		const chat = session("/work/alpha/chat.jsonl", "/work/alpha", { kind: "chat" });
		const agent = session("/work/alpha/agent.jsonl", "/work/alpha");
		const work = session("/default/work/personal.jsonl", "/default/work");
		installMockOmp([chat, agent, work]);
		seedStores();
		await mount(<Sidebar />);

		const workspace = container.querySelector('[data-session-group="/work/alpha"]');
		const sidebar = container.querySelector(".omp-session-sidebar");
		expect(workspace?.textContent).toContain("Session /work/alpha/agent");
		expect(sidebar?.textContent).not.toContain("Session /work/alpha/chat");
		const workHeader = container.querySelector('[data-workspace-group="/default/work"] button');
		expect(workHeader?.textContent).toBe("Work");
		const workSessions = () => sidebar?.querySelector('[data-session-group="/default/work"]');
		expect(workSessions()?.textContent).toContain(work.title);
		expect(workspace?.textContent).not.toContain(work.title);
		await fire(workHeader, "onClick");
		expect(workHeader?.getAttribute("aria-expanded")).toBe("false");
		expect(workSessions()).toBeNull();
		await fire(workHeader, "onClick");
		expect(workSessions()?.textContent).toContain(work.title);
	});

	it("caps the Work folder preview at four including the active blank tab and reveals the rest on demand", async () => {
		const history = Array.from({ length: 5 }, (_, index) => session(`/work/chat-${index}.jsonl`, "/default/work"));
		installMockOmp(history);
		seedStores();
		await mount(<Sidebar />);
		const work = () => container.querySelector('[data-session-group="/default/work"]');
		const rows = () => work()?.querySelectorAll(".omp-sidebar-session-row");
		const more = () => work()?.querySelector("[data-sidebar-overflow]") ?? null;
		expect(rows()).toHaveLength(4);
		expect(more()?.textContent).toBe("Show 1 more sessions");
		await fire(container.querySelector("[data-sidebar-new-agent]"), "onClick");
		expect(rows()).toHaveLength(4);
		expect(work()?.querySelector('[aria-current="true"]')?.textContent).toBe("Untitled");
		expect(more()?.textContent).toBe("Show 2 more sessions");
		await fire(more(), "onClick");
		expect(rows()).toHaveLength(6);
		expect(more()?.getAttribute("aria-expanded")).toBe("true");
		await fire(more(), "onClick");
		expect(rows()).toHaveLength(4);
	});

	it.each([
		["/home/user/.wisa/studio/work", "/home/user/.wisa-studio/work"],
		["C:\\Users\\User\\.wisa\\dev\\work", "c:/users/user/.wisa-studio-dev/work/"],
	])("groups pre-upgrade Work sessions with the current Work folder for %s", async (current, legacy) => {
		const project = "/projects/work";
		const oldSession = session("/sessions/old.jsonl", legacy, { title: "Old Work conversation" });
		const newSession = session("/sessions/new.jsonl", current, { title: "New Work conversation" });
		const projectSession = session("/sessions/project.jsonl", project, { title: "Project conversation" });
		const omp = installMockOmp([oldSession, newSession, projectSession]);
		Object.assign(omp, { initialLanguage: "vi" });
		seedStores();
		useWorkspaceMode.setState({ defaultWorkspace: current });
		useSidebarPrefs.setState({ registeredWorkspaces: [legacy, current, project], hydrated: true });
		await mount(<Sidebar />);

		const group = container.querySelector("[data-sidebar-default-workspace]");
		expect(group?.textContent).toContain("Công việc");
		expect(group?.textContent).toContain(oldSession.title);
		expect(group?.textContent).toContain(newSession.title);
		expect(group?.textContent).not.toContain(projectSession.title);
		const projects = container.querySelectorAll("[data-workspace-drop-zone]");
		expect(projects).toHaveLength(1);
		expect(projects[0]?.textContent).toContain(projectSession.title);
		const row = Array.from(group?.querySelectorAll('div[role="button"]') ?? []).find(node =>
			node.textContent?.includes("Old Work conversation"),
		);
		await fire(row ?? null, "onClick");
		expect(omp.tabs.spawn).toHaveBeenLastCalledWith(
			expect.objectContaining({ cwd: legacy, sessionPath: oldSession.path }),
		);
	});

	it("uses the localized Work label for legacy Work without changing its directory", async () => {
		const legacy = "/home/work-user/.omp/work";
		const unrelated = "/home/work-user/projects/work";
		const omp = installMockOmp([
			session(`${legacy}/old.jsonl`, legacy),
			session(`${unrelated}/project.jsonl`, unrelated),
		]);
		Object.assign(omp, { initialLanguage: "vi" });
		seedStores();
		await mount(<Sidebar />);

		const header = container.querySelector(`[data-workspace-group="${legacy}"]`);
		expect(header?.textContent).toContain("Công việc");
		expect(container.querySelector(`[data-workspace-group="${unrelated}"]`)?.textContent).toContain("work");
		const oldSession = container.querySelector(`[data-session-group="${legacy}"] div[role="button"]`);
		await fire(oldSession, "onClick");
		expect(omp.tabs.spawn).toHaveBeenLastCalledWith(
			expect.objectContaining({ cwd: legacy, sessionPath: `${legacy}/old.jsonl` }),
		);
	});

	it("keeps archived conversations from every workspace in one archive", async () => {
		const work = session("/default/work/personal.jsonl", "/default/work");
		const project = session("/work/alpha/archived.jsonl", "/work/alpha");
		installMockOmp([work, project, ...LIST]);
		seedStores();
		useSidebarPrefs.setState({ archivedSessions: [work.path, project.path], hydrated: true });
		await mount(<Sidebar />);

		const archive = container.querySelector("[data-archived-section]");
		await fire(archive?.querySelector("button[aria-expanded]") ?? null, "onClick");
		expect(archive?.textContent).toContain(project.title);
		expect(archive?.textContent).toContain(work.title);
	});

	it("keeps the active task protected while it is compacting", async () => {
		const attached = session("/work/alpha/mine.jsonl", "/work/alpha", { id: "attached-id" });
		installMockOmp([attached]);
		seedStores();
		useSessionStore.setState({ isCompacting: true });
		await mount(<Sidebar />);

		const row = [...document.querySelectorAll('div[role="button"]')].find(el =>
			(el.textContent ?? "").includes("Session /work/alpha/mine"),
		);
		await fire(row as Element, "onContextMenu");
		const items = [...document.body.querySelectorAll('[role="menu"] button')];
		expect((items.find(item => (item.textContent ?? "").includes("Rename")) as HTMLButtonElement).disabled).toBe(
			true,
		);
		expect((items.find(item => (item.textContent ?? "").includes("Delete")) as HTMLButtonElement).disabled).toBe(
			true,
		);
	});

	it("workspace rows expose one menu and can create an agent tab from it", async () => {
		const omp = installMockOmp(LIST);
		seedStores();
		await mount(<Sidebar />);

		const header = container.querySelector('[data-workspace-group="/work/alpha"]') as unknown as Element;
		expect(header.querySelectorAll('button[aria-haspopup="menu"]')).toHaveLength(1);
		await fire(header, "onContextMenu");
		const add = [...document.querySelectorAll('[role="menuitem"]')].find(item =>
			item.textContent?.includes("New agent session here"),
		);
		await fire(add ?? null, "onClick");
		expect(omp.tabs.spawn).toHaveBeenCalledWith({
			cwd: "/work/alpha",
			kind: "agent",
			sessionPath: undefined,
			worktree: undefined,
		});
	});

	it.each(["beta", "empty"])("opens a new conversation from the %s project row", async project => {
		const omp = installMockOmp(LIST);
		seedStores();
		const cwd = `/work/${project}`;
		await useSidebarPrefs.getState().addWorkspace("/work/empty");
		useUiStore.getState().openPlugins();
		await mount(<Sidebar />);

		const header = container.querySelector(`[data-workspace-group="${cwd}"]`);
		await fire(header?.querySelector('button[aria-label="New agent session here"]') ?? null, "onClick");

		expect(omp.tabs.spawn).toHaveBeenCalledExactlyOnceWith({
			cwd,
			kind: "agent",
			sessionPath: undefined,
			worktree: undefined,
		});
		expect(useUiStore.getState().pluginsOpen).toBe(false);
		expect(useTabsStore.getState().activeTabId).toBe("t-new");
	});

	it("renders collapsed groups as absent from the DOM instead of inert subtrees", async () => {
		installMockOmp(LIST);
		seedStores();
		await mount(<Sidebar />);

		const alphaHeader = [...container.querySelectorAll("button")].find(button =>
			(button.textContent ?? "").includes("alpha"),
		);
		// A manually collapsed workspace must not build invisible rows.
		const alphaContent = () =>
			container.querySelector('[data-session-group="/work/alpha"]') as unknown as Element | null;
		expect(alphaHeader?.getAttribute("aria-expanded")).toBe("true");
		expect(alphaContent()).not.toBeNull();
		expect(container.querySelector('[data-session-group="/work/beta"]')).not.toBeNull();

		await fire(alphaHeader as unknown as TestElement, "onClick");
		expect(alphaHeader?.getAttribute("aria-expanded")).toBe("false");
		expect(alphaContent()).toBeNull();

		await fire(alphaHeader as unknown as TestElement, "onClick");
		expect(alphaHeader?.getAttribute("aria-expanded")).toBe("true");
		expect(alphaContent()).not.toBeNull();
	});

	it("opens unvisited workspace histories by default and keeps manual collapse on session switches", async () => {
		installMockOmp(LIST);
		seedStores();
		await mount(<Sidebar />);
		const content = (project: string) => container.querySelector(`[data-session-group="/work/${project}"]`);
		const select = (project: string, name: string) =>
			act(async () => {
				const cwd = `/work/${project}`;
				const sessionPath = `${cwd}/${name}.jsonl`;
				useTabsStore.setState({
					tabs: [{ id: "t0", cwd, sessionPath, status: "ready", kind: "agent", unreadDone: false }],
				});
				useSessionStore.setState({ cwd, sessionId: sessionPath, sessionFile: sessionPath });
			});

		expect(content("alpha")?.textContent).toContain("Session /work/alpha/one");
		expect(content("beta")?.textContent).toContain("Session /work/beta/three");
		await select("beta", "three");
		expect(content("alpha")?.textContent).toContain("Session /work/alpha/one");
		expect(content("beta")?.textContent).toContain("Session /work/beta/three");
		await fire(container.querySelector('[data-workspace-group="/work/alpha"] button[aria-expanded]'), "onClick");
		await select("alpha", "one");
		expect(content("alpha")).toBeNull();
		expect(content("beta")?.textContent).toContain("Session /work/beta/three");
	});

	it("pinned groups sort before unpinned; pinned sessions sort first inside their group", async () => {
		installMockOmp(LIST);
		seedStores();
		useSidebarPrefs.setState({
			pinnedGroups: ["/work/alpha"],
			pinnedSessions: ["/work/alpha/two.jsonl"],
			hydrated: true,
		});
		await mount(<Sidebar />);

		const headers = [...container.querySelectorAll("button")]
			.filter(b => (b.textContent ?? "").match(/alpha|beta/i))
			.map(b => (b.textContent ?? "").trim());
		expect(headers[0]).toContain("alpha");

		const rows = [...document.querySelectorAll('div[role="button"]')].map(el => (el.textContent ?? "").trim());
		const oneIndex = rows.findIndex(text => text.includes("Session /work/alpha/one"));
		const twoIndex = rows.findIndex(text => text.includes("Session /work/alpha/two"));
		expect(twoIndex).toBeGreaterThanOrEqual(0);
		expect(oneIndex).toBeGreaterThanOrEqual(0);
		expect(twoIndex).toBeLessThan(oneIndex);
	});

	it("asks before removing a session transcript, and only deletes once confirmed", async () => {
		const omp = installMockOmp(LIST);
		seedStores();
		await mount(<Sidebar />);

		const row = [...document.querySelectorAll(".omp-sidebar-session-row")].find(el =>
			(el.textContent ?? "").includes("Session /work/alpha/one"),
		) as unknown as Element;
		await chooseRowAction(row, "Delete");

		// Choosing Delete must not reach the hard delete until confirmation.
		expect(omp.sessions.delete).not.toHaveBeenCalled();
		const dialog = document.body.querySelector('[role="dialog"]');
		expect(dialog?.textContent).toContain("/work/alpha/one");
		expect(dialog?.textContent).toContain("cannot be undone");

		const buttons = [...(dialog?.querySelectorAll("button") ?? [])];
		await fire(buttons.find(b => (b.textContent ?? "").trim() === "Cancel") as unknown as Element, "onClick");
		expect(omp.sessions.delete).not.toHaveBeenCalled();
		expect(document.body.querySelector('[role="dialog"]')).toBeNull();

		await chooseRowAction(row, "Delete");
		const confirm = [...document.body.querySelectorAll('[role="dialog"] button')].find(
			b => (b.textContent ?? "").trim() === "Delete",
		) as unknown as Element;
		await fire(confirm, "onClick");
		expect(omp.sessions.delete).toHaveBeenCalledWith("/work/alpha/one.jsonl");
	});

	it("shows a session that moved files as one row, with its pin, and deletes both files", async () => {
		const before = session("/work/alpha/before.jsonl", "/work/alpha", {
			id: "before-id",
			title: "Moved session",
			created: "2026-01-01T00:00:00Z",
			modified: "2026-01-01T00:00:00Z",
		});
		const after = session("/work/alpha/after.jsonl", "/work/alpha", {
			id: "after-id",
			title: "Moved session",
			created: "2026-01-02T00:00:00Z",
			modified: "2026-01-03T00:00:00Z",
			parentSessionPath: "before-id",
			continuationOf: "before-id",
		});
		const omp = installMockOmp([before, after]);
		seedStores();
		useSidebarPrefs.setState({ pinnedSessions: [before.path], hydrated: true });
		await mount(<Sidebar />);

		const rows = [...document.querySelectorAll(".omp-sidebar-session-row")].filter(el =>
			(el.textContent ?? "").includes("Moved session"),
		);
		expect(rows).toHaveLength(1);
		expect(useSidebarPrefs.getState().pinnedSessions).toEqual([after.path]);

		await chooseRowAction(rows[0] ?? null, "Delete");
		const confirm = [...document.body.querySelectorAll('[role="dialog"] button')].find(
			b => (b.textContent ?? "").trim() === "Delete",
		) as unknown as Element;
		await fire(confirm, "onClick");

		// Left on disk, the older file would come straight back as a row.
		expect(omp.sessions.delete.mock.calls.map(call => call[0])).toEqual([after.path, before.path]);
		expect(useSidebarPrefs.getState().pinnedSessions).toEqual([]);
	});

	it("names the whole workspace and its session count before a group delete", async () => {
		const omp = installMockOmp(LIST);
		seedStores();
		await mount(<Sidebar />);

		const header = container.querySelector('[data-workspace-group="/work/alpha"]') as unknown as Element;
		await fire(header, "onContextMenu");
		const items = [...document.body.querySelectorAll('[role="menu"] button')];
		await fire(items.find(b => (b.textContent ?? "").includes("Delete")) as unknown as Element, "onClick");

		expect(omp.sessions.delete).not.toHaveBeenCalled();
		const dialog = document.body.querySelector('[role="dialog"]');
		expect(dialog?.textContent).toContain("alpha");
		expect(dialog?.textContent).toContain("2");
		expect(dialog?.textContent).toContain("permanently deletes the session files");

		await fire(
			[...document.body.querySelectorAll('[role="dialog"] button')].find(
				b => (b.textContent ?? "").trim() === "Delete",
			) as unknown as Element,
			"onClick",
		);
		// Both alpha sessions, and nothing from the other workspace.
		expect(omp.sessions.delete.mock.calls.map(call => call[0]).sort()).toEqual([
			"/work/alpha/one.jsonl",
			"/work/alpha/two.jsonl",
		]);
	});
});

describe("Sidebar workspace session preview", () => {
	const cwd = "/work/alpha";
	const recentSessions = (count: number) =>
		Array.from({ length: count }, (_, index) =>
			session(`${cwd}/${index + 1}.jsonl`, cwd, {
				title: `Session ${index + 1}`,
				modified: `2026-01-0${index + 1}T00:00:00Z`,
			}),
		);
	const group = () => container.querySelector(`[data-session-group="${cwd}"]`);
	const workspaceToggle = () => container.querySelector(`[data-workspace-group="${cwd}"] button[aria-expanded]`);
	const overflow = () => group()?.querySelector("[data-sidebar-overflow]") ?? null;
	const titles = () =>
		group()
			?.querySelectorAll(".omp-sidebar-session-row .omp-sidebar-title")
			.map(row => row.textContent);

	it("shows four recent sessions and remembers collapse and overflow through reload", async () => {
		const omp = installMockOmp(recentSessions(6));
		seedStores();
		await mount(<Sidebar />);

		expect(titles()).toEqual(["Session 6", "Session 5", "Session 4", "Session 3"]);
		expect(overflow()?.textContent).toBe("Show 2 more sessions");
		await fire(overflow(), "onClick");
		expect(titles()).toEqual(["Session 6", "Session 5", "Session 4", "Session 3", "Session 2", "Session 1"]);
		expect(overflow()?.getAttribute("aria-expanded")).toBe("true");

		await fire(workspaceToggle(), "onClick");
		expect(group()).toBeNull();
		expect(omp.prefs.set).toHaveBeenLastCalledWith(
			"sidebar",
			expect.objectContaining({ collapsedLists: { [cwd]: true }, expandedLists: [cwd] }),
		);

		await reloadSidebar();
		expect(workspaceToggle()?.getAttribute("aria-expanded")).toBe("false");
		expect(group()).toBeNull();
		await fire(workspaceToggle(), "onClick");
		expect(titles()).toHaveLength(6);
		expect(overflow()?.textContent).toBe("Show fewer sessions");
		await fire(overflow(), "onClick");
		expect(titles()).toHaveLength(4);
		expect(omp.prefs.set).toHaveBeenLastCalledWith(
			"sidebar",
			expect.objectContaining({ collapsedLists: { [cwd]: false }, expandedLists: [] }),
		);
	});

	it("retains pinned sessions and an older active child's collapsed parent outside the four newest roots", async () => {
		const child = session(`${cwd}/fork.jsonl`, cwd, { title: "Active fork", parentSessionPath: `${cwd}/2.jsonl` });
		installMockOmp([...recentSessions(8), child]);
		seedStores();
		useSessionStore.setState({ sessionId: child.id });
		useSidebarPrefs.setState({ pinnedSessions: [`${cwd}/1.jsonl`] });
		await mount(<Sidebar />);

		expect(titles()).toEqual(["Session 1", "Session 8", "Session 7", "Session 6", "Session 5", "Session 2"]);
		expect(overflow()?.textContent).toBe("Show 2 more sessions");
	});
});

describe("Sidebar split pairs (gui#30)", () => {
	const titles = (root: ParentNode, selector: string) =>
		[...root.querySelectorAll(selector)].map(el => el.querySelector(".omp-sidebar-title")?.textContent ?? "");

	it("draws a pair's sessions together in one frame and marks a pair whose partner is listed elsewhere", async () => {
		installMockOmp([
			session("/work/alpha/newest.jsonl", "/work/alpha", { modified: "2026-01-05T00:00:00Z" }),
			...LIST,
		]);
		seedStores();
		const tab = (id: string, sessionPath: string) => ({
			id,
			cwd: "/work/alpha",
			status: "ready" as const,
			kind: "agent" as const,
			unreadDone: false,
			sessionPath,
		});
		const shown = { axis: "columns" as const, firstTabId: "t1", secondTabId: "t0", ratio: 0.5 };
		useTabsStore.setState({
			tabs: [
				tab("t0", "/work/alpha/newest.jsonl"),
				tab("t1", "/work/alpha/two.jsonl"),
				tab("t2", "/work/alpha/one.jsonl"),
				tab("t3", "/work/beta/three.jsonl"),
			],
			activeTabId: "t0",
			groups: [shown, { axis: "rows", firstTabId: "t2", secondTabId: "t3", ratio: 0.5 }],
			split: shown,
		});
		await mount(<Sidebar />);

		// The pair takes the place of its more recent session, in pane order.
		expect(titles(document, '[data-session-group="/work/alpha"] .omp-sidebar-session-row')).toEqual([
			"Session /work/alpha/two.jsonl",
			"Session /work/alpha/newest.jsonl",
			"Session /work/alpha/one.jsonl",
		]);
		const frames = [...document.querySelectorAll("[data-sidebar-pair]")];
		expect(frames).toHaveLength(1);
		expect(frames[0]?.getAttribute("data-on-screen")).toBe("true");
		expect(titles(frames[0] as ParentNode, ".omp-sidebar-session-row")).toEqual([
			"Session /work/alpha/two.jsonl",
			"Session /work/alpha/newest.jsonl",
		]);
		// Its partner sits in another workspace: the row names it instead.
		const one = [...document.querySelectorAll(".omp-sidebar-session-row")].find(el =>
			(el.textContent ?? "").includes("alpha/one"),
		);
		expect(one?.querySelector('[aria-label="Split with “Session /work/beta/three.jsonl”"]')).not.toBeNull();
	});

	it("keeps a paired session's family under it, inside the frame", async () => {
		installMockOmp([
			session("/work/alpha/newest.jsonl", "/work/alpha", { modified: "2026-01-05T00:00:00Z" }),
			session("/work/alpha/fork.jsonl", "/work/alpha", {
				title: "Fork of two",
				parentSessionPath: "/work/alpha/two.jsonl",
			}),
			...LIST,
		]);
		seedStores();
		const tab = (id: string, sessionPath: string) => ({
			id,
			cwd: "/work/alpha",
			status: "ready" as const,
			kind: "agent" as const,
			unreadDone: false,
			sessionPath,
		});
		const shown = { axis: "columns" as const, firstTabId: "t1", secondTabId: "t0", ratio: 0.5 };
		useTabsStore.setState({
			tabs: [tab("t0", "/work/alpha/newest.jsonl"), tab("t1", "/work/alpha/two.jsonl")],
			activeTabId: "t0",
			groups: [shown],
			split: shown,
		});
		await mount(<Sidebar />);

		const two = [...document.querySelectorAll(".omp-sidebar-session-row")].find(el =>
			(el.textContent ?? "").includes("alpha/two"),
		);
		await fire(two?.querySelector('button[aria-label^="Show sessions"]') ?? null, "onClick");
		const frame = document.querySelector("[data-sidebar-pair]");
		expect(titles(frame as ParentNode, ".omp-sidebar-session-row")).toEqual([
			"Session /work/alpha/two.jsonl",
			"Fork of two",
			"Session /work/alpha/newest.jsonl",
		]);
	});
});

describe("Sidebar bulk selection", () => {
	const row = (title: string) =>
		[...document.querySelectorAll(".omp-sidebar-session-row")].find(el =>
			(el.textContent ?? "").includes(title),
		) as unknown as Element;
	const titles = (selector: string) =>
		[...document.querySelectorAll(selector)].map(el => el.querySelector(".omp-sidebar-title")?.textContent ?? "");
	const bulkBar = () => document.body.querySelector("[data-sidebar-bulk]");

	it("archives ⌘-clicked sessions out of their workspace and restores them from Archived", async () => {
		const omp = installMockOmp(LIST);
		seedStores();
		useSidebarPrefs.setState({ hydrated: true });
		await mount(<Sidebar />);

		// A ⌘-click selects instead of opening the session.
		await fire(row("Session /work/alpha/one"), "onClick", { metaKey: true });
		await fire(row("Session /work/alpha/two"), "onClick", { metaKey: true });
		expect(omp.tabs.spawn).not.toHaveBeenCalled();
		expect(bulkBar()?.textContent).toContain("2 selected");

		await fire(document.body.querySelector("[data-sidebar-bulk-archive]"), "onClick");
		expect(bulkBar()).toBeNull();
		expect(container.querySelector('[data-workspace-group="/work/alpha"]')).toBeNull();
		const archived = container.querySelector("[data-archived-section]");
		expect(archived?.textContent).toContain("Archived");
		expect(archived?.querySelector("button[aria-expanded]")?.getAttribute("aria-expanded")).toBe("false");
		expect(omp.prefs.set).toHaveBeenLastCalledWith(
			"sidebar",
			expect.objectContaining({ archivedSessions: ["/work/alpha/one.jsonl", "/work/alpha/two.jsonl"] }),
		);

		// Archived rows stay one expand away and come back the same way.
		await fire(archived?.querySelector("button[aria-expanded]") as unknown as Element, "onClick");
		await fire(row("Session /work/alpha/one"), "onClick", { metaKey: true });
		await fire(row("Session /work/alpha/two"), "onClick", { metaKey: true });
		const restore = document.body.querySelector("[data-sidebar-bulk-archive]");
		expect(restore?.getAttribute("aria-label")).toBe("Unarchive selected");
		await fire(restore, "onClick");
		expect(container.querySelector("[data-archived-section]")).toBeNull();
		expect(container.querySelector('[data-workspace-group="/work/alpha"]')).not.toBeNull();
		expect(useSidebarPrefs.getState().archivedSessions).toEqual([]);
	});

	it("selects the drawn rows between two clicks on ⇧-click", async () => {
		installMockOmp([
			session("/work/alpha/newest.jsonl", "/work/alpha", { modified: "2026-01-05T00:00:00Z" }),
			...LIST,
		]);
		seedStores();
		await mount(<Sidebar />);
		expect(titles(".omp-sidebar-session-row")).toEqual([
			"Session /work/alpha/newest.jsonl",
			"Session /work/alpha/one.jsonl",
			"Session /work/alpha/two.jsonl",
			"Session /work/beta/three.jsonl",
		]);

		await fire(container.querySelector("[data-sidebar-select]"), "onClick");
		await fire(row("Session /work/alpha/newest"), "onClick");
		await fire(row("Session /work/alpha/two"), "onClick", { shiftKey: true });

		expect(titles('.omp-sidebar-session-row[data-selected="true"]')).toEqual([
			"Session /work/alpha/newest.jsonl",
			"Session /work/alpha/one.jsonl",
			"Session /work/alpha/two.jsonl",
		]);
		// Beta is visible but outside the selected range.
		expect(bulkBar()?.textContent).toContain("3 selected");
	});

	it("deletes the selected idle sessions, leaves a running one, and forgets their pins", async () => {
		const omp = installMockOmp([
			session("/work/alpha/run.jsonl", "/work/alpha", { status: "pending", modified: "2026-01-05T00:00:00Z" }),
			...LIST,
		]);
		seedStores();
		useSidebarPrefs.setState({
			hydrated: true,
			pinnedSessions: ["/work/alpha/one.jsonl"],
			collapsedLists: { "/work/beta": true },
		});
		await mount(<Sidebar />);

		await fire(container.querySelector("[data-sidebar-select]"), "onClick");
		await fire(document.body.querySelector('[aria-label="Select all shown"]'), "onClick");
		expect(bulkBar()?.textContent).toContain("3 selected");
		await fire(document.body.querySelector("[data-sidebar-bulk-delete]"), "onClick");

		// Queued behind the dialog, which names the count before anything is removed.
		expect(omp.sessions.delete).not.toHaveBeenCalled();
		expect(document.body.querySelector('[role="dialog"]')?.textContent).toContain("Delete 3 selected sessions?");
		await fire(
			[...document.body.querySelectorAll('[role="dialog"] button')].find(
				b => (b.textContent ?? "").trim() === "Delete",
			) as unknown as Element,
			"onClick",
		);

		expect(omp.sessions.delete.mock.calls.map(call => call[0]).sort()).toEqual([
			"/work/alpha/one.jsonl",
			"/work/alpha/two.jsonl",
		]);
		expect(useSidebarPrefs.getState().pinnedSessions).toEqual([]);
		expect(useToastStore.getState().toasts.map(toast => toast.message)).toContain(
			"1 running sessions were left in place.",
		);
		expect(bulkBar()).toBeNull();
	});
});

describe("Sidebar selection keys", () => {
	async function press(target: unknown, key: string, modifiers: { metaKey?: boolean } = {}): Promise<boolean> {
		const event = new Event("keydown", { bubbles: true, cancelable: true });
		Object.assign(event, { key, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...modifiers });
		await act(async () => {
			(target as { dispatchEvent: (event: Event) => boolean }).dispatchEvent(event);
		});
		await flush();
		return event.defaultPrevented;
	}

	it("ends selection on Escape and marks the key handled, so the turn-abort handler skips it", async () => {
		installMockOmp(LIST);
		seedStores();
		await mount(<Sidebar />);
		await fire(container.querySelector("[data-sidebar-select]"), "onClick");
		expect(document.body.querySelector("[data-sidebar-bulk]")).not.toBeNull();

		expect(await press(document.body, "Escape")).toBe(true);
		expect(document.body.querySelector("[data-sidebar-bulk]")).toBeNull();
		// Out of selection mode, Escape is left for the rest of the window.
		expect(await press(document.body, "Escape")).toBe(false);
	});

	it("selects every shown row on ⌘A and asks before deleting on ⌫, with focus in the sidebar", async () => {
		const omp = installMockOmp(LIST);
		seedStores();
		await mount(<Sidebar />);
		await fire(container.querySelector("[data-sidebar-select]"), "onClick");
		const row = document.querySelector(".omp-sidebar-session-row");

		expect(await press(row, "a", { metaKey: true })).toBe(true);
		expect(document.body.querySelector("[data-sidebar-bulk]")?.textContent).toContain("3 selected");
		await press(row, "Backspace");
		expect(document.body.querySelector('[role="dialog"]')?.textContent).toContain("Delete 3 selected sessions?");
		expect(omp.sessions.delete).not.toHaveBeenCalled();
	});
});

describe("Sidebar session-list failures", () => {
	it("names the failed read instead of claiming there are no sessions", async () => {
		const omp = installMockOmp([]);
		omp.sessions.list.mockRejectedValue(new Error("session index unreadable"));
		seedStores();
		await mount(<Sidebar />);

		// A read that never answered is not a read that found nothing: the dashed
		// "No code sessions yet" card is a false all-clear about the user's history.
		const text = document.body.textContent ?? "";
		expect(text).toContain("Could not load your sessions.");
		expect(text).toContain("session index unreadable");
		expect(text).not.toContain("No code sessions yet");

		const callsBeforeRetry = omp.sessions.list.mock.calls.length;
		const retry = [...document.body.querySelectorAll("button")].find(b => (b.textContent ?? "") === "Retry");
		if (!retry) throw new Error("retry button not found");
		await fire(retry as unknown as Element, "onClick");
		await flush();
		expect(omp.sessions.list.mock.calls.length).toBeGreaterThan(callsBeforeRetry);
	});
});

describe("Sidebar session hierarchy", () => {
	it("nests a subagent session under its parent instead of listing it as a peer", async () => {
		const parent = session("/work/alpha/parent.jsonl", "/work/alpha", {
			id: "parent-id",
			title: "Main session",
			modified: "2026-01-01T00:00:00Z",
		});
		const child = session("/work/alpha/parent/agent.jsonl", "/work/alpha", {
			id: "agent",
			subagent: true,
			title: null,
			firstMessage: "Complete assignment thoroughly:\n\n## Step 1\n# Change\nreply with OK only",
			modified: "2026-01-03T00:00:00Z",
			parentSessionPath: "/work/alpha/parent.jsonl",
		});
		const nested = session("/work/alpha/parent/agent/helper.jsonl", "/work/alpha", {
			id: "helper",
			subagent: true,
			title: "count from 1 to 30",
			modified: "2026-01-04T00:00:00Z",
			parentSessionPath: "/work/alpha/parent/agent.jsonl",
		});
		const peer = session("/work/alpha/other.jsonl", "/work/alpha", {
			title: "Other session",
			modified: "2026-01-02T00:00:00Z",
		});
		installMockOmp([child, peer, nested, parent]);
		seedStores();
		await mount(<Sidebar />);

		const titles = () =>
			[...document.querySelectorAll('[data-session-group="/work/alpha"] .omp-sidebar-title')].map(
				element => element.textContent,
			);
		const rowOf = (title: string) =>
			[...document.querySelectorAll(".omp-sidebar-session-row")].find(element =>
				(element.textContent ?? "").includes(title),
			);
		const button = (label: string, row: Element | undefined) =>
			[...(row?.querySelectorAll("button") ?? [])].find(entry => entry.getAttribute("aria-label") === label);

		// The child is the newest file, but it stays under the parent, folded,
		// and that family sorts by the child's activity ahead of the older peer.
		expect(titles()).toEqual(["Main session", "Other session"]);
		const parentRow = rowOf("Main session");
		expect(parentRow?.getAttribute("aria-expanded")).toBe("false");
		expect(parentRow?.textContent).toBe(`Main session${parentRow?.querySelector("time")?.textContent ?? ""}`);
		await fire(button("Show sessions started from this one", parentRow) ?? null, "onClick");
		expect(titles()).toEqual(["Main session", "reply with OK only", "Other session"]);
		const childRow = rowOf("reply with OK only");
		expect(childRow?.getAttribute("data-session-depth")).toBe("1");
		expect(childRow?.getAttribute("data-session-parent")).toBe("/work/alpha/parent.jsonl");

		await fire(button("Show sessions started from this one", childRow) as unknown as Element, "onClick");
		expect(titles()).toEqual(["Main session", "reply with OK only", "count from 1 to 30", "Other session"]);
		const nestedRow = rowOf("count from 1 to 30");
		expect(nestedRow?.getAttribute("data-session-depth")).toBe("2");
		expect(nestedRow?.getAttribute("data-session-parent")).toBe("/work/alpha/parent/agent.jsonl");

		await fire(button("Hide sessions started from this one", rowOf("Main session")) as unknown as Element, "onClick");
		expect(titles()).toEqual(["Main session", "Other session"]);
	});

	it("lists an open tab's agents once, under its one arrow, with its forks and earlier transcripts", async () => {
		const parent = session("/work/alpha/parent.jsonl", "/work/alpha", { id: "parent-id", title: "Main session" });
		const transcript = session("/work/alpha/parent/Rain.jsonl", "/work/alpha", {
			id: "rain-id",
			subagent: true,
			title: "Rain transcript",
			parentSessionPath: "/work/alpha/parent.jsonl",
		});
		// A transcript no agent row stands for (an agent of an earlier turn) stays listed.
		const earlier = session("/work/alpha/parent/Snow.jsonl", "/work/alpha", {
			id: "snow-id",
			subagent: true,
			title: "Snow transcript",
			modified: "2026-01-02T00:00:00Z",
			parentSessionPath: "/work/alpha/parent.jsonl",
		});
		const fork = session("/work/alpha/fork.jsonl", "/work/alpha", {
			id: "fork-id",
			title: "Forked session",
			parentSessionPath: "/work/alpha/parent.jsonl",
		});
		installMockOmp([parent, transcript, earlier, fork]);
		seedStores();
		useTabsStore.setState({
			tabs: [
				{
					id: "t1",
					cwd: "/work/alpha",
					status: "ready",
					kind: "agent",
					unreadDone: false,
					sessionPath: "/work/alpha/parent.jsonl",
				},
			],
			activeTabId: "t1",
		});
		createTabRuntime("t1");
		sessionRuntimeStore<MessagesStore>("t1", "messages")!.setState({
			messages: [
				{ role: "user", content: "write essays" },
				{ role: "assistant", content: [{ type: "toolCall", id: "c1", name: "task", arguments: {} }] },
				{ role: "user", content: "thanks" },
			] as AgentMessage[],
		});
		sessionRuntimeStore<SubagentsStore>("t1", "subagents")!
			.getState()
			.setSnapshots([
				{
					id: "Rain",
					index: 0,
					agent: "task",
					description: "Essay Rain",
					status: "completed",
					lastUpdate: 1,
					parentToolCallId: "c1",
					sessionFile: "/work/alpha/parent/Rain.jsonl",
				},
			]);
		try {
			await mount(<Sidebar />);
			const parentRow = [...document.querySelectorAll(".omp-sidebar-session-row")].find(row =>
				(row.textContent ?? "").includes("Main session"),
			);
			// One agent, one earlier transcript and one fork behind one arrow.
			expect(parentRow?.getAttribute("aria-expanded")).toBe("false");
			expect(parentRow?.textContent).toBe(`Main session${parentRow?.querySelector("time")?.textContent ?? ""}`);
			await fire(parentRow?.querySelector('button[aria-label="Show agents"]') ?? null, "onClick");
			const group = document.querySelector('[data-session-group="/work/alpha"]');
			expect(
				[...(group?.querySelectorAll(".omp-sidebar-agent-row, .omp-sidebar-session-row") ?? [])].map(row =>
					row.classList.contains("omp-sidebar-agent-row")
						? `agent:${row.textContent}`
						: row.querySelector(".omp-sidebar-title")?.textContent,
				),
			).toEqual(["Main session", "agent:Essay Rain", "Snow transcript", "Forked session"]);
		} finally {
			deleteSessionRuntime("t1");
		}
	});

	it("archives a session with its family and brings the family back from a child", async () => {
		const parent = session("/work/alpha/parent.jsonl", "/work/alpha", { id: "parent-id", title: "Main session" });
		const transcript = session("/work/alpha/parent/Rain.jsonl", "/work/alpha", {
			id: "rain-id",
			subagent: true,
			title: "Rain transcript",
			parentSessionPath: "/work/alpha/parent.jsonl",
		});
		// A subagent that ran in another folder still belongs to its session's project.
		const fork = session("/work/alpha/fork.jsonl", "/tmp/worktree", {
			id: "fork-id",
			title: "Forked session",
			parentSessionPath: "/work/alpha/parent.jsonl",
		});
		const other = session("/work/alpha/other.jsonl", "/work/alpha", { title: "Other session" });
		installMockOmp([parent, transcript, fork, other]);
		seedStores();
		useSidebarPrefs.setState({ archivedSessions: ["/work/alpha/parent.jsonl"], hydrated: true });
		useSidebarPrefs.setState({ setSessionsArchived: vi.fn(async () => {}) });
		await mount(<Sidebar />);

		const titlesIn = (selector: string) =>
			[...document.querySelectorAll(`${selector} .omp-sidebar-session-row .omp-sidebar-title`)].map(
				element => element.textContent,
			);
		expect(titlesIn('[data-session-group="/work/alpha"]')).toEqual(["Other session"]);
		expect(document.querySelector('[data-session-group="/tmp/worktree"]')).toBeNull();

		const archivedHeader = [...document.querySelectorAll("[data-archived-section] button")].find(element =>
			(element.textContent ?? "").includes("Archived"),
		);
		await fire(archivedHeader as unknown as Element, "onClick");
		expect(titlesIn("[data-archived-section]")).toEqual(["Main session"]);
		const parentRow = [...document.querySelectorAll("[data-archived-section] .omp-sidebar-session-row")][0];
		await fire(
			parentRow?.querySelector('button[aria-label="Show sessions started from this one"]') ?? null,
			"onClick",
		);
		expect(titlesIn("[data-archived-section]").sort()).toEqual(["Forked session", "Main session", "Rain transcript"]);

		const forkRow = [...document.querySelectorAll("[data-archived-section] .omp-sidebar-session-row")].find(row =>
			(row.textContent ?? "").includes("Forked session"),
		);
		await fire(forkRow as unknown as Element, "onContextMenu");
		const unarchive = [...document.body.querySelectorAll('[role="menu"] button')].find(
			item => (item.textContent ?? "").trim() === "Unarchive",
		);
		await fire(unarchive as unknown as Element, "onClick");
		expect(useSidebarPrefs.getState().setSessionsArchived).toHaveBeenCalledWith(["/work/alpha/parent.jsonl"], false);
	});

	it("keeps the active child's branch collapsed until explicitly opened", async () => {
		const parent = session("/work/alpha/parent.jsonl", "/work/alpha", { id: "parent-id", title: "Main session" });
		const child = session("/work/alpha/fork.jsonl", "/work/alpha", {
			id: "fork-id",
			title: "Forked session",
			parentSessionPath: "/work/alpha/parent.jsonl",
		});
		installMockOmp([parent, child]);
		seedStores();
		useSessionStore.setState({ sessionId: "fork-id" });
		await mount(<Sidebar />);

		const rows = () => [...document.querySelectorAll('[data-session-group="/work/alpha"] .omp-sidebar-session-row')];
		const parentRow = rows()[0];
		expect(rows().map(row => row.querySelector(".omp-sidebar-title")?.textContent)).toEqual(["Main session"]);
		expect(parentRow?.getAttribute("aria-expanded")).toBe("false");

		await fire(
			parentRow?.querySelector('button[aria-label="Show sessions started from this one"]') ?? null,
			"onClick",
		);
		expect(rows().map(row => row.querySelector(".omp-sidebar-title")?.textContent)).toEqual([
			"Main session",
			"Forked session",
		]);
		expect(parentRow?.getAttribute("aria-expanded")).toBe("true");
		expect(rows()[1]?.getAttribute("aria-current")).toBe("true");
	});
});
