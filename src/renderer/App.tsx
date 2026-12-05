import { X } from "lucide-react";
import { lazy, type ReactNode, Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { DeepLinkPayload, MenuAction, MenuActionPayload, RunProgressState } from "../shared/ipc-types";
import { nextLanguage } from "../shared/languages";
import { isThinkingLevel, type RpcVibeModeState, type SubagentSnapshot } from "../shared/rpc-types";
import { AgentHoverCardLayer } from "./components/agents/AgentHoverCard";
import { ConfirmDialog, PanelErrorBoundary, Spinner, ToastStack } from "./components/common";
import { LinkMenuHost } from "./components/common/LinkMenu";
import { WorkspacePageContext } from "./components/common/Modal";
import { BranchPickerDialog } from "./components/dialogs/BranchPickerDialog";
import { BtwDialog } from "./components/dialogs/BtwDialog";
import { CollabDialog } from "./components/dialogs/CollabDialog";
import { CommandPalette } from "./components/dialogs/CommandPalette";
import { CopySelectorDialog } from "./components/dialogs/CopySelectorDialog";
import { ExtensionDialog } from "./components/dialogs/ExtensionDialog";
import { FirstRunOnboardingDialog } from "./components/dialogs/FirstRunOnboardingDialog";
import { ForceToolDialog } from "./components/dialogs/ForceToolDialog";
import { HandoffDialog } from "./components/dialogs/HandoffDialog";
import { LiveVoiceDialog } from "./components/dialogs/LiveVoiceDialog";
import { ModelPicker } from "./components/dialogs/ModelPicker";
import { ModelRestoreDialog } from "./components/dialogs/ModelRestoreDialog";
import { PhoneDialog } from "./components/dialogs/PhoneDialog";
import { RenameSessionDialog } from "./components/dialogs/RenameSessionDialog";
import { SessionPickerDialog } from "./components/dialogs/SessionPickerDialog";
import { SessionSwitchDialog } from "./components/dialogs/SessionSwitchDialog";
import { ShareSessionDialog } from "./components/dialogs/ShareSessionDialog";
import { ThemePickerDialog } from "./components/dialogs/ThemePickerDialog";
import { NewCodeSessionDialog } from "./components/dialogs/WorkspaceDialog";
import { WorktreeCloseDialog } from "./components/dialogs/WorktreeCloseDialog";
import { WorktreeDialog } from "./components/dialogs/WorktreeDialog";
import { ConfigWarningsBanner } from "./components/layout/ConfigWarningsBanner";
import { Sidebar } from "./components/layout/Sidebar";
import { SidecarBanner } from "./components/layout/SidecarBanner";
import { SplitWorkspace } from "./components/layout/SplitWorkspace";
import { TabBar } from "./components/layout/TabBar";
import { TitleBar } from "./components/layout/TitleBar";
import { UpdateBanner } from "./components/layout/UpdateBanner";
import { useMascotSessionKey } from "./components/mascots/SessionMascot";
import { PluginCatalogProvider } from "./components/panels/plugins/use-plugin-catalog";
import { AppPluginBootstrap, AppPluginSlot, AppPluginWorkspace } from "./components/plugins/AppPluginHost";
import { useAwaitingConfirmation } from "./hooks/use-awaiting-confirmation";
import { useExtensionUi } from "./hooks/use-extension-ui";
import { useInterruptConfirmation } from "./hooks/use-interrupt-confirmation";
import { useLearnedSkillsSync } from "./hooks/use-learned-skills";
import { usePlanApproval } from "./hooks/use-plan-approval";
import { usePlanSidebar } from "./hooks/use-plan-sidebar";
import { useQuotaPolling } from "./hooks/use-quota-polling";
import { useRpcEvents } from "./hooks/use-rpc-events";
import { newSessionNow, requestSessionSwitch } from "./hooks/use-session-switch";
import { useSidebarRecency } from "./hooks/use-sidebar-recency";
import { useTraySync } from "./hooks/use-tray-sync";
import { useWorkspaceSurfaces } from "./hooks/use-workspace-surfaces";
import { restartSidecarFromGui, retryFailedTurn, runSessionCommand } from "./lib/command-registry";
import {
	hydrateDisplayPreferences,
	readDisplayPreference,
	setDisplayPreference,
	useDisplayPreference,
} from "./lib/display-preferences";
import { describeError } from "./lib/errors";
import { exportSessionHtml } from "./lib/export-session";
import { useLang, useT } from "./lib/i18n";
import { isImeKeyEvent } from "./lib/ime";
import { chordFromEvent, compileKeymap, KEYMAP_ACTION_BY_ID, KEYMAP_ACTIONS, type KeymapActionId } from "./lib/keymap";
import { restoreQueuedMessages } from "./lib/messages";
import { cancelWisaProviderConnection, completeWisaProviderConnection } from "./lib/model-preference";
import { watchPluginActivation } from "./lib/plugin-activation";
import { closeActiveTab } from "./lib/tab-close";
import { acceptsActiveTabEvents, onActiveTabRouteSettled, onActiveTabRouteState } from "./lib/tab-routing";
import { focusedTabRpc } from "./lib/tab-rpc";
import { applyFontSize, watchSystemTheme } from "./lib/theme";
import {
	applyThemeByName,
	clearPluginThemes,
	getPersistedThemeSelection,
	getThemeSelectionVersion,
	initAgentThemeSync,
	refreshPluginThemes,
	resolveThemeSelection,
} from "./lib/themes";
import { startVoiceAutoSpeak } from "./lib/voice";
import { readWelcomePreferences } from "./lib/welcome";
import { initCustomThemes } from "./stores/custom-themes";
import { connectFileDraftGuard } from "./stores/file-drafts";
import { openHandoffDialog } from "./stores/fork-handoff";
import { startLocalFastResponseSync } from "./stores/local-fast-response";
import { useMascotStore } from "./stores/mascots";
import { useModelStore } from "./stores/model";
import { usePluginStudioStore } from "./stores/plugin-studio";
import { useSchedulerStore } from "./stores/scheduler";
import { type SessionStore, useSessionStore } from "./stores/session";
import {
	type SessionRuntime,
	SessionRuntimeProvider,
	sessionRuntime,
	sessionRuntimeStore,
} from "./stores/session-runtime-context";
import { useSettingsStore } from "./stores/settings";
import { useTabRuntime } from "./stores/tab-runtime";
import { cycleTab, moveActiveTab, selectTabAt, useSessionTabs, useTabsStore } from "./stores/tabs";
import { toast } from "./stores/toast";
import { activeWorkspacePage, type PanelTab, useEffectiveKeymapOverrides, useUiStore } from "./stores/ui";
import { subscribeUpdaterStatus } from "./stores/updater";
import { startWallpaperSync } from "./stores/wallpaper";

// Keep secondary surfaces out of startup: lazy imports run only when the
// corresponding workspace page or open dialog is actually mounted.
const SettingsWindow = lazy(() =>
	import("./components/settings/SettingsWindow").then(m => ({ default: m.SettingsWindow })),
);
const CapabilitiesPage = lazy(() =>
	import("./components/settings/CapabilitiesPage").then(m => ({ default: m.CapabilitiesPage })),
);
const SecurityCenter = lazy(() =>
	import("./components/settings/SecuritySettingsPage").then(m => ({ default: m.SecurityCenter })),
);
const ProjectAuditPage = lazy(() =>
	import("./components/panels/ProjectAuditPage").then(m => ({ default: m.ProjectAuditPage })),
);
const MascotOffice = lazy(() =>
	import("./components/mascots/MascotWorkspace").then(m => ({ default: m.MascotOffice })),
);
const OfficeAgentTranscript = lazy(() =>
	import("./components/mascots/MascotWorkspace").then(m => ({ default: m.OfficeAgentTranscript })),
);
const StatsDashboard = lazy(() =>
	import("./components/stats/StatsDashboard").then(m => ({ default: m.StatsDashboard })),
);
const FeedbackDialog = lazy(() =>
	import("./components/dialogs/FeedbackDialog").then(m => ({ default: m.FeedbackDialog })),
);
const ModelCompare = lazy(() => import("./components/settings/ModelCompare").then(m => ({ default: m.ModelCompare })));
const BenchmarkDialog = lazy(() =>
	import("./components/dialogs/BenchmarkDialog").then(m => ({ default: m.BenchmarkDialog })),
);
const ExtensionsPanel = lazy(() =>
	import("./components/panels/ExtensionsPanel").then(m => ({ default: m.ExtensionsPanel })),
);
const InventoryPanel = lazy(() =>
	import("./components/panels/InventoryPanel").then(m => ({ default: m.InventoryPanel })),
);
const AgentHubWindow = lazy(() =>
	import("./components/panels/AgentHubWindow").then(m => ({ default: m.AgentHubWindow })),
);
const ConversationSearchDialog = lazy(() =>
	import("./components/dialogs/ConversationSearchDialog").then(m => ({ default: m.ConversationSearchDialog })),
);
const MemoryWindow = lazy(() => import("./components/memory/MemoryWindow").then(m => ({ default: m.MemoryWindow })));
const PrCenterWindow = lazy(() =>
	import("./components/panels/PrCenterWindow").then(m => ({ default: m.PrCenterWindow })),
);
const PluginsWindow = lazy(() => import("./components/panels/PluginsWindow").then(m => ({ default: m.PluginsWindow })));
const PluginStudio = lazy(() => import("./components/panels/PluginStudio").then(m => ({ default: m.PluginStudio })));
const TemplatesWindow = lazy(() =>
	import("./components/panels/TemplatesWindow").then(m => ({ default: m.TemplatesWindow })),
);
const SkillsWindow = lazy(() => import("./components/panels/SkillsWindow").then(m => ({ default: m.SkillsWindow })));
const TasksWindow = lazy(() => import("./components/tasks/TasksWindow").then(m => ({ default: m.TasksWindow })));
const TaskEditorDialog = lazy(() =>
	import("./components/tasks/TaskEditorDialog").then(m => ({ default: m.TaskEditorDialog })),
);
const ProviderConfigDialog = lazy(() =>
	import("./components/settings/ProviderConfigDialog").then(m => ({ default: m.ProviderConfigDialog })),
);
const UsageWindow = lazy(() => import("./components/settings/UsageWindow").then(m => ({ default: m.UsageWindow })));
const ModelRolesWindow = lazy(() =>
	import("./components/settings/ModelRolesWindow").then(m => ({ default: m.ModelRolesWindow })),
);
const ProvidersWindow = lazy(() =>
	import("./components/settings/ProvidersWindow").then(m => ({ default: m.ProvidersWindow })),
);
const ActiveToolsDialog = lazy(() =>
	import("./components/dialogs/ActiveToolsDialog").then(m => ({ default: m.ActiveToolsDialog })),
);
const ChangelogDialog = lazy(() =>
	import("./components/dialogs/ChangelogDialog").then(m => ({ default: m.ChangelogDialog })),
);
const ContextReportDialog = lazy(() =>
	import("./components/dialogs/ContextReportDialog").then(m => ({ default: m.ContextReportDialog })),
);
const DebugConsoleDialog = lazy(() =>
	import("./components/dialogs/DebugConsoleDialog").then(m => ({ default: m.DebugConsoleDialog })),
);
const HotkeysDialog = lazy(() =>
	import("./components/dialogs/HotkeysDialog").then(m => ({ default: m.HotkeysDialog })),
);
const JobsDialog = lazy(() => import("./components/dialogs/JobsDialog").then(m => ({ default: m.JobsDialog })));
const LogsDialog = lazy(() => import("./components/dialogs/LogsDialog").then(m => ({ default: m.LogsDialog })));
const SessionInfoDialog = lazy(() =>
	import("./components/dialogs/SessionInfoDialog").then(m => ({ default: m.SessionInfoDialog })),
);
const SessionTreeDialog = lazy(() =>
	import("./components/dialogs/SessionTreeDialog").then(m => ({ default: m.SessionTreeDialog })),
);
const WorkspaceDirsDialog = lazy(() =>
	import("./components/dialogs/WorkspaceDirsDialog").then(m => ({ default: m.WorkspaceDirsDialog })),
);
const ImportForeignDialog = lazy(() =>
	import("./components/dialogs/ImportForeignDialog").then(m => ({ default: m.ImportForeignDialog })),
);
const ComposerEditorDialog = lazy(() =>
	import("./components/dialogs/ComposerEditorDialog").then(m => ({ default: m.ComposerEditorDialog })),
);
const ThemeEditorDialog = lazy(() =>
	import("./components/dialogs/ThemeEditorDialog").then(m => ({ default: m.ThemeEditorDialog })),
);

/** Defer first mount, then preserve dialog state, async work, and close animations. */
function MountOnDemand({ open, children }: { open: boolean; children: ReactNode }) {
	const [mounted, setMounted] = useState(open);
	useEffect(() => {
		if (open) setMounted(true);
	}, [open]);
	return open || mounted ? children : null;
}

// Dev-only visual feedback overlay (dev/DevAgentation.tsx). The conditional is
// `import.meta.env.DEV`, which Vite folds to `false` in a production build, so
// Rollup drops the branch and never emits a chunk for the package — a plain
// import here would ship a 4 MB dev tool inside the installer.
const DevAgentation = import.meta.env.DEV
	? lazy(() => import("./dev/DevAgentation").then(m => ({ default: m.DevAgentation })))
	: null;

function cycleSessionThinking(errorTitle: string): void {
	void runSessionCommand(focusedTabRpc().cycleThinkingLevel(), errorTitle, data => {
		if (!data || typeof data !== "object" || !("thinkingLevel" in data)) return;
		const thinkingLevel = isThinkingLevel(data.thinkingLevel) ? data.thinkingLevel : undefined;
		const configured = "thinkingConfigured" in data ? data.thinkingConfigured : undefined;
		useModelStore.setState({
			thinkingLevel,
			thinkingConfigured: configured === "auto" || isThinkingLevel(configured) ? configured : undefined,
		});
	});
}

function FocusedSessionEffects() {
	usePlanSidebar();
	useTraySync();
	useQuotaPolling();
	useLearnedSkillsSync();
	useSidebarRecency();
	const titleRunState = useDisplayPreference("titleState");
	const titleStreaming = useSessionStore(s => s.isStreaming);
	const titleSessionName = useSessionStore(s => s.sessionName);
	const titleAwaiting = useAwaitingConfirmation();
	const progressEnabled = useDisplayPreference("showProgress");
	const progressStreaming = useSessionStore(s => s.isStreaming);
	const progressAwaiting = useAwaitingConfirmation();
	const compactDensity = useUiStore(s => s.compactDensity);
	const colorBlindMode = useUiStore(s => s.colorBlindMode);

	useEffect(() => {
		const name = titleSessionName ?? "Wisa";
		document.title = !titleRunState ? name : titleAwaiting ? `! ${name}` : titleStreaming ? `● ${name}` : `› ${name}`;
	}, [titleRunState, titleAwaiting, titleStreaming, titleSessionName]);
	useEffect(() => startVoiceAutoSpeak(), []);
	useEffect(() => {
		const state: RunProgressState = !progressEnabled
			? "idle"
			: progressAwaiting
				? "waiting"
				: progressStreaming
					? "working"
					: "idle";
		const timer = setTimeout(() => window.omp.progress.set(state), 200);
		return () => clearTimeout(timer);
	}, [progressEnabled, progressAwaiting, progressStreaming]);
	useEffect(() => {
		document.documentElement.dataset.density = compactDensity ? "tight" : "comfortable";
		document.documentElement.dataset.colorblind = colorBlindMode ? "true" : "false";
	}, [compactDensity, colorBlindMode]);
	return null;
}

/**
 * Shell: Sidebar | (TitleBar / session panes with in-conversation Review),
 * with command palette, extension dialogs, and the model picker overlaid.
 * useRpcEvents() wires the IPC event stream into the stores exactly once.
 */
export function App() {
	useEffect(connectFileDraftGuard, []);
	useEffect(startWallpaperSync, []);
	useEffect(() => useMascotStore.getState().connect(), []);
	useRpcEvents();
	useEffect(() => startLocalFastResponseSync(), []);
	useExtensionUi();
	// Session tabs: GET_TABS boot reconciliation + TAB_STATUS subscription.
	usePlanApproval();
	useSessionTabs();
	// Terminal output for every tab and scoped inspector reveals.
	useWorkspaceSurfaces();
	// Scheduled tasks: the main-process snapshot, live run progress, agent drafts.
	useEffect(() => useSchedulerStore.getState().connect(), []);
	const sidebarVisible = useUiStore(s => s.sidebarVisible);
	const workspacePage = useUiStore(activeWorkspacePage);
	const [mascotOfficeOpen, setMascotOfficeOpen] = useState(false);
	const [officeChat, setOfficeChat] = useState<{
		runtime: SessionRuntime;
		sessionId?: string;
		agent?: SubagentSnapshot;
	} | null>(null);
	const [officeChatPending, setOfficeChatPending] = useState<SessionRuntime | null>(null);
	const officeChatRequest = useRef<object | null>(null);
	const officeVibeDefaults = useRef(new WeakSet<SessionRuntime>());
	const officeChatRef = useRef<HTMLDivElement>(null);
	const officeChatReturnFocus = useRef<HTMLElement | null>(null);
	const mascotsVisible = useMascotStore(state => state.prefs.visible);
	useEffect(() => {
		if (mascotsVisible) return;
		officeChatRequest.current = null;
		setOfficeChatPending(null);
		setOfficeChat(null);
		setMascotOfficeOpen(false);
	}, [mascotsVisible]);
	const theme = useUiStore(s => s.theme);
	const fontSize = useUiStore(s => s.fontSize);
	const followAgentTheme = useUiStore(s => s.followAgentTheme);
	const statsDashboardOpen = useUiStore(s => s.statsDashboardOpen);
	const closeStatsDashboard = useUiStore(s => s.closeStatsDashboard);
	const feedbackOpen = useUiStore(s => s.feedbackOpen);
	const pluginStudioOpen = usePluginStudioStore(s => s.open);
	const modelCompareOpen = useUiStore(s => s.modelCompareOpen);
	const closeModelCompare = useUiStore(s => s.closeModelCompare);
	const benchmarkOpen = useUiStore(s => s.benchmarkOpen);
	const closeBenchmark = useUiStore(s => s.closeBenchmark);
	const extensionsOpen = useUiStore(s => s.extensionsOpen);
	const extensionsTab = useUiStore(s => s.extensionsTab);
	const closeExtensions = useUiStore(s => s.closeExtensions);
	const inventoryOpen = useUiStore(s => s.inventoryOpen);
	const inventoryTab = useUiStore(s => s.inventoryTab);
	const closeInventory = useUiStore(s => s.closeInventory);
	const agentHubOpen = useUiStore(s => s.agentHubOpen);
	const agentHubTab = useUiStore(s => s.agentHubTab);
	const closeAgentHub = useUiStore(s => s.closeAgentHub);
	const hotkeysOpen = useUiStore(s => s.hotkeysOpen);
	const importDialogOpen = useUiStore(s => s.importDialogOpen);
	const composerEditorOpen = useUiStore(s => s.composerEditorOpen);
	const providerConfigOpen = useUiStore(s => s.providerConfigOpen);
	const settingsOpen = useUiStore(s => s.settingsOpen);
	const conversationSearchOpen = useUiStore(s => s.conversationSearchOpen);
	const themeEditorOpen = useUiStore(s => s.themeEditor !== null);
	const taskEditorOpen = useSchedulerStore(s => s.editor !== null);
	const providerConfigEdit = useUiStore(s => s.providerConfigEdit);
	const closeProviderConfig = useUiStore(s => s.closeProviderConfig);
	const activeTabId = useTabsStore(s => s.activeTabId);
	const activeTab = useTabsStore(s => s.tabs.find(tab => tab.id === s.activeTabId));
	const activeTabStatus = activeTab?.status;
	const officeSessionId = useMascotSessionKey(mascotOfficeOpen ? activeTab : undefined);
	const themeSidecarReady = activeTabStatus === "ready" || activeTabStatus === "running";
	const { lang, setLang } = useLang();
	const t = useT();
	const { interruptByEscape, confirmation: interruptConfirmation } = useInterruptConfirmation();

	// Seed theme/fontSize from persisted prefs once at boot.
	useEffect(() => {
		let cancelled = false;
		const changedPreferences = new Set<string>();
		const initialPanelSelectionVersion = useUiStore.getState().panelSelectionVersion;
		const unsubscribe = useUiStore.subscribe((next, previous) => {
			for (const key of [
				"compactDensity",
				"colorBlindMode",
				"followAgentTheme",
				"fontSize",
				"notifications",
				"notificationsWhenFocused",
				"notificationSound",
				"thinkingExpanded",
				"sidebarQuotas",
				"confirmSessionDelete",
				"tabWidth",
				"tabRows",
				"collapseLargePastes",
				"panelTab",
				"defaultPanelTab",
				"welcome",
			] as const) {
				if (next[key] !== previous[key]) changedPreferences.add(key);
			}
		});
		const initialThemeVersion = getThemeSelectionVersion();
		void window.omp.prefs
			.get()
			.then(async raw => {
				if (cancelled) return;
				const prefs = (raw ?? {}) as Partial<Record<string, unknown>>;
				hydrateDisplayPreferences(prefs.displayPreferences);
				if (!changedPreferences.has("welcome")) {
					useUiStore.setState({ welcome: readWelcomePreferences(prefs.welcome) });
				}
				const selection = await getPersistedThemeSelection(prefs);
				if (cancelled) return;
				if (getThemeSelectionVersion() === initialThemeVersion) {
					// Remembered for the pre-paint canvas, so the next launch opens on it.
					applyThemeByName(selection, { persist: false, remember: true });
					useUiStore.setState({
						theme: selection === "system" ? "system" : resolveThemeSelection(selection).scheme,
					});
				}
				for (const key of ["compactDensity", "colorBlindMode", "followAgentTheme"] as const) {
					if (typeof prefs[key] === "boolean" && !changedPreferences.has(key))
						useUiStore.setState({ [key]: prefs[key] });
				}
				if (typeof prefs.fontSize === "number" && !changedPreferences.has("fontSize")) {
					useUiStore.setState({ fontSize: prefs.fontSize });
				}
				if (typeof prefs.notifications === "boolean" && !changedPreferences.has("notifications")) {
					useUiStore.setState({ notifications: prefs.notifications });
				}
				if (
					typeof prefs.notificationsWhenFocused === "boolean" &&
					!changedPreferences.has("notificationsWhenFocused")
				) {
					useUiStore.setState({ notificationsWhenFocused: prefs.notificationsWhenFocused });
				}
				if (typeof prefs.notificationSound === "boolean" && !changedPreferences.has("notificationSound")) {
					useUiStore.setState({ notificationSound: prefs.notificationSound });
				}
				if (typeof prefs.thinkingExpanded === "boolean" && !changedPreferences.has("thinkingExpanded")) {
					useUiStore.setState({ thinkingExpanded: prefs.thinkingExpanded });
				}
				if (typeof prefs.confirmSessionDelete === "boolean" && !changedPreferences.has("confirmSessionDelete")) {
					useUiStore.setState({ confirmSessionDelete: prefs.confirmSessionDelete });
				}
				if (typeof prefs.sidebarQuotas === "boolean" && !changedPreferences.has("sidebarQuotas")) {
					useUiStore.setState({ sidebarQuotas: prefs.sidebarQuotas });
				}
				if (
					(prefs.tabWidth === "compact" || prefs.tabWidth === "default" || prefs.tabWidth === "wide") &&
					!changedPreferences.has("tabWidth")
				) {
					useUiStore.setState({ tabWidth: prefs.tabWidth });
				}
				if ((prefs.tabRows === "single" || prefs.tabRows === "multi") && !changedPreferences.has("tabRows")) {
					useUiStore.setState({ tabRows: prefs.tabRows });
				}
				if (typeof prefs.collapseLargePastes === "boolean" && !changedPreferences.has("collapseLargePastes")) {
					useUiStore.setState({ collapseLargePastes: prefs.collapseLargePastes });
				}
				// The configured default is only used until a previous selection exists.
				if (
					!changedPreferences.has("defaultPanelTab") &&
					typeof prefs.defaultPanelTab === "string" &&
					["diff", "files"].includes(prefs.defaultPanelTab)
				) {
					useUiStore.setState({
						defaultPanelTab: prefs.defaultPanelTab as PanelTab,
					});
				}
				useUiStore.getState().hydratePanelTab(prefs.lastPanelTab, initialPanelSelectionVersion);
			})
			.catch(() => {})
			.finally(unsubscribe);
		return () => {
			cancelled = true;
			unsubscribe();
		};
	}, []);

	useEffect(() => initCustomThemes(), []);

	// Terminal palettes affect the application only when explicitly requested.
	useEffect(
		() => (followAgentTheme && themeSidecarReady ? initAgentThemeSync() : undefined),
		[followAgentTheme, themeSidecarReady],
	);
	useEffect(
		() =>
			onActiveTabRouteState(ready => {
				if (!ready) clearPluginThemes();
			}),
		[],
	);

	// Restart-required plugin installs queue while a run is in flight; restart
	// the active sidecar (resuming its session) once the run settles.
	useEffect(() => watchPluginActivation(), []);

	// Plugin themes are session-scoped: refresh only when the selected tab is
	// both routed and ready. Route settlement and sidecar readiness can arrive
	// in either order, so each transition owns one half of the closed loop.
	useEffect(() => {
		if (!activeTabId) return;
		if ((activeTabStatus === "ready" || activeTabStatus === "running") && acceptsActiveTabEvents()) {
			void refreshPluginThemes();
		}
	}, [activeTabId, activeTabStatus]);
	useEffect(
		() =>
			onActiveTabRouteSettled(() => {
				const tabs = useTabsStore.getState();
				const status = tabs.tabs.find(tab => tab.id === tabs.activeTabId)?.status;
				if ((status === "ready" || status === "running") && acceptsActiveTabEvents()) {
					void refreshPluginThemes();
				}
			}),
		[],
	);

	// Font changes do not participate in theme resolution.
	useEffect(() => watchSystemTheme(theme, () => applyThemeByName("system", { persist: false })), [theme]);
	useEffect(() => applyFontSize(fontSize), [fontSize]);

	// Handle omp:// deep links (omp://new → new session; omp://session/<id> → switch;
	// omp://wisa-auth → the main process already stored the key, we only report it).
	useEffect(() => {
		const handle = async (link: DeepLinkPayload) => {
			if (link.action === "wisa-connected") {
				// The key is in models.yml already; reload so the picker lists the
				// gateway's models without the user opening settings.
				toast({ variant: "success", title: t("wisaAuth.connected"), message: t("wisaAuth.connectedDesc") });
				await completeWisaProviderConnection(() => useModelStore.getState().refreshProviders(true));
				return;
			}
			if (link.action === "wisa-failed") {
				cancelWisaProviderConnection();
				toast({ variant: "error", title: t("wisaAuth.failed"), message: link.reason });
				return;
			}
			if (link.action === "new-session") {
				if (useSessionStore.getState().isStreaming) {
					toast({ variant: "warning", title: t("deepLink.streaming"), message: t("deepLink.streamingDesc") });
					return;
				}
				try {
					await newSessionNow();
				} catch (error) {
					toast({ variant: "error", title: t("sidebar.openFailed"), message: String(error) });
				}
				return;
			}
			try {
				const sessions = await window.omp.sessions.list("global");
				const target = sessions.find(s => s.id === link.sessionId);
				if (!target) {
					toast({ variant: "error", title: t("deepLink.notFound"), message: link.sessionId });
					return;
				}
				// Busy sessions route to the switch dialog (new window vs abort);
				// idle sessions switch straight through.
				requestSessionSwitch(target);
			} catch (error) {
				toast({ variant: "error", title: t("sidebar.openFailed"), message: String(error) });
			}
		};
		return window.omp.events.onDeepLink(link => void handle(link));
	}, [t]);
	// User keybinding overrides → precompiled chord → actionId lookup (B3,
	// plan/15 §3.5): keydown dispatch is an O(1) map hit, never a config walk.
	// The memo recomputes only when the overrides object identity changes.
	// Turned-off shortcuts hold [] and compile to no chord.
	const keymapOverrides = useEffectiveKeymapOverrides();
	const keymap = useMemo(() => compileKeymap(KEYMAP_ACTIONS, keymapOverrides), [keymapOverrides]);

	// Another window saved shortcut changes: re-read them so every window agrees.
	useEffect(() => window.omp?.prefs?.onKeymapChanged?.(() => void useUiStore.getState().hydrateKeymap(true)), []);

	// Boot hydration of the saved shortcuts (prefs keys "keymapOverrides" / "keymapDisabled").
	useEffect(() => {
		void useUiStore.getState().hydrateKeymap();

		// One dispatch switch keyed by actionId: the compiled-map lookup below and
		// the default chords share these handlers (they were the hardcoded chains).
		const dispatchKeymapAction = (actionId: KeymapActionId, chord: string) => {
			// Tab navigation only moves the route, which switchTab already
			// serializes, so it keeps working while a switch is still settling.
			switch (actionId) {
				case "tab.next":
					cycleTab(1);
					return;
				case "tab.previous":
					cycleTab(-1);
					return;
				case "tab.select": {
					// The chord's digit is the position, whatever modifiers it was remapped to.
					const position = Number(chord.at(-1));
					if (position >= 1) selectTabAt(position);
					return;
				}
				case "tab.moveLeft":
					moveActiveTab(-1);
					return;
				case "tab.moveRight":
					moveActiveTab(1);
					return;
			}
			// The visible tab changes before main finishes moving the RPC/event route.
			// Never let a shortcut mutate the outgoing sidecar during that gap.
			if (!acceptsActiveTabEvents()) return;
			const ui = useUiStore.getState();
			switch (actionId) {
				case "model.cycleForward":
					// ⌃P — cycle to the next model (TUI parity).
					void runSessionCommand(focusedTabRpc().cycleModel(), t("palette.failed"));
					return;
				case "model.cycleBackward":
					// ⇧⌃P — cycle model backward (TUI app.model.cycleBackward), via the
					// cycle_model direction arg (A1 RPC).
					void runSessionCommand(focusedTabRpc().cycleModel("backward"), t("palette.failed"));
					return;
				case "retry":
					// ⌥R — retry the last failed turn (TUI app.retry) via the retry RPC.
					// Distinct from the palette's re-send-last-message action: this knows
					// what "failed turn" means server-side.
					void retryFailedTurn().catch(error =>
						toast({ variant: "error", title: t("palette.failed"), message: String(error) }),
					);
					return;
				case "dequeue":
					// ⌥↑ — restore queued messages to the composer (TUI app.message.dequeue):
					// newest queued steer/follow-up back into the composer, rest re-queued.
					void restoreQueuedMessages(() => toast({ variant: "info", message: t("input.dequeueEmpty") })).catch(
						error => toast({ variant: "error", title: t("palette.failed"), message: String(error) }),
					);
					return;
				case "plan.toggle": {
					// ⌥⇧P — toggle plan mode (TUI app.plan.toggle).
					const enabled = !useSessionStore.getState().planModeEnabled;
					void runSessionCommand(focusedTabRpc().setPlanMode(enabled), t("settings.runtime.planMode"), data => {
						const result = data as { enabled?: boolean } | undefined;
						if (typeof result?.enabled === "boolean")
							useSessionStore.setState({ planModeEnabled: result.enabled });
					});
					return;
				}
				case "tools.expand":
					// ⌃O — expand/collapse all tool cards (TUI app.tools.expand).
					ui.toggleToolsExpandAll();
					return;
				case "thinking.toggle": {
					// ⌃T (⌥⇧T off macOS) — show/hide thinking blocks (TUI app.thinking.toggle).
					void setDisplayPreference("hideThinkingBlock", !readDisplayPreference("hideThinkingBlock"));
					return;
				}
				case "tab.new":
					// ⌘T (⌃T off macOS) — new agent tab (type chosen at creation, immutable).
					void ui.openNewAgentTab();
					return;
				case "tab.newChat":
					void useTabsStore.getState().openTab({ kind: "chat" });
					return;
				case "tab.newWorktree":
					// ⌥T — new worktree tab (create dialog, plan/20).
					useUiStore.getState().openWorktreeDialog();
					return;
				case "tab.close":
					// ⌘W — close the active tab, arming the chip's inline confirm
					// while its run is live (⇧⌘W closes the window from the menu).
					closeActiveTab();
					return;
				case "pr.center":
					// ⌥P — PR Center panel (plan/21).
					useUiStore.getState().openPrCenter();
					return;
				case "model.select":
					// ⌥M — model picker (TUI app.model.select).
					ui.openModelPicker();
					return;
				case "agents.hub":
					// ⌥A — agent hub (TUI app.agents.hub).
					ui.openAgentHub("hub");
					return;
				case "memory.open":
					// ⌥⇧M — what omp remembers about this project.
					ui.openMemory();
					return;
				case "search.conversations":
					// ⇧⌘F — find something said in any session.
					ui.openConversationSearch();
					return;
				case "palette":
					if (ui.commandPaletteOpen) ui.closeCommandPalette();
					else ui.openCommandPalette();
					return;
				case "settings":
					ui.openSettings();
					return;
				case "sidebar.toggle":
					ui.toggleSidebar();
					return;
				case "panel.toggle":
					ui.openPanel();
					return;
				case "hotkeys":
					// ⌘/ or ⌃/ — keyboard shortcuts panel (/hotkeys parity).
					if (ui.hotkeysOpen) ui.closeHotkeys();
					else ui.openHotkeys();
					return;
			}
		};

		const onKey = (event: KeyboardEvent) => {
			// One physical shortcut dispatches once; IME composition owns Escape.
			if (event.repeat || isImeKeyEvent(event)) return;
			const ui = useUiStore.getState();
			const overlayOpen =
				ui.commandPaletteOpen ||
				ui.modelPickerOpen ||
				ui.settingsOpen ||
				ui.newCodeSessionOpen ||
				ui.statsDashboardOpen ||
				ui.benchmarkOpen ||
				ui.sessionPickerOpen ||
				ui.branchPickerOpen ||
				ui.hotkeysOpen;
			if (event.key === "Escape") {
				// Escape inside the inspector must neither close it nor stop the agent.
				// Other overlays can consume Escape before the global abort shortcut.
				if (
					acceptsActiveTabEvents() &&
					!event.defaultPrevented &&
					!(event.target instanceof Element && event.target.closest(".omp-inspector")) &&
					!overlayOpen &&
					!document.querySelector('[role="dialog"]')
				) {
					interruptByEscape();
				}
				return;
			}

			// Remappable chords (B3): one O(1) lookup in the compiled keymap. The
			// overlayOpen / defaultPrevented / [role=dialog] guards apply exactly
			// as the pre-B3 hardcoded chains — overlay-safe actions (the old
			// unguarded ⌘ block: palette, settings, sidebar, panel, hotkeys, ⌃P)
			// still fire anywhere, the rest stay suppressed.
			const chord = chordFromEvent(event);
			if (!chord) return;
			const actionId = keymap.get(chord);
			if (!actionId) return;
			if (KEYMAP_ACTION_BY_ID[actionId].overlaySafe) {
				event.preventDefault();
				dispatchKeymapAction(actionId, chord);
				return;
			}
			if (!overlayOpen && !event.defaultPrevented && !document.querySelector('[role="dialog"]')) {
				event.preventDefault();
				dispatchKeymapAction(actionId, chord);
			}
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [t, keymap, interruptByEscape]);

	// Updater status: main-process push + boot replay, unsubscribed on unmount.
	useEffect(() => subscribeUpdaterStatus(), []);

	useEffect(() => {
		const run = async (action: MenuAction, payload?: MenuActionPayload) => {
			const ui = useUiStore.getState();
			if (action === "toggle-sidebar") {
				ui.toggleSidebar();
				return;
			}
			if (action === "toggle-panel") {
				ui.openPanel();
				return;
			}
			if (action === "toggle-language") {
				setLang(nextLanguage(lang));
				return;
			}
			if (action === "find" || action === "find-next" || action === "find-previous") {
				ui.requestTranscriptFind(action === "find" ? "find" : action === "find-next" ? "next" : "previous");
				return;
			}
			// New tab actions never touch the live run — they must stay OUT of the
			// streaming busy-guard below (unlike new-session/open-project).
			if (action === "new-tab") {
				void ui.openNewAgentTab();
				return;
			}
			if (action === "new-chat-tab") {
				void useTabsStore.getState().openTab({ kind: "chat" });
				return;
			}
			// Window-only surfaces do not require a live sidecar. Keep these actions
			// usable while the agent is starting, asleep, or recovering.
			if (action === "open-settings") {
				ui.openSettings(payload?.settingsTab);
				return;
			}
			if (action === "open-usage") {
				ui.openUsage();
				return;
			}
			if (action === "open-model-picker") {
				ui.openModelPicker();
				return;
			}
			if (action === "open-import") {
				ui.openImportDialog();
				return;
			}
			if (action === "open-branch-picker") {
				ui.openBranchPicker();
				return;
			}
			if (action === "open-session-tree") {
				ui.openSessionTree();
				return;
			}
			if (action === "open-capabilities") {
				ui.openCapabilitiesPage();
				return;
			}
			if (action === "open-git") {
				const active = useTabsStore.getState().tabs.find(tab => tab.id === useTabsStore.getState().activeTabId);
				if (active?.kind === "chat") {
					toast({ variant: "warning", message: t("unavailable.chatSession") });
					return;
				}
				ui.setPanelTab("diff");
				return;
			}
			if (action === "restart-sidecar") {
				void restartSidecarFromGui();
				return;
			}
			if (action === "open-command-center") {
				ui.openCommandPalette();
				return;
			}
			if (action === "open-context-report") {
				ui.openContextReport();
				return;
			}
			if (action === "open-jobs") {
				ui.openJobs();
				return;
			}
			if (action === "open-stats") {
				ui.openStatsDashboard();
				return;
			}
			if (action === "open-feedback") {
				ui.openFeedback();
				return;
			}
			if (action === "open-hotkeys") {
				ui.openHotkeys();
				return;
			}
			if (action === "open-session-info") {
				ui.openSessionInfo();
				return;
			}
			if (action === "open-share-session") {
				ui.openShareSession();
				return;
			}
			if (action === "open-workspace-dirs") {
				ui.openWorkspaceDirs();
				return;
			}
			if (action === "open-agent-hub") {
				ui.openAgentHub();
				return;
			}
			if (action === "open-memory") {
				ui.openMemory();
				return;
			}
			if (action === "open-modes") {
				ui.openModes();
				return;
			}
			if (action === "open-providers") {
				ui.openProviders();
				return;
			}
			if (action === "open-model-roles") {
				ui.openModelRoles();
				return;
			}
			if (action === "open-extensions") {
				ui.openExtensions();
				return;
			}
			if (action === "open-inventory") {
				ui.openInventory();
				return;
			}
			if (action === "open-pr-center") {
				ui.openPrCenter();
				return;
			}
			if (action === "open-scheduled-tasks") {
				useSchedulerStore.getState().openTasks();
				return;
			}
			if (action === "open-debug") {
				ui.openDebug();
				return;
			}
			// Menu commands below read or mutate the selected sidecar. Ignore the
			// short selected-vs-routed gap instead of sending them to the old tab.
			if (!acceptsActiveTabEvents()) return;
			if (action === "close-tab") {
				closeActiveTab();
				return;
			}
			if (action === "toggle-fast") {
				void useModelStore.getState().toggleFastMode();
				return;
			}
			if (action === "cycle-thinking") {
				cycleSessionThinking(t("palette.failed"));
				return;
			}
			if (action === "set-approval") {
				if (payload?.approvalMode) useSettingsStore.getState().setApprovalMode(payload.approvalMode);
				return;
			}
			if (
				useSessionStore.getState().isStreaming &&
				(action === "new-session" ||
					action === "open-project" ||
					action === "handoff" ||
					action === "switch-project")
			) {
				toast({ variant: "warning", message: t("sessionSwitch.busyBlocked") });
				return;
			}

			try {
				if (action === "open-project") {
					await window.omp.sidecar.selectProject();
				} else if (action === "switch-project") {
					if (payload?.cwd) await window.omp.sidecar.setProject(payload.cwd);
				} else if (action === "new-session") {
					await newSessionNow();
				} else if (action === "export-html") {
					await exportSessionHtml();
				} else if (action === "handoff") {
					openHandoffDialog();
				}
			} catch (error) {
				toast({ variant: "error", title: t("app.actionFailed"), message: String(error) });
			}
		};
		return window.omp.events.onMenuAction((action, payload) => void run(action, payload));
	}, [lang, setLang, t]);

	const focusedRuntime = useTabRuntime(activeTabId);
	const officeVisible = !!activeTabId && !workspacePage && mascotOfficeOpen && mascotsVisible;
	const officeChatOpen =
		officeVisible &&
		officeChat !== null &&
		officeChat.runtime === focusedRuntime &&
		officeChat.sessionId === officeSessionId;
	const officeChatAgent = officeChatOpen ? officeChat.agent : undefined;
	const officeChatVisible = officeChatOpen && !officeChatAgent;
	const officeChatLabel = officeChatAgent ? t("mascot.agentChat", { name: officeChatAgent.agent }) : t("mascot.chat");
	useEffect(() => {
		if (workspacePage || (officeVisible && !officeChatVisible)) return;
		const onReasoningTab = (event: KeyboardEvent) => {
			if (event.key !== "Tab" || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
			if (
				event.defaultPrevented ||
				isImeKeyEvent(event) ||
				useUiStore.getState().modelPickerOpen ||
				document.querySelector('[role="dialog"]:not([inert]), dialog[open]') ||
				(event.target instanceof Element && event.target.closest('[role="menu"]'))
			)
				return;
			// Reserve plain Tab before focus traversal or a focused workspace control can claim it.
			event.preventDefault();
			event.stopPropagation();
			if (event.repeat || !acceptsActiveTabEvents()) return;
			const { status, collab } = useSessionStore.getState();
			if (status === "ready" && !collab?.readOnly) cycleSessionThinking(t("palette.failed"));
		};
		window.addEventListener("keydown", onReasoningTab, true);
		return () => window.removeEventListener("keydown", onReasoningTab, true);
	}, [officeChatVisible, officeVisible, t, workspacePage]);
	useEffect(() => {
		if (!officeChatOpen || !officeChat) return;
		const box = officeChatRef.current;
		const input = officeChat.agent
			? undefined
			: box?.querySelector<HTMLElement>('.omp-session-pane[data-active="true"] .omp-composer-box textarea');
		(input ?? box?.querySelector<HTMLElement>(".wisa-office-chat-heading button"))?.focus({ preventScroll: true });
	}, [officeChatOpen, officeChat]);
	const showOfficeChat = async () => {
		const runtime = focusedRuntime;
		if (!runtime || officeChatVisible || officeChatPending === runtime) return;
		const { tabId } = runtime;
		const tab = useTabsStore.getState().tabs.find(tab => tab.id === tabId);
		const store = sessionRuntimeStore<SessionStore>(tabId, "session");
		const state = store?.getState();
		const request = {};
		officeChatRequest.current = request;
		if (
			tab?.kind === "agent" &&
			store &&
			state?.status === "ready" &&
			!state.collab?.readOnly &&
			!officeVibeDefaults.current.has(runtime)
		) {
			setOfficeChatPending(runtime);
			try {
				// Core makes enabling an already-enabled mode a no-op and owns mode conflicts.
				const result = await runtime.command({ type: "set_vibe_mode", enabled: true });
				if (!result.success) throw new Error(result.error);
				if (sessionRuntime(tabId) === runtime) {
					store.setState({ vibeModeEnabled: (result.data as RpcVibeModeState | undefined)?.enabled === true });
				}
				// Reopening the popup must not undo an explicit later change in Session Controls.
				officeVibeDefaults.current.add(runtime);
			} catch (error) {
				if (officeChatRequest.current === request && useTabsStore.getState().activeTabId === tabId) {
					toast({ variant: "warning", title: t("modesPanel.vibe.toggleLabel"), message: describeError(error) });
				}
			} finally {
				if (officeChatRequest.current === request) setOfficeChatPending(null);
			}
		}
		if (
			officeChatRequest.current === request &&
			sessionRuntime(tabId) === runtime &&
			useTabsStore.getState().activeTabId === tabId &&
			(store?.getState().sessionId || tab?.sessionId) === officeSessionId
		) {
			officeChatReturnFocus.current = null;
			setOfficeChat({ runtime, sessionId: officeSessionId });
		}
	};
	const showOfficeAgentChat = (agent: SubagentSnapshot) => {
		if (!focusedRuntime || officeChatAgent?.id === agent.id) return;
		officeChatRequest.current = null;
		setOfficeChatPending(null);
		const source = document.activeElement;
		officeChatReturnFocus.current =
			source instanceof HTMLElement && source.closest("#wisa-mascot-office") ? source : null;
		setOfficeChat({ runtime: focusedRuntime, sessionId: officeSessionId, agent });
	};
	const closeOfficeChat = () => {
		setOfficeChat(null);
		const source = officeChatReturnFocus.current;
		officeChatReturnFocus.current = null;
		(source?.isConnected ? source : document.querySelector<HTMLElement>("[data-office-chat-trigger]"))?.focus({
			preventScroll: true,
		});
	};
	const closeOffice = () => {
		officeChatRequest.current = null;
		officeChatReturnFocus.current = null;
		setOfficeChatPending(null);
		setOfficeChat(null);
		setMascotOfficeOpen(false);
	};
	const workspace = workspacePage
		? {
				activeToolsOpen: <ActiveToolsDialog />,
				agentHubOpen: <AgentHubWindow open={agentHubOpen} onClose={closeAgentHub} initialTab={agentHubTab} />,
				capabilities: <CapabilitiesPage />,
				changelogOpen: <ChangelogDialog />,
				contextReportOpen: <ContextReportDialog />,
				debugOpen: <DebugConsoleDialog />,
				extensionsOpen: (
					<ExtensionsPanel open={extensionsOpen} onClose={closeExtensions} initialTab={extensionsTab} />
				),
				hotkeysOpen: <HotkeysDialog open={hotkeysOpen} />,
				inventoryOpen: <InventoryPanel open={inventoryOpen} onClose={closeInventory} initialTab={inventoryTab} />,
				jobsOpen: <JobsDialog />,
				logsOpen: <LogsDialog />,
				memoryOpen: <MemoryWindow />,
				modelCompareOpen: <ModelCompare open={modelCompareOpen} onClose={closeModelCompare} />,
				modelRolesOpen: <ModelRolesWindow />,
				pluginsOpen: <PluginsWindow />,
				skillsOpen: <SkillsWindow />,
				templatesOpen: <TemplatesWindow />,
				prCenterOpen: <PrCenterWindow />,
				providersOpen: <ProvidersWindow />,
				sessionInfoOpen: <SessionInfoDialog />,
				sessionTreeOpen: <SessionTreeDialog />,
				statsDashboardOpen: <StatsDashboard open={statsDashboardOpen} onClose={closeStatsDashboard} />,
				projectAudit: <ProjectAuditPage />,
				security: <SecurityCenter />,
				tasks: <TasksWindow />,
				usageOpen: <UsageWindow />,
				workspaceDirsOpen: <WorkspaceDirsDialog />,
			}[workspacePage]
		: null;
	const surface = (
		<div
			className="flex h-screen w-screen overflow-hidden text-[var(--omp-text)]"
			data-sidebar={sidebarVisible ? "open" : "closed"}
		>
			{focusedRuntime && <FocusedSessionEffects />}
			<AppPluginBootstrap />
			{sidebarVisible && <Sidebar />}

			<main className="omp-workspace-main relative flex min-w-0 flex-1 flex-col">
				<div className={workspace ? "hidden" : "flex min-h-0 flex-1 flex-col"}>
					<TitleBar />
					<TabBar onOpenMascotOffice={() => setMascotOfficeOpen(true)} mascotOfficeOpen={mascotOfficeOpen} />
					<div className="shrink-0" data-toast-clearance>
						<SidecarBanner />
						<ConfigWarningsBanner />
						<UpdateBanner />
					</div>
					<AppPluginWorkspace>
						<AppPluginSlot slot="workspace.header" />
						<div
							className="relative flex min-h-0 flex-1"
							data-office-layout={officeChatOpen ? "chat" : officeVisible ? "scene" : undefined}
						>
							<div
								className="flex min-h-0 min-w-0 flex-1 flex-col"
								data-office-chat={officeChatOpen ? "open" : undefined}
								id={officeChatOpen ? "wisa-office-chat" : undefined}
								role={officeChatOpen ? "region" : undefined}
								aria-label={officeChatOpen ? officeChatLabel : undefined}
								inert={officeVisible && !officeChatOpen}
								ref={officeChatRef}
								onKeyDown={event => {
									if (
										!officeChatOpen ||
										event.key !== "Escape" ||
										event.defaultPrevented ||
										isImeKeyEvent(event)
									)
										return;
									event.preventDefault();
									event.stopPropagation();
									closeOfficeChat();
								}}
							>
								{officeChatOpen && (
									<header className="wisa-office-chat-heading">
										<h3>{officeChatLabel}</h3>
										<button
											type="button"
											aria-label={t("mascot.closeChat")}
											title={t("mascot.closeChat")}
											onClick={closeOfficeChat}
										>
											<X size={16} aria-hidden />
										</button>
									</header>
								)}
								<div className={officeChatAgent ? "hidden" : "contents"}>
									<SplitWorkspace
										showTodos={!officeVisible}
										visible={!workspace && (!officeVisible || (officeChatOpen && !officeChatAgent))}
										focusedOnly={officeChatOpen}
									/>
								</div>
								{officeChatAgent && (
									<PanelErrorBoundary>
										<Suspense
											fallback={<Spinner size="sm" label={t("common.loading")} className="px-4 py-3" />}
										>
											<OfficeAgentTranscript key={officeChatAgent.id} agent={officeChatAgent} />
										</Suspense>
									</PanelErrorBoundary>
								)}
							</div>
							{officeVisible && (
								<PanelErrorBoundary>
									<Suspense fallback={null}>
										<MascotOffice
											onClose={closeOffice}
											onOpenChat={showOfficeChat}
											onOpenAgent={showOfficeAgentChat}
											chatAgentId={officeChatAgent?.id}
											chatOpen={officeChatVisible}
											chatPending={!!focusedRuntime && officeChatPending === focusedRuntime}
										/>
									</Suspense>
								</PanelErrorBoundary>
							)}
						</div>
						<AppPluginSlot slot="workspace.footer" />
					</AppPluginWorkspace>
				</div>
				{workspace && (
					<div className="omp-workspace-page min-h-0 min-w-0 flex-1" data-workspace-page="">
						<WorkspacePageContext.Provider value>
							<PanelErrorBoundary key={workspacePage}>
								<Suspense
									fallback={
										<div className="flex h-full items-center justify-center">
											<Spinner size="sm" />
										</div>
									}
								>
									{workspace}
								</Suspense>
							</PanelErrorBoundary>
						</WorkspacePageContext.Provider>
					</div>
				)}
			</main>
			<CommandPalette />
			<ExtensionDialog />
			{interruptConfirmation && (
				<ConfirmDialog
					confirmLabel={t("input.confirmInterrupt.stop")}
					message={t("input.confirmInterrupt.message")}
					onCancel={interruptConfirmation.cancel}
					onConfirm={interruptConfirmation.confirm}
					open
					title={t("input.confirmInterrupt.title")}
				/>
			)}
			<LinkMenuHost />
			<FirstRunOnboardingDialog />
			<ModelPicker />
			<RenameSessionDialog />
			<NewCodeSessionDialog />
			<WorktreeDialog />
			<WorktreeCloseDialog />
			<SessionPickerDialog />
			<SessionSwitchDialog />
			<ModelRestoreDialog />
			<BranchPickerDialog />
			<BtwDialog />
			<CollabDialog />
			<PhoneDialog />
			<LiveVoiceDialog />
			<CopySelectorDialog />
			<ShareSessionDialog />
			<ForceToolDialog />
			<HandoffDialog />
			<Suspense fallback={null}>
				<MountOnDemand open={settingsOpen}>
					<SettingsWindow />
				</MountOnDemand>
				<MountOnDemand open={benchmarkOpen}>
					<BenchmarkDialog open={benchmarkOpen} onClose={closeBenchmark} />
				</MountOnDemand>
				<MountOnDemand open={taskEditorOpen}>
					<TaskEditorDialog />
				</MountOnDemand>
				<MountOnDemand open={conversationSearchOpen}>
					<ConversationSearchDialog />
				</MountOnDemand>
				<MountOnDemand open={providerConfigOpen}>
					<ProviderConfigDialog
						open={providerConfigOpen}
						editProvider={providerConfigEdit}
						onClose={closeProviderConfig}
					/>
				</MountOnDemand>
				<MountOnDemand open={themeEditorOpen}>
					<ThemeEditorDialog />
				</MountOnDemand>
				<MountOnDemand open={pluginStudioOpen}>
					<PluginStudio />
				</MountOnDemand>
				{importDialogOpen && <ImportForeignDialog />}
				{composerEditorOpen && <ComposerEditorDialog />}
			</Suspense>
			<ThemePickerDialog />
			<Suspense fallback={null}>{feedbackOpen && <FeedbackDialog />}</Suspense>
			<ToastStack />
			<AgentHoverCardLayer />
			{DevAgentation && (
				<Suspense fallback={null}>
					<DevAgentation />
				</Suspense>
			)}
		</div>
	);
	return focusedRuntime ? (
		<SessionRuntimeProvider runtime={focusedRuntime}>
			<PluginCatalogProvider>{surface}</PluginCatalogProvider>
		</SessionRuntimeProvider>
	) : (
		<PluginCatalogProvider>{surface}</PluginCatalogProvider>
	);
}
