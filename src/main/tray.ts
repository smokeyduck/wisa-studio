/**
 * System tray with a rich quick-access menu: provider quotas, live config info
 * (model / thinking / fast / approval), usage + token consumption, workspace
 * jumping, quick-start
 * and quick-config actions, and a language toggle. The renderer pushes a
 * TrayState snapshot on every relevant change; main installs a new native menu
 * only when a visible label actually changes, and never while one is open.
 * Actions route back to the renderer via MENU_ACTION (it owns the RPC + i18n +
 * UI stores).
 */

import { app, Menu, nativeImage, nativeTheme, Tray } from "electron";
import {
	IPC_EVENTS,
	type MenuAction,
	type MenuActionPayload,
	type TrayQuota,
	type TrayState,
} from "../shared/ipc-types";
import { languageDetails } from "../shared/languages";
import { fullestWindow, quotaLevel, remainingQuotaFraction, splitQuotaRows } from "../shared/quotas";
import { isQuitting } from "./app-quit";
import { getMainLanguage } from "./i18n";
import { encodePng, type Rgba, ringPixels } from "./quota-icon";
import { writeRuntimeLog } from "./runtime-log";
import {
	approvalLabel,
	formatTokens,
	menuSignature,
	moreQuotasLabel,
	QUOTA_ROWS_SHOWN,
	quotaLimitLabel,
	quotaRowLabel,
	quotaUpdatedLabel,
	type TrayLang,
	t,
	trayTooltip,
} from "./tray-labels";
import { TRAY_MARK_PNG_BASE64 } from "./tray-mark";
import type { SpawnWindow, WindowManager } from "./window";

let tray: Tray | null = null;
let windowManagerRef: WindowManager | null = null;
let spawnWindowRef: SpawnWindow | null = null;
let trayState: TrayState | null = null;
/** Label set the currently installed native menu renders, and whether it is open. */
let installedSignature: string | null = null;
let menuIsOpen = false;
let tooltip = "WISA";

function buildIcon(): Electron.NativeImage {
	// macOS status items are template images: the system applies the correct
	// foreground color for light/dark and selected menu-bar states. The mark is
	// the WISA ribbon (from the same artwork as the app icon), pre-rendered to a
	// 36px white-on-transparent PNG by `bun run gen:icons`. The run status is
	// text (tooltip + menu header); painting it here would turn the app mark
	// into a large, visually noisy traffic-light dot.
	const image = nativeImage.createFromBuffer(Buffer.from(TRAY_MARK_PNG_BASE64, "base64"), { scaleFactor: 2 });
	image.setTemplateImage(true);
	return image;
}

/** Ring colors: the Usage window's success, warning and error tones for the menu's appearance. */
const QUOTA_COLORS: Record<"light" | "dark", Record<"ok" | "warning" | "critical" | "track", Rgba>> = {
	light: {
		ok: [0x1a, 0x7f, 0x45, 1],
		warning: [0x8a, 0x5a, 0x00, 1],
		critical: [0xc0, 0x39, 0x2b, 1],
		track: [0, 0, 0, 0.16],
	},
	dark: {
		ok: [0x6f, 0xcf, 0x97, 1],
		warning: [0xe8, 0xb7, 0x5f, 1],
		critical: [0xf3, 0x8b, 0x82, 1],
		track: [0xff, 0xff, 0xff, 0.24],
	},
};

/** The row's ring at 16 pt (32 px for Retina), showing its fullest window. */
function quotaIcon(quota: TrayQuota): Electron.NativeImage | undefined {
	const window = fullestWindow(quota);
	if (!window) return undefined;
	const colors = QUOTA_COLORS[nativeTheme.shouldUseDarkColors ? "dark" : "light"];
	const size = 32;
	const remaining = remainingQuotaFraction(window.fraction, window.exhausted);
	const png = encodePng(size, size, ringPixels(size, remaining, colors[quotaLevel(window)], colors.track));
	return nativeImage.createFromBuffer(png, { scaleFactor: 2 });
}

/**
 * A row per provider account: each window's remaining share, a ring for the fullest
 * one, and a submenu listing every limit with its reset time (#28). Past five
 * rows, the ones nearest their limit stay on top and the rest sit under
 * "More quotas".
 */
function quotaItems(
	windowManager: WindowManager,
	state: TrayState,
	lang: TrayLang,
): Electron.MenuItemConstructorOptions[] {
	const now = Date.now();
	const row = (quota: TrayQuota): Electron.MenuItemConstructorOptions => ({
		label: quotaRowLabel(quota, lang),
		icon: quotaIcon(quota),
		submenu: [
			...quota.windows.flatMap(window =>
				window.limits.map(limit => ({ label: quotaLimitLabel(lang, limit, now), enabled: false })),
			),
			{ type: "separator" as const },
			{ label: quotaUpdatedLabel(lang, state.quotasAt, now), enabled: false },
			{ label: t(lang, "usageStats"), click: () => send(windowManager, "open-usage") },
		],
	});
	const { top, more } = splitQuotaRows(state.quotas, QUOTA_ROWS_SHOWN);
	const items = top.map(row);
	if (more.length > 0) items.push({ label: moreQuotasLabel(lang, more.length), submenu: more.map(row) });
	return items;
}

function send(windowManager: WindowManager, action: MenuAction, payload?: MenuActionPayload): void {
	const win = windowManager.getTargetWindow();
	if (win) {
		windowManager.focusWindowById(win.webContents.id);
		win.webContents.send(IPC_EVENTS.MENU_ACTION, { action, ...payload });
		return;
	}
	// All windows closed (macOS keep-running): create one and deliver the
	// action once the renderer is up instead of dropping it.
	const created = spawnWindowRef?.();
	if (!created) return;
	created.once("ready-to-show", () => {
		if (!created.isDestroyed()) {
			created.webContents.send(IPC_EVENTS.MENU_ACTION, { action, ...payload });
		}
	});
}

function buildContextMenu(windowManager: WindowManager, state: TrayState | null): Electron.Menu {
	const lang: TrayLang = state?.language ?? getMainLanguage();
	const template: Electron.MenuItemConstructorOptions[] = [];

	// Header: app + current project + the aggregate run status. This is where
	// status surfaces — the icon is a static template mark by design.
	template.push({ label: trayTooltip(state), enabled: false }, { type: "separator" });

	// Provider quotas first: the figure most often wanted without opening a window.
	if (state && state.quotas.length > 0)
		template.push(...quotaItems(windowManager, state, lang), { type: "separator" });

	// Read-only model, thinking, approval, and Fast when supported.
	if (state) {
		const model = state.modelId || t(lang, "noModel");
		template.push({ label: `${model} - ${t(lang, "thinking")} ${state.thinkingLevel}`, enabled: false });
		const approval = `${t(lang, "approval")}: ${approvalLabel(lang, state.approvalMode)}`;
		template.push({ label: approval, enabled: false });
		if (state.fastMode !== null) {
			template.push({ label: t(lang, "fastMode"), type: "checkbox", checked: state.fastMode, enabled: false });
		}
		// Usage / token consumption (read-only). The percent is absent — never 0 —
		// for a model whose context window Core does not know.
		if (state.contextPercent !== null || state.contextTokens !== null) {
			const share = state.contextPercent === null ? "-" : `${Math.round(state.contextPercent)}%`;
			const tokens =
				state.contextTokens !== null ? ` - ${formatTokens(state.contextTokens)} ${t(lang, "tokens")}` : "";
			template.push({
				label: `${t(lang, "context")}: ${share}${tokens}`,
				enabled: false,
			});
		}
		template.push({ type: "separator" });
	}

	// Usage stats window.
	template.push(
		{ label: t(lang, "usageStats"), click: () => send(windowManager, "open-usage") },
		{ type: "separator" },
	);

	// Workspace jumping.
	const workspaceItems: Electron.MenuItemConstructorOptions[] = (state?.workspaces ?? []).map(ws => ({
		label: ws.name,
		type: "checkbox",
		checked: ws.current,
		enabled: !ws.current,
		click: () => send(windowManager, "switch-project", { cwd: ws.cwd }),
	}));
	if (workspaceItems.length > 0) workspaceItems.push({ type: "separator" });
	workspaceItems.push({ label: t(lang, "addWorkspace"), click: () => send(windowManager, "open-project") });
	template.push({ label: t(lang, "workspaces"), submenu: workspaceItems });

	// Quick start.
	template.push({
		label: t(lang, "quickStart"),
		submenu: [
			{ label: t(lang, "newSession"), click: () => send(windowManager, "new-session") },
			{ label: t(lang, "openProject"), click: () => send(windowManager, "open-project") },
			{ label: t(lang, "handoff"), click: () => send(windowManager, "handoff") },
		],
	});

	// Quick config: fast toggle, thinking cycle, approval radios, language.
	template.push({
		label: t(lang, "quickConfig"),
		submenu: [
			...(state && state.fastMode !== null
				? [
						{
							label: t(lang, "fastMode"),
							type: "checkbox" as const,
							checked: state.fastMode,
							click: () => send(windowManager, "toggle-fast"),
						},
					]
				: []),
			{
				label: `${t(lang, "thinking")}: ${state?.thinkingLevel ?? "off"}`,
				click: () => send(windowManager, "cycle-thinking"),
			},
			{
				label: t(lang, "approval"),
				submenu: (["yolo", "write", "always-ask", "always-ask-cached"] as const).map(mode => ({
					label: approvalLabel(lang, mode),
					type: "radio" as const,
					checked: state?.approvalMode === mode,
					click: () => send(windowManager, "set-approval", { approvalMode: mode }),
				})),
			},
			{
				label: `${t(lang, "language")}: ${languageDetails(lang).name}`,
				click: () => send(windowManager, "toggle-language"),
			},
		],
	});

	template.push({ type: "separator" });

	// Show / Hide + Quit. Targets the focused window, not the first-created one,
	// so the toggle acts on the window the user is looking at.
	template.push(
		{
			label: t(lang, "showHide"),
			click: () => {
				const win = windowManager.getTargetWindow();
				if (win?.isVisible() && !win.isMinimized()) windowManager.hideWindow(win);
				else if (win) windowManager.focusWindowById(win.webContents.id);
				else spawnWindowRef?.();
			},
		},
		{ type: "separator" },
		{ label: t(lang, "quit"), click: () => app.quit() },
	);

	return Menu.buildFromTemplate(template);
}

/**
 * Install a menu built from the current snapshot. The instance remembers whether
 * the user has it open: a push that lands mid-open is recorded but not installed
 * (replacing the menu underneath dismisses it), and flushes when it closes.
 */
function installMenu(): void {
	if (!tray || !windowManagerRef) return;
	const state = trayState;
	installedSignature = state ? menuSignature(state) : null;
	const menu = buildContextMenu(windowManagerRef, state);
	menu.on("menu-will-show", () => {
		menuIsOpen = true;
	});
	menu.on("menu-will-close", () => {
		menuIsOpen = false;
		if (trayState && menuSignature(trayState) !== installedSignature) installMenu();
	});
	tray.setContextMenu(menu);
}

/** Quota rings are drawn for the menu's light or dark appearance. */
function onAppearanceChange(): void {
	if (!menuIsOpen) installMenu();
}

export function createTray(windowManager: WindowManager, spawnWindow: SpawnWindow): Tray | null {
	windowManagerRef = windowManager;
	spawnWindowRef = spawnWindow;
	windowManager.setBackgroundRestoreAvailable(() => tray !== null && !tray.isDestroyed());
	try {
		tray = new Tray(buildIcon());
		tray.setToolTip(trayTooltip(null));
		installMenu();
		nativeTheme.on("updated", onAppearanceChange);
		tray.on("click", () => {
			const win = windowManager.getTargetWindow();
			if (win) windowManager.focusWindowById(win.webContents.id);
			else spawnWindowRef?.();
		});
		return tray;
	} catch (error) {
		destroyTray();
		writeRuntimeLog({
			source: "tray",
			message:
				"System tray could not start. Windows will stay open on Close unless the macOS Dock is available. Enable your desktop's tray/status notifier support, or use Quit to exit WISA.",
			details: String(error),
		});
		return null;
	}
}

/**
 * Renderer pushed a fresh snapshot. Hover text tracks the status; the native
 * menu is rebuilt only when a label a user can read actually changed, so the
 * per-append session refresh stops swapping menus.
 */
export function setTrayState(state: TrayState): void {
	trayState = state;
	const nextTooltip = trayTooltip(state);
	if (nextTooltip !== tooltip && tray) {
		tooltip = nextTooltip;
		tray.setToolTip(nextTooltip);
	}
	if (menuIsOpen || menuSignature(state) === installedSignature) return;
	installMenu();
}

export function destroyTray(): void {
	nativeTheme.off("updated", onAppearanceChange);
	tray?.destroy();
	if (!isQuitting() && windowManagerRef) {
		for (const win of windowManagerRef.getAllWindows()) {
			if (!win.isVisible()) windowManagerRef.focusWindowById(win.webContents.id);
		}
	}
	tray = null;
	windowManagerRef = null;
	spawnWindowRef = null;
	trayState = null;
	installedSignature = null;
	menuIsOpen = false;
	tooltip = "omp";
}
