import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { BrowserWindow, IpcMainInvokeEvent } from "electron";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AppPluginAuthoringResult } from "../shared/app-plugin-authoring";
import { APP_PLUGIN_CSP } from "../shared/app-plugin-sdk";
import { APP_PLUGINS_CHANNELS, type AppPluginPackage } from "../shared/app-plugins";
import { AppPluginAuthoring } from "./app-plugin-authoring";
import {
	appPluginProtocolSource,
	isAppPluginSender,
	readAppPluginPackage,
	registerAppPluginHost,
} from "./app-plugin-host";
import { APP_PLUGIN_PACKAGE_LIMIT, AppPluginStore } from "./app-plugin-store";

const mocks = vi.hoisted(() => ({
	handlers: new Map<string, (event: IpcMainInvokeEvent, ...args: unknown[]) => unknown>(),
	protocol: undefined as ((request: Request) => Response) | undefined,
	open: vi.fn(),
	confirm: vi.fn(),
	save: vi.fn(),
}));
vi.mock("electron", () => ({
	ipcMain: {
		handle: (channel: string, handler: (event: IpcMainInvokeEvent, ...args: unknown[]) => unknown) =>
			mocks.handlers.set(channel, handler),
	},
	dialog: { showOpenDialog: mocks.open, showMessageBox: mocks.confirm, showSaveDialog: mocks.save },
	protocol: {
		handle: (_scheme: string, handler: (request: Request) => Response) => {
			mocks.protocol = handler;
		},
	},
}));
vi.mock("./i18n", () => ({ mainT: (key: string) => key }));
const directories: string[] = [];
const rendererUrl = "https://studio.example/index.html";
function directory(): string {
	const dir = mkdtempSync(join(tmpdir(), "wisa-app-host-"));
	directories.push(dir);
	return dir;
}
function source(): AppPluginPackage {
	return {
		format: "wisa-app-plugin",
		manifest: {
			apiVersion: 1,
			id: "clock",
			name: "Clock",
			version: "1",
			description: "Clock",
			contributes: [{ id: "main", title: "Clock", kind: "panel", entry: "index.html" }],
		},
		files: { "index.html": "<script>window.userSourceExecuted = true</script>" },
	};
}
function setup() {
	const dir = directory();
	const frame = { url: rendererUrl };
	const sender = { mainFrame: frame, send: vi.fn() };
	// Minimal native stand-ins: tests never instantiate Electron windows.
	const event = { sender, senderFrame: frame } as unknown as IpcMainInvokeEvent;
	const window = { isDestroyed: () => false, webContents: sender } as unknown as BrowserWindow;
	process.env.ELECTRON_RENDERER_URL = rendererUrl;
	const drafts = new AppPluginAuthoring(join(dir, "drafts"));
	const state = { current: true, interactive: true };
	const customize = vi.fn(async (_tabId: string, enabled: boolean) => ({ enabled }));
	registerAppPluginHost({
		directory: dir,
		windows: () => [window],
		authoring: {
			drafts,
			customize,
			authorize: (_owner, tabId) => {
				if (tabId !== "owned" || !state.interactive) throw new Error("Tab is not owned or interactive");
				return () => state.current && state.interactive;
			},
		},
	});
	const invoke = async (channel: string, ...args: unknown[]) => mocks.handlers.get(channel)?.(event, ...args);
	return { dir, event, window, invoke, drafts, state, customize };
}
beforeEach(() => {
	mocks.handlers.clear();
	mocks.open.mockReset();
	mocks.confirm.mockReset();
	mocks.save.mockReset();
});
afterEach(() => {
	delete process.env.ELECTRON_RENDERER_URL;
	for (const dir of directories.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("trusted application Plugin host", () => {
	it("accepts only owned top-level exact Studio documents (not auxiliary windows, frames or same-origin paths)", () => {
		const { event, window } = setup();
		expect(isAppPluginSender(event, [window], rendererUrl)).toBe(true);
		expect(isAppPluginSender(event, [], rendererUrl)).toBe(false);
		expect(
			isAppPluginSender(
				{ ...event, senderFrame: { url: rendererUrl } as IpcMainInvokeEvent["senderFrame"] },
				[window],
				rendererUrl,
			),
		).toBe(false);
		expect(isAppPluginSender(event, [window], "https://studio.example/evil.html")).toBe(false);
		expect(isAppPluginSender(event, [window], "wisa-plugin://clock/main")).toBe(false);
	});
	it("never installs imported source without native consent; enabling/removal separately require consent", async () => {
		const { dir, invoke } = setup();
		const path = join(dir, "package.json");
		writeFileSync(path, JSON.stringify(source()));
		mocks.open.mockResolvedValue({ canceled: false, filePaths: [path] });
		mocks.confirm.mockResolvedValue({ response: 0 });
		expect(await invoke(APP_PLUGINS_CHANNELS.import)).toEqual({ plugins: [] });
		mocks.confirm.mockResolvedValue({ response: 1 });
		await invoke(APP_PLUGINS_CHANNELS.import);
		const store = new AppPluginStore(dir);
		expect(store.get("clock").enabled).toBe(true);
		await invoke(APP_PLUGINS_CHANNELS.enabled, "clock", false);
		mocks.confirm.mockResolvedValue({ response: 0 });
		await invoke(APP_PLUGINS_CHANNELS.enabled, "clock", true);
		expect(new AppPluginStore(dir).get("clock").enabled).toBe(false);
		await invoke(APP_PLUGINS_CHANNELS.remove, "clock");
		expect(new AppPluginStore(dir).snapshot().plugins).toHaveLength(1);
		mocks.confirm.mockResolvedValue({ response: 1 });
		await invoke(APP_PLUGINS_CHANNELS.remove, "clock");
		expect(new AppPluginStore(dir).snapshot().plugins).toHaveLength(0);
	});
	it("rechecks trust after asynchronous dialogs, and rejects malformed channels before consent", async () => {
		const { dir, invoke, event } = setup();
		const path = join(dir, "package.json");
		writeFileSync(path, JSON.stringify(source()));
		await expect(invoke(APP_PLUGINS_CHANNELS.enabled, "clock", "true")).rejects.toThrow();
		expect(mocks.confirm).not.toHaveBeenCalled();
		mocks.open.mockImplementation(async () => {
			Object.assign(event.sender.mainFrame, { url: "https://evil.example" });
			return { canceled: false, filePaths: [path] };
		});
		await expect(invoke(APP_PLUGINS_CHANNELS.import)).rejects.toThrow("Untrusted");
		expect(mocks.confirm).not.toHaveBeenCalled();
		expect(new AppPluginStore(dir).snapshot().plugins).toHaveLength(0);
	});
	it("routes only current enabled exact source URLs and sends SDK first plus enforced server CSP", async () => {
		const { dir, invoke } = setup();
		const store = new AppPluginStore(dir);
		store.install(source());
		const revision = store.get("clock").revision;
		const url = `wisa-plugin://clock/main?revision=${revision}`;
		// Host store is lazy; initialize it only after this fixture has been persisted.
		const response = mocks.protocol?.(new Request(url));
		expect(response?.status).toBe(200);
		expect(response?.headers.get("Content-Security-Policy")).toBe(APP_PLUGIN_CSP);
		const html = await response?.text();
		expect(html?.indexOf("wisa-plugin:connect")).toBeLessThan(html?.indexOf("window.userSourceExecuted") ?? 0);
		for (const bad of [
			`${url}&extra=x`,
			url.replace("/main", "/unknown"),
			url.replace(revision, "0".repeat(64)),
			url.replace("clock", "other"),
			`${url}#fragment`,
			url.replace("/main", "/%6dain"),
		])
			expect(() => appPluginProtocolSource(store, bad, "GET")).toThrow();
		expect(() => appPluginProtocolSource(store, url, "POST")).toThrow();
		await invoke(APP_PLUGINS_CHANNELS.enabled, "clock", false);
		expect(mocks.protocol?.(new Request(url)).status).toBe(403);
	});
	it("bounds disk import before parsing and refuses directories", async () => {
		const dir = directory();
		const path = join(dir, "package.json");
		writeFileSync(path, "x".repeat(APP_PLUGIN_PACKAGE_LIMIT + 1));
		await expect(readAppPluginPackage(path)).rejects.toThrow("8 MiB");
		await expect(readAppPluginPackage(dir)).rejects.toThrow();
	});
	it("authoring validates owned tabs and separates source review, native consent, export and storage-preserving install", async () => {
		const { dir, invoke, drafts, state, customize } = setup();
		await expect(invoke(APP_PLUGINS_CHANNELS.drafts, "other", { action: "list" })).rejects.toThrow("not owned");
		await invoke(APP_PLUGINS_CHANNELS.customize, "owned", true);
		expect(customize).toHaveBeenCalledWith("owned", true);
		state.interactive = false;
		await expect(invoke(APP_PLUGINS_CHANNELS.drafts, "owned", { action: "list" })).rejects.toThrow("interactive");
		state.interactive = true;
		const example = (await invoke(APP_PLUGINS_CHANNELS.drafts, "owned", {
			action: "example",
		})) as AppPluginAuthoringResult;
		const first = example.draft!;
		expect(new AppPluginStore(dir).snapshot().plugins).toEqual([]);
		const install = { action: "install", id: first.source.manifest.id, expectedRevision: first.revision };
		mocks.confirm.mockResolvedValue({ response: 0 });
		expect(await invoke(APP_PLUGINS_CHANNELS.drafts, "owned", install)).toMatchObject({ cancelled: true });
		expect(new AppPluginStore(dir).snapshot().plugins).toEqual([]);
		mocks.confirm.mockResolvedValue({ response: 1 });
		await invoke(APP_PLUGINS_CHANNELS.drafts, "owned", install);
		await invoke(APP_PLUGINS_CHANNELS.request, first.source.manifest.id, first.revision, "storage.set", {
			key: "note",
			value: "keep me",
		});
		const source = structuredClone(first.source);
		source.manifest.version = "2";
		const updated = drafts.execute({ action: "save", package: source, expectedRevision: first.revision }).draft!;
		await expect(invoke(APP_PLUGINS_CHANNELS.drafts, "owned", install)).rejects.toThrow("revision changed");
		mocks.save.mockResolvedValue({ canceled: true });
		expect(
			await invoke(APP_PLUGINS_CHANNELS.drafts, "owned", {
				...install,
				action: "export",
				expectedRevision: updated.revision,
			}),
		).toMatchObject({ cancelled: true });
		const path = join(dir, "export.json");
		mocks.save.mockResolvedValue({ canceled: false, filePath: path });
		await invoke(APP_PLUGINS_CHANNELS.drafts, "owned", {
			...install,
			action: "export",
			expectedRevision: updated.revision,
		});
		expect(await readAppPluginPackage(path)).toEqual(source);
		await invoke(APP_PLUGINS_CHANNELS.drafts, "owned", { ...install, expectedRevision: updated.revision });
		expect(new AppPluginStore(dir).storageGet(first.source.manifest.id, updated.revision, "note")).toBe("keep me");
		mocks.confirm.mockImplementation(async () => {
			state.current = false;
			return { response: 1 };
		});
		await expect(
			invoke(APP_PLUGINS_CHANNELS.drafts, "owned", { ...install, expectedRevision: updated.revision }),
		).rejects.toThrow("revoked");
		expect(new AppPluginStore(dir).get(first.source.manifest.id).revision).toBe(updated.revision);
	});
	it("rejects source changes made while the native install confirmation is pending", async () => {
		const { invoke, drafts, dir } = setup();
		const first = drafts.execute({ action: "example" }).draft!;
		mocks.confirm.mockImplementation(async () => {
			const source = structuredClone(first.source);
			source.manifest.version = "2";
			drafts.execute({ action: "save", package: source, expectedRevision: first.revision });
			return { response: 1 };
		});
		await expect(
			invoke(APP_PLUGINS_CHANNELS.drafts, "owned", {
				action: "install",
				id: first.source.manifest.id,
				expectedRevision: first.revision,
			}),
		).rejects.toThrow("revision changed");
		expect(new AppPluginStore(dir).snapshot().plugins).toEqual([]);
	});
});
