/**
 * Preload script: exposes the OmpApi on window.omp via contextBridge.
 * All RPC commands delegate to ipcRenderer.invoke(IPC_COMMANDS.RPC_COMMAND, ...).
 * Event subscriptions return unsubscribe functions.
 */

import { contextBridge, ipcRenderer, webUtils } from "electron";
import { AGENT_NOTCH_CHANNELS, type AgentNotchState } from "../shared/agent-notch";
import type { AppPluginAuthoringResult, AppPluginDraftSnapshot } from "../shared/app-plugin-authoring";
import { APP_PLUGINS_CHANNELS, type AppPluginCommunityEntry, type AppPluginsSnapshot } from "../shared/app-plugins";
import { BROWSER_CHANNELS, type BrowserState } from "../shared/browser";
import type { DocumentPreviewResult } from "../shared/document-preview";
import type {
	ConversationSearchResponse,
	CustomProviderInput,
	CustomProviderView,
	DeepLinkPayload,
	IpcActiveTabEnvelope,
	IpcBenchmarkRunOptions,
	IpcBenchmarkRunResult,
	IpcCollabPhoneAutoStartPayload,
	IpcCollabPhoneTabPayload,
	IpcConversationSearchPayload,
	IpcCustomThemes,
	IpcDeleteCustomThemeResult,
	IpcEventsBatchPayload,
	IpcFsEditPayload,
	IpcFsEditResult,
	IpcFsExplorePayload,
	IpcFsListResult,
	IpcFsMutatePayload,
	IpcFsMutateResult,
	IpcFsReadImageResult,
	IpcFsReadPlanPayload,
	IpcFsReadPlanResult,
	IpcFsReadResult,
	IpcFsSaveEditPayload,
	IpcMemoryChange,
	IpcOfficePrefsSnapshot,
	IpcOfficePrefsWriteResult,
	IpcOpenPathResult,
	IpcPhoneHubState,
	IpcPluginInspection,
	IpcPluginInspectPayload,
	IpcResolvedPath,
	IpcSaveCustomThemeResult,
	IpcSessionOpenNewWindowPayload,
	IpcSessionOwner,
	IpcSetTabOrderPayload,
	IpcSetTabViewPayload,
	IpcSidecarRestartPayload,
	IpcSidecarStatusPayload,
	IpcSkillsCommunityCatalogResult,
	IpcSkillsCommunityCatalogUpdate,
	IpcSkillsCommunityInstallPayload,
	IpcSkillsCommunityInstallResult,
	IpcSkillsCommunityPreviewPayload,
	IpcSkillsCommunityPreviewResult,
	IpcSpawnTabPayload,
	IpcSpawnTabResult,
	IpcStatsUrlResult,
	IpcTabGroup,
	IpcTabInfo,
	IpcTabStatusPayload,
	IpcTemplateInstallPayload,
	IpcTemplateInstallResult,
	IpcTemplatesCatalogResult,
	IpcTerminalFramePayload,
	IpcWindowToggleStatus,
	LogBatch,
	MenuAction,
	MenuActionPayload,
	OmpApi,
	RunProgressState,
	RuntimeErrorReport,
	SessionInfo,
	SystemInfo,
	TrayState,
	UpdateStatus,
} from "../shared/ipc-types";
import { type CaptionColors, IPC_COMMANDS, IPC_EVENTS } from "../shared/ipc-types";
import { isLanguage, isLanguagePreference, type LanguagePreference } from "../shared/languages";
import {
	LOCAL_MODEL_CHANNELS,
	type LocalModelDownloads,
	type LocalModelRemoval,
	type LocalModelSystem,
	type LocalModelVariant,
	type OllamaSearch,
	type OllamaSearchPage,
} from "../shared/local-models";
import { NETWORK_STATUS_CHANGED, NETWORK_STATUS_CHANNEL, type NetworkStatus } from "../shared/network-status";
import { NOTCH_APPS_CHANNELS, type NotchAppsSnapshot } from "../shared/notch-apps";
import type { NotchIntegrationInfo } from "../shared/notch-integrations";
import { PLUGIN_STUDIO_CHANNELS, type PluginStudioResult, type PluginStudioSnapshot } from "../shared/plugin-studio";
import { createSessionRpcClient, timeoutForCommand } from "../shared/rpc-client";
import type {
	AgentSessionEvent,
	AvailableCommand,
	CommandOutputFrame,
	ConfigUpdateFrame,
	ExtensionErrorFrame,
	ExtensionUIRequest,
	ExtensionUIResponse,
	HostToolCallRequest,
	HostToolResult,
	HostToolUpdate,
	HostUriRequest,
	HostUriResult,
	ModelCatalogUpdateFrame,
	PromptResultFrame,
	RpcBtwFrame,
	RpcCommand,
	RpcDictationFrame,
	RpcLiveFrame,
	RpcResponse,
	SessionInfoUpdateFrame,
	SubagentFrame,
} from "../shared/rpc-types";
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
} from "../shared/scheduler-types";
import type { ConversationWallpaper } from "../shared/wallpaper";

function rpcCommand(cmd: RpcCommand, timeoutMs?: number): Promise<RpcResponse> {
	return ipcRenderer.invoke(IPC_COMMANDS.RPC_COMMAND, {
		command: cmd,
		timeoutMs: timeoutMs ?? timeoutForCommand(cmd),
	});
}

function subscribe<T>(channel: string, callback: (data: T) => void): () => void {
	const listener = (_event: Electron.IpcRendererEvent, data: T) => {
		// Node aborts the remaining listeners of an emit once one throws, so a
		// single bad handler would silently freeze every other feature listening
		// to the same main->renderer channel. Isolate it and report instead.
		try {
			callback(data);
		} catch (error) {
			const failure = error instanceof Error ? error : new Error(String(error));
			ipcRenderer.send(IPC_COMMANDS.RUNTIME_ERROR_REPORT, {
				source: "preload",
				message: `IPC handler for "${channel}" failed: ${failure.message}`,
				stack: failure.stack,
				details: { channel },
			} satisfies RuntimeErrorReport);
		}
	};
	ipcRenderer.on(channel, listener);
	return () => {
		ipcRenderer.removeListener(channel, listener);
	};
}

let logSubscriptions = 0;

function subscribeLogs(callback: (batch: LogBatch) => void): () => void {
	const unsubscribe = subscribe(IPC_EVENTS.LOG_LINE, callback);
	if (++logSubscriptions === 1) ipcRenderer.send(IPC_COMMANDS.LOG_SUBSCRIPTION, true);
	let subscribed = true;
	return () => {
		if (!subscribed) return;
		subscribed = false;
		unsubscribe();
		if (--logSubscriptions === 0) ipcRenderer.send(IPC_COMMANDS.LOG_SUBSCRIPTION, false);
	};
}

let activeTabId: string | null = null;

function subscribeActiveTab<T>(channel: string, callback: (data: T) => void): () => void {
	return subscribe<IpcActiveTabEnvelope<T>>(channel, envelope => {
		if (activeTabId === null || envelope.tabId === activeTabId) callback(envelope.payload);
	});
}

function subscribeTab<T>(channel: string, callback: (data: T, tabId: string) => void): () => void {
	return subscribe<IpcActiveTabEnvelope<T>>(channel, envelope => callback(envelope.payload, envelope.tabId));
}

const languageArgument = "--wisa-initial-language=";
const initialLanguage = process.argv.find(arg => arg.startsWith(languageArgument))?.slice(languageArgument.length);
const preferenceArgument = "--wisa-language-preference=";
const initialLanguagePreference = process.argv
	.find(arg => arg.startsWith(preferenceArgument))
	?.slice(preferenceArgument.length);
const systemLanguageArgument = "--wisa-system-language=";
const systemLanguage = process.argv
	.find(arg => arg.startsWith(systemLanguageArgument))
	?.slice(systemLanguageArgument.length);

const api: OmpApi = {
	browser: {
		getState: () => ipcRenderer.invoke(BROWSER_CHANNELS.get) as Promise<BrowserState>,
		command: command => ipcRenderer.invoke(BROWSER_CHANNELS.command, command) as Promise<BrowserState>,
		onChanged: callback => subscribe<BrowserState>(BROWSER_CHANNELS.changed, callback),
	},
	initialLanguage: isLanguage(initialLanguage) ? initialLanguage : undefined,
	initialLanguagePreference: isLanguagePreference(initialLanguagePreference) ? initialLanguagePreference : undefined,
	systemLanguage: isLanguage(systemLanguage) ? systemLanguage : undefined,
	notch: {
		getState: () => ipcRenderer.invoke(AGENT_NOTCH_CHANNELS.get) as Promise<AgentNotchState>,
		configure: settings => ipcRenderer.invoke(AGENT_NOTCH_CHANNELS.configure, settings) as Promise<AgentNotchState>,
		exportSetup: () => ipcRenderer.invoke(AGENT_NOTCH_CHANNELS.exportSetup) as Promise<boolean>,
		importSetup: () => ipcRenderer.invoke(AGENT_NOTCH_CHANNELS.importSetup) as Promise<AgentNotchState | null>,
		integrations: () => ipcRenderer.invoke(AGENT_NOTCH_CHANNELS.integrations) as Promise<NotchIntegrationInfo[]>,
		connectAgent: (agent, connected) =>
			ipcRenderer.invoke(AGENT_NOTCH_CHANNELS.connectAgent, agent, connected) as Promise<NotchIntegrationInfo[]>,
		onChanged: callback => subscribe<AgentNotchState>(AGENT_NOTCH_CHANNELS.changed, callback),
	},
	notchApps: {
		command: args => ipcRenderer.invoke(NOTCH_APPS_CHANNELS.command, args) as Promise<NotchAppsSnapshot>,
		customize: (tabId, enabled) =>
			ipcRenderer.invoke(NOTCH_APPS_CHANNELS.customize, tabId, enabled) as Promise<{ enabled: boolean }>,
		onChanged: callback => subscribe<NotchAppsSnapshot>(NOTCH_APPS_CHANNELS.changed, callback),
	},
	pluginStudio: {
		command: (tabId, args) =>
			ipcRenderer.invoke(PLUGIN_STUDIO_CHANNELS.command, tabId, args) as Promise<PluginStudioResult>,
		customize: (tabId, enabled) =>
			ipcRenderer.invoke(PLUGIN_STUDIO_CHANNELS.customize, tabId, enabled) as Promise<{ enabled: boolean }>,
		onChanged: callback => subscribe<PluginStudioSnapshot>(PLUGIN_STUDIO_CHANNELS.changed, callback),
	},
	appPlugins: {
		customize: (tabId, enabled) =>
			ipcRenderer.invoke(APP_PLUGINS_CHANNELS.customize, tabId, enabled) as Promise<{ enabled: boolean }>,
		drafts: (tabId, args) =>
			ipcRenderer.invoke(APP_PLUGINS_CHANNELS.drafts, tabId, args) as Promise<AppPluginAuthoringResult>,
		onDraftsChanged: callback => subscribe<AppPluginDraftSnapshot>(APP_PLUGINS_CHANNELS.draftsChanged, callback),
		list: () => ipcRenderer.invoke(APP_PLUGINS_CHANNELS.list) as Promise<AppPluginsSnapshot>,
		importPlugin: () => ipcRenderer.invoke(APP_PLUGINS_CHANNELS.import) as Promise<AppPluginsSnapshot>,
		importGitHub: url => ipcRenderer.invoke(APP_PLUGINS_CHANNELS.importGitHub, url) as Promise<AppPluginsSnapshot>,
		listCommunity: () => ipcRenderer.invoke(APP_PLUGINS_CHANNELS.listCommunity) as Promise<AppPluginCommunityEntry[]>,
		installCommunity: id =>
			ipcRenderer.invoke(APP_PLUGINS_CHANNELS.installCommunity, id) as Promise<AppPluginsSnapshot>,
		setEnabled: (id, enabled) =>
			ipcRenderer.invoke(APP_PLUGINS_CHANNELS.enabled, id, enabled) as Promise<AppPluginsSnapshot>,
		remove: id => ipcRenderer.invoke(APP_PLUGINS_CHANNELS.remove, id) as Promise<AppPluginsSnapshot>,
		request: (id, revision, method, args) =>
			ipcRenderer.invoke(APP_PLUGINS_CHANNELS.request, id, revision, method, args),
		onChanged: callback => subscribe<AppPluginsSnapshot>(APP_PLUGINS_CHANNELS.changed, callback),
	},
	wallpaper: {
		get: () => ipcRenderer.invoke(IPC_COMMANDS.WALLPAPER_GET) as Promise<ConversationWallpaper | null>,
		choose: () => ipcRenderer.invoke(IPC_COMMANDS.WALLPAPER_CHOOSE) as Promise<ConversationWallpaper | null>,
		selectCommunity: id =>
			ipcRenderer.invoke(IPC_COMMANDS.WALLPAPER_SELECT_COMMUNITY, id) as Promise<ConversationWallpaper | null>,
		clear: () => ipcRenderer.invoke(IPC_COMMANDS.WALLPAPER_CLEAR) as Promise<void>,
		onChanged: callback => subscribe<ConversationWallpaper | null>(IPC_EVENTS.WALLPAPER_CHANGED, callback),
	},
	runtime: {
		report: (error: RuntimeErrorReport) => ipcRenderer.send(IPC_COMMANDS.RUNTIME_ERROR_REPORT, error),
		logPath: () => ipcRenderer.invoke(IPC_COMMANDS.RUNTIME_LOG_PATH) as Promise<string>,
		logSnapshot: () => ipcRenderer.invoke(IPC_COMMANDS.LOG_SNAPSHOT) as Promise<LogBatch>,
		logTail: (maxLines: number) => ipcRenderer.invoke(IPC_COMMANDS.RUNTIME_LOG_TAIL, maxLines) as Promise<string[]>,
	},
	// Fire-and-forget: the guard may show a modal, and the renderer has nothing
	// to learn from the outcome.
	app: {
		quit: () => ipcRenderer.send(IPC_COMMANDS.APP_QUIT),
		setUnsavedFiles: (dirty: boolean) => {
			ipcRenderer.sendSync(IPC_COMMANDS.APP_FILE_DRAFTS, dirty);
		},
		pathForFile: (file: File) => webUtils.getPathForFile(file),
	},

	rpc: {
		...createSessionRpcClient(rpcCommand),
		commandForTab: (tabId: string, cmd: RpcCommand, timeoutMs?: number) =>
			ipcRenderer.invoke(IPC_COMMANDS.RPC_COMMAND_FOR_TAB, {
				tabId,
				command: cmd,
				timeoutMs: timeoutMs ?? timeoutForCommand(cmd),
			}) as Promise<RpcResponse>,
	},

	events: {
		onBatch: (callback: (events: AgentSessionEvent[]) => void) =>
			subscribeActiveTab<AgentSessionEvent[]>(IPC_EVENTS.EVENTS_BATCH, callback),
		onSidecarStatus: (callback: (status: IpcSidecarStatusPayload) => void) =>
			subscribeActiveTab<IpcSidecarStatusPayload>(IPC_EVENTS.SIDECAR_STATUS, callback),
		onTabStatus: (callback: (payload: IpcTabStatusPayload) => void) =>
			subscribe<IpcTabStatusPayload>(IPC_EVENTS.TAB_STATUS, callback),
		onFocusTab: callback =>
			subscribe<{ tabId: string }>(IPC_EVENTS.WINDOW_FOCUS_TAB, payload => callback(payload.tabId)),
		onExtensionUi: (callback: (request: ExtensionUIRequest, tabId: string) => void) =>
			subscribe<{ request: ExtensionUIRequest; tabId: string }>(IPC_EVENTS.EXTENSION_UI, data =>
				callback(data.request, data.tabId),
			),
		onHostToolCall: (callback: (request: HostToolCallRequest) => void) =>
			subscribe<{ request: HostToolCallRequest }>(IPC_EVENTS.HOST_TOOL_CALL, data => callback(data.request)),
		onHostUriRequest: (callback: (request: HostUriRequest) => void) =>
			subscribe<{ request: HostUriRequest }>(IPC_EVENTS.HOST_URI_REQUEST, data => callback(data.request)),
		onSubagentFrame: (callback: (frame: SubagentFrame) => void) =>
			subscribeActiveTab<SubagentFrame>(IPC_EVENTS.SUBAGENT_FRAME, callback),
		onLiveFrame: (callback: (frame: RpcLiveFrame) => void) =>
			subscribeActiveTab<RpcLiveFrame>(IPC_EVENTS.LIVE_FRAME, callback),
		onModelCatalogUpdate: (callback: (frame: ModelCatalogUpdateFrame) => void) =>
			subscribeActiveTab<ModelCatalogUpdateFrame>(IPC_EVENTS.MODEL_CATALOG_UPDATE, callback),
		onCommandsUpdate: (callback: (commands: AvailableCommand[]) => void) =>
			subscribeActiveTab<AvailableCommand[]>(IPC_EVENTS.COMMANDS_UPDATE, callback),
		onConfigUpdate: (callback: (payload: ConfigUpdateFrame) => void) =>
			subscribeActiveTab<ConfigUpdateFrame>(IPC_EVENTS.CONFIG_UPDATE, callback),
		onSessionsChanged: (callback: () => void) => subscribe<undefined>(IPC_EVENTS.SESSIONS_CHANGED, () => callback()),
		onMemoryChanged: (callback: (change: IpcMemoryChange) => void) =>
			subscribe<IpcMemoryChange>(IPC_EVENTS.MEMORY_CHANGED, callback),
		onLogLines: callback => subscribeLogs(batch => callback(batch.lines)),
		onLogBatch: subscribeLogs,
		onPromptResult: (callback: (frame: PromptResultFrame) => void) =>
			subscribeActiveTab<PromptResultFrame>(IPC_EVENTS.PROMPT_RESULT, callback),
		onCommandOutput: (callback: (frame: CommandOutputFrame) => void) =>
			subscribeActiveTab<CommandOutputFrame>(IPC_EVENTS.COMMAND_OUTPUT, callback),
		onSessionInfoUpdate: (callback: (frame: SessionInfoUpdateFrame) => void) =>
			subscribeActiveTab<SessionInfoUpdateFrame>(IPC_EVENTS.SESSION_INFO_UPDATE, callback),
		onExtensionError: (callback: (frame: ExtensionErrorFrame) => void) =>
			subscribeActiveTab<ExtensionErrorFrame>(IPC_EVENTS.EXTENSION_ERROR, callback),
		onTabBatch: callback =>
			subscribe<IpcEventsBatchPayload>(IPC_EVENTS.EVENTS_BATCH, envelope =>
				callback(envelope.payload, envelope.tabId, envelope.assistantStream),
			),
		onTabSidecarStatus: (callback: (status: IpcSidecarStatusPayload, tabId: string) => void) =>
			subscribeTab<IpcSidecarStatusPayload>(IPC_EVENTS.SIDECAR_STATUS, callback),
		onTabSubagentFrame: (callback: (frame: SubagentFrame, tabId: string) => void) =>
			subscribeTab<SubagentFrame>(IPC_EVENTS.SUBAGENT_FRAME, callback),
		onTabDictationFrame: (callback: (frame: RpcDictationFrame, tabId: string) => void) =>
			subscribeTab<RpcDictationFrame>(IPC_EVENTS.DICTATION_FRAME, callback),
		onTabBtwFrame: (callback: (frame: RpcBtwFrame, tabId: string) => void) =>
			subscribeTab<RpcBtwFrame>(IPC_EVENTS.BTW_FRAME, callback),
		onTabModelCatalogUpdate: (callback: (frame: ModelCatalogUpdateFrame, tabId: string) => void) =>
			subscribeTab<ModelCatalogUpdateFrame>(IPC_EVENTS.MODEL_CATALOG_UPDATE, callback),
		onTabCommandsUpdate: (callback: (commands: AvailableCommand[], tabId: string) => void) =>
			subscribeTab<AvailableCommand[]>(IPC_EVENTS.COMMANDS_UPDATE, callback),
		onTabMcpServersChanged: (callback: (tabId: string) => void) =>
			subscribeTab<null>(IPC_EVENTS.MCP_SERVERS_CHANGED, (_, tabId) => callback(tabId)),
		onTabConfigUpdate: (callback: (frame: ConfigUpdateFrame, tabId: string) => void) =>
			subscribeTab<ConfigUpdateFrame>(IPC_EVENTS.CONFIG_UPDATE, callback),
		onTabPromptResult: (callback: (frame: PromptResultFrame, tabId: string) => void) =>
			subscribeTab<PromptResultFrame>(IPC_EVENTS.PROMPT_RESULT, callback),
		onTabCommandOutput: (callback: (frame: CommandOutputFrame, tabId: string) => void) =>
			subscribeTab<CommandOutputFrame>(IPC_EVENTS.COMMAND_OUTPUT, callback),
		onTabSessionInfoUpdate: (callback: (frame: SessionInfoUpdateFrame, tabId: string) => void) =>
			subscribeTab<SessionInfoUpdateFrame>(IPC_EVENTS.SESSION_INFO_UPDATE, callback),
		onTabExtensionError: (callback: (frame: ExtensionErrorFrame, tabId: string) => void) =>
			subscribeTab<ExtensionErrorFrame>(IPC_EVENTS.EXTENSION_ERROR, callback),
		onMenuAction: (callback: (action: MenuAction, payload?: MenuActionPayload) => void) =>
			subscribe<{ action: MenuAction } & MenuActionPayload>(IPC_EVENTS.MENU_ACTION, data =>
				callback(data.action, data),
			),
		onDeepLink: (callback: (link: DeepLinkPayload) => void) =>
			subscribe<DeepLinkPayload>(IPC_EVENTS.DEEP_LINK, callback),
		onUpdaterStatus: (callback: (status: UpdateStatus) => void) =>
			subscribe<UpdateStatus>(IPC_EVENTS.UPDATER_STATUS, callback),
		onTerminalFrame: (callback: (payload: IpcTerminalFramePayload) => void) =>
			subscribe<IpcTerminalFramePayload>(IPC_EVENTS.TERMINAL_FRAME, callback),
	},

	updater: {
		check: () => ipcRenderer.invoke(IPC_COMMANDS.UPDATER_CHECK),
		download: () => ipcRenderer.invoke(IPC_COMMANDS.UPDATER_DOWNLOAD),
		apply: () => ipcRenderer.invoke(IPC_COMMANDS.UPDATER_APPLY),
		getStatus: () => ipcRenderer.invoke(IPC_COMMANDS.UPDATER_GET_STATUS),
		version: () => ipcRenderer.invoke(IPC_COMMANDS.UPDATER_VERSION),
	},

	ui: {
		respondExtensionUi: (response: ExtensionUIResponse) => {
			ipcRenderer.invoke(IPC_COMMANDS.EXTENSION_UI_RESPOND, { response });
		},
		sendHostToolResult: (result: HostToolResult) => {
			ipcRenderer.invoke(IPC_COMMANDS.HOST_TOOL_RESULT, { result });
		},
		sendHostToolUpdate: (update: HostToolUpdate) => {
			ipcRenderer.invoke(IPC_COMMANDS.HOST_TOOL_UPDATE, { update });
		},
		sendHostUriResult: (result: HostUriResult) => {
			ipcRenderer.invoke(IPC_COMMANDS.HOST_URI_RESULT, { result });
		},
	},

	scheduler: {
		snapshot: () => ipcRenderer.invoke(IPC_COMMANDS.SCHEDULER_GET_SNAPSHOT) as Promise<SchedulerSnapshot>,
		validate: (draft: TaskDraft, editingId?: string) =>
			ipcRenderer.invoke(IPC_COMMANDS.SCHEDULER_VALIDATE, { draft, editingId }) as Promise<DraftProblem[]>,
		create: (draft: TaskDraft) =>
			ipcRenderer.invoke(IPC_COMMANDS.SCHEDULER_CREATE, { draft }) as Promise<TaskSaveResult>,
		update: (taskId: string, config: TaskConfig) =>
			ipcRenderer.invoke(IPC_COMMANDS.SCHEDULER_UPDATE, { taskId, config }) as Promise<TaskSaveResult>,
		setEnabled: (taskId: string, enabled: boolean) =>
			ipcRenderer.invoke(IPC_COMMANDS.SCHEDULER_SET_ENABLED, { taskId, enabled }) as Promise<TaskSaveResult>,
		archive: (taskId: string, cancelLive: boolean) =>
			ipcRenderer.invoke(IPC_COMMANDS.SCHEDULER_ARCHIVE, { taskId, cancelLive }) as Promise<void>,
		remove: (taskId: string) => ipcRenderer.invoke(IPC_COMMANDS.SCHEDULER_DELETE, { taskId }) as Promise<boolean>,
		runNow: (taskId: string) =>
			ipcRenderer.invoke(IPC_COMMANDS.SCHEDULER_RUN_NOW, { taskId }) as Promise<TaskRun | null>,
		cancelRun: (runId: string) =>
			ipcRenderer.invoke(IPC_COMMANDS.SCHEDULER_CANCEL_RUN, { runId }) as Promise<boolean>,
		review: (runId: string, decision: "accepted" | "rejected", note?: string) =>
			ipcRenderer.invoke(IPC_COMMANDS.SCHEDULER_REVIEW, { runId, decision, note }) as Promise<TaskRun | null>,
		setPaused: (paused: boolean) =>
			ipcRenderer.invoke(IPC_COMMANDS.SCHEDULER_SET_PAUSED, { paused }) as Promise<void>,
		setLimits: (patch: Partial<Pick<SchedulerLimits, "maxConcurrentRuns" | "retainDays">>) =>
			ipcRenderer.invoke(IPC_COMMANDS.SCHEDULER_SET_LIMITS, { patch }) as Promise<void>,
		insights: (periodDays: number, taskId?: string) =>
			ipcRenderer.invoke(IPC_COMMANDS.SCHEDULER_INSIGHTS, { periodDays, taskId }) as Promise<SchedulerInsights>,
		getRun: (runId: string) =>
			ipcRenderer.invoke(IPC_COMMANDS.SCHEDULER_GET_RUN, { runId }) as Promise<TaskRun | null>,
		taskRuns: (taskId: string) =>
			ipcRenderer.invoke(IPC_COMMANDS.SCHEDULER_TASK_RUNS, { taskId }) as Promise<TaskRun[]>,
		revisions: (taskId: string) =>
			ipcRenderer.invoke(IPC_COMMANDS.SCHEDULER_REVISIONS, { taskId }) as Promise<TaskRevision[]>,
		onSnapshot: (callback: (snapshot: SchedulerSnapshot) => void) =>
			subscribe<SchedulerSnapshot>(IPC_EVENTS.SCHEDULER_SNAPSHOT, callback),
		onProgress: (callback: (runId: string, progress: RunProgress) => void) =>
			subscribe<{ runId: string; progress: RunProgress }>(IPC_EVENTS.SCHEDULER_PROGRESS, data =>
				callback(data.runId, data.progress),
			),
		onOpen: (callback: (target: SchedulerOpenTarget) => void) =>
			subscribe<SchedulerOpenTarget>(IPC_EVENTS.SCHEDULER_OPEN, callback),
		notices: () => ipcRenderer.invoke(IPC_COMMANDS.SCHEDULER_GET_NOTICES) as Promise<TaskNotice[]>,
		markNoticesRead: (ids?: string[]) =>
			ipcRenderer.invoke(IPC_COMMANDS.SCHEDULER_MARK_NOTICES_READ, { ids }) as Promise<void>,
		onNotices: (callback: (notices: TaskNotice[]) => void) =>
			subscribe<TaskNotice[]>(IPC_EVENTS.SCHEDULER_NOTICES, callback),
	},
	sessions: {
		list: (scope: "local" | "global") =>
			ipcRenderer.invoke(IPC_COMMANDS.SESSIONS_LIST, { scope }) as Promise<SessionInfo[]>,
		delete: (sessionPath: string) =>
			ipcRenderer.invoke(IPC_COMMANDS.SESSIONS_DELETE, { sessionPath }) as Promise<void>,
		rename: (sessionPath: string, name: string) =>
			ipcRenderer.invoke(IPC_COMMANDS.SESSIONS_RENAME, { sessionPath, name }) as Promise<void>,
		search: (query: string, scope: "local" | "global") =>
			ipcRenderer.invoke(IPC_COMMANDS.SESSIONS_SEARCH, { query, scope }) as Promise<string[]>,
		searchConversations: (query: string, cwd?: string | null) =>
			ipcRenderer.invoke(IPC_COMMANDS.CONVERSATIONS_SEARCH, {
				query,
				cwd,
			} satisfies IpcConversationSearchPayload) as Promise<ConversationSearchResponse>,
		openInNewWindow: (payload: IpcSessionOpenNewWindowPayload) =>
			ipcRenderer.invoke(IPC_COMMANDS.SESSION_OPEN_NEW_WINDOW, payload) as Promise<boolean>,
	},

	tabs: {
		list: rendererAttach => ipcRenderer.invoke(IPC_COMMANDS.GET_TABS, rendererAttach) as Promise<IpcTabInfo[]>,
		spawn: (payload: IpcSpawnTabPayload) =>
			ipcRenderer.invoke(IPC_COMMANDS.SPAWN_TAB, payload) as Promise<IpcSpawnTabResult | null>,
		close: (tabId: string) => ipcRenderer.invoke(IPC_COMMANDS.CLOSE_TAB, { tabId }) as Promise<boolean>,
		setActive: async (tabId: string) => {
			const switched = (await ipcRenderer.invoke(IPC_COMMANDS.SET_ACTIVE_TAB, { tabId })) as boolean;
			if (switched) activeTabId = tabId;
			return switched;
		},
		setView: async (focusedTabId: string, visibleTabIds: string[], groups?: IpcTabGroup[]) => {
			const payload: IpcSetTabViewPayload = { focusedTabId, visibleTabIds, groups };
			const switched = (await ipcRenderer.invoke(IPC_COMMANDS.SET_TAB_VIEW, payload)) as boolean;
			if (switched) activeTabId = focusedTabId;
			return switched;
		},
		setOrder: (tabIds: string[]) => {
			const payload: IpcSetTabOrderPayload = { tabIds };
			return ipcRenderer.invoke(IPC_COMMANDS.SET_TAB_ORDER, payload) as Promise<boolean>;
		},
		getSessionOwner: (sessionPath: string) =>
			ipcRenderer.invoke(IPC_COMMANDS.GET_SESSION_OWNER, { sessionPath }) as Promise<IpcSessionOwner | null>,
	},

	stats: {
		fetch: (path: string, params?: Record<string, string>) =>
			ipcRenderer.invoke(IPC_COMMANDS.STATS_FETCH, { path, params }),
		url: () => ipcRenderer.invoke(IPC_COMMANDS.STATS_URL) as Promise<IpcStatsUrlResult>,
	},

	bench: {
		run: (options: IpcBenchmarkRunOptions) =>
			ipcRenderer.invoke(IPC_COMMANDS.BENCH_RUN, options) as Promise<IpcBenchmarkRunResult>,
		abort: () => ipcRenderer.invoke(IPC_COMMANDS.BENCH_ABORT) as Promise<boolean>,
	},

	system: {
		info: () => ipcRenderer.invoke(IPC_COMMANDS.SYSTEM_INFO) as Promise<SystemInfo>,
		networkStatus: () => ipcRenderer.invoke(NETWORK_STATUS_CHANNEL) as Promise<NetworkStatus>,
		onNetworkStatusChanged: callback => subscribe<void>(NETWORK_STATUS_CHANGED, callback),
		openExternal: (url: string) => ipcRenderer.invoke(IPC_COMMANDS.SYSTEM_OPEN_EXTERNAL, url),
		fetchRemoteImage: (url: string) =>
			ipcRenderer.invoke(IPC_COMMANDS.SYSTEM_FETCH_REMOTE_IMAGE, url) as Promise<string | null>,
		openPath: (path: string) => ipcRenderer.invoke(IPC_COMMANDS.SYSTEM_OPEN_PATH, path) as Promise<IpcOpenPathResult>,
		openTerminal: (tabId: string) =>
			ipcRenderer.invoke(IPC_COMMANDS.SYSTEM_OPEN_TERMINAL, tabId) as Promise<IpcOpenPathResult>,
		resolvePaths: (paths: string[], tabId?: string, workspaceOnly?: boolean) =>
			ipcRenderer.invoke(IPC_COMMANDS.SYSTEM_RESOLVE_PATHS, { paths, tabId, workspaceOnly }) as Promise<
				Array<IpcResolvedPath | null>
			>,
		revealPath: (path: string) =>
			ipcRenderer.invoke(IPC_COMMANDS.SYSTEM_REVEAL_PATH, path) as Promise<IpcOpenPathResult>,
		showSaveDialog: (defaultPath?: string, filters?: { name: string; extensions: string[] }[]) =>
			ipcRenderer.invoke(IPC_COMMANDS.SYSTEM_SAVE_DIALOG, defaultPath, filters),
		exportOfficeTheme: (text: string) => ipcRenderer.invoke(IPC_COMMANDS.SYSTEM_EXPORT_OFFICE_THEME, text),
		showOpenDialog: (filters?: { name: string; extensions: string[] }[], options?: { directory?: boolean }) =>
			ipcRenderer.invoke(IPC_COMMANDS.SYSTEM_OPEN_DIALOG, filters, options),
		clipboardRead: () => ipcRenderer.invoke(IPC_COMMANDS.SYSTEM_CLIPBOARD_READ),
		clipboardWrite: (text: string) => ipcRenderer.invoke(IPC_COMMANDS.SYSTEM_CLIPBOARD_WRITE, text),
		recorderSave: (path: string, data: ArrayBuffer) =>
			ipcRenderer.invoke(IPC_COMMANDS.RECORDER_SAVE, { path, data }) as Promise<{ ok: boolean; error?: string }>,
		notify: (title: string, body?: string) => {
			ipcRenderer.invoke(IPC_COMMANDS.SYSTEM_NOTIFY, { title, body });
		},
		synthesizeVietnameseSpeech: text => ipcRenderer.invoke(IPC_COMMANDS.SPEECH_SYNTHESIZE_VIETNAMESE, text),
		cancelVietnameseSpeech: () => ipcRenderer.invoke(IPC_COMMANDS.SPEECH_CANCEL_VIETNAMESE),
	},

	themes: {
		list: () => ipcRenderer.invoke(IPC_COMMANDS.THEMES_LIST) as Promise<IpcCustomThemes>,
		openFolder: () => ipcRenderer.invoke(IPC_COMMANDS.THEMES_OPEN_FOLDER) as Promise<IpcOpenPathResult>,
		save: request => ipcRenderer.invoke(IPC_COMMANDS.THEMES_SAVE, request) as Promise<IpcSaveCustomThemeResult>,
		delete: fileName =>
			ipcRenderer.invoke(IPC_COMMANDS.THEMES_DELETE, { fileName }) as Promise<IpcDeleteCustomThemeResult>,
		onChanged: callback => subscribe<IpcCustomThemes>(IPC_EVENTS.THEMES_CHANGED, callback),
	},

	// Phone access: the agent's own collab rooms, per tab (src/main/collab-phone.ts).
	collabPhone: {
		snapshot: () => ipcRenderer.invoke(IPC_COMMANDS.COLLAB_PHONE_SNAPSHOT),
		start: (payload: IpcCollabPhoneTabPayload) => ipcRenderer.invoke(IPC_COMMANDS.COLLAB_PHONE_START, payload),
		stop: (payload: IpcCollabPhoneTabPayload) => ipcRenderer.invoke(IPC_COMMANDS.COLLAB_PHONE_STOP, payload),
		setAutoStart: (payload: IpcCollabPhoneAutoStartPayload) =>
			ipcRenderer.invoke(IPC_COMMANDS.COLLAB_PHONE_SET_AUTO_START, payload),
	},

	// Phone hub: one link for every session (src/main/phone-hub.ts). Every call
	// answers the full state, so the dialog renders what main says rather than
	// assuming a start() produced a live link.
	phoneHub: {
		state: () => ipcRenderer.invoke(IPC_COMMANDS.PHONE_HUB_STATE) as Promise<IpcPhoneHubState>,
		start: () => ipcRenderer.invoke(IPC_COMMANDS.PHONE_HUB_START) as Promise<IpcPhoneHubState>,
		stop: () => ipcRenderer.invoke(IPC_COMMANDS.PHONE_HUB_STOP) as Promise<IpcPhoneHubState>,
		revoke: () => ipcRenderer.invoke(IPC_COMMANDS.PHONE_HUB_REVOKE) as Promise<IpcPhoneHubState>,
	},

	prefs: {
		onLanguageChanged: callback => subscribe<LanguagePreference>(IPC_EVENTS.LANGUAGE_CHANGED, callback),
		onKeymapChanged: callback => subscribe<void>(IPC_EVENTS.KEYMAP_CHANGED, () => callback()),
		onOfficeChanged: callback => subscribe<IpcOfficePrefsSnapshot>(IPC_EVENTS.OFFICE_PREFS_CHANGED, callback),
		getOffice: () => ipcRenderer.invoke(IPC_COMMANDS.OFFICE_PREFS_GET) as Promise<IpcOfficePrefsSnapshot>,
		saveOffice: (revision, value) =>
			ipcRenderer.invoke(IPC_COMMANDS.OFFICE_PREFS_SAVE, revision, value) as Promise<IpcOfficePrefsWriteResult>,
		windowToggleStatus: () =>
			ipcRenderer.invoke(IPC_COMMANDS.PREFS_WINDOW_TOGGLE_STATUS) as Promise<IpcWindowToggleStatus>,
		setKeyboardLayout: layout => ipcRenderer.invoke(IPC_COMMANDS.PREFS_KEYBOARD_LAYOUT, layout),
		get: (key?: string) => ipcRenderer.invoke(IPC_COMMANDS.PREFS_GET, { key }),
		set: (key: string, value: unknown) => ipcRenderer.invoke(IPC_COMMANDS.PREFS_SET, { key, value }),
		resetSettings: () => ipcRenderer.invoke(IPC_COMMANDS.PREFS_RESET_SETTINGS),
		updateLaunchProfile: (cwd, patch) => ipcRenderer.invoke(IPC_COMMANDS.PREFS_UPDATE_LAUNCH_PROFILE, { cwd, patch }),
	},

	sidecar: {
		restart: (payload?: IpcSidecarRestartPayload) => ipcRenderer.invoke(IPC_COMMANDS.SIDECAR_RESTART, payload),
		selectProject: () => ipcRenderer.invoke(IPC_COMMANDS.SIDECAR_SELECT_PROJECT),
		setProject: (cwd: string) => ipcRenderer.invoke(IPC_COMMANDS.SIDECAR_SET_PROJECT, { cwd }),
		defaultWorkspace: () => ipcRenderer.invoke(IPC_COMMANDS.SIDECAR_DEFAULT_WORKSPACE) as Promise<string>,
		getStatus: () => ipcRenderer.invoke(IPC_COMMANDS.SIDECAR_STATUS_GET),
		getProxyWarnings: () => ipcRenderer.invoke(IPC_COMMANDS.SIDECAR_PROXY_WARNINGS),
	},

	tray: {
		pushState: (state: TrayState) => ipcRenderer.send(IPC_EVENTS.TRAY_STATE_PUSH, state),
	},

	progress: {
		set: (state: RunProgressState) => ipcRenderer.send(IPC_EVENTS.PROGRESS_SET, state),
	},

	platform: process.platform,
	windowChrome: {
		isFullScreen: () => ipcRenderer.invoke(IPC_COMMANDS.WINDOW_IS_FULLSCREEN) as Promise<boolean>,
		onFullScreenChange: (callback: (fullScreen: boolean) => void) =>
			subscribe<boolean>(IPC_EVENTS.WINDOW_FULLSCREEN, callback),
		setCaptionColors: (colors: CaptionColors) => ipcRenderer.send(IPC_EVENTS.WINDOW_CAPTION_COLORS, colors),
		showAppMenu: (anchor: { x: number; y: number }) => ipcRenderer.send(IPC_EVENTS.WINDOW_APP_MENU, anchor),
	},

	models: {
		listProviders: () => ipcRenderer.invoke(IPC_COMMANDS.MODELS_PROVIDERS_LIST) as Promise<CustomProviderView[]>,
		upsertProvider: (input: CustomProviderInput) =>
			ipcRenderer.invoke(IPC_COMMANDS.MODELS_PROVIDER_UPSERT, input) as Promise<void>,
		deleteProvider: (id: string) => ipcRenderer.invoke(IPC_COMMANDS.MODELS_PROVIDER_DELETE, id) as Promise<void>,
		openConfig: () =>
			ipcRenderer.invoke(IPC_COMMANDS.MODELS_CONFIG_OPEN) as Promise<{ path: string; opened: boolean }>,
	},

	localModels: {
		inspect: () => ipcRenderer.invoke(LOCAL_MODEL_CHANNELS.inspect) as Promise<LocalModelSystem>,
		discoverGpus: () => ipcRenderer.invoke(LOCAL_MODEL_CHANNELS.discoverGpus) as Promise<void>,
		setGpu: (id: string) => ipcRenderer.invoke(LOCAL_MODEL_CHANNELS.gpu, id) as Promise<void>,
		search: (options: OllamaSearch) =>
			ipcRenderer.invoke(LOCAL_MODEL_CHANNELS.search, options) as Promise<OllamaSearchPage>,
		variants: (family: string) =>
			ipcRenderer.invoke(LOCAL_MODEL_CHANNELS.variants, family) as Promise<LocalModelVariant[]>,
		downloads: () => ipcRenderer.invoke(LOCAL_MODEL_CHANNELS.downloads) as Promise<LocalModelDownloads>,
		enqueue: (id: string) => ipcRenderer.invoke(LOCAL_MODEL_CHANNELS.enqueue, id) as Promise<void>,
		cancel: (id: string) => ipcRenderer.invoke(LOCAL_MODEL_CHANNELS.cancel, id) as Promise<void>,
		remove: (id: string) => ipcRenderer.invoke(LOCAL_MODEL_CHANNELS.remove, id) as Promise<LocalModelRemoval>,
		setTurbo: (enabled: boolean) => ipcRenderer.invoke(LOCAL_MODEL_CHANNELS.turbo, enabled) as Promise<void>,
		fastResponseModels: () => ipcRenderer.invoke(LOCAL_MODEL_CHANNELS.fastResponseModels) as Promise<string[]>,
		setFastResponse: (id: string, enabled: boolean) =>
			ipcRenderer.invoke(LOCAL_MODEL_CHANNELS.fastResponse, id, enabled) as Promise<void>,
		onDownloads: (callback: (snapshot: LocalModelDownloads) => void) =>
			subscribe(LOCAL_MODEL_CHANNELS.changed, callback),
		onRemoved: callback => subscribe(LOCAL_MODEL_CHANNELS.removed, callback),
		onFastResponse: (callback: (ids: string[]) => void) =>
			subscribe(LOCAL_MODEL_CHANNELS.fastResponseChanged, callback),
	},

	fs: {
		explore: (payload: IpcFsExplorePayload) =>
			ipcRenderer.invoke(IPC_COMMANDS.FS_EXPLORE, payload) as Promise<IpcFsListResult>,
		openEdit: (payload: IpcFsEditPayload) =>
			ipcRenderer.invoke(IPC_COMMANDS.FS_OPEN_EDIT, payload) as Promise<IpcFsEditResult>,
		saveEdit: (payload: IpcFsSaveEditPayload) =>
			ipcRenderer.invoke(IPC_COMMANDS.FS_SAVE_EDIT, payload) as Promise<IpcFsEditResult>,
		mutate: (payload: IpcFsMutatePayload) =>
			ipcRenderer.invoke(IPC_COMMANDS.FS_MUTATE, payload) as Promise<IpcFsMutateResult>,
		list: (path?: string, maxDepth?: number, maxEntries?: number, tabId?: string) =>
			ipcRenderer.invoke(IPC_COMMANDS.FS_LIST, { path, maxDepth, maxEntries, tabId }) as Promise<IpcFsListResult>,
		read: (path: string, maxBytes?: number, tabId?: string) =>
			ipcRenderer.invoke(IPC_COMMANDS.FS_READ, { path, maxBytes, tabId }) as Promise<IpcFsReadResult>,
		readPlan: (payload: IpcFsReadPlanPayload) =>
			ipcRenderer.invoke(IPC_COMMANDS.FS_READ_PLAN, payload) as Promise<IpcFsReadPlanResult>,
		readImage: (path: string, tabId?: string) =>
			ipcRenderer.invoke(IPC_COMMANDS.FS_READ_IMAGE, { path, tabId }) as Promise<IpcFsReadImageResult>,
		openVideo: (path: string, tabId?: string) =>
			ipcRenderer.invoke(IPC_COMMANDS.FS_OPEN_VIDEO, { path, tabId }) as Promise<string | null>,
		releaseVideo: (url: string) => ipcRenderer.invoke(IPC_COMMANDS.FS_RELEASE_VIDEO, url) as Promise<void>,
		documentPreview: (path: string, thumbnail: boolean, tabId?: string) =>
			ipcRenderer.invoke(IPC_COMMANDS.FS_DOCUMENT_PREVIEW, {
				path,
				thumbnail,
				tabId,
			}) as Promise<DocumentPreviewResult>,
	},

	pluginCatalog: {
		logo: (owner: string) => ipcRenderer.invoke(IPC_COMMANDS.PLUGIN_LOGO, owner) as Promise<string | null>,
		inspect: (payload: IpcPluginInspectPayload) =>
			ipcRenderer.invoke(IPC_COMMANDS.PLUGIN_INSPECT, payload) as Promise<IpcPluginInspection>,
	},

	projectAudit: {
		run: (id, tabId) => ipcRenderer.invoke(IPC_COMMANDS.PROJECT_AUDIT_RUN, id, tabId),
		cancel: id => ipcRenderer.invoke(IPC_COMMANDS.PROJECT_AUDIT_CANCEL, id),
	},

	templates: {
		catalog: () => ipcRenderer.invoke(IPC_COMMANDS.TEMPLATES_CATALOG) as Promise<IpcTemplatesCatalogResult>,
		install: (payload: IpcTemplateInstallPayload) =>
			ipcRenderer.invoke(IPC_COMMANDS.TEMPLATES_INSTALL, payload) as Promise<IpcTemplateInstallResult>,
	},

	// Community skills (skills.sh). Main does the fetching: the renderer has no
	// network access to that host, and the installer only ever writes files.
	skillsCommunity: {
		catalog: () =>
			ipcRenderer.invoke(IPC_COMMANDS.SKILLS_COMMUNITY_CATALOG) as Promise<IpcSkillsCommunityCatalogResult>,
		refresh: () =>
			ipcRenderer.invoke(IPC_COMMANDS.SKILLS_COMMUNITY_REFRESH) as Promise<IpcSkillsCommunityCatalogResult>,
		preview: (payload: IpcSkillsCommunityPreviewPayload) =>
			ipcRenderer.invoke(IPC_COMMANDS.SKILLS_COMMUNITY_PREVIEW, payload) as Promise<IpcSkillsCommunityPreviewResult>,
		onCatalogUpdate: (callback: (update: IpcSkillsCommunityCatalogUpdate) => void) =>
			subscribe<IpcSkillsCommunityCatalogUpdate>(IPC_EVENTS.SKILLS_COMMUNITY_CATALOG_UPDATE, callback),
		install: (payload: IpcSkillsCommunityInstallPayload) =>
			ipcRenderer.invoke(IPC_COMMANDS.SKILLS_COMMUNITY_INSTALL, payload) as Promise<IpcSkillsCommunityInstallResult>,
	},

	editor: {
		openExternal: (content: string) =>
			ipcRenderer.invoke(IPC_COMMANDS.EDITOR_OPEN_EXTERNAL, { content }) as Promise<{
				ok: boolean;
				unavailable: boolean;
				text: string | null;
				error?: string;
			}>,
	},
};

contextBridge.exposeInMainWorld("omp", api);
