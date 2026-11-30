import type { AppPluginAuthoringResult, AppPluginDraftSnapshot } from "./app-plugin-authoring";

export const APP_PLUGIN_PACKAGE_SUFFIX = ".wisa-app-plugin.json";

/** Public application-Plugin contract. Agent Packs use the separate plugin-studio contract. */
export const APP_PLUGINS_CHANNELS = {
	list: "app-plugins:list",
	import: "app-plugins:import",
	importGitHub: "app-plugins:import-github",
	listCommunity: "app-plugins:list-community",
	installCommunity: "app-plugins:install-community",
	enabled: "app-plugins:enabled",
	remove: "app-plugins:remove",
	request: "app-plugins:request",
	changed: "app-plugins:changed",
	customize: "app-plugins:customize",
	drafts: "app-plugins:drafts",
	draftsChanged: "app-plugins:drafts-changed",
} as const;

export type AppPluginSlot = "workspace.header" | "workspace.footer" | "sidebar.footer";
export type AppPluginSurface = {
	id: string;
	title: string;
	entry: string;
} & ({ kind: "panel" | "sidebar" | "view" } | { kind: "component"; slot: AppPluginSlot; height: number });

export interface AppPluginManifest {
	apiVersion: 1;
	id: string;
	name: string;
	version: string;
	description: string;
	author?: string;
	permissions?: { network?: string[] };
	contributes: AppPluginSurface[];
}

/** Portable source package: entries are self-contained HTML (bundle JS/CSS/assets before export). */
export interface AppPluginPackage {
	format: "wisa-app-plugin";
	manifest: AppPluginManifest;
	files: Record<string, string>;
}

export interface InstalledAppPlugin {
	manifest: AppPluginManifest;
	revision: string;
	enabled: boolean;
}

export interface AppPluginCommunityEntry {
	manifest: AppPluginManifest;
	githubUrl: string;
}

export interface AppPluginsSnapshot {
	plugins: InstalledAppPlugin[];
}

export interface AppPluginFetchResult {
	status: number;
	statusText: string;
	headers: Record<string, string>;
	body: string;
}

/** Exposed only to Studio's trusted top-level renderer, never to a plugin frame. */
export interface AppPluginsApi {
	customize(tabId: string, enabled: boolean): Promise<{ enabled: boolean }>;
	drafts(tabId: string, args: Record<string, unknown>): Promise<AppPluginAuthoringResult>;
	onDraftsChanged(callback: (snapshot: AppPluginDraftSnapshot) => void): () => void;
	list(): Promise<AppPluginsSnapshot>;
	importPlugin(): Promise<AppPluginsSnapshot>;
	importGitHub(url: string): Promise<AppPluginsSnapshot>;
	listCommunity(): Promise<AppPluginCommunityEntry[]>;
	installCommunity(id: string): Promise<AppPluginsSnapshot>;
	setEnabled(id: string, enabled: boolean): Promise<AppPluginsSnapshot>;
	remove(id: string): Promise<AppPluginsSnapshot>;
	request(id: string, revision: string, method: string, args: unknown): Promise<unknown>;
	onChanged(callback: (snapshot: AppPluginsSnapshot) => void): () => void;
}

export function appPluginSurfaceUrl(plugin: InstalledAppPlugin, surface: AppPluginSurface): string {
	return `wisa-plugin://${plugin.manifest.id}/${surface.id}?revision=${plugin.revision}`;
}
