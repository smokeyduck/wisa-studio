import {
	AppWindow,
	Archive,
	ArchiveRestore,
	ArrowDown,
	ArrowUp,
	BarChart3,
	Blocks,
	BookOpen,
	Bot,
	Brain,
	CalendarClock,
	CheckCheck,
	ChevronDown,
	ChevronRight,
	Coins,
	Columns2,
	Command,
	ExternalLink,
	Folder,
	FolderOpen,
	FolderPlus,
	GitBranchPlus,
	GitPullRequest,
	LayoutTemplate,
	List,
	ListChecks,
	LoaderCircle,
	type LucideIcon,
	MessageCircle,
	MoreHorizontal,
	Palette,
	Pencil,
	Pin,
	PinOff,
	Plus,
	Puzzle,
	RefreshCw,
	Rows2,
	ScanSearch,
	Settings,
	ShieldCheck,
	Square,
	SquareCheck,
	SquarePen,
	SquareTerminal,
	TextSearch,
	Trash2,
	X,
} from "lucide-react";
import {
	type DragEvent as ReactDragEvent,
	type MouseEvent as ReactMouseEvent,
	type ReactNode,
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { createPortal } from "react-dom";
import type { SessionInfo } from "../../../shared/ipc-types";
import { useAwaitingConfirmation } from "../../hooks/use-awaiting-confirmation";
import { usePointerResize } from "../../hooks/use-pointer-resize";
import { useSessionList } from "../../hooks/use-session-list";
import { dropSessionNow, openSessionFromSidebar } from "../../hooks/use-session-switch";
import { useViewportWidth } from "../../hooks/use-viewport-width";
import { isDevOverlayEvent } from "../../lib/dev-overlay";
import { basename, cx, formatTimeAgo } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { isImeKeyEvent } from "../../lib/ime";
import { compileKeymap, formatKeybinding, KEYMAP_ACTIONS, onEscape, PRIMARY_MODIFIER } from "../../lib/keymap";
import { sessionDisplayTitle } from "../../lib/session-title";
import {
	buildSessionTree,
	isSubagentSession,
	listedSessions,
	previewSessionForest,
	type SessionNode,
	sessionParents,
} from "../../lib/session-tree";
import { useTabRpc } from "../../lib/tab-rpc";
import { tabSignalPresentation } from "../../lib/tab-signal";
import { pickWorkspaceDirectory } from "../../lib/workspace-dirs";
import { useAgentPagesStore } from "../../stores/agent-pages";
import { useAppPluginsStore } from "../../stores/app-plugins";
import { useSchedulerStore } from "../../stores/scheduler";
import { useSessionStore } from "../../stores/session";
import { sessionRuntime } from "../../stores/session-runtime-context";
import { useSidebarPrefs } from "../../stores/sidebar-prefs";
import { usePendingSkillReviews } from "../../stores/skill-review";
import { type SplitAxis, useTabsStore } from "../../stores/tabs";
import { toast } from "../../stores/toast";
import { activeWorkspacePage, useEffectiveKeymapOverrides, useUiStore, type WorkspacePageId } from "../../stores/ui";
import { isWorkCwd, useDefaultWorkspace } from "../../stores/workspace-mode";
import {
	SessionAgentsScope,
	type SidebarAgentsInfo,
	transcriptKey,
	useSidebarAgentTranscripts,
} from "../agents/SidebarAgents";
import { Button } from "../common";
import { ConfirmDialog } from "../common/ConfirmDialog";
import { anchorFromEvent, ContextMenu, type ContextMenuAnchor } from "../common/ContextMenu";
import { Glide } from "../common/Glide";
import { LangSwitcher } from "../common/LangSwitcher";
import { ProjectSettingsDialog } from "../dialogs/ProjectSettingsDialog";
import { AppPluginSlot } from "../plugins/AppPluginHost";
import { useUnreadNoticeCount } from "./NotificationBell";
import { SidebarQuotas } from "./SidebarQuotas";

const STATUS_COLOR: Record<SessionInfo["status"], string> = {
	complete: "var(--omp-success)",
	interrupted: "var(--omp-warning)",
	aborted: "var(--omp-warning)",
	error: "var(--omp-error)",
	pending: "var(--omp-dim)",
	unknown: "var(--omp-dim)",
};

const STATUS_LABEL_KEY: Record<SessionInfo["status"], string> = {
	complete: "sidebar.status.complete",
	interrupted: "sidebar.status.interrupted",
	aborted: "sidebar.status.aborted",
	error: "sidebar.status.error",
	pending: "sidebar.status.pending",
	unknown: "sidebar.status.unknown",
};

interface WorkspaceGroup {
	cwd: string;
	name: string;
	sessions: SessionInfo[];
}

/** A delete the row, context menu or selection bar queued, awaiting the confirmation dialog. */
type PendingDelete =
	| { kind: "session"; session: SessionInfo }
	| { kind: "group"; group: WorkspaceGroup }
	| { kind: "selection"; sessions: SessionInfo[] };

/** Two sessions open as a split pair of tabs, by session file in pane order. */
interface SessionPair {
	key: string;
	first: string;
	second: string;
	axis: SplitAxis;
	/** The pair is the one on screen. */
	onScreen: boolean;
}

/** One drawn session row. Children follow their parent; a pair's rows share a frame key. */
interface SessionRowSpec {
	session: SessionInfo;
	depth: number;
	/** Child sessions listed under this row while its family is open. */
	childCount: number;
	expanded: boolean;
	parentPath?: string;
	/** Another child of the same parent follows: this level's tree line runs on below the row. */
	moreSiblings: boolean;
	/** Depths of the ancestors whose tree line runs past this row. */
	guides: readonly number[];
	/** A folded family that holds the session on screen. */
	holdsActive: boolean;
	inPair: boolean;
	pair?: SessionPair;
	/** Rows drawn inside a pair's frame: both roots, each followed by its open family. */
	frame?: string;
}

interface SessionListPreview {
	rows: SessionRowSpec[];
	hidden: number;
	expanded: boolean;
}

const SESSION_PREVIEW_LIMIT = 4;
const EMPTY_PREVIEW: SessionListPreview = { rows: [], hidden: 0, expanded: false };

/** Keep child-session guides centered under their parent's disclosure column. */
function treeLineX(depth: number): number {
	return 1 + Math.min(depth, 6) * 14;
}

function modifiedAt(session: SessionInfo): number {
	const timestamp = Date.parse(session.modified);
	return Number.isFinite(timestamp) ? timestamp : 0;
}

function SidebarRowTitle({ className, title }: { className?: string; title: string }) {
	return (
		<span className={cx("omp-sidebar-title min-w-0 flex-1 truncate", className)} title={title}>
			{title}
		</span>
	);
}

type DropSide = "before" | "after";

const SIDEBAR_MIN = 180;
const SIDEBAR_MAX = 420;

function SidebarRail({ children }: { children: ReactNode }) {
	const rail = useRef<HTMLElement>(null);
	const [width, setWidth] = useState(236);
	const widthRef = useRef(width);
	const viewportWidth = useViewportWidth();
	const limit = Math.round(Math.max(152, Math.min(SIDEBAR_MAX, viewportWidth * 0.27)));
	useEffect(() => {
		let cancelled = false;
		void window.omp.prefs
			.get("sidebarWidth")
			.then(value => {
				if (cancelled || typeof value !== "number" || !Number.isFinite(value)) return;
				const clamped = Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, value));
				widthRef.current = clamped;
				setWidth(clamped);
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	}, []);
	const resize = usePointerResize(
		"clientX",
		clientX => {
			const left = rail.current?.getBoundingClientRect().left;
			if (left === undefined) return;
			const next = Math.min(limit, Math.max(SIDEBAR_MIN, clientX - left));
			if (next === widthRef.current) return;
			widthRef.current = next;
			setWidth(next);
		},
		() => void window.omp.prefs.set("sidebarWidth", widthRef.current).catch(() => {}),
	);
	return (
		<aside
			ref={rail}
			data-tour="sidebar"
			className="omp-session-sidebar relative flex h-full shrink-0 flex-col border-r border-[var(--omp-border-muted)] bg-[var(--omp-sidebar-bg)]"
			style={{ width: Math.min(width, limit) }}
		>
			{children}
			<div
				role="separator"
				aria-orientation="vertical"
				{...resize}
				className="absolute inset-y-0 right-0 z-10 w-1 translate-x-1/2 cursor-col-resize transition-colors hover:bg-[var(--omp-accent)]/40 active:bg-[var(--omp-accent)] max-[1000px]:hidden"
			/>
		</aside>
	);
}

const sessionTrees = new WeakMap<readonly SessionInfo[], SessionNode[]>();
function treeForSessions(sessions: readonly SessionInfo[]): SessionNode[] {
	let tree = sessionTrees.get(sessions);
	if (!tree) {
		tree = buildSessionTree(sessions);
		sessionTrees.set(sessions, tree);
	}
	return tree;
}

// Keep the DOM (especially the tab order, tree guides and split frames) intact.
// Chromium can skip offscreen children and retain their last natural block size.
const SIDEBAR_CULL = "[content-visibility:auto] [contain-intrinsic-block-size:auto_2rem] [overflow-clip-margin:1px]";

export function Sidebar() {
	const tabRpc = useTabRpc();
	const t = useT();
	const keymapOverrides = useEffectiveKeymapOverrides();
	const workspacePage = useUiStore(activeWorkspacePage);
	const appPlugins = useAppPluginsStore(state => state.plugins);
	const appPluginManager = useAppPluginsStore(state => state.manager);
	const appPluginSelection = useAppPluginsStore(state => state.selection);
	// The chords bound to each action, as the user configured them (none when turned off).
	const actionChords = useMemo(() => {
		const chords = new Map<string, string[]>();
		for (const [chord, action] of compileKeymap(KEYMAP_ACTIONS, keymapOverrides)) {
			chords.set(action, [...(chords.get(action) ?? []), formatKeybinding(chord)]);
		}
		return chords;
	}, [keymapOverrides]);
	const paletteShortcut = (actionChords.get("palette") ?? []).join(" / ");
	// Shared with the empty canvas and the composer placeholder, which need the
	// same path to tell a Work session from a project one.
	const defaultWorkspace = useDefaultWorkspace();
	const switchPendingTo = useSessionStore(s => s.switchPending?.toId ?? null);
	const [deleting, setDeleting] = useState(false);
	// Bulk deletes run one file at a time; the dialog counts them off.
	const [deleteProgress, setDeleteProgress] = useState<{ done: number; total: number } | null>(null);
	// Selection mode for bulk archive/delete: null while off. The anchor is the
	// last row clicked, the start of a ⇧-click range.
	const [selection, setSelection] = useState<ReadonlySet<string> | null>(null);
	const selectionAnchor = useRef<string | null>(null);
	// Child sessions stay folded until explicitly opened, even if one is on screen.
	const [openFamilies, setOpenFamilies] = useState<Record<string, boolean>>({});
	const setFamilyOpen = (sessionPath: string, open: boolean) => {
		setOpenFamilies(prev => ({ ...prev, [sessionPath]: open }));
	};
	// Deleting a session hard-deletes its transcript file, so the row and menu
	// clicks only queue it: the dialog names the target and states the
	// consequence before anything is removed.
	const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
	const [renamingSessionPath, setRenamingSessionPath] = useState<string | null>(null);
	const [renameDraft, setRenameDraft] = useState("");
	// App, project and session menus.
	const [groupMenu, setGroupMenu] = useState<{ anchor: ContextMenuAnchor; group: WorkspaceGroup } | null>(null);
	const [sessionMenu, setSessionMenu] = useState<{ anchor: ContextMenuAnchor; session: SessionInfo } | null>(null);
	// Workspace display alias rename (group header inline input).
	const [projectSettings, setProjectSettings] = useState<WorkspaceGroup | null>(null);
	const openTab = useTabsStore(s => s.openTab);
	const tabs = useTabsStore(s => s.tabs);
	const activeTabId = useTabsStore(s => s.activeTabId);
	const activeTab = tabs.find(tab => tab.id === activeTabId);
	const activeSessionPath = activeTab?.sessionPath;
	const tabIndex = useMemo(() => {
		const byTabId = new Map<string, (typeof tabs)[number]>();
		const byPath = new Map<string, number>();
		const bySessionId = new Map<string, number>();
		for (const [index, tab] of tabs.entries()) {
			byTabId.set(tab.id, tab);
			if (tab.sessionPath !== undefined && !byPath.has(tab.sessionPath)) byPath.set(tab.sessionPath, index);
			if (tab.sessionId && !bySessionId.has(tab.sessionId)) bySessionId.set(tab.sessionId, index);
		}
		return { byTabId, byPath, bySessionId };
	}, [tabs]);
	const tabGroups = useTabsStore(s => s.groups);
	const shownPair = useTabsStore(s => s.split);
	// Split pairs by session file (gui#30): a pair's rows sit together like its
	// merged tab chip, and follow it as pairs form, move or come apart.
	const sessionPairs = useMemo(() => {
		const pairs = new Map<string, SessionPair>();
		for (const group of tabGroups) {
			const first = tabIndex.byTabId.get(group.firstTabId)?.sessionPath;
			const second = tabIndex.byTabId.get(group.secondTabId)?.sessionPath;
			if (!first || !second) continue;
			const pair = { key: `${first}|${second}`, first, second, axis: group.axis, onScreen: group === shownPair };
			pairs.set(first, pair);
			pairs.set(second, pair);
		}
		return pairs;
	}, [tabGroups, tabIndex, shownPair]);
	const [hoveredPair, setHoveredPair] = useState<string | null>(null);
	const lane = useSidebarPrefs(s => s.lane);
	const registeredWorkspaces = useSidebarPrefs(s => s.registeredWorkspaces);
	const pinnedGroups = useSidebarPrefs(s => s.pinnedGroups);
	const pinnedGroupPaths = useMemo(() => new Set(pinnedGroups), [pinnedGroups]);
	const pinnedSessions = useSidebarPrefs(s => s.pinnedSessions);
	const pinnedSessionPaths = useMemo(() => new Set(pinnedSessions), [pinnedSessions]);
	const pinnedNav = useSidebarPrefs(s => s.pinnedNav);
	const toggleNavPin = useSidebarPrefs(s => s.toggleNavPin);
	const archivedPaths = useSidebarPrefs(s => s.archivedSessions);
	const archived = useMemo(() => new Set(archivedPaths), [archivedPaths]);
	const groupAliases = useSidebarPrefs(s => s.groupAliases);
	const workspaceOrder = useSidebarPrefs(s => s.workspaceOrder);
	const collapsed = useSidebarPrefs(s => s.collapsedLists);
	const expandedLists = useSidebarPrefs(s => s.expandedLists);
	const toolIndexOpen = expandedLists.includes("__tools__");
	const setListCollapsed = useSidebarPrefs(s => s.setListCollapsed);
	const toggleListExpanded = useSidebarPrefs(s => s.toggleListExpanded);
	const toolIndexRef = useRef<HTMLElement>(null);
	const toolIndexTrigger = useRef<HTMLButtonElement>(null);
	const toolIndexPanelRef = useRef<HTMLDivElement>(null);
	const [toolIndexPosition, setToolIndexPosition] = useState({ left: 0, top: 0, width: 0, maxHeight: 0 });
	useLayoutEffect(() => {
		if (!toolIndexOpen) return;
		const trigger = toolIndexTrigger.current;
		if (!trigger) return;
		const position = () => {
			const rect = trigger.getBoundingClientRect();
			const top = rect.bottom + 6;
			const viewportHeight = window.innerHeight || 0;
			const viewportWidth = window.innerWidth || 0;
			const width = Math.min(Math.max(rect.width, 360), Math.max(0, viewportWidth - 16));
			setToolIndexPosition({
				left: Math.max(8, Math.min(rect.left, viewportWidth - width - 8)),
				top,
				width,
				maxHeight: Math.max(0, Math.min(viewportHeight * 0.34, viewportHeight - top - 8)),
			});
		};
		position();
		const panel = toolIndexPanelRef.current;
		if (panel) {
			panel.scrollTop = 0;
			panel.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
		}
		const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(position);
		if (trigger.parentElement?.parentElement) observer?.observe(trigger.parentElement.parentElement);
		window.addEventListener("resize", position);
		return () => {
			observer?.disconnect();
			window.removeEventListener("resize", position);
		};
	}, [toolIndexOpen]);
	const closeToolIndex = useCallback(() => {
		const prefs = useSidebarPrefs.getState();
		if (prefs.expandedLists.includes("__tools__")) void prefs.toggleListExpanded("__tools__");
	}, []);
	useEffect(() => {
		if (!toolIndexOpen) return;
		const dismissOutside = (event: Event) => {
			if (isDevOverlayEvent(event)) return;
			if (
				event.target instanceof Node &&
				!toolIndexRef.current?.contains(event.target) &&
				!toolIndexPanelRef.current?.contains(event.target)
			) {
				closeToolIndex();
			}
		};
		document.addEventListener("pointerdown", dismissOutside);
		document.addEventListener("focusin", dismissOutside);
		return () => {
			document.removeEventListener("pointerdown", dismissOutside);
			document.removeEventListener("focusin", dismissOutside);
		};
	}, [toolIndexOpen, closeToolIndex]);
	const draggedWorkspace = useRef<string | null>(null);
	const [dropTarget, setDropTarget] = useState<{ cwd: string; side: DropSide } | null>(null);
	const touchWorkspace = useSidebarPrefs(s => s.touchWorkspace);
	const renameRef = useRef<HTMLInputElement>(null);
	const {
		sessions: sessionFiles,
		isLoading,
		error: listError,
		refresh,
		deleteSession,
		renameSession,
	} = useSessionList("global");
	// A string, so a tab's other changes don't recompute the list.
	const openSessionKeys = tabs.flatMap(tab => [tab.sessionPath ?? [], tab.sessionId ?? []]).join("\n");
	const { sessions, heirs } = useMemo(() => {
		const open = new Set(openSessionKeys.split("\n"));
		return listedSessions(sessionFiles, session => open.has(session.path) || open.has(session.id));
	}, [openSessionKeys, sessionFiles]);
	const prefsHydrated = useSidebarPrefs(s => s.hydrated);
	useEffect(() => {
		if (prefsHydrated) useSidebarPrefs.getState().inheritSessions(heirs);
	}, [heirs, prefsHydrated]);
	const sessionId = useSessionStore(s => s.sessionId);
	const agentTranscripts = useSidebarAgentTranscripts();
	const cwd = useSessionStore(s => s.cwd);
	const isStreaming = useSessionStore(s => s.isStreaming);
	const isCompacting = useSessionStore(s => s.isCompacting);
	// Sidebar signal-light state for the ATTACHED session: a blocking
	// confirmation (plan approval / ask / permission) overrides the running
	// signal — it needs the user, not just time.
	const awaitingConfirmation = useAwaitingConfirmation();
	const openThemePicker = useUiStore(s => s.openThemePicker);
	const pendingSkillReviews = usePendingSkillReviews();
	const pendingTaskReviews = useSchedulerStore(state => state.snapshot?.reviewCount ?? 0);
	const unreadNotices = useUnreadNoticeCount();

	// A child session follows its root's project or projectless group and
	// goes into Archived with an archived ancestor. Archiving a session takes its
	// family along instead of leaving the children behind as top-level rows.
	const parentOf = useMemo(() => sessionParents(sessions), [sessions]);
	const familyRoot = useCallback(
		(session: SessionInfo) => {
			let root = session;
			for (let parent = parentOf.get(root.path); parent; parent = parentOf.get(root.path)) {
				// A conversation moved to another project starts a new visible group there.
				if (!isSubagentSession(root) && root.cwd && parent.cwd && root.cwd !== parent.cwd) break;
				root = parent;
			}
			return root;
		},
		[parentOf],
	);
	/** The archived sessions among `session` and its ancestors: what keeps it in Archived. */
	const archivedLine = useCallback(
		(session: SessionInfo) => {
			const line: string[] = [];
			for (let cursor: SessionInfo | undefined = session; cursor; cursor = parentOf.get(cursor.path)) {
				if (archived.has(cursor.path)) line.push(cursor.path);
			}
			return line;
		},
		[archived, parentOf],
	);
	const isArchived = useCallback((session: SessionInfo) => archivedLine(session).length > 0, [archivedLine]);
	// Opening a session undoes an earlier fold of the family that holds it.
	// biome-ignore lint/correctness/useExhaustiveDependencies: a new session on screen is the trigger.
	useEffect(() => {
		setOpenFamilies(prev => Object.fromEntries(Object.entries(prev).filter(([, open]) => open)));
	}, [sessionId]);
	// The lane follows the session on screen. A session can arrive from a tab
	// click, the picker, search, a deep link or a restored layout — none of
	// those go through the lane switch, so a Work session could open while the
	// list below still showed projects (and the row was not even in it). Keyed
	// on the session, not on the lane: flipping the switch by hand while a
	// session is open is a deliberate choice and stays put until another
	// session arrives. Chats carry no folder, so they never move the lane.
	// Only a CHANGE of session moves it: the lane is a saved preference, and the
	// session restored at startup (or the workspace path arriving a beat later)
	// must not silently rewrite it.
	const setLane = useSidebarPrefs(s => s.setLane);
	const laneKeyRef = useRef<string | null>(null);
	const laneKey = `${sessionId ?? ""}|${activeTab?.id ?? ""}|${activeTab?.cwd ?? ""}`;
	useEffect(() => {
		const previous = laneKeyRef.current;
		laneKeyRef.current = laneKey;
		if (previous === null || previous === laneKey || !defaultWorkspace) return;
		const active =
			sessions.find(candidate => candidate.id === sessionId) ??
			(activeTab?.sessionPath ? sessions.find(candidate => candidate.path === activeTab.sessionPath) : undefined);
		if (active && active.kind === "chat") return;
		// A tab whose session is not in the list yet (fresh, or the list is still
		// loading) still knows its folder — enough to tell the two lanes apart.
		const cwd = active ? familyRoot(active).cwd : activeTab?.kind === "chat" ? null : activeTab?.cwd;
		if (!cwd) return;
		const next = isWorkCwd(cwd, defaultWorkspace) ? "work" : "code";
		if (next !== useSidebarPrefs.getState().lane) void setLane(next);
	}, [
		activeTab?.kind,
		activeTab?.sessionPath,
		activeTab?.cwd,
		defaultWorkspace,
		familyRoot,
		laneKey,
		sessionId,
		sessions,
		setLane,
	]);
	// Three kinds of session, three places to find them: a project's agent work
	// (grouped by folder), the default-workspace agent work ("Work"), and chats
	// with no folder at all ("Recent"). Mixing the last two hid the difference
	// between an agent session and a throwaway chat.
	const { projectSessions, workSessions, projectlessSessions, archivedSessions } = useMemo(() => {
		const projectSessions: SessionInfo[] = [];
		const workSessions: SessionInfo[] = [];
		const projectlessSessions: SessionInfo[] = [];
		const archivedSessions: SessionInfo[] = [];
		for (const session of sessions) {
			if (isArchived(session)) {
				archivedSessions.push(session);
				continue;
			}
			const root = familyRoot(session);
			if (root.kind === "chat" || !root.cwd) projectlessSessions.push(session);
			else if (isWorkCwd(root.cwd, defaultWorkspace)) workSessions.push(session);
			else projectSessions.push(session);
		}
		return {
			projectSessions,
			workSessions,
			projectlessSessions,
			archivedSessions: archivedSessions.sort((a, b) => modifiedAt(b) - modifiedAt(a)),
		};
	}, [sessions, defaultWorkspace, familyRoot, isArchived]);

	/** An archived session belongs to the lane that would have listed it. */
	const inLane = useMemo(
		() =>
			(session: SessionInfo): boolean => {
				const root = familyRoot(session);
				const isWork = root.kind !== "chat" && isWorkCwd(root.cwd, defaultWorkspace);
				return lane === "work" ? isWork : !isWork;
			},
		[lane, familyRoot, defaultWorkspace],
	);
	const laneArchived = useMemo(() => archivedSessions.filter(inLane), [archivedSessions, inLane]);

	// Pinned workspaces stay first. Paths give unranked workspaces a stable order independent of activity.
	const groups = useMemo<WorkspaceGroup[]>(() => {
		const byCwd = new Map<string, SessionInfo[]>();
		for (const session of projectSessions) {
			const groupCwd = familyRoot(session).cwd;
			const list = byCwd.get(groupCwd) ?? [];
			list.push(session);
			byCwd.set(groupCwd, list);
		}
		for (const project of registeredWorkspaces) {
			if (project !== defaultWorkspace && !byCwd.has(project)) byCwd.set(project, []);
		}
		const result: WorkspaceGroup[] = [...byCwd.entries()].map(([groupCwd, groupSessions]) => ({
			cwd: groupCwd,
			name: groupAliases[groupCwd] ?? (basename(groupCwd) || groupCwd),
			sessions: groupSessions.sort((a, b) => {
				const aPinned = pinnedSessionPaths.has(a.path) ? 0 : 1;
				const bPinned = pinnedSessionPaths.has(b.path) ? 0 : 1;
				if (aPinned !== bPinned) return aPinned - bPinned;
				return modifiedAt(b) - modifiedAt(a);
			}),
		}));
		const positions = new Map(workspaceOrder.map((path, index) => [path, index]));
		result.sort((a, b) => {
			const aPinned = pinnedGroupPaths.has(a.cwd) ? 0 : 1;
			const bPinned = pinnedGroupPaths.has(b.cwd) ? 0 : 1;
			if (aPinned !== bPinned) return aPinned - bPinned;
			const aPosition = positions.get(a.cwd) ?? positions.size;
			const bPosition = positions.get(b.cwd) ?? positions.size;
			return aPosition - bPosition || (a.cwd < b.cwd ? -1 : a.cwd > b.cwd ? 1 : 0);
		});
		return result;
	}, [
		defaultWorkspace,
		familyRoot,
		groupAliases,
		pinnedGroupPaths,
		projectSessions,
		pinnedSessionPaths,
		registeredWorkspaces,
		workspaceOrder,
	]);
	// Counts name the sessions you started; subagent transcripts sit inside them.
	const listedCount = (list: readonly SessionInfo[]) => list.filter(session => !isSubagentSession(session)).length;
	const workCollapsed = collapsed.__work__ ?? false;
	const projectlessCollapsed = collapsed.__projectless__ ?? false;
	const archivedCollapsed = collapsed.__archived__ ?? true;
	const archiveListId = `__archived__:${lane}`;
	// A tab knows its session file from the start; the id comes later, from the sidecar.
	const tabForSession = useCallback(
		(session: SessionInfo) => {
			const byPath = tabIndex.byPath.get(session.path);
			const byId = tabIndex.bySessionId.get(session.id);
			// Preserve the first tab in strip order when the file and id match different tabs.
			return (
				tabs[Math.min(byPath ?? tabs.length, byId ?? tabs.length)] ?? (session.id === sessionId ? activeTab : undefined)
			);
		},
		[activeTab, sessionId, tabIndex, tabs],
	);
	const isOnScreen = useCallback(
		(session: SessionInfo) =>
			session.id === sessionId ||
			session.path === activeSessionPath ||
			sessionPairs.get(session.path)?.onScreen === true,
		[activeSessionPath, sessionId, sessionPairs],
	);
	// Child sessions nest under the parent named by parentSessionPath. Roots are
	// ordered by the family's newest activity, so a subagent that just ran does
	// not leave its parent behind in the list. A session open in a tab lists its
	// agents live under its row (SidebarAgents), so the transcripts of the
	// agents shown there are not listed a second time. Its other transcripts
	// (agents of earlier turns), forks and continuations still are, and so is a
	// transcript open in a tab of its own.
	const rowsOf = useCallback((list: readonly SessionInfo[], listId: string): SessionListPreview => {
		const expanded = expandedLists.includes(listId);
		const { roots, byPath, hidden } = previewSessionForest(treeForSessions(list), {
			pinned: session => pinnedSessionPaths.has(session.path),
			recency: modifiedAt,
			essential: session => isOnScreen(session) || session.id === switchPendingTo,
			partnerPath: path => {
				const pair = sessionPairs.get(path);
				if (pair) return pair.first === path ? pair.second : pair.first;
			},
			limit: SESSION_PREVIEW_LIMIT,
			expanded,
		});
		const placed = new Set<string>();
		const specs: SessionRowSpec[] = [];
		const listedChildren = (node: SessionNode): SessionNode[] => {
			if (node.children.length === 0) return node.children;
			const tab = tabForSession(node.session);
			if (!tab || !sessionRuntime(tab.id)) return node.children;
			// Until the agent rows have said which transcripts they show: all of them.
			const shown = agentTranscripts[node.session.path];
			return node.children.filter(
				child =>
					!isSubagentSession(child.session) ||
					tabForSession(child.session) !== undefined ||
					(shown !== undefined && !shown.has(transcriptKey(child.session.path))),
			);
		};
		const holdsActive = (children: readonly SessionNode[]): boolean =>
			children.some(child => isOnScreen(child.session) || holdsActive(listedChildren(child)));
		const appendChildren = (
			node: SessionNode,
			children: readonly SessionNode[],
			depth: number,
			guides: readonly number[],
		) => {
			children.forEach((child, index) => {
				appendNode(child, depth, node.session.path, index < children.length - 1, guides);
			});
		};
		// The pair frame the rows being appended are drawn in.
		let frame: string | undefined;
		const appendNode = (
			node: SessionNode,
			depth: number,
			parentPath: string | undefined,
			moreSiblings: boolean,
			guides: readonly number[],
		) => {
			const children = listedChildren(node);
			const expanded = children.length > 0 && openFamilies[node.session.path] === true;
			specs.push({
				session: node.session,
				depth,
				childCount: children.length,
				expanded,
				parentPath,
				moreSiblings,
				guides,
				holdsActive: !expanded && holdsActive(children),
				inPair: false,
				frame,
			});
			if (!expanded) return;
			// Below a child that has a later sibling, that sibling line runs on.
			appendChildren(node, children, depth + 1, depth > 0 && moreSiblings ? [...guides, depth] : guides);
		};
		for (const node of roots) {
			if (placed.has(node.session.path)) continue;
			const pair = sessionPairs.get(node.session.path);
			if (pair && byPath.has(pair.first) && byPath.has(pair.second)) {
				const first = byPath.get(pair.first);
				const second = byPath.get(pair.second);
				if (!first || !second) continue;
				placed.add(pair.first);
				placed.add(pair.second);
				// Each member is followed by its own family, inside the frame.
				frame = pair.key;
				for (const member of [first, second]) {
					const start = specs.length;
					appendNode(member, 0, undefined, false, []);
					const lead = specs[start];
					if (lead) specs[start] = { ...lead, inPair: true, pair };
				}
				frame = undefined;
				continue;
			}
			placed.add(node.session.path);
			appendNode(node, 0, undefined, false, []);
		}
		return { rows: specs, hidden, expanded };
	}, [
		agentTranscripts,
		expandedLists,
		isOnScreen,
		openFamilies,
		pinnedSessionPaths,
		sessionPairs,
		switchPendingTo,
		tabForSession,
	]);
	const projectRows = useMemo(() => {
		const rows = new Map<string, SessionListPreview>();
		if (lane === "code") {
			for (const group of groups) {
				if (!collapsed[group.cwd]) {
					rows.set(group.cwd, group.sessions.length ? rowsOf(group.sessions, group.cwd) : EMPTY_PREVIEW);
				}
			}
		}
		return rows;
	}, [collapsed, groups, lane, rowsOf]);
	const workRows = useMemo(
		() => (lane === "work" && !workCollapsed ? rowsOf(workSessions, "__work__") : null),
		[lane, rowsOf, workCollapsed, workSessions],
	);
	const projectlessRows = useMemo(
		() => (lane === "code" && !projectlessCollapsed ? rowsOf(projectlessSessions, "__projectless__") : null),
		[lane, projectlessCollapsed, projectlessSessions, rowsOf],
	);
	const archiveRows = useMemo(
		() => (!archivedCollapsed ? rowsOf(laneArchived, archiveListId) : null),
		[archiveListId, archivedCollapsed, laneArchived, rowsOf],
	);
	// Select all and shift-click use the actual preview, in the same order as the DOM.
	const visibleSessions = useMemo(() => {
		const visible: SessionInfo[] = [];
		for (const list of [...projectRows.values(), workRows, projectlessRows, archiveRows]) {
			if (list) for (const spec of list.rows) visible.push(spec.session);
		}
		return visible;
	}, [archiveRows, projectRows, projectlessRows, workRows]);
	const selectedSessions = selection ? sessions.filter(session => selection.has(session.path)) : [];
	const bulkLabel =
		selectedSessions.length > 0
			? t("sidebar.bulk.count", { count: selectedSessions.length })
			: t("sidebar.bulk.empty");
	const allSelectedArchived = selectedSessions.length > 0 && selectedSessions.every(isArchived);

	const canMoveWorkspace = useCallback(
		(from: string, to: string) => from !== to && pinnedGroupPaths.has(from) === pinnedGroupPaths.has(to),
		[pinnedGroupPaths],
	);
	const moveWorkspace = useCallback((from: string, to: string, side: DropSide) => {
		if (!canMoveWorkspace(from, to)) return;
		const order = groups.map(group => group.cwd);
		const source = order.indexOf(from);
		const target = order.indexOf(to);
		if (source < 0 || target < 0) return;
		const destination = target + (side === "after" ? 1 : 0) - (source < target ? 1 : 0);
		if (destination === source) return;
		order.splice(source, 1);
		order.splice(destination, 0, from);
		const seen = new Set(order);
		// A workspace that temporarily has no listed sessions keeps its saved slot.
		const visibleOrder = order[Symbol.iterator]();
		const persisted = workspaceOrder.map(path => (seen.has(path) ? (visibleOrder.next().value ?? path) : path));
		for (const path of visibleOrder) persisted.push(path);
		void useSidebarPrefs.getState().setWorkspaceOrder(persisted);
	}, [canMoveWorkspace, groups, workspaceOrder]);
	const dragSide = useCallback((event: ReactDragEvent): DropSide => {
		const bounds = event.currentTarget.getBoundingClientRect();
		return event.clientY < bounds.top + bounds.height / 2 ? "before" : "after";
	}, []);
	const clearWorkspaceDrag = useCallback(() => {
		draggedWorkspace.current = null;
		setDropTarget(null);
	}, []);
	const sessionTabSignal = (session: SessionInfo) => {
		const tab = tabForSession(session);
		return tab ? tabSignalPresentation(tab, session.id === sessionId && (isStreaming || isCompacting)) : null;
	};
	const isSessionBusy = (session: SessionInfo) => {
		if (session.id === sessionId && awaitingConfirmation) return true;
		const signal = sessionTabSignal(session);
		if (signal) return signal.active;
		if (session.id === sessionId && (isStreaming || isCompacting)) return true;
		return session.status === "pending";
	};

	const openSession = (session: SessionInfo) => {
		useAppPluginsStore.getState().close();
		useUiStore.getState().returnToConversation();
		// A session open in a tab may be showing one of its agent pages: its row
		// is the way back to the conversation.
		const tab = tabForSession(session);
		if (tab && useAgentPagesStore.getState().shown[tab.id]) {
			useAgentPagesStore.getState().show(tab.id, null);
			return;
		}
		if (session.id === sessionId) return;
		void openSessionFromSidebar(session);
	};
	// The lane decides what "New" creates: a code session needs a folder, so it
	// asks which one; a work session runs in the default workspace and starts at
	// once. (The "+" on a project frame always starts there, whatever the lane.)
	const startNew = () => {
		if (lane === "code") {
			useUiStore.getState().openNewCodeSession();
			return;
		}
		useUiStore.getState().returnToConversation();
		void openTab({ kind: "agent", work: true });
	};
	const startProjectSession = useCallback((projectCwd: string) => {
		useUiStore.getState().returnToConversation();
		void openTab({ cwd: projectCwd });
	}, [openTab]);

	// Explicit parallel action: open this session in a NEW window with its own
	// sidecar, leaving the current window's running session untouched.
	const openSessionInNewWindow = async (session: SessionInfo) => {
		const ok = await window.omp.sessions.openInNewWindow({ sessionPath: session.path, cwd: session.cwd });
		if (!ok) {
			toast({ variant: "error", message: t("sidebar.newWindowFailed") });
			return;
		}
		if (session.kind !== "chat") touchWorkspace(session.cwd);
	};

	const startRename = (session: SessionInfo) => {
		setRenameDraft(session.title || session.firstMessage || "");
		setRenamingSessionPath(session.path);
		requestAnimationFrame(() => renameRef.current?.select());
	};
	const commitRename = (session: SessionInfo, value = renameDraft) => {
		setRenamingSessionPath(null);
		const name = value.trim();
		if (!name || name === session.title) return;
		void renameSession(session.path, name)
			.then(() => {
				if (session.id === sessionId) useSessionStore.setState({ sessionName: name });
			})
			.catch(error => toast({ variant: "error", title: t("sidebar.renameFailed"), message: String(error) }));
	};

	// A row's older files go with it: left behind, they would come back as rows.
	const deleteRow = async (session: SessionInfo): Promise<string[]> => {
		if (session.id === sessionId) await dropSessionNow();
		else await deleteSession(session.path);
		const older = [...heirs].flatMap(([path, heir]) => (heir === session.path ? [path] : []));
		for (const path of older) {
			// eslint-disable-next-line no-await-in-loop -- sequential, keep FS load bounded
			await deleteSession(path);
		}
		return [session.path, ...older];
	};

	const confirmDeleteSession = async (session: SessionInfo) => {
		if (isSessionBusy(session)) {
			toast({ variant: "warning", message: t("sidebar.menu.taskRunning") });
			setPendingDelete(null);
			return;
		}
		setDeleting(true);
		try {
			useSidebarPrefs.getState().forgetSessions(await deleteRow(session));
			setPendingDelete(null);
		} catch (error) {
			toast({ variant: "error", title: t("sidebar.deleteFailed"), message: String(error) });
		} finally {
			setDeleting(false);
		}
	};

	const confirmDeleteGroup = async (group: WorkspaceGroup) => {
		if (group.sessions.some(isSessionBusy)) {
			toast({ variant: "warning", message: t("sidebar.deleteGroupStreaming") });
			setPendingDelete(null);
			return;
		}
		setDeleting(true);
		try {
			// Delete every session file in this workspace, then dismiss the group.
			const deleted: string[] = [];
			for (const session of group.sessions) {
				// eslint-disable-next-line no-await-in-loop -- sequential, keep FS load bounded
				deleted.push(...(await deleteRow(session)));
			}
			useSidebarPrefs.getState().forgetSessions(deleted);
			setPendingDelete(null);
		} catch (error) {
			toast({ variant: "error", title: t("sidebar.deleteFailed"), message: String(error) });
		} finally {
			setDeleting(false);
		}
	};

	// Running sessions are left alone; the rest go one file at a time so the
	// dialog can count them off, and whatever was deleted before a failure stays
	// deleted and leaves the selection.
	const confirmDeleteSelection = async (targets: readonly SessionInfo[]) => {
		const idle = targets.filter(session => !isSessionBusy(session));
		const skipped = targets.length - idle.length;
		const deleted: string[] = [];
		setDeleting(true);
		setDeleteProgress({ done: 0, total: idle.length });
		try {
			for (const [index, session] of idle.entries()) {
				// eslint-disable-next-line no-await-in-loop -- sequential, keep FS load bounded
				deleted.push(...(await deleteRow(session)));
				setDeleteProgress({ done: index + 1, total: idle.length });
			}
			setPendingDelete(null);
			setSelection(null);
			if (skipped > 0) toast({ variant: "warning", message: t("sidebar.bulk.skippedRunning", { count: skipped }) });
		} catch (error) {
			toast({ variant: "error", title: t("sidebar.deleteFailed"), message: String(error) });
			setPendingDelete(null);
			setSelection(current => {
				if (!current) return current;
				const next = new Set(current);
				for (const path of deleted) next.delete(path);
				return next;
			});
		} finally {
			useSidebarPrefs.getState().forgetSessions(deleted);
			setDeleting(false);
			setDeleteProgress(null);
		}
	};

	const startSelection = (paths: readonly string[]) => {
		setSelection(new Set(paths));
		selectionAnchor.current = paths.at(-1) ?? null;
	};
	const endSelection = () => {
		setSelection(null);
		selectionAnchor.current = null;
	};
	// ⌘/Ctrl-click toggles one row, ⇧-click adds the drawn range from the last
	// row clicked; either starts selection mode.
	const clickToSelect = (session: SessionInfo, event: { shiftKey: boolean }) => {
		const next = new Set(selection ?? []);
		const anchor = event.shiftKey ? selectionAnchor.current : null;
		const from = anchor ? visibleSessions.findIndex(item => item.path === anchor) : -1;
		const to = from >= 0 ? visibleSessions.indexOf(session) : -1;
		if (from >= 0 && to >= 0) {
			for (let index = Math.min(from, to); index <= Math.max(from, to); index++) {
				const item = visibleSessions[index];
				if (item) next.add(item.path);
			}
		} else if (next.has(session.path)) {
			next.delete(session.path);
		} else {
			next.add(session.path);
		}
		selectionAnchor.current = session.path;
		setSelection(next);
	};
	const archiveSelection = (archive: boolean) => {
		void useSidebarPrefs
			.getState()
			.setSessionsArchived(
				archive ? selectedSessions.map(session => session.path) : selectedSessions.flatMap(archivedLine),
				archive,
			);
		endSelection();
	};
	// Keys in selection mode, ahead of the window's own handlers (capture), so
	// the Escape that ends a selection never also aborts the running turn:
	// Escape leaves it, and with focus in the sidebar ⌘A selects every row shown
	// and ⌫/Delete asks to delete the selection. A text field, dialog or menu
	// keeps its keys.
	const selecting = selection !== null;
	const selectionKeys = useRef({ selectAll: () => {}, deleteSelected: () => {} });
	selectionKeys.current = {
		selectAll: () => startSelection(visibleSessions.map(session => session.path)),
		deleteSelected: () => {
			if (selectedSessions.length > 0) setPendingDelete({ kind: "selection", sessions: selectedSessions });
		},
	};
	useEffect(() => {
		if (!selecting) return;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.defaultPrevented || isImeKeyEvent(event)) return;
			if (document.querySelector('[role="dialog"], [role="menu"]')) return;
			const target = event.target instanceof HTMLElement ? event.target : null;
			if (target?.closest("input, textarea, [contenteditable='true']")) return;
			const inSidebar = target?.closest(".omp-session-sidebar") != null;
			const command = event.metaKey || event.ctrlKey;
			if (event.key === "Escape") {
				setSelection(null);
				selectionAnchor.current = null;
			} else if (inSidebar && command && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "a") {
				selectionKeys.current.selectAll();
			} else if (inSidebar && !command && (event.key === "Backspace" || event.key === "Delete")) {
				selectionKeys.current.deleteSelected();
			} else {
				return;
			}
			event.preventDefault();
			event.stopPropagation();
		};
		window.addEventListener("keydown", onKeyDown, true);
		return () => window.removeEventListener("keydown", onKeyDown, true);
	}, [selecting]);

	const rowActionButton =
		"omp-sidebar-action flex size-6 shrink-0 items-center justify-center rounded-md text-(--omp-muted) hover:bg-(--omp-selected-bg) hover:text-(--omp-text)";

	const renderSessionRow = (spec: SessionRowSpec) => {
		// Sessions open in a tab list this turn's agents under them (plan/24 §3.1).
		const tab = tabForSession(spec.session);
		if (!tab) return sessionRowElement(spec, null);
		const level = Math.min(spec.depth, 6);
		const layout = {
			offset: level * 14,
			lines: [...spec.guides.map(treeLineX), ...(spec.depth > 0 && spec.moreSiblings ? [treeLineX(level)] : [])],
			trunk: spec.expanded && spec.childCount > 0,
		};
		return (
			<div key={spec.session.path} className={cx("space-y-px", SIDEBAR_CULL)}>
				<SessionAgentsScope layout={layout} sessionKey={spec.session.path} tabId={tab.id}>
					{agents => sessionRowElement(spec, agents, true)}
				</SessionAgentsScope>
			</div>
		);
	};

	/** One section's rows. Child sessions sit under their parent; a pair's rows share a frame. */
	const renderSessionRows = (list: SessionListPreview, listId: string) => {
		const specs = list.rows;
		const rows: ReactNode[] = [];
		for (let index = 0; index < specs.length; index++) {
			const spec = specs[index];
			if (!spec) continue;
			if (spec.frame && spec.pair) {
				const framed: SessionRowSpec[] = [];
				while (specs[index]?.frame === spec.frame) framed.push(specs[index++] as SessionRowSpec);
				index--;
				rows.push(
					<div
						key={spec.pair.key}
						data-sidebar-pair
						data-on-screen={spec.pair.onScreen || undefined}
						className="omp-sidebar-pair space-y-px"
					>
						{framed.map(renderSessionRow)}
					</div>,
				);
				continue;
			}
			rows.push(renderSessionRow(spec));
		}
		return (
			<>
				{rows}
				{list.hidden > 0 && (
					<button
						type="button"
						data-sidebar-overflow
						aria-expanded={list.expanded}
						onClick={() => void toggleListExpanded(listId)}
						className="flex h-8 w-full items-center gap-1 rounded-md ps-2 text-start text-omp-sm text-(--omp-muted) hover:bg-(--omp-sidebar-item-hover) hover:text-(--omp-text)"
					>
						<ChevronDown aria-hidden="true" size={13} className={cx("shrink-0", list.expanded && "rotate-180")} />
						{list.expanded
							? t("sidebar.sessions.showLess")
							: t("sidebar.sessions.showMore", { count: list.hidden })}
					</button>
				)}
			</>
		);
	};

	const sessionRowElement = (spec: SessionRowSpec, agents: SidebarAgentsInfo | null, wrapped = false) => {
		const session = spec.session;
		const inPairFrame = spec.inPair;
		const active = session.id === sessionId;
		const tabSignal = sessionTabSignal(session);
		const waiting = active && awaitingConfirmation;
		const externalRunning = tabSignal === null && isSessionBusy(session);
		const switching = switchPendingTo === session.id;
		const working = !waiting && (tabSignal?.active === true || externalRunning);
		const showTime = !waiting && !working && !switching;
		const signalLabel = waiting
			? t("sidebar.signal.waiting")
			: switching
				? t("sidebar.loading")
				: tabSignal
					? t(tabSignal.labelKey)
					: externalRunning
						? t("sidebar.signal.running")
						: t(STATUS_LABEL_KEY[session.status]);
		const signalColor = waiting
			? "var(--omp-warning)"
			: (tabSignal?.color ?? (externalRunning ? "var(--omp-accent)" : STATUS_COLOR[session.status]));
		const title = sessionDisplayTitle(session, t("sidebar.untitled"));
		const showSignal =
			!showTime || (signalColor !== "var(--omp-dim)" && (tabSignal !== null || session.status !== "complete"));
		const renaming = renamingSessionPath === session.path;
		const pinned = pinnedSessionPaths.has(session.path);
		const timestamp = showTime ? modifiedAt(session) : 0;
		const modified = timestamp > 0 ? new Date(timestamp).toISOString() : null;
		const selected = selection?.has(session.path) === true;
		const menuOpen = sessionMenu?.session.path === session.path;
		const SelectIcon = selected ? SquareCheck : Square;
		// A pair split across sections can't share a frame: its rows carry a mark,
		// and hovering one lights the other.
		const pair = sessionPairs.get(session.path);
		const partnerSession = pair
			? sessions.find(entry => entry.path === (pair.first === session.path ? pair.second : pair.first))
			: undefined;
		const PairIcon = pair?.axis === "rows" ? Rows2 : Columns2;
		// One disclosure per row: this turn's agents of an open tab, the child
		// sessions listed under it, or both. It shows open while either is, and
		// opens or closes both together.
		const agentsOpen = agents?.expanded === true;
		const familyShown = spec.childCount > 0 && spec.expanded;
		const setDisclosure = (open: boolean) => {
			if (agents && agents.expanded !== open) agents.toggle();
			if (spec.childCount > 0) setFamilyOpen(session.path, open);
		};
		const disclosure =
			agents || spec.childCount > 0
				? {
						expanded: agentsOpen || familyShown,
						allOpen: (!agents || agentsOpen) && (spec.childCount === 0 || familyShown),
						set: setDisclosure,
						toggle: () => setDisclosure(!(agentsOpen || familyShown)),
					}
				: null;
		const disclosureLabel = disclosure?.expanded
			? t(agents ? "agents.sidebar.collapse" : "sidebar.subsessions.collapse")
			: t(agents ? "agents.sidebar.expand" : "sidebar.subsessions.expand");
		const level = Math.min(spec.depth, 6);
		const lineX = treeLineX;
		return (
			<div
				key={session.path}
				role="button"
				data-pair-key={pair?.key}
				data-pair-hover={(pair && !inPairFrame && hoveredPair === pair.key) || undefined}
				onMouseEnter={pair && !inPairFrame ? () => setHoveredPair(pair.key) : undefined}
				onMouseLeave={pair && !inPairFrame ? () => setHoveredPair(null) : undefined}
				tabIndex={0}
				aria-pressed={selecting ? selected : undefined}
				aria-expanded={disclosure && !selecting ? disclosure.expanded : undefined}
				onClick={event => {
					if (selecting || event.metaKey || event.ctrlKey || (event.shiftKey && selectionAnchor.current)) {
						clickToSelect(session, event);
						return;
					}
					selectionAnchor.current = session.path;
					void openSession(session);
				}}
				onContextMenu={event => setSessionMenu({ anchor: anchorFromEvent(event), session })}
				onKeyDown={event => {
					// Only the row itself: Enter inside a nested control (rename
					// input, action buttons) must not also switch the session.
					if (event.target !== event.currentTarget) return;
					if (disclosure && !selecting && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
						event.preventDefault();
						if (event.key === "ArrowRight" && !disclosure.allOpen) disclosure.set(true);
						if (event.key === "ArrowLeft" && disclosure.expanded) disclosure.set(false);
						return;
					}
					if (selecting && (event.key === "Enter" || event.key === " ")) {
						event.preventDefault();
						clickToSelect(session, event);
					} else if (event.key === "Enter") void openSession(session);
				}}
				aria-current={(active && !selecting && !agents?.pageShown) || undefined}
				data-active={active}
				data-selected={selected || undefined}
				data-switch-pending={switching || undefined}
				data-session-kind={session.kind ?? "agent"}
				data-session-depth={spec.depth > 0 ? spec.depth : undefined}
				data-session-parent={spec.parentPath}
				style={level > 0 ? { paddingInlineStart: 8 + level * 14 } : undefined}
				className={cx(
					"omp-sidebar-session-row omp-sidebar-tree-row flex h-8 cursor-pointer items-center rounded-md pe-1 ps-2 select-none",
					!wrapped && SIDEBAR_CULL,
				)}
			>
				{level > 0 && (
					<>
						<span aria-hidden className="omp-sidebar-agent-elbow" style={{ left: lineX(level) }} />
						{spec.moreSiblings && (
							<span aria-hidden className="omp-sidebar-agent-guide" style={{ left: lineX(level) }} />
						)}
						{spec.guides.map(depth => (
							<span
								aria-hidden
								className="omp-sidebar-agent-guide omp-sidebar-agent-guide--full"
								key={depth}
								style={{ left: lineX(depth) }}
							/>
						))}
					</>
				)}
				<span className="me-1 flex w-4 shrink-0 justify-center">
					{selecting ? (
						<SelectIcon
							aria-hidden="true"
							size={14}
							strokeWidth={1.5}
							className={selected ? "text-(--omp-accent)" : "text-(--omp-muted)"}
						/>
					) : disclosure ? (
						<button
							type="button"
							tabIndex={-1}
							aria-label={disclosureLabel}
							onClick={event => {
								event.stopPropagation();
								disclosure.toggle();
							}}
							className={cx(
								"flex size-4 items-center justify-center rounded hover:text-(--omp-text)",
								!disclosure.expanded && (spec.holdsActive || agents?.working)
									? "text-(--omp-accent)"
									: "text-(--omp-muted)",
							)}
						>
							{disclosure.expanded ? (
								<ChevronDown aria-hidden="true" size={14} strokeWidth={1.5} />
							) : (
								<ChevronRight aria-hidden="true" size={14} strokeWidth={1.5} />
							)}
						</button>
					) : null}
				</span>
				{renaming ? (
					<input
						ref={renameRef}
						value={renameDraft}
						onChange={event => setRenameDraft(event.target.value)}
						onBlur={event => commitRename(session, event.currentTarget.value)}
						onKeyDown={event => {
							if (isImeKeyEvent(event)) return;
							if (event.key === "Enter") commitRename(session, event.currentTarget.value);
							onEscape(event, () => setRenamingSessionPath(null));
						}}
						onClick={event => event.stopPropagation()}
						className="min-w-0 flex-1 rounded-md border border-(--omp-input-focus-border) bg-(--omp-input-bg) px-1 py-0.5 text-omp-sm text-(--omp-text) outline-none"
					/>
				) : (
					<SidebarRowTitle
						className={cx(
							"text-omp-sm leading-5",
							active ? "font-medium text-(--omp-text)" : "text-(--omp-text-secondary)",
						)}
						title={title}
					/>
				)}
				{pinned && (
					<Pin
						size={12}
						strokeWidth={1.5}
						className="ms-1 shrink-0 text-(--omp-muted)"
						aria-label={t("sidebar.pinned")}
					/>
				)}
				{pair && !inPairFrame && (
					<PairIcon
						size={12}
						strokeWidth={1.5}
						className={cx("ms-1 shrink-0", pair.onScreen ? "text-(--omp-accent)" : "text-(--omp-muted)")}
						aria-label={t("sidebar.pairedWith", {
							title: partnerSession ? sessionDisplayTitle(partnerSession, t("sidebar.untitled")) : "",
						})}
					/>
				)}
				{!renaming && (
					<span className="omp-sidebar-row-end ms-1">
						<span className="omp-sidebar-row-meta flex items-center justify-end gap-1 pe-1 text-omp-xs tabular-nums text-(--omp-muted)">
							<span
								data-sidebar-session-status
								role="img"
								aria-label={signalLabel}
								title={signalLabel}
								className={showSignal ? "flex shrink-0 items-center" : "sr-only"}
								style={{ color: signalColor }}
							>
								{working || switching ? (
									<LoaderCircle
										aria-hidden="true"
										size={14}
										strokeWidth={1.5}
										className="motion-safe:animate-spin"
									/>
								) : showSignal ? (
									<span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
								) : null}
							</span>
							{modified && <time dateTime={modified}>{formatTimeAgo(modified, { compact: true })}</time>}
						</span>
						{showTime && !selecting && (
							<button
								type="button"
								title={t("titlebar.actions")}
								aria-label={t("titlebar.actions")}
								aria-haspopup="menu"
								aria-expanded={menuOpen}
								className={cx(rowActionButton, "omp-sidebar-row-menu")}
								onClick={event => {
									event.stopPropagation();
									const rect = event.currentTarget.getBoundingClientRect();
									setSessionMenu(menuOpen ? null : { anchor: { x: rect.left, y: rect.bottom + 4 }, session });
								}}
							>
								<MoreHorizontal aria-hidden="true" size={14} strokeWidth={1.5} />
							</button>
						)}
					</span>
				)}
			</div>
		);
	};

	/** One collapsible group header with optional project actions. */
	const renderGroupHeader = useCallback(({
		id,
		name,
		expandable = true,
		icon: Icon,
		collapsedState,
		onToggle,
		pinned,
		actions,
		onContextMenu,
		current,
		reorderable,
	}: {
		id: string;
		name: string;
		expandable?: boolean;
		icon: LucideIcon;
		collapsedState: boolean;
		onToggle: () => void;
		pinned?: boolean;
		actions?: ReactNode;
		onContextMenu?: (event: ReactMouseEvent) => void;
		current?: boolean;
		reorderable?: boolean;
	}) => (
		<div
			data-workspace-group={id.startsWith("__") ? undefined : id}
			draggable={reorderable || undefined}
			data-workspace-drop={dropTarget?.cwd === id ? dropTarget.side : undefined}
			onDragStart={
				reorderable
					? event => {
							draggedWorkspace.current = id;
							event.dataTransfer.effectAllowed = "move";
							event.dataTransfer.setData("application/x-omp-workspace", id);
						}
					: undefined
			}
			onDragOver={
				reorderable
					? event => {
							const from = draggedWorkspace.current;
							if (!from || !canMoveWorkspace(from, id)) return;
							event.preventDefault();
							event.dataTransfer.dropEffect = "move";
							const side = dragSide(event);
							setDropTarget(previous =>
								previous?.cwd === id && previous.side === side ? previous : { cwd: id, side },
							);
						}
					: undefined
			}
			onDragLeave={
				reorderable
					? event => {
							if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))
								return;
							setDropTarget(previous => (previous?.cwd === id ? null : previous));
						}
					: undefined
			}
			onDrop={
				reorderable
					? event => {
							const from = draggedWorkspace.current;
							if (!from || !canMoveWorkspace(from, id)) return;
							event.preventDefault();
							moveWorkspace(from, id, dragSide(event));
							clearWorkspaceDrag();
						}
					: undefined
			}
			onDragEnd={reorderable ? clearWorkspaceDrag : undefined}
			onContextMenu={onContextMenu}
			className={cx(
				"omp-sidebar-workspace-row omp-sidebar-tree-row group/folder flex h-8 w-full items-center rounded-md pe-1 ps-2 text-omp-sm",
				current ? "text-(--omp-text)" : "text-(--omp-text-secondary)",
				reorderable && "select-none",
				dropTarget?.cwd === id &&
					(dropTarget.side === "before"
						? "shadow-[inset_0_2px_var(--omp-accent)]"
						: "shadow-[inset_0_-2px_var(--omp-accent)]"),
			)}
		>
			<button
				type="button"
				onClick={onToggle}
				aria-expanded={expandable ? !collapsedState : undefined}
				className="flex h-full min-w-0 flex-1 items-center gap-2 rounded-md text-start"
			>
				<span className="grid size-4 shrink-0 place-items-center text-(--omp-muted)">
					<Icon
						aria-hidden="true"
						size={14}
						strokeWidth={1.5}
						className={cx(
							"col-start-1 row-start-1",
							expandable && "group-hover/folder:invisible group-focus-within/folder:invisible",
						)}
					/>
					{expandable && (
						<ChevronRight
							aria-hidden="true"
							size={14}
							strokeWidth={1.5}
							className={cx(
								"invisible col-start-1 row-start-1 group-hover/folder:visible group-focus-within/folder:visible",
								!collapsedState && "rotate-90",
							)}
						/>
					)}
				</span>
				<SidebarRowTitle className="text-start font-medium" title={name} />
				{pinned && (
					<Pin size={12} strokeWidth={1.5} className="shrink-0 text-(--omp-muted)" aria-label={t("sidebar.pinned")} />
				)}
			</button>
			{actions}
		</div>
	), [canMoveWorkspace, clearWorkspaceDrag, dragSide, dropTarget, moveWorkspace, t]);
	const openGroupMenuPath = groupMenu?.group.cwd;
	const projectHeaders = useMemo(() => {
		const headers = new Map<string, ReactNode>();
		if (lane !== "code") return headers;
		for (const group of groups) {
			const groupCollapsed = collapsed[group.cwd] ?? false;
			const menuOpen = openGroupMenuPath === group.cwd;
			headers.set(group.cwd, renderGroupHeader({
				id: group.cwd,
				name: group.name,
				expandable: group.sessions.length > 0,
				icon: group.sessions.length > 0 && !groupCollapsed ? FolderOpen : Folder,
				collapsedState: groupCollapsed,
				onToggle: () => {
					if (group.sessions.length > 0) void setListCollapsed(group.cwd, !groupCollapsed);
					else startProjectSession(group.cwd);
				},
				pinned: pinnedGroupPaths.has(group.cwd),
				current: group.cwd === cwd,
				reorderable: groups.length > 1 && !selecting,
				onContextMenu: event => setGroupMenu({ anchor: anchorFromEvent(event), group }),
				actions: (
					<span className="ms-1 flex shrink-0 items-center gap-0.5">
						<button
							type="button"
							title={t("sidebar.menu.newAgentHere")}
							aria-label={t("sidebar.menu.newAgentHere")}
							className={rowActionButton}
							onClick={() => startProjectSession(group.cwd)}
						>
							<Plus aria-hidden="true" size={15} strokeWidth={1.75} />
						</button>
						<button
							type="button"
							title={t("sidebar.groupMenu")}
							aria-label={t("sidebar.groupMenu")}
							aria-haspopup="menu"
							aria-expanded={menuOpen}
							className={cx(rowActionButton, "omp-sidebar-row-menu")}
							onClick={event => {
								const rect = event.currentTarget.getBoundingClientRect();
								setGroupMenu(menuOpen ? null : { anchor: { x: rect.left, y: rect.bottom + 4 }, group });
							}}
						>
							<MoreHorizontal aria-hidden="true" size={14} strokeWidth={1.5} />
						</button>
					</span>
				),
			}));
		}
		return headers;
	}, [
		collapsed,
		cwd,
		groups,
		lane,
		openGroupMenuPath,
		pinnedGroupPaths,
		renderGroupHeader,
		selecting,
		setListCollapsed,
		startProjectSession,
		t,
	]);

	interface NavigationItem {
		id: string;
		fixedPin?: boolean;
		page?: WorkspacePageId;
		active?: boolean;
		icon: LucideIcon;
		label: string;
		title?: string;
		shortcut?: string;
		/** Count of things waiting for the person (e.g. learned skills to review). */
		badge?: number;
		/** Something finished that the user has not looked at yet: a red dot. */
		unread?: boolean;
		onClick: () => void;
	}
	// Keep session actions and personal shortcuts visible; group the rest by purpose.
	const primaryNavigation: NavigationItem[] = [
		{
			id: "commands",
			icon: Command,
			label: t("titlebar.commands"),
			shortcut: actionChords.get("palette")?.[0],
			title: paletteShortcut ? t("titlebar.commandsHint", { shortcut: paletteShortcut }) : t("titlebar.commands"),
			onClick: () => useUiStore.getState().openCommandPalette(),
		},
		{
			id: "search",
			icon: TextSearch,
			label: t("titlebar.search"),
			title: t("titlebar.searchHint"),
			shortcut: actionChords.get("search.conversations")?.[0],
			onClick: () => useUiStore.getState().openConversationSearch(),
		},
	];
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
				useUiStore.getState().returnToConversation();
				useAppPluginsStore.getState().showManager(activeTabId);
				closeToolIndex();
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
							useUiStore.getState().returnToConversation();
							useAppPluginsStore.getState().open(plugin.manifest.id, surface.id);
							closeToolIndex();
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
		{ id: "usage", icon: Coins, label: t("titlebar.usage"), onClick: () => useUiStore.getState().openUsage() },
		{
			id: "stats",
			icon: BarChart3,
			label: t("titlebar.stats"),
			onClick: () => useUiStore.getState().openStatsDashboard(),
		},
	];
	const securityNavigation: NavigationItem = {
		id: "security",
		page: "security",
		fixedPin: true,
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
	const indexedNavigation = new Map(toolGroups.flatMap(group => group.items.map(item => [item.id, item] as const)));
	const pinnedNavigation = pinnedNav
		.map(id => indexedNavigation.get(id))
		.filter((item): item is NavigationItem => item !== undefined && !item.fixedPin);
	const navigationRow =
		"omp-pressable group/nav flex h-9 w-full min-w-0 items-center gap-2.5 rounded-lg px-2 text-left text-omp-md text-[var(--omp-text-secondary)] hover:bg-[var(--omp-sidebar-item-hover)] hover:text-[var(--omp-text)]";
	const renderNavigationItem = (item: NavigationItem) => {
		const Icon = item.icon;
		const selected = item.active ?? (item.page !== undefined && item.page === workspacePage);
		return (
			<button
				aria-current={selected ? "page" : undefined}
				key={item.id}
				type="button"
				onClick={item.onClick}
				data-command-center-entry={item.id === "commands" ? true : undefined}
				title={item.title}
				className={cx(navigationRow, selected && "bg-(--omp-sidebar-item-hover) font-medium")}
			>
				<Icon aria-hidden="true" className="shrink-0 text-[var(--omp-muted)]" size={16} strokeWidth={1.75} />
				<span className="min-w-0 flex-1 truncate">{item.label}</span>
				{item.fixedPin && (
					<Pin aria-label={t("sidebar.pinned")} className="shrink-0 text-(--omp-muted)" size={12} />
				)}
				{item.unread && (
					<span
						role="img"
						aria-label={t("notices.unread", { count: unreadNotices })}
						data-nav-unread=""
						className="size-2 shrink-0 rounded-full bg-(--omp-error)"
					/>
				)}
				{item.badge ? (
					<span className="shrink-0 rounded-full bg-(--omp-accent-dim) px-1.5 text-omp-xxs font-medium tabular-nums text-(--omp-accent)">
						{item.badge}
					</span>
				) : null}
				{!item.badge && item.shortcut && (
					<span className="shrink-0 text-omp-xs tracking-wide text-[var(--omp-dim)] opacity-0 transition-opacity group-hover/nav:opacity-100 group-focus-visible/nav:opacity-100">
						{item.shortcut}
					</span>
				)}
			</button>
		);
	};

	const utilityButton =
		"omp-pressable flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--omp-muted)] hover:bg-[var(--omp-selected-bg)] hover:text-[var(--omp-text)]";
	const renderToolWithPin = (item: NavigationItem, location: "index" | "pinned") => {
		const pinned = location === "pinned" || pinnedNav.includes(item.id);
		const PinIcon = pinned ? PinOff : Pin;
		const label = t(pinned ? "sidebar.menu.unpin" : "sidebar.menu.pin");
		return (
			<div
				key={item.id}
				data-sidebar-index-item={location === "index" ? item.id : undefined}
				className="omp-sidebar-tool-group flex min-w-0 items-center"
			>
				{renderNavigationItem(item)}
				{!item.fixedPin && (
					<button
						type="button"
						aria-label={`${label}: ${item.label}`}
						title={label}
						onClick={() => void toggleNavPin(item.id)}
						className={cx(utilityButton, pinned && "text-(--omp-accent)")}
					>
						<PinIcon aria-hidden="true" size={13} fill={pinned ? "currentColor" : "none"} />
					</button>
				)}
			</div>
		);
	};
	const hasHiddenNotices = unreadNotices > 0 && !pinnedNav.includes("scheduled-tasks");
	const hiddenNavReviews =
		(pinnedNav.includes("memory") ? 0 : pendingSkillReviews) +
		(pinnedNav.includes("scheduled-tasks") ? 0 : pendingTaskReviews);
	return (
		<>
			<SidebarRail>
				<div aria-hidden className="omp-window-caption drag-region" />
				{/* Primary action + navigation. */}
				<div className="shrink-0 px-3 pt-2 pb-4" data-sidebar-navigation>
					{/* The lane switch stays visible above the list: it decides which
					    sessions the list below holds, so it reads as a heading, not a
					    setting buried in a menu. */}
					<div className="mb-3 flex items-center gap-1.5">
						<div className="omp-segmented flex-1" role="group" aria-label={t("sidebar.mode.aria")}>
							<Glide activeKey={lane} selector='[aria-pressed="true"]' variant="thumb" />
							{(["code", "work"] as const).map(value => (
								<button
									key={value}
									type="button"
									aria-pressed={lane === value}
									title={t(value === "code" ? "sidebar.mode.codeDescription" : "sidebar.mode.workDescription")}
									onClick={() => void useSidebarPrefs.getState().setLane(value)}
									className="flex h-7 flex-1 items-center justify-center px-2 text-omp-sm font-medium"
								>
									{t(value === "code" ? "sidebar.mode.code" : "sidebar.mode.work")}
								</button>
							))}
						</div>
					</div>
					<div className="mb-2 flex items-center gap-1">
						<button
							type="button"
							data-sidebar-new-agent
							onClick={startNew}
							className="omp-pressable group/nav flex h-9 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2 text-left text-omp-md font-medium text-[var(--omp-text)] hover:bg-[var(--omp-sidebar-item-hover)]"
						>
							<SquarePen aria-hidden="true" size={16} strokeWidth={1.75} className="shrink-0" />
							<span className="min-w-0 flex-1 truncate">
								{t(lane === "code" ? "sidebar.newCode" : "sidebar.newWork")}
							</span>
						</button>
					</div>
					<div className="space-y-1">
						{primaryNavigation.map(renderNavigationItem)}
						{renderNavigationItem(securityNavigation)}
						{pinnedNavigation.map(item => renderToolWithPin(item, "pinned"))}
					</div>
					<nav
						ref={toolIndexRef}
						aria-label={t("sidebar.navigation.index")}
						className="relative"
						onKeyDown={event => {
							if (toolIndexOpen) {
								onEscape(event, () => {
									closeToolIndex();
									toolIndexTrigger.current?.focus();
								});
							}
						}}
					>
						<button
							ref={toolIndexTrigger}
							id="sidebar-tool-index-trigger"
							type="button"
							aria-expanded={toolIndexOpen}
							aria-controls="sidebar-tool-index"
							onClick={() => void toggleListExpanded("__tools__")}
							className={cx(navigationRow, "mt-1", toolIndexOpen && "bg-(--omp-sidebar-item-hover)")}
						>
							<List aria-hidden="true" className="shrink-0 text-(--omp-muted)" size={16} strokeWidth={1.75} />
							<span className="min-w-0 flex-1 truncate">{t("sidebar.navigation.index")}</span>
							{!toolIndexOpen && hasHiddenNotices && (
								<span
									role="img"
									aria-label={t("notices.unread", { count: unreadNotices })}
									className="size-2 shrink-0 rounded-full bg-(--omp-error)"
								/>
							)}
							{!toolIndexOpen && hiddenNavReviews > 0 && (
								<span className="shrink-0 rounded-full bg-(--omp-accent-dim) px-1.5 text-omp-xxs font-medium tabular-nums text-(--omp-accent)">
									{hiddenNavReviews}
								</span>
							)}
							<ChevronDown
								aria-hidden="true"
								size={13}
								className={cx("shrink-0", toolIndexOpen && "rotate-180")}
							/>
						</button>
						{createPortal(
							<div
								ref={toolIndexPanelRef}
								id="sidebar-tool-index"
								role="region"
								aria-labelledby="sidebar-tool-index-trigger"
								hidden={!toolIndexOpen}
								className="omp-sidebar-tool-index"
								style={toolIndexPosition}
							>
								{toolIndexOpen &&
									toolGroups.map(group => (
										<section key={group.id} aria-labelledby={`sidebar-tools-${group.id}`} className="mt-2">
											<h2
												id={`sidebar-tools-${group.id}`}
												className="px-2 text-omp-xs font-medium text-(--omp-dim)"
											>
												{group.label}
											</h2>
											{group.items.map(item => renderToolWithPin(item, "index"))}
										</section>
									))}
							</div>,
							document.body,
						)}
					</nav>
				</div>

				<div className="omp-sidebar-projects-header mx-2 mb-1 flex h-8 shrink-0 items-center gap-1 px-1">
					<span className="min-w-0 flex-1 truncate ps-1 text-omp-xs font-medium text-(--omp-muted)">
						{t("sidebar.projects")}
					</span>
					<button
						type="button"
						aria-label={t("workspaces.add")}
						title={t("workspaces.add")}
						onClick={() =>
							void pickWorkspaceDirectory()
								.then(path => (path ? useSidebarPrefs.getState().addWorkspace(path) : undefined))
								.catch(error =>
									toast({
										variant: "error",
										title: t("titlebar.openProjectFailed"),
										message: String(error),
									}),
								)
						}
						className={rowActionButton}
					>
						<FolderPlus aria-hidden="true" size={14} strokeWidth={1.5} />
					</button>
					<button
						type="button"
						data-sidebar-select
						aria-pressed={selecting}
						aria-label={t("sidebar.bulk.select")}
						onClick={() => (selecting ? endSelection() : startSelection([]))}
						title={t("sidebar.bulk.selectHint", {
							toggle: formatKeybinding(PRIMARY_MODIFIER),
							range: formatKeybinding("⇧"),
						})}
						className={rowActionButton}
					>
						<ListChecks aria-hidden="true" size={14} strokeWidth={1.5} />
					</button>
					{isLoading && sessions.length === 0 && (
						<span
							role="status"
							aria-label={t("sidebar.loading")}
							className="flex size-6 shrink-0 items-center justify-center text-(--omp-muted)"
						>
							<LoaderCircle aria-hidden="true" size={14} strokeWidth={1.5} className="motion-safe:animate-spin" />
						</span>
					)}
				</div>

				<div className="omp-sidebar-list relative min-h-0 flex-1 overflow-y-auto px-2 pb-3 [overflow-anchor:none]">
					{listError && sessions.length > 0 && (
						<p role="alert" className="mx-2 mb-1 break-words text-omp-xs text-[var(--omp-error)]">
							{t("sidebar.stale")}: {listError}
						</p>
					)}
					{listError && sessions.length === 0 && (
						<div className="mx-1 mt-2 flex flex-col items-center gap-2 px-4 py-6 text-center">
							<div className="text-omp-md font-medium text-[var(--omp-error)]">{t("sidebar.loadFailed")}</div>
							<div className="break-words text-omp-xs text-[var(--omp-muted)]">{listError}</div>
							<Button icon={<RefreshCw size={12} />} onClick={() => refresh(true)} size="sm" variant="secondary">
								{t("common.retry")}
							</Button>
						</div>
					)}
					{!isLoading &&
						!listError &&
						(lane === "work"
							? workSessions.length === 0
							: groups.length === 0 && projectlessSessions.length === 0) && (
							<div className="omp-sidebar-empty px-2 py-2 text-omp-sm leading-relaxed text-[var(--omp-dim)]">
								{t(lane === "work" ? "sidebar.emptyWork" : "sidebar.emptyCode")}
							</div>
						)}
					{lane === "code" &&
						groups.map(group => {
							const preview = projectRows.get(group.cwd);
							return (
								<div key={group.cwd} className="mb-0.5">
									{projectHeaders.get(group.cwd)}
									{preview && (
										<div className="omp-sidebar-group-content space-y-px" data-session-group={group.cwd}>
											{renderSessionRows(preview, group.cwd)}
										</div>
									)}
								</div>
							);
						})}
					{lane === "work" && workSessions.length > 0 && (
						<div className="mb-1" data-work-section>
							{renderGroupHeader({
								id: "__work__",
								name: t("sidebar.work"),
								icon: SquareTerminal,
								collapsedState: workCollapsed,
								onToggle: () => void setListCollapsed("__work__", !workCollapsed),
							})}
							{workRows && (
								<div className="omp-sidebar-group-content space-y-px" data-session-group="__work__">
									{renderSessionRows(workRows, "__work__")}
								</div>
							)}
						</div>
					)}
					{lane === "code" && projectlessSessions.length > 0 && (
						<div className="mb-1" data-projectless-section>
							{renderGroupHeader({
								id: "__projectless__",
								name: t("sidebar.recent"),
								icon: MessageCircle,
								collapsedState: projectlessCollapsed,
								onToggle: () => void setListCollapsed("__projectless__", !projectlessCollapsed),
							})}
							{projectlessRows && (
								<div className="omp-sidebar-group-content space-y-px" data-session-group="__projectless__">
									{renderSessionRows(projectlessRows, "__projectless__")}
								</div>
							)}
						</div>
					)}
					{laneArchived.length > 0 && (
						<div className="mt-2 mb-1" data-archived-section>
							{renderGroupHeader({
								id: "__archived__",
								name: t("sidebar.archived"),
								icon: Archive,
								collapsedState: archivedCollapsed,
								onToggle: () => void setListCollapsed("__archived__", !archivedCollapsed),
							})}
							{archiveRows && (
								<div className="omp-sidebar-group-content space-y-px" data-session-group="__archived__">
									{renderSessionRows(archiveRows, archiveListId)}
								</div>
							)}
						</div>
					)}
				</div>

				{/* Bulk actions for the selected rows. */}
				{selecting && (
					<div
						role="toolbar"
						aria-label={t("sidebar.bulk.label")}
						data-sidebar-bulk
						className="@container flex h-10 shrink-0 items-center gap-0.5 border-t border-[var(--omp-border-muted)] px-2"
					>
						{/* A narrow rail keeps the number and leaves the words to the tooltip. */}
						<span aria-live="polite" className="min-w-0 flex-1 px-1" title={bulkLabel}>
							<span aria-hidden className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-(--omp-accent-dim) px-1.5 text-omp-xs font-medium tabular-nums text-(--omp-accent) @min-[203px]:hidden">
								{selectedSessions.length}
							</span>
							<span className="sr-only @min-[203px]:not-sr-only @min-[203px]:block truncate text-omp-sm text-[var(--omp-text-secondary)]">
								{bulkLabel}
							</span>
						</span>
						<button
							type="button"
							onClick={() => startSelection(visibleSessions.map(session => session.path))}
							disabled={visibleSessions.length === 0}
							title={t("sidebar.bulk.selectAll")}
							aria-label={t("sidebar.bulk.selectAll")}
							className={cx(utilityButton, "disabled:pointer-events-none disabled:opacity-40")}
						>
							<CheckCheck size={15} strokeWidth={1.75} />
						</button>
						<button
							type="button"
							data-sidebar-bulk-archive
							onClick={() => archiveSelection(!allSelectedArchived)}
							disabled={selectedSessions.length === 0}
							title={allSelectedArchived ? t("sidebar.bulk.unarchive") : t("sidebar.bulk.archive")}
							aria-label={allSelectedArchived ? t("sidebar.bulk.unarchive") : t("sidebar.bulk.archive")}
							className={cx(utilityButton, "disabled:pointer-events-none disabled:opacity-40")}
						>
							{allSelectedArchived ? (
								<ArchiveRestore size={15} strokeWidth={1.75} />
							) : (
								<Archive size={15} strokeWidth={1.75} />
							)}
						</button>
						<button
							type="button"
							data-sidebar-bulk-delete
							onClick={() => setPendingDelete({ kind: "selection", sessions: selectedSessions })}
							disabled={selectedSessions.length === 0}
							title={t("sidebar.bulk.delete")}
							aria-label={t("sidebar.bulk.delete")}
							className={cx(
								utilityButton,
								"hover:!bg-[var(--omp-tool-error-bg)] hover:!text-[var(--omp-error)] disabled:pointer-events-none disabled:opacity-40",
							)}
						>
							<Trash2 size={15} strokeWidth={1.75} />
						</button>
						<button
							type="button"
							onClick={endSelection}
							title={t("sidebar.bulk.cancel")}
							aria-label={t("sidebar.bulk.cancel")}
							className={utilityButton}
						>
							<X size={15} strokeWidth={1.75} />
						</button>
					</div>
				)}

				<AppPluginSlot slot="sidebar.footer" />

				<SidebarQuotas />

				{/* Footer: app-level controls that are not tied to a session. */}
				{/* A container so a narrow sidebar folds Settings to its icon instead of cutting the word. */}
				<div className="@container flex h-12 shrink-0 items-center gap-1.5 border-t border-[var(--omp-border-muted)] px-3 text-omp-md">
					<button
						type="button"
						data-sidebar-settings
						onClick={() => useUiStore.getState().openSettings()}
						title={t("titlebar.settings")}
						aria-label={t("titlebar.settings")}
						className="omp-pressable flex h-7 min-w-0 items-center gap-2 rounded-md px-2 text-omp-md text-[var(--omp-text-secondary)] hover:bg-[var(--omp-selected-bg)] hover:text-[var(--omp-text)]"
					>
						<Settings aria-hidden="true" size={15} strokeWidth={1.75} className="shrink-0" />
						<span className="truncate @max-[14em]:hidden">{t("titlebar.settings")}</span>
					</button>
					<div className="flex-1" />
					<button
						type="button"
						onClick={openThemePicker}
						title={t("themePicker.aria")}
						aria-label={t("themePicker.aria")}
						className={utilityButton}
					>
						<Palette size={15} strokeWidth={1.75} />
					</button>
					<LangSwitcher className="h-7 max-h-7 rounded-md px-1.5 text-omp-sm [&_svg]:size-[14px]" />
				</div>
			</SidebarRail>
			{projectSettings && (
				<ProjectSettingsDialog
					key={projectSettings.cwd}
					cwd={projectSettings.cwd}
					name={projectSettings.name}
					onClose={() => setProjectSettings(null)}
				/>
			)}

			{/* Workspace group menu: project settings, new sessions, pin, delete. */}
			{groupMenu &&
				(() => {
					const groupHasBusySession = groupMenu.group.sessions.some(isSessionBusy);
					const source = groupMenu.group.cwd;
					const position = groups.findIndex(group => group.cwd === source);
					const previous = groups[position - 1];
					const next = position < 0 ? undefined : groups[position + 1];
					return (
						<ContextMenu
							x={groupMenu.anchor.x}
							y={groupMenu.anchor.y}
							onClose={() => setGroupMenu(null)}
							items={[
								{
									id: "group-settings",
									label: t("sidebar.menu.rename"),
									icon: Pencil,
									onSelect: () => {
										setProjectSettings(groupMenu.group);
										setGroupMenu(null);
									},
								},
								{
									id: "group-new-agent",
									label: t("sidebar.menu.newAgentHere"),
									icon: SquareTerminal,
									onSelect: () => {
										setGroupMenu(null);
										startProjectSession(groupMenu.group.cwd);
									},
								},
								{
									id: "group-new-worktree",
									label: t("sidebar.menu.newWorktreeHere"),
									icon: GitBranchPlus,
									onSelect: () => {
										setGroupMenu(null);
										useUiStore.getState().openWorktreeDialog({ baseCwd: groupMenu.group.cwd });
									},
								},
								{
									id: "group-select",
									label: t("sidebar.menu.selectSessions"),
									icon: ListChecks,
									onSelect: () => {
										setGroupMenu(null);
										if (collapsed[source]) void setListCollapsed(source, false);
										startSelection(groupMenu.group.sessions.map(session => session.path));
									},
								},
								{
									id: "group-pin",
									label: pinnedGroupPaths.has(source) ? t("sidebar.menu.unpin") : t("sidebar.menu.pin"),
									icon: pinnedGroupPaths.has(source) ? PinOff : Pin,
									onSelect: () => {
										useSidebarPrefs.getState().toggleGroupPin(groupMenu.group.cwd);
										setGroupMenu(null);
									},
								},
								{
									id: "group-move-up",
									label: t("sidebar.workspace.moveUp"),
									icon: ArrowUp,
									disabled: !previous || !canMoveWorkspace(source, previous.cwd),
									onSelect: () => {
										if (previous) moveWorkspace(source, previous.cwd, "before");
										setGroupMenu(null);
									},
								},
								{
									id: "group-move-down",
									label: t("sidebar.workspace.moveDown"),
									icon: ArrowDown,
									disabled: !next || !canMoveWorkspace(source, next.cwd),
									onSelect: () => {
										if (next) moveWorkspace(source, next.cwd, "after");
										setGroupMenu(null);
									},
								},
								{
									id: "group-delete",
									label: t("common.delete"),
									icon: Trash2,
									danger: true,
									disabled: groupHasBusySession || groupMenu.group.sessions.length === 0,
									disabledReason: t("sidebar.deleteGroupStreaming"),
									onSelect: () => {
										setPendingDelete({ kind: "group", group: groupMenu.group });
										setGroupMenu(null);
									},
								},
							]}
						/>
					);
				})()}

			{/* Session row menu: open variants, per-task rename, pin, and delete. */}
			{sessionMenu &&
				(() => {
					const targetBusy = isSessionBusy(sessionMenu.session);
					return (
						<ContextMenu
							x={sessionMenu.anchor.x}
							y={sessionMenu.anchor.y}
							onClose={() => setSessionMenu(null)}
							items={[
								{
									id: "session-open",
									label: t("sidebar.menu.open"),
									icon: ChevronRight,
									onSelect: () => {
										setSessionMenu(null);
										void openSession(sessionMenu.session);
									},
								},
								{
									id: "session-open-window",
									label: t("sidebar.openInNewWindow"),
									icon: ExternalLink,
									onSelect: () => {
										setSessionMenu(null);
										void openSessionInNewWindow(sessionMenu.session);
									},
								},
								{
									id: "session-rename",
									label: t("sidebar.rename"),
									icon: Pencil,
									disabled: targetBusy,
									disabledReason: t("sidebar.menu.taskRunning"),
									onSelect: () => {
										setSessionMenu(null);
										startRename(sessionMenu.session);
									},
								},
								{
									id: "session-pin",
									label: pinnedSessionPaths.has(sessionMenu.session.path)
										? t("sidebar.menu.unpin")
										: t("sidebar.menu.pin"),
									icon: pinnedSessionPaths.has(sessionMenu.session.path) ? PinOff : Pin,
									onSelect: () => {
										const pinned = !pinnedSessionPaths.has(sessionMenu.session.path);
										useSidebarPrefs.getState().toggleSessionPin(sessionMenu.session.path);
										setSessionMenu(null);
										void tabRpc.setSessionPinned(sessionMenu.session.id, pinned).then(response => {
											if (!response.success) {
												toast({ variant: "warning", message: t("sidebar.pinSyncFailed") });
											}
										});
									},
								},
								{
									id: "session-archive",
									label: isArchived(sessionMenu.session)
										? t("sidebar.menu.unarchive")
										: t("sidebar.menu.archive"),
									icon: isArchived(sessionMenu.session) ? ArchiveRestore : Archive,
									onSelect: () => {
										setSessionMenu(null);
										// Unarchiving a session in an archived family brings the family back.
										const line = archivedLine(sessionMenu.session);
										void useSidebarPrefs
											.getState()
											.setSessionsArchived(
												line.length > 0 ? line : [sessionMenu.session.path],
												line.length === 0,
											);
									},
								},
								{
									id: "session-select",
									label: t("sidebar.menu.select"),
									icon: ListChecks,
									onSelect: () => {
										setSessionMenu(null);
										startSelection([...(selection ?? []), sessionMenu.session.path]);
									},
								},
								{
									id: "session-delete",
									label: t("common.delete"),
									icon: Trash2,
									danger: true,
									disabled: targetBusy,
									disabledReason: t("sidebar.menu.taskRunning"),
									onSelect: () => {
										setPendingDelete({ kind: "session", session: sessionMenu.session });
										setSessionMenu(null);
									},
								},
							]}
						/>
					);
				})()}

			<ConfirmDialog
				open={pendingDelete !== null}
				title={
					pendingDelete?.kind === "group"
						? t("sidebar.deleteGroupConfirm")
						: pendingDelete?.kind === "selection"
							? t("sidebar.bulk.deleteConfirm", { count: pendingDelete.sessions.length })
							: t("sidebar.deleteConfirm")
				}
				message={
					deleteProgress ? (
						<span className="flex items-center gap-2">
							<LoaderCircle aria-hidden="true" size={14} className="shrink-0 animate-spin" />
							{t("sidebar.bulk.deleting", { done: deleteProgress.done, total: deleteProgress.total })}
						</span>
					) : pendingDelete?.kind === "group" ? (
						t("sidebar.deleteGroupMessage", {
							name: pendingDelete.group.name,
							count: listedCount(pendingDelete.group.sessions),
						})
					) : pendingDelete?.kind === "selection" ? (
						t("sidebar.bulk.deleteMessage", { count: pendingDelete.sessions.length })
					) : pendingDelete?.kind === "session" ? (
						t("sidebar.deleteMessage", {
							name: sessionDisplayTitle(pendingDelete.session, t("sidebar.untitled")),
						})
					) : (
						""
					)
				}
				warning={
					pendingDelete?.kind === "group" || pendingDelete?.kind === "selection"
						? t("sidebar.deleteGroupWarning")
						: undefined
				}
				busy={deleting}
				onConfirm={() => {
					if (pendingDelete?.kind === "group") void confirmDeleteGroup(pendingDelete.group);
					else if (pendingDelete?.kind === "selection") void confirmDeleteSelection(pendingDelete.sessions);
					else if (pendingDelete) void confirmDeleteSession(pendingDelete.session);
				}}
				onCancel={() => setPendingDelete(null)}
			/>
		</>
	);
}
