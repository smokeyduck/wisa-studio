/** Tool-free chat drawer clamp and explicit inspector routing. */
import { afterEach, describe, expect, it, vi } from "vitest";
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
	vi.unstubAllGlobals();
	useTabsStore.getState().reset();
	useUiStore.setState({
		panelTab: "files",
		lastPanelTab: null,
		panelSelectionVersion: 0,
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
		expect(useUiStore.getState()).toMatchObject({ panelTab: "files", panelVisible: false, lastPanelTab: null });

		useUiStore.getState().setPanelTab("files");
		expect(useUiStore.getState().panelTab).toBe("files");
		expect(useUiStore.getState().panelVisible).toBe(true);

		useUiStore.getState().setPanelTab("btw");
		expect(useUiStore.getState().panelTab).toBe("btw");
		expect(useUiStore.getState().panelVisible).toBe(true);
	});

	it("opens every tab in an agent tab", () => {
		seedActiveTab("agent");
		for (const tab of ["overview", "plan", "btw", "diff", "files", "terminal"] as const) {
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
	// With no remembered selection, the saved default still governs first open.
	it("preserves an explicit Changes default, clamps chat tabs, and closes without changing the tab", () => {
		for (const kind of ["agent", "chat"] as const) {
			seedActiveTab(kind);
			useUiStore.setState({ panelTab: "files", lastPanelTab: null, panelVisible: false, defaultPanelTab: "diff" });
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
			useUiStore.setState({ panelTab: "overview", lastPanelTab: null, panelVisible: false });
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
		useUiStore.setState({ panelTab: "diff", lastPanelTab: "diff", panelVisible: true, panelOwnerTabId: "t0" });
		useUiStore.getState().togglePanel();
		expect(useUiStore.getState()).toMatchObject({ panelVisible: true, panelOwnerTabId: "t1", panelTab: "diff" });
	});

	it("remembers the selected tab across both close paths and preserves it while clamped in chat", () => {
		seedActiveTab("agent");
		useUiStore.getState().setPanelTab("terminal");
		useUiStore.getState().togglePanel();
		useUiStore.getState().togglePanel();
		expect(useUiStore.getState()).toMatchObject({ panelTab: "terminal", panelVisible: true });
		useUiStore.getState().closePanel();
		seedActiveTab("chat");
		useUiStore.getState().togglePanel();
		expect(useUiStore.getState()).toMatchObject({ panelTab: "files", lastPanelTab: "terminal" });
		useUiStore.getState().closePanel();
		seedActiveTab("agent");
		useUiStore.getState().togglePanel();
		expect(useUiStore.getState().panelTab).toBe("terminal");
	});
});

describe("inspector preference hydration", () => {
	it("restores a saved selection before reopening instead of the configured default", () => {
		seedActiveTab("agent");
		useUiStore.setState({ defaultPanelTab: "diff" });
		useUiStore.getState().hydratePanelTab("overview", 0);
		useUiStore.getState().togglePanel();
		expect(useUiStore.getState()).toMatchObject({
			panelTab: "overview",
			lastPanelTab: "overview",
			panelVisible: true,
		});
	});

	it.each([undefined, "unknown", "browser", 42])("falls back to the configured default for %s", value => {
		seedActiveTab("agent");
		useUiStore.setState({ defaultPanelTab: "diff" });
		useUiStore.getState().hydratePanelTab(value, 0);
		expect(useUiStore.getState()).toMatchObject({ panelTab: "diff", lastPanelTab: null });
	});

	it("clamps restored agent-only tabs in chat without forgetting the saved choice", () => {
		seedActiveTab("chat");
		useUiStore.getState().hydratePanelTab("terminal", 0);
		expect(useUiStore.getState()).toMatchObject({ panelTab: "files", lastPanelTab: "terminal" });
	});

	it("persists the selected tab through the prefs API for the next app launch", () => {
		const save = vi.fn(async (_key: string, _value: unknown) => {});
		vi.stubGlobal("window", { omp: { prefs: { set: save } } });
		seedActiveTab("agent");
		useUiStore.getState().setPanelTab("terminal");
		expect(save).toHaveBeenCalledWith("lastPanelTab", "terminal");
		useUiStore.setState({ lastPanelTab: null, panelTab: "files", panelVisible: false });
		useUiStore.getState().hydratePanelTab(save.mock.calls[0][1], useUiStore.getState().panelSelectionVersion);
		useUiStore.getState().togglePanel();
		expect(useUiStore.getState().panelTab).toBe("terminal");
	});

	it("does not overwrite a same-tab user selection or close when hydration resolves late", () => {
		seedActiveTab("agent");
		const version = useUiStore.getState().panelSelectionVersion;
		useUiStore.getState().setPanelTab("files");
		useUiStore.getState().closePanel();
		useUiStore.getState().hydratePanelTab("overview", version);
		expect(useUiStore.getState()).toMatchObject({ panelTab: "files", lastPanelTab: "files", panelVisible: false });
	});
});
