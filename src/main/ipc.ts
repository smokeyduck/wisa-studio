/**
 * Registers all IPC handlers and wires sidecar events to renderer windows.
 */
import { createHash } from "node:crypto";
import { type Dirent, existsSync, promises as fsp } from "node:fs";
import os from "node:os";
import path from "node:path";
import { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, Notification, net, protocol, shell } from "electron";
import Store from "electron-store";
import type { NotchAgent } from "../shared/agent-notch";
import { AGENT_NOTCH_CHANNELS, AGENT_NOTCH_PREF } from "../shared/agent-notch";
import { OFFERED_CATALOGS_PREF } from "../shared/agent-pack-catalogs";
import { BROWSER_CHANNELS, type BrowserCommand } from "../shared/browser";
import { CONFIG_EDITOR_PREF, readConfigEditor } from "../shared/config-editor";
import { KEYMAP_DISABLED_PREF, KEYMAP_OVERRIDES_PREF } from "../shared/hotkeys";
import type {
	ConversationSearchResponse,
	CustomProviderInput,
	FsTreeEntry,
	IpcBenchmarkRunOptions,
	IpcBenchmarkRunResult,
	IpcCloseTabPayload,
	IpcCollabPhoneAutoStartPayload,
	IpcCollabPhoneTabPayload,
	IpcConversationSearchPayload,
	IpcDeleteCustomThemeResult,
	IpcExtensionUiRespondPayload,
	IpcFsEditPayload,
	IpcFsExplorePayload,
	IpcFsListPayload,
	IpcFsMutatePayload,
	IpcFsMutateResult,
	IpcFsReadImagePayload,
	IpcFsReadImageResult,
	IpcFsReadPayload,
	IpcFsReadPlanPayload,
	IpcFsReadPlanResult,
	IpcFsSaveEditPayload,
	IpcGetSessionOwnerPayload,
	IpcHostToolResultPayload,
	IpcHostToolUpdatePayload,
	IpcHostUriResultPayload,
	IpcNotifyPayload,
	IpcOfficePrefsSnapshot,
	IpcOfficePrefsWriteResult,
	IpcOpenPathResult,
	IpcPhoneHubState,
	IpcPluginInspectPayload,
	IpcPrefsGetPayload,
	IpcPrefsSetPayload,
	IpcProjectAuditResponse,
	IpcResolvedPath,
	IpcRpcCommandForTabPayload,
	IpcRpcCommandPayload,
	IpcSaveCustomThemeRequest,
	IpcSaveCustomThemeResult,
	IpcSessionOpenNewWindowPayload,
	IpcSessionsDeletePayload,
	IpcSessionsListPayload,
	IpcSessionsRenamePayload,
	IpcSessionsSearchPayload,
	IpcSetActiveTabPayload,
	IpcSetTabOrderPayload,
	IpcSetTabViewPayload,
	IpcSidecarRestartPayload,
	IpcSkillsCommunityInstallPayload,
	IpcSkillsCommunityPreviewPayload,
	IpcSpawnTabPayload,
	IpcStatsFetchPayload,
	IpcStatsUrlResult,
	IpcTemplateInstallPayload,
	IpcUpdateLaunchProfilePayload,
} from "../shared/ipc-types";
import {
	type CaptionColors,
	IPC_COMMANDS,
	IPC_EVENTS,
	type RunProgressState,
	type TrayState,
} from "../shared/ipc-types";
import { isLanguagePreference } from "../shared/languages";
import { parseLaunchProfile } from "../shared/launch-profile";
import { LOCAL_MODEL_CHANNELS, LOCAL_MODEL_PROVIDER } from "../shared/local-models";
import { NETWORK_LOOKUP_PREF, NETWORK_STATUS_CHANGED, NETWORK_STATUS_CHANNEL } from "../shared/network-status";
import { NOTCH_APPS_CHANNELS } from "../shared/notch-apps";
import { OFFICE_THEME_FILE_LIMIT } from "../shared/office-theme-file";
import { PLUGIN_STUDIO_CHANNELS } from "../shared/plugin-studio";
import type { DroppedProxy } from "../shared/proxy";
import type { ModelInfo, RpcCommand, RpcSessionState } from "../shared/rpc-types";
import { isSessionOutputPath } from "../shared/session-output";
import { agentTempDir } from "./agent-paths";
import { handleAgentResourceLookup } from "./agent-resources-tool";
import { quitRisk, requestRestart } from "./app-quit";
import { BenchmarkRunner } from "./benchmark-runner";
import type { BrowserUseHost } from "./browser-use-host";
import type { CollabPhoneHost } from "./collab-phone";
import type { ConversationSearch } from "./conversation-search";
import { type CustomThemesWatcher, deleteCustomTheme, readCustomThemes, saveCustomTheme } from "./custom-themes";
import { ensureDefaultWorkspace } from "./default-workspace";
import { readDocumentPreview } from "./document-preview";
import { openInExternalEditor, openMacConfigEditor } from "./editor";
import { hasUnsavedFileDrafts, setWindowFileDrafts } from "./file-draft-guard";
import { readImageFile } from "./fs-image";
import { VIDEO_SCHEME, VideoFiles } from "./fs-video";
import { getMainLanguage, mainT } from "./i18n";
import type { LocalModels } from "./local-models";
import type { LogWatcher } from "./log-watcher";
import type { MemoryWatcher } from "./memory-watcher";
import { createMenu } from "./menu";
import { deleteModelsProvider, listModelsProviders, modelsPath, upsertModelsProvider } from "./models-config";
import { NetworkStatusLookup } from "./network-status";
import type { NotchApps } from "./notch-apps";
import type { NotchCustomizeHost } from "./notch-customize-host";
import { startAgentNotch } from "./notch-runtime";
import { decodeNotchSetup, encodeNotchSetup } from "./notch-setup";
import { openSystemTerminal } from "./os-terminal";
import type { PhoneHub } from "./phone-hub";
import { PluginCatalog } from "./plugin-catalog";
import type { PluginStudio } from "./plugin-studio";
import { PluginStudioInstaller } from "./plugin-studio-install";
import { runProjectAudit } from "./project-audit";
import { quitNeedsConfirmation } from "./quit-guard";
import { fetchRemoteImage } from "./remote-image";
import type { RpcClient } from "./rpc-client";
import { runtimeLogPath, writeRuntimeLog } from "./runtime-log";
import type { SchedulerHost } from "./scheduler/host";
import type { RunnerDeps } from "./scheduler/runner";
import type { SessionIndex } from "./session-index";
import { readSessionPlan, resolveSessionOutputPath } from "./session-output-paths";
import { resolveEditorCommand } from "./shell-env";
import { applyWindowToggle, updateKeyboardLayout, windowToggleStatus } from "./shortcuts";
import type { SidecarManager } from "./sidecar";
import type { SidecarPool } from "./sidecar-pool";
import { installSkill, onCatalogUpdate, previewSkill, readCatalog, refreshCatalog } from "./skills-community";
import type { StatsClient } from "./stats-client";
import type { Revive } from "./stats-restart-policy";
import { spawnTabForWindow } from "./tab-spawn";
import { installTemplate, readTemplatesCatalog } from "./templates";
import { setTrayState } from "./tray";
import { aggregateTrayStatus } from "./tray-labels";
import { appVersion } from "./updater";
import { synthesizeVietnameseSpeech } from "./vietnamese-speech";
import { WALLPAPER_EXTENSIONS, WallpaperStore } from "./wallpaper";
import type { SpawnWindow, WindowManager } from "./window";
import { browseWorkspace, searchWorkspace } from "./workspace-explorer";
import { openWorkspaceEdit, saveWorkspaceEdit } from "./workspace-file-editor";
import { mutateWorkspaceFile } from "./workspace-file-mutations";
import { resolveExistingPath, resolveWithin, resolveWorkspacePreview, toAbsolutePath } from "./workspace-paths";

// ipc.ts is imported before app.whenReady(): Chromium needs the scheme privileges then.
protocol.registerSchemesAsPrivileged([
	{ scheme: "wisa-wallpaper", privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true } },
	{ scheme: "wisa-plugin", privileges: { standard: true, secure: true } },
	{ scheme: VIDEO_SCHEME, privileges: { standard: true, secure: true, stream: true } },
]);

export interface IpcDeps {
	sidecarPool: SidecarPool;
	browserUse: BrowserUseHost;
	localModels: LocalModels;
	notchApps: NotchApps;
	notchCustomize: NotchCustomizeHost;
	getPluginStudio: () => PluginStudio;
	sessionIndex: SessionIndex;
	statsClient: StatsClient;
	/** Demand-driven startup/revive, including its shared readiness wait. */
	statsRestart: () => Revive | Promise<Revive>;
	logWatcher: LogWatcher;
	memoryWatcher: MemoryWatcher;
	customThemesWatcher: CustomThemesWatcher;
	/** Open message-level search on first use, not on the startup path. */
	getConversationSearch: () => ConversationSearch;
	windowManager: WindowManager;
	benchmarkBinaryPath: string | null;
	benchmarkEnv: () => Promise<NodeJS.ProcessEnv>;
	/** Proxies kept from the agent on its next spawn, for the configuration banner. */
	proxyWarnings: () => Promise<DroppedProxy[]>;
	/** Spawn a window with its own sidecar (index.ts's pool-backed helper). */
	spawnWindow: SpawnWindow;
	/** Where to start when the caller has no cwd. Never the volume root: a
	 * Finder-launched app's `process.cwd()` is "/", which no session belongs in. */
	initialCwd: () => string;
	/** Scheduled tasks: owns `schedule_task` calls and hides run sessions from the sidebar. */
	schedulerHost: SchedulerHost | null;
	createRunSidecar: RunnerDeps["createSidecar"];
	/** Phone access: auto-hosts tabs and answers the phone dialog's snapshot. */
	collabPhone: CollabPhoneHost;
	/** The one-link phone hub: one room listing every session (src/main/phone-hub.ts). */
	phoneHub: PhoneHub;
}

/**
 * Resolve the sidecar that owns the calling window. Routing derives from
 * `event.sender` (Electron guarantees it is the caller's webContents), never
 * from a client-supplied id. Null when the window has no sidecar bound yet.
 */
/** The hub's state as the dialog reads it. */
function phoneHubState(deps: IpcDeps): IpcPhoneHubState {
	return {
		link: deps.phoneHub.link,
		socketLink: deps.phoneHub.socketLink,
		live: deps.phoneHub.live,
		listeners: deps.phoneHub.listeners,
	};
}

function sidecarFor(deps: IpcDeps, event: Electron.IpcMainInvokeEvent): SidecarManager | null {
	const win = BrowserWindow.fromWebContents(event.sender);
	if (!win) return null;
	return deps.sidecarPool.sidecarForWindow(win);
}

/**
 * The calling window's working directory — the bound sidecar's cwd when one
 * exists, else the cwd the window was created with (before its sidecar binds).
 */
function cwdFor(deps: IpcDeps, event: Electron.IpcMainInvokeEvent, tabId?: string): string | null {
	const win = BrowserWindow.fromWebContents(event.sender);
	if (!win) return null;
	if (tabId) return deps.sidecarPool.sidecarForTab(win, tabId)?.cwd ?? null;
	return deps.sidecarPool.sidecarForWindow(win)?.cwd ?? deps.windowManager.recordFor(win)?.cwd ?? null;
}

/** A session URL is scoped to a tab owned by the calling window. */
function sessionFileFor(deps: IpcDeps, event: Electron.IpcMainInvokeEvent, tabId?: string): string | null {
	const win = BrowserWindow.fromWebContents(event.sender);
	if (!win) return null;
	const sidecar = tabId ? deps.sidecarPool.sidecarForTab(win, tabId) : deps.sidecarPool.sidecarForWindow(win);
	return sidecar ? (deps.sidecarPool.tabForSidecar(sidecar)?.sessionFile ?? null) : null;
}

async function previewPathFor(
	deps: IpcDeps,
	event: Electron.IpcMainInvokeEvent,
	target: string,
	tabId?: string,
): Promise<{ path: string } | { error: string }> {
	if (!isSessionOutputPath(target)) return toAbsolutePath(target, cwdFor(deps, event, tabId));
	const resolved = await resolveSessionOutputPath(target, sessionFileFor(deps, event, tabId));
	return resolved ? { path: resolved.absolutePath } : { error: "Session output not found" };
}

interface PrefsSchema {
	[key: string]: unknown;
}

const OFFICE_PREFS_KEY = "mascots";

/** Display and runtime preferences only: preserve projects, session layouts, and catalog trust records. */
const RESETTABLE_GUI_PREFS: ReadonlySet<string> = new Set([
	CONFIG_EDITOR_PREF,
	KEYMAP_DISABLED_PREF,
	KEYMAP_OVERRIDES_PREF,
	AGENT_NOTCH_PREF,
	NETWORK_LOOKUP_PREF,
	"approvalMode",
	"codeLineNumbers",
	"collapseLargePastes",
	"colorBlindMode",
	"compactDensity",
	"confirmSessionDelete",
	"defaultPanelTab",
	"lastPanelTab",
	"displayPreferences",
	"followAgentTheme",
	"fontSize",
	"gui",
	"language",
	"launchProfiles",
	"modelPicks",
	"notifications",
	"notificationsWhenFocused",
	"notificationSound",
	"proxyDirect",
	"proxyUrl",
	"sidebarQuotas",
	"sidebarWidth",
	"tabRows",
	"tabWidth",
	"theme",
	"themeName",
	"thinkingExpanded",
	"transcriptDetail",
	"welcome",
]);

// ============================================================================
// Workspace filesystem (fs:list / fs:read) — node:fs based, no sidecar session
// required, cross-platform. Rooted at the sidecar's cwd.
// ============================================================================

const FS_LIST_DEFAULT_DEPTH = 8;
const FS_LIST_MAX_DEPTH = 16;
const FS_LIST_DEFAULT_MAX_FILES = 2000;
const FS_LIST_MAX_FILES_CAP = 20_000;
const FS_READ_DEFAULT_MAX_BYTES = 200_000;
const FS_READ_MAX_BYTES_CAP = 2_000_000;

/** Always-skipped names, applied like root .gitignore patterns. */
const FS_IGNORED_DEFAULTS = [
	"node_modules",
	".git",
	".hg",
	".svn",
	"dist",
	"out",
	".next",
	"target",
	"build",
	".turbo",
	"coverage",
	"__pycache__",
	".venv",
	"venv",
	".cache",
	".codegraph",
	"bazel-*",
];

interface IgnoreRule {
	negated: boolean;
	dirOnly: boolean;
	regex: RegExp;
}

const REGEX_SPECIALS = "\\^$.|+()[]{}";

/**
 * Compile one gitignore pattern line into a rule. Minimal but faithful to the
 * common semantics: `!` negation, trailing `/` dir-only, any slash anchors the
 * pattern to the root, `*`/`?` match within a segment, `**` crosses segments.
 */
function compileIgnoreRule(rawLine: string): IgnoreRule | null {
	let line = rawLine.trimEnd();
	if (!line || line.startsWith("#")) return null;
	let negated = false;
	if (line.startsWith("!")) {
		negated = true;
		line = line.slice(1);
	} else if (line.startsWith("\\!") || line.startsWith("\\#")) {
		line = line.slice(1);
	}
	let dirOnly = false;
	if (line.endsWith("/")) {
		dirOnly = true;
		line = line.slice(0, -1);
	}
	if (!line) return null;
	const anchored = line.includes("/");
	if (line.startsWith("/")) line = line.slice(1);
	let body = "";
	let i = 0;
	while (i < line.length) {
		const char = line[i];
		if (char === "*") {
			if (line[i + 1] === "*") {
				if (line[i + 2] === "/") {
					body += "(?:[^/]+/)*";
					i += 3;
				} else {
					body += ".*";
					i += 2;
				}
			} else {
				body += "[^/]*";
				i += 1;
			}
		} else if (char === "?") {
			body += "[^/]";
			i += 1;
		} else if (REGEX_SPECIALS.includes(char)) {
			body += `\\${char}`;
			i += 1;
		} else {
			body += char;
			i += 1;
		}
	}
	// A matching directory also ignores everything beneath it.
	const source = anchored ? `^${body}(?:/.*)?$` : `(?:^|/)${body}(?:/.*)?$`;
	return { negated, dirOnly, regex: new RegExp(source) };
}

/** Last matching rule wins, per gitignore semantics. */
function isIgnored(rules: IgnoreRule[], relPath: string, isDir: boolean): boolean {
	let ignored = false;
	for (const rule of rules) {
		if (rule.dirOnly && !isDir) continue;
		if (rule.regex.test(relPath)) ignored = !rule.negated;
	}
	return ignored;
}

async function loadIgnoreRules(rootAbs: string, defaults = FS_IGNORED_DEFAULTS): Promise<IgnoreRule[]> {
	const rules: IgnoreRule[] = [];
	for (const pattern of defaults) {
		const rule = compileIgnoreRule(pattern);
		if (rule) rules.push(rule);
	}
	try {
		const content = await fsp.readFile(path.join(rootAbs, ".gitignore"), "utf8");
		for (const line of content.split(/\r?\n/)) {
			const rule = compileIgnoreRule(line);
			if (rule) rules.push(rule);
		}
	} catch {
		// No readable root .gitignore — defaults only.
	}
	return rules;
}

function clampInt(value: number | undefined, min: number, max: number, fallback: number): number {
	if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
	return Math.min(max, Math.max(min, Math.floor(value)));
}

interface WalkState {
	rules: IgnoreRule[];
	maxDepth: number;
	maxFiles: number;
	fileCount: number;
	truncated: boolean;
}

/** Recursive readdir → sorted tree (dirs first, then files, each alphabetical). */
async function walkWorkspace(
	dirAbs: string,
	relPrefix: string,
	depth: number,
	state: WalkState,
): Promise<FsTreeEntry[]> {
	let dirents: Dirent[];
	try {
		dirents = await fsp.readdir(dirAbs, { withFileTypes: true });
	} catch {
		return []; // Unreadable directory (permissions) - skip, don't fail the walk.
	}
	const dirs: FsTreeEntry[] = [];
	const files: FsTreeEntry[] = [];
	const sorted = dirents.filter(dirent => !dirent.isSymbolicLink()).sort((a, b) => a.name.localeCompare(b.name));
	for (const dirent of sorted) {
		if (state.truncated) break;
		const isDir = dirent.isDirectory();
		if (!isDir && !dirent.isFile()) continue;
		const rel = relPrefix ? `${relPrefix}/${dirent.name}` : dirent.name;
		if (isIgnored(state.rules, rel, isDir)) continue;
		if (isDir) {
			const children =
				depth < state.maxDepth ? await walkWorkspace(path.join(dirAbs, dirent.name), rel, depth + 1, state) : [];
			dirs.push({ name: dirent.name, path: rel, kind: "dir", children });
		} else {
			if (state.fileCount >= state.maxFiles) {
				state.truncated = true;
				break;
			}
			state.fileCount += 1;
			files.push({ name: dirent.name, path: rel, kind: "file" });
		}
	}
	return [...dirs, ...files];
}

// Dedupe state for SYSTEM_NOTIFY across multiple windows (see the handler).
let lastNotifyKey = "";
let lastNotifyAt = 0;

// Per-window tray/progress snapshots, aggregated for the app-global tray/dock.
const trayStates = new Map<number, TrayState>();
const progressStates = new Map<number, RunProgressState>();

/** Collapse per-window run-progress to one: any working > waiting > idle. */
function aggregateProgress(states: RunProgressState[]): RunProgressState {
	if (states.some(s => s === "working")) return "working";
	if (states.some(s => s === "waiting")) return "waiting";
	return "idle";
}

export function registerIpcHandlers(deps: IpcDeps): void {
	const benchmarkRunners = new Map<number, BenchmarkRunner>();
	const fileSearches = new Map<number, AbortController>();
	const projectAudits = new Map<number, { id: string; controller: AbortController }>();
	const { sidecarPool, sessionIndex, statsClient, logWatcher, memoryWatcher, customThemesWatcher, windowManager } =
		deps;
	const isStudioSender = (event: Electron.IpcMainInvokeEvent | Electron.IpcMainEvent): boolean =>
		event.senderFrame === event.sender.mainFrame &&
		windowManager.getAllWindows().some(window => !window.isDestroyed() && window.webContents === event.sender);
	ipcMain.handle(BROWSER_CHANNELS.get, event => {
		if (!isStudioSender(event)) throw new Error("Browser controls are only available in WISA windows.");
		return deps.browserUse.getState();
	});
	ipcMain.handle(BROWSER_CHANNELS.command, (event, value: unknown) => {
		if (!isStudioSender(event)) throw new Error("Browser controls are only available in WISA windows.");
		if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid browser command.");
		const command = value as Record<string, unknown>;
		const action = command.action;
		if (Object.keys(command).length !== 1 || !["install", "open", "pause", "resume"].some(item => item === action))
			throw new Error("Invalid browser command.");
		return deps.browserUse.command(command as BrowserCommand);
	});
	const prefsStore = new Store<PrefsSchema>({ name: "prefs", defaults: { [NETWORK_LOOKUP_PREF]: true } });
	const networkStatus = new NetworkStatusLookup({
		allowed: () => prefsStore.get(NETWORK_LOOKUP_PREF),
		online: () => net.isOnline(),
		fingerprint: () =>
			createHash("sha256")
				.update(
					JSON.stringify(
						Object.entries(os.networkInterfaces())
							.flatMap(([name, addresses]) =>
								(addresses ?? [])
									.filter(address => !address.internal)
									.map(address => `${name}:${address.address}`),
							)
							.sort(),
					),
				)
				.digest("hex"),
		fetch: (url, init) => net.fetch(url, init),
	});
	const invalidateNetworkStatus = () => {
		networkStatus.invalidate();
		for (const window of windowManager.getAllWindows()) {
			if (!window.isDestroyed()) window.webContents.send(NETWORK_STATUS_CHANGED);
		}
	};
	const notch = startAgentNotch({
		pool: sidecarPool,
		windowManager,
		readPreference: () => prefsStore.get(AGENT_NOTCH_PREF),
		writePreference: settings => prefsStore.set(AGENT_NOTCH_PREF, settings),
	});
	const isNotchSettingsSender = (event: Electron.IpcMainInvokeEvent): boolean =>
		event.senderFrame === event.sender.mainFrame &&
		windowManager.getAllWindows().some(window => !window.isDestroyed() && window.webContents === event.sender);
	deps.notchApps.setActiveListener(active => notch.setCustomActive(active));
	ipcMain.handle(NOTCH_APPS_CHANNELS.command, async (event, args: Record<string, unknown>) => {
		if (!isNotchSettingsSender(event)) throw new Error("Untrusted mini-app settings sender");
		const owner = BrowserWindow.fromWebContents(event.sender);
		if (!owner) throw new Error("Mini-app settings window closed");
		if (!["list", "preview", "apply", "rollback", "stop", "delete"].includes(String(args?.action)))
			throw new Error("Unsupported mini-app settings action");
		await deps.notchApps.execute(args, owner);
		return deps.notchApps.snapshot();
	});
	ipcMain.handle(NOTCH_APPS_CHANNELS.customize, (event, tabId: string, enabled: boolean) => {
		if (!isNotchSettingsSender(event)) throw new Error("Untrusted mini-app customization sender");
		const owner = BrowserWindow.fromWebContents(event.sender);
		if (
			!owner ||
			typeof tabId !== "string" ||
			typeof enabled !== "boolean" ||
			!sidecarPool.sidecarForTab(owner, tabId)
		)
			throw new Error("Mini-app customization tab is not owned by this window");
		return deps.notchCustomize.setEnabled(tabId, enabled);
	});
	const pluginInstaller = new PluginStudioInstaller();
	const pluginOwner = (event: Electron.IpcMainInvokeEvent, tabId: string) => {
		if (!isNotchSettingsSender(event)) throw new Error("Untrusted Plugin Studio sender");
		const owner = BrowserWindow.fromWebContents(event.sender);
		const sidecar = owner && typeof tabId === "string" ? sidecarPool.sidecarForTab(owner, tabId) : null;
		if (!owner || !sidecar) throw new Error("Plugin Studio tab is not owned by this window");
		return { owner, sidecar };
	};
	ipcMain.handle(PLUGIN_STUDIO_CHANNELS.customize, (event, tabId: string, enabled: boolean) => {
		pluginOwner(event, tabId);
		if (typeof enabled !== "boolean") throw new Error("Invalid Plugin Studio grant");
		return deps.notchCustomize.setEnabled(tabId, enabled, "plugin");
	});
	ipcMain.handle(PLUGIN_STUDIO_CHANNELS.command, async (event, tabId: string, args: Record<string, unknown>) => {
		const { owner, sidecar } = pluginOwner(event, tabId);
		const client = sidecar.rpcClient;
		const isCurrent = () =>
			!owner.isDestroyed() && sidecarPool.sidecarForTab(owner, tabId) === sidecar && sidecar.rpcClient === client;
		const studio = deps.getPluginStudio();
		if (!args || typeof args !== "object") throw new Error("Invalid Plugin Studio command");
		if (["list", "read", "example", "rollback", "delete"].includes(String(args.action))) return studio.execute(args);
		if (args.action === "export") {
			const text = studio.serialize(args.id, args.revision);
			const result = await dialog.showSaveDialog(owner, {
				title: mainT("pluginStudio.exportTitle"),
				defaultPath: `${String(args.id)}.wisa-plugin.json`,
				filters: [{ name: mainT("pluginStudio.bundle"), extensions: ["json"] }],
			});
			if (!result.canceled && result.filePath && isCurrent())
				await fsp.writeFile(result.filePath, text, { mode: 0o600 });
			return { snapshot: studio.snapshot(), cancelled: result.canceled || !isCurrent() };
		}
		if (args.action === "import") {
			const result = await dialog.showOpenDialog(owner, {
				title: mainT("pluginStudio.importTitle"),
				properties: ["openFile"],
				filters: [{ name: mainT("pluginStudio.bundle"), extensions: ["json"] }],
			});
			if (result.canceled || !result.filePaths[0] || !isCurrent())
				return { snapshot: studio.snapshot(), cancelled: true };
			const file = await fsp.open(result.filePaths[0], "r");
			try {
				const limit = 16 * 1024 * 1024;
				const stat = await file.stat();
				if (!stat.isFile() || stat.size > limit) throw new Error("Plugin bundle exceeds 16 MiB");
				const bytes = Buffer.alloc(Math.min(stat.size + 1, limit + 1));
				let total = 0;
				while (total < bytes.length) {
					const { bytesRead } = await file.read(bytes, total, bytes.length - total, total);
					if (bytesRead === 0) break;
					total += bytesRead;
				}
				if (total !== stat.size) throw new Error("Plugin bundle changed during import");
				if (!isCurrent()) return { snapshot: studio.snapshot(), cancelled: true };
				return studio.importBundle(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, total)));
			} finally {
				await file.close();
			}
		}
		if (args.action === "apply") {
			if (!client || !sidecar.allowsInteractiveHostTools)
				throw new Error("Plugin installation is unavailable in this session");
			const result = await pluginInstaller.apply(studio, args, {
				command: command => client.command(command, 120_000),
				isCurrent: () => isCurrent() && sidecar.allowsInteractiveHostTools,
				confirm: async plugin => {
					const confirmation = await dialog.showMessageBox(owner, {
						type: "warning",
						title: mainT("pluginStudio.confirmTitle"),
						message: mainT("pluginStudio.applyMessage", undefined, { name: plugin.name }),
						detail: mainT("pluginStudio.applyDetail", undefined, {
							id: plugin.id,
							revision: plugin.revision,
							files: Object.keys(plugin.files).join("\n"),
							executable: plugin.executableFiles.join("\n") || "—",
						}),
						buttons: [mainT("pluginStudio.cancel"), mainT("pluginStudio.apply")],
						defaultId: 0,
						cancelId: 0,
						noLink: true,
					});
					return confirmation.response === 1;
				},
			});
			return { snapshot: studio.snapshot(), ...result };
		}
		throw new Error("Unsupported Plugin Studio command");
	});
	ipcMain.handle(AGENT_NOTCH_CHANNELS.get, event => {
		if (!isNotchSettingsSender(event)) throw new Error("Untrusted notch settings sender");
		return notch.getState();
	});
	ipcMain.handle(AGENT_NOTCH_CHANNELS.configure, async (event, value: unknown) => {
		if (!isNotchSettingsSender(event)) throw new Error("Untrusted notch settings sender");
		const next = notch.configure(value);
		if (!next.settings.enabled) await deps.notchApps.execute({ action: "stop" });
		return next;
	});
	const notchDialog = (event: Electron.IpcMainInvokeEvent): BrowserWindow => {
		if (!isNotchSettingsSender(event)) throw new Error("Untrusted notch settings sender");
		const owner = BrowserWindow.fromWebContents(event.sender);
		if (!owner) throw new Error("Notch settings window closed");
		return owner;
	};
	ipcMain.handle(AGENT_NOTCH_CHANNELS.exportSetup, async event => {
		const owner = notchDialog(event);
		const content = encodeNotchSetup(notch.getState().settings);
		const result = await dialog.showSaveDialog(owner, {
			title: mainT("notch.export"),
			defaultPath: "wisa-notch.json",
			filters: [{ name: mainT("notch.setup"), extensions: ["json"] }],
		});
		if (result.canceled || !result.filePath) return false;
		await fsp.writeFile(result.filePath, content, { encoding: "utf8", mode: 0o600 });
		return true;
	});
	ipcMain.handle(AGENT_NOTCH_CHANNELS.importSetup, async event => {
		const owner = notchDialog(event);
		const result = await dialog.showOpenDialog(owner, {
			title: mainT("notch.import"),
			properties: ["openFile"],
			filters: [{ name: mainT("notch.setup"), extensions: ["json"] }],
		});
		if (result.canceled || !result.filePaths[0]) return null;
		const file = result.filePaths[0];
		if ((await fsp.stat(file)).size > 65_536) throw new Error("Notch setup exceeds 64 KiB");
		return notch.configure(decodeNotchSetup(await fsp.readFile(file, "utf8")));
	});
	ipcMain.handle(AGENT_NOTCH_CHANNELS.integrations, event => {
		notchDialog(event);
		return notch.integrations.list();
	});
	ipcMain.handle(AGENT_NOTCH_CHANNELS.connectAgent, (event, agent: NotchAgent, connected: boolean) => {
		notchDialog(event);
		if (typeof connected !== "boolean") throw new Error("Invalid Notch connection request");
		return notch.integrations.connect(agent, connected);
	});
	const wallpaper = new WallpaperStore(
		app.getPath("userData"),
		value => {
			for (const window of BrowserWindow.getAllWindows()) {
				if (!window.isDestroyed()) window.webContents.send(IPC_EVENTS.WALLPAPER_CHANGED, value);
			}
		},
		app.isPackaged
			? path.join(process.resourcesPath, "community-themes")
			: path.join(app.getAppPath(), "resources", "community-themes"),
	);
	protocol.handle("wisa-wallpaper", request => wallpaper.respond(request));
	ipcMain.handle(IPC_COMMANDS.WALLPAPER_GET, () => wallpaper.get());
	ipcMain.handle(IPC_COMMANDS.WALLPAPER_CHOOSE, async event => {
		const parent = BrowserWindow.fromWebContents(event.sender);
		const options: Electron.OpenDialogOptions = {
			title: mainT("wallpaper.pick"),
			properties: ["openFile"],
			filters: [{ name: mainT("wallpaper.media"), extensions: WALLPAPER_EXTENSIONS }],
		};
		try {
			const result = await (parent ? dialog.showOpenDialog(parent, options) : dialog.showOpenDialog(options));
			return result.canceled || !result.filePaths[0] ? wallpaper.get() : await wallpaper.select(result.filePaths[0]);
		} catch {
			// Filesystem errors include the source path: never disclose it over IPC.
			throw new Error(mainT("wallpaper.importFailed"));
		}
	});
	ipcMain.handle(IPC_COMMANDS.WALLPAPER_SELECT_COMMUNITY, async (_event, id: unknown) => {
		try {
			if (typeof id !== "string") throw new Error("Invalid community wallpaper ID");
			return await wallpaper.selectCommunity(id);
		} catch {
			// Do not disclose bundled resource or profile paths over IPC.
			throw new Error(mainT("wallpaper.importFailed"));
		}
	});
	ipcMain.handle(IPC_COMMANDS.WALLPAPER_CLEAR, async () => {
		try {
			await wallpaper.clear();
		} catch {
			throw new Error(mainT("wallpaper.clearFailed"));
		}
	});

	// Drop a closed window's tray/progress snapshot so the aggregate reflects
	// only live windows (and re-render the tray with the new aggregate).
	windowManager.subscribeWindowClosed(record => {
		trayStates.delete(record.id);
		progressStates.delete(record.id);
		benchmarkRunners.get(record.id)?.abort();
		benchmarkRunners.delete(record.id);
		projectAudits.get(record.id)?.controller.abort();
		projectAudits.delete(record.id);
	});

	// Sidecar → owning-window event forwarding (events/status/extensionUi/
	// hostUriRequest/subagentFrame/commandsUpdate/configUpdate) is wired by
	// SidecarPool at acquire time. hostToolCall needs the main-process executor,
	// so the pool routes it through this callback (set once at startup). The
	// boolean tells the pool whether the tool was answered inline; only
	// renderer-forwarded calls get request-id → origin tracking (F-UI-ORIGIN).
	sidecarPool.hostToolExecutor = (sidecar, request, win) => {
		if (deps.notchCustomize.handleToolCall(sidecar, request, win)) return true;
		if (deps.browserUse.handleToolCall(sidecar, request)) return true;
		if (deps.schedulerHost?.handleToolCall(sidecar, request, sidecarPool.tabForSidecar(sidecar))) return true;
		if (handleAgentResourceLookup(sidecar, request, () => prefsStore.get(OFFERED_CATALOGS_PREF))) return true;
		const result = executeGuiHostTool(request.toolName, request.arguments);
		if (result !== undefined) {
			// The agent reads `result` as an AgentToolResult and drops a frame without a content array.
			sidecar.sendSideChannel({
				type: "host_tool_result",
				id: request.id,
				result: { content: [{ type: "text", text: result }] },
			});
			return true;
		}
		// Unknown host tools → forward to the owning renderer.
		if (!win.isDestroyed()) win.webContents.send(IPC_EVENTS.HOST_TOOL_CALL, { request });
		return false;
	};

	// Session index changes
	sessionIndex.onChange = () => {
		broadcast(windowManager, IPC_EVENTS.SESSIONS_CHANGED, undefined);
	};

	memoryWatcher.onChange = change => {
		broadcast(windowManager, IPC_EVENTS.MEMORY_CHANGED, change);
	};

	customThemesWatcher.onChange = themes => {
		broadcast(windowManager, IPC_EVENTS.THEMES_CHANGED, themes);
	};
	ipcMain.handle(IPC_COMMANDS.THEMES_LIST, () => readCustomThemes(customThemesWatcher.dir));
	ipcMain.handle(IPC_COMMANDS.THEMES_OPEN_FOLDER, async (): Promise<IpcOpenPathResult> => {
		const dir = customThemesWatcher.dir;
		try {
			await fsp.mkdir(dir, { recursive: true });
		} catch (err) {
			return { ok: false, error: err instanceof Error ? err.message : String(err) };
		}
		const openError = await shell.openPath(dir);
		return openError ? { ok: false, error: openError } : { ok: true, resolvedPath: dir };
	});
	ipcMain.handle(
		IPC_COMMANDS.THEMES_SAVE,
		async (_event, request: IpcSaveCustomThemeRequest): Promise<IpcSaveCustomThemeResult> => {
			const dir = customThemesWatcher.dir;
			try {
				const fileName = await saveCustomTheme(dir, request);
				return { ok: true, fileName, themes: await readCustomThemes(dir) };
			} catch (err) {
				return { ok: false, error: err instanceof Error ? err.message : String(err) };
			}
		},
	);
	ipcMain.handle(
		IPC_COMMANDS.THEMES_DELETE,
		async (_event, request: { fileName: string }): Promise<IpcDeleteCustomThemeResult> => {
			const dir = customThemesWatcher.dir;
			try {
				await deleteCustomTheme(dir, request.fileName, filePath => shell.trashItem(filePath));
				return { ok: true, themes: await readCustomThemes(dir) };
			} catch (err) {
				return { ok: false, error: err instanceof Error ? err.message : String(err) };
			}
		},
	);

	const logSubscribers = new Map<Electron.WebContents, () => void>();
	logWatcher.onLines = (lines, nextSequence) => {
		for (const sender of logSubscribers.keys()) {
			if (!sender.isDestroyed()) sender.send(IPC_EVENTS.LOG_LINE, { lines, nextSequence });
		}
	};
	ipcMain.on(IPC_COMMANDS.LOG_SUBSCRIPTION, (event, subscribed: unknown) => {
		if (!isStudioSender(event)) return;
		const sender = event.sender;
		if (subscribed === false) {
			logSubscribers.get(sender)?.();
			return;
		}
		if (subscribed !== true || logSubscribers.has(sender)) return;
		const close = () => {
			logSubscribers.delete(sender);
			sender.removeListener("did-start-navigation", navigating);
			sender.removeListener("render-process-gone", close);
			sender.removeListener("destroyed", close);
			if (!logSubscribers.size) logWatcher.stop();
		};
		const navigating = ({ isMainFrame, isSameDocument }: Electron.WebContentsDidStartNavigationEventParams) => {
			if (isMainFrame && !isSameDocument) close();
		};
		logSubscribers.set(sender, close);
		sender.on("did-start-navigation", navigating);
		sender.on("render-process-gone", close);
		sender.once("destroyed", close);
		void logWatcher.start();
	});

	// ========================================================================
	// IPC Command Handlers
	// ========================================================================
	ipcMain.on(IPC_COMMANDS.RUNTIME_ERROR_REPORT, (event, report: unknown) => {
		const win = BrowserWindow.fromWebContents(event.sender);
		writeRuntimeLog(report, {
			windowId: win?.webContents.id,
			cwd: win ? windowManager.recordFor(win)?.cwd : undefined,
		});
	});

	ipcMain.handle(IPC_COMMANDS.RUNTIME_LOG_PATH, () => runtimeLogPath());
	// Feedback dialog: last few runtime-error lines for the opt-in diagnostics
	// block. Tail-read so a large log doesn't have to be parsed end to end.
	ipcMain.handle(IPC_COMMANDS.RUNTIME_LOG_TAIL, async (_event, maxLines: unknown) => {
		const limit = typeof maxLines === "number" && maxLines > 0 ? Math.min(Math.floor(maxLines), 50) : 20;
		try {
			const stat = await fsp.stat(runtimeLogPath());
			const fd = await fsp.open(runtimeLogPath(), "r");
			try {
				const size = Math.min(stat.size, 256 * 1024);
				const { bytesRead, buffer } = await fd.read(Buffer.alloc(size), 0, size, stat.size - size);
				return buffer.subarray(0, bytesRead).toString("utf8").split("\n").filter(Boolean).slice(-limit);
			} finally {
				await fd.close();
			}
		} catch {
			return [];
		}
	});
	ipcMain.handle(IPC_COMMANDS.LOG_SNAPSHOT, async event => {
		if (!isStudioSender(event)) throw new Error("Logs are only available in WISA windows.");
		if (logSubscribers.has(event.sender)) await logWatcher.start();
		return logWatcher.getSnapshot();
	});

	// RPC command passthrough — always returns a response, never throws.
	// Throwing here causes "Error occurred in handler" console spam AND
	// Tray/dock are app-global OS surfaces; with N parallel windows each pushing
	// its own state, aggregate per-window instead of last-write-wins (which made
	// the indicator flap with push order) or focus-gating (which let it go
	// stale). Status aggregates across windows: any error > streaming > waiting
	// > idle; the displayed blob is the most recently pushed one, with its
	// status replaced by the aggregate.
	ipcMain.on(IPC_EVENTS.TRAY_STATE_PUSH, (event, state: TrayState) => {
		const winId = BrowserWindow.fromWebContents(event.sender)?.webContents.id;
		if (winId === undefined) return;
		trayStates.set(winId, state);
		const aggregate = aggregateTrayStatus([...trayStates.values()]);
		setTrayState({ ...state, status: aggregate });
	});

	// Run-progress (terminal.showProgress): aggregate per-window the same way —
	// any window working → working, else any waiting → waiting, else idle.
	ipcMain.on(IPC_EVENTS.PROGRESS_SET, (event, state: RunProgressState) => {
		const winId = BrowserWindow.fromWebContents(event.sender)?.webContents.id;
		if (winId === undefined) return;
		progressStates.set(winId, state);
		windowManager.setRunProgress(aggregateProgress([...progressStates.values()]));
	});

	ipcMain.handle(
		IPC_COMMANDS.WINDOW_IS_FULLSCREEN,
		event => BrowserWindow.fromWebContents(event.sender)?.isFullScreen() ?? false,
	);
	ipcMain.on(IPC_EVENTS.WINDOW_CAPTION_COLORS, (event, colors: CaptionColors) => {
		const win = BrowserWindow.fromWebContents(event.sender);
		const hex = /^#[0-9a-f]{6}$/i;
		if (win && hex.test(colors?.color) && hex.test(colors?.symbolColor)) windowManager.setCaptionColors(win, colors);
	});
	ipcMain.on(IPC_EVENTS.WINDOW_APP_MENU, (event, anchor: { x: number; y: number }) => {
		const win = BrowserWindow.fromWebContents(event.sender);
		if (!win) return;
		Menu.getApplicationMenu()?.popup({ window: win, x: Math.round(anchor.x), y: Math.round(anchor.y) });
	});

	const hydratedModels = new WeakMap<RpcClient, ModelInfo>();
	const preloadLocalModel = (
		win: BrowserWindow,
		sidecar: SidecarManager,
		client: RpcClient,
		tabId: string,
		model: ModelInfo | null | undefined,
	) => {
		const ownsActiveTab = () =>
			!win.isDestroyed() && sidecar.rpcClient === client && tabId === sidecarPool.activeTabForWindow(win);
		if (!ownsActiveTab()) return;
		if (!model) {
			hydratedModels.delete(client);
			return;
		}
		const previous = hydratedModels.get(client);
		if (previous?.id === model.id && previous.provider === model.provider && previous.baseUrl === model.baseUrl)
			return;
		hydratedModels.set(client, model);
		const isCurrent = () => hydratedModels.get(client) === model && ownsActiveTab();
		void deps.localModels.preloadModel(model, isCurrent).catch(error => {
			if (isCurrent()) writeRuntimeLog({ source: "local-models", message: String(error) });
		});
	};
	const dispatchRpcCommand = async (
		win: BrowserWindow,
		sidecar: SidecarManager | null,
		issuerTabId: string | null,
		payload: IpcRpcCommandPayload,
	) => {
		const client = sidecar?.rpcClient;
		if (!client || !sidecar) {
			return { id: payload.command.id, type: "response", success: false, error: "Sidecar not connected" };
		}
		if (sidecar.status !== "ready") {
			return {
				id: payload.command.id,
				type: "response",
				success: false,
				error: `Sidecar not ready (${sidecar.status})`,
			};
		}
		const { id: _id, ...cmd } = payload.command;
		if (
			cmd.type === "set_model" &&
			cmd.provider === LOCAL_MODEL_PROVIDER &&
			deps.localModels.isRemoving(cmd.modelId)
		) {
			return { id: _id, type: "response", success: false, error: "This local model is being removed" };
		}
		// F-OWN refuse-or-focus backstop: a switch_session onto a file a
		// DIFFERENT tab owns would double-attach it (the owner itself re-attaches
		// freely). Refuse BEFORE dispatch — the sidecar would attach for real
		// and silently diverge the owner's file. The renderer pre-check routes
		// to the owner; this catches the race.
		if (cmd.type === "switch_session") {
			const blocker = sidecarPool.foreignSessionOwner(issuerTabId, cmd.sessionPath);
			if (blocker) {
				return {
					id: _id,
					type: "response",
					command: "switch_session",
					success: false,
					error: "Session is already open in another tab",
					code: "session_owned_elsewhere",
					data: { ownerTabId: blocker.tabId, ownerWinId: blocker.winId },
				};
			}
		}
		const peerEpoch = issuerTabId && cmd.type === "get_state" ? sidecarPool.peerCwdEpoch(issuerTabId) : undefined;
		const notchEpoch = issuerTabId && cmd.type === "get_state" ? sidecarPool.notchStateEpoch(issuerTabId) : undefined;
		const finishPeerChange =
			issuerTabId &&
			(cmd.type === "switch_session" ||
				cmd.type === "new_session" ||
				cmd.type === "drop_session" ||
				cmd.type === "branch" ||
				cmd.type === "fork")
				? sidecarPool.beginPeerSessionChange(issuerTabId)
				: undefined;
		let peerChanged = true;
		try {
			const response = await client.command({ ...cmd, id: _id } as RpcCommand, payload.timeoutMs);
			const cancelled = (response.data as { cancelled?: boolean } | undefined)?.cancelled === true;
			peerChanged = response.success && !cancelled;
			// Explicit switches already know the destination. Other transitions and
			// the switch's actual cwd are captured by the state refresh in finally.
			if (issuerTabId && response.success) {
				if (cmd.type === "switch_session") {
					if (!cancelled) sidecarPool.noteSessionFile(issuerTabId, cmd.sessionPath);
				} else if (cmd.type === "set_model") {
					preloadLocalModel(win, sidecar, client, issuerTabId, response.data as ModelInfo | undefined);
				} else if (cmd.type === "get_state") {
					const state = response.data as RpcSessionState | undefined;
					sidecarPool.noteSessionState(issuerTabId, state, notchEpoch, peerEpoch);
					if (state?.cwd && state.cwd === sidecar.cwd && issuerTabId === sidecarPool.activeTabForWindow(win)) {
						windowManager.setRecordCwd(win, state.cwd);
						if (!state.isStreaming && !state.isCompacting)
							preloadLocalModel(win, sidecar, client, issuerTabId, state.model);
					}
				}
			}
			return response;
		} catch (err) {
			return {
				id: _id,
				type: "response",
				success: false,
				code: "rpc_delivery_unknown",
				error: err instanceof Error ? err.message : String(err),
			};
		} finally {
			await finishPeerChange?.(peerChanged);
		}
	};

	ipcMain.handle(IPC_COMMANDS.RPC_COMMAND, async (event, payload: IpcRpcCommandPayload) => {
		const win = BrowserWindow.fromWebContents(event.sender);
		if (!win) return { id: payload.command.id, type: "response", success: false, error: "No window" };
		const issuerTabId = sidecarPool.activeTabForWindow(win);
		return dispatchRpcCommand(win, sidecarPool.sidecarForWindow(win), issuerTabId, payload);
	});

	// RPC addressed at a specific tab. Split panes use this for every command;
	// the shared dispatcher preserves the same ownership/cwd bookkeeping as the
	// focused-tab path.
	ipcMain.handle(IPC_COMMANDS.RPC_COMMAND_FOR_TAB, async (event, payload: IpcRpcCommandForTabPayload) => {
		const win = BrowserWindow.fromWebContents(event.sender);
		if (!win) return { id: payload?.command?.id, type: "response", success: false, error: "No window" };
		const sidecar = sidecarPool.sidecarForTab(win, payload.tabId);
		return dispatchRpcCommand(win, sidecar, payload.tabId, payload);
	});

	// Extension UI respond — F-UI-ORIGIN: route to the sidecar that RAISED the
	// request (tracked by request id), not the window's active tab; the user
	// may have switched tabs while the dialog was open. Unknown ids (raised
	// before tracking, or after a restart) fall back to the active sidecar.
	ipcMain.handle(IPC_COMMANDS.EXTENSION_UI_RESPOND, (event, payload: IpcExtensionUiRespondPayload) => {
		const { response } = payload;
		if (typeof response?.id === "string" && sidecarPool.routeSideChannel(response.id, response, true)) return;
		sidecarFor(deps, event)?.sendSideChannel(response);
	});

	// Host tool result — same origin routing as extension UI (verified: the
	// raise path is per-sidecar, but a naive sidecarFor response route would
	// misroute to the active tab after a switch).
	ipcMain.handle(IPC_COMMANDS.HOST_TOOL_RESULT, (event, payload: IpcHostToolResultPayload) => {
		const { result } = payload;
		if (typeof result?.id === "string" && sidecarPool.routeSideChannel(result.id, result, true)) return;
		sidecarFor(deps, event)?.sendSideChannel(result);
	});

	// Host tool update — origin routing without unregistering: the result
	// frame follows and still needs the route.
	ipcMain.handle(IPC_COMMANDS.HOST_TOOL_UPDATE, (event, payload: IpcHostToolUpdatePayload) => {
		const { update } = payload;
		if (typeof update?.id === "string" && sidecarPool.routeSideChannel(update.id, update, false)) return;
		sidecarFor(deps, event)?.sendSideChannel(update);
	});

	// Host URI result — same origin routing as extension UI.
	ipcMain.handle(IPC_COMMANDS.HOST_URI_RESULT, (event, payload: IpcHostUriResultPayload) => {
		const { result } = payload;
		if (typeof result?.id === "string" && sidecarPool.routeSideChannel(result.id, result, true)) return;
		sidecarFor(deps, event)?.sendSideChannel(result);
	});

	// Sessions
	ipcMain.handle(IPC_COMMANDS.SESSIONS_LIST, async (event, payload: IpcSessionsListPayload) => {
		const scope = payload.scope === "local" ? "local" : "global";
		const sessions = await sessionIndex.list(scope, cwdFor(deps, event) ?? undefined);
		// Scheduled runs write ordinary session files; they open from the Tasks window instead.
		const runSessions = deps.schedulerHost?.runSessionPaths();
		return runSessions?.size ? sessions.filter(session => !runSessions.has(session.path)) : sessions;
	});

	ipcMain.handle(IPC_COMMANDS.SESSIONS_DELETE, async (_event, payload: IpcSessionsDeletePayload) => {
		if (typeof payload.sessionPath !== "string" || !payload.sessionPath.endsWith(".jsonl")) {
			throw new Error("Invalid session path");
		}
		const owner = sidecarPool.sessionOwner(payload.sessionPath);
		if (owner && sidecarPool.sessionOwnerIsLive(payload.sessionPath)) {
			const response = await sidecarPool.commandForIdleSession(payload.sessionPath, { type: "drop_session" });
			if (!response) throw new Error("Session is currently running");
			if (!response.success) throw new Error(response.error);
			const cancelled = (response.data as { cancelled?: boolean } | undefined)?.cancelled ?? false;
			if (cancelled) throw new Error("Session deletion was cancelled");
			return;
		}
		// Either no tab claims the file, or the claiming tab has no process (a
		// restored tab that was never shown). Nothing is loaded anywhere, so the
		// file IS the session — drop the tab's claim first so it cannot wake into
		// a path that no longer exists.
		if (owner) sidecarPool.noteSessionFile(owner.tabId, null);
		return sessionIndex.deleteSession(payload.sessionPath);
	});

	ipcMain.handle(IPC_COMMANDS.SESSIONS_RENAME, async (event, payload: IpcSessionsRenamePayload) => {
		if (typeof payload.sessionPath !== "string" || !payload.sessionPath.endsWith(".jsonl")) {
			throw new Error("Invalid session path");
		}
		const name = typeof payload.name === "string" ? payload.name.trim() : "";
		if (!name) throw new Error("Session name cannot be empty");
		const command: RpcCommand = { type: "set_session_name", name, sessionPath: payload.sessionPath };
		// An owner with no process has no in-memory title to keep in step, so the
		// rename is the same file edit it is for an unowned session.
		const liveOwner =
			sidecarPool.sessionOwner(payload.sessionPath) && sidecarPool.sessionOwnerIsLive(payload.sessionPath);
		let response = liveOwner ? await sidecarPool.commandForIdleSession(payload.sessionPath, command) : null;
		if (!liveOwner) {
			const caller = sidecarFor(deps, event);
			if (caller?.status === "ready" && caller.rpcClient) response = await caller.rpcClient.command(command);
		}
		if (!response) throw new Error(liveOwner ? "Session is currently running" : "Sidecar not connected");
		if (!response.success) throw new Error(response.error);
	});

	// Open a session (or a fresh project window) in a NEW parallel window with
	// its own sidecar. The calling window's sidecar is left running untouched -
	// this is the explicit parallel action. Returns false when the window
	// could not be created.
	// F-OWN: when the session is already attached to a tab, focus the owner
	// window (win.show()+win.focus() — the codebase's focus pattern, see
	// deep-link.ts/tray.ts) instead of spawning a second sidecar for the same
	// file; resolves true because the session ends up foregrounded either way.
	// Main binds and checkpoints the transcript before acknowledging the window,
	// without waiting for the renderer to load.
	ipcMain.handle(IPC_COMMANDS.SESSION_OPEN_NEW_WINDOW, async (event, payload: IpcSessionOpenNewWindowPayload) => {
		const sessionPath = typeof payload?.sessionPath === "string" ? payload.sessionPath : undefined;
		if (sessionPath) {
			const owner = deps.sidecarPool.sessionOwner(sessionPath);
			if (owner && deps.windowManager.focusWindowById(owner.winId)) return true;
		}
		const callerCwd = cwdFor(deps, event) ?? deps.initialCwd();
		const cwd = typeof payload?.cwd === "string" && payload.cwd.length > 0 ? payload.cwd : callerCwd;
		// The sidecar must start with the target file's stamped kind.
		const kind = sessionPath ? await sessionIndex.kindFor(sessionPath) : undefined;
		return deps.spawnWindow(cwd, sessionPath, kind) !== null;
	});

	// ========================================================================
	// Session tabs — in-window parallel sessions. Each tab owns a pooled
	// sidecar bound to the CALLING window (no new BrowserWindow); the pool
	// moves full event forwarding to the window's active tab. Routing derives
	// from event.sender, so a renderer can only touch its own window's tabs.
	// ========================================================================

	// Spawn a background tab. Null when the sidecar could not be created; the renderer decides
	// whether to activate it (SET_ACTIVE_TAB) — spawn itself never switches.
	// F-OWN: a sessionPath already attached to a tab returns
	// { tabId: null, ownerTabId, ownerWinId, refusal: "owned" } — the renderer
	// switches to (or focuses) the owner instead of double-attaching the file.
	// F-KIND: an explicit payload kind that disagrees with the file's stamped
	// kind returns { tabId: null, refusal: "kind-mismatch" } (I3); an omitted
	// payload kind defers to the file. Decision logic lives in tab-spawn.ts so
	// both refusal contracts are unit-testable without an Electron runtime.
	ipcMain.handle(IPC_COMMANDS.SPAWN_TAB, (event, payload: IpcSpawnTabPayload) => {
		const win = BrowserWindow.fromWebContents(event.sender);
		if (!win) return null;
		return spawnTabForWindow(
			{
				sidecarPool: deps.sidecarPool,
				sessionIndex,
				fallbackCwd: () => cwdFor(deps, event) ?? deps.initialCwd(),
				defaultWorkspace: ensureDefaultWorkspace,
			},
			win,
			payload,
		);
	});

	// Release a tab's sidecar. The window falls back to its initial no-tab
	// state when its last tab closes (welcome screen; handlers tolerate null).
	ipcMain.handle(IPC_COMMANDS.CLOSE_TAB, (event, payload: IpcCloseTabPayload) => {
		const win = BrowserWindow.fromWebContents(event.sender);
		if (!win || typeof payload?.tabId !== "string") return false;
		if (!deps.sidecarPool.sidecarForTab(win, payload.tabId)) return false;
		return deps.sidecarPool.releaseTab(payload.tabId);
	});

	// Move full event forwarding to the window's active tab (listeners move,
	// never duplicate). The renderer calls this before hydrateSession().
	ipcMain.handle(IPC_COMMANDS.SET_ACTIVE_TAB, (event, payload: IpcSetActiveTabPayload) => {
		const win = BrowserWindow.fromWebContents(event.sender);
		if (!win || typeof payload?.tabId !== "string") return false;
		return deps.sidecarPool.setActiveTab(win, payload.tabId);
	});

	ipcMain.handle(IPC_COMMANDS.SET_TAB_VIEW, (event, payload: IpcSetTabViewPayload) => {
		const win = BrowserWindow.fromWebContents(event.sender);
		if (!win || typeof payload?.focusedTabId !== "string" || !Array.isArray(payload.visibleTabIds)) return false;
		const groups = Array.isArray(payload.groups) ? payload.groups : undefined;
		return deps.sidecarPool.setTabView(win, payload.focusedTabId, payload.visibleTabIds, groups);
	});

	ipcMain.handle(IPC_COMMANDS.SET_TAB_ORDER, (event, payload: IpcSetTabOrderPayload) => {
		const win = BrowserWindow.fromWebContents(event.sender);
		if (!win || !Array.isArray(payload?.tabIds)) return false;
		return deps.sidecarPool.setTabOrder(win, payload.tabIds);
	});

	// Boot reconciliation: the window's tabs in acquisition order (the initial
	// sidecar is tab 0 — main minted its tabId at acquire).
	ipcMain.handle(IPC_COMMANDS.GET_TABS, (event, rendererAttach: unknown) => {
		const win = BrowserWindow.fromWebContents(event.sender);
		return win ? deps.sidecarPool.tabsForWindow(win, rendererAttach === true) : [];
	});

	// F-OWN: which tab/window owns a session file, if any. The renderer
	// belt-guards (open tab / open-in-new-window rows) consult this before
	// attempting an attach.
	ipcMain.handle(IPC_COMMANDS.GET_SESSION_OWNER, (_event, payload: IpcGetSessionOwnerPayload) => {
		return typeof payload?.sessionPath === "string" ? deps.sidecarPool.sessionOwner(payload.sessionPath) : null;
	});

	// Full-content search over session files (raw JSONL grep in main, scoped to
	// the same candidate set the list view would show).
	ipcMain.handle(IPC_COMMANDS.SESSIONS_SEARCH, async (event, payload: IpcSessionsSearchPayload) => {
		const scope = payload.scope === "local" ? "local" : "global";
		const query = typeof payload.query === "string" ? payload.query : "";
		const candidates = await sessionIndex.list(scope, cwdFor(deps, event) ?? undefined);
		return sessionIndex.searchContent(
			query,
			candidates.map(info => info.path),
		);
	});

	ipcMain.handle(
		IPC_COMMANDS.CONVERSATIONS_SEARCH,
		async (_event, payload: IpcConversationSearchPayload): Promise<ConversationSearchResponse> => {
			const query = typeof payload?.query === "string" ? payload.query.slice(0, 200) : "";
			const cwd = typeof payload?.cwd === "string" && payload.cwd ? payload.cwd : null;
			return deps.getConversationSearch().search(query, cwd);
		},
	);

	// Stats
	ipcMain.handle(IPC_COMMANDS.STATS_FETCH, async (_event, payload: IpcStatsFetchPayload) => {
		if (typeof payload.path !== "string") {
			throw new Error("Invalid stats path");
		}
		if (!statsClient.port) {
			// Nothing is listening: ask for it and let the caller keep waiting — but
			// only while a revive is actually possible, so a permanently dead stats
			// server ends in an error instead of an endless "loading".
			const revive = await deps.statsRestart();
			if (!statsClient.port) {
				return {
					error:
						revive === "exhausted"
							? "The bundled stats server is not running."
							: "The bundled stats server is not ready. Please retry shortly.",
					unavailable: revive !== "exhausted",
				};
			}
		}
		try {
			return await statsClient.fetch(payload.path, payload.params);
		} catch (err) {
			// A request that reached the server and failed is a failure, not a
			// booting server: the dashboard must show it, not retry for a budget.
			const msg = err instanceof Error ? err.message : String(err);
			return { error: msg, unavailable: false };
		}
	});

	// The dashboard's base URL (/trace deep-links into its hash routes).
	ipcMain.handle(IPC_COMMANDS.STATS_URL, async (): Promise<IpcStatsUrlResult> => {
		if (!statsClient.port) {
			const revive = await deps.statsRestart();
			if (!statsClient.port) return { url: null, unavailable: revive !== "exhausted" };
		}
		return { url: `http://127.0.0.1:${statsClient.port}` };
	});

	ipcMain.handle(
		IPC_COMMANDS.BENCH_RUN,
		async (event, options: IpcBenchmarkRunOptions): Promise<IpcBenchmarkRunResult> => {
			const binaryPath = deps.benchmarkBinaryPath;
			const cwd = cwdFor(deps, event);
			if (!binaryPath) return { success: false, error: "Bundled omp is unavailable" };
			if (!cwd) return { success: false, error: "No active workspace" };
			const senderId = event.sender.id;
			const runner = benchmarkRunners.get(senderId) ?? new BenchmarkRunner();
			benchmarkRunners.set(senderId, runner);
			try {
				return await runner.run(binaryPath, cwd, options, await deps.benchmarkEnv());
			} finally {
				if (!runner.running) benchmarkRunners.delete(senderId);
			}
		},
	);
	ipcMain.handle(IPC_COMMANDS.BENCH_ABORT, event => benchmarkRunners.get(event.sender.id)?.abort() ?? false);

	ipcMain.on(IPC_COMMANDS.APP_FILE_DRAFTS, (event, dirty: unknown) => {
		const owner = BrowserWindow.fromWebContents(event.sender);
		if (owner && event.senderFrame === event.sender.mainFrame && typeof dirty === "boolean")
			setWindowFileDrafts(owner.webContents.id, dirty);
		event.returnValue = null;
	});

	// Renderer-initiated quit (the `quit` command). Straight to the guard, never
	// `window.close()`: closing the focused window only hides the rest of the
	// session behind it.
	ipcMain.on(IPC_COMMANDS.APP_QUIT, () => {
		app.quit();
	});

	// System
	ipcMain.handle(IPC_COMMANDS.SYSTEM_INFO, () => ({
		appVersion: appVersion(),
		platform: process.platform,
		arch: process.arch,
		osRelease: os.release(),
		electron: process.versions.electron ?? "?",
		chrome: process.versions.chrome ?? "?",
		node: process.versions.node ?? "?",
	}));
	ipcMain.handle(NETWORK_STATUS_CHANNEL, event => {
		const win = BrowserWindow.fromWebContents(event.sender);
		if (!win || !windowManager.recordFor(win) || event.senderFrame !== event.sender.mainFrame)
			return { state: "unavailable" };
		return networkStatus.get();
	});
	ipcMain.handle(IPC_COMMANDS.SYSTEM_OPEN_EXTERNAL, async (_event, url: string) => {
		if (typeof url === "string" && /^https?:\/\//i.test(url)) {
			await shell.openExternal(url);
		}
	});
	ipcMain.handle(IPC_COMMANDS.SYSTEM_FETCH_REMOTE_IMAGE, (_event, url: unknown) => fetchRemoteImage(url));
	ipcMain.handle(IPC_COMMANDS.SYSTEM_OPEN_TERMINAL, async (event, tabId: unknown): Promise<IpcOpenPathResult> => {
		if (typeof tabId !== "string" || !tabId.trim()) return { ok: false, error: "invalid-tab" };
		const cwd = cwdFor(deps, event, tabId);
		if (!cwd) return { ok: false, error: "invalid-tab" };
		return openSystemTerminal(cwd);
	});

	// Tool-card path links — open a file in the system editor. "~" expands,
	// relative paths resolve inside the calling window's workspace (escapes
	// refused), absolute paths pass through: the agent can legitimately touch
	// files outside the workspace. When no editor association exists, reveal
	// the file in the file manager instead of failing.
	ipcMain.handle(IPC_COMMANDS.SYSTEM_OPEN_PATH, async (event, target: string): Promise<IpcOpenPathResult> => {
		if (typeof target !== "string" || !target.trim()) return { ok: false, error: "Empty path" };
		const absolute = toAbsolutePath(target, cwdFor(deps, event));
		if ("error" in absolute) return { ok: false, error: absolute.error };
		const resolved = absolute.path;
		// A stale tool card can reference a file that no longer exists (or never
		// did outside the workspace). Both openPath and showItemInFolder fail
		// silently on missing paths, so detect it here and let the link toast.
		try {
			await fsp.access(resolved);
		} catch {
			return { ok: false, error: "File not found" };
		}
		const openError = await shell.openPath(resolved);
		if (!openError) return { ok: true, resolvedPath: resolved };
		shell.showItemInFolder(resolved);
		return { ok: true, resolvedPath: resolved };
	});

	// Paths in replies and tool output become links only once they name
	// something on disk, so prose like "and/or" never links to nothing.
	ipcMain.handle(
		IPC_COMMANDS.SYSTEM_RESOLVE_PATHS,
		async (
			event,
			payload: { paths?: unknown; tabId?: string; workspaceOnly?: boolean },
		): Promise<Array<IpcResolvedPath | null>> => {
			const paths = Array.isArray(payload?.paths) ? payload.paths.slice(0, 500) : [];
			const cwd = cwdFor(deps, event, payload?.tabId);
			return Promise.all(
				paths.map(target =>
					typeof target === "string" && isSessionOutputPath(target)
						? resolveSessionOutputPath(target, sessionFileFor(deps, event, payload?.tabId))
						: payload.workspaceOnly === true
							? resolveWorkspacePreview(target, cwd)
							: resolveExistingPath(target, cwd),
				),
			);
		},
	);

	ipcMain.handle(IPC_COMMANDS.SYSTEM_REVEAL_PATH, async (event, target: string): Promise<IpcOpenPathResult> => {
		const resolved = await resolveExistingPath(target, cwdFor(deps, event));
		if (!resolved) return { ok: false, error: "File not found" };
		shell.showItemInFolder(resolved.absolutePath);
		return { ok: true, resolvedPath: resolved.absolutePath };
	});

	ipcMain.handle(
		IPC_COMMANDS.SYSTEM_SAVE_DIALOG,
		async (event, defaultPath?: string, filters?: { name: string; extensions: string[] }[]) => {
			const win = BrowserWindow.fromWebContents(event.sender);
			if (!win) return null;
			const result = await dialog.showSaveDialog(win, {
				defaultPath: defaultPath ?? "session.html",
				filters: filters ?? [{ name: "HTML", extensions: ["html"] }],
			});
			return result.canceled ? null : (result.filePath ?? null);
		},
	);

	ipcMain.handle(IPC_COMMANDS.SYSTEM_EXPORT_OFFICE_THEME, async (event, text: unknown) => {
		const owner = BrowserWindow.fromWebContents(event.sender);
		if (!owner || !windowManager.recordFor(owner) || event.senderFrame !== event.sender.mainFrame)
			throw new Error("Untrusted Office theme export sender");
		if (typeof text !== "string" || Buffer.byteLength(text, "utf8") > OFFICE_THEME_FILE_LIMIT)
			throw new Error("Invalid Office theme export size");
		const result = await dialog.showSaveDialog(owner, {
			defaultPath: "wisa-office.json",
			filters: [{ name: "JSON", extensions: ["json"] }],
		});
		if (result.canceled || !result.filePath || owner.isDestroyed()) return false;
		await fsp.writeFile(result.filePath, text, { encoding: "utf8", mode: 0o600 });
		return true;
	});

	ipcMain.handle(
		IPC_COMMANDS.SYSTEM_OPEN_DIALOG,
		async (event, filters?: { name: string; extensions: string[] }[], options?: { directory?: boolean }) => {
			const win = BrowserWindow.fromWebContents(event.sender);
			if (!win) return null;
			const result = await dialog.showOpenDialog(win, {
				properties: options?.directory ? ["openDirectory", "createDirectory"] : ["openFile", "multiSelections"],
				filters: filters ?? [],
			});
			return result.canceled ? null : result.filePaths;
		},
	);

	ipcMain.handle(IPC_COMMANDS.SYSTEM_CLIPBOARD_READ, () => {
		return clipboard.readText();
	});
	ipcMain.handle(IPC_COMMANDS.SYSTEM_CLIPBOARD_WRITE, (event, text: string) => {
		const win = BrowserWindow.fromWebContents(event.sender);
		if (!win || !windowManager.recordFor(win) || event.senderFrame !== event.sender.mainFrame) {
			throw new Error("Clipboard write is restricted to the main workspace.");
		}
		clipboard.writeText(text);
	});

	// /record output: the path comes from the user's own save dialog.
	ipcMain.handle(IPC_COMMANDS.RECORDER_SAVE, async (_event, payload: { path?: string; data?: ArrayBuffer }) => {
		if (typeof payload?.path !== "string" || payload.path.length === 0) return { ok: false, error: "No path" };
		if (!(payload.data instanceof ArrayBuffer)) return { ok: false, error: "No recording data" };
		try {
			await fsp.writeFile(payload.path, Buffer.from(payload.data));
			return { ok: true };
		} catch (err) {
			return { ok: false, error: err instanceof Error ? err.message : String(err) };
		}
	});

	const synthesizing = new WeakMap<Electron.WebContents, AbortController>();
	ipcMain.handle(IPC_COMMANDS.SPEECH_CANCEL_VIETNAMESE, event => {
		synthesizing.get(event.sender)?.abort();
	});
	ipcMain.handle(IPC_COMMANDS.SPEECH_SYNTHESIZE_VIETNAMESE, async (event, text: string) => {
		const sender = event.sender;
		synthesizing.get(sender)?.abort();
		const controller = new AbortController();
		synthesizing.set(sender, controller);
		const onDestroyed = () => controller.abort();
		sender.once("destroyed", onDestroyed);
		try {
			const audio = await synthesizeVietnameseSpeech(text.trim(), controller.signal);
			return { audio };
		} catch (cause) {
			return { error: cause instanceof Error ? cause.message : String(cause) };
		} finally {
			if (!sender.isDestroyed()) sender.removeListener("destroyed", onDestroyed);
			if (synthesizing.get(sender) === controller) synthesizing.delete(sender);
		}
	});

	ipcMain.handle(IPC_COMMANDS.SYSTEM_NOTIFY, (event, payload: IpcNotifyPayload) => {
		if (typeof payload.title === "string") {
			// Dedupe within a window (a turn can emit the same notification from
			// several renderers), but NOT across windows — two parallel sessions
			// finishing in different windows are distinct events the user wants.
			const winId = BrowserWindow.fromWebContents(event.sender)?.webContents.id ?? 0;
			const key = `${winId}${payload.title}${payload.body ?? ""}`;
			const now = Date.now();
			if (key === lastNotifyKey && now - lastNotifyAt < 1500) return;
			lastNotifyKey = key;
			lastNotifyAt = now;
			new Notification({ title: payload.title, body: payload.body ?? "" }).show();
		}
	});

	// Phone access (src/main/collab-phone.ts): the agent owns the rooms, main
	// only relays its per-tab collab RPCs and applies `collab.autoStart` to GUI
	// tabs — which `--mode rpc-ui` would otherwise ignore.
	ipcMain.handle(IPC_COMMANDS.COLLAB_PHONE_SNAPSHOT, async event => {
		const win = BrowserWindow.fromWebContents(event.sender);
		if (!win) return { autoStart: deps.collabPhone.autoStart, tabs: [] };
		return await deps.collabPhone.snapshot(win);
	});
	ipcMain.handle(IPC_COMMANDS.COLLAB_PHONE_START, async (event, payload: IpcCollabPhoneTabPayload) => {
		const win = BrowserWindow.fromWebContents(event.sender);
		if (!win) throw new Error("No window");
		return await deps.collabPhone.start(win, payload.tabId);
	});
	ipcMain.handle(IPC_COMMANDS.COLLAB_PHONE_STOP, async (event, payload: IpcCollabPhoneTabPayload) => {
		const win = BrowserWindow.fromWebContents(event.sender);
		if (!win) throw new Error("No window");
		return await deps.collabPhone.stop(win, payload.tabId);
	});
	ipcMain.handle(IPC_COMMANDS.COLLAB_PHONE_SET_AUTO_START, async (event, payload: IpcCollabPhoneAutoStartPayload) => {
		const win = BrowserWindow.fromWebContents(event.sender);
		if (!win) throw new Error("No window");
		const mode = payload?.mode;
		if (mode !== "off" && mode !== "view" && mode !== "control") throw new Error("Invalid collab.autoStart mode");
		return await deps.collabPhone.setAutoStart(win, mode);
	});

	// Phone hub (src/main/phone-hub.ts): one link for every session. Off until
	// the user turns it on, and every handler returns the full state so the
	// dialog never has to guess whether a link is still live.
	ipcMain.handle(IPC_COMMANDS.PHONE_HUB_START, async () => {
		await deps.phoneHub.start();
		return phoneHubState(deps);
	});
	ipcMain.handle(IPC_COMMANDS.PHONE_HUB_STOP, () => {
		deps.phoneHub.stop();
		return phoneHubState(deps);
	});
	ipcMain.handle(IPC_COMMANDS.PHONE_HUB_REVOKE, async () => {
		await deps.phoneHub.revoke();
		return phoneHubState(deps);
	});
	ipcMain.handle(IPC_COMMANDS.PHONE_HUB_STATE, () => phoneHubState(deps));

	// Preferences
	ipcMain.handle(IPC_COMMANDS.PREFS_GET, (_event, payload: IpcPrefsGetPayload) => {
		if (payload.key) {
			return prefsStore.get(payload.key);
		}
		return prefsStore.store;
	});

	ipcMain.handle(IPC_COMMANDS.PREFS_SET, (event, payload: IpcPrefsSetPayload) => {
		if (typeof payload.key !== "string") {
			throw new Error("Invalid preference key");
		}
		if (payload.key === NETWORK_LOOKUP_PREF) {
			const win = BrowserWindow.fromWebContents(event.sender);
			if (
				!win ||
				!windowManager.recordFor(win) ||
				event.senderFrame !== event.sender.mainFrame ||
				typeof payload.value !== "boolean"
			)
				throw new Error("Invalid network lookup preference");
		}
		if (payload.key === OFFICE_PREFS_KEY || payload.key.startsWith(`${OFFICE_PREFS_KEY}.`)) {
			throw new Error("Use the Office preferences channel");
		}
		prefsStore.set(payload.key, payload.value);
		if (payload.key === NETWORK_LOOKUP_PREF) invalidateNetworkStatus();
		// Spawn-time preferences must also replace a spare booted under the old values.
		if (payload.key === "proxyUrl" || payload.key === "proxyDirect") {
			sidecarPool.refreshSpare();
		}
		if (payload.key === "language" && isLanguagePreference(payload.value)) {
			createMenu(windowManager, deps.spawnWindow);
			notch.refreshLanguage();
			for (const window of BrowserWindow.getAllWindows()) {
				window.webContents.send(IPC_EVENTS.LANGUAGE_CHANGED, payload.value);
			}
		}
		// Saved shortcuts: menu accelerators and the system-wide show/hide shortcut
		// follow at once, and every other window re-reads its keymap.
		if (payload.key === KEYMAP_OVERRIDES_PREF || payload.key === KEYMAP_DISABLED_PREF) {
			applyWindowToggle();
			createMenu(windowManager, deps.spawnWindow);
			// Not the saving window: it already holds the newer state, and a reload
			// racing its next save would flash the older one back.
			for (const window of BrowserWindow.getAllWindows()) {
				if (window.webContents !== event.sender) window.webContents.send(IPC_EVENTS.KEYMAP_CHANGED);
			}
		}
	});

	let officeRevision = 0;
	const readOfficePrefs = (): IpcOfficePrefsSnapshot => ({
		revision: officeRevision,
		value: prefsStore.get(OFFICE_PREFS_KEY),
	});
	ipcMain.handle(IPC_COMMANDS.OFFICE_PREFS_GET, readOfficePrefs);
	ipcMain.handle(
		IPC_COMMANDS.OFFICE_PREFS_SAVE,
		(event, revision: number, value: unknown): IpcOfficePrefsWriteResult => {
			const owner = BrowserWindow.fromWebContents(event.sender);
			if (!owner || !windowManager.recordFor(owner) || event.senderFrame !== event.sender.mainFrame)
				throw new Error("Untrusted Office preferences sender");
			if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid Office preferences");
			// A renderer with an older snapshot must apply its edit to the newest saved data.
			if (revision !== officeRevision) return { current: readOfficePrefs() };
			prefsStore.set(OFFICE_PREFS_KEY, value);
			const snapshot = { revision: ++officeRevision, value };
			for (const window of windowManager.getAllWindows()) {
				if (window !== owner) window.webContents.send(IPC_EVENTS.OFFICE_PREFS_CHANGED, snapshot);
			}
			return { revision: snapshot.revision };
		},
	);

	let resettingSettings = false;
	const resetBlocked = () => quitNeedsConfirmation(quitRisk()) || hasUnsavedFileDrafts();
	ipcMain.handle(IPC_COMMANDS.PREFS_RESET_SETTINGS, async event => {
		if (resettingSettings || resetBlocked()) return "busy";
		const sidecar = sidecarFor(deps, event);
		if (sidecar?.status !== "ready" || !sidecar.rpcClient) return "offline";
		resettingSettings = true;
		try {
			const response = await sidecar.rpcClient.command({ type: "reset_settings" });
			if (!response.success) throw new Error(response.error);
			const preserved = Object.entries(prefsStore.store).filter(([key]) => !RESETTABLE_GUI_PREFS.has(key));
			prefsStore.store = Object.fromEntries(preserved);
			invalidateNetworkStatus();
			notch.configure(undefined);
			sidecarPool.refreshSpare();
			// Another window may have started work while Core flushed to disk.
			if (resetBlocked()) return "saved";
			requestRestart();
			return "restarting";
		} finally {
			resettingSettings = false;
		}
	});

	ipcMain.handle(IPC_COMMANDS.PREFS_WINDOW_TOGGLE_STATUS, () => windowToggleStatus());
	ipcMain.handle(IPC_COMMANDS.PREFS_KEYBOARD_LAYOUT, (_event, layout: unknown) => updateKeyboardLayout(layout));

	ipcMain.handle(IPC_COMMANDS.PREFS_UPDATE_LAUNCH_PROFILE, (_event, payload: IpcUpdateLaunchProfilePayload) => {
		if (
			typeof payload?.cwd !== "string" ||
			!path.isAbsolute(payload.cwd) ||
			!payload.patch ||
			typeof payload.patch !== "object" ||
			Array.isArray(payload.patch)
		)
			throw new Error("Invalid launch profile update");
		// The entire read/merge/write stays synchronous in Main: concurrent windows
		// can change different fields or workspaces without replacing each other.
		const raw = prefsStore.get("launchProfiles");
		const profiles: Record<string, unknown> = raw && typeof raw === "object" && !Array.isArray(raw) ? { ...raw } : {};
		const profile = parseLaunchProfile({ ...parseLaunchProfile(profiles[payload.cwd]), ...payload.patch });
		if (Object.keys(profile).length) profiles[payload.cwd] = profile;
		else delete profiles[payload.cwd];
		prefsStore.set("launchProfiles", profiles);
		sidecarPool.refreshSpare();
		return profile;
	});

	// Sidecar control
	ipcMain.handle(IPC_COMMANDS.SIDECAR_RESTART, (event, payload?: IpcSidecarRestartPayload) => {
		const win = BrowserWindow.fromWebContents(event.sender);
		if (!win) throw new Error("No window");
		const sidecar =
			typeof payload?.tabId === "string"
				? sidecarPool.sidecarForTab(win, payload.tabId)
				: sidecarPool.sidecarForWindow(win);
		if (!sidecar) throw new Error("Unknown tab");
		const sessionPath =
			typeof payload?.sessionPath === "string" && payload.sessionPath ? payload.sessionPath : undefined;
		// A tab's session file is written with its first message. Restarted
		// before then, it has no file for `--session` to open (the agent exits
		// "Session not found") and nothing to keep, so it starts as a new
		// session rather than auto-resuming an older one from the folder.
		if (sessionPath && !existsSync(sessionPath)) sidecar.restart(undefined, undefined, { fresh: true });
		else sidecar.restart(undefined, sessionPath);
	});

	ipcMain.handle(IPC_COMMANDS.SIDECAR_SELECT_PROJECT, async event => {
		const win = BrowserWindow.fromWebContents(event.sender);
		if (!win) return null;
		const sidecar = sidecarFor(deps, event);
		if (!sidecar) return null;
		const result = await dialog.showOpenDialog(win, {
			title: mainT("dialog.openProject"),
			defaultPath: sidecar.cwd,
			properties: ["openDirectory", "createDirectory"],
		});
		if (result.canceled || !result.filePaths[0]) return null;

		const cwd = result.filePaths[0];
		prefsStore.set("lastProject", cwd);
		// Per-window project switch: restart only this window's sidecar and keep
		// the window record in sync (menu "New Window" reads cwd from it).
		windowManager.setRecordCwd(win, cwd);
		sidecar.restart(cwd);
		return cwd;
	});

	// Switch to a KNOWN workspace directory (no native picker): used by the
	// workspace manager to jump to a recent project. Validates the directory
	// exists, then restarts the sidecar there (same tail as select-project).
	ipcMain.handle(IPC_COMMANDS.SIDECAR_SET_PROJECT, async (event, payload: { cwd?: string }) => {
		const cwd = payload?.cwd;
		if (typeof cwd !== "string" || cwd.length === 0) return false;
		const sidecar = sidecarFor(deps, event);
		if (!sidecar) return false;
		try {
			if (!(await fsp.stat(cwd)).isDirectory()) return false;
		} catch {
			return false;
		}
		prefsStore.set("lastProject", cwd);
		const win = BrowserWindow.fromWebContents(event.sender);
		if (win) windowManager.setRecordCwd(win, cwd);
		sidecar.restart(cwd);
		return true;
	});

	ipcMain.handle(IPC_COMMANDS.SIDECAR_DEFAULT_WORKSPACE, () => ensureDefaultWorkspace());

	ipcMain.handle(LOCAL_MODEL_CHANNELS.inspect, event => {
		if (!isStudioSender(event)) throw new Error("Local models are only available in WISA windows.");
		return deps.localModels.inspect();
	});
	ipcMain.handle(LOCAL_MODEL_CHANNELS.discoverGpus, event => {
		if (!isStudioSender(event)) throw new Error("Local models are only available in WISA windows.");
		return deps.localModels.discoverGpus();
	});
	ipcMain.handle(LOCAL_MODEL_CHANNELS.gpu, (event, id: unknown) => {
		if (!isStudioSender(event)) throw new Error("Local models are only available in WISA windows.");
		return deps.localModels.setGpu(id);
	});
	ipcMain.handle(LOCAL_MODEL_CHANNELS.search, (event, options: unknown) => {
		if (!isStudioSender(event)) throw new Error("Local models are only available in WISA windows.");
		return deps.localModels.search(options);
	});
	ipcMain.handle(LOCAL_MODEL_CHANNELS.variants, (event, family: unknown) => {
		if (!isStudioSender(event)) throw new Error("Local models are only available in WISA windows.");
		return deps.localModels.variants(family);
	});
	const localDownloads = (event: Electron.IpcMainInvokeEvent) => {
		if (!isStudioSender(event)) throw new Error("Local models are only available in WISA windows.");
		return deps.localModels;
	};
	ipcMain.handle(LOCAL_MODEL_CHANNELS.downloads, event => localDownloads(event).downloads());
	ipcMain.handle(LOCAL_MODEL_CHANNELS.enqueue, (event, id: unknown) => localDownloads(event).enqueue(id));
	ipcMain.handle(LOCAL_MODEL_CHANNELS.cancel, (event, id: unknown) => localDownloads(event).cancel(id));
	ipcMain.handle(LOCAL_MODEL_CHANNELS.remove, async (event, value: unknown) => {
		const models = localDownloads(event);
		const readyClients = () =>
			sidecarPool.allTabs().flatMap(({ win, tab }) => {
				const client = tab.status === "ready" && sidecarPool.sidecarForTab(win, tab.tabId)?.rpcClient;
				return client ? [client] : [];
			});
		const result = await models.remove(value, async (id, baseUrl) => {
			const states = await Promise.all(readyClients().map(client => client.command({ type: "get_state" }, 5_000)));
			return states.some(state => {
				if (!state.success) throw new Error(state.error);
				const model = (state.data as RpcSessionState).model;
				return (
					model?.provider === LOCAL_MODEL_PROVIDER &&
					model.baseUrl === baseUrl &&
					model.id.toLowerCase() === id.toLowerCase()
				);
			});
		});
		if (result === "removed") {
			for (const win of windowManager.getAllWindows()) {
				if (!win.isDestroyed()) win.webContents.send(LOCAL_MODEL_CHANNELS.removed);
			}
			for (const client of readyClients()) {
				void client
					.command({ type: "get_available_models", forceRefresh: true, provider: LOCAL_MODEL_PROVIDER }, 30_000)
					.catch(() => {});
			}
		}
		return result;
	});
	ipcMain.handle(LOCAL_MODEL_CHANNELS.turbo, (event, enabled: unknown) => localDownloads(event).setTurbo(enabled));
	ipcMain.handle(LOCAL_MODEL_CHANNELS.fastResponseModels, event => localDownloads(event).fastResponseModels());
	ipcMain.handle(LOCAL_MODEL_CHANNELS.fastResponse, (event, id: unknown, enabled: unknown) =>
		localDownloads(event).setFastResponse(id, enabled),
	);

	ipcMain.handle(IPC_COMMANDS.MODELS_PROVIDERS_LIST, () => {
		return listModelsProviders();
	});

	ipcMain.handle(IPC_COMMANDS.MODELS_PROVIDER_UPSERT, (_event, input: CustomProviderInput) => {
		upsertModelsProvider(input);
	});

	ipcMain.handle(IPC_COMMANDS.MODELS_PROVIDER_DELETE, (_event, id: string) => {
		deleteModelsProvider(id);
	});

	// "Edit config" — open the agent's models.yml in the configured editor. The
	// file is created with a minimal skeleton when missing so there is always
	// something to edit; when no editor association exists, reveal it in the
	// file manager instead.
	ipcMain.handle(IPC_COMMANDS.MODELS_CONFIG_OPEN, async () => {
		const file = modelsPath();
		if (!existsSync(file)) {
			await fsp.mkdir(path.dirname(file), { recursive: true });
			await fsp.writeFile(file, "# Custom model providers.\nproviders: {}\n", "utf8");
		}
		const editor = readConfigEditor(prefsStore.get(CONFIG_EDITOR_PREF));
		const opened =
			process.platform === "darwin" && editor !== "system"
				? await openMacConfigEditor(file, editor)
				: (await shell.openPath(file)) === "";
		if (!opened) shell.showItemInFolder(file);
		return { path: file, opened };
	});

	// Workspace filesystem — node:fs against the calling window's cwd; works
	// without a live sidecar session and never throws (renderer reads ok/error).
	ipcMain.handle(IPC_COMMANDS.FS_LIST, async (event, payload: IpcFsListPayload) => {
		const rootAbs = cwdFor(deps, event, payload.tabId);
		if (!rootAbs) return { ok: false, entries: [], truncated: false, error: "No workspace" };
		const prefix = (typeof payload.path === "string" ? payload.path : "")
			.replace(/\\/g, "/")
			.replace(/^\.\//, "")
			.replace(/^\/+|\/+$/g, "");
		const dirAbs = resolveWithin(rootAbs, prefix);
		if (!dirAbs) {
			return { ok: false, entries: [], truncated: false, error: "Path escapes the workspace" };
		}
		const state: WalkState = {
			rules: await loadIgnoreRules(rootAbs),
			maxDepth: clampInt(payload.maxDepth, 1, FS_LIST_MAX_DEPTH, FS_LIST_DEFAULT_DEPTH),
			maxFiles: clampInt(payload.maxEntries, 1, FS_LIST_MAX_FILES_CAP, FS_LIST_DEFAULT_MAX_FILES),
			fileCount: 0,
			truncated: false,
		};
		try {
			const stat = await fsp.stat(dirAbs);
			if (!stat.isDirectory()) {
				return { ok: false, entries: [], truncated: false, error: "Not a directory" };
			}
			const entries = await walkWorkspace(dirAbs, prefix, 0, state);
			return { ok: true, entries, truncated: state.truncated };
		} catch (err) {
			return {
				ok: false,
				entries: [],
				truncated: state.truncated,
				error: err instanceof Error ? err.message : String(err),
			};
		}
	});

	ipcMain.handle(IPC_COMMANDS.FS_EXPLORE, async (event, payload: IpcFsExplorePayload) => {
		const senderId = event.sender.id;
		const query = typeof payload?.query === "string" ? payload.query.trim() : undefined;
		if (query !== undefined) fileSearches.get(senderId)?.abort();
		if (query === "") return { ok: true, entries: [], truncated: false };
		const root = cwdFor(deps, event, payload?.tabId);
		if (!root) return { ok: false, entries: [], truncated: false, error: "No workspace" };
		const search = query ? new AbortController() : undefined;
		const cancel = () => search?.abort();
		if (search) {
			fileSearches.set(senderId, search);
			event.sender.once("destroyed", cancel);
		}
		try {
			const defaults = FS_IGNORED_DEFAULTS.filter(name => !["build", "dist", "out", "target"].includes(name));
			const rules = payload?.showIgnored === true ? [] : await loadIgnoreRules(root, defaults);
			const ignored = (relative: string, directory: boolean) => isIgnored(rules, relative, directory);
			const entries = query
				? await searchWorkspace(root, query, ignored, search?.signal)
				: await browseWorkspace(root, typeof payload?.path === "string" ? payload.path : "", ignored);
			return { ok: true, entries, truncated: false };
		} catch (error) {
			return {
				ok: false,
				entries: [],
				truncated: false,
				error: error instanceof Error ? error.message : String(error),
			};
		} finally {
			if (search) {
				event.sender.removeListener("destroyed", cancel);
				if (fileSearches.get(senderId) === search) fileSearches.delete(senderId);
			}
		}
	});

	ipcMain.handle(IPC_COMMANDS.FS_OPEN_EDIT, (event, payload: IpcFsEditPayload) =>
		isSessionOutputPath(payload?.path ?? "")
			? { ok: false, reason: "readOnly" }
			: openWorkspaceEdit(cwdFor(deps, event, payload?.tabId), payload?.path),
	);
	ipcMain.handle(IPC_COMMANDS.FS_SAVE_EDIT, (event, payload: IpcFsSaveEditPayload) =>
		isSessionOutputPath(payload?.path ?? "")
			? { ok: false, reason: "readOnly" }
			: saveWorkspaceEdit(cwdFor(deps, event, payload?.tabId), payload?.path, payload?.revision, payload?.content),
	);
	ipcMain.handle(IPC_COMMANDS.FS_MUTATE, async (event, payload: IpcFsMutatePayload): Promise<IpcFsMutateResult> => {
		const tabId = payload?.tabId;
		if (typeof tabId !== "string" || !tabId) return { ok: false, error: "No workspace" };
		const cwd = cwdFor(deps, event, tabId);
		if (!cwd) return { ok: false, error: "No workspace" };
		const protectedRoots = [deps.sessionIndex.sessionsDir, path.join(agentTempDir(), "omp-local")];
		const sessionFile = sessionFileFor(deps, event, tabId);
		if (sessionFile?.endsWith(".jsonl")) protectedRoots.push(sessionFile.slice(0, -".jsonl".length));
		return mutateWorkspaceFile(cwd, payload, file => shell.trashItem(file), protectedRoots);
	});

	ipcMain.handle(IPC_COMMANDS.FS_READ, async (event, payload: IpcFsReadPayload) => {
		const fail = (error: string) => ({ ok: false, content: "", truncated: false, binary: false, size: 0, error });
		if (typeof payload.path !== "string" || payload.path.length === 0) {
			return fail("Invalid path");
		}
		const absolute = await previewPathFor(deps, event, payload.path, payload.tabId);
		if ("error" in absolute) return fail(absolute.error);
		const abs = absolute.path;
		const maxBytes = clampInt(payload.maxBytes, 1, FS_READ_MAX_BYTES_CAP, FS_READ_DEFAULT_MAX_BYTES);
		try {
			const stat = await fsp.stat(abs);
			if (!stat.isFile()) {
				return fail("Not a file");
			}
			const handle = await fsp.open(abs, "r");
			try {
				const length = Math.min(stat.size, maxBytes + 1);
				const buffer = Buffer.alloc(length);
				const { bytesRead } = await handle.read(buffer, 0, length, 0);
				const slice = buffer.subarray(0, bytesRead);
				if (slice.includes(0)) {
					return { ok: true, content: "", truncated: false, binary: true, size: stat.size };
				}
				return {
					ok: true,
					content: slice.subarray(0, Math.min(bytesRead, maxBytes)).toString("utf8"),
					truncated: stat.size > maxBytes,
					binary: false,
					size: stat.size,
				};
			} finally {
				await handle.close();
			}
		} catch (err) {
			return fail(err instanceof Error ? err.message : String(err));
		}
	});

	// Image read for markdown images in model output (`![alt](…)`) and the Files
	// panel. Relative paths stay workspace-confined; absolute paths and `~` are
	// readable because the bytes never leave the local <img> (no exfil channel),
	// and readImageFile only lets real images under its size cap through.
	ipcMain.handle(IPC_COMMANDS.FS_READ_IMAGE, async (event, payload: IpcFsReadImagePayload) => {
		const fail = (error: string): IpcFsReadImageResult => ({ ok: false, dataUrl: null, mime: null, size: 0, error });
		if (typeof payload?.path !== "string" || payload.path.length === 0) return fail("Invalid path");
		const absolute = await previewPathFor(deps, event, payload.path, payload.tabId);
		if ("error" in absolute) return fail(absolute.error);
		try {
			return await readImageFile(absolute.path);
		} catch (err) {
			return fail(err instanceof Error ? err.message : String(err));
		}
	});

	const videos = new VideoFiles();
	const videoOwners = new WeakMap<Electron.WebContents, AbortSignal>();
	protocol.handle(VIDEO_SCHEME, request => videos.respond(request));
	ipcMain.handle(IPC_COMMANDS.FS_OPEN_VIDEO, async (event, payload: { path: string; tabId?: string }) => {
		const sender = event.sender;
		const win = BrowserWindow.fromWebContents(sender);
		if (!win || !windowManager.recordFor(win) || event.senderFrame !== sender.mainFrame) return null;
		if (typeof payload?.path !== "string" || !payload.path) return null;
		const { path: target, tabId } = payload;
		if (tabId !== undefined && (typeof tabId !== "string" || !sidecarPool.sidecarForTab(win, tabId))) return null;

		let owner = videoOwners.get(sender);
		if (!owner) {
			let controller = new AbortController();
			owner = controller.signal;
			videoOwners.set(sender, owner);
			const revoke = () => {
				controller.abort();
				videos.releaseOwner(controller.signal);
			};
			const reset = () => {
				revoke();
				controller = new AbortController();
				videoOwners.set(sender, controller.signal);
			};
			sender.on("did-start-navigation", ({ isMainFrame, isSameDocument }) => {
				if (isMainFrame && !isSameDocument) reset();
			});
			sender.on("render-process-gone", reset);
			sender.once("destroyed", revoke);
		}

		// Resolve against the same tab workspace and session outputs as fs:read-image.
		try {
			const absolute = await previewPathFor(deps, event, target, tabId);
			return "path" in absolute ? await videos.open(absolute.path, owner) : null;
		} catch {
			return null;
		}
	});
	ipcMain.handle(IPC_COMMANDS.FS_RELEASE_VIDEO, (event, url: unknown) => {
		const owner = videoOwners.get(event.sender);
		if (owner && event.senderFrame === event.sender.mainFrame && typeof url === "string") videos.release(url, owner);
	});

	ipcMain.handle(
		IPC_COMMANDS.FS_DOCUMENT_PREVIEW,
		async (event, payload: { path: string; thumbnail: boolean; tabId?: string }) => {
			if (typeof payload?.path !== "string" || !payload.path || typeof payload.thumbnail !== "boolean")
				return { kind: "unavailable" };
			const absolute = await previewPathFor(deps, event, payload.path, payload.tabId);
			if ("error" in absolute) return { kind: "unavailable" };
			return readDocumentPreview(absolute.path, payload.thumbnail);
		},
	);

	const pluginCatalog = new PluginCatalog({
		fetch: (url, init) => net.fetch(url, init),
		logoCacheDir: path.join(app.getPath("userData"), "plugin-logos"),
	});
	ipcMain.handle(IPC_COMMANDS.PLUGIN_LOGO, (_event, owner: unknown) => pluginCatalog.logo(owner));
	ipcMain.handle(IPC_COMMANDS.PLUGIN_INSPECT, (_event, payload: IpcPluginInspectPayload) =>
		pluginCatalog.inspect(payload),
	);
	ipcMain.handle(
		IPC_COMMANDS.PROJECT_AUDIT_RUN,
		async (event, id: unknown, tabId: unknown): Promise<IpcProjectAuditResponse> => {
			const win = BrowserWindow.fromWebContents(event.sender);
			if (!win || !windowManager.recordFor(win) || event.senderFrame !== event.sender.mainFrame) {
				return { error: "failed" };
			}
			if (typeof id !== "string" || id.length !== 36 || typeof tabId !== "string" || !tabId)
				return { error: "failed" };
			const cwd = cwdFor(deps, event, tabId);
			if (!cwd) return { error: "noProject" };
			if (projectAudits.has(win.id)) return { error: "busy" };
			const windowId = win.id;
			const controller = new AbortController();
			projectAudits.set(windowId, { id, controller });
			try {
				return await runProjectAudit(cwd, getMainLanguage(), id, controller.signal, deps.createRunSidecar);
			} catch {
				return { error: controller.signal.aborted ? "cancelled" : "failed" };
			} finally {
				projectAudits.delete(windowId);
			}
		},
	);
	ipcMain.handle(IPC_COMMANDS.PROJECT_AUDIT_CANCEL, (event, id: unknown) => {
		const win = BrowserWindow.fromWebContents(event.sender);
		if (!win || event.senderFrame !== event.sender.mainFrame) return;
		const audit = projectAudits.get(win.id);
		if (audit && audit.id === id) audit.controller.abort();
	});

	// Templates page: the catalog (live → cached → bundled) and installation.
	ipcMain.handle(IPC_COMMANDS.TEMPLATES_CATALOG, () => readTemplatesCatalog());
	ipcMain.handle(IPC_COMMANDS.TEMPLATES_INSTALL, (_event, payload: IpcTemplateInstallPayload) =>
		installTemplate(String(payload?.id ?? "")),
	);

	// Community skills (skills.sh): the cached catalogue, a preview, and
	// one-click install into the user skills folder. Main does the fetching -
	// the renderer never sees the host - and the installer writes files without
	// running any of them. The catalogue pages itself in behind the first
	// screenful and pushes each board as it grows, so one open costs one IPC
	// round trip rather than a poll.
	ipcMain.handle(IPC_COMMANDS.SKILLS_COMMUNITY_CATALOG, () => readCatalog());
	ipcMain.handle(IPC_COMMANDS.SKILLS_COMMUNITY_REFRESH, () => refreshCatalog());
	ipcMain.handle(IPC_COMMANDS.SKILLS_COMMUNITY_PREVIEW, (_event, payload: IpcSkillsCommunityPreviewPayload) =>
		previewSkill(String(payload?.id ?? "")),
	);
	ipcMain.handle(IPC_COMMANDS.SKILLS_COMMUNITY_INSTALL, (_event, payload: IpcSkillsCommunityInstallPayload) =>
		installSkill(String(payload?.id ?? "")),
	);
	// Registered once per process, beside the handlers: the pager lives in the
	// main module and every window shows the same catalogue.
	onCatalogUpdate(update => broadcast(windowManager, IPC_EVENTS.SKILLS_COMMUNITY_CATALOG_UPDATE, update));

	// Read from the bound Core session without appending tool output to the transcript.
	ipcMain.handle(
		IPC_COMMANDS.FS_READ_PLAN,
		async (event, payload: IpcFsReadPlanPayload): Promise<IpcFsReadPlanResult> => {
			const fail = (error: string): IpcFsReadPlanResult => ({ ok: false, path: null, content: null, error });
			if (typeof payload?.path !== "string" || !payload.path.trim() || !payload.sessionId || !payload.tabId) {
				return fail("Invalid plan request");
			}
			const win = BrowserWindow.fromWebContents(event.sender);
			if (!win || event.senderFrame !== event.sender.mainFrame) return fail("No workspace");
			const client = sidecarPool.sidecarForTab(win, payload.tabId)?.rpcClient;
			if (!client) return fail("Session is not connected");
			try {
				const response = await client.command({ type: "get_state" });
				if (!response.success) return fail(response.error);
				const state = response.data as RpcSessionState;
				if (
					state.sessionId !== payload.sessionId ||
					sidecarPool.sidecarForTab(win, payload.tabId)?.rpcClient !== client
				) {
					return fail("Session changed");
				}
				const plan = await readSessionPlan(
					payload.path,
					{ cwd: state.cwd, sessionId: state.sessionId, sessionFile: state.sessionFile ?? null },
					payload.findDraft === true && state.planModeEnabled,
				);
				return { ok: true, path: plan?.path ?? null, content: plan?.content ?? null };
			} catch (err) {
				return fail(err instanceof Error ? err.message : String(err));
			}
		},
	);

	ipcMain.handle(IPC_COMMANDS.SIDECAR_STATUS_GET, event => {
		const sidecar = sidecarFor(deps, event);
		return { status: sidecar?.status ?? "starting", cwd: cwdFor(deps, event) ?? "" };
	});

	ipcMain.handle(IPC_COMMANDS.SIDECAR_PROXY_WARNINGS, () => deps.proxyWarnings());

	// External-editor round trip ($VISUAL/$EDITOR, temp file, exit-0 read-back)
	// for the composer editor dialog. Result shape carries availability +
	// cancellation so the renderer never has to catch.
	ipcMain.handle(IPC_COMMANDS.EDITOR_OPEN_EXTERNAL, async (_event, payload: { content?: string }) => {
		if (!(await resolveEditorCommand())) {
			return {
				ok: false,
				unavailable: true as const,
				text: null,
				error: "Set $VISUAL or $EDITOR to use an external editor",
			};
		}
		try {
			const { text } = await openInExternalEditor(typeof payload?.content === "string" ? payload.content : "");
			return { ok: true, unavailable: false as const, text };
		} catch (err) {
			return {
				ok: false,
				unavailable: false as const,
				text: null,
				error: err instanceof Error ? err.message : String(err),
			};
		}
	});
}

function broadcast(windowManager: WindowManager, channel: string, data: unknown): void {
	for (const win of windowManager.getAllWindows()) {
		if (!win.isDestroyed()) {
			win.webContents.send(channel, data);
		}
	}
}

/** Execute GUI-registered host tools. Returns undefined for unknown tools. */
function executeGuiHostTool(name: string, args: Record<string, unknown>): string | undefined {
	switch (name) {
		case "gui_notify": {
			const title = typeof args.title === "string" ? args.title : "Notification";
			const body = typeof args.body === "string" ? args.body : "";
			new Notification({ title, body }).show();
			return "Notification shown";
		}
		case "gui_clipboard_read": {
			return clipboard.readText();
		}
		default:
			return undefined;
	}
}
