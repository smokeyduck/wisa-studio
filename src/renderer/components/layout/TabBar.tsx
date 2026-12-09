/** Current session heading and on-demand switcher for live session runtimes. */

import {
	Check,
	ChevronDown,
	ChevronRight,
	Columns2,
	GitBranch,
	MessageCircle,
	MessageCircleQuestion,
	Rows2,
	SplitSquareHorizontal,
	Unlink,
	X,
} from "lucide-react";
import {
	Fragment,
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
import { useAwaitingConfirmationTabIds } from "../../hooks/use-awaiting-confirmation";
import { useSessionList } from "../../hooks/use-session-list";
import { basename, cx } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { onEscape } from "../../lib/keymap";
import { sessionHasContent } from "../../lib/session-title";
import { isSubagentSession } from "../../lib/session-tree";
import { type LiveTabRuntime, performTabClose, tabNeedsCloseConfirm } from "../../lib/tab-close";
import { tabSignalPresentation } from "../../lib/tab-signal";
import { useAgentPagesStore } from "../../stores/agent-pages";
import { useAppPluginsStore } from "../../stores/app-plugins";
import type { ComposerStore } from "../../stores/composer";
import { useComposerStore } from "../../stores/composer";
import { useMascotStore } from "../../stores/mascots";
import type { MessagesStore } from "../../stores/messages";
import { useMessagesStore } from "../../stores/messages";
import type { QueueStore } from "../../stores/queue";
import { useQueueStore } from "../../stores/queue";
import type { SessionStore } from "../../stores/session";
import { useSessionStore } from "../../stores/session";
import { sessionRuntimeStore } from "../../stores/session-runtime-context";
import { useSidebarPrefs } from "../../stores/sidebar-prefs";
import {
	groupOf,
	type SessionTab,
	type TabDropSide,
	type TabUnit,
	tabDisplayTitle,
	tabUnits,
	useTabsStore,
	visibleTabIds,
} from "../../stores/tabs";
import { type TabWidth, useUiStore } from "../../stores/ui";
import { isWorkCwd, useDefaultWorkspace } from "../../stores/workspace-mode";
import { anchorFromEvent, ContextMenu, type ContextMenuAnchor, type ContextMenuItem } from "../common/ContextMenu";
import { TabMascotPerch } from "../mascots/TabMascotPerch";
import { TabSearchMenu } from "./TabSearchMenu";

/** Auto-cancel window for the armed close confirm (injectable for tests). */
const CONFIRM_CLOSE_MS = 3000;

/** Chip width bounds per Settings → GUI → Tab bar: chips shrink to the minimum before the strip scrolls. */
const CHIP_WIDTH: Record<TabWidth, string> = {
	compact: "min-w-24 max-w-36",
	default: "min-w-36 max-w-56",
	wide: "min-w-44 max-w-80",
};

/** Which side of a row (or wrapped chip) a drop belongs to. */
function dropSide(event: ReactDragEvent<HTMLElement>, wrapped: boolean): TabDropSide {
	const bounds = event.currentTarget.getBoundingClientRect();
	const before = wrapped
		? event.clientX < bounds.left + bounds.width / 2
		: event.clientY < bounds.top + bounds.height / 2;
	return before ? "before" : "after";
}

interface ChipDropProps {
	"data-drop"?: TabDropSide;
	onDragOver?: (event: ReactDragEvent<HTMLDivElement>) => void;
	onDragLeave?: (event: ReactDragEvent<HTMLDivElement>) => void;
	onDrop?: (event: ReactDragEvent<HTMLDivElement>) => void;
}

function TabChip({
	tab,
	active,
	visible,
	label,
	workspaceLabel,
	width,
	paired,
	needsReply,
	dropProps,
	confirmingClose,
	closeNeedsConfirm,
	onArmClose,
	onConfirmClose,
	onCancelClose,
	onContextMenu,
	onKeyboardNavigate,
	onOpenMascotOffice,
	mascotOfficeOpen,
}: {
	tab: SessionTab;
	active: boolean;
	visible: boolean;
	label: string;
	workspaceLabel: string;
	width: TabWidth;
	/** A half of a merged split-pair chip: the pair draws the frame and takes drops. */
	paired: boolean;
	needsReply: boolean;
	/** Reorder drop target wiring for a single chip (a pair's frame takes it instead). */
	dropProps?: ChipDropProps;
	confirmingClose: boolean;
	closeNeedsConfirm: boolean;
	onArmClose: () => void;
	onConfirmClose: () => void;
	onCancelClose: () => void;
	onContextMenu: (event: ReactMouseEvent<HTMLDivElement>) => void;
	onKeyboardNavigate: (key: string) => void;
	onOpenMascotOffice?: () => void;
	mascotOfficeOpen?: boolean;
}) {
	const t = useT();
	const waitingLabel = t("tabs.needsReply");
	const switchTab = useTabsStore(s => s.switchTab);
	const closable = useTabsStore(s => s.tabs.length > 1);
	// The active tab's live stream state sharpens the signal between status pushes.
	const activeRuntime = useSessionStore(s =>
		active ? s.isStreaming || s.isCompacting || s.isBackgroundCompacting : false,
	);
	const signal = tabSignalPresentation(tab, activeRuntime);
	const signalLabel = needsReply ? waitingLabel : t(signal.labelKey);
	const idle = !signal.active && signal.color === "var(--omp-dim)";
	const showWorkspace = width !== "compact" && !needsReply && workspaceLabel !== label;
	const select = () => {
		useAppPluginsStore.getState().close();
		if (useAgentPagesStore.getState().shown[tab.id]) useAgentPagesStore.getState().show(tab.id, null);
		void switchTab(tab.id);
	};

	const pose = needsReply
		? "waiting"
		: signal.running
			? "working"
			: tab.unreadDone && tab.attention !== "failed"
				? "done"
				: active && idle && tab.status === "ready"
					? "idle"
					: "still";
	return (
		<div
			id={`omp-tab-${tab.id}`}
			role="tab"
			draggable
			aria-selected={active}
			tabIndex={active ? 0 : -1}
			data-visible={visible || undefined}
			data-needs-reply={needsReply || undefined}
			{...dropProps}
			onClick={select}
			onContextMenu={onContextMenu}
			onDragStart={(event: ReactDragEvent<HTMLDivElement>) => {
				event.dataTransfer.effectAllowed = "move";
				event.dataTransfer.setData("application/x-omp-tab", tab.id);
				window.dispatchEvent(new CustomEvent("omp:tab-drag", { detail: { tabId: tab.id } }));
			}}
			onDragEnd={() => window.dispatchEvent(new CustomEvent("omp:tab-drag", { detail: { tabId: null } }))}
			onKeyDown={event => {
				// Only the tab itself: Enter on a nested close/confirm button must
				// activate that button, not switch tabs.
				if ((event.key === "Enter" || event.key === " ") && event.target === event.currentTarget) {
					event.preventDefault();
					select();
					return;
				}
				if (
					["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key) &&
					event.target === event.currentTarget
				) {
					event.preventDefault();
					onKeyboardNavigate(event.key);
				}
			}}
			title={`${label} - ${workspaceLabel}${tab.worktree ? ` - ${tab.worktree.branch}` : ""}${needsReply ? ` - ${waitingLabel}` : ""}`}
			className={cx(
				"omp-tab-chip no-drag relative flex shrink cursor-pointer items-center gap-2 select-none",
				CHIP_WIDTH[width],
				paired ? "rounded-sm ps-2" : "omp-tab-unit rounded-md ps-3",
				width === "compact" ? "text-omp-md" : "text-omp-lg",
				closable ? "pe-1.5" : "pe-3",
				needsReply && "omp-tab-attention",
				!onOpenMascotOffice && "overflow-hidden",
			)}
		>
			{onOpenMascotOffice && (
				<TabMascotPerch
					tab={tab}
					label={label}
					pose={pose}
					officeOpen={active && mascotOfficeOpen === true}
					onOpenOffice={() => {
						select();
						onOpenMascotOffice();
					}}
				/>
			)}
			{needsReply ? (
				<MessageCircleQuestion size={14} className="omp-tab-attention-icon shrink-0" aria-label={signalLabel} />
			) : (
				<span
					role="img"
					aria-label={signalLabel}
					title={signalLabel}
					className={
						idle ? "sr-only" : cx("omp-signal-light omp-tab-signal", signal.active && "omp-signal-light--active")
					}
					style={{ color: signal.color }}
				/>
			)}
			{tab.worktree && (
				<GitBranch
					size={13}
					className="shrink-0 text-(--omp-text-secondary)"
					aria-label={t("tabs.kind.worktree")}
				/>
			)}
			{tab.kind === "chat" && (
				<MessageCircle
					size={13}
					className="shrink-0 text-(--omp-text-secondary)"
					aria-label={t("tabs.kind.chat")}
				/>
			)}
			{confirmingClose ? (
				<span className="min-w-0 truncate text-[var(--omp-error)]" title={t("tabs.confirmClose")}>
					{t("tabs.confirmClose")}
				</span>
			) : (
				<span className="min-w-0 flex-1 leading-[1.2]">
					<span className="omp-tab-title block truncate" data-tab-title>
						{label}
					</span>
					{needsReply && (
						<span className="omp-tab-attention-label block truncate text-omp-xxs font-semibold">
							{waitingLabel}
						</span>
					)}
					<span
						className={showWorkspace ? "block truncate text-omp-xxs text-(--omp-muted)" : "sr-only"}
						data-tab-workspace
					>
						{workspaceLabel}
					</span>
				</span>
			)}
			{closable &&
				(confirmingClose ? (
					<span className="flex shrink-0 items-center gap-0.5">
						<button
							type="button"
							aria-label={t("common.confirm")}
							title={t("tabs.confirmClose")}
							onClick={event => {
								event.stopPropagation();
								onConfirmClose();
							}}
							className="omp-pressable flex h-4 w-4 items-center justify-center rounded bg-[var(--omp-tool-error-bg)] text-[var(--omp-error)] hover:brightness-110"
						>
							<Check size={11} strokeWidth={3} />
						</button>
						<button
							type="button"
							aria-label={t("common.cancel")}
							title={t("common.cancel")}
							onClick={event => {
								event.stopPropagation();
								onCancelClose();
							}}
							className="omp-pressable flex h-4 w-4 items-center justify-center rounded text-[var(--omp-dim)] hover:bg-[var(--omp-bg-primary)] hover:text-[var(--omp-text)]"
						>
							<X size={11} />
						</button>
					</span>
				) : (
					<button
						type="button"
						aria-label={t("tabs.close")}
						title={t("tabs.close")}
						onClick={event => {
							event.stopPropagation();
							// Live tabs arm the inline confirm (the close kills their
							// run); idle tabs skip the arm but STILL route through the
							// confirm handler — it detours worktree-bound tabs to the
							// cleanup prompt before closing (plan/20).
							if (closeNeedsConfirm) onArmClose();
							else onConfirmClose();
						}}
						className="omp-tab-close flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md"
					>
						<X aria-hidden="true" size={14} />
					</button>
				))}
		</div>
	);
}

/** A split pair's merged chip: one frame around its two tabs, in pane order. */
function PairChip({
	unit,
	onScreen,
	dropProps,
	children,
}: {
	unit: TabUnit;
	onScreen: boolean;
	dropProps: ChipDropProps;
	children: ReactNode;
}) {
	const t = useT();
	const PairIcon = unit.group?.axis === "rows" ? Rows2 : Columns2;
	return (
		<div
			data-tab-pair=""
			data-visible={onScreen || undefined}
			{...dropProps}
			className="omp-tab-unit omp-tab-pair no-drag relative flex shrink items-center gap-0.5 rounded-md px-px"
		>
			<PairIcon aria-label={t("tabs.pair")} size={13} className="mx-1.5 shrink-0 text-(--omp-text-secondary)" />
			{children}
		</div>
	);
}

export function TabBar({
	confirmCloseMs = CONFIRM_CLOSE_MS,
	onOpenMascotOffice,
	mascotOfficeOpen,
}: {
	confirmCloseMs?: number;
	onOpenMascotOffice?: () => void;
	mascotOfficeOpen?: boolean;
}) {
	const t = useT();
	const { sessions } = useSessionList("global");
	const defaultWorkspace = useDefaultWorkspace();
	const tabs = useTabsStore(s => s.tabs);
	const activeTabId = useTabsStore(s => s.activeTabId);
	const mascotsVisible = useMascotStore(s => s.prefs.visible) && onOpenMascotOffice != null;
	const groups = useTabsStore(s => s.groups);
	const split = useTabsStore(s => s.split);
	const groupAliases = useSidebarPrefs(s => s.groupAliases);
	const closeTab = useTabsStore(s => s.closeTab);
	const openTab = useTabsStore(s => s.openTab);
	const splitTab = useTabsStore(s => s.splitTab);
	const unsplit = useTabsStore(s => s.unsplit);
	const moveTab = useTabsStore(s => s.moveTab);
	const tabWidth = useUiStore(s => s.tabWidth);
	const tabRows = useUiStore(s => s.tabRows);
	const liveHasDraft = useComposerStore(s => /\S/.test(s.draft));
	const liveAttachmentCount = useComposerStore(s => s.images.length + s.files.length);
	const liveMessageCount = useSessionStore(s => s.messageCount);
	const liveStreaming = useSessionStore(s => s.isStreaming);
	const liveCompacting = useSessionStore(s => s.isCompacting || s.isBackgroundCompacting);
	const liveRenderedMessages = useMessagesStore(s => s.messages.length);
	const liveQueuedMessages = useQueueStore(s => s.steering.length + s.followUp.length);
	const pruningPlaceholderRef = useRef<string | null>(null);
	const stripRef = useRef<HTMLDivElement>(null);
	const sessionsById = useMemo(() => new Map(sessions.map(session => [session.id, session])), [sessions]);
	const sessionsByPath = useMemo(() => new Map(sessions.map(session => [session.path, session])), [sessions]);
	const indexedSessions = useMemo(
		() =>
			new Map(
				tabs.map(tab => [
					tab.id,
					(tab.sessionPath ? sessionsByPath.get(tab.sessionPath) : undefined) ??
						(tab.sessionId ? sessionsById.get(tab.sessionId) : undefined),
				]),
			),
		[tabs, sessionsById, sessionsByPath],
	);
	const stripTabs = useMemo(
		() =>
			tabs.filter(tab => {
				const session = indexedSessions.get(tab.id);
				return !session || !isSubagentSession(session);
			}),
		[tabs, indexedSessions],
	);
	const waitingTabIds = useAwaitingConfirmationTabIds();
	const waitingTabs = stripTabs.filter(tab => waitingTabIds.includes(tab.id));
	// Inline close confirm for live tabs (AgentHub abort parity): the first action
	// arms, the ✓ executes, ✕ or the timeout cancels. The arm lives in the ui
	// store because × , ⌘W and File → Close Tab all share it.
	const armedCloseTab = useUiStore(s => s.armedCloseTab);
	const armCloseTab = useUiStore(s => s.armCloseTab);
	const cancelCloseTab = useUiStore(s => s.cancelCloseTab);
	const [tabMenu, setTabMenu] = useState<{ anchor: ContextMenuAnchor; tabId: string } | null>(null);
	const [switcherOpen, setSwitcherOpen] = useState(false);
	const switcherRef = useRef<HTMLDivElement>(null);
	const triggerRef = useRef<HTMLButtonElement>(null);
	const showSwitcher = switcherOpen || armedCloseTab !== null;
	const [searchMenu, setSearchMenu] = useState<{ anchor: ContextMenuAnchor; pairWith: string } | null>(null);
	const [dragTabId, setDragTabId] = useState<string | null>(null);
	const [dropMark, setDropMark] = useState<{ tabId: string; side: TabDropSide } | null>(null);
	const [overflow, setOverflow] = useState({ start: false, end: false });
	const tabOrder = useMemo(() => stripTabs.map(tab => tab.id), [stripTabs]);
	const units = useMemo(() => tabUnits(stripTabs, groups), [stripTabs, groups]);
	const multiRow = tabRows === "multi";

	const labelOf = (tab: SessionTab) =>
		tabDisplayTitle(tab, stripTabs, indexedSessions.get(tab.id), t("sidebar.untitled"));
	const workspaceOf = (tab: SessionTab) =>
		tab.kind === "chat"
			? t("sidebar.chats")
			: isWorkCwd(tab.cwd, defaultWorkspace)
				? t("workspacePicker.noProject")
				: (groupAliases[tab.cwd] ?? basename(tab.cwd) ?? tab.cwd);
	const current = stripTabs.find(tab => tab.id === activeTabId);
	const currentTitle = current ? labelOf(current) : t("sidebar.untitled");
	const currentWorkspace = current ? workspaceOf(current) : "";
	const closeSwitcher = () => {
		setSwitcherOpen(false);
		cancelCloseTab();
	};
	useEffect(() => {
		if (!showSwitcher || tabMenu || searchMenu || armedCloseTab) return;
		const dismiss = (event: PointerEvent) => {
			if (event.target instanceof Node && !switcherRef.current?.contains(event.target)) setSwitcherOpen(false);
		};
		const dismissOnEscape = (event: KeyboardEvent) => {
			if (
				!event.defaultPrevented &&
				onEscape(event, () => {
					setSwitcherOpen(false);
					triggerRef.current?.focus();
				})
			)
				event.stopPropagation();
		};
		window.addEventListener("pointerdown", dismiss, true);
		window.addEventListener("keydown", dismissOnEscape, true);
		return () => {
			window.removeEventListener("pointerdown", dismiss, true);
			window.removeEventListener("keydown", dismissOnEscape, true);
		};
	}, [showSwitcher, tabMenu, searchMenu, armedCloseTab]);

	// The strip tracks a drag that started on one of its chips (the split
	// workspace listens to the same signal for its pane drop zones).
	useEffect(() => {
		const onTabDrag = (event: Event) => {
			const tabId = (event as CustomEvent<{ tabId: string | null }>).detail.tabId;
			setDragTabId(tabId);
			if (!tabId) setDropMark(null);
		};
		window.addEventListener("omp:tab-drag", onTabDrag);
		return () => window.removeEventListener("omp:tab-drag", onTabDrag);
	}, []);

	// Fade the ends of the strip where more chips lie beyond the viewport.
	const measure = useCallback(() => {
		const strip = stripRef.current;
		if (!strip) return;
		const start = strip.scrollTop > 1;
		const end = strip.scrollTop + strip.clientHeight < strip.scrollHeight - 1;
		setOverflow(current => (current.start === start && current.end === end ? current : { start, end }));
	}, []);
	// biome-ignore lint/correctness/useExhaustiveDependencies: chip count, width, labels and mascots change the strip's extent.
	useLayoutEffect(measure, [measure, units, tabWidth, sessions, mascotsVisible, showSwitcher]);
	useEffect(() => {
		if (!showSwitcher) return;
		const strip = stripRef.current;
		if (!strip || typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(measure);
		observer.observe(strip);
		return () => observer.disconnect();
	}, [measure, showSwitcher]);

	// Keep the selected top-level tab in view as the strip changes.
	// biome-ignore lint/correctness/useExhaustiveDependencies: chip count, row layout and mascots change scroll alignment.
	useEffect(() => {
		if (!activeTabId) return;
		document.getElementById(`omp-tab-${activeTabId}`)?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
	}, [activeTabId, stripTabs.length, tabRows, mascotsVisible, showSwitcher]);

	useEffect(() => {
		if (!armedCloseTab) return;
		const timer = window.setTimeout(cancelCloseTab, confirmCloseMs);
		// Escape backs out of the close, and must claim the key: unclaimed, App
		// aborts the active turn — the very run the confirm is protecting.
		const onKeyDown = (event: KeyboardEvent) => {
			if (!event.defaultPrevented && onEscape(event, cancelCloseTab)) event.stopPropagation();
		};
		window.addEventListener("keydown", onKeyDown, true);
		return () => {
			window.clearTimeout(timer);
			window.removeEventListener("keydown", onKeyDown, true);
		};
	}, [armedCloseTab, cancelCloseTab, confirmCloseMs]);

	// The untargeted startup chat is an idle landing surface, not a permanent
	// tab. Replace it once an explicit tab exists, but only while it is truly
	// empty; a typed draft, queued input, message, or live run makes it real.
	// The first-chat fallback cleans up layouts saved before the placeholder bit
	// existed, after SessionIndex confirms that transcript has no content.
	useEffect(() => {
		if (tabs.length <= 1 || pruningPlaceholderRef.current) return;
		const candidate = tabs.find((tab, index) => {
			const indexedSession = indexedSessions.get(tab.id);
			const legacyEmptyStartupChat =
				index === 0 &&
				tab.placeholder === undefined &&
				tab.kind === "chat" &&
				indexedSession !== undefined &&
				!sessionHasContent(indexedSession);
			if (tab.placeholder !== true && !legacyEmptyStartupChat) return false;
			if (indexedSession && sessionHasContent(indexedSession)) return false;
			if (
				tab.worktree ||
				tab.pendingSessionPath ||
				tab.status === "running" ||
				tab.compacting ||
				tab.backgroundCompacting
			)
				return false;
			if (!tabs.some(other => other.id !== tab.id && other.placeholder !== true)) return false;

			if (tab.id === activeTabId) {
				return (
					!liveStreaming &&
					!liveCompacting &&
					liveMessageCount === 0 &&
					liveRenderedMessages === 0 &&
					liveQueuedMessages === 0 &&
					!liveHasDraft &&
					liveAttachmentCount === 0
				);
			}

			const session = sessionRuntimeStore<SessionStore>(tab.id, "session")?.getState();
			const messages = sessionRuntimeStore<MessagesStore>(tab.id, "messages")?.getState();
			const queue = sessionRuntimeStore<QueueStore>(tab.id, "queue")?.getState();
			const composer = sessionRuntimeStore<ComposerStore>(tab.id, "composer")?.getState();
			if (!session || !messages || !queue || !composer) return true;
			return (
				!session.isStreaming &&
				!session.isCompacting &&
				!session.isBackgroundCompacting &&
				session.messageCount === 0 &&
				messages.messages.length === 0 &&
				queue.steering.length === 0 &&
				queue.followUp.length === 0 &&
				composer.draft.trim().length === 0 &&
				composer.images.length === 0 &&
				composer.files.length === 0
			);
		});
		if (!candidate) return;
		pruningPlaceholderRef.current = candidate.id;
		void closeTab(candidate.id).finally(() => {
			pruningPlaceholderRef.current = null;
		});
	}, [
		activeTabId,
		closeTab,
		liveCompacting,
		liveHasDraft,
		liveAttachmentCount,
		liveMessageCount,
		liveQueuedMessages,
		liveRenderedMessages,
		liveStreaming,
		indexedSessions,
		tabs,
	]);

	const confirmClose = (id: string) => {
		const tab = tabs.find(entry => entry.id === id);
		if (tab) performTabClose(tab);
	};

	const closeTabs = async (ids: readonly string[]) => {
		for (const id of ids) {
			// Sequential close preserves the store's active-neighbor routing and
			// single-tab floor while the list shrinks.
			await closeTab(id);
		}
	};

	const closeAllTabs = async (target: SessionTab) => {
		await closeTabs(tabs.filter(tab => tab.id !== target.id).map(tab => tab.id));
		const replacement = await openTab({ cwd: target.cwd, kind: target.kind });
		if (replacement) await closeTab(target.id);
	};

	// A batch close can't run an inline confirm per tab, so it refuses anything a
	// single close would have confirmed: live work and worktree checkouts.
	const liveRuntime: LiveTabRuntime = {
		activeTabId,
		streaming: liveStreaming,
		compacting: liveCompacting,
	};
	const protectedFromBatchClose = (tab: SessionTab) => tab.worktree != null || tabNeedsCloseConfirm(tab, liveRuntime);

	/** Reorder drop wiring for one chip (a pair's frame): drop before or after it. */
	const unitDropProps = (unit: TabUnit): ChipDropProps => {
		const targetId = unit.tabs[0]?.id ?? "";
		const accepts = dragTabId !== null && !unit.tabs.some(tab => tab.id === dragTabId);
		return {
			"data-drop": dropMark?.tabId === targetId ? dropMark.side : undefined,
			onDragOver: event => {
				if (!accepts) return;
				event.preventDefault();
				event.stopPropagation();
				event.dataTransfer.dropEffect = "move";
				const side = dropSide(event, multiRow);
				setDropMark(mark => (mark?.tabId === targetId && mark.side === side ? mark : { tabId: targetId, side }));
			},
			onDragLeave: event => {
				if (event.currentTarget.contains(event.relatedTarget as globalThis.Node | null)) return;
				setDropMark(mark => (mark?.tabId === targetId ? null : mark));
			},
			onDrop: event => {
				if (!accepts || !dragTabId) return;
				event.preventDefault();
				event.stopPropagation();
				moveTab(dragTabId, targetId, dropSide(event, multiRow));
				setDropMark(null);
			},
		};
	};
	// Past the last chip the strip itself takes the drop: the tab goes to the end.
	const lastUnitTabId = units.at(-1)?.tabs[0]?.id;
	const stripDropProps = {
		onDragOver: (event: ReactDragEvent<HTMLDivElement>) => {
			if (!dragTabId || !lastUnitTabId || event.target !== event.currentTarget) return;
			if (groupOf(groups, dragTabId) === groupOf(groups, lastUnitTabId) && groupOf(groups, dragTabId)) return;
			if (dragTabId === lastUnitTabId) return;
			event.preventDefault();
			event.dataTransfer.dropEffect = "move";
			setDropMark(mark =>
				mark?.tabId === lastUnitTabId && mark.side === "after" ? mark : { tabId: lastUnitTabId, side: "after" },
			);
		},
		onDrop: (event: ReactDragEvent<HTMLDivElement>) => {
			if (!dragTabId || !lastUnitTabId || event.target !== event.currentTarget) return;
			event.preventDefault();
			moveTab(dragTabId, lastUnitTabId, "after");
			setDropMark(null);
		},
	};

	const visible = visibleTabIds({ activeTabId, split });
	const renderChip = (tab: SessionTab, paired: boolean, dropProps?: ChipDropProps) => (
		<TabChip
			key={tab.id}
			tab={tab}
			active={tab.id === activeTabId}
			visible={visible.includes(tab.id)}
			label={labelOf(tab)}
			workspaceLabel={workspaceOf(tab)}
			width={tabWidth}
			paired={paired}
			needsReply={waitingTabIds.includes(tab.id)}
			onOpenMascotOffice={mascotsVisible ? onOpenMascotOffice : undefined}
			mascotOfficeOpen={mascotOfficeOpen && tab.id === activeTabId}
			dropProps={dropProps}
			confirmingClose={armedCloseTab?.tabId === tab.id}
			closeNeedsConfirm={tabNeedsCloseConfirm(tab, liveRuntime)}
			onArmClose={() => armCloseTab(tab.id)}
			onConfirmClose={() => confirmClose(tab.id)}
			onCancelClose={cancelCloseTab}
			onContextMenu={event => setTabMenu({ anchor: anchorFromEvent(event), tabId: tab.id })}
			onKeyboardNavigate={key => {
				const index = tabOrder.indexOf(tab.id);
				const targetIndex =
					key === "Home"
						? 0
						: key === "End"
							? tabOrder.length - 1
							: (index + (key === "ArrowLeft" || key === "ArrowUp" ? -1 : 1) + tabOrder.length) %
								tabOrder.length;
				const target = tabOrder[targetIndex];
				if (target) {
					useAppPluginsStore.getState().close();
					void useTabsStore.getState().switchTab(target);
					requestAnimationFrame(() => document.getElementById(`omp-tab-${target}`)?.focus());
				}
			}}
		/>
	);

	const partnerAnchor = searchMenu ? stripTabs.find(tab => tab.id === searchMenu.pairWith) : undefined;

	return (
		<>
			<div ref={switcherRef} className="relative flex min-w-0 flex-1 items-center gap-2" data-tour="tabs">
				<button
					ref={triggerRef}
					type="button"
					data-session-switcher-trigger
					aria-label={t("tabs.strip")}
					aria-expanded={showSwitcher}
					aria-controls={showSwitcher ? "omp-open-sessions" : undefined}
					onClick={() => (showSwitcher ? closeSwitcher() : setSwitcherOpen(true))}
					className="no-drag omp-pressable flex min-w-0 items-center gap-1.5 whitespace-nowrap rounded-md px-1.5 text-start text-omp-sm hover:bg-(--omp-sidebar-item-hover)"
				>
					{currentWorkspace && (
						<>
							<span
								data-current-workspace
								className="max-w-[40%] min-w-0 truncate text-(--omp-muted)"
								title={currentWorkspace}
							>
								{currentWorkspace}
							</span>
							<ChevronRight size={12} aria-hidden className="shrink-0 text-(--omp-muted) rtl:rotate-180" />
						</>
					)}
					<span data-current-session-title className="truncate font-medium" title={currentTitle}>
						{currentTitle}
					</span>
					<ChevronDown size={12} aria-hidden className="shrink-0 text-(--omp-muted)" />
				</button>
				{showSwitcher && (
					<div
						id="omp-open-sessions"
						className="omp-open-sessions no-drag absolute left-0 top-full z-50 mt-2 w-max max-w-[min(520px,calc(100vw-300px))] rounded-xl border border-(--omp-border-muted) bg-(--omp-bg-elevated) p-1.5 shadow-lg"
					>
						<div
							ref={stripRef}
							role="tablist"
							aria-label={t("tabs.strip")}
							aria-orientation={multiRow ? "horizontal" : "vertical"}
							data-rows={tabRows}
							data-mascots={mascotsVisible || undefined}
							data-fade-start={overflow.start || undefined}
							data-fade-end={overflow.end || undefined}
							className={cx(
								"omp-tab-scroller flex max-h-[min(60vh,480px)] min-w-0 gap-1 overflow-y-auto p-0.5",
								multiRow ? "flex-wrap items-center" : "flex-col items-stretch",
							)}
							onScroll={measure}
							{...stripDropProps}
						>
							{units.map(unit => {
								const first = unit.tabs[0];
								if (!first) return null;
								if (!unit.group) return renderChip(first, false, unitDropProps(unit));
								return (
									<PairChip
										key={`${unit.group.firstTabId}|${unit.group.secondTabId}`}
										unit={unit}
										onScreen={unit.tabs.some(tab => visible.includes(tab.id))}
										dropProps={unitDropProps(unit)}
									>
										{unit.tabs.map((tab, index) => (
											<Fragment key={tab.id}>
												{index > 0 && (
													<span aria-hidden className="h-4 w-px shrink-0 bg-[var(--omp-border)]" />
												)}
												{renderChip(tab, true)}
											</Fragment>
										))}
									</PairChip>
								);
							})}
						</div>
					</div>
				)}
				{waitingTabs.length > 0 && (
					<button
						type="button"
						className="omp-tab-attention-jump no-drag flex shrink-0 items-center gap-1.5 self-center rounded-md px-2 text-omp-sm font-medium"
						title={waitingTabs.map(labelOf).join("\n")}
						onClick={() => {
							const current = waitingTabs.findIndex(tab => tab.id === activeTabId);
							const target = waitingTabs[(current + 1) % waitingTabs.length];
							if (target) {
								useAppPluginsStore.getState().close();
								useAgentPagesStore.getState().show(target.id, null);
								void useTabsStore.getState().switchTab(target.id);
							}
						}}
					>
						<MessageCircleQuestion aria-hidden="true" size={14} />
						<span role="status">
							{t("tabs.needsReply")} · {waitingTabs.length}
						</span>
					</button>
				)}
			</div>
			{searchMenu && partnerAnchor && (
				<TabSearchMenu
					x={searchMenu.anchor.x}
					y={searchMenu.anchor.y}
					title={t("tabs.pickPartner", { title: labelOf(partnerAnchor) })}
					entries={stripTabs
						.filter(tab => tab.id !== partnerAnchor.id)
						.map(tab => ({
							tabId: tab.id,
							label: labelOf(tab),
							detail: `${waitingTabIds.includes(tab.id) ? `${t("tabs.needsReply")} - ` : ""}${workspaceOf(tab)}`,
							current: tab.id === activeTabId,
						}))}
					onClose={() => setSearchMenu(null)}
					onPick={tabId => {
						useAppPluginsStore.getState().close();
						void splitTab(tabId, "right", partnerAnchor.id);
					}}
				/>
			)}
			{tabMenu &&
				(() => {
					const target = tabs.find(tab => tab.id === tabMenu.tabId);
					const unitIndex = units.findIndex(unit => unit.tabs.some(tab => tab.id === tabMenu.tabId));
					if (!target || unitIndex < 0) return null;
					const left = units.slice(0, unitIndex).flatMap(unit => unit.tabs);
					const right = units.slice(unitIndex + 1).flatMap(unit => unit.tabs);
					const inactive = activeTabId ? stripTabs.filter(tab => !visible.includes(tab.id)) : [];
					const inactiveBlocked = inactive.some(protectedFromBatchClose);
					const targetPair = groupOf(groups, target.id);
					const closeItems = (ids: readonly string[]) => {
						setTabMenu(null);
						void closeTabs(ids);
					};
					const blockedReason = t("tabs.menu.closeProtected");
					// Placing a tab beside the focused one: never the focused tab itself,
					// nor the partner already there.
					const splitBlockedReason =
						target.id === activeTabId
							? t("tabs.menu.splitCurrent")
							: split && targetPair === split
								? t("tabs.menu.alreadyPaired")
								: undefined;
					const placements = [
						{ id: "split-left", label: t("tabs.menu.splitLeft"), icon: Columns2, placement: "left" },
						{ id: "split-right", label: t("tabs.menu.splitRight"), icon: Columns2, placement: "right" },
						{ id: "split-top", label: t("tabs.menu.splitTop"), icon: Rows2, placement: "top" },
						{ id: "split-bottom", label: t("tabs.menu.splitBottom"), icon: Rows2, placement: "bottom" },
					] as const;
					const items: ContextMenuItem[] = placements.map(entry => ({
						id: entry.id,
						label: entry.label,
						icon: entry.icon,
						disabled: splitBlockedReason !== undefined,
						disabledReason: splitBlockedReason,
						onSelect: () => {
							setTabMenu(null);
							void splitTab(target.id, entry.placement);
						},
					}));
					items.push({
						id: "split-with",
						label: t("tabs.menu.splitWith"),
						icon: SplitSquareHorizontal,
						disabled: stripTabs.length < 2,
						onSelect: () => {
							setTabMenu(null);
							setSearchMenu({ anchor: tabMenu.anchor, pairWith: target.id });
						},
					});
					if (targetPair) {
						items.push({
							id: "separate-pair",
							label: t("tabs.menu.separatePair"),
							icon: Unlink,
							onSelect: () => {
								setTabMenu(null);
								// The pair on screen keeps the focused tab there alone.
								void unsplit(targetPair === split && activeTabId ? activeTabId : target.id);
							},
						});
					}
					items.push(
						{
							id: "close-left",
							label: t("tabs.menu.closeLeft"),
							disabled: left.length === 0 || left.some(protectedFromBatchClose),
							disabledReason: left.some(protectedFromBatchClose) ? blockedReason : undefined,
							onSelect: () => closeItems(left.map(tab => tab.id)),
						},
						{
							id: "close-right",
							label: t("tabs.menu.closeRight"),
							disabled: right.length === 0 || right.some(protectedFromBatchClose),
							disabledReason: right.some(protectedFromBatchClose) ? blockedReason : undefined,
							onSelect: () => closeItems(right.map(tab => tab.id)),
						},
						{
							id: "close-inactive",
							label: t("tabs.menu.closeInactive"),
							disabled: inactive.length === 0 || inactiveBlocked,
							disabledReason: inactiveBlocked ? blockedReason : undefined,
							onSelect: () => closeItems(inactive.map(tab => tab.id)),
						},
						{
							id: "close-all",
							label: t("tabs.menu.closeAll"),
							danger: true,
							disabled: tabs.some(protectedFromBatchClose),
							disabledReason: tabs.some(protectedFromBatchClose) ? blockedReason : undefined,
							onSelect: () => {
								setTabMenu(null);
								void closeAllTabs(target);
							},
						},
					);
					return (
						<ContextMenu
							x={tabMenu.anchor.x}
							y={tabMenu.anchor.y}
							onClose={() => setTabMenu(null)}
							items={items}
						/>
					);
				})()}
		</>
	);
}
