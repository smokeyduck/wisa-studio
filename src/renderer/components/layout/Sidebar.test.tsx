/**
 * Sidebar integration contracts: project and projectless conversations,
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
import { IS_MAC } from "../../lib/keymap";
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
import { useUiStore } from "../../stores/ui";
import { useWorkspaceMode } from "../../stores/workspace-mode";
import { NewCodeSessionDialog } from "../dialogs/WorkspaceDialog";
import { Sidebar } from "./Sidebar";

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
	prop: "onClick" | "onContextMenu" | "onDragStart" | "onDragOver" | "onDrop" | "onDragEnd",
	modifiers: {
		metaKey?: boolean;
		shiftKey?: boolean;
		clientY?: number;
		dataTransfer?: { setData: (type: string, value: string) => void; effectAllowed: string; dropEffect: string };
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
	useUiStore.setState({
		panelVisible: false,
		newCodeSessionOpen: false,
		sessionPickerOpen: false,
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

async function reloadSidebar(): Promise<void> {
	await act(async () => root.unmount());
	container.remove();
	useSidebarPrefs.getState().reset();
	await useSidebarPrefs.getState().hydrate();
	await mount(<Sidebar />);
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
				pointer("onPointerDown", 236);
				pointer("onPointerMove", 251);
				pointer("onPointerMove", 278);
			});
			expect(rail.style.width).toBe("236px");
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

describe("Sidebar menus and pinned ordering", () => {
	it("pins library shortcuts by default and keeps an explicit unpin after reload", async () => {
		installMockOmp(LIST);
		seedStores();
		await useSidebarPrefs.getState().hydrate();
		await mount(<Sidebar />);

		const navigation = () => container.querySelector("[data-sidebar-navigation]");
		for (const name of ["Memory", "Skills", "Agent Packs", "Templates"]) {
			expect(navigation()?.querySelector(`[aria-label="Unpin: ${name}"]`)).toBeTruthy();
		}
		const index = () => navigation()?.querySelector('button[aria-controls="sidebar-tool-index"]');
		const unpin = navigation()?.querySelector('[aria-label="Unpin: Agent Packs"]');
		await fire(unpin ?? null, "onClick");
		await reloadSidebar();
		expect(navigation()?.textContent).not.toContain("Agent Packs");
		expect(navigation()?.querySelector('[aria-label="Unpin: Skills"]')).toBeTruthy();
		expect(index()?.getAttribute("aria-expanded")).toBe("false");
		await fire(index() ?? null, "onClick");
		const pin = document.body.querySelector('[aria-label="Pin to top: Agent Packs"]');
		await fire(pin ?? null, "onClick");
		await fire(index() ?? null, "onClick");
		const promoted = [...(navigation()!.querySelectorAll("button") as unknown as Element[])].find(button =>
			(button.textContent ?? "").includes("Agent Packs"),
		);
		await fire(promoted ?? null, "onClick");
		expect(useUiStore.getState().workspacePage).toBe("pluginsOpen");
	});

	it("keeps workspace tools in the grouped index and app help out of it", async () => {
		installMockOmp(LIST);
		seedStores();
		await mount(<Sidebar />);

		const navigation = container.querySelector("[data-sidebar-navigation]");
		for (const label of ["New session", "Commands", "Tool index"]) {
			expect(navigation?.textContent).toContain(label);
		}
		// App-wide tools do not compete with the task list until asked for.
		expect(navigation?.textContent).not.toContain("Providers & login");
		// Agent Hub and PR Center live in the tool index until they are pinned.
		expect(navigation?.textContent).not.toContain("Agent Hub");
		expect(navigation?.textContent).not.toContain("PR Center");
		expect(document.body.querySelector('[role="menu"]')).toBeNull();

		const indexToggle = navigation?.querySelector('button[aria-controls="sidebar-tool-index"]');
		await fire(indexToggle ?? null, "onClick");
		expect(indexToggle?.getAttribute("aria-expanded")).toBe("true");
		const index = document.body.querySelector("#sidebar-tool-index");
		const security = index?.querySelector('[data-sidebar-index-item="security"] button');
		expect(index?.querySelector("[data-sidebar-index-item] button")).toBe(security);
		await fire(security ?? null, "onClick");
		expect(useUiStore.getState().workspacePage).toBe("security");
		expect(useUiStore.getState().settingsOpen).toBe(false);
		expect(security?.getAttribute("aria-current")).toBe("page");
		const audit = index?.querySelector('[data-sidebar-index-item="project-audit"] button');
		await fire(audit ?? null, "onClick");
		expect(useUiStore.getState().workspacePage).toBe("projectAudit");
		expect(useUiStore.getState().settingsOpen).toBe(false);
		expect(audit?.getAttribute("aria-current")).toBe("page");
		const workspace = index?.querySelector('section[aria-labelledby="sidebar-tools-workspace"]');
		expect(workspace?.textContent).toContain("Agent Hub");
		expect(workspace?.textContent).toContain("PR Center");
		const library = index?.querySelector('section[aria-labelledby="sidebar-tools-library"]');
		expect(library?.textContent).toContain("Skills");
		expect(library?.textContent).toContain("Agent Packs");
		const insights = index?.querySelector('section[aria-labelledby="sidebar-tools-insights"]');
		expect(insights?.textContent).toContain("Usage & quotas");
		expect(insights?.textContent).toContain("Session stats");
		expect(index?.querySelector('section[aria-labelledby="sidebar-tools-app"]')).toBeNull();
		for (const id of ["capabilities", "providers", "hotkeys", "feedback"]) {
			expect(index?.querySelector(`[data-sidebar-index-item="${id}"]`)).toBeNull();
		}
		const pluginManager = index?.querySelector('[data-sidebar-index-item="app-plugins"] button');
		expect(pluginManager?.textContent).toBe("Plugins");
		expect(container.querySelector('[data-sidebar-index-item="app-plugins"]')).toBeNull();
		await fire(pluginManager ?? null, "onClick");
		expect(useAppPluginsStore.getState()).toMatchObject({ manager: true, managerTabId: "t0", selection: null });
		expect(useUiStore.getState().workspacePage).toBeNull();
		expect(indexToggle?.getAttribute("aria-expanded")).toBe("false");
		await fire(indexToggle ?? null, "onClick");
		expect(
			document.body.querySelector('[data-sidebar-index-item="app-plugins"] button')?.getAttribute("aria-current"),
		).toBe("page");

		const commandCenter = navigation?.querySelector('button[data-command-center-entry="true"]');
		// The hover hint names the first configured chord; the tooltip lists them all.
		// Off macOS the default ⌘K is ⌃K, the other default, so it is listed once.
		expect(commandCenter?.textContent).toContain(IS_MAC ? "Command + K" : "Ctrl + K");
		expect(commandCenter?.getAttribute("title")).toContain(IS_MAC ? "(Command + K / Ctrl + K)" : "(Ctrl + K)");
		await act(async () => useUiStore.setState({ keymapOverrides: { palette: ["⌃⇧K"] } }));
		expect(commandCenter?.textContent).toContain("Ctrl + Shift + K");
		expect(commandCenter?.textContent).not.toContain(IS_MAC ? "Command + K" : "Ctrl + K");
		await act(async () => useUiStore.setState({ keymapOverrides: {} }));

		await act(async () => useUiStore.setState({ settingsOpen: false }));
		const settings = container.querySelector("[data-sidebar-settings]");
		await fire(settings, "onClick");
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
			[...container.querySelectorAll("[data-workspace-group]")].map(element =>
				(element as unknown as Element).getAttribute("data-workspace-group"),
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

	it("drags workspaces to a stable order that survives a reload and later activity", async () => {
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
			[...container.querySelectorAll("[data-workspace-group]")].map(element =>
				(element as unknown as Element).getAttribute("data-workspace-group"),
			);
		expect(container.querySelector("[data-workspace-sort]")).toBeNull();
		expect(workspaceOrder()).toEqual(["/work/beta", "/work/alpha"]);

		const alpha = container.querySelector('[data-workspace-group="/work/alpha"]');
		const beta = container.querySelector('[data-workspace-group="/work/beta"]');
		Object.assign(beta!, { getBoundingClientRect: () => ({ top: 20, height: 30 }) });
		const dataTransfer = { setData: vi.fn(), effectAllowed: "none", dropEffect: "none" };
		await fire(alpha, "onDragStart", { dataTransfer });
		await fire(beta, "onDragOver", { dataTransfer });
		expect(beta?.getAttribute("data-workspace-drop")).toBe("before");
		await fire(beta, "onDrop", { dataTransfer });
		expect(beta?.getAttribute("data-workspace-drop")).toBeNull();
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

		// The same persisted order can be changed from a keyboard-accessible workspace menu.
		await fire(container.querySelector('[data-workspace-group="/work/alpha"]'), "onContextMenu");
		const moveDown = [...document.body.querySelectorAll('[role="menuitem"]')].find(
			item => item.textContent?.trim() === "Move workspace down",
		);
		await fire(moveDown ?? null, "onClick");
		expect(workspaceOrder()).toEqual(["/work/beta", "/work/alpha"]);

		await act(async () => useSidebarPrefs.getState().toggleGroupPin("/work/beta"));
		const calls = omp.prefs.set.mock.calls.length;
		const unpinned = container.querySelector('[data-workspace-group="/work/alpha"]');
		const pinned = container.querySelector('[data-workspace-group="/work/beta"]');
		await fire(unpinned, "onDragStart", { dataTransfer });
		await fire(pinned, "onDragOver", { dataTransfer });
		expect(pinned?.getAttribute("data-workspace-drop")).toBeNull();
		await fire(pinned, "onDrop", { dataTransfer });
		await fire(unpinned, "onDragEnd");
		expect(workspaceOrder()).toEqual(["/work/beta", "/work/alpha"]);
		expect(omp.prefs.set).toHaveBeenCalledTimes(calls);
	});

	it("opens a projectless agent session directly from the Work lane", async () => {
		const omp = installMockOmp(LIST);
		seedStores();
		useSidebarPrefs.setState({ lane: "work", hydrated: true });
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
	});

	it("keeps the Code/Work switch visible and filters the list under it", async () => {
		const agent = session("/work/alpha/agent.jsonl", "/work/alpha");
		const work = session("/default/work/personal.jsonl", "/default/work");
		installMockOmp([agent, work]);
		seedStores();
		await mount(<Sidebar />);

		const lane = container.querySelector('[aria-label="Choose session lane"]');
		expect(lane).not.toBeNull();
		const buttons = [...(lane?.querySelectorAll("button") ?? [])];
		expect(buttons.map(button => button.textContent)).toEqual(["Code", "Work"]);
		// Code is the default lane: project sessions listed, work ones not.
		expect(container.querySelector('[data-session-group="/work/alpha"]')).not.toBeNull();
		expect(container.querySelector('[data-session-group="__work__"]')).toBeNull();

		await fire(buttons[1] as unknown as Element, "onClick");
		await flush();
		expect(container.querySelector('[data-session-group="__work__"]')).not.toBeNull();
		expect(container.querySelector('[data-session-group="/work/alpha"]')).toBeNull();
		// The lane is a preference: it survives a restart, and the mock records it.
		expect(useSidebarPrefs.getState().lane).toBe("work");
	});

	it("moves the lane to follow the session that opens, without a manual switch", async () => {
		const agent = session("/work/alpha/agent.jsonl", "/work/alpha");
		const work = session("/default/work/personal.jsonl", "/default/work");
		installMockOmp([agent, work]);
		seedStores();
		await mount(<Sidebar />);
		expect(useSidebarPrefs.getState().lane).toBe("code");

		// Opening a Work session (a tab click, the picker, a deep link) must show
		// the lane that lists it — otherwise the row on screen is not in the list.
		await act(async () => {
			useSessionStore.setState({ sessionId: work.id, cwd: work.cwd });
			useTabsStore.setState({
				tabs: [
					{ id: "t1", cwd: work.cwd, status: "ready", kind: "agent", unreadDone: false, sessionPath: work.path },
				],
				activeTabId: "t1",
			});
		});
		await flush();
		expect(useSidebarPrefs.getState().lane).toBe("work");
		expect(container.querySelector('[data-session-group="__work__"]')).not.toBeNull();

		// And back: a project session moves it to Code.
		await act(async () => {
			useSessionStore.setState({ sessionId: agent.id, cwd: agent.cwd });
			useTabsStore.setState({
				tabs: [
					{ id: "t2", cwd: agent.cwd, status: "ready", kind: "agent", unreadDone: false, sessionPath: agent.path },
				],
				activeTabId: "t2",
			});
		});
		await flush();
		expect(useSidebarPrefs.getState().lane).toBe("code");
	});

	it("leaves the saved lane alone when the window reopens on a session", async () => {
		const work = session("/default/work/personal.jsonl", "/default/work");
		installMockOmp([work, ...LIST]);
		seedStores();
		// The user last chose Work; a restart that restores a project tab is not a
		// lane choice, so the preference must survive it.
		useSidebarPrefs.setState({ lane: "work", hydrated: true });
		await mount(<Sidebar />);
		await flush();
		expect(useSidebarPrefs.getState().lane).toBe("work");
	});

	it("opens the workspace picker from New session in the Code lane", async () => {
		installMockOmp(LIST);
		seedStores();
		await mount(
			<>
				<Sidebar />
				<NewCodeSessionDialog />
			</>,
		);

		expect(document.querySelector('[role="dialog"]')).toBeNull();
		await fire(container.querySelector("[data-sidebar-new-agent]"), "onClick");
		await flush();
		// The dialog is the fix for the dead chevron: one visible action, one modal.
		expect(document.querySelector('[role="dialog"]')).not.toBeNull();
	});

	it("chooses a project from the New Tab command after switching from Work to Code", async () => {
		const omp = installMockOmp(LIST);
		useSessionStore.setState({ cwd: "/default/work" });
		useTabsStore.setState({
			tabs: [{ id: "t-work", cwd: "/default/work", status: "ready", kind: "agent", unreadDone: false }],
			activeTabId: "t-work",
		});
		useSidebarPrefs.setState({ lane: "work", hydrated: true });
		await mount(
			<>
				<Sidebar />
				<NewCodeSessionDialog />
			</>,
		);
		const code = [...document.querySelectorAll("button")].find(button => button.textContent === "Code");
		await fire(code ?? null, "onClick");
		const command = buildCurrentCommandMenu([]).find(item => item.name === "new-tab")?.affordance;
		if (command?.kind !== "action") throw new Error("New Tab command not found");
		await act(async () => {
			await command.run();
		});
		const dialog = document.querySelector('[role="dialog"]');
		expect(omp.tabs.spawn).not.toHaveBeenCalled();
		expect(dialog?.textContent).not.toContain("/default/work");
		const alpha = [...(dialog?.querySelectorAll("button") ?? [])].find(button =>
			button.textContent?.includes("/work/alpha"),
		);
		await fire(alpha ?? null, "onClick");
		expect(omp.tabs.spawn).toHaveBeenCalledExactlyOnceWith({ cwd: "/work/alpha", kind: "agent" });
		expect(useSidebarPrefs.getState().lane).toBe("code");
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

	it("lists project agents and chats in the Code lane, work sessions only in the Work lane", async () => {
		const chat = session("/work/alpha/chat.jsonl", "/work/alpha", { kind: "chat" });
		const agent = session("/work/alpha/agent.jsonl", "/work/alpha");
		const work = session("/default/work/personal.jsonl", "/default/work");
		const omp = installMockOmp([chat, agent, work]);
		seedStores();
		await mount(<Sidebar />);

		const workspace = container.querySelector('[data-session-group="/work/alpha"]');
		const projectless = container.querySelector('[data-session-group="__projectless__"]');
		expect(workspace?.textContent).toContain("Session /work/alpha/agent");
		expect(workspace?.textContent).not.toContain("Session /work/alpha/chat");
		expect(projectless?.textContent).toContain("Session /work/alpha/chat");
		// A default-workspace agent session is Work, not a chat: the Code lane
		// hides it entirely rather than mixing it into Recent.
		expect(container.querySelector('[data-session-group="__work__"]')).toBeNull();
		expect(projectless?.textContent).not.toContain("Session /default/work/personal");
		expect(container.querySelector('[data-workspace-group="/default/work"]')).toBeNull();
		const chatRow = [...projectless!.querySelectorAll('div[role="button"]')].find(element =>
			(element.textContent ?? "").includes("Session /work/alpha/chat"),
		);
		await fire(chatRow as unknown as Element, "onClick");
		expect(omp.tabs.spawn).toHaveBeenLastCalledWith({
			cwd: "/work/alpha",
			kind: "chat",
			sessionPath: "/work/alpha/chat.jsonl",
			worktree: undefined,
		});
	});

	it("keeps each lane's archived conversations in its own archive", async () => {
		const work = session("/default/work/personal.jsonl", "/default/work");
		const project = session("/work/alpha/archived.jsonl", "/work/alpha");
		installMockOmp([work, project, ...LIST]);
		seedStores();
		useSidebarPrefs.setState({ archivedSessions: [work.path, project.path], hydrated: true });
		await mount(<Sidebar />);

		// Code lane: the project's archive, never the work session's.
		const codeArchive = container.querySelector("[data-archived-section]");
		await fire(codeArchive?.querySelector("button[aria-expanded]") ?? null, "onClick");
		expect(codeArchive?.textContent).toContain(project.title);
		expect(codeArchive?.textContent).not.toContain(work.title);

		await act(async () => {
			useSidebarPrefs.setState({ lane: "work" });
		});
		await flush();
		// Still expanded: the collapse state is shared across lanes.
		const workArchive = container.querySelector("[data-archived-section]");
		expect(workArchive?.textContent).toContain(work.title);
		expect(workArchive?.textContent).not.toContain(project.title);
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

	it("shows four recent sessions and remembers collapse and overflow through lane changes and reload", async () => {
		const omp = installMockOmp(recentSessions(6));
		seedStores();
		await mount(<Sidebar />);

		expect(titles()).toEqual(["Session 6", "Session 5", "Session 4", "Session 3"]);
		expect(overflow()?.textContent).toBe("Show 2 more sessions");
		await fire(overflow(), "onClick");
		expect(titles()).toEqual(["Session 6", "Session 5", "Session 4", "Session 3", "Session 2", "Session 1"]);
		expect(overflow()?.getAttribute("aria-expanded")).toBe("true");

		await fire(workspaceToggle(), "onClick");
		const laneSwitch = container.querySelector('[aria-label="Choose session lane"]')?.querySelectorAll("button");
		await fire(laneSwitch?.[1] ?? null, "onClick");
		await fire(laneSwitch?.[0] ?? null, "onClick");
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
			title: "reply with OK only",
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
		await fire(parentRow?.querySelector('button[aria-label="Show sessions started from this one"]') ?? null, "onClick");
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

		await fire(parentRow?.querySelector('button[aria-label="Show sessions started from this one"]') ?? null, "onClick");
		expect(rows().map(row => row.querySelector(".omp-sidebar-title")?.textContent)).toEqual([
			"Main session",
			"Forked session",
		]);
		expect(parentRow?.getAttribute("aria-expanded")).toBe("true");
		expect(rows()[1]?.getAttribute("aria-current")).toBe("true");
	});
});
