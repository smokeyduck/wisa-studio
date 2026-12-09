import {
	AppWindow,
	BarChart3,
	Blocks,
	BookOpen,
	Bot,
	Brain,
	CalendarClock,
	Coins,
	GitPullRequest,
	LayoutGrid,
	LayoutTemplate,
	type LucideIcon,
	Pin,
	PinOff,
	Puzzle,
	ScanSearch,
	ShieldCheck,
	TextSearch,
} from "lucide-react";
import { useMemo } from "react";
import { cx } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { compileKeymap, formatKeybinding, KEYMAP_ACTIONS } from "../../lib/keymap";
import { useAppPluginsStore } from "../../stores/app-plugins";
import { useSchedulerStore } from "../../stores/scheduler";
import { useSidebarPrefs } from "../../stores/sidebar-prefs";
import { usePendingSkillReviews } from "../../stores/skill-review";
import { useTabsStore } from "../../stores/tabs";
import { activeWorkspacePage, useEffectiveKeymapOverrides, useUiStore, type WorkspacePageId } from "../../stores/ui";
import { Modal } from "../common/Modal";
import { useUnreadNoticeCount } from "./NotificationBell";
import "./tool-index.css";

interface NavigationItem {
	id: string;
	page?: WorkspacePageId;
	active?: boolean;
	icon: LucideIcon;
	label: string;
	title?: string;
	shortcut?: string;
	/** Count of things waiting for the person (e.g. learned skills to review). */
	badge?: number;
	/** Something finished that the user has not looked at yet. */
	unread?: boolean;
	onClick: () => void;
}

function useToolNavigation() {
	const t = useT();
	const keymapOverrides = useEffectiveKeymapOverrides();
	const workspacePage = useUiStore(activeWorkspacePage);
	const appPlugins = useAppPluginsStore(state => state.plugins);
	const appPluginManager = useAppPluginsStore(state => state.manager);
	const appPluginSelection = useAppPluginsStore(state => state.selection);
	const activeTabId = useTabsStore(state => state.activeTabId);
	const pinnedNav = useSidebarPrefs(state => state.pinnedNav);
	const pendingSkillReviews = usePendingSkillReviews();
	const pendingTaskReviews = useSchedulerStore(state => state.snapshot?.reviewCount ?? 0);
	const unreadNotices = useUnreadNoticeCount();
	// The chords bound to each action, as the user configured them (none when turned off).
	const actionChords = useMemo(() => {
		const chords = new Map<string, string[]>();
		for (const [chord, action] of compileKeymap(KEYMAP_ACTIONS, keymapOverrides)) {
			chords.set(action, [...(chords.get(action) ?? []), formatKeybinding(chord)]);
		}
		return chords;
	}, [keymapOverrides]);
	const libraryNavigation: NavigationItem[] = [
		{
			id: "memory",
			page: "memoryOpen",
			icon: Brain,
			label: t("titlebar.memory"),
			title:
				pendingSkillReviews > 0
					? t("titlebar.memoryReview", {
							count: pendingSkillReviews,
							plural: pendingSkillReviews === 1 ? "" : "s",
						})
					: undefined,
			shortcut: actionChords.get("memory.open")?.[0],
			badge: pendingSkillReviews,
			onClick: () => useUiStore.getState().openMemory(pendingSkillReviews > 0 ? "skills" : undefined),
		},
		{
			id: "skills",
			page: "skillsOpen",
			icon: BookOpen,
			label: t("titlebar.skills"),
			title: t("titlebar.skillsHint"),
			onClick: () => useUiStore.getState().openSkills(),
		},
		{
			id: "plugins",
			page: "pluginsOpen",
			icon: Puzzle,
			label: t("titlebar.plugins"),
			onClick: () => useUiStore.getState().openPlugins(),
		},
		{
			id: "app-plugins",
			icon: Blocks,
			label: t("appPlugins.title"),
			active: workspacePage === null && appPluginManager,
			onClick: () => {
				useAppPluginsStore.getState().showManager(activeTabId);
			},
		},
		...appPlugins
			.filter(plugin => plugin.enabled)
			.flatMap(plugin =>
				plugin.manifest.contributes
					.filter(surface => surface.kind === "sidebar")
					.map(surface => ({
						id: `app-plugin:${plugin.manifest.id}:${surface.id}`,
						icon: AppWindow,
						label: surface.title,
						title: plugin.manifest.name,
						active:
							workspacePage === null &&
							appPluginSelection?.pluginId === plugin.manifest.id &&
							appPluginSelection.surfaceId === surface.id,
						onClick: () => {
							useAppPluginsStore.getState().open(plugin.manifest.id, surface.id);
						},
					})),
			),
		{
			id: "templates",
			page: "templatesOpen",
			icon: LayoutTemplate,
			label: t("titlebar.templates"),
			title: t("titlebar.templatesHint"),
			onClick: () => useUiStore.getState().openTemplates(),
		},
	];
	const workspaceNavigation: NavigationItem[] = [
		{
			id: "agents",
			page: "agentHubOpen",
			icon: Bot,
			label: t("titlebar.agentHub"),
			shortcut: actionChords.get("agents.hub")?.[0],
			onClick: () => useUiStore.getState().openAgentHub(),
		},
		{
			id: "pull-requests",
			page: "prCenterOpen",
			icon: GitPullRequest,
			label: t("titlebar.prCenter"),
			shortcut: actionChords.get("pr.center")?.[0],
			onClick: () => useUiStore.getState().openPrCenter(),
		},
		{
			id: "scheduled-tasks",
			page: "tasks",
			icon: CalendarClock,
			label: t("tasks.title"),
			title: pendingTaskReviews > 0 ? t("tasks.sidebar.review", { count: pendingTaskReviews }) : undefined,
			badge: pendingTaskReviews,
			unread: unreadNotices > 0,
			onClick: () => useSchedulerStore.getState().openTasks(pendingTaskReviews > 0 ? { view: "review" } : undefined),
		},
	];
	const insightNavigation: NavigationItem[] = [
		{
			id: "usage",
			page: "usageOpen",
			icon: Coins,
			label: t("titlebar.usage"),
			onClick: () => useUiStore.getState().openUsage(),
		},
		{
			id: "stats",
			page: "statsDashboardOpen",
			icon: BarChart3,
			label: t("titlebar.stats"),
			onClick: () => useUiStore.getState().openStatsDashboard(),
		},
	];
	const securityNavigation: NavigationItem = {
		id: "security",
		page: "security",
		icon: ShieldCheck,
		label: t("security.title"),
		onClick: () => useUiStore.getState().openSecurityPage(),
	};
	const auditNavigation: NavigationItem = {
		id: "project-audit",
		page: "projectAudit",
		icon: ScanSearch,
		label: t("projectAudit.shortTitle"),
		title: t("projectAudit.title"),
		onClick: () => useUiStore.getState().openProjectAuditPage(),
	};
	const toolGroups = [
		{ id: "checks", label: t("projectAudit.navigation"), items: [securityNavigation, auditNavigation] },
		{ id: "workspace", label: t("sidebar.navigation.workspace"), items: workspaceNavigation },
		{ id: "library", label: t("sidebar.navigation.library"), items: libraryNavigation },
		{ id: "insights", label: t("sidebar.navigation.insights"), items: insightNavigation },
	];
	return { toolGroups, pinnedNav, workspacePage, unreadNotices, pendingSkillReviews, pendingTaskReviews };
}

export const navigationRow =
	"omp-pressable flex min-h-9 min-w-0 items-center gap-2 rounded-md px-2 py-1 text-start text-omp-md text-(--omp-text-secondary) hover:bg-(--omp-sidebar-item-hover) hover:text-(--omp-text)";

function NavigationSignals({ item, unreadNotices }: { item: NavigationItem; unreadNotices: number }) {
	const t = useT();
	return (
		<>
			{item.unread && (
				<span
					role="img"
					aria-label={t("notices.unread", { count: unreadNotices })}
					data-nav-unread=""
					className="size-1.5 shrink-0 rounded-full bg-(--omp-text-secondary)"
				/>
			)}
			{item.badge ? (
				<span className="shrink-0 text-omp-xs tabular-nums text-(--omp-text-secondary)">{item.badge}</span>
			) : null}
		</>
	);
}

function NavigationButton({
	item,
	selected,
	unreadNotices,
	tile = false,
}: {
	item: NavigationItem;
	selected?: boolean;
	unreadNotices: number;
	tile?: boolean;
}) {
	const Icon = item.icon;
	return (
		<button
			aria-current={selected ? "page" : undefined}
			type="button"
			onClick={item.onClick}
			title={item.shortcut ? `${item.title ?? item.label} (${item.shortcut})` : (item.title ?? item.label)}
			className={
				tile
					? "omp-tool-tile-open"
					: cx(navigationRow, "w-full", selected && "bg-(--omp-sidebar-item-hover) font-medium")
			}
		>
			<Icon
				aria-hidden="true"
				className={tile ? "omp-tool-tile-logo" : "shrink-0 text-(--omp-muted)"}
				size={tile ? 88 : 16}
				strokeWidth={tile ? 1.25 : 1.75}
			/>
			<span className={tile ? "omp-tool-tile-label" : "min-w-0 flex-1 wrap-anywhere"}>{item.label}</span>
			<NavigationSignals item={item} unreadNotices={unreadNotices} />
		</button>
	);
}

function PinButton({ item, pinned, tile = false }: { item: NavigationItem; pinned: boolean; tile?: boolean }) {
	const t = useT();
	const Icon = pinned ? PinOff : Pin;
	const label = t(pinned ? "sidebar.menu.unpin" : "sidebar.menu.pin");
	return (
		<button
			type="button"
			aria-label={`${label}: ${item.label}`}
			aria-pressed={pinned}
			title={label}
			onClick={() => void useSidebarPrefs.getState().toggleNavPin(item.id)}
			className={cx(
				tile
					? "omp-tool-tile-pin"
					: "omp-pressable grid size-7 shrink-0 place-items-center rounded-md hover:bg-(--omp-selected-bg)",
				pinned ? "text-(--omp-accent)" : "text-(--omp-muted)",
			)}
		>
			<Icon aria-hidden="true" size={14} />
		</button>
	);
}

export function SidebarSearchRow() {
	const t = useT();
	const keymapOverrides = useEffectiveKeymapOverrides();
	const shortcut = useMemo(() => {
		for (const [chord, action] of compileKeymap(KEYMAP_ACTIONS, keymapOverrides)) {
			if (action === "search.conversations") return formatKeybinding(chord);
		}
	}, [keymapOverrides]);
	return (
		<NavigationButton
			item={{
				id: "search",
				icon: TextSearch,
				label: t("titlebar.search"),
				title: t("titlebar.searchHint"),
				shortcut,
				onClick: () => useUiStore.getState().openConversationSearch(),
			}}
			unreadNotices={0}
		/>
	);
}

export function SidebarTools() {
	const t = useT();
	const { toolGroups, pinnedNav, workspacePage, unreadNotices, pendingSkillReviews, pendingTaskReviews } =
		useToolNavigation();
	const indexedNavigation = new Map(toolGroups.flatMap(group => group.items.map(item => [item.id, item] as const)));
	const pinnedNavigation = pinnedNav
		.map(id => indexedNavigation.get(id))
		.filter((item): item is NavigationItem => item !== undefined);
	const selected = useUiStore(state => state.toolIndexOpen);
	const hasHiddenNotices = unreadNotices > 0 && !pinnedNav.includes("scheduled-tasks");
	const hiddenNavReviews =
		(pinnedNav.includes("memory") ? 0 : pendingSkillReviews) +
		(pinnedNav.includes("scheduled-tasks") ? 0 : pendingTaskReviews);
	return (
		<div data-sidebar-navigation className="flex min-h-0 flex-col px-3">
			{pinnedNavigation.length > 0 && (
				<div className="min-h-0 max-h-[24vh] overflow-y-auto focus-within:scroll-py-0.5">
					{pinnedNavigation.map(item => (
						<div key={item.id} className="omp-sidebar-tool-group flex min-w-0 items-center">
							<NavigationButton
								item={item}
								selected={item.active ?? item.page === workspacePage}
								unreadNotices={unreadNotices}
							/>
							<PinButton item={item} pinned />
						</div>
					))}
				</div>
			)}
			<nav className="shrink-0" aria-label={t("sidebar.navigation.index")}>
				<button
					id="sidebar-tool-index-trigger"
					type="button"
					aria-haspopup="dialog"
					aria-expanded={selected}
					aria-controls={selected ? "sidebar-tool-index" : undefined}
					onClick={() => useUiStore.getState().openToolIndex()}
					className={cx(navigationRow, "w-full", selected && "bg-(--omp-sidebar-item-hover) font-medium")}
				>
					<LayoutGrid aria-hidden="true" size={16} strokeWidth={1.75} className="shrink-0 text-(--omp-muted)" />
					<span className="min-w-0 flex-1 wrap-anywhere">{t("sidebar.navigation.index")}</span>
					{!selected && hasHiddenNotices && (
						<span
							role="img"
							aria-label={t("notices.unread", { count: unreadNotices })}
							className="size-1.5 shrink-0 rounded-full bg-(--omp-text-secondary)"
						/>
					)}
					{!selected && hiddenNavReviews > 0 && (
						<span className="shrink-0 text-omp-xs tabular-nums text-(--omp-text-secondary)">
							{hiddenNavReviews}
						</span>
					)}
				</button>
			</nav>
		</div>
	);
}

export function ToolIndexPage() {
	const open = useUiStore(state => state.toolIndexOpen);
	return open ? <ToolIndexDialog /> : null;
}

function ToolIndexDialog() {
	const t = useT();
	const { toolGroups, pinnedNav, unreadNotices } = useToolNavigation();
	const close = useUiStore(state => state.closeToolIndex);
	return (
		<Modal
			open
			workspace
			title={t("sidebar.navigation.index")}
			onClose={close}
			bodyClassName="omp-tool-directory-body"
			panelClassName="omp-tool-directory-panel"
		>
			<div id="sidebar-tool-index" className="omp-tool-directory">
				{toolGroups.map(group => (
					<section key={group.id} aria-labelledby={`sidebar-tools-${group.id}`}>
						<h3 id={`sidebar-tools-${group.id}`}>{group.label}</h3>
						<ul className="omp-tool-grid">
							{group.items.map(item => (
								<li key={item.id} data-sidebar-index-item={item.id} className="omp-tool-tile">
									<NavigationButton item={item} tile unreadNotices={unreadNotices} />
									<PinButton item={item} tile pinned={pinnedNav.includes(item.id)} />
								</li>
							))}
						</ul>
					</section>
				))}
			</div>
		</Modal>
	);
}
