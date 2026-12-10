import { parseHTML } from "linkedom";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n";
import { formatKeybinding } from "../../lib/keymap";
import { en } from "../../locales/en";
import { useSchedulerStore } from "../../stores/scheduler";
import { useSessionStore } from "../../stores/session";
import { type SessionTab, useTabsStore } from "../../stores/tabs";
import { useTurnNoticesStore } from "../../stores/turn-notices";
import { useUiStore } from "../../stores/ui";
import { TitleBar } from "./TitleBar";

const { document, window, Event, HTMLElement, Element, Node } = parseHTML("<html><body></body></html>");
Object.assign(window as unknown as Record<string, number>, { innerHeight: 768, innerWidth: 1024 });
Object.assign(globalThis, { document, window, Event, HTMLElement, Element, Node, IS_REACT_ACT_ENVIRONMENT: true });

interface TestButton {
	click: () => void;
	getAttribute: (name: string) => string | null;
	hasAttribute: (name: string) => boolean;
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
const getSessionStats = vi.fn(async () => ({ success: false }));
(
	window as unknown as {
		omp: { sessions: typeof sessions; events: typeof events; rpc: { getSessionStats: typeof getSessionStats } };
	}
).omp = { sessions, events, rpc: { getSessionStats } };

let container: TestElement;
let root: Root;

async function mount(children?: ReactNode): Promise<void> {
	container = document.createElement("div") as unknown as TestElement;
	document.body.appendChild(container as never);
	root = createRoot(container as unknown as globalThis.Element);
	await act(async () => {
		root.render(
			<I18nProvider>
				<TitleBar>{children}</TitleBar>
			</I18nProvider>,
		);
	});
}

function button(label: string): TestButton | undefined {
	return container.querySelectorAll("button").find(button => button.getAttribute("aria-label") === label);
}

async function openActions(): Promise<void> {
	const trigger = button(en["titlebar.actions"]);
	await act(async () => trigger?.click());
	expect(trigger?.getAttribute("aria-expanded")).toBe("true");
}

function menuItem(label: string): TestButton | undefined {
	return [...document.querySelectorAll("[data-menu-item]")].find(
		item => item.getAttribute("title") === label,
	) as unknown as TestButton | undefined;
}

function seedActiveTab(kind: SessionTab["kind"] = "agent"): void {
	useTabsStore.setState({
		tabs: [{ id: "t0", cwd: "/work", status: "ready", kind, unreadDone: false }],
		activeTabId: "t0",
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
	useTabsStore.getState().reset();
	useSchedulerStore.setState({ notices: [] });
	useTurnNoticesStore.setState({ notices: [] });
	useUiStore.setState({
		sidebarVisible: true,
		panelVisible: false,
		panelOwnerTabId: null,
		lastPanelTab: null,
		usageOpen: false,
		statsDashboardOpen: false,
	});
	useUiStore.setState({ keymapOverrides: {}, keymapDisabled: [] });
	useUiStore.getState().closeSessionOverlays();
	delete document.documentElement.dataset.platform;
	vi.clearAllMocks();
});

describe("TitleBar", () => {
	it("updates hover shortcuts when remapped or disabled without changing accessible labels", async () => {
		useUiStore.setState({ sidebarVisible: false });
		await mount();
		const panel = button(en["titlebar.togglePanel"]);
		expect(panel?.getAttribute("title")).toMatch(/\((?:Ctrl|Command) \+ J(?: \/ Ctrl \+ J)?\)$/);
		await act(async () =>
			useUiStore.setState({
				keymapOverrides: { "panel.toggle": ["⌥J"], "sidebar.toggle": ["⌥B"], palette: ["⌥K"] },
			}),
		);
		expect(panel?.getAttribute("title")).toBe(`${en["titlebar.togglePanel"]} (${formatKeybinding("⌥J")})`);
		expect(button(en["titlebar.toggleSidebar"])?.getAttribute("title")).toBe(
			`${en["titlebar.toggleSidebar"]} (${formatKeybinding("⌥B")})`,
		);
		expect(button(en["titlebar.commands"])?.getAttribute("title")).toBe(
			`${en["titlebar.commands"]} (${formatKeybinding("⌥K")})`,
		);
		await act(async () => useUiStore.setState({ keymapDisabled: ["panel.toggle", "sidebar.toggle", "palette"] }));
		for (const key of ["titlebar.togglePanel", "titlebar.toggleSidebar", "titlebar.commands"] as const) {
			expect(button(en[key])?.getAttribute("title")).toBe(en[key]);
		}
	});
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

	it("renders the supplied session title without an app menu or a stats read, including during streaming", async () => {
		document.documentElement.dataset.platform = "win32";
		useSessionStore.setState({ status: "ready", sessionId: "session-1", cwd: "/tmp/project" });
		await mount(<button type="button">Project / Current session</button>);
		expect(container.textContent).toContain("Project / Current session");
		expect(container.querySelectorAll('[role="tablist"]')).toHaveLength(0);
		expect(button(en["titlebar.appMenu"])).toBeUndefined();
		expect(button(en["workspaces.title"])).toBeUndefined();
		await act(async () => useSessionStore.setState({ isStreaming: true, awaitingModelSince: Date.now() - 5_000 }));
		await act(async () => useSessionStore.setState(state => ({ statsPulse: state.statsPulse + 1 })));
		expect(container.querySelectorAll(".omp-session-metrics")).toHaveLength(0);
		expect(getSessionStats).not.toHaveBeenCalled();
	});

	it("keeps notifications available when the sidebar opens or closes", async () => {
		await mount();
		expect(button(en["titlebar.toggleSidebar"])).toBeUndefined();
		expect(button(en["titlebar.commands"])).toBeUndefined();
		const bell = button(en["notices.title"]);
		expect(bell).toBeDefined();
		await act(async () => useUiStore.setState({ sidebarVisible: false }));
		const sidebar = button(en["titlebar.toggleSidebar"]);
		const commands = button(en["titlebar.commands"]);
		expect(sidebar).toBeDefined();
		expect(commands).toBeDefined();
		expect(button(en["notices.title"])).toBe(bell);
		await act(async () => commands?.click());
		expect(useUiStore.getState().commandPaletteOpen).toBe(true);
		await act(async () => sidebar?.click());
		expect(useUiStore.getState().sidebarVisible).toBe(true);
		expect(button(en["titlebar.toggleSidebar"])).toBeUndefined();
		expect(button(en["notices.title"])).toBe(bell);
	});

	it("opens Review for the active tab and leaves split Review to the individual panes", async () => {
		seedActiveTab();
		useUiStore.setState({ panelVisible: true, panelOwnerTabId: "t1" });
		await mount();
		const review = button(en["titlebar.togglePanel"]);
		expect(review?.getAttribute("aria-expanded")).toBe("false");
		await act(async () => review?.click());
		expect(review?.getAttribute("aria-expanded")).toBe("true");
		expect(useUiStore.getState()).toMatchObject({ panelVisible: true, panelOwnerTabId: "t0" });
		await act(async () => {
			useTabsStore.setState(state => ({
				tabs: [...state.tabs, { id: "t1", cwd: "/work", status: "ready", kind: "agent", unreadDone: false }],
				split: { axis: "columns", firstTabId: "t0", secondTabId: "t1", ratio: 0.5 },
			}));
		});
		expect(button(en["titlebar.togglePanel"])).toBeUndefined();
	});

	it.each(["files", "diff", "terminal"] as const)("opens %s for the active tab from the merged menu", async tab => {
		seedActiveTab();
		await mount();
		await openActions();
		await act(async () => menuItem(en[`panel.tabs.${tab}`])?.click());
		expect(useUiStore.getState()).toMatchObject({ panelTab: tab, panelVisible: true, panelOwnerTabId: "t0" });
		expect(document.querySelector('[role="menu"]')).toBeNull();
	});

	it("omits code tools in Chat and prevents changing projects while streaming", async () => {
		seedActiveTab("chat");
		useSessionStore.setState({ isStreaming: true });
		await mount();
		await openActions();
		expect(menuItem(en["panel.tabs.files"])).toBeDefined();
		expect(menuItem(en["panel.tabs.diff"])).toBeUndefined();
		expect(menuItem(en["panel.tabs.terminal"])).toBeUndefined();
		const openProject = menuItem(en["titlebar.abortHint"]);
		expect(openProject?.hasAttribute("disabled")).toBe(true);
		await act(async () => useSessionStore.setState({ isStreaming: false }));
		expect(menuItem(en["titlebar.openProject"])?.hasAttribute("disabled")).toBe(false);
	});

	it.each([
		["tabs.new.worktree", "worktreeDialog", {}],
		["cmd.import", "importDialogOpen", true],
		["cmd.usage", "usageOpen", true],
		["cmd.stats", "statsDashboardOpen", true],
	] as const)("opens %s from the merged menu", async (label, field, enabled) => {
		await mount();
		await openActions();
		await act(async () => menuItem(en[label])?.click());
		expect(useUiStore.getState()[field]).toEqual(enabled);
		expect(document.querySelector('[role="menu"]')).toBeNull();
	});
});
