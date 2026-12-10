import {
	Command,
	Database,
	FileDiff,
	FolderOpen,
	Gauge,
	GitBranch,
	GitBranchPlus,
	Info,
	MoreHorizontal,
	PanelLeft,
	PanelRight,
	ScrollText,
	Share2,
	SquareTerminal,
	Wrench,
} from "lucide-react";
import { type ReactNode, useState, useSyncExternalStore } from "react";
import { cx } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { formatShortcut, shortcutTitle } from "../../lib/keymap";
import { isRecording, subscribeRecording, toggleRecording } from "../../lib/recording";
import { useSessionStore } from "../../stores/session";
import { useActiveTabKind, useTabsStore } from "../../stores/tabs";
import { useEffectiveKeymapOverrides, useUiStore } from "../../stores/ui";
import { ContextMenu, type ContextMenuAnchor, type ContextMenuItem } from "../common/ContextMenu";
import { LiquidGlassLayer } from "../common/LiquidGlassLayer";
import { WorkspaceDialog } from "../dialogs/WorkspaceDialog";
import { BrowserStatusButton } from "./BrowserStatusButton";
import { NotificationBell } from "./NotificationBell";
import "./TitleBar.css";

/**
 * Native desktop toolbar. Session controls stay here; model and execution
 * controls live beside the composer where they affect the next message.
 */
export function TitleBar({ children }: { children?: ReactNode }) {
	const t = useT();
	const shortcuts = useEffectiveKeymapOverrides();
	const worktreeShortcut = formatShortcut("tab.newWorktree", shortcuts);
	const isStreaming = useSessionStore(s => s.isStreaming);
	const recording = useSyncExternalStore(subscribeRecording, isRecording);
	const isChat = useActiveTabKind() === "chat";
	const activeTabId = useTabsStore(s => s.activeTabId);
	const split = useTabsStore(s => s.split !== null);
	const panelVisible = useUiStore(s => s.panelVisible && s.panelOwnerTabId === activeTabId);
	const openPanel = useUiStore(s => s.openPanel);
	const panelLabel = t("titlebar.togglePanel");

	const sidebarVisible = useUiStore(s => s.sidebarVisible);
	const toggleSidebar = useUiStore(s => s.toggleSidebar);
	const openCommandPalette = useUiStore(s => s.openCommandPalette);
	const openUsage = useUiStore(s => s.openUsage);
	const openStatsDashboard = useUiStore(s => s.openStatsDashboard);
	const openImportDialog = useUiStore(s => s.openImportDialog);
	const openWorktreeDialog = useUiStore(s => s.openWorktreeDialog);
	const openContextReport = useUiStore(s => s.openContextReport);
	const openActiveTools = useUiStore(s => s.openActiveTools);
	const openShareSession = useUiStore(s => s.openShareSession);
	const openSessionInfo = useUiStore(s => s.openSessionInfo);
	const openBranchPicker = useUiStore(s => s.openBranchPicker);
	const openSessionTree = useUiStore(s => s.openSessionTree);
	const openLogs = useUiStore(s => s.openLogs);
	const openRenameDialog = useUiStore(s => s.openRenameDialog);
	const [workspaceOpen, setWorkspaceOpen] = useState(false);
	const [menu, setMenu] = useState<ContextMenuAnchor | null>(null);
	const iconButton =
		"omp-titlebar-icon no-drag omp-pressable flex w-7 shrink-0 items-center justify-center rounded-md text-[var(--omp-muted)] hover:bg-[var(--omp-selected-bg)] hover:text-[var(--omp-text)]";
	const toggleMenu = (trigger: HTMLButtonElement) => {
		const { left, bottom } = trigger.getBoundingClientRect();
		const anchor = { x: left, y: bottom + 4 };
		setMenu(current => (current ? null : anchor));
	};
	const menuItems = (): ContextMenuItem[] => [
		{
			id: "files",
			label: t("panel.tabs.files"),
			icon: FolderOpen,
			onSelect: () => useUiStore.getState().setPanelTab("files"),
		},
		...(!isChat
			? [
					{
						id: "changes",
						label: t("panel.tabs.diff"),
						icon: FileDiff,
						onSelect: () => useUiStore.getState().setPanelTab("diff"),
					},
					{
						id: "terminal",
						label: t("panel.tabs.terminal"),
						icon: SquareTerminal,
						onSelect: () => useUiStore.getState().setPanelTab("terminal"),
					},
				]
			: []),
		{
			id: "workspace",
			label: t("titlebar.openProject"),
			icon: FolderOpen,
			disabled: isStreaming,
			disabledReason: isStreaming ? t("titlebar.abortHint") : undefined,
			onSelect: () => setWorkspaceOpen(true),
		},
		{
			id: "worktree",
			label: t("tabs.new.worktree"),
			icon: GitBranchPlus,
			hint: worktreeShortcut || undefined,
			onSelect: openWorktreeDialog,
		},
		{
			id: "rename",
			label: t("cmd.rename"),
			description: t("cmd.rename.desc"),
			onSelect: openRenameDialog,
		},
		{
			id: "import",
			label: t("cmd.import"),
			description: t("cmd.import.desc"),
			icon: FolderOpen,
			onSelect: openImportDialog,
		},
		{
			id: "branch",
			label: t("cmd.branch"),
			description: t("cmd.branch.desc"),
			icon: GitBranch,
			onSelect: openBranchPicker,
		},
		{
			id: "tree",
			label: t("cmd.tree"),
			description: t("cmd.tree.desc"),
			disabled: isChat,
			icon: GitBranch,
			onSelect: openSessionTree,
		},
		{
			id: "session-info",
			label: t("cmd.session"),
			description: t("cmd.session.desc"),
			icon: Info,
			onSelect: openSessionInfo,
		},
		{
			id: "share",
			label: t("cmd.share"),
			description: t("cmd.share.desc"),
			icon: Share2,
			onSelect: openShareSession,
		},
		{
			id: "context",
			label: t("cmd.context"),
			description: t("cmd.context.desc"),
			icon: Gauge,
			onSelect: openContextReport,
		},
		{
			id: "tools",
			label: t("cmd.tools"),
			description: t("cmd.tools.desc"),
			icon: Wrench,
			onSelect: openActiveTools,
		},
		{
			id: "usage",
			label: t("cmd.usage"),
			description: t("cmd.usage.desc"),
			icon: Gauge,
			onSelect: openUsage,
		},
		{
			id: "stats",
			label: t("cmd.stats"),
			description: t("cmd.stats.desc"),
			icon: Database,
			onSelect: openStatsDashboard,
		},
		{
			id: "logs",
			label: t("cmd.logs"),
			description: t("cmd.logs.desc"),
			icon: ScrollText,
			onSelect: openLogs,
		},
	];

	return (
		<header className="omp-titlebar drag-region flex min-w-0 shrink-0 items-center">
			<LiquidGlassLayer />
			{!sidebarVisible && (
				<>
					<button
						type="button"
						data-tour="navigation-toggle"
						aria-label={t("titlebar.toggleSidebar")}
						onClick={toggleSidebar}
						title={shortcutTitle(t("titlebar.toggleSidebar"), "sidebar.toggle", shortcuts)}
						className={iconButton}
					>
						<PanelLeft aria-hidden="true" size={18} />
					</button>
					<button
						type="button"
						aria-label={t("titlebar.commands")}
						title={shortcutTitle(t("titlebar.commands"), "palette", shortcuts)}
						onClick={openCommandPalette}
						className={iconButton}
					>
						<Command aria-hidden="true" size={16} />
					</button>
				</>
			)}
			{recording && (
				<button
					type="button"
					className="no-drag flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-[var(--omp-error)] px-2 py-1 text-omp-xs font-semibold text-[var(--omp-error)]"
					title={t("record.stopHint")}
					onClick={() => void toggleRecording()}
				>
					<span className="omp-rec-dot inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--omp-error)]" />
					{t("record.badge")}
				</button>
			)}

			<div className="flex min-w-0 flex-1">{children}</div>

			{!split && (
				<button
					type="button"
					aria-label={panelLabel}
					aria-expanded={panelVisible}
					onClick={openPanel}
					title={shortcutTitle(panelLabel, "panel.toggle", shortcuts)}
					className={cx(
						iconButton,
						"omp-review-toggle aria-expanded:bg-(--omp-selected-bg) aria-expanded:text-(--omp-text)",
					)}
				>
					<PanelRight aria-hidden="true" size={17} />
				</button>
			)}
			<BrowserStatusButton />
			<NotificationBell className={iconButton} />
			<button
				type="button"
				aria-label={t("titlebar.actions")}
				aria-expanded={menu !== null}
				aria-haspopup="menu"
				title={t("titlebar.actions")}
				onPointerDown={event => {
					if (menu) event.stopPropagation();
				}}
				onClick={event => toggleMenu(event.currentTarget)}
				className={iconButton}
			>
				<MoreHorizontal aria-hidden="true" size={17} />
			</button>
			{menu && (
				<ContextMenu
					x={menu.x}
					y={menu.y}
					onClose={() => setMenu(null)}
					items={menuItems().map(item => ({
						...item,
						onSelect: () => {
							setMenu(null);
							item.onSelect();
						},
					}))}
				/>
			)}
			{workspaceOpen && <WorkspaceDialog open onClose={() => setWorkspaceOpen(false)} />}
		</header>
	);
}
