/**
 * Main process entry point for the omp GUI.
 * App lifecycle: ready → window, sidecar, session index, IPC, tray, menu, deep links, updater.
 */
import "./app-profile-bootstrap";

import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { app, BrowserWindow, desktopCapturer, Notification, nativeImage, session, webContents } from "electron";
import Store from "electron-store";
import { APP_PLUGINS_CHANNELS } from "../shared/app-plugins";
import { BROWSER_CHANNELS } from "../shared/browser";
import { IPC_EVENTS, type SessionKind } from "../shared/ipc-types";
import { LOCAL_MODEL_CHANNELS, LOCAL_MODEL_PROVIDER } from "../shared/local-models";
import { NOTCH_APPS_CHANNELS } from "../shared/notch-apps";
import { PLUGIN_STUDIO_CHANNELS } from "../shared/plugin-studio";
import type { AgentSessionEvent, ProvidersResult } from "../shared/rpc-types";
import { FIND_AGENT_RESOURCES_TOOL } from "./agent-resources-tool";
import { AppPluginAuthoring } from "./app-plugin-authoring";
import { registerAppPluginHost } from "./app-plugin-host";
import { installQuitGuard, requestQuit } from "./app-quit";
import { BrowserController } from "./browser-controller";
import { BROWSER_USE_TOOL, BrowserUseHost } from "./browser-use-host";
import { resolveBundledOmp } from "./bundled-omp-path";
import { CollabPhoneHost } from "./collab-phone";
import { ConversationSearch } from "./conversation-search";
import { CustomThemesWatcher } from "./custom-themes";
import { handleOpenPath, setupDeepLinks, startupFolder } from "./deep-link";
import { ensureDefaultWorkspace } from "./default-workspace";
import { applyGpuFallbackIfNeeded, handleGpuProcessGone } from "./gpu-fallback";
import { getMainLanguage, mainT } from "./i18n";
import { firstUsableCwd } from "./initial-cwd";
import { registerIpcHandlers } from "./ipc";
import { LocalModels } from "./local-models";
import { LogWatcher } from "./log-watcher";
import { migrateWorkManagedSkills } from "./managed-skills-migration";
import { MemoryWatcher } from "./memory-watcher";
import { createMenu } from "./menu";
import { NotchApps } from "./notch-apps";
import { NotchCustomizeHost } from "./notch-customize-host";
import { PhoneHub } from "./phone-hub";
import { PluginStudio } from "./plugin-studio";
import { dropUnsupportedProxies, type ProxyResolution, resolveProxyForSpawn } from "./proxy-env";
import { writeRuntimeLog } from "./runtime-log";
import { SchedulerHost } from "./scheduler/host";
import { MANAGE_TASKS_TOOL_DEFINITION } from "./scheduler/manage-tasks-tool";
import type { RunnerDeps } from "./scheduler/runner";
import { SCHEDULE_TASK_TOOL_DEFINITION } from "./scheduler/schedule-tool";
import { stripEmptyEnumValues } from "./scheduler/tool-schema";
import { SessionIndex } from "./session-index";
import { shellSpawnEnv } from "./shell-env";
import { bindWindowToggle } from "./shortcuts";
import { SidecarManager, type SidecarOptions } from "./sidecar";
import { SidecarPool, WORKSPACE_PEER_TOOL } from "./sidecar-pool";
import { StatsClient } from "./stats-client";
import { StatsServerManager } from "./stats-server";
import { type PersistedTabLayout, sanitizePersistedTabLayouts, TabLayoutStore } from "./tab-layout";
import { spawnTabForWindow } from "./tab-spawn";
import { createTray, destroyTray } from "./tray";
import { setupUpdater } from "./updater";
import { WindowManager } from "./window";
import { resolveWindowSpawnTarget } from "./window-spawn-target";
import { ensureWisaProvider } from "./wisa-provider";
import { ensureWisaSettings } from "./wisa-settings";

// Software-rendering escape hatch (must precede whenReady): a crashed GPU
// process leaves every window black — the marker relaunches without it.
applyGpuFallbackIfNeeded();

// Toolkit pin (must precede whenReady). On a GTK 4 desktop (Fedora 45 under
// Wayland) Electron 36 selects GTK 4, then a GTK 3 module - an IBus immodule or
// libcanberra - loads symbols into the same process: `Gtk-ERROR: GTK 2/3 symbols
// detected` aborts before the first window. Forcing GTK 3 keeps one toolkit in
// the process; an explicit --gtk-version from the command line still wins.
if (process.platform === "linux" && !app.commandLine.hasSwitch("gtk-version")) {
	app.commandLine.appendSwitch("gtk-version", "3");
}

// Single instance lock
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
	app.quit();
}

// Packaged builds get their icon from the bundle; dev needs the dock icon too.
{
	const dockIcon = join(app.getAppPath(), "resources", "icon.png");
	if (!app.isPackaged && process.platform === "darwin" && existsSync(dockIcon)) {
		app.dock?.setIcon(nativeImage.createFromPath(dockIcon));
	}
}

/**
 * Dev-only explicit override (`OMP_SIDECAR=source`): run the workspace
 * coding-agent source CLI instead of the bundled binary. Used to exercise
 * in-repo changes without rebuilding the binary. Returns null otherwise.
 */
function resolveSourceCli(): string | null {
	if (app.isPackaged || process.env.OMP_SIDECAR !== "source") return null;
	const explicit = process.env.OMP_SIDECAR_CLI;
	if (explicit && existsSync(explicit)) return explicit;
	for (const start of [app.getAppPath(), process.cwd()]) {
		let dir = start;
		for (let i = 0; i < 8; i++) {
			const cli = join(dir, "packages", "coding-agent", "src", "cli.ts");
			if (existsSync(cli)) return cli;
			const parent = join(dir, "..");
			if (parent === dir) break;
			dir = parent;
		}
	}
	return null;
}

interface MainPrefs {
	lastProject?: string;
	proxyUrl?: string;
	proxyDirect?: boolean;
	notifications?: boolean;
	notificationsWhenFocused?: boolean;
	notificationSound?: boolean;
	/** Legacy snapshot, read only until the first standalone checkpoint. */
	tabLayouts?: PersistedTabLayout[];
	/** Pre-multi-window shape. */
	tabLayout?: PersistedTabLayout;
	[key: string]: unknown;
}

let mainPrefsStore: Store<MainPrefs> | null = null;

function prefsStore(): Store<MainPrefs> {
	mainPrefsStore ??= new Store<MainPrefs>({ name: "prefs" });
	return mainPrefsStore;
}

function resolveInitialCwd(): string {
	const explicitCwd = startupFolder();
	if (explicitCwd) return explicitCwd;
	return firstUsableCwd([prefsStore().get("lastProject"), process.cwd()]) ?? homedir();
}

/** Representative URL for system-proxy resolution (codex's OAuth backend). */
const SYSTEM_PROXY_PROBE_URL = "https://chatgpt.com";

async function resolveProxy(): Promise<ProxyResolution> {
	const shellEnv = await shellSpawnEnv().catch(() => ({}));
	return resolveProxyForSpawn({
		pref: prefsStore().get("proxyUrl"),
		direct: prefsStore().get("proxyDirect") === true,
		inherited: { ...process.env, ...shellEnv },
		systemPac: () => session.defaultSession.resolveProxy(SYSTEM_PROXY_PROBE_URL),
	});
}

async function resolveProxyEnvForSpawn(): Promise<Record<string, string>> {
	return (await resolveProxy()).env;
}

/** A tab's own startup and transcript load go first; the warm spare boots after. */
const WARM_SPARE_DELAY_MS = 3_000;

// Module-level instances (alive for app lifetime)
let windowManager: WindowManager;
let sidecarPool: SidecarPool;
let tabLayoutStore: TabLayoutStore | undefined;
let statsServer: StatsServerManager | null = null;
let sessionIndex: SessionIndex;
let statsClient: StatsClient;
let logWatcher: LogWatcher;
let memoryWatcher: MemoryWatcher | undefined;
let customThemesWatcher: CustomThemesWatcher | undefined;
let conversationSearch: ConversationSearch | undefined;
let schedulerHost: SchedulerHost | null = null;
let collabPhone: CollabPhoneHost | null = null;
let phoneHub: PhoneHub | null = null;
let browserUse: BrowserUseHost | undefined;
let localModels: LocalModels | undefined;
let notchApps: NotchApps | undefined;
let notchCustomize: NotchCustomizeHost | undefined;
let browserUseShutdown: Promise<void> | undefined;

function errorMessage(value: unknown): { message: string; stack?: string } {
	if (value instanceof Error) return { message: value.message, stack: value.stack };
	if (typeof value === "string") return { message: value };
	try {
		return { message: JSON.stringify(value) ?? String(value) };
	} catch {
		return { message: String(value) };
	}
}

function installMainRuntimeLogging(): void {
	process.on("uncaughtExceptionMonitor", (error, origin) => {
		writeRuntimeLog({ source: "main-uncaught", ...errorMessage(error), details: { origin } });
	});
	process.on("unhandledRejection", reason => {
		writeRuntimeLog({ source: "main-unhandled-rejection", ...errorMessage(reason) });
	});
	app.on("child-process-gone", (_event, details) => {
		writeRuntimeLog({
			source: "child-process",
			message: `${details.type} process exited: ${details.reason}`,
			details: {
				type: details.type,
				reason: details.reason,
				exitCode: details.exitCode,
				serviceName: details.serviceName ?? null,
				name: details.name ?? null,
			},
		});
		handleGpuProcessGone(details);
	});
}

function readLegacyTabLayouts(): PersistedTabLayout[] {
	const store = prefsStore();
	const layouts = sanitizePersistedTabLayouts(store.get("tabLayouts"));
	return layouts.length ? layouts : sanitizePersistedTabLayouts(store.get("tabLayout"));
}

/** Commit acknowledged tab mutations, never a partial window teardown. */
function persistTabLayouts(changedWindow?: BrowserWindow, changedLayout?: PersistedTabLayout | null): void {
	if (!tabLayoutStore) return;
	const layouts: PersistedTabLayout[] = [];
	for (const win of windowManager.getAllWindows()) {
		const layout = win === changedWindow ? changedLayout : sidecarPool.tabLayoutForWindow(win);
		if (layout) layouts.push(layout);
	}
	try {
		tabLayoutStore.write(layouts);
	} catch (error) {
		writeRuntimeLog({ source: "tab-layout-save", ...errorMessage(error) });
	}
}

/** Reopen one saved window: its tabs in order, at the layout's active cwd. */
function spawnWindowWithLayout(layout: PersistedTabLayout): BrowserWindow | null {
	const activeCwd = layout.tabs[layout.activeIndex]?.cwd ?? layout.tabs[0]?.cwd;
	if (!activeCwd) return null;
	const win = windowManager.createWindow({ cwd: activeCwd });
	if (sidecarPool.restoreLayout(win, layout) > 0) return win;
	win.destroy();
	return null;
}

/** Open a new window; saved windows are restored together only at startup. */
function spawnWindow(cwd?: string, sessionPath?: string, kind?: SessionKind): BrowserWindow | null {
	const target = resolveWindowSpawnTarget(cwd, sessionPath, kind, resolveInitialCwd(), ensureDefaultWorkspace());
	const win = windowManager.createWindow({ cwd: target.cwd });
	const sidecar = sidecarPool.acquire(
		target.cwd,
		win,
		undefined,
		sessionPath,
		target.kind,
		undefined,
		target.fresh,
		target.placeholder,
	);
	if (!sidecar) {
		win.destroy();
		return null;
	}
	return win;
}

app.whenReady().then(async () => {
	installMainRuntimeLogging();
	windowManager = new WindowManager();
	if (gotLock) {
		await migrateWorkManagedSkills(app.isPackaged).catch(error => {
			writeRuntimeLog({ source: "work-skills-migration", ...errorMessage(error) });
		});
	}

	const initialCwd = resolveInitialCwd();
	const explicitStartupCwd = startupFolder();
	// Only the pinned WISA sidecar supports the storage-isolation contract.
	// Missing resources/omp is actionable; never run an installed foreign CLI.
	const bundledOmp = resolveBundledOmp(app.isPackaged, process.resourcesPath, app.getAppPath());
	const sourceCli = resolveSourceCli();
	const resources = app.isPackaged ? process.resourcesPath : join(import.meta.dirname, "..", "..", "resources");
	const studioConfig = join(resources, "studio-agent.yml");
	const publishBrowserState = () => {
		const state = browserHost.getState();
		for (const win of windowManager.getAllWindows()) {
			if (!win.isDestroyed()) win.webContents.send(BROWSER_CHANNELS.changed, state);
		}
	};
	const browserRuntime = new BrowserController(
		app.getPath("userData"),
		publishBrowserState,
		undefined,
		!process.env.WISA_PROFILE_ROOT,
	);
	const browserHost = new BrowserUseHost(browserRuntime, publishBrowserState, (tabId, sidecar) => {
		try {
			const prefs = prefsStore();
			if (prefs.get("notifications") === false || !Notification.isSupported()) return;
			const findOwner = () =>
				windowManager
					.getAllWindows()
					.find(win => !win.isDestroyed() && sidecarPool.sidecarForTab(win, tabId) === sidecar);
			const owner = findOwner();
			if (!owner || (owner.isFocused() && prefs.get("notificationsWhenFocused") !== true)) return;
			const language = getMainLanguage();
			const notification = new Notification({
				title: mainT("browser.handoff.title", language),
				body: mainT("browser.handoff.body", language),
				silent: prefs.get("notificationSound") === false,
			});
			const reveal = () => {
				const win = findOwner();
				if (win && windowManager.focusWindowById(win.webContents.id))
					win.webContents.send(IPC_EVENTS.WINDOW_FOCUS_TAB, { tabId });
			};
			notification.once("click", reveal);
			notification.show();
			return () => {
				notification.off("click", reveal);
				notification.close();
			};
		} catch (error) {
			writeRuntimeLog({ source: "browser-handoff-notification", ...errorMessage(error) });
		}
	});
	browserUse = browserHost;
	const apps = new NotchApps({
		directory: join(app.getPath("userData"), "notch-apps"),
		sessions: () => sidecarPool.notchSessions(),
		onChanged: snapshot => {
			for (const win of windowManager.getAllWindows()) {
				if (!win.isDestroyed()) win.webContents.send(NOTCH_APPS_CHANNELS.changed, snapshot);
			}
		},
	});
	notchApps = apps;
	// Load draft storage only on first use; a corrupt draft store must not block Studio startup.
	let pluginStudio: PluginStudio | undefined;
	const getPluginStudio = () => {
		pluginStudio ??= new PluginStudio(join(app.getPath("userData"), "plugin-studio"), snapshot => {
			for (const win of windowManager.getAllWindows()) {
				if (!win.isDestroyed()) win.webContents.send(PLUGIN_STUDIO_CHANNELS.changed, snapshot);
			}
		});
		return pluginStudio;
	};
	const appPluginDrafts = new AppPluginAuthoring(join(app.getPath("userData"), "app-plugin-drafts"), snapshot => {
		for (const win of windowManager.getAllWindows()) {
			if (!win.isDestroyed()) win.webContents.send(APP_PLUGINS_CHANNELS.draftsChanged, snapshot);
		}
	});
	const customize = new NotchCustomizeHost(
		(args, owner, signal) => apps.execute(args, owner, signal),
		(args, signal) => {
			signal.throwIfAborted();
			if (!["list", "read", "save", "example", "rollback"].includes(String(args.action)))
				throw new Error("Plugin authoring tools cannot install, export, import or delete plugins");
			return getPluginStudio().execute(args);
		},
		(args, signal) => appPluginDrafts.execute(args, signal),
	);
	notchCustomize = customize;
	// Finder-launched omp has no terminal, and a sidecar that dies before
	// it can write its own log only speaks through stderr — land the tail
	// in gui-runtime.jsonl so it is readable after the fact.
	const reportSidecarFailure: SidecarOptions["reportFailure"] = report => {
		writeRuntimeLog(
			{
				source: "sidecar-restart",
				message: report.reason,
				details: { attempt: report.attempt, maxAttempts: report.maxAttempts, stderr: report.stderr },
			},
			{ cwd: report.cwd },
		);
	};
	try {
		ensureWisaSettings();
	} catch (error) {
		writeRuntimeLog({ source: "wisa-settings", ...errorMessage(error) });
	}
	// A provider shell for the WISA gateway, seeded once per profile: the
	// onboarding list can offer it before any key exists.
	try {
		ensureWisaProvider();
	} catch (error) {
		// A read-only or malformed models.yml must not block startup.
		writeRuntimeLog({ source: "wisa-provider", ...errorMessage(error) });
	}
	localModels = new LocalModels(
		app.getPath("userData"),
		prefsStore().get("localModelTurbo") === true,
		enabled => prefsStore().set("localModelTurbo", enabled),
		snapshot => {
			for (const win of windowManager.getAllWindows()) {
				if (!win.isDestroyed()) win.webContents.send(LOCAL_MODEL_CHANNELS.changed, snapshot);
			}
		},
		{
			ids: prefsStore().get("localModelFastResponseIds"),
			save: ids => {
				prefsStore().set("localModelFastResponseIds", ids);
				for (const win of windowManager.getAllWindows()) {
					if (!win.isDestroyed()) win.webContents.send(LOCAL_MODEL_CHANNELS.fastResponseChanged, ids);
				}
			},
		},
		{
			value: prefsStore().get("localModelGpu"),
			save: value => prefsStore().set("localModelGpu", value),
		},
	);
	try {
		await localModels.restore();
	} catch (error) {
		writeRuntimeLog({ source: "local-models", ...errorMessage(error) });
	}
	sidecarPool = new SidecarPool((cwd, kind, fresh) => {
		const sidecar = new SidecarManager({
			binaryPath: bundledOmp ?? "",
			packaged: app.isPackaged,
			sourceCli: sourceCli ?? undefined,
			studioConfig,
			cwd,
			kind,
			fresh,
			proxyEnv: resolveProxyEnvForSpawn,
			shellEnv: shellSpawnEnv,
			reportFailure: reportSidecarFailure,
		});
		if (kind === "agent") {
			sidecar.on("events", (events: AgentSessionEvent[]) => {
				for (const event of events) {
					if (event.type !== "message_end") continue;
					const { message } = event;
					if (
						message.role === "assistant" &&
						message.provider === LOCAL_MODEL_PROVIDER &&
						typeof message.model === "string" &&
						message.stopReason !== "error" &&
						message.stopReason !== "aborted"
					) {
						localModels?.retainFastModel(message.model);
					}
				}
			});
		}
		return sidecar;
	});
	// On Windows a spare duplicates a full Core process during cold I/O and memory pressure.
	if (process.platform !== "win32") sidecarPool.warmSpareDelayMs = WARM_SPARE_DELAY_MS;
	sidecarPool.uiResponder = (sidecar, request) => schedulerHost?.answerToolPrompt(sidecar, request) ?? false;
	// Phone access: honor `collab.autoStart` for GUI tabs (the agent only applies
	// it in TUI mode) and answer the phone dialog's per-tab snapshot.
	collabPhone = new CollabPhoneHost(sidecarPool);
	// The one-link phone hub. Spawning from the phone goes through the same
	// `spawnTabForWindow` the renderer uses, so a session started from a phone
	// is an ordinary tab: it appears in the tab strip, in the sidebar, and in
	// the saved layout like any other.
	const phoneCollabHost = collabPhone;
	phoneHub = new PhoneHub({
		pool: sidecarPool,
		collabPhone: { start: (win, tabId) => phoneCollabHost.start(win, tabId) },
		spawn: async (win, cwd) => {
			const result = await spawnTabForWindow(
				{
					sidecarPool,
					sessionIndex,
					fallbackCwd: () => cwd ?? resolveInitialCwd(),
					defaultWorkspace: ensureDefaultWorkspace,
				},
				win,
				{ cwd: cwd ?? ensureDefaultWorkspace() },
			);
			return result?.tabId ?? null;
		},
		// The agent's own relay default, so the hub and the tabs it links to
		// share one relay and one `collab.relayUrl` override applies to both.
		relayUrl: () => process.env.OMP_COLLAB_RELAY_URL ?? "wss://my.omp.sh",
		hubName: () => app.getName(),
	});
	let startupCatalogRequested = false;
	sidecarPool.sidecarLifecycle = {
		ready: tab => {
			if (tab.kind === "agent") {
				const tools = schedulerHost ? [SCHEDULE_TASK_TOOL_DEFINITION, MANAGE_TASKS_TOOL_DEFINITION] : [];
				if (browserHost.register(tab.tabId, tab.sidecar)) tools.push(BROWSER_USE_TOOL);
				if (tab.sidecar.allowsInteractiveHostTools) tools.push(FIND_AGENT_RESOURCES_TOOL, WORKSPACE_PEER_TOOL);
				void customize
					.register(tab.tabId, tab.sidecar, tools.map(stripEmptyEnumValues))
					.catch(error =>
						writeRuntimeLog({ source: "sidecar", message: "set_host_tools failed", details: String(error) }),
					);
			}
			void collabPhone?.ready(tab.tabId, tab.sidecar);
			const { sidecar } = tab;
			const client = sidecar.rpcClient;
			if (!startupCatalogRequested && client) {
				startupCatalogRequested = true;
				// Core owns discovery and pushes completion if it outlives the bounded RPC.
				void client
					.command({ type: "get_providers", forceRefresh: true })
					.then(response => {
						if (!response.success) throw new Error(response.error);
						if (sidecar.rpcClient !== client) return;
						sidecar.emit("modelCatalogUpdate", {
							...(response.data as ProvidersResult),
							type: "model_catalog_update",
						});
					})
					.catch(error => writeRuntimeLog({ source: "model-catalog", ...errorMessage(error) }));
			}
		},
		down: tabId => {
			browserHost.close(tabId);
			customize.close(tabId);
			collabPhone?.down(tabId);
		},
		sessionChanged: tabId => {
			browserHost.reset(tabId);
			customize.reset(tabId);
		},
	};
	sessionIndex = new SessionIndex(undefined, initialCwd);
	const createRunSidecar: RunnerDeps["createSidecar"] = spec =>
		new SidecarManager({
			binaryPath: bundledOmp ?? "",
			packaged: app.isPackaged,
			sourceCli: sourceCli ?? undefined,
			studioConfig,
			cwd: spec.cwd,
			kind: "agent",
			fresh: true,
			runPolicy: spec,
			proxyEnv: resolveProxyEnvForSpawn,
			shellEnv: shellSpawnEnv,
			reportFailure: reportSidecarFailure,
		});
	// Scheduled tasks run in their own sidecars, outside the tab pool: no window,
	// a fresh session, and argv the task's tool policy fixes (plan/23 §3).
	try {
		schedulerHost = new SchedulerHost({
			dbPath: join(app.getPath("userData"), "scheduler.db"),
			createRunSidecar,
			deleteSession: sessionPath => sessionIndex.deleteSession(sessionPath),
			windowManager,
			spawnWindow,
			log: (message, details) => writeRuntimeLog({ source: "scheduler", message, details }),
		});
	} catch (error) {
		// A damaged or newer scheduler.db leaves tasks off; the rest of the app runs.
		writeRuntimeLog({ source: "scheduler", ...errorMessage(error) });
		schedulerHost = null;
	}
	statsClient = new StatsClient();
	// Built-in stats dashboard: boot on the first dashboard/trace request, not
	// for every chat window. The same private bundled binary serves all queries.
	if (bundledOmp) {
		statsServer = new StatsServerManager(bundledOmp);
		statsServer.on("ready", (port: number) => {
			statsClient.port = port;
		});
		statsServer.on("exit", () => {
			statsClient.port = 0;
		});
	}
	logWatcher = new LogWatcher();
	memoryWatcher = new MemoryWatcher();
	customThemesWatcher = new CustomThemesWatcher();

	// Register all handlers and sidecar listeners before loading the renderer.
	registerIpcHandlers({
		sidecarPool,
		sessionIndex,
		statsClient,
		statsRestart: () => statsServer?.ensureReady() ?? "exhausted",
		logWatcher,
		memoryWatcher,
		customThemesWatcher,
		getConversationSearch: () =>
			(conversationSearch ??= new ConversationSearch(
				{ dbPath: join(app.getPath("userData"), "conversation-index.db"), sessionsDir: sessionIndex.sessionsDir },
				error => writeRuntimeLog({ source: "conversation-index", ...errorMessage(error) }),
			)),
		windowManager,
		benchmarkBinaryPath: bundledOmp,
		benchmarkEnv: async () =>
			dropUnsupportedProxies({ ...process.env, ...(await shellSpawnEnv()), ...(await resolveProxyEnvForSpawn()) }),
		proxyWarnings: async () => (await resolveProxy()).dropped,
		spawnWindow,
		initialCwd: resolveInitialCwd,
		schedulerHost,
		createRunSidecar,
		collabPhone,
		phoneHub,
		browserUse: browserHost,
		localModels,
		notchApps: apps,
		notchCustomize: customize,
		getPluginStudio,
	});
	registerAppPluginHost({
		directory: join(app.getPath("userData"), "app-plugins"),
		windows: () => windowManager.getAllWindows(),
		authoring: {
			drafts: appPluginDrafts,
			authorize: (owner, tabId) => {
				const sidecar = sidecarPool.sidecarForTab(owner, tabId);
				if (!sidecar?.allowsInteractiveHostTools)
					throw new Error("Plugin authoring tab is not owned or interactive");
				const current = customize.sessionGuard(tabId);
				return () => sidecarPool.sidecarForTab(owner, tabId) === sidecar && current();
			},
			customize: (tabId, enabled) => customize.setEnabled(tabId, enabled, "app-plugin"),
		},
	});
	schedulerHost?.start();

	// System-wide show/hide (⇧⌘O unless the user changed or turned it off in
	// Settings → Keyboard shortcuts): toggle the focused window, else show the
	// most recent, else spawn one (multi-window decision tree).
	bindWindowToggle(() => {
		const focused = BrowserWindow.getFocusedWindow();
		if (focused && !focused.isDestroyed() && windowManager.recordFor(focused)) {
			if (focused.isVisible() && !focused.isMinimized()) windowManager.hideWindow(focused);
			else windowManager.focusWindowById(focused.webContents.id);
			return;
		}
		const win = windowManager.getTargetWindow();
		if (win) {
			windowManager.focusWindowById(win.webContents.id);
			return;
		}
		spawnWindow();
	});
	sessionIndex.start();
	void logWatcher.prepare();
	memoryWatcher.start();
	void customThemesWatcher.start();
	// /record: renderer getDisplayMedia resolves to the window that asked, so a
	// recording always captures the window the user is looking at (no picker).
	session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
		void desktopCapturer.getSources({ types: ["window"] }).then(
			sources => {
				const contents = request.frame ? webContents.fromFrame(request.frame) : null;
				const owner = contents ? BrowserWindow.fromWebContents(contents) : null;
				const source = sources.find(entry => entry.name === owner?.getTitle()) ?? sources[0];
				callback(source ? { video: source } : {});
			},
			() => callback({}),
		);
	});
	let savedLayouts: PersistedTabLayout[] = [];
	try {
		tabLayoutStore = new TabLayoutStore(join(app.getPath("userData"), "tab-layout.db"));
		const checkpoint = tabLayoutStore.read();
		savedLayouts = checkpoint === undefined ? readLegacyTabLayouts() : sanitizePersistedTabLayouts(checkpoint);
	} catch (error) {
		tabLayoutStore?.close();
		tabLayoutStore = undefined;
		writeRuntimeLog({ source: "tab-layout-restore", ...errorMessage(error) });
		savedLayouts = readLegacyTabLayouts();
	}
	if (savedLayouts.length > 0) ensureDefaultWorkspace();
	// Do not replace the checkpoint with a partial snapshot if startup is interrupted.
	for (const layout of savedLayouts) spawnWindowWithLayout(layout);
	if (windowManager.getAllWindows().length === 0) spawnWindow(explicitStartupCwd);
	else if (explicitStartupCwd) handleOpenPath(explicitStartupCwd, windowManager, spawnWindow);
	persistTabLayouts();
	sidecarPool.onWindowTabsChanged = persistTabLayouts;

	// Tray, menu, deep links, updater
	createTray(windowManager, spawnWindow);
	createMenu(windowManager, spawnWindow);
	setupDeepLinks(windowManager, spawnWindow);
	setupUpdater();
	browserRuntime.startMaintenance();
	// Catalog metadata only. Let the window and its session start first.
	setTimeout(() => localModels?.warmCatalog(), 1500).unref();
});

// macOS Dock clicks restore a retained shell before creating another session.
app.on("activate", () => {
	if (!windowManager) return;
	const win = windowManager.getTargetWindow();
	if (win) windowManager.focusWindowById(win.webContents.id);
	else spawnWindow();
});

// Quit on all windows closed (except macOS)
app.on("window-all-closed", () => {
	if (process.platform !== "darwin") {
		requestQuit();
	}
});

// Cleanup on quit, behind the "sessions are still working" confirmation: ⌘Q
// used to SIGTERM every live agent run without a word.
installQuitGuard(
	() => (sidecarPool ? sidecarPool.tabInventory() : []),
	() => {
		browserUseShutdown = browserUse?.dispose();
		localModels?.dispose();
		notchCustomize?.dispose();
		notchApps?.dispose();
		schedulerHost?.dispose();
		statsServer?.kill();
		sidecarPool?.disposeAll();
		tabLayoutStore?.close();
		tabLayoutStore = undefined;
		sessionIndex?.stop();
		logWatcher?.stop();
		memoryWatcher?.stop();
		customThemesWatcher?.stop();
		conversationSearch?.close();
		destroyTray();
	},
	() => schedulerHost?.scheduler.liveRunCount ?? 0,
);

// Finish any installer cleanup and detach MCP without closing the user's browser.
app.on("will-quit", event => {
	if (!browserUseShutdown) return;
	event.preventDefault();
	void browserUseShutdown.finally(() => {
		browserUseShutdown = undefined;
		// A resolved cleanup promise can run before Electron unwinds will-quit.
		// Resume on the next turn, like the before-quit gate, not reentrantly.
		setImmediate(() => app.quit());
	});
});
