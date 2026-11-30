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
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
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
	it("installs only an approved community entry, disabled, without replacing an installed Plugin", async () => {
		const { invoke, dir } = setup();
		const channel = APP_PLUGINS_CHANNELS.installCommunity;
		await expect(invoke(channel, "not-in-catalog")).rejects.toThrow("Unknown community Plugin");
		expect(mocks.confirm).not.toHaveBeenCalled();
		mocks.confirm.mockResolvedValueOnce({ response: 0 }).mockResolvedValueOnce({ response: 1 });
		const id = "workbench-notes";
		expect(await invoke(channel, id)).toEqual({ plugins: [] });
		await invoke(channel, id);
		const store = new AppPluginStore(dir);
		const installed = store.get(id);
		expect(installed.enabled).toBe(false);
		store.setEnabled(id, true);
		await invoke(channel, id);
		expect(new AppPluginStore(dir).get(id)).toEqual({ ...installed, enabled: true });
		expect(mocks.confirm).toHaveBeenCalledTimes(2);
	});
	it("imports a GitHub repository only with native consent and saves it disabled", async () => {
		const { dir, invoke } = setup();
		const fetcher = vi.fn(async () => Response.json(source()));
		vi.stubGlobal("fetch", fetcher);
		const repo = "https://github.com/example/clock.git";
		mocks.confirm.mockResolvedValueOnce({ response: 0 }).mockResolvedValueOnce({ response: 1 });
		expect(await invoke(APP_PLUGINS_CHANNELS.importGitHub, repo)).toEqual({ plugins: [] });
		await invoke(APP_PLUGINS_CHANNELS.importGitHub, repo);
		expect(fetcher).toHaveBeenCalledWith(
			new URL("https://raw.githubusercontent.com/example/clock/HEAD/clock.wisa-app-plugin.json"),
			expect.objectContaining({ credentials: "omit", redirect: "manual", signal: expect.any(AbortSignal) }),
		);
		expect(mocks.confirm).toHaveBeenLastCalledWith(
			expect.anything(),
			expect.objectContaining({
				message: "appPlugins.installDisabledMessage",
				buttons: ["appPlugins.cancel", "appPlugins.installDisabled"],
			}),
		);
		const clock = new AppPluginStore(dir).get("clock");
		expect(clock.enabled).toBe(false);
		expect(mocks.protocol?.(new Request(`wisa-plugin://clock/main?revision=${clock.revision}`)).status).toBe(403);
		await expect(
			invoke(APP_PLUGINS_CHANNELS.request, "clock", clock.revision, "storage.get", { key: "a" }),
		).rejects.toThrow("permission revoked");
		mocks.confirm.mockResolvedValue({ response: 1 });
		await invoke(APP_PLUGINS_CHANNELS.enabled, "clock", true);
		expect(new AppPluginStore(dir).get("clock").enabled).toBe(true);
	});
	it("imports explicit GitHub blob and raw package links", async () => {
		const { dir, invoke } = setup();
		const fetcher = vi.fn(async () => Response.json(source()));
		vi.stubGlobal("fetch", fetcher);
		mocks.confirm.mockResolvedValue({ response: 1 });
		const raw = "https://raw.githubusercontent.com/example/clock/v1/dist/hello.wisa-app-plugin.json";
		for (const url of ["https://github.com/example/clock/blob/v1/dist/hello.wisa-app-plugin.json", raw]) {
			await invoke(APP_PLUGINS_CHANNELS.importGitHub, url);
			expect(fetcher).toHaveBeenLastCalledWith(new URL(raw), expect.anything());
		}
		expect(new AppPluginStore(dir).get("clock").enabled).toBe(false);
	});
	it("only follows one allowlisted GitHub release asset redirect", async () => {
		const { dir, invoke } = setup();
		const fetcher = vi.fn<typeof fetch>();
		vi.stubGlobal("fetch", fetcher);
		const release = "https://github.com/example/clock/releases/download/v1/clock.wisa-app-plugin.json";
		const asset =
			"https://release-assets.githubusercontent.com/github-production-release-asset-2e65be/fixture?sig=test";
		const outside = "https://outside.example/github-production-release-asset-2e65be/fixture";
		fetcher.mockResolvedValueOnce(Response.redirect(outside));
		await expect(invoke(APP_PLUGINS_CHANNELS.importGitHub, release)).rejects.toThrow("githubDownloadFailed");
		expect(fetcher).toHaveBeenCalledTimes(1);
		fetcher.mockResolvedValueOnce(Response.redirect(asset)).mockResolvedValueOnce(Response.redirect(asset));
		await expect(invoke(APP_PLUGINS_CHANNELS.importGitHub, release)).rejects.toThrow("githubDownloadFailed");
		expect(fetcher).toHaveBeenCalledTimes(3);
		expect(mocks.confirm).not.toHaveBeenCalled();
		fetcher.mockResolvedValueOnce(Response.redirect(asset)).mockResolvedValueOnce(Response.json(source()));
		mocks.confirm.mockResolvedValue({ response: 1 });
		await invoke(APP_PLUGINS_CHANNELS.importGitHub, release);
		expect(fetcher).toHaveBeenLastCalledWith(new URL(asset), expect.objectContaining({ redirect: "manual" }));
		expect(new AppPluginStore(dir).get("clock").enabled).toBe(false);
	});
	it("rejects non-GitHub and incompatible repositories or packages before showing consent", async () => {
		const { dir, invoke } = setup();
		const fetcher = vi.fn<typeof fetch>();
		vi.stubGlobal("fetch", fetcher);
		for (const url of [
			"http://github.com/example/clock.git",
			"https://github.com.outside.example/example/clock.git",
			"https://github.com@outside.example/example/clock.git",
			"https://raw.githubusercontent.com/example/clock/main/package.json",
			"https://github.com/example/clock/blob/main/clock.wisaplugin.json",
		]) {
			await expect(invoke(APP_PLUGINS_CHANNELS.importGitHub, url)).rejects.toThrow("githubInvalidUrl");
		}
		expect(fetcher).not.toHaveBeenCalled();
		const repo = "https://github.com/example/not-a-plugin.git";
		fetcher.mockResolvedValueOnce(new Response(null, { status: 404 }));
		await expect(invoke(APP_PLUGINS_CHANNELS.importGitHub, repo)).rejects.toThrow("githubNotFound");
		fetcher.mockResolvedValueOnce(Response.json({ name: "Not an app plugin", mcpServers: {} }));
		await expect(invoke(APP_PLUGINS_CHANNELS.importGitHub, repo)).rejects.toThrow("githubNotFound");
		const raw = "https://raw.githubusercontent.com/example/not-a-plugin/HEAD/invalid.wisa-app-plugin.json";
		fetcher.mockResolvedValueOnce(Response.json({ format: "wisa-app-plugin", manifest: {}, files: {} }));
		await expect(invoke(APP_PLUGINS_CHANNELS.importGitHub, raw)).rejects.toThrow("githubInvalidPackage");
		fetcher.mockResolvedValueOnce(
			Response.redirect("https://raw.githubusercontent.com/example/clock/HEAD/package.json"),
		);
		await expect(invoke(APP_PLUGINS_CHANNELS.importGitHub, raw)).rejects.toThrow("githubDownloadFailed");
		expect(fetcher).toHaveBeenCalledTimes(4);
		expect(mocks.confirm).not.toHaveBeenCalled();
		expect(new AppPluginStore(dir).snapshot().plugins).toEqual([]);
	});
	it("bounds GitHub headers, streamed bytes and time before showing consent", async () => {
		const { invoke } = setup();
		const fetcher = vi.fn<typeof fetch>();
		vi.stubGlobal("fetch", fetcher);
		const repo = "https://github.com/example/clock";
		const overLimit = APP_PLUGIN_PACKAGE_LIMIT + 1;
		fetcher.mockResolvedValueOnce(new Response("", { headers: { "content-length": String(overLimit) } }));
		await expect(invoke(APP_PLUGINS_CHANNELS.importGitHub, repo)).rejects.toThrow("githubDownloadFailed");
		fetcher.mockResolvedValueOnce(new Response(new Uint8Array(overLimit)));
		await expect(invoke(APP_PLUGINS_CHANNELS.importGitHub, repo)).rejects.toThrow("githubDownloadFailed");
		const deadline = new AbortController();
		const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(deadline.signal);
		fetcher.mockImplementationOnce(async (_url, options) => {
			const signal = options?.signal;
			const response = new Response(
				new ReadableStream({
					start: controller =>
						signal?.addEventListener("abort", () => controller.error(signal.reason), { once: true }),
				}),
			);
			deadline.abort();
			return response;
		});
		await expect(invoke(APP_PLUGINS_CHANNELS.importGitHub, repo)).rejects.toThrow("githubDownloadFailed");
		expect(timeout).toHaveBeenCalledExactlyOnceWith(15_000);
		expect(mocks.confirm).not.toHaveBeenCalled();
	});
	it("checks the sender before fetching and again before confirming or saving a GitHub package", async () => {
		const { dir, invoke, event } = setup();
		const frame = event.sender.mainFrame;
		const fetcher = vi.fn<typeof fetch>();
		vi.stubGlobal("fetch", fetcher);
		const repo = "https://github.com/example/clock";
		Object.assign(frame, { url: "https://outside.example" });
		await expect(invoke(APP_PLUGINS_CHANNELS.importGitHub, repo)).rejects.toThrow("Untrusted");
		expect(fetcher).not.toHaveBeenCalled();
		Object.assign(frame, { url: rendererUrl });
		fetcher.mockImplementationOnce(async () => {
			Object.assign(frame, { url: "https://outside.example" });
			return Response.json(source());
		});
		await expect(invoke(APP_PLUGINS_CHANNELS.importGitHub, repo)).rejects.toThrow("Untrusted");
		expect(mocks.confirm).not.toHaveBeenCalled();
		Object.assign(frame, { url: rendererUrl });
		fetcher.mockResolvedValueOnce(Response.json(source()));
		mocks.confirm.mockImplementationOnce(async () => {
			Object.assign(frame, { url: "https://outside.example" });
			return { response: 1 };
		});
		await expect(invoke(APP_PLUGINS_CHANNELS.importGitHub, repo)).rejects.toThrow("Untrusted");
		expect(new AppPluginStore(dir).snapshot().plugins).toEqual([]);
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
