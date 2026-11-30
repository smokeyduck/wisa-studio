import { parseHTML } from "linkedom";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
	AppPluginAuthoringResult,
	AppPluginDraft,
	AppPluginDraftSnapshot,
} from "../../../shared/app-plugin-authoring";
import type { AppPluginsApi, AppPluginsSnapshot, InstalledAppPlugin } from "../../../shared/app-plugins";
import { I18nProvider, translate } from "../../lib/i18n";
import { subscribeAppPlugins, useAppPluginsStore } from "../../stores/app-plugins";
import { AppPluginSlot, AppPluginWorkspace } from "./AppPluginHost";

const { document, window, Event, HTMLElement, Element, Node } = parseHTML("<html><body></body></html>");
Object.assign(globalThis, {
	document,
	window,
	Event,
	HTMLElement,
	Element,
	Node,
	MutationObserver: window.MutationObserver,
	IS_REACT_ACT_ENVIRONMENT: true,
});
const plugin: InstalledAppPlugin = {
	enabled: false,
	revision: "abc",
	manifest: {
		apiVersion: 1,
		id: "demo",
		name: "Demo Plugin",
		version: "1.2.3",
		author: "Author",
		description: "Demo description",
		permissions: { network: ["https://example.com"] },
		contributes: [
			{ id: "main", title: "Main view", kind: "view", entry: "index.html" },
			{ id: "panel", title: "Right panel", kind: "panel", entry: "panel.html" },
			{ id: "side", title: "Sidebar view", kind: "sidebar", entry: "side.html" },
			{
				id: "header",
				title: "Header",
				kind: "component",
				entry: "header.html",
				slot: "workspace.header",
				height: 80,
			},
		],
	},
};
let root: Root | undefined;
let container: HTMLElement | undefined;

async function click(text: string) {
	const button = Array.from(document.querySelectorAll("button")).find(
		button => (button.getAttribute("aria-label") ?? button.textContent) === text,
	);
	if (!button) throw new Error(`Missing button: ${text}`);
	await act(async () => {
		button.dispatchEvent(new Event("click", { bubbles: true }));
	});
}

function setupApi() {
	const api = {
		customize: vi.fn(async (_tabId: string, enabled: boolean) => ({ enabled })),
		drafts: vi.fn(
			async (_tabId: string, _args: Record<string, unknown>): Promise<AppPluginAuthoringResult> => ({
				snapshot: { drafts: [] },
			}),
		),
		onDraftsChanged: vi.fn((_callback: (snapshot: AppPluginDraftSnapshot) => void) => () => {}),
		list: vi.fn(async (): Promise<AppPluginsSnapshot> => ({ plugins: [plugin] })),
		importPlugin: vi.fn(async (): Promise<AppPluginsSnapshot> => ({ plugins: [plugin] })),
		importGitHub: vi.fn(async (_url: string): Promise<AppPluginsSnapshot> => ({ plugins: [plugin] })),
		listCommunity: vi.fn(async () => []),
		installCommunity: vi.fn(async (_id: string): Promise<AppPluginsSnapshot> => ({ plugins: [plugin] })),
		setEnabled: vi.fn(
			async (_id: string, enabled: boolean): Promise<AppPluginsSnapshot> => ({ plugins: [{ ...plugin, enabled }] }),
		),
		remove: vi.fn(async (_id: string): Promise<AppPluginsSnapshot> => ({ plugins: [] })),
		request: vi.fn(async () => undefined),
		onChanged: vi.fn((_callback: (snapshot: AppPluginsSnapshot) => void) => () => {}),
	};
	// linkedom's Window type does not include the application preload.
	const ompWindow = window as unknown as { omp: { appPlugins: AppPluginsApi } };
	ompWindow.omp = { appPlugins: api };
	return api;
}

async function mount() {
	container = document.createElement("div");
	document.body.appendChild(container);
	root = createRoot(container as unknown as globalThis.Element);
	await act(async () => {
		root?.render(
			<I18nProvider>
				<AppPluginWorkspace>
					<div data-session="preserved">Session</div>
					<AppPluginSlot slot="workspace.header" />
				</AppPluginWorkspace>
			</I18nProvider>,
		);
	});
}

afterEach(async () => {
	await act(async () => {
		root?.unmount();
	});
	container?.remove();
	root = undefined;
	useAppPluginsStore.setState({ plugins: [], manager: false, selection: null, loading: false, error: null });
});

describe("Plugin manager and surfaces", () => {
	it("reviews inert manifest/HTML source before installing or exporting the reviewed revision for the originating tab", async () => {
		const api = setupApi();
		const draft: AppPluginDraft = {
			source: {
				format: "wisa-app-plugin",
				manifest: plugin.manifest,
				files: { "index.html": "<h1>Review source</h1><script>window.wisa.context.get()</script>" },
			},
			revision: "draft-1",
			createdAt: "2026-11-30",
		};
		const snapshot = {
			drafts: [{ manifest: draft.source.manifest, revision: draft.revision, createdAt: draft.createdAt }],
		};
		api.drafts.mockImplementation(async (_tabId, args) => ({
			snapshot,
			...(args.action === "read" ? { draft } : {}),
		}));
		useAppPluginsStore.getState().showManager("draft-origin");
		await mount();
		expect(document.querySelector("pre")).toBeNull();
		await click(translate("appPlugins.review"));
		expect(container?.textContent).toContain('"apiVersion": 1');
		expect(container?.textContent).toContain("<h1>Review source</h1>");
		expect(document.querySelector("iframe")).toBeNull();
		await click(translate("appPlugins.installDraft"));
		expect(api.drafts).toHaveBeenLastCalledWith("draft-origin", {
			action: "install",
			id: "demo",
			expectedRevision: "draft-1",
		});
		await click(translate("appPlugins.exportDraft"));
		expect(api.drafts).toHaveBeenLastCalledWith("draft-origin", {
			action: "export",
			id: "demo",
			expectedRevision: "draft-1",
		});
		await act(async () => {
			api.onDraftsChanged.mock.calls[0][0]({ drafts: [{ ...snapshot.drafts[0], revision: "draft-2" }] });
		});
		expect(document.querySelector("pre")).toBeNull();
	});

	it("keeps a newer draft event over the pending initial list and unsubscribes on close", async () => {
		const api = setupApi();
		const initial = Promise.withResolvers<AppPluginAuthoringResult>();
		const unsubscribe = vi.fn();
		api.drafts.mockImplementation(() => initial.promise);
		api.onDraftsChanged.mockReturnValue(unsubscribe);
		useAppPluginsStore.getState().showManager("draft-origin");
		await mount();
		await act(async () => {
			api.onDraftsChanged.mock.calls[0][0]({
				drafts: [{ manifest: plugin.manifest, revision: "new", createdAt: "today" }],
			});
			initial.resolve({ snapshot: { drafts: [] } });
		});
		expect(container?.textContent).toContain("Demo Plugin");
		await click(translate("appPlugins.close"));
		expect(unsubscribe).toHaveBeenCalledOnce();
	});
	it("imports, enables, lists permissions/contributions, removes through the real API", async () => {
		const api = setupApi();
		useAppPluginsStore.getState().showManager();
		await mount();
		await click(translate("appPlugins.import"));
		expect(api.importPlugin).toHaveBeenCalledOnce();
		await click(translate("appPlugins.openDetails", { name: plugin.manifest.name }));
		expect(container?.textContent).toContain("https://example.com");
		expect(container?.textContent).toContain("workspace.header");
		expect(container?.textContent).toContain("1.2.3");
		await click("Enable");
		expect(api.setEnabled).toHaveBeenCalledExactlyOnceWith("demo", true);
		expect(document.querySelector("iframe")?.getAttribute("sandbox")).toBe("allow-scripts");
		expect(document.querySelector("iframe")?.getAttribute("src")).toBe("wisa-plugin://demo/header?revision=abc");
		await click("Remove");
		expect(api.remove).toHaveBeenCalledExactlyOnceWith("demo");
		expect(document.querySelector("iframe")).toBeNull();
	});
	it("submits a GitHub package separately from JSON and keeps imported surfaces inactive", async () => {
		const api = setupApi();
		useAppPluginsStore.getState().showManager();
		await mount();
		await click(translate("appPlugins.importGitHub"));
		const form = document.querySelector("#app-plugin-github-import");
		const input = document.querySelector<HTMLInputElement>("#app-plugin-github-url");
		if (!form || !input) throw new Error("GitHub import form missing");
		const url = "https://github.com/example/demo.git";
		input.value = url;
		await act(async () => {
			form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
		});
		expect(api.importGitHub).toHaveBeenCalledExactlyOnceWith(url);
		expect(api.importPlugin).not.toHaveBeenCalled();
		expect(api.setEnabled).not.toHaveBeenCalled();
		expect(useAppPluginsStore.getState().plugins[0]?.enabled).toBe(false);
		expect(document.querySelector("iframe")).toBeNull();
	});

	it("keeps the session DOM mounted while views replace it, closes on disable, and shows operation errors", async () => {
		setupApi();
		useAppPluginsStore.getState().apply({ plugins: [{ ...plugin, enabled: true }] });
		await mount();
		const session = document.querySelector("[data-session]");
		await act(async () => useAppPluginsStore.getState().open("demo", "side"));
		expect(document.querySelector("[data-session]")).toBe(session);
		expect(session?.parentElement?.style.display).toBe("none");
		expect(document.querySelector('iframe[title="Demo Plugin: Sidebar view"]')).not.toBeNull();
		await act(async () => {
			useAppPluginsStore.getState().apply({ plugins: [plugin] });
		});
		expect(useAppPluginsStore.getState().selection).toBeNull();
		expect(session?.parentElement?.style.display).toBe("flex");
		await act(async () => useAppPluginsStore.getState().showManager());
		await act(async () => {
			await useAppPluginsStore.getState().run(async () => {
				throw new Error("Disk denied");
			});
		});
		expect(document.querySelector('[role="alert"]')?.textContent).toContain("Disk denied");
	});

	it("rejects undeclared surfaces and disabled plugins", () => {
		useAppPluginsStore.getState().apply({ plugins: [plugin] });
		expect(() => useAppPluginsStore.getState().open("demo", "main")).toThrow("unavailable");
		useAppPluginsStore.getState().apply({ plugins: [{ ...plugin, enabled: true }] });
		expect(() => useAppPluginsStore.getState().open("demo", "missing")).toThrow("unavailable");
	});

	it("does not overwrite a change notification with an older initial snapshot", async () => {
		const api = setupApi();
		const initial = Promise.withResolvers<AppPluginsSnapshot>();
		api.list.mockImplementation(() => initial.promise);
		const unsubscribe = subscribeAppPlugins();
		api.onChanged.mock.calls[0][0]({ plugins: [{ ...plugin, enabled: true }] });
		initial.resolve({ plugins: [] });
		await Promise.resolve();
		expect(useAppPluginsStore.getState().plugins).toHaveLength(1);
		unsubscribe();
	});
});
