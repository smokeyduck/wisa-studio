import { open, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { type BrowserWindow, dialog, type IpcMainInvokeEvent, ipcMain, protocol } from "electron";
import type { AppPluginAuthoringResult } from "../shared/app-plugin-authoring";
import { APP_PLUGIN_CSP, appPluginDocument } from "../shared/app-plugin-sdk";
import {
	APP_PLUGIN_PACKAGE_SUFFIX,
	APP_PLUGINS_CHANNELS,
	type AppPluginManifest,
	type AppPluginPackage,
	type AppPluginsSnapshot,
} from "../shared/app-plugins";
import type { AppPluginAuthoring } from "./app-plugin-authoring";
import { AppPluginBridge } from "./app-plugin-bridge";
import { communityAppPlugin, listCommunityAppPlugins } from "./app-plugin-community";
import { readGitHubAppPluginPackage } from "./app-plugin-github";
import { APP_PLUGIN_PACKAGE_LIMIT, AppPluginStore, exact, parseAppPlugin, pluginId, record } from "./app-plugin-store";
import { mainT } from "./i18n";

export function isAppPluginSender(
	event: Pick<IpcMainInvokeEvent, "sender" | "senderFrame">,
	windows: BrowserWindow[],
	rendererUrl: string,
): boolean {
	if (!event.senderFrame || event.senderFrame !== event.sender.mainFrame) return false;
	const actual = new URL(event.senderFrame.url);
	const expected = new URL(rendererUrl);
	// Query/hash carry Studio navigation state, never change the trusted document.
	actual.search = "";
	actual.hash = "";
	expected.search = "";
	expected.hash = "";
	return (
		actual.href === expected.href &&
		windows.some(window => !window.isDestroyed() && window.webContents === event.sender)
	);
}

export async function readAppPluginPackage(path: string): Promise<unknown> {
	const file = await open(path, "r");
	try {
		const stat = await file.stat();
		if (!stat.isFile() || stat.size > APP_PLUGIN_PACKAGE_LIMIT) throw new Error("Plugin package exceeds 8 MiB");
		const bytes = Buffer.alloc(stat.size + 1);
		let total = 0;
		while (total < bytes.length) {
			const read = await file.read(bytes, total, bytes.length - total, total);
			if (!read.bytesRead) break;
			total += read.bytesRead;
		}
		if (total !== stat.size) throw new Error("Plugin package changed during import");
		return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, total)));
	} finally {
		await file.close();
	}
}

export function appPluginProtocolSource(store: AppPluginStore, rawUrl: string, method: string): string {
	const url = new URL(rawUrl);
	if (
		method !== "GET" ||
		url.protocol !== "wisa-plugin:" ||
		url.username ||
		url.password ||
		url.port ||
		url.hash ||
		!/^\/[a-z][a-z0-9-]{0,63}$/.test(url.pathname) ||
		[...url.searchParams.keys()].length !== 1 ||
		!url.searchParams.has("revision")
	)
		throw new Error("Invalid Plugin source URL");
	const revision = url.searchParams.get("revision");
	if (!revision || !/^[a-f0-9]{64}$/.test(revision)) throw new Error("Invalid Plugin source revision");
	return store.html(pluginId(url.hostname), revision, url.pathname.slice(1));
}

/** Register after app readiness and before loading Studio windows. Never evaluates imported code. */
export function registerAppPluginHost({
	directory,
	windows,
	authoring,
}: {
	directory: string;
	windows: () => BrowserWindow[];
	authoring?: {
		drafts: AppPluginAuthoring;
		/** Must validate this window's owned agent tab and return a session-bound recheck. */
		authorize(owner: BrowserWindow, tabId: string): () => boolean;
		customize(tabId: string, enabled: boolean): Promise<{ enabled: boolean }>;
	};
}): void {
	const store = new AppPluginStore(directory);
	const bridge = new AppPluginBridge(store);
	const rendererUrl =
		process.env.ELECTRON_RENDERER_URL || pathToFileURL(join(__dirname, "../renderer/index.html")).href;
	let managing = false;
	const ownerFor = (event: IpcMainInvokeEvent): BrowserWindow => {
		if (!isAppPluginSender(event, windows(), rendererUrl)) throw new Error("Untrusted Plugin IPC sender");
		const owner = windows().find(window => !window.isDestroyed() && window.webContents === event.sender);
		if (!owner) throw new Error("Plugin settings window closed");
		return owner;
	};
	const changed = () => {
		const snapshot = store.snapshot();
		for (const window of windows())
			if (!window.isDestroyed()) window.webContents.send(APP_PLUGINS_CHANNELS.changed, snapshot);
		return snapshot;
	};
	const detail = (manifest: AppPluginManifest) =>
		mainT("appPlugins.installDetail", undefined, {
			author: manifest.author || "—",
			version: manifest.version,
			surfaces: manifest.contributes.map(surface => `${surface.title} (${surface.kind})`).join("\n"),
			origins: manifest.permissions?.network?.join("\n") || "—",
		});
	const confirm = async (
		owner: BrowserWindow,
		manifest: AppPluginManifest,
		kind: "install" | "installDisabled" | "enable" | "remove",
	) => {
		const accept =
			kind === "remove"
				? "appPlugins.remove"
				: kind === "installDisabled"
					? "appPlugins.installDisabled"
					: "appPlugins.install";
		const result = await dialog.showMessageBox(owner, {
			type: "warning",
			title: mainT("appPlugins.confirmTitle"),
			message: mainT(`appPlugins.${kind}Message`, undefined, { name: manifest.name }),
			detail: kind === "remove" ? mainT("appPlugins.removeDetail") : detail(manifest),
			buttons: [mainT("appPlugins.cancel"), mainT(accept)],
			defaultId: 0,
			cancelId: 0,
			noLink: true,
		});
		return result.response === 1;
	};
	const manage = async (
		event: IpcMainInvokeEvent,
		action: (owner: BrowserWindow, snapshot: AppPluginsSnapshot) => Promise<void>,
	) => {
		const owner = ownerFor(event);
		const snapshot = store.snapshot(); // Corrupt data must fail before displaying consent or modifying files.
		if (managing) throw new Error("Another Plugin management operation is pending");
		managing = true;
		try {
			await action(owner, snapshot);
			return changed();
		} finally {
			managing = false;
		}
	};
	const draftOwner = (event: IpcMainInvokeEvent, tabId: unknown) => {
		const owner = ownerFor(event);
		if (!authoring || typeof tabId !== "string") throw new Error("Plugin authoring is unavailable");
		const current = authoring.authorize(owner, tabId);
		const check = () => {
			ownerFor(event);
			if (!current()) throw new Error("Plugin authoring session changed or permission was revoked");
		};
		check();
		return { owner, check };
	};
	ipcMain.handle(APP_PLUGINS_CHANNELS.customize, (event, tabId: unknown, enabled: unknown, ...extra: unknown[]) => {
		draftOwner(event, tabId);
		if (extra.length || typeof enabled !== "boolean") throw new Error("Invalid Plugin authoring grant");
		return authoring!.customize(tabId as string, enabled);
	});
	ipcMain.handle(
		APP_PLUGINS_CHANNELS.drafts,
		async (event, tabId: unknown, args: unknown, ...extra: unknown[]): Promise<AppPluginAuthoringResult> => {
			const { owner, check } = draftOwner(event, tabId);
			if (extra.length) throw new Error("Unexpected Plugin draft arguments");
			const input = record(args);
			const drafts = authoring!.drafts;
			if (["list", "read", "example"].includes(String(input.action))) return drafts.execute(input);
			if (input.action !== "install" && input.action !== "export")
				throw new Error("Unsupported Plugin draft command");
			exact(input, ["action", "id", "expectedRevision"]);
			if (typeof input.expectedRevision !== "string")
				throw new Error("Review the exact Plugin source revision first");
			const draft = drafts.read(input.id, input.expectedRevision);
			if (managing) throw new Error("Another Plugin management operation is pending");
			managing = true;
			try {
				if (input.action === "install") {
					store.snapshot();
					if (!(await confirm(owner, draft.source.manifest, "install")))
						return { snapshot: drafts.snapshot(), cancelled: true };
					check();
					drafts.read(input.id, draft.revision);
					bridge.revoke(draft.source.manifest.id);
					store.install(draft.source);
					changed();
				} else {
					const result = await dialog.showSaveDialog(owner, {
						title: mainT("appPlugins.exportTitle"),
						defaultPath: `${draft.source.manifest.id}${APP_PLUGIN_PACKAGE_SUFFIX}`,
						filters: [{ name: "JSON", extensions: ["json"] }],
					});
					check();
					if (result.canceled || !result.filePath) return { snapshot: drafts.snapshot(), cancelled: true };
					drafts.read(input.id, draft.revision);
					await writeFile(result.filePath, JSON.stringify(draft.source, null, 2), { mode: 0o600 });
				}
				return { snapshot: drafts.snapshot(), draft };
			} finally {
				managing = false;
			}
		},
	);
	ipcMain.handle(APP_PLUGINS_CHANNELS.list, (event, ...args: unknown[]) => {
		ownerFor(event);
		if (args.length) throw new Error("Unexpected list arguments");
		return store.snapshot();
	});
	ipcMain.handle(APP_PLUGINS_CHANNELS.listCommunity, (event, ...args: unknown[]) => {
		ownerFor(event);
		if (args.length) throw new Error("Unexpected community list arguments");
		return listCommunityAppPlugins();
	});
	ipcMain.handle(APP_PLUGINS_CHANNELS.import, (event, ...args: unknown[]) =>
		manage(event, async owner => {
			if (args.length) throw new Error("Unexpected import arguments");
			const result = await dialog.showOpenDialog(owner, {
				title: mainT("appPlugins.importTitle"),
				properties: ["openFile"],
				filters: [{ name: "JSON", extensions: ["json"] }],
			});
			ownerFor(event);
			if (result.canceled || !result.filePaths[0]) return;
			const source = parseAppPlugin(await readAppPluginPackage(result.filePaths[0]));
			ownerFor(event);
			if (!(await confirm(owner, source.manifest, "install"))) return;
			ownerFor(event);
			bridge.revoke(source.manifest.id);
			store.install(source);
		}),
	);
	const installDisabled = async (event: IpcMainInvokeEvent, owner: BrowserWindow, source: AppPluginPackage) => {
		ownerFor(event);
		if (!(await confirm(owner, source.manifest, "installDisabled"))) return;
		ownerFor(event);
		bridge.revoke(source.manifest.id);
		store.install(source, false);
	};
	ipcMain.handle(APP_PLUGINS_CHANNELS.installCommunity, (event, id: unknown, ...extra: unknown[]) =>
		manage(event, async (owner, snapshot) => {
			if (extra.length) throw new Error("Unexpected community install arguments");
			const source = communityAppPlugin(pluginId(id));
			if (snapshot.plugins.some(item => item.manifest.id === source.manifest.id)) return;
			await installDisabled(event, owner, source);
		}),
	);
	ipcMain.handle(APP_PLUGINS_CHANNELS.importGitHub, (event, url: unknown, ...extra: unknown[]) =>
		manage(event, async owner => {
			if (extra.length) throw new Error("Unexpected GitHub import arguments");
			await installDisabled(event, owner, await readGitHubAppPluginPackage(url));
		}),
	);
	ipcMain.handle(APP_PLUGINS_CHANNELS.enabled, (event, id: unknown, enabled: unknown, ...extra: unknown[]) =>
		manage(event, async owner => {
			if (extra.length || typeof enabled !== "boolean") throw new Error("Invalid enable request");
			const target = pluginId(id);
			const item = store.get(target);
			if (item.enabled === enabled) return;
			if (enabled && !(await confirm(owner, item.manifest, "enable"))) return;
			ownerFor(event);
			bridge.revoke(target);
			store.setEnabled(target, enabled);
		}),
	);
	ipcMain.handle(APP_PLUGINS_CHANNELS.remove, (event, id: unknown, ...extra: unknown[]) =>
		manage(event, async owner => {
			if (extra.length) throw new Error("Invalid remove request");
			const target = pluginId(id);
			if (!(await confirm(owner, store.get(target).manifest, "remove"))) return;
			ownerFor(event);
			bridge.revoke(target);
			store.remove(target);
		}),
	);
	ipcMain.handle(
		APP_PLUGINS_CHANNELS.request,
		async (event, id: unknown, revision: unknown, method: unknown, args: unknown, ...extra: unknown[]) => {
			ownerFor(event);
			if (extra.length || typeof revision !== "string" || typeof method !== "string")
				throw new Error("Invalid Plugin request");
			const result = await bridge.request(pluginId(id), revision, method, args);
			ownerFor(event);
			return result;
		},
	);
	protocol.handle("wisa-plugin", request => {
		try {
			const html = appPluginProtocolSource(store, request.url, request.method);
			return new Response(appPluginDocument(html), {
				headers: {
					"Content-Type": "text/html; charset=utf-8",
					"Content-Security-Policy": APP_PLUGIN_CSP,
					"Cache-Control": "no-store",
					"X-Content-Type-Options": "nosniff",
					"Referrer-Policy": "no-referrer",
					"Permissions-Policy":
						"camera=(), microphone=(), geolocation=(), display-capture=(), payment=(), usb=(), serial=(), bluetooth=(), clipboard-read=(), clipboard-write=()",
				},
			});
		} catch {
			return new Response("Plugin source unavailable", {
				status: 403,
				headers: { "Content-Security-Policy": "default-src 'none'", "Cache-Control": "no-store" },
			});
		}
	});
}
