/**
 * IPC channel definitions shared between main, preload, and renderer.
 * Type-safe contract for the contextBridge API.
 */

import type { AgentNotchApi } from "./agent-notch";
import type { AppPluginsApi } from "./app-plugins";
import type { BrowserApi } from "./browser";
import type { CollabAutoStartMode, CollabPhoneEntry, CollabPhoneSnapshot } from "./collab-phone";
import type { DocumentPreviewResult } from "./document-preview";
import type { Language, LanguagePreference } from "./languages";
import type { LaunchProfile } from "./launch-profile";
import type {
	LocalModelDownloads,
	LocalModelRemoval,
	LocalModelSystem,
	LocalModelVariant,
	OllamaSearch,
	OllamaSearchPage,
} from "./local-models";
import type { SessionModelOverride } from "./model-restore";
import type { NetworkStatus } from "./network-status";
import type { NotchAppsApi } from "./notch-apps";
import type { PluginEffects } from "./plugin-effects";
import type { PluginStudioApi } from "./plugin-studio";
import type { CUSTOM_PROVIDER_ENDPOINT_TYPES } from "./provider-endpoint-types.generated";
import type { RunReport } from "./scheduler-types";
import type {
	IpcSkillsCommunityCatalogResult,
	IpcSkillsCommunityCatalogUpdate,
	IpcSkillsCommunityInstallPayload,
	IpcSkillsCommunityInstallResult,
	IpcSkillsCommunityPreviewPayload,
	IpcSkillsCommunityPreviewResult,
} from "./skills-community";
import type { IpcTemplateInstallPayload, IpcTemplateInstallResult, IpcTemplatesCatalogResult } from "./templates";
import type { WallpaperApi } from "./wallpaper";

export type IpcProjectAuditResponse =
	| { report: RunReport }
	| { error: "noProject" | "timeout" | "cancelled" | "busy" | "failed"; detail?: string };

export type {
	CommunityBoard,
	CommunityBoardState,
	CommunitySkill,
	IpcSkillsCommunityCatalogResult,
	IpcSkillsCommunityCatalogUpdate,
	IpcSkillsCommunityInstallPayload,
	IpcSkillsCommunityInstallResult,
	IpcSkillsCommunityPreviewPayload,
	IpcSkillsCommunityPreviewResult,
} from "./skills-community";
export type { IpcTemplateInstallPayload, IpcTemplateInstallResult, IpcTemplatesCatalogResult };

import type { DroppedProxy } from "./proxy";
import type {
	AgentMessage,
	AgentSessionEvent,
	AvailableCommand,
	CommandOutputFrame,
	ConfigUpdateFrame,
	DiscoverProviderModelsParams,
	ExtensionErrorFrame,
	ExtensionUIRequest,
	ExtensionUIResponse,
	HostToolCallRequest,
	HostToolResult,
	HostToolUpdate,
	HostUriRequest,
	HostUriResult,
	ImageContent,
	ModelCatalogUpdateFrame,
	PromptResultFrame,
	RpcBtwFrame,
	RpcChatConfig,
	RpcCommand,
	RpcDebugParams,
	RpcDictationFrame,
	RpcLiveFrame,
	RpcMarketplacePluginComponents,
	RpcMcpServerInput,
	RpcMemoryEdit,
	RpcResponse,
	RpcSecurityDispositionStatus,
	RpcSecurityTargetInput,
	RpcSshHostInput,
	RpcTerminalFrame,
	SessionInfoUpdateFrame,
	SidecarStatus,
	SidecarStatusPayload,
	SubagentFrame,
	ThinkingLevel,
	TodoPhase,
} from "./rpc-types";
import type {
	DraftProblem,
	RunProgress,
	SchedulerInsights,
	SchedulerLimits,
	SchedulerOpenTarget,
	SchedulerSnapshot,
	TaskConfig,
	TaskDraft,
	TaskNotice,
	TaskRevision,
	TaskRun,
	TaskSaveResult,
} from "./scheduler-types";

// ============================================================================
// IPC Channels (main → renderer events)
// ============================================================================

export const IPC_EVENTS = {
	WALLPAPER_CHANGED: "wallpaper:changed",
	/** Global interface language changed in any app window. */
	LANGUAGE_CHANGED: "prefs:language-changed",
	/** The user's saved shortcuts changed in some app window. */
	KEYMAP_CHANGED: "prefs:keymap-changed",
	OFFICE_PREFS_CHANGED: "prefs:office-changed",
	/** Batched agent session events (16ms cadence) */
	EVENTS_BATCH: "rpc:events",
	/** Sidecar connection status change */
	SIDECAR_STATUS: "sidecar:status",
	/** Per-tab sidecar status push (every tab of the window, foreground or background) */
	TAB_STATUS: "tab:status",
	/** Explicit user navigation from the native companion to its owning tab. */
	WINDOW_FOCUS_TAB: "window:focus-tab",
	/** Extension UI request from agent */
	EXTENSION_UI: "extension-ui:request",
	/** Scheduled tasks (plan/23): the ledger or a task changed. */
	SCHEDULER_SNAPSHOT: "scheduler:snapshot",
	/** One board of the skills.sh catalogue grew after the background pager fetched a page. */
	SKILLS_COMMUNITY_CATALOG_UPDATE: "skills-community:catalog-update",
	/** A live scheduled run's progress (turns, last tool). */
	SCHEDULER_PROGRESS: "scheduler:progress",
	/** Open the Tasks window at a task or run (notification click). */
	SCHEDULER_OPEN: "scheduler:open",
	/** The notification list of finished runs changed (a new notice, or some read). */
	SCHEDULER_NOTICES: "scheduler:notices",
	/** Host tool call request */
	HOST_TOOL_CALL: "host-tool:call",
	/** Host URI request */
	HOST_URI_REQUEST: "host-uri:request",
	/** Subagent frame */
	SUBAGENT_FRAME: "subagent:frame",
	/** Available commands updated */
	COMMANDS_UPDATE: "commands:update",
	MCP_SERVERS_CHANGED: "mcp:servers-changed",
	/** Agent config changed (set_setting, slash-command config edits) */
	CONFIG_UPDATE: "config:update",
	/** Deferred result for locally handled extension slash commands */
	PROMPT_RESULT: "prompt:result",
	/** Text emitted by text-mode slash commands */
	COMMAND_OUTPUT: "command:output",
	/** Current session title/id changed */
	SESSION_INFO_UPDATE: "session-info:update",
	/** Extension runtime hook failed */
	EXTENSION_ERROR: "extension:error",
	/** Realtime voice session state/levels/transcript update. */
	LIVE_FRAME: "live:frame",
	/** Dictation state, composer edits, notices, and model download progress. */
	DICTATION_FRAME: "dictation:frame",
	/** /btw side-question streaming delta or lifecycle record update. */
	BTW_FRAME: "btw:frame",
	/** Model/provider discovery completed after a bounded listing response. */
	MODEL_CATALOG_UPDATE: "model-catalog:update",
	/** Session list changed */
	SESSIONS_CHANGED: "sessions:changed",
	/** Learned skills or a project's memory changed on disk (any omp process). */
	MEMORY_CHANGED: "memory:changed",
	/** A file in the custom themes folder changed (IpcCustomThemes). */
	THEMES_CHANGED: "themes:changed",
	/** Log line appended */
	LOG_LINE: "log:line",
	/** Stats data ready */
	STATS_DATA: "stats:data",
	/** Native application menu action */
	MENU_ACTION: "menu:action",
	/** omp:// deep link (new session / switch session / WISA sign-in outcome) */
	DEEP_LINK: "deep-link",
	/** Renderer → main fire-and-forget tray-state snapshot */
	TRAY_STATE_PUSH: "tray:state-push",
	/** Renderer → main fire-and-forget run-progress state (dock badge + progress bar) */
	PROGRESS_SET: "progress:set",
	/** Main → renderer: the window entered or left fullscreen (boolean). */
	WINDOW_FULLSCREEN: "window:fullscreen",
	/** Renderer → main: colors for the window controls drawn over the header (CaptionColors). */
	WINDOW_CAPTION_COLORS: "window:caption-colors",
	/** Renderer → main: open the app menu at a point in the window ({ x, y }). */
	WINDOW_APP_MENU: "window:app-menu",
	/** Auto-update status machine push (idle/checking/available/downloading/downloaded/not-available/error) */
	UPDATER_STATUS: "updater:status",
	/** Sidecar terminal frame for any tab of the window, visible or not (IpcTerminalFramePayload). */
	TERMINAL_FRAME: "terminal:frame",
} as const;

// ============================================================================
// IPC Channels (renderer → main invoke)
// ============================================================================

export const IPC_COMMANDS = {
	WINDOW_IS_FULLSCREEN: "window:is-fullscreen",
	/** Persist a renderer runtime failure in the main-process crash log */
	RUNTIME_ERROR_REPORT: "runtime:error-report",
	/** Absolute path to the main-process crash log */
	RUNTIME_LOG_PATH: "runtime:log-path",
	RUNTIME_LOG_TAIL: "runtime:log-tail",
	LOG_SNAPSHOT: "log:snapshot",
	LOG_SUBSCRIPTION: "log:subscription",
	/** Quit the app through the main-process guard, which confirms while sessions work. */
	APP_QUIT: "app:quit",
	APP_FILE_DRAFTS: "app:file-drafts",
	/** Send an RPC command, get response */
	RPC_COMMAND: "rpc:command",
	/** Send an RPC command to a specific tab's sidecar (IpcRpcCommandForTabPayload). */
	RPC_COMMAND_FOR_TAB: "rpc:command-for-tab",
	/** Respond to extension UI request */
	EXTENSION_UI_RESPOND: "extension-ui:respond",
	SCHEDULER_GET_SNAPSHOT: "scheduler:get-snapshot",
	SCHEDULER_VALIDATE: "scheduler:validate",
	SCHEDULER_CREATE: "scheduler:create",
	SCHEDULER_UPDATE: "scheduler:update",
	SCHEDULER_SET_ENABLED: "scheduler:set-enabled",
	SCHEDULER_ARCHIVE: "scheduler:archive",
	SCHEDULER_DELETE: "scheduler:delete",
	SCHEDULER_RUN_NOW: "scheduler:run-now",
	SCHEDULER_CANCEL_RUN: "scheduler:cancel-run",
	SCHEDULER_REVIEW: "scheduler:review",
	SCHEDULER_SET_PAUSED: "scheduler:set-paused",
	SCHEDULER_SET_LIMITS: "scheduler:set-limits",
	SCHEDULER_INSIGHTS: "scheduler:insights",
	SCHEDULER_GET_RUN: "scheduler:get-run",
	SCHEDULER_TASK_RUNS: "scheduler:task-runs",
	SCHEDULER_REVISIONS: "scheduler:revisions",
	SCHEDULER_GET_NOTICES: "scheduler:get-notices",
	SCHEDULER_MARK_NOTICES_READ: "scheduler:mark-notices-read",
	/** Send host tool result */
	HOST_TOOL_RESULT: "host-tool:result",
	/** Send host tool update */
	HOST_TOOL_UPDATE: "host-tool:update",
	/** Send host URI result */
	HOST_URI_RESULT: "host-uri:result",
	/** Get session list */
	SESSIONS_LIST: "sessions:list",
	/** Delete a session file */
	SESSIONS_DELETE: "sessions:delete",
	/** Rename a saved session without switching the active tab */
	SESSIONS_RENAME: "sessions:rename",
	/** Full-content search over session files; returns matching paths */
	SESSIONS_SEARCH: "sessions:search",
	/** Message-level search over what was said in sessions (user and assistant text only). */
	CONVERSATIONS_SEARCH: "conversations:search",
	/** Fetch stats endpoint */
	STATS_FETCH: "stats:fetch",
	/** Stats dashboard base URL (for /trace deep links into the web UI) */
	STATS_URL: "stats:url",
	/** Run/cancel an isolated bundled `omp bench --json` process. */
	BENCH_RUN: "bench:run",
	BENCH_ABORT: "bench:abort",
	/** Write a finished window recording (webm) to a user-picked path */
	RECORDER_SAVE: "recorder:save",
	/** Open external URL */
	SYSTEM_INFO: "system:info",
	SYSTEM_OPEN_EXTERNAL: "system:open-external",
	SYSTEM_FETCH_REMOTE_IMAGE: "system:fetch-remote-image",
	/** Open a file path in the system editor (relative resolves against the workspace) */
	SYSTEM_OPEN_PATH: "system:open-path",
	/** Open the system terminal in a workspace owned by the calling window. */
	SYSTEM_OPEN_TERMINAL: "system:open-terminal",
	/** Resolve paths named in replies and tool output: absolute form, file or folder, existence */
	SYSTEM_RESOLVE_PATHS: "system:resolve-paths",
	/** Show a file or folder in the system file manager */
	SYSTEM_REVEAL_PATH: "system:reveal-path",
	/** Show save dialog */
	SYSTEM_SAVE_DIALOG: "system:save-dialog",
	SYSTEM_EXPORT_OFFICE_THEME: "system:export-office-theme",
	/** Show open dialog */
	SYSTEM_OPEN_DIALOG: "system:open-dialog",
	/** Read clipboard */
	SYSTEM_CLIPBOARD_READ: "system:clipboard-read",
	SYSTEM_CLIPBOARD_WRITE: "system:clipboard-write",
	/** Show notification */
	SYSTEM_NOTIFY: "system:notify",
	SPEECH_SYNTHESIZE_VIETNAMESE: "speech:synthesize-vietnamese",
	SPEECH_CANCEL_VIETNAMESE: "speech:cancel-vietnamese",
	/** Read the custom themes folder (IpcCustomThemes) */
	THEMES_LIST: "themes:list",
	/** Create the custom themes folder if needed and open it in the file manager */
	THEMES_OPEN_FOLDER: "themes:open-folder",
	/** Write a theme made in the theme editor (IpcSaveCustomThemeRequest → IpcSaveCustomThemeResult) */
	THEMES_SAVE: "themes:save",
	/** Move a custom theme file to the trash ({ fileName } → IpcDeleteCustomThemeResult) */
	THEMES_DELETE: "themes:delete",
	/** Phone access: every tab's live collab state (→ CollabPhoneSnapshot) */
	COLLAB_PHONE_SNAPSHOT: "collab-phone:snapshot",
	/** Phone access: host one tab's room (IpcCollabPhoneTabPayload → CollabPhoneEntry) */
	COLLAB_PHONE_START: "collab-phone:start",
	/** Phone access: stop hosting one tab's room (IpcCollabPhoneTabPayload → CollabPhoneEntry) */
	COLLAB_PHONE_STOP: "collab-phone:stop",
	/** Phone access: set collab.autoStart and host the open tabs (→ CollabPhoneSnapshot) */
	COLLAB_PHONE_SET_AUTO_START: "collab-phone:set-auto-start",
	/** Phone hub: start hosting the one-link room, or reuse it (→ IpcPhoneHubState) */
	PHONE_HUB_START: "phone-hub:start",
	/** Phone hub: stop hosting, so every link already handed out dies (→ IpcPhoneHubState) */
	PHONE_HUB_STOP: "phone-hub:stop",
	/** Phone hub: rotate the room and key, revoking old links (→ IpcPhoneHubState) */
	PHONE_HUB_REVOKE: "phone-hub:revoke",
	/** Phone hub: current state without changing it (→ IpcPhoneHubState) */
	PHONE_HUB_STATE: "phone-hub:state",
	WALLPAPER_GET: "wallpaper:get",
	WALLPAPER_CHOOSE: "wallpaper:choose",
	WALLPAPER_SELECT_COMMUNITY: "wallpaper:select-community",
	WALLPAPER_CLEAR: "wallpaper:clear",
	/** Get GUI preferences */
	PREFS_GET: "prefs:get",
	/** Set GUI preferences */
	PREFS_SET: "prefs:set",
	OFFICE_PREFS_GET: "prefs:office-get",
	OFFICE_PREFS_SAVE: "prefs:office-save",
	PREFS_RESET_SETTINGS: "prefs:reset-settings",
	PREFS_UPDATE_LAUNCH_PROFILE: "prefs:update-launch-profile",
	/** Whether the system-wide show/hide shortcut is registered (→ IpcWindowToggleStatus) */
	PREFS_WINDOW_TOGGLE_STATUS: "prefs:window-toggle-status",
	/** The keyboard layout a window read, by physical key code (renderer → main) */
	PREFS_KEYBOARD_LAYOUT: "prefs:keyboard-layout",
	/** Restart sidecar */
	SIDECAR_RESTART: "sidecar:restart",
	/** Get sidecar status */
	SIDECAR_STATUS_GET: "sidecar:status-get",
	/** Proxies kept from the agent because it can't use them */
	SIDECAR_PROXY_WARNINGS: "sidecar:proxy-warnings",
	/** Choose a project directory and restart the sidecar there */
	SIDECAR_SELECT_PROJECT: "sidecar:select-project",
	SIDECAR_SET_PROJECT: "sidecar:set-project",
	/** Resolve and create the GUI-owned Work-mode workspace. */
	SIDECAR_DEFAULT_WORKSPACE: "sidecar:default-workspace",
	/** List custom models.yml providers */
	MODELS_PROVIDERS_LIST: "models:providers-list",
	/** Upsert a custom provider into models.yml */
	MODELS_PROVIDER_UPSERT: "models:provider-upsert",
	/** Delete a custom provider from models.yml */
	MODELS_PROVIDER_DELETE: "models:provider-delete",
	/** Open the agent's models.yml in the system editor (created when missing; falls back to revealing it in the file manager) */
	MODELS_CONFIG_OPEN: "models:config-open",
	/** List workspace files as a tree (main-process readdir, no sidecar needed) */
	FS_LIST: "fs:list",
	FS_EXPLORE: "fs:explore",
	FS_OPEN_EDIT: "fs:open-edit",
	FS_SAVE_EDIT: "fs:save-edit",
	FS_MUTATE: "fs:mutate",
	/** Read a workspace file with a byte cap */
	FS_READ: "fs:read",
	/** Read the plan-mode document off the RPC bus (with session-local fallback) */
	FS_READ_PLAN: "fs:read-plan",
	/** Read an image file as a data URL for markdown <img> rendering (sniffed mime, size cap) */
	FS_READ_IMAGE: "fs:read-image",
	FS_OPEN_VIDEO: "fs:open-video",
	FS_RELEASE_VIDEO: "fs:release-video",
	FS_DOCUMENT_PREVIEW: "fs:document-preview",
	/** A plugin's logo (its GitHub owner's avatar) as a data URL */
	PLUGIN_LOGO: "plugin-catalog:logo",
	/** Preview what installing a plugin would add, from its GitHub repository */
	PLUGIN_INSPECT: "plugin-catalog:inspect",
	PROJECT_AUDIT_RUN: "project-audit:run",
	PROJECT_AUDIT_CANCEL: "project-audit:cancel",
	/** The web-template catalog (remote, cached, or bundled snapshot) */
	TEMPLATES_CATALOG: "templates:catalog",
	/** Download and unpack one template into the Work workspace */
	TEMPLATES_INSTALL: "templates:install",
	/** The cached skills.sh catalogue: every board, paged in by main */
	SKILLS_COMMUNITY_CATALOG: "skills-community:catalog",
	/** Re-fetch the first page of every board, discarding the cached ranking */
	SKILLS_COMMUNITY_REFRESH: "skills-community:refresh",
	/** Read one skill's instructions and file list without installing it */
	SKILLS_COMMUNITY_PREVIEW: "skills-community:preview",
	/** Download one community skill into the user skills folder (files only, nothing executed) */
	SKILLS_COMMUNITY_INSTALL: "skills-community:install",
	/** Open a session (or a fresh window) in a new parallel window with its own sidecar */
	SESSION_OPEN_NEW_WINDOW: "session:open-new-window",
	/** Spawn a tab (own sidecar) bound to the calling window */
	SPAWN_TAB: "tab:spawn",
	/** Close a tab: release its sidecar; last tab leaves the window tab-less */
	CLOSE_TAB: "tab:close",
	/** Move full event forwarding to the window's active tab */
	SET_ACTIVE_TAB: "tab:set-active",
	/** Atomically set the focused tab and the one or two tabs receiving full event streams. */
	SET_TAB_VIEW: "tab:set-view",
	/** Reorder the calling window's tabs (strip order, restored on the next launch). */
	SET_TAB_ORDER: "tab:set-order",
	/** List the calling window's tabs (boot reconciliation) */
	GET_TABS: "tab:get-all",
	/** Look up the tab/window currently attached to a session file (F-OWN double-attach guard) */
	GET_SESSION_OWNER: "tab:get-session-owner",
	/** Round-trip a draft through the user's $VISUAL/$EDITOR (temp file, exit-0 read-back) */
	EDITOR_OPEN_EXTERNAL: "editor:open-external",
	/** Manual update check */
	UPDATER_CHECK: "updater:check",
	/** Download the updater-selected payload or architecture-matched macOS installer */
	UPDATER_DOWNLOAD: "updater:download",
	/** Apply an automatic update or reopen a downloaded manual installer */
	UPDATER_APPLY: "updater:apply",
	/** Current updater status (replay for renderer boot) */
	UPDATER_GET_STATUS: "updater:getStatus",
	/** Current app version (settings → updates row) */
	UPDATER_VERSION: "updater:version",
} as const;

export type RuntimeErrorSource =
	| "react-render"
	| "react-uncaught"
	| "react-recoverable"
	| "window-error"
	| "unhandled-rejection"
	| "renderer-console"
	| "renderer-load"
	| "preload"
	| "renderer-process"
	| "renderer-unresponsive"
	| "application-resources"
	| "child-process"
	| "main-uncaught"
	| "main-unhandled-rejection"
	| "unknown";

/** Bounded, serializable renderer/main failure payload written as JSONL. */
export interface RuntimeErrorReport {
	source: RuntimeErrorSource;
	message: string;
	stack?: string;
	componentStack?: string;
	url?: string;
	line?: number;
	column?: number;
	details?: Record<string, string | number | boolean | null>;
}

// Update status machine (electron-updater/manual macOS installer → renderer)
// ============================================================================

export type UpdateInstallMode = "automatic" | "manual";

export type UpdateStatus =
	| { state: "idle" }
	| { state: "checking" }
	| { state: "available"; version: string; notes?: string; mode: UpdateInstallMode }
	| {
			state: "downloading";
			version: string;
			mode: UpdateInstallMode;
			percent: number;
			bytesPerSecond: number;
			transferred: number;
			total: number;
	  }
	| { state: "downloaded"; version: string; mode: UpdateInstallMode }
	| { state: "not-available"; version: string }
	| { state: "error"; message: string; showInBanner?: boolean };

export type MenuAction =
	/** Edit → Find / Find Next / Find Previous in the conversation. */
	| "find"
	| "find-next"
	| "find-previous"
	| "new-session"
	| "new-tab"
	| "new-chat-tab"
	| "close-tab"
	| "open-project"
	| "toggle-sidebar"
	| "toggle-panel"
	| "open-settings"
	| "open-usage"
	| "open-command-center"
	| "open-context-report"
	| "open-jobs"
	| "open-stats"
	| "open-feedback"
	| "open-hotkeys"
	| "open-session-info"
	| "open-share-session"
	| "open-import"
	| "open-branch-picker"
	| "open-session-tree"
	| "open-capabilities"
	| "open-model-picker"
	| "open-git"
	| "restart-sidecar"
	| "open-workspace-dirs"
	| "open-agent-hub"
	| "open-memory"
	| "open-modes"
	| "open-providers"
	| "open-model-roles"
	| "open-extensions"
	| "open-inventory"
	| "open-pr-center"
	| "open-scheduled-tasks"
	| "open-debug"
	| "export-html"
	| "handoff"
	| "toggle-fast"
	| "cycle-thinking"
	| "set-approval"
	| "toggle-language"
	| "switch-project";

/** Action forwarded to the renderer for an omp:// deep link. */
export type DeepLinkPayload =
	| { action: "new-session" }
	| { action: "switch-session"; sessionId: string }
	/** The browser finished a WISA sign-in; the key is already in models.yml. */
	| { action: "wisa-connected"; email: string }
	| { action: "wisa-failed"; reason: string };

/** Optional payload carried alongside a MenuAction (approval mode / project cwd). */
export interface MenuActionPayload {
	approvalMode?: "always-ask" | "always-ask-cached" | "write" | "yolo";
	cwd?: string;
	settingsTab?: string;
}

/** Run-progress state pushed by the renderer (terminal.showProgress): dock badge + window progress bar. */
export type RunProgressState = "working" | "waiting" | "idle";

export type IpcBenchmarkProfile = "mix" | "chat" | "prefill" | "generation";

export interface IpcBenchmarkRunOptions {
	models: string[];
	profile: IpcBenchmarkProfile;
	runs: number;
	parallel: number;
	maxTokens?: number;
}

export interface IpcBenchmarkMetricStats {
	mean: number;
	min: number;
	p50: number;
	p95: number;
	max: number;
}

export interface IpcBenchmarkStats {
	ttftMs: IpcBenchmarkMetricStats;
	durationMs: IpcBenchmarkMetricStats;
	tokensPerSecond: IpcBenchmarkMetricStats;
	generationTps: IpcBenchmarkMetricStats;
	prefillTps: IpcBenchmarkMetricStats;
	inputTokens: number;
	outputTokens: number;
	cost: number;
}

export interface IpcBenchmarkModelReport {
	selector: string;
	model: string;
	stats: IpcBenchmarkStats | null;
	byChallenge: Partial<Record<Exclude<IpcBenchmarkProfile, "mix">, IpcBenchmarkStats>>;
	results: Array<{ ok: boolean; error?: string }>;
}

export interface IpcBenchmarkSummary {
	runs: number;
	profile?: IpcBenchmarkProfile;
	models: IpcBenchmarkModelReport[];
	failures: number;
}

export type IpcBenchmarkRunResult =
	| { success: true; summary: IpcBenchmarkSummary; exitCode: number | null; stderr?: string }
	| { success: false; error: string; stderr?: string };

/** Compact snapshot the renderer pushes to main to build the tray menu. */
/** One provider limit in a tray quota row. */
export interface TrayQuotaLimit {
	label: string;
	/** Used fraction, clamped to 0..1. */
	fraction: number;
	exhausted: boolean;
	resetsAt?: number;
}

/** The limits of one provider account that share a time window. */
export interface TrayQuotaWindow {
	/** Short window name: "5h", "7d", "wk", "mo". */
	window: string;
	/** The fullest limit's used fraction, 0..1. */
	fraction: number;
	exhausted: boolean;
	/** The window's limits, fullest first. */
	limits: TrayQuotaLimit[];
}

/** A provider account's quota row, in the tray menu and the sidebar strip. */
export interface TrayQuota {
	/** The catalog name without its plan note. */
	name: string;
	/** The account, only when the provider is signed in with several. */
	account?: string;
	/** Shortest window first. */
	windows: TrayQuotaWindow[];
}

export interface TrayState {
	status: "idle" | "streaming" | "waiting" | "error";
	language: Language;
	cwd: string | null;
	projectName: string;
	modelId: string | null;
	thinkingLevel: string;
	/** null when the active model cannot toggle priority service. */
	fastMode: boolean | null;
	approvalMode: "always-ask" | "always-ask-cached" | "write" | "yolo";
	contextPercent: number | null;
	contextTokens: number | null;
	workspaces: { cwd: string; name: string; current: boolean }[];
	/** Provider quotas; empty until a provider reports a windowed quota. */
	quotas: TrayQuota[];
	/** When the quotas were read, in epoch ms; 0 before the first reading. */
	quotasAt: number;
}

// ============================================================================
// IPC Payload Types
// ============================================================================

export interface IpcRpcCommandPayload {
	command: RpcCommand;
	/** Per-call timeout override (ms) for slow commands (voice STT/TTS model load). */
	timeoutMs?: number;
}

/**
 * RPC addressed at a SPECIFIC tab's sidecar (default RPC_COMMAND resolves the
 * window's ACTIVE tab). Needed by flows that act on a background tab — the
 * worktree close prompt queries/removes on the tab being closed without
 * yanking the user onto it (plan/20).
 */
export interface IpcRpcCommandForTabPayload {
	tabId: string;
	command: RpcCommand;
	timeoutMs?: number;
}

export interface IpcAssistantStream {
	streamingMessage: AgentMessage;
	streamingText: string;
	streamingThinking: string;
}

export interface IpcEventsBatchPayload extends IpcActiveTabEnvelope<AgentSessionEvent[]> {
	/** Main's complete, current assistant stream when a renderer attaches to a tab. */
	assistantStream?: IpcAssistantStream;
}

/** The sidecar's `status` event forwarded verbatim (the pool re-stamps `cwd`). */
export type IpcSidecarStatusPayload = SidecarStatusPayload;

export interface IpcExtensionUiPayload {
	tabId: string;
	request: ExtensionUIRequest;
}

export interface IpcExtensionUiRespondPayload {
	response: ExtensionUIResponse;
}

export interface IpcHostToolCallPayload {
	request: HostToolCallRequest;
}

export interface IpcHostToolResultPayload {
	result: HostToolResult;
}

export interface IpcHostToolUpdatePayload {
	update: HostToolUpdate;
}

export interface IpcHostUriRequestPayload {
	request: HostUriRequest;
}

export interface IpcHostUriResultPayload {
	result: HostUriResult;
}

export interface IpcSubagentFramePayload {
	frame: SubagentFrame;
}

export interface IpcCommandsUpdatePayload {
	commands: AvailableCommand[];
}

/** API protocols accepted by the agent's models.yml (mirror of ApiSchema in
 *  coding-agent/src/config/models-config-schema-bundle.ts — keep in sync). */
export const CUSTOM_PROVIDER_APIS = [
	"openai-completions",
	"openai-responses",
	"openai-codex-responses",
	"azure-openai-responses",
	"anthropic-messages",
	"bedrock-converse-stream",
	"google-generative-ai",
	"google-gemini-cli",
	"google-vertex",
] as const;

export type CustomProviderApi = (typeof CUSTOM_PROVIDER_APIS)[number];

export const CUSTOM_MEDIA_APIS = ["openai-images", "openrouter-video", "openai-speech"] as const;
export const CUSTOM_MODEL_APIS = [...CUSTOM_PROVIDER_APIS, ...CUSTOM_MEDIA_APIS] as const;
export type CustomProviderModelApi = (typeof CUSTOM_MODEL_APIS)[number];

/** Reasoning/thinking effort levels accepted by models.yml (EffortSchema). */
export const CUSTOM_MODEL_EFFORTS = ["minimal", "low", "medium", "high", "xhigh", "max"] as const;

export type CustomModelEffort = (typeof CUSTOM_MODEL_EFFORTS)[number];

export type CustomModelThinkingMode =
	| "effort"
	| "budget"
	| "google-level"
	| "anthropic-adaptive"
	| "anthropic-budget-effort";

/** Thinking configuration of a model (ModelThinkingSchema, canonical efforts form). */
export interface CustomProviderModelThinking {
	mode: CustomModelThinkingMode;
	efforts: CustomModelEffort[];
	defaultLevel?: CustomModelEffort;
	supportsDisplay?: boolean;
}

/** Per-model pricing in USD per million tokens (all four required when cost is set). */
export interface CustomProviderModelCost {
	input?: number;
	output?: number;
	cacheRead?: number;
	cacheWrite?: number;
}

export type CustomProviderEndpointType = (typeof CUSTOM_PROVIDER_ENDPOINT_TYPES)[number];

export type CustomProviderDiscoveryType =
	| "ollama"
	| "llama.cpp"
	| "lm-studio"
	| "openai-models-list"
	| "proxy"
	| "litellm";

export interface CustomProviderDiscovery {
	type: CustomProviderDiscoveryType;
	timeoutMs?: number;
}

export interface CustomProviderModelInput {
	id: string;
	name?: string;
	/** Per-model protocol override (falls back to the provider's api). */
	api?: CustomProviderModelApi;
	/** Per-model endpoint override. */
	baseUrl?: string;
	reasoning?: boolean;
	/** Structured thinking config; required `efforts` when present. */
	thinking?: CustomProviderModelThinking;
	/** Input modalities the model accepts. */
	input?: ("text" | "image")[];
	supportsTools?: boolean;
	cost?: CustomProviderModelCost;
	premiumMultiplier?: number;
	contextWindow?: number;
	maxTokens?: number;
	omitMaxOutputTokens?: boolean;
	headers?: Record<string, string>;
}

export interface CustomProviderInput {
	id: string;
	/** A canonical engine/gateway id; null = Auto (delete `type`), omitted = leave it unchanged. */
	type?: CustomProviderEndpointType | null;
	/** Independent wire protocol override. */
	api?: CustomProviderApi;
	baseUrl: string;
	apiKey?: string;
	/** Erase the stored key. Blank `apiKey` alone cannot mean "delete": the field
	 * is masked, so an untouched edit submits empty and must keep the secret. */
	clearApiKey?: boolean;
	auth?: "apiKey" | "none" | "oauth";
	/** Send the key in an Authorization header instead of the provider default. */
	authHeader?: boolean;
	headers?: Record<string, string>;
	discovery?: CustomProviderDiscovery;
	disableStrictTools?: boolean;
	/** Route every model through the auth-gateway's /v1/pi/stream endpoint. */
	transport?: "pi-native";
	/** compat.extraBody — extra request-body parameters merged into every call. */
	extraBody?: Record<string, unknown>;
	models: CustomProviderModelInput[];
}

/** A provider entry as shown in the GUI (apiKey masked, never the real value). */
export interface CustomProviderView {
	id: string;
	/** Raw YAML value; Core may normalize a legacy alias or spelling. */
	type?: string;
	api?: CustomProviderApi;
	baseUrl: string;
	hasApiKey: boolean;
	apiKeyPreview?: string;
	auth?: "apiKey" | "none" | "oauth";
	authHeader?: boolean;
	headers?: Record<string, string>;
	discovery?: CustomProviderDiscovery;
	disableStrictTools?: boolean;
	transport?: "pi-native";
	extraBody?: Record<string, unknown>;
	models: CustomProviderModelInput[];
	builtin: boolean;
}

export interface IpcSessionsListPayload {
	scope: "local" | "global";
}

export interface IpcSessionsDeletePayload {
	sessionPath: string;
}

export interface IpcSessionsRenamePayload {
	sessionPath: string;
	name: string;
}

export interface IpcSessionsSearchPayload {
	query: string;
	scope: "local" | "global";
}

export interface IpcStatsFetchPayload {
	path: string;
	params?: Record<string, string>;
}

export interface IpcStatsUrlResult {
	url: string | null;
	/** Server is restarting; the caller may retry shortly. */
	unavailable?: boolean;
}

export interface IpcNotifyPayload {
	title: string;
	body?: string;
}

export interface IpcPrefsGetPayload {
	key?: string;
}

export interface IpcPrefsSetPayload {
	key: string;
	value: unknown;
}

export interface IpcOfficePrefsSnapshot {
	revision: number;
	value: unknown;
}

export type IpcOfficePrefsWriteResult = { revision: number } | { current: IpcOfficePrefsSnapshot };

/** The system-wide show/hide shortcut as the main process applied it. */
export interface IpcWindowToggleStatus {
	/** Electron accelerator in use; absent when the user turned the shortcut off. */
	accelerator?: string;
	/** False when another app already holds the accelerator. */
	registered: boolean;
}

export interface IpcUpdateLaunchProfilePayload {
	cwd: string;
	patch: Partial<LaunchProfile>;
}

// ============================================================================
// Workspace Filesystem Types
// ============================================================================

export interface IpcFsListPayload {
	/** Visible tab whose workspace roots this operation. */
	tabId?: string;
	/** Directory to walk, relative to the workspace root; defaults to the root. */
	path?: string;
	/** Max directory depth to descend into (root level = 0). */
	maxDepth?: number;
	/** Max number of files to include before truncating. */
	maxEntries?: number;
}

export interface FsTreeEntry {
	name: string;
	/** Workspace-relative path using POSIX separators. */
	path: string;
	kind: "file" | "dir";
	/** Internal symlink; global search does not recurse through directory links. */
	symlink?: boolean;
	/** Directories only; omitted or empty beyond the depth cap. */
	children?: FsTreeEntry[];
}

export interface IpcFsListResult {
	ok: boolean;
	entries: FsTreeEntry[];
	/** True when the file cap stopped the walk early. */
	truncated: boolean;
	error?: string;
}

export interface IpcFsExplorePayload {
	tabId?: string;
	path?: string;
	showIgnored?: boolean;
	/** Present for project-wide search. An empty query cancels the current search. */
	query?: string;
}

export interface IpcFsEditPayload {
	tabId?: string;
	path: string;
}

export interface IpcFsSaveEditPayload extends IpcFsEditPayload {
	revision: string;
	content: string;
}

export type FileEditFailure = "outside" | "readOnly" | "notText" | "tooLarge" | "changed" | "io";
export type IpcFsEditResult =
	| { ok: true; content: string; revision: string }
	| { ok: false; reason: FileEditFailure; detail?: string };

export interface IpcFsMutatePayload {
	tabId: string;
	action: "create" | "rename" | "trash";
	/** Workspace-relative parent for create (empty for the root); source otherwise. */
	path: string;
	/** Required for create and rename; a single basename. */
	name?: string;
}

export type IpcFsMutateResult = { ok: true; path: string } | { ok: false; error: string };

export interface IpcFsReadPayload {
	/** Visible tab whose workspace resolves relative paths. */
	tabId?: string;
	/** Workspace-relative path, or an absolute/~/ path selected for local preview. */
	path: string;
	/** Max bytes to read; hard-capped in main. */
	maxBytes?: number;
}

export interface IpcFsReadResult {
	ok: boolean;
	content: string;
	/** File exceeded maxBytes; content is a prefix. */
	truncated: boolean;
	/** NUL byte found in the read region; content is empty. */
	binary: boolean;
	/** Total file size in bytes. */
	size: number;
	error?: string;
}

export interface IpcOpenPathResult {
	ok: boolean;
	/** The absolute path that was opened/revealed, when successful. */
	resolvedPath?: string;
	error?: string;
}

/** A path that exists on disk, as `system:resolve-paths` reports it. */
export interface IpcResolvedPath {
	absolutePath: string;
	kind: "file" | "directory";
	/** The path relative to the tab's workspace, when it lies inside it. */
	relativePath?: string;
}

export interface IpcFsReadPlanPayload {
	/** Tab owned by the calling window and the session whose plan was requested. */
	tabId: string;
	sessionId: string;
	/** Core plan reference, not an absolute path synthesized by the renderer. */
	path: string;
	findDraft: boolean;
}

export interface IpcFsReadImagePayload {
	/** Visible tab whose workspace resolves relative paths. */
	tabId?: string;
	/**
	 * Image path from a markdown `![alt](src)` in model output, or a file opened
	 * in the Files panel. Relative paths resolve against the session workspace;
	 * absolute paths (and `~`) are read as-is — the bytes only ever reach a local
	 * <img>, so there is no exfil channel, but the file must sniff as a real
	 * image type.
	 */
	path: string;
}

export interface IpcFsReadImageResult {
	ok: boolean;
	/** `data:<mime>;base64,…` ready for <img src>. */
	dataUrl: string | null;
	mime: string | null;
	/** Total file size in bytes. */
	size: number;
	/** A real image, refused only for its size. */
	tooLarge?: boolean;
	error?: string;
}

export interface IpcPluginInspectPayload {
	owner: string;
	repo: string;
	ref?: string;
	/** Plugin folder inside the repository; empty or absent for the repository root. */
	path?: string;
	/** What the catalog entry declares itself; wins over the plugin's own manifest. */
	components?: RpcMarketplacePluginComponents;
}

export type IpcPluginInspection =
	| {
			status: "ok";
			effects: PluginEffects;
			/** Start of the plugin's README, as Markdown. */
			readme?: string;
			/** Part of the plugin couldn't be read, so this may not be everything it adds. */
			partial: boolean;
	  }
	| { status: "rate-limited" | "not-found" | "unavailable" };

export interface IpcFsReadPlanResult {
	ok: boolean;
	/** Logical plan reference actually read, including the named draft when discovered. */
	path: string | null;
	/** File content ("" for an empty file); null when no plan file exists. */
	content: string | null;
	error?: string;
}

// ============================================================================
// Session Index Types
// ============================================================================

/**
 * Open a session (or a fresh project window) in a new parallel window.
 * `sessionPath` opens that specific session; `cwd` chooses the project for a
 * fresh window. Both optional — omit both for a fresh window in the caller's cwd.
 */
export interface IpcSessionOpenNewWindowPayload {
	sessionPath?: string;
	cwd?: string;
}

// ============================================================================
// Session Tab Types (in-window parallel sessions, one sidecar per tab)
// ============================================================================

/**
 * Tab chip status: the sidecar's connection status plus a main-synthesized
 * "running" (connection ready + agent run in flight, from the event stream).
 */
export type TabStatus = SidecarStatus | "running";

/** Session kind: "agent" (tools enabled) or "chat" (tool-free conversation). */
export type SessionKind = "agent" | "chat";

/** One message that matched a conversation search. */
export interface ConversationHit {
	/** The session entry id, used to open the transcript at this message. */
	entryId: string;
	role: "user" | "assistant";
	/** One line around the match; matches are wrapped in \u0001…\u0002. */
	snippet: string;
	/** ms since epoch; 0 when unknown. */
	timestamp: number;
}

/** A session with matching messages, newest activity first. */
export interface ConversationSearchResult {
	path: string;
	sessionId: string;
	cwd: string;
	title: string | null;
	kind?: "chat";
	/** File modification time, ms since epoch. */
	modified: number;
	hits: ConversationHit[];
	/** Further matching messages not shown. */
	more: number;
}

export interface ConversationSearchResponse {
	results: ConversationSearchResult[];
	/** Sessions in the index. */
	indexed: number;
	/** Present while sessions are still being read into the index. */
	indexing: { done: number; total: number } | null;
	/** The index could not be opened; search is off for this run. */
	unavailable?: boolean;
}

export interface IpcConversationSearchPayload {
	query: string;
	/** Limit to one project; omitted or null searches every project. */
	cwd?: string | null;
}

/**
 * A tab's git-worktree binding (tab × worktree, plan/20). Immutable, set at
 * spawn like `kind`; main-held so it survives renderer reloads. `name` is the
 * user-facing slug (chip label for untitled tabs), `branch` the created
 * omp/gui/<name> ref, `baseCwd` the repo checkout the worktree forked from.
 */
export interface IpcTabWorktree {
	name: string;
	branch: string;
	baseCwd: string;
}

/** One tab of a window: its sidecar's cwd, last status, and cached session meta. */
export interface IpcTabInfo {
	/** Opaque snowflake id minted by main at acquire. */
	tabId: string;
	cwd: string;
	status: TabStatus;
	/** Present on GET_TABS for the tab main currently routes as active. */
	active?: boolean;
	/** Present on GET_TABS for the one or two tabs whose full stream is visible. */
	visible?: boolean;
	/** This tab's split pair: its pane (0 = left/top) and its partner. */
	group?: { axis: "columns" | "rows"; index: 0 | 1; ratio: number; partnerTabId: string };
	/** True while automatic transcript compaction is mutating this session. */
	compacting?: boolean;
	/** In-place handoff that can coexist with a live response. */
	backgroundCompacting?: boolean;
	/** Immutable session kind, fixed when the tab's sidecar was spawned. */
	kind: SessionKind;
	/** Disposable untargeted startup tab. Cleared permanently when its first run starts. */
	placeholder?: boolean;
	/** Present when the tab was spawned bound to a git worktree. */
	worktree?: IpcTabWorktree;
	/** Authoritative transcript attached to this tab, available before session_info_update; null clears it. */
	sessionPath?: string | null;
	/** Present once the tab's sidecar reported session_info_update. */
	sessionId?: string;
	/** Null explicitly clears the previous session's cached title. */
	title?: string | null;
	/** Run outcome a background chip shows: auto-retry in flight, or the last run failed. Null clears it. */
	attention?: "retrying" | "failed" | null;
	/** Provider error behind `attention: "failed"`. */
	attentionDetail?: string;
	/** The auto-retry in flight (null clears), so a tab shown mid-saga can render it. */
	retry?: IpcTabRetry | null;
}

/** One auto-retry wait, as the agent announced it; `startedAt` is main's clock. */
export interface IpcTabRetry {
	attempt: number;
	maxAttempts: number;
	delayMs: number;
	errorMessage: string;
	startedAt: number;
}

/** TAB_STATUS push payload — a full tab snapshot from any tab, active or background. */
export type IpcTabStatusPayload = IpcTabInfo & {
	/** One-shot outcome from a parked turn whose terminal reply the renderer does not receive. */
	settledRun?: "complete" | "failed";
};

/** TERMINAL_FRAME push: one sidecar terminal frame and the tab it belongs to. */
export interface IpcTerminalFramePayload {
	tabId: string;
	frame: RpcTerminalFrame;
}

/** Full sidecar event tagged with the tab that emitted it. The preload drops
 * envelopes from a previously active tab after SET_ACTIVE_TAB resolves. */
export interface IpcActiveTabEnvelope<T> {
	tabId: string;
	payload: T;
}

/** Spawn a tab bound to the calling window. Defaults: caller's cwd, fresh session. */
export interface IpcSpawnTabPayload {
	cwd?: string;
	sessionPath?: string;
	/** Session kind for the new tab; omitted = "agent". Immutable once spawned. */
	kind?: SessionKind;
	/** Spawn a full agent in the GUI-owned default Work workspace. */
	defaultWorkspace?: boolean;
	/**
	 * Worktree binding minted by a prior worktree_create RPC: cwd is the
	 * worktree path and the tab carries the binding for chip rendering and
	 * the close-time cleanup prompt.
	 */
	worktree?: IpcTabWorktree;
}

/** Phone access: which tab a host/stop request targets. */
export interface IpcCollabPhoneTabPayload {
	tabId: string;
}

/** Phone access: persist `collab.autoStart`. */
export interface IpcCollabPhoneAutoStartPayload {
	mode: CollabAutoStartMode;
}

/**
 * Phone hub state, for the dialog that shows the one link.
 *
 * `link` is the whole feature: one URL a phone scans, granting every session.
 * It is null until the user turns the hub on, and changes whenever the room is
 * rotated, so the dialog must render whatever it is told rather than cache it.
 */
export interface IpcPhoneHubState {
	/** The page URL to encode as a QR and open, or null when the hub is off. */
	link: string | null;
	/**
	 * The same room as a bare socket link (`wss://relay/r/<room>#<key>`), which
	 * is what the dialog shows: short enough to read, and the form the page's
	 * own fragment carries. Null when the hub is off.
	 */
	socketLink: string | null;
	/** The relay socket is up right now. */
	live: boolean;
	/** How many phones are attached. */
	listeners: number;
}

/** Owner of a session file: the tab (and its window) currently attached to it. */
export interface IpcSessionOwner {
	tabId: string;
	/** Owner window's webContents.id. */
	winId: number;
}

export interface IpcSpawnTabResult {
	/**
	 * Minted tab id. Null when the requested sessionPath is already attached
	 * to a tab — the renderer switches to/focuses the owner instead of
	 * spawning a second sidecar for the same file (F-OWN).
	 */
	tabId: string | null;
	/** Resolved cwd when main selected the default Work workspace. */
	cwd?: string;
	/** Present iff tabId is null: the tab/window owning the requested sessionPath. */
	ownerTabId?: string;
	ownerWinId?: number;
	/**
	 * Why the spawn was refused (tabId null). `owned` = the session file is
	 * already attached elsewhere (F-OWN); `kind-mismatch` = the requested kind
	 * disagrees with the target session file's stamped kind.
	 */
	refusal?: "owned" | "kind-mismatch";
}

/** Look up which tab/window owns a session file (F-OWN renderer belt-guards). */
export interface IpcGetSessionOwnerPayload {
	sessionPath: string;
}

export interface IpcCloseTabPayload {
	tabId: string;
}

export interface IpcSetActiveTabPayload {
	tabId: string;
}

/** Two tabs shown side by side whenever either is selected (gui#30). */
export interface IpcTabGroup {
	axis: "columns" | "rows";
	/** The left (columns) or top (rows) pane. */
	firstTabId: string;
	secondTabId: string;
	ratio: number;
}

export interface IpcSetTabViewPayload {
	focusedTabId: string;
	visibleTabIds: string[];
	/** The window's split pairs; omitted keeps the ones main already has. */
	groups?: IpcTabGroup[];
}

export interface IpcSetTabOrderPayload {
	tabIds: string[];
}

export interface IpcSidecarRestartPayload {
	/** Omitted for manual active-tab restarts; plugin activation always supplies the origin tab. */
	tabId?: string;
	sessionPath?: string;
}

/** What changed under the active Wisa agent profile: learned skills and project memory. */
export interface IpcMemoryChange {
	skills: boolean;
	/** Memory folder names (encoded project paths) that changed. */
	memoryRoots: string[];
}

/**
 * One `.json` file in the custom themes folder, as read from disk. The
 * renderer checks its colors and fills it from a built-in theme.
 */
export interface IpcCustomThemeFile {
	/** File name without `.json`: the theme's stable id. */
	id: string;
	fileName: string;
	/** Parsed JSON; absent when the file could not be read or parsed. */
	data?: unknown;
	/** Why the file could not be read or parsed. */
	error?: string;
}

export interface IpcCustomThemes {
	/** The active Wisa profile's gui/themes folder. */
	dir: string;
	files: IpcCustomThemeFile[];
}

export interface IpcSaveCustomThemeRequest {
	/** The file to replace; a new theme leaves it out and gets a file named after it. */
	fileName?: string;
	/** The theme file's JSON. */
	theme: Record<string, unknown>;
}

export type IpcSaveCustomThemeResult =
	| { ok: true; fileName: string; themes: IpcCustomThemes }
	| { ok: false; error: string };

export type IpcDeleteCustomThemeResult = { ok: true; themes: IpcCustomThemes } | { ok: false; error: string };

export interface SessionInfo {
	path: string;
	id: string;
	title: string | null;
	cwd: string;
	created: string;
	modified: string;
	messageCount: number;
	size: number;
	status: "complete" | "interrupted" | "aborted" | "error" | "pending" | "unknown";
	/** Session kind read from the file header; absent = agent (legacy sessions). */
	kind?: "chat";
	parentSessionPath?: string;
	/** The session this file carries on: the agent moved off that file and kept going here. */
	continuationOf?: string;
	/** A subagent's transcript, found in a session's artifact directory. */
	subagent?: boolean;
	firstMessage: string;
	/** Provider/model of the newest assistant reply visible in the indexed tail. */
	lastModel?: string;
}

// ============================================================================
// Preload API Shape (what window.omp exposes)
// ============================================================================

export interface LogBatch {
	lines: string[];
	nextSequence: number;
}

/** Versions/environment the feedback dialog attaches to bug reports. */
export interface SystemInfo {
	appVersion: string;
	platform: string;
	arch: string;
	osRelease: string;
	electron: string;
	chrome: string;
	node: string;
}

/** Colors of the window controls Electron draws over the header on Windows and Linux, as `#rrggbb`. */
export interface CaptionColors {
	color: string;
	symbolColor: string;
}

export interface OmpApi {
	browser: BrowserApi;
	notch: AgentNotchApi;
	notchApps: NotchAppsApi;
	pluginStudio: PluginStudioApi;
	appPlugins: AppPluginsApi;
	wallpaper: WallpaperApi;
	/** `process.platform`: which window controls sit over the header. */
	platform: string;
	/** Native startup language, resolved before the first renderer paint. */
	initialLanguage?: Language;
	/** Saved choice, absent for legacy/new profiles; automatic detection is not a manual language. */
	initialLanguagePreference?: LanguagePreference;
	/** OS detection independent of the saved choice, for switching back to automatic. */
	systemLanguage?: Language;
	windowChrome: {
		isFullScreen(): Promise<boolean>;
		onFullScreenChange(callback: (fullScreen: boolean) => void): () => void;
		setCaptionColors(colors: CaptionColors): void;
		showAppMenu(anchor: { x: number; y: number }): void;
	};
	runtime: {
		/** Best-effort fire-and-forget reporting so fatal render paths never wait on IPC. */
		report(error: RuntimeErrorReport): void;
		logPath(): Promise<string>;
		logSnapshot(): Promise<LogBatch>;
		/** Last `maxLines` runtime-error lines for the feedback dialog's opt-in diagnostics. */
		logTail(maxLines: number): Promise<string[]>;
	};
	app: {
		/**
		 * Quit the whole app through the main-process guard, which confirms while
		 * any session is still working. `window.close()` is NOT a quit: it only
		 * shuts the focused window and leaves the rest of the session behind.
		 */
		quit(): void;
		/** Synchronously acknowledge dirty-state changes before a native close can run. */
		setUnsavedFiles(dirty: boolean): void;
		/** Filesystem path of a dropped or picked `File`; empty for in-memory files (e.g. pasted images). */
		pathForFile(file: File): string;
	};
	rpc: {
		command(cmd: RpcCommand, timeoutMs?: number): Promise<RpcResponse>;
		commandForTab(tabId: string, cmd: RpcCommand, timeoutMs?: number): Promise<RpcResponse>;
		getState(): Promise<RpcResponse>;
		prompt(
			message: string,
			images?: ImageContent[],
			streamingBehavior?: "steer" | "followUp",
			voiceLanguage?: string,
		): Promise<RpcResponse>;
		steer(message: string, images?: ImageContent[], voiceLanguage?: string): Promise<RpcResponse>;
		followUp(message: string, images?: ImageContent[], voiceLanguage?: string): Promise<RpcResponse>;
		abort(): Promise<RpcResponse>;
		abortCompaction(): Promise<RpcResponse>;
		abortAndPrompt(message: string): Promise<RpcResponse>;
		newSession(parentSession?: string): Promise<RpcResponse>;
		dropSession(): Promise<RpcResponse>;
		switchSession(sessionPath: string, model?: SessionModelOverride): Promise<RpcResponse>;
		branch(entryId: string): Promise<RpcResponse>;
		fork(): Promise<RpcResponse>;
		eval(code: string, language?: "python" | "js" | "ruby" | "julia", excluded?: boolean): Promise<RpcResponse>;
		abortEval(): Promise<RpcResponse>;
		dequeue(): Promise<RpcResponse>;
		getQueue(): Promise<RpcResponse>;
		queueEdit(queueId: string, text: string): Promise<RpcResponse>;
		queueRemove(queueId: string): Promise<RpcResponse>;
		queueMove(queueId: string, toIndex: number, toLane?: "steering" | "followUp"): Promise<RpcResponse>;
		queueClear(lane?: "steering" | "followUp"): Promise<RpcResponse>;
		setModel(provider: string, modelId: string): Promise<RpcResponse>;
		cycleModel(direction?: "forward" | "backward"): Promise<RpcResponse>;
		retry(): Promise<RpcResponse>;
		clearContext(): Promise<RpcResponse>;
		abortSubagent(agentId: string): Promise<RpcResponse>;
		reviveSubagent(agentId: string): Promise<RpcResponse>;
		writeLocalPaste(content: string): Promise<RpcResponse>;
		protectPaste(sessionId: string, text: string): Promise<RpcResponse>;
		getActiveTools(): Promise<RpcResponse>;
		setPrewalk(enabled: boolean): Promise<RpcResponse>;
		fresh(): Promise<RpcResponse>;
		shakeContext(mode: "elide" | "images" | "thinking"): Promise<RpcResponse>;
		reloadPlugins(): Promise<RpcResponse>;
		setForceTool(payload: { tool: string } | { clear: true }): Promise<RpcResponse>;
		getForceTool(): Promise<RpcResponse>;
		listForeignSessions(source: "claude" | "codex"): Promise<RpcResponse>;
		importForeignSession(source: "claude" | "codex", foreignId: string): Promise<RpcResponse>;
		previewOfficialArchive(filePath: string): Promise<RpcResponse>;
		importOfficialArchive(filePath: string, archiveId: string, conversationIds: string[]): Promise<RpcResponse>;
		forkFrom(entryId: string): Promise<RpcResponse>;
		switchLeaf(entryId: string, options?: { summarize?: boolean; customInstructions?: string }): Promise<RpcResponse>;
		resumeAfterAskReanswer(): Promise<RpcResponse>;
		getCommandArgCompletions(command: string, prefix: string): Promise<RpcResponse>;
		mcpAdd(name: string, config: RpcMcpServerInput, scope?: "user" | "project"): Promise<RpcResponse>;
		mcpTest(probe: { name?: string; config?: RpcMcpServerInput }): Promise<RpcResponse>;
		mcpReauth(name: string): Promise<RpcResponse>;
		mcpReauthCancel(name: string): Promise<RpcResponse>;
		marketplaceAction(payload: {
			action: "add" | "remove" | "update" | "install" | "uninstall" | "upgrade" | "list_available";
			marketplace?: string;
			plugin?: string;
			source?: string;
		}): Promise<RpcResponse>;
		getPluginDetail(pluginId: string): Promise<RpcResponse>;
		setPluginFeatures(pluginId: string, features: string[]): Promise<RpcResponse>;
		setPluginSetting(pluginId: string, key: string, value: unknown): Promise<RpcResponse>;
		deletePluginSetting(pluginId: string, key: string): Promise<RpcResponse>;
		getDirectories(): Promise<RpcResponse>;
		addDirectory(path: string): Promise<RpcResponse>;
		removeDirectory(path: string): Promise<RpcResponse>;
		moveSession(path: string): Promise<RpcResponse>;
		getGitStatus(): Promise<RpcResponse>;
		getGitChanges(): Promise<RpcResponse>;
		getGitDiff(path: string): Promise<RpcResponse>;
		worktreeCreate(name: string, options?: { baseCwd?: string; baseRef?: "HEAD" | "default" }): Promise<RpcResponse>;
		worktreeRemove(path: string, force?: boolean): Promise<RpcResponse>;
		prRepo(): Promise<RpcResponse>;
		prList(state?: "open" | "closed" | "merged" | "all", limit?: number): Promise<RpcResponse>;
		prGet(number: number): Promise<RpcResponse>;
		prDiff(number: number, path: string): Promise<RpcResponse>;
		prDraft(options?: { base?: string; head?: string }): Promise<RpcResponse>;
		prCreate(input: {
			title: string;
			body: string;
			base?: string;
			head?: string;
			draft?: boolean;
		}): Promise<RpcResponse>;
		prCheckout(number: number): Promise<RpcResponse>;
		liveStart(options?: { voice?: string; instructions?: string }): Promise<RpcResponse>;
		liveMute(muted?: boolean): Promise<RpcResponse>;
		liveStop(): Promise<RpcResponse>;
		dictationStart(language?: string): Promise<RpcResponse>;
		dictationAudio(pcm16Base64: string): Promise<RpcResponse>;
		dictationStop(): Promise<RpcResponse>;
		dictationCancel(): Promise<RpcResponse>;
		debug(params: RpcDebugParams): Promise<RpcResponse>;
		collabStart(relayUrl?: string, view?: boolean): Promise<RpcResponse>;
		collabJoin(link: string): Promise<RpcResponse>;
		collabLeave(): Promise<RpcResponse>;
		getCollabState(): Promise<RpcResponse>;
		getAvailableModels(forceRefresh?: boolean, provider?: string): Promise<RpcResponse>;
		discoverProviderModels(params: DiscoverProviderModelsParams): Promise<RpcResponse>;
		setThinkingLevel(level: ThinkingLevel | "auto"): Promise<RpcResponse>;
		cycleThinkingLevel(): Promise<RpcResponse>;
		setFastMode(enabled: boolean, ultrafast?: boolean): Promise<RpcResponse>;
		setSlowMode(enabled: boolean): Promise<RpcResponse>;
		setSteeringMode(mode: "all" | "one-at-a-time"): Promise<RpcResponse>;
		setFollowUpMode(mode: "all" | "one-at-a-time"): Promise<RpcResponse>;
		setInterruptMode(mode: "immediate" | "wait"): Promise<RpcResponse>;
		compact(customInstructions?: string): Promise<RpcResponse>;
		setAutoCompaction(enabled: boolean): Promise<RpcResponse>;
		setAutoRetry(enabled: boolean): Promise<RpcResponse>;
		abortRetry(): Promise<RpcResponse>;
		bash(command: string, excluded?: boolean): Promise<RpcResponse>;
		abortBash(): Promise<RpcResponse>;
		getSessionStats(): Promise<RpcResponse>;
		setSessionPinned(sessionId: string, pinned: boolean): Promise<RpcResponse>;
		getChatConfig(): Promise<RpcResponse>;
		setChatConfig(config: Partial<RpcChatConfig>): Promise<RpcResponse>;
		exportHtml(outputPath?: string): Promise<RpcResponse>;
		getBranchMessages(): Promise<RpcResponse>;
		getLastAssistantText(): Promise<RpcResponse>;
		getCopyTargets(): Promise<RpcResponse>;
		setSessionName(name: string): Promise<RpcResponse>;
		setEntryLabel(entryId: string, label?: string): Promise<RpcResponse>;
		handoff(customInstructions?: string): Promise<RpcResponse>;
		getMessages(): Promise<RpcResponse>;
		getMessagesPage(cursor?: string, limit?: number): Promise<RpcResponse>;
		getLoginProviders(): Promise<RpcResponse>;
		login(providerId: string): Promise<RpcResponse>;
		/** Sign a provider in with an API key the GUI collected itself; works where `login` cannot ask for a secret. */
		setApiKey(providerId: string, apiKey: string): Promise<RpcResponse>;
		getLogoutAccounts(providerId: string): Promise<RpcResponse>;
		logout(providerId: string, credentialId: number): Promise<RpcResponse>;
		getUsage(): Promise<RpcResponse>;
		getSettingsSchema(): Promise<RpcResponse>;
		getSettings(paths?: string[]): Promise<RpcResponse>;
		setSetting(path: string, value: unknown): Promise<RpcResponse>;
		getProviders(forceRefresh?: boolean): Promise<RpcResponse>;
		setPlanMode(enabled: boolean): Promise<RpcResponse>;
		getPlanMode(): Promise<RpcResponse>;
		getModelRoles(): Promise<RpcResponse>;
		setModelRole(
			role: string,
			modelId: string | null,
			thinkingLevel?: ThinkingLevel | "auto",
			scope?: "global" | "project",
		): Promise<RpcResponse>;
		getModelRoleMetadata(): Promise<RpcResponse>;
		getAvailableCommands(): Promise<RpcResponse>;
		getSkills(): Promise<RpcResponse>;
		getSkillDetail(name: string): Promise<RpcResponse>;
		getAgentDefinitions(): Promise<RpcResponse>;
		getHooks(): Promise<RpcResponse>;
		getMcpServers(): Promise<RpcResponse>;
		getGuiThemes(): Promise<RpcResponse>;
		getPlugins(): Promise<RpcResponse>;
		getMarketplaces(): Promise<RpcResponse>;
		getPromptTemplates(): Promise<RpcResponse>;
		getMemoryReport(): Promise<RpcResponse>;
		getMemoryOverview(cwd?: string): Promise<RpcResponse>;
		getMemoryActivity(cwd?: string): Promise<RpcResponse>;
		editMemory(edit: RpcMemoryEdit, cwd?: string): Promise<RpcResponse>;
		updateMemory(cwd?: string, minIdleMinutes?: number): Promise<RpcResponse>;
		getSecurityDashboard(): Promise<RpcResponse>;
		getSecurityScan(scanId: string): Promise<RpcResponse>;
		securityStart(target: RpcSecurityTargetInput): Promise<RpcResponse>;
		securityCancel(operationId: string): Promise<RpcResponse>;
		securityValidate(scanId: string, findingId: string): Promise<RpcResponse>;
		securitySetDisposition(
			scanId: string,
			findingId: string,
			status: RpcSecurityDispositionStatus,
			rationale?: string,
		): Promise<RpcResponse>;
		getSshHosts(): Promise<RpcResponse>;
		sshManage(payload: {
			action: "create" | "update" | "delete";
			scope: "user" | "project";
			name: string;
			previousName?: string;
			previousScope?: "user" | "project";
			host?: RpcSshHostInput;
		}): Promise<RpcResponse>;
		sshTest(host: RpcSshHostInput & { name: string }): Promise<RpcResponse>;
		getOmpUpdate(): Promise<RpcResponse>;
		getContextReport(): Promise<RpcResponse>;
		previewShareSession(): Promise<RpcResponse>;
		shareSession(snapshotId?: string): Promise<RpcResponse>;
		getJobs(): Promise<RpcResponse>;
		getSessionTree(): Promise<RpcResponse>;
		getThemes(): Promise<RpcResponse>;
		getThemeColors(name: string): Promise<RpcResponse>;
		getTranscript(): Promise<RpcResponse>;
		planApproval(
			approved: boolean,
			option?: "execute" | "compact" | "keep_context" | "save",
			feedback?: string,
			savePath?: string,
		): Promise<RpcResponse>;
		getVibeMode(): Promise<RpcResponse>;
		setVibeMode(enabled: boolean): Promise<RpcResponse>;
		getGoal(): Promise<RpcResponse>;
		guidedGoal(initial?: string): Promise<RpcResponse>;
		setAgentsPaused(enabled: boolean): Promise<RpcResponse>;
		setGoal(args: {
			objective?: string;
			tokenBudget?: number | null;
			action?: "pause" | "resume" | "drop";
		}): Promise<RpcResponse>;
		btw(question: string): Promise<RpcResponse>;
		btwBranch(): Promise<RpcResponse>;
		tan(work: string): Promise<RpcResponse>;
		omfg(complaint: string): Promise<RpcResponse>;
		getLoopMode(): Promise<RpcResponse>;
		setLoopMode(enabled: boolean, args?: string): Promise<RpcResponse>;
		setSkillEnabled(name: string, enabled: boolean): Promise<RpcResponse>;
		manageSkill(args: {
			action: "create" | "update" | "delete";
			name: string;
			description?: string;
			body?: string;
		}): Promise<RpcResponse>;
		setHookEnabled(hookId: string, enabled: boolean): Promise<RpcResponse>;
		setPluginEnabled(pluginId: string, enabled: boolean, scope?: "user" | "project"): Promise<RpcResponse>;
		mcpAction(
			name: string,
			action: "enable" | "disable" | "reconnect" | "remove",
			scope?: "user" | "project",
		): Promise<RpcResponse>;
		setTodos(phases: TodoPhase[]): Promise<RpcResponse>;
		setSubagentSubscription(level: "off" | "progress" | "events"): Promise<RpcResponse>;
		getSubagents(): Promise<RpcResponse>;
		getSubagentMessages(subagentId?: string, sessionFile?: string, fromByte?: number): Promise<RpcResponse>;
		setHostTools(tools: unknown[]): Promise<RpcResponse>;
		setHostUriSchemes(schemes: unknown[]): Promise<RpcResponse>;
		/** Synthesize speech in Core without playing it there. */
		synthesizeSpeech(text: string, language: Language): Promise<RpcResponse>;
	};
	events: {
		onBatch(callback: (events: AgentSessionEvent[]) => void): () => void;
		onSidecarStatus(callback: (status: IpcSidecarStatusPayload) => void): () => void;
		onTabStatus(callback: (payload: IpcTabStatusPayload) => void): () => void;
		onFocusTab(callback: (tabId: string) => void): () => void;
		onExtensionUi(callback: (request: ExtensionUIRequest, tabId: string) => void): () => void;
		onHostToolCall(callback: (request: HostToolCallRequest) => void): () => void;
		onHostUriRequest(callback: (request: HostUriRequest) => void): () => void;
		onLiveFrame(callback: (frame: RpcLiveFrame) => void): () => void;
		onModelCatalogUpdate(callback: (frame: ModelCatalogUpdateFrame) => void): () => void;
		onSubagentFrame(callback: (frame: SubagentFrame) => void): () => void;
		onCommandsUpdate(callback: (commands: AvailableCommand[]) => void): () => void;
		onConfigUpdate(callback: (payload: ConfigUpdateFrame) => void): () => void;
		onPromptResult(callback: (frame: PromptResultFrame) => void): () => void;
		onCommandOutput(callback: (frame: CommandOutputFrame) => void): () => void;
		onSessionInfoUpdate(callback: (frame: SessionInfoUpdateFrame) => void): () => void;
		onExtensionError(callback: (frame: ExtensionErrorFrame) => void): () => void;
		/** Full-stream variants keep the originating visible tab id. */
		onTabBatch(
			callback: (events: AgentSessionEvent[], tabId: string, assistantStream?: IpcAssistantStream) => void,
		): () => void;
		onTabSidecarStatus(callback: (status: IpcSidecarStatusPayload, tabId: string) => void): () => void;
		onTabSubagentFrame(callback: (frame: SubagentFrame, tabId: string) => void): () => void;
		onTabDictationFrame(callback: (frame: RpcDictationFrame, tabId: string) => void): () => void;
		/** Side questions retain their originating tab even when it is parked. */
		onTabBtwFrame(callback: (frame: RpcBtwFrame, tabId: string) => void): () => void;
		onTabModelCatalogUpdate(callback: (frame: ModelCatalogUpdateFrame, tabId: string) => void): () => void;
		onTabCommandsUpdate(callback: (commands: AvailableCommand[], tabId: string) => void): () => void;
		onTabMcpServersChanged(callback: (tabId: string) => void): () => void;
		onTabConfigUpdate(callback: (payload: ConfigUpdateFrame, tabId: string) => void): () => void;
		onTabPromptResult(callback: (frame: PromptResultFrame, tabId: string) => void): () => void;
		onTabCommandOutput(callback: (frame: CommandOutputFrame, tabId: string) => void): () => void;
		onTabSessionInfoUpdate(callback: (frame: SessionInfoUpdateFrame, tabId: string) => void): () => void;
		onTabExtensionError(callback: (frame: ExtensionErrorFrame, tabId: string) => void): () => void;
		onSessionsChanged(callback: () => void): () => void;
		onMemoryChanged(callback: (change: IpcMemoryChange) => void): () => void;
		onLogBatch(callback: (batch: LogBatch) => void): () => void;
		onLogLines(callback: (lines: string[]) => void): () => void;
		onMenuAction(callback: (action: MenuAction, payload?: MenuActionPayload) => void): () => void;
		onDeepLink(callback: (link: DeepLinkPayload) => void): () => void;
		onUpdaterStatus(callback: (status: UpdateStatus) => void): () => void;
		onTerminalFrame(callback: (payload: IpcTerminalFramePayload) => void): () => void;
	};
	updater: {
		check(): Promise<UpdateStatus>;
		download(): Promise<UpdateStatus>;
		apply(): Promise<void>;
		getStatus(): Promise<UpdateStatus>;
		version(): Promise<string>;
	};
	ui: {
		respondExtensionUi(response: ExtensionUIResponse): void;
		sendHostToolResult(result: HostToolResult): void;
		sendHostToolUpdate(update: HostToolUpdate): void;
		sendHostUriResult(result: HostUriResult): void;
	};
	/** Scheduled tasks (plan/23), owned by the main-process scheduler. */
	scheduler: {
		snapshot(): Promise<SchedulerSnapshot>;
		validate(draft: TaskDraft, editingId?: string): Promise<DraftProblem[]>;
		create(draft: TaskDraft): Promise<TaskSaveResult>;
		update(taskId: string, config: TaskConfig): Promise<TaskSaveResult>;
		setEnabled(taskId: string, enabled: boolean): Promise<TaskSaveResult>;
		archive(taskId: string, cancelLive: boolean): Promise<void>;
		/** Permanently delete an archived task with its runs, sessions and branches. */
		remove(taskId: string): Promise<boolean>;
		runNow(taskId: string): Promise<TaskRun | null>;
		cancelRun(runId: string): Promise<boolean>;
		review(runId: string, decision: "accepted" | "rejected", note?: string): Promise<TaskRun | null>;
		setPaused(paused: boolean): Promise<void>;
		setLimits(patch: Partial<Pick<SchedulerLimits, "maxConcurrentRuns" | "retainDays">>): Promise<void>;
		insights(periodDays: number, taskId?: string): Promise<SchedulerInsights>;
		getRun(runId: string): Promise<TaskRun | null>;
		taskRuns(taskId: string): Promise<TaskRun[]>;
		revisions(taskId: string): Promise<TaskRevision[]>;
		onSnapshot(callback: (snapshot: SchedulerSnapshot) => void): () => void;
		onProgress(callback: (runId: string, progress: RunProgress) => void): () => void;
		onOpen(callback: (target: SchedulerOpenTarget) => void): () => void;
		/** Finished runs worth a look, newest first, with their read state. */
		notices(): Promise<TaskNotice[]>;
		/** Mark these notices read, or all of them when `ids` is omitted. */
		markNoticesRead(ids?: string[]): Promise<void>;
		onNotices(callback: (notices: TaskNotice[]) => void): () => void;
	};
	sessions: {
		list(scope: "local" | "global"): Promise<SessionInfo[]>;
		delete(sessionPath: string): Promise<void>;
		rename(sessionPath: string, name: string): Promise<void>;
		search(query: string, scope: "local" | "global"): Promise<string[]>;
		/** Message-level search over user and assistant text; `cwd` limits it to one project. */
		searchConversations(query: string, cwd?: string | null): Promise<ConversationSearchResponse>;
		/**
		 * Open a session (or a fresh project window) in a new parallel window.
		 * False at the cap. When `sessionPath` is already attached to a tab,
		 * the owner window is focused instead of spawning (F-OWN) and the
		 * call resolves true — the session is foregrounded either way.
		 */
		openInNewWindow(payload: IpcSessionOpenNewWindowPayload): Promise<boolean>;
	};
	tabs: {
		/** The calling window's tabs in acquisition order (boot reconciliation). */
		list(rendererAttach?: boolean): Promise<IpcTabInfo[]>;
		/**
		 * Spawn a background tab bound to this window. Null at the pool cap.
		 * When `sessionPath` is already attached to a tab, resolves with
		 * `{ tabId: null, ownerTabId, ownerWinId }` instead of spawning (F-OWN).
		 */
		spawn(payload: IpcSpawnTabPayload): Promise<IpcSpawnTabResult | null>;
		/** Release a tab's sidecar. False when the tab is unknown or foreign. */
		close(tabId: string): Promise<boolean>;
		/** Move full event forwarding to this tab. False when unknown or foreign. */
		setActive(tabId: string): Promise<boolean>;
		/** Set the focused tab plus the one or two tabs rendered by the window, and its split pairs. */
		setView(focusedTabId: string, visibleTabIds: string[], groups?: IpcTabGroup[]): Promise<boolean>;
		/** Reorder this window's tabs. False when the window has none. */
		setOrder(tabIds: string[]): Promise<boolean>;
		/** The tab/window currently attached to a session file, if any (F-OWN). */
		getSessionOwner(sessionPath: string): Promise<IpcSessionOwner | null>;
	};
	stats: {
		fetch(path: string, params?: Record<string, string>): Promise<unknown>;
		/** Base URL of the bundled stats dashboard (null while the server is down). */
		url(): Promise<IpcStatsUrlResult>;
	};
	bench: {
		run(options: IpcBenchmarkRunOptions): Promise<IpcBenchmarkRunResult>;
		abort(): Promise<boolean>;
	};
	system: {
		info(): Promise<SystemInfo>;
		/** Consent-gated ASN lookup; never includes public IP or location. */
		networkStatus(): Promise<NetworkStatus>;
		onNetworkStatusChanged(callback: () => void): () => void;
		openExternal(url: string): Promise<void>;
		fetchRemoteImage(url: string): Promise<string | null>;
		/** Open a file in the system editor; relative paths resolve against the workspace. */
		openPath(path: string): Promise<IpcOpenPathResult>;
		/** Open the OS terminal at this tab's current workspace. */
		openTerminal(tabId: string): Promise<IpcOpenPathResult>;
		/** Resolve paths for a tab; workspaceOnly restricts ordinary files to the real workspace root. */
		resolvePaths(paths: string[], tabId?: string, workspaceOnly?: boolean): Promise<Array<IpcResolvedPath | null>>;
		/** Show a file or folder in the system file manager. */
		revealPath(path: string): Promise<IpcOpenPathResult>;
		showSaveDialog(defaultPath?: string, filters?: { name: string; extensions: string[] }[]): Promise<string | null>;
		exportOfficeTheme(text: string): Promise<boolean>;
		showOpenDialog(
			filters?: { name: string; extensions: string[] }[],
			options?: { directory?: boolean },
		): Promise<string[] | null>;
		clipboardRead(): Promise<string>;
		clipboardWrite(text: string): Promise<void>;
		/** Write a finished recording blob to the user-picked path. */
		recorderSave(path: string, data: ArrayBuffer): Promise<{ ok: boolean; error?: string }>;
		notify(title: string, body?: string): void;
		/** Synthesize Vietnamese audio with the local VAIS-1000 model. */
		synthesizeVietnameseSpeech(text: string): Promise<{ audio: Uint8Array<ArrayBuffer> } | { error: string }>;
		cancelVietnameseSpeech(): Promise<void>;
	};
	themes: {
		list(): Promise<IpcCustomThemes>;
		openFolder(): Promise<IpcOpenPathResult>;
		save(request: IpcSaveCustomThemeRequest): Promise<IpcSaveCustomThemeResult>;
		/** Moves the file to the trash. */
		delete(fileName: string): Promise<IpcDeleteCustomThemeResult>;
		onChanged(callback: (themes: IpcCustomThemes) => void): () => void;
	};
	/**
	 * Phone access: read every tab's collab room, host/stop one tab, and set the
	 * auto-host setting. Backed by the agent's own collab RPCs — see
	 * src/main/collab-phone.ts.
	 */
	collabPhone: {
		snapshot(): Promise<CollabPhoneSnapshot>;
		/** Hosts a control-access room; the entry carries both its links. */
		start(payload: IpcCollabPhoneTabPayload): Promise<CollabPhoneEntry>;
		stop(payload: IpcCollabPhoneTabPayload): Promise<CollabPhoneEntry>;
		/** Persists `collab.autoStart` and hosts the tabs already open when it turns on. */
		setAutoStart(payload: IpcCollabPhoneAutoStartPayload): Promise<CollabPhoneSnapshot>;
	};
	/**
	 * The one-link phone hub: a single room listing every session, so a phone
	 * can start, watch and switch sessions instead of holding one link per tab.
	 * See src/main/phone-hub.ts.
	 */
	phoneHub: {
		/** Current state; never starts hosting. */
		state(): Promise<IpcPhoneHubState>;
		/** Start hosting, or reuse the running room. */
		start(): Promise<IpcPhoneHubState>;
		/** Stop hosting: every link already handed out stops working. */
		stop(): Promise<IpcPhoneHubState>;
		/** Rotate the room and key, revoking links without turning the hub off. */
		revoke(): Promise<IpcPhoneHubState>;
	};
	prefs: {
		get(key?: string): Promise<unknown>;
		set(key: string, value: unknown): Promise<void>;
		resetSettings(): Promise<"restarting" | "busy" | "offline" | "saved">;
		onLanguageChanged(callback: (preference: LanguagePreference) => void): () => void;
		/** Fires in every window after any window saves shortcut changes. */
		onKeymapChanged(callback: () => void): () => void;
		getOffice(): Promise<IpcOfficePrefsSnapshot>;
		saveOffice(revision: number, value: unknown): Promise<IpcOfficePrefsWriteResult>;
		onOfficeChanged(callback: (snapshot: IpcOfficePrefsSnapshot) => void): () => void;
		windowToggleStatus(): Promise<IpcWindowToggleStatus>;
		/** Report the keyboard layout in use: code → the character its key types unshifted. */
		setKeyboardLayout(layout: Record<string, string>): Promise<void>;
		updateLaunchProfile(cwd: string, patch: Partial<LaunchProfile>): Promise<LaunchProfile>;
	};
	sidecar: {
		restart(payload?: IpcSidecarRestartPayload): Promise<void>;
		selectProject(): Promise<string | null>;
		setProject(cwd: string): Promise<boolean>;
		defaultWorkspace(): Promise<string>;
		getStatus(): Promise<IpcSidecarStatusPayload>;
		getProxyWarnings(): Promise<DroppedProxy[]>;
	};
	tray: {
		pushState(state: TrayState): void;
	};
	progress: {
		set(state: RunProgressState): void;
	};
	models: {
		listProviders(): Promise<CustomProviderView[]>;
		upsertProvider(input: CustomProviderInput): Promise<void>;
		deleteProvider(id: string): Promise<void>;
		openConfig(): Promise<{ path: string; opened: boolean }>;
	};
	localModels: {
		inspect(): Promise<LocalModelSystem>;
		discoverGpus(): Promise<void>;
		setGpu(id: string): Promise<void>;
		search(options: OllamaSearch): Promise<OllamaSearchPage>;
		variants(family: string): Promise<LocalModelVariant[]>;
		downloads(): Promise<LocalModelDownloads>;
		enqueue(id: string): Promise<void>;
		cancel(id: string): Promise<void>;
		remove(id: string): Promise<LocalModelRemoval>;
		setTurbo(enabled: boolean): Promise<void>;
		fastResponseModels(): Promise<string[]>;
		setFastResponse(id: string, enabled: boolean): Promise<void>;
		onDownloads(callback: (snapshot: LocalModelDownloads) => void): () => void;
		onRemoved(callback: () => void): () => void;
		onFastResponse(callback: (ids: string[]) => void): () => void;
	};
	fs: {
		list(path?: string, maxDepth?: number, maxEntries?: number, tabId?: string): Promise<IpcFsListResult>;
		explore(payload: IpcFsExplorePayload): Promise<IpcFsListResult>;
		openEdit(payload: IpcFsEditPayload): Promise<IpcFsEditResult>;
		saveEdit(payload: IpcFsSaveEditPayload): Promise<IpcFsEditResult>;
		mutate(payload: IpcFsMutatePayload): Promise<IpcFsMutateResult>;
		read(path: string, maxBytes?: number, tabId?: string): Promise<IpcFsReadResult>;
		readPlan(payload: IpcFsReadPlanPayload): Promise<IpcFsReadPlanResult>;
		readImage(path: string, tabId?: string): Promise<IpcFsReadImageResult>;
		openVideo(path: string, tabId?: string): Promise<string | null>;
		releaseVideo(url: string): Promise<void>;
		documentPreview(path: string, thumbnail: boolean, tabId?: string): Promise<DocumentPreviewResult>;
	};
	pluginCatalog: {
		logo(owner: string): Promise<string | null>;
		inspect(payload: IpcPluginInspectPayload): Promise<IpcPluginInspection>;
	};
	projectAudit: {
		run(id: string, tabId: string): Promise<IpcProjectAuditResponse>;
		cancel(id: string): Promise<void>;
	};
	templates: {
		catalog(): Promise<IpcTemplatesCatalogResult>;
		install(payload: IpcTemplateInstallPayload): Promise<IpcTemplateInstallResult>;
	};
	skillsCommunity: {
		catalog(): Promise<IpcSkillsCommunityCatalogResult>;
		refresh(): Promise<IpcSkillsCommunityCatalogResult>;
		preview(payload: IpcSkillsCommunityPreviewPayload): Promise<IpcSkillsCommunityPreviewResult>;
		onCatalogUpdate(callback: (update: IpcSkillsCommunityCatalogUpdate) => void): () => void;
		install(payload: IpcSkillsCommunityInstallPayload): Promise<IpcSkillsCommunityInstallResult>;
	};
	editor: {
		openExternal(content: string): Promise<{
			ok: boolean;
			unavailable: boolean;
			text: string | null;
			error?: string;
		}>;
	};
}
