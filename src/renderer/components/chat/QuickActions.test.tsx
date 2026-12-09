import { parseHTML } from "linkedom";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider, translate } from "../../lib/i18n";
import type { ComposerStore } from "../../stores/composer";
import { useMessagesStore } from "../../stores/messages";
import { type SessionStore, useSessionStore } from "../../stores/session";
import { SessionRuntimeProvider, sessionRuntimeStore } from "../../stores/session-runtime-context";
import { createTabRuntime } from "../../stores/tab-runtime";
import { useTabsStore } from "../../stores/tabs";
import { activeWorkspacePage, useUiStore } from "../../stores/ui";
import { useWorkspaceMode } from "../../stores/workspace-mode";
import { ModesPanel } from "../panels/ModesPanel";
import { ChatStream } from "./ChatStream";
import { WelcomeScenes } from "./WelcomeScenes";

const {
	document,
	window,
	Event,
	CustomEvent,
	HTMLElement,
	Element: DomElement,
	Node,
} = parseHTML("<html><body></body></html>");
Object.assign(globalThis, {
	document,
	window,
	Event,
	CustomEvent,
	HTMLElement,
	Element: DomElement,
	Node,
	IS_REACT_ACT_ENVIRONMENT: true,
	requestAnimationFrame: (callback: () => void) => setTimeout(callback, 0),
	cancelAnimationFrame: (handle: ReturnType<typeof setTimeout>) => clearTimeout(handle),
});
Object.defineProperty(window, "getComputedStyle", { value: () => ({ overflow: "auto", overflowY: "auto" }) });
let root: Root | undefined;
let container: HTMLElement | undefined;
const bridge = window as unknown as { omp: unknown };
const defaultOmp = { sidecar: { defaultWorkspace: async () => "/work" }, events: { onBatch: () => () => {} } };
bridge.omp = defaultOmp;

afterEach(async () => {
	if (root) await act(async () => root?.unmount());
	root = undefined;
	container?.remove();
	bridge.omp = defaultOmp;
	useMessagesStore.getState().reset();
	useSessionStore.getState().reset();
	useTabsStore.getState().reset();
	useUiStore.setState({
		modesOpen: false,
		modesTab: "goal",
		workspacePage: null,
		panelVisible: false,
		panelTab: "overview",
		welcome: { enabled: true, copies: {} },
	});
	useWorkspaceMode.setState({ defaultWorkspace: null });
	vi.restoreAllMocks();
	vi.useRealTimers();
});
async function mount(element: React.ReactNode) {
	container = document.createElement("div");
	document.body.appendChild(container);
	root = createRoot(container as unknown as Element);
	await act(async () => {
		root?.render(<I18nProvider>{element}</I18nProvider>);
	});
}

const LANES = [
	{ lane: "code", cwd: "/project", kind: "agent", titleKey: "chat.empty.title", subtitleKey: "chat.empty.subtitle" },
	{
		lane: "chat",
		cwd: "/project",
		kind: "chat",
		titleKey: "chat.empty.title.chat",
		subtitleKey: "chat.empty.subtitle.chat",
	},
	{
		lane: "work",
		cwd: "/work",
		kind: "agent",
		titleKey: "chat.empty.title",
		subtitleKey: "chat.empty.subtitle",
	},
] as const;

describe("empty conversation canvas", () => {
	it.each(LANES)(
		"shows the unified agent welcome and picker, while Chat stays tool-free ($lane)",
		async ({ lane, cwd, kind, titleKey, subtitleKey }) => {
			useWorkspaceMode.setState({ defaultWorkspace: "/work" });
			const runtime = createTabRuntime(`empty-${lane}`);
			useTabsStore.setState({
				tabs: [{ id: runtime.tabId, cwd, status: "ready", kind, unreadDone: false }],
				activeTabId: runtime.tabId,
			});
			sessionRuntimeStore<SessionStore>(runtime.tabId, "session")?.setState({
				status: "ready",
				cwd,
				sessionId: `empty-${lane}`,
			});
			await mount(
				<SessionRuntimeProvider runtime={runtime}>
					<ChatStream />
				</SessionRuntimeProvider>,
			);
			const canvas = container?.querySelector(".omp-transcript-scroll .omp-empty-canvas");
			expect(canvas).not.toBeNull();
			if (kind === "chat") expect(canvas?.querySelector("img")?.getAttribute("src")).toBeTruthy();
			else expect(canvas?.querySelector(".omp-welcome-wordmark")?.textContent).toBe("WISA");
			expect(canvas?.querySelector("h1")?.textContent).toBe(translate(titleKey));
			expect(canvas?.querySelector("p")?.textContent).toBe(translate(subtitleKey));
			expect(canvas?.querySelectorAll("textarea, .omp-card, .omp-starter-card, .omp-starter-grid")).toHaveLength(0);
			const picker = canvas?.querySelector("[data-start-workspace-picker]");
			if (kind === "chat") expect(picker).toBeNull();
			else {
				expect(picker?.getAttribute("aria-label")).toBe(translate("titlebar.openProject"));
				expect(picker?.textContent).toBe(lane === "work" ? translate("workspacePicker.noProject") : "project");
			}
			expect(container?.querySelectorAll('[role="dialog"]')).toHaveLength(0);
		},
	);
});

describe("start workspace picker", () => {
	it.each<{ name: string; input: Partial<ComposerStore>; keep: boolean }>([
		{ name: "unused conversation", input: {}, keep: false },
		{ name: "text draft", input: { draft: "Still editing" }, keep: true },
		{ name: "attached file", input: { files: [{ name: "notes.md", mention: "@notes.md" }] }, keep: true },
		{
			name: "attached image",
			input: {
				images: [{ content: { type: "image", mimeType: "image/png", data: "AA==" }, preview: "blob:image" }],
			},
			keep: true,
		},
	])("switches projects without losing an origin with $name", async ({ name, input, keep }) => {
		const original = `origin-${name}`;
		const next = `project-${name}`;
		bridge.omp = {
			...defaultOmp,
			events: { ...defaultOmp.events, onSessionsChanged: () => () => {} },
			sessions: { list: async () => [] },
			system: { showOpenDialog: async () => ["/project"] },
			tabs: {
				spawn: async ({ cwd, defaultWorkspace }: { cwd?: string; defaultWorkspace?: boolean }) => ({
					tabId: next,
					cwd: defaultWorkspace ? "/work" : cwd,
				}),
				setActive: async () => true,
				setView: async () => true,
				close: async () => true,
			},
		};
		useWorkspaceMode.setState({ defaultWorkspace: "/work" });
		const runtime = createTabRuntime(original);
		useTabsStore.setState({
			tabs: [{ id: original, cwd: "/work", status: "ready", kind: "agent", unreadDone: false }],
			activeTabId: original,
		});
		sessionRuntimeStore<SessionStore>(original, "session")?.setState({
			status: "ready",
			cwd: "/work",
			sessionId: original,
		});
		sessionRuntimeStore<ComposerStore>(original, "composer")?.setState(input);
		await mount(
			<SessionRuntimeProvider runtime={runtime}>
				<ChatStream />
			</SessionRuntimeProvider>,
		);
		await act(async () => container?.querySelector<HTMLButtonElement>("[data-start-workspace-picker]")?.click());
		const dialog = document.querySelector('[role="dialog"]');
		const add = [...(dialog?.querySelectorAll<HTMLButtonElement>("button") ?? [])].find(
			button => button.textContent === translate("workspaces.add"),
		);
		expect(add).toBeDefined();
		await act(async () => add?.click());
		const state = useTabsStore.getState();
		expect(state.activeTabId).toBe(next);
		expect(state.tabs.map(tab => tab.cwd)).toEqual(keep ? ["/work", "/project"] : ["/project"]);
		if (keep) expect(sessionRuntimeStore<ComposerStore>(original, "composer")?.getState()).toMatchObject(input);
	});
});

describe("welcome preferences", () => {
	it("holds the same configured greeting as time passes", async () => {
		vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
		useUiStore.setState({
			welcome: {
				enabled: true,
				copies: {
					"code.constellation": { title: "Custom greeting", subtitle: "" },
					"code.blueprint": { title: "Second scene" },
				},
			},
		});
		await mount(<WelcomeScenes mode="agent" />);
		await act(async () => vi.advanceTimersByTime(30_000));
		expect(container?.querySelector("h1")?.textContent).toBe("Custom greeting");
		expect(container?.querySelector("p")).toBeNull();
	});

	it("hides personalized welcome without hiding the agent workspace chooser", async () => {
		useWorkspaceMode.setState({ defaultWorkspace: "/work" });
		const runtime = createTabRuntime("hidden-welcome");
		useTabsStore.setState({
			tabs: [{ id: runtime.tabId, cwd: "/work", status: "ready", kind: "agent", unreadDone: false }],
			activeTabId: runtime.tabId,
		});
		sessionRuntimeStore<SessionStore>(runtime.tabId, "session")?.setState({
			status: "ready",
			cwd: "/work",
			sessionId: runtime.tabId,
		});
		await mount(
			<SessionRuntimeProvider runtime={runtime}>
				<ChatStream />
			</SessionRuntimeProvider>,
		);
		await act(async () => useUiStore.setState({ welcome: { enabled: false, copies: {} } }));
		expect(container?.querySelector(".omp-empty-canvas")).toBeNull();
		expect(container?.querySelector("[data-start-workspace-picker]")?.textContent).toBe(
			translate("workspacePicker.noProject"),
		);
	});
});

describe("compact quick setup surfaces", () => {
	it.each(["vibe", "goal", "loop"] as const)(
		"opens %s in a non-modal session sidebar without replacing the inspector",
		async tab => {
			useUiStore.setState({ panelVisible: true, panelTab: "terminal" });
			useUiStore.getState().openModes(tab);
			expect(activeWorkspacePage(useUiStore.getState())).toBeNull();
			await mount(<ModesPanel open onClose={() => {}} initialTab={tab} />);
			expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(0);
			expect(document.querySelector("aside")?.getAttribute("aria-label")).toBe(translate("modesPanel.title"));
			expect(document.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toBe(
				translate(`modesPanel.tabs.${tab}`),
			);
			expect(useUiStore.getState()).toMatchObject({ panelVisible: true, panelTab: "terminal" });
		},
	);
});
