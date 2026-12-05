import {
	Command,
	Database,
	FolderOpen,
	Gauge,
	GitBranch,
	GitBranchPlus,
	Info,
	Menu,
	MoreHorizontal,
	PanelLeft,
	ScrollText,
	Share2,
	Wrench,
} from "lucide-react";
import { memo, useMemo, useState, useSyncExternalStore } from "react";
import type { SessionStats } from "../../../shared/rpc-types";
import { useSessionStats } from "../../hooks/use-session-stats";
import { cx, formatCost, formatDuration, formatPercent, formatTokens } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { formatShortcut } from "../../lib/keymap";
import { useNowTick } from "../../lib/now-tick";
import { isRecording, subscribeRecording, toggleRecording } from "../../lib/recording";
import { headerHasAppMenu } from "../../lib/window-chrome";
import { useMessagesStore } from "../../stores/messages";
import { useSessionStore } from "../../stores/session";
import { useActiveTabKind } from "../../stores/tabs";
import { useToolsStore } from "../../stores/tools";
import { useEffectiveKeymapOverrides, useUiStore } from "../../stores/ui";
import { ContextMenu, type ContextMenuAnchor, type ContextMenuItem } from "../common/ContextMenu";
import { WorkspaceDialog } from "../dialogs/WorkspaceDialog";
import { BrowserStatusButton } from "./BrowserStatusButton";
import { NotificationBell } from "./NotificationBell";
import { createToolTimingSelector, prepareSessionExecutionDuration, sessionCacheUsage } from "./session-metrics";

/**
 * Native desktop toolbar. Session controls stay here; model and execution
 * controls live beside the composer where they affect the next message.
 */
export function TitleBar() {
	const t = useT();
	const shortcuts = useEffectiveKeymapOverrides();
	const worktreeShortcut = formatShortcut("tab.newWorktree", shortcuts);
	const isStreaming = useSessionStore(s => s.isStreaming);
	const recording = useSyncExternalStore(subscribeRecording, isRecording);
	const isChat = useActiveTabKind() === "chat";

	const planModeEnabled = useSessionStore(s => s.planModeEnabled);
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
	const [actionsMenu, setActionsMenu] = useState<ContextMenuAnchor | null>(null);
	const visibleStats = useSessionStats();
	const iconButton =
		"no-drag omp-pressable flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--omp-muted)] hover:bg-[var(--omp-selected-bg)] hover:text-[var(--omp-text)]";
	const actionMenuItems = (): ContextMenuItem[] => [
		{
			id: "workspace",
			label: t("titlebar.openProject"),
			icon: FolderOpen,
			disabled: isStreaming,
			disabledReason: isStreaming ? t("titlebar.abortHint") : undefined,
			onSelect: () => {
				setActionsMenu(null);
				setWorkspaceOpen(true);
			},
		},
		{
			id: "rename",
			label: t("cmd.rename"),
			description: t("cmd.rename.desc"),
			onSelect: () => {
				setActionsMenu(null);
				openRenameDialog();
			},
		},
		{
			id: "import",
			label: t("cmd.import"),
			description: t("cmd.import.desc"),
			icon: FolderOpen,
			onSelect: () => {
				setActionsMenu(null);
				openImportDialog();
			},
		},
		{
			id: "branch",
			label: t("cmd.branch"),
			description: t("cmd.branch.desc"),
			icon: GitBranch,
			onSelect: () => {
				setActionsMenu(null);
				openBranchPicker();
			},
		},
		{
			id: "tree",
			label: t("cmd.tree"),
			description: t("cmd.tree.desc"),
			disabled: isChat,
			icon: GitBranch,
			onSelect: () => {
				setActionsMenu(null);
				openSessionTree();
			},
		},
		{
			id: "session-info",
			label: t("cmd.session"),
			description: t("cmd.session.desc"),
			icon: Info,
			onSelect: () => {
				setActionsMenu(null);
				openSessionInfo();
			},
		},
		{
			id: "share",
			label: t("cmd.share"),
			description: t("cmd.share.desc"),
			icon: Share2,
			onSelect: () => {
				setActionsMenu(null);
				openShareSession();
			},
		},
		{
			id: "context",
			label: t("cmd.context"),
			description: t("cmd.context.desc"),
			icon: Gauge,
			onSelect: () => {
				setActionsMenu(null);
				openContextReport();
			},
		},
		{
			id: "tools",
			label: t("cmd.tools"),
			description: t("cmd.tools.desc"),
			icon: Wrench,
			onSelect: () => {
				setActionsMenu(null);
				openActiveTools();
			},
		},
		{
			id: "usage",
			label: t("cmd.usage"),
			description: t("cmd.usage.desc"),
			icon: Gauge,
			onSelect: () => {
				setActionsMenu(null);
				openUsage();
			},
		},
		{
			id: "stats",
			label: t("cmd.stats"),
			description: t("cmd.stats.desc"),
			icon: Database,
			onSelect: () => {
				setActionsMenu(null);
				openStatsDashboard();
			},
		},
		{
			id: "logs",
			label: t("cmd.logs"),
			description: t("cmd.logs.desc"),
			icon: ScrollText,
			onSelect: () => {
				setActionsMenu(null);
				openLogs();
			},
		},
	];

	return (
		<header className="omp-titlebar drag-region flex h-12 min-w-0 shrink-0 items-center gap-1 overflow-hidden bg-[var(--omp-titlebar-bg)] px-2.5">
			{headerHasAppMenu() && (
				<button
					type="button"
					aria-label={t("titlebar.appMenu")}
					onClick={event => {
						const { left, bottom } = event.currentTarget.getBoundingClientRect();
						window.omp.windowChrome.showAppMenu({ x: left, y: bottom });
					}}
					title={t("titlebar.appMenu")}
					className={iconButton}
				>
					<Menu size={18} />
				</button>
			)}
			<button
				type="button"
				data-tour="navigation-toggle"
				aria-label={t("titlebar.toggleSidebar")}
				onClick={toggleSidebar}
				title={t("titlebar.toggleSidebar")}
				className={iconButton}
			>
				<PanelLeft size={18} className={cx(sidebarVisible && "text-[var(--omp-text)]")} />
			</button>
			{/* The sidebar carries the labelled Command Center entry; this shortcut
			    only stands in for it while the sidebar is hidden. */}
			{!sidebarVisible && (
				<button
					type="button"
					aria-label={t("titlebar.commands")}
					title={t("titlebar.commands")}
					onClick={openCommandPalette}
					className={iconButton}
				>
					<Command aria-hidden="true" size={16} />
				</button>
			)}

			{planModeEnabled && (
				<span
					className="no-drag shrink-0 rounded-full border border-[var(--omp-border-accent)] bg-[var(--omp-accent-dim)] px-2 py-1 text-omp-xs font-semibold text-[var(--omp-accent)]"
					title={t("titlebar.planMode")}
				>
					{t("titlebar.plan")}
				</span>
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

			<div className="flex-1" />

			<SessionMetrics stats={visibleStats} />
			<button
				type="button"
				aria-label={t("tabs.new.worktree")}
				title={`${t("tabs.new.worktreeHint")}${worktreeShortcut ? ` (${worktreeShortcut})` : ""}`}
				onClick={() => openWorktreeDialog()}
				className={iconButton}
			>
				<GitBranchPlus aria-hidden="true" size={17} />
			</button>
			<BrowserStatusButton />
			<NotificationBell className={iconButton} />
			<button
				type="button"
				aria-label={t("titlebar.actions")}
				aria-expanded={actionsMenu !== null}
				aria-haspopup="menu"
				title={t("titlebar.actions")}
				onClick={event => {
					const rect = event.currentTarget.getBoundingClientRect();
					setActionsMenu({
						x: Number.isFinite(rect.left) ? rect.left : 8,
						y: (Number.isFinite(rect.bottom) ? rect.bottom : 40) + 4,
					});
				}}
				className={iconButton}
			>
				<MoreHorizontal aria-hidden="true" size={17} />
			</button>
			{actionsMenu && (
				<ContextMenu
					x={actionsMenu.x}
					y={actionsMenu.y}
					onClose={() => setActionsMenu(null)}
					items={actionMenuItems()}
				/>
			)}
			<WorkspaceDialog open={workspaceOpen} onClose={() => setWorkspaceOpen(false)} />
		</header>
	);
}

// The clock and streaming metadata belong to the readout, not the toolbar shell.
const SessionMetrics = memo(function SessionMetrics({ stats }: { stats: SessionStats | null }) {
	const t = useT();
	const isStreaming = useSessionStore(s => s.isStreaming);
	const advisorCost = useSessionStore(s => s.advisorStatus?.cost ?? 0);
	const awaitingModelSince = useSessionStore(s => s.awaitingModelSince);
	const messages = useMessagesStore(s => s.messages);
	const streamingTimestamp = useMessagesStore(s => s.streamingMessage?.timestamp);
	const selectToolTimings = useMemo(createToolTimingSelector, []);
	const tools = useToolsStore(selectToolTimings);
	const now = useNowTick(isStreaming);
	const executionDurationAt = useMemo(
		() =>
			prepareSessionExecutionDuration({
				messages,
				streamingMessage:
					streamingTimestamp === undefined ? null : { role: "assistant", timestamp: streamingTimestamp },
				tools,
				awaitingModelSince,
				isStreaming,
			}),
		[messages, streamingTimestamp, tools, awaitingModelSince, isStreaming],
	);
	const executionDuration = executionDurationAt(now);
	const cache = sessionCacheUsage(stats);
	const cacheWriteDetail =
		cache?.write != null
			? `${formatPercent(cache.writePercent, 1)} · ${formatTokens(cache.write)}`
			: cache?.readPercent != null
				? t("metrics.cacheWriteUnconfirmed")
				: "-";
	const usedTokens = stats ? (stats.history?.totalTokens ?? stats.tokens.total) : 0;
	const usedCost = stats?.spend ? stats.spend.own + stats.spend.subagents : (stats?.history?.cost ?? stats?.cost ?? 0);
	const metricParts = [
		usedTokens > 0 ? t("titlebar.metric.tokensShort", { count: formatTokens(usedTokens) }) : null,
		usedTokens === 0 && usedCost > 0 ? formatCost(usedCost, 4) : null,
		executionDuration > 0 ? formatDuration(executionDuration) : null,
		cache && (cache.readPercent !== null || cache.writePercent !== null)
			? t("titlebar.metric.cacheShort", {
					read: formatPercent(cache.readPercent, 0),
					write: formatPercent(cache.writePercent, 0),
				})
			: null,
	].filter((part): part is string => part !== null);
	const metricsTitle = [
		`${t(stats?.history ? "titlebar.metric.historyTokens" : "titlebar.metric.tokens")}: ${stats ? formatTokens(usedTokens) : "-"}`,
		`${t(stats?.history && !stats.spend ? "titlebar.metric.historyCost" : "titlebar.metric.cost")}: ${stats ? formatCost(usedCost, 4) : "-"}`,
		advisorCost > 0 ? `${t("advisor.badge.cost")}: ${formatCost(advisorCost, 4)}` : null,
		`${t("metrics.cacheRead")}: ${formatPercent(cache?.readPercent, 1)} · ${cache ? formatTokens(cache.read) : "-"}`,
		`${t("metrics.cacheWrite")}: ${cacheWriteDetail}`,
		t("metrics.cacheBasis"),
		`${t("titlebar.metric.duration")}: ${formatDuration(executionDuration)}`,
	]
		.filter((line): line is string => line !== null)
		.join("\n");
	// Cache shares stay visible; the tooltip explains scope and token counts.
	return metricParts.length > 0 ? (
		<span
			className="omp-session-metrics no-drag flex shrink-0 items-center gap-1.5 px-1.5 text-omp-sm tabular-nums text-[var(--omp-dim)]"
			title={metricsTitle}
		>
			{metricParts.map((part, index) => (
				<span className="flex items-center gap-1.5" key={part}>
					{index > 0 && <span aria-hidden="true">-</span>}
					{part}
				</span>
			))}
		</span>
	) : null;
});
