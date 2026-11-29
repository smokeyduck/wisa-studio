/** Tool-free chat drawer clamp and explicit inspector routing. */
import { afterEach, describe, expect, it } from "vitest";
import { useTabsStore } from "./tabs";
import { useUiStore } from "./ui";

function seedActiveTab(kind: "agent" | "chat"): void {
	useTabsStore.setState({
		tabs: [{ id: "t0", cwd: "/work", status: "ready", kind, unreadDone: false }],
		activeTabId: "t0",
		bundles: new Map(),
	});
}

afterEach(() => {
	useTabsStore.getState().reset();
	useUiStore.setState({
		panelTab: "files",
		panelVisible: false,
		panelOwnerTabId: null,
		diffScope: "repository",
		defaultPanelTab: "files",
	});
});

describe("setPanelTab chat clamp", () => {
	it("refuses the diff tab in a chat tab but allows files and side questions", () => {
		seedActiveTab("chat");
		// Baseline: a chat-visible tab, so a clamped no-op leaves a provable state.
		useUiStore.setState({ panelTab: "files", panelVisible: false });
		useUiStore.getState().setPanelTab("diff");
		expect(useUiStore.getState().panelTab).toBe("files");
		expect(useUiStore.getState().panelVisible).toBe(false);

		useUiStore.getState().setPanelTab("files");
		expect(useUiStore.getState().panelTab).toBe("files");
		expect(useUiStore.getState().panelVisible).toBe(true);

		useUiStore.getState().setPanelTab("btw");
		expect(useUiStore.getState().panelTab).toBe("btw");
		expect(useUiStore.getState().panelVisible).toBe(true);
	});

	it("opens every tab in an agent tab", () => {
		seedActiveTab("agent");
		for (const tab of ["diff", "files"] as const) {
			useUiStore.getState().setPanelTab(tab);
			expect(useUiStore.getState().panelTab).toBe(tab);
		}
	});
});

describe("openChanges", () => {
	// The transcript's "Review" link must land on the edits it counted, not on
	// whichever scope the drawer was last left at.
	it("opens the drawer on Changes at the requested scope", () => {
		seedActiveTab("agent");
		useUiStore.getState().openChanges("current");
		expect(useUiStore.getState()).toMatchObject({ panelVisible: true, panelTab: "diff", diffScope: "current" });
	});

	it("leaves a chat tab's drawer and scope alone", () => {
		seedActiveTab("chat");
		useUiStore.getState().openChanges("current");
		expect(useUiStore.getState()).toMatchObject({ panelVisible: false, panelTab: "files", diffScope: "repository" });
	});
});

describe("togglePanel", () => {
	// The bare toggle follows the saved Panel default rather than the last open tab.
	it("preserves an explicit Changes default, clamps chat tabs, and closes without changing the tab", () => {
		for (const kind of ["agent", "chat"] as const) {
			seedActiveTab(kind);
			useUiStore.setState({ panelTab: "files", panelVisible: false, defaultPanelTab: "diff" });
			useUiStore.getState().togglePanel();
			// A chat tab cannot show Changes, so it opens the drawer on Files.
			expect(useUiStore.getState()).toMatchObject({
				panelVisible: true,
				panelOwnerTabId: "t0",
				panelTab: kind === "chat" ? "files" : "diff",
			});

			useUiStore.setState({ panelTab: "files" });
			useUiStore.getState().togglePanel();
			expect(useUiStore.getState()).toMatchObject({ panelVisible: false, panelOwnerTabId: null, panelTab: "files" });
		}
	});

	it("opens Files by default for agent and chat tabs", () => {
		expect(useUiStore.getInitialState()).toMatchObject({ panelTab: "files", defaultPanelTab: "files" });
		for (const kind of ["agent", "chat"] as const) {
			seedActiveTab(kind);
			useUiStore.setState({ panelTab: "overview", panelVisible: false });
			useUiStore.getState().togglePanel();
			expect(useUiStore.getState()).toMatchObject({ panelVisible: true, panelOwnerTabId: "t0", panelTab: "files" });
		}
	});

	it("moves the inspector to the active tab when another tab owns it", () => {
		seedActiveTab("agent");
		useTabsStore.setState(state => ({
			tabs: [...state.tabs, { id: "t1", cwd: "/other", status: "ready", kind: "agent", unreadDone: false }],
			activeTabId: "t1",
		}));
		useUiStore.setState({ panelTab: "diff", panelVisible: true, panelOwnerTabId: "t0" });
		useUiStore.getState().togglePanel();
		expect(useUiStore.getState()).toMatchObject({ panelVisible: true, panelOwnerTabId: "t1", panelTab: "files" });
	});
});
