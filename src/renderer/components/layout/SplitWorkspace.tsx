import { PanelRight, X } from "lucide-react";
import {
	type CSSProperties,
	type DragEvent,
	type KeyboardEvent,
	type PointerEvent,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { useSessionList } from "../../hooks/use-session-list";
import { useSubagentStreamPoll } from "../../hooks/use-subagent-stream-poll";
import { cx } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { useAgentPagesStore } from "../../stores/agent-pages";
import { useSessionStore } from "../../stores/session";
import { SessionRuntimeProvider } from "../../stores/session-runtime-context";
import { ensureTabRuntime } from "../../stores/tab-runtime";
import { type SplitAxis, type SplitPlacement, tabDisplayTitle, useTabsStore } from "../../stores/tabs";
import { useUiStore } from "../../stores/ui";
import { useDefaultWorkspace } from "../../stores/workspace-mode";
import { AgentBeside } from "../agents/AgentBeside";
import { AgentPage } from "../agents/AgentPage";
import { ChatStream } from "../chat/ChatStream";
import { TodoRibbon } from "../chat/dock/TodoDockCard";
import { WorkspaceDock } from "../chat/dock/WorkspaceDock";
import { ComposerQuestions } from "../dialogs/ExtensionDialog";
import { ModesPanel } from "../panels/ModesPanel";
import { ConversationWallpaper } from "./ConversationWallpaper";
import { InputArea } from "./InputArea";
import { PanelContainer } from "./PanelContainer";
import { useComposerFiles } from "./use-composer-files";

const DIVIDER_SIZE = 5;
const RATIO_STEP = 0.05;
const MIN_COLUMN_PANE_WIDTH = 420;
const MIN_COLUMN_SPLIT_WIDTH = 2 * MIN_COLUMN_PANE_WIDTH + DIVIDER_SIZE;

function placementFromPointer(event: DragEvent<HTMLDivElement>): SplitPlacement {
	const bounds = event.currentTarget.getBoundingClientRect();
	const x = (event.clientX - bounds.left) / bounds.width;
	const y = (event.clientY - bounds.top) / bounds.height;
	return Math.min(x, 1 - x) < Math.min(y, 1 - y) ? (x < 0.5 ? "left" : "right") : y < 0.5 ? "top" : "bottom";
}

function SplitDropOverlay({ placement }: { placement: SplitPlacement }) {
	const t = useT();
	const zones: Array<{ placement: SplitPlacement; className: string }> = [
		{ placement: "top", className: "col-start-2 row-start-1" },
		{ placement: "left", className: "col-start-1 row-start-2" },
		{ placement: "right", className: "col-start-3 row-start-2" },
		{ placement: "bottom", className: "col-start-2 row-start-3" },
	];
	return (
		<div className="pointer-events-none absolute inset-0 z-50 grid grid-cols-3 grid-rows-3 gap-3 bg-[var(--omp-overlay-bg)] p-6 omp-drop-overlay backdrop-blur-[2px]">
			{zones.map(zone => (
				<div
					key={zone.placement}
					className={cx(
						zone.className,
						"flex items-center justify-center rounded-xl border text-omp-sm font-medium transition-colors",
						zone.placement === placement
							? "border-[var(--omp-accent)] bg-[var(--omp-accent-dim)] text-[var(--omp-accent)]"
							: "border-[var(--omp-border)] bg-[var(--omp-bg-elevated)] text-[var(--omp-dim)]",
					)}
				>
					{t(`tabs.menu.split${zone.placement[0]?.toUpperCase()}${zone.placement.slice(1)}`)}
				</div>
			))}
		</div>
	);
}

/** Over a pair, a dragged tab takes the pane under the pointer; that pane's tab goes back to the strip. */
function PaneDropOverlay({ axis, ratio, firstPane }: { axis: SplitAxis; ratio: number; firstPane: boolean }) {
	const t = useT();
	const cell = (targeted: boolean) => (
		<div
			className={cx(
				"m-4 flex items-center justify-center rounded-xl border text-omp-sm font-medium transition-colors",
				targeted
					? "border-[var(--omp-accent)] bg-[var(--omp-accent-dim)] text-[var(--omp-accent)]"
					: "border-transparent text-transparent",
			)}
		>
			{t("split.replacePane")}
		</div>
	);
	return (
		<div
			className="pointer-events-none absolute inset-0 z-50 grid bg-[var(--omp-overlay-bg)] omp-drop-overlay backdrop-blur-[2px]"
			style={splitGrid(axis, ratio)}
		>
			{cell(firstPane)}
			<div />
			{cell(!firstPane)}
		</div>
	);
}

function SessionPane({
	tabId,
	split,
	label,
	showTodos,
	visible,
	focusedOnly,
}: {
	tabId: string;
	split: boolean;
	label: string;
	showTodos: boolean;
	visible: boolean;
	focusedOnly: boolean;
}) {
	const t = useT();
	const runtime = ensureTabRuntime(tabId);
	const tab = useTabsStore(state => state.tabs.find(entry => entry.id === tabId));
	const active = useTabsStore(state => state.activeTabId === tabId);
	const switchTab = useTabsStore(state => state.switchTab);
	const unsplit = useTabsStore(state => state.unsplit);
	const panelVisible = useUiStore(state => state.panelVisible && state.panelOwnerTabId === tabId);
	const modesOpen = useUiStore(state => state.modesOpen);
	const modesTab = useUiStore(state => state.modesTab);
	const closeModes = useUiStore(state => state.closeModes);
	const openReview = async () => {
		if (!active) await switchTab(tabId);
		if (useTabsStore.getState().activeTabId !== tabId) return;
		const ui = useUiStore.getState();
		if (active || !ui.panelVisible || ui.panelOwnerTabId !== tabId) ui.togglePanel();
	};
	// The pane's ✕ takes this session out of the split: the other pane stays.
	const otherPane = useTabsStore(state =>
		state.split ? (state.split.firstTabId === tabId ? state.split.secondTabId : state.split.firstTabId) : null,
	);
	if (!tab) return null;
	const running = tab.status === "running" || tab.compacting === true || tab.backgroundCompacting === true;
	const signalActive = running || tab.status === "starting" || tab.status === "restarting";
	const signalColor = running
		? "var(--omp-accent)"
		: tab.unreadDone
			? "var(--omp-success)"
			: tab.status === "ready" || tab.status === "asleep"
				? "var(--omp-dim)"
				: tab.status === "error" || tab.status === "exited"
					? "var(--omp-error)"
					: "var(--omp-warning)";

	return (
		<SessionRuntimeProvider runtime={runtime}>
			<section
				aria-label={t("split.paneLabel", { title: label })}
				data-active={active ? "true" : "false"}
				onPointerDownCapture={event => {
					// Header actions handle their own routing (or intentionally leave focus alone).
					if (!active && !(event.target as Element).closest("[data-pane-remove], [data-pane-review]")) {
						void switchTab(tabId);
					}
				}}
				className={cx(
					"omp-session-pane relative flex min-h-0 min-w-0 flex-col overflow-hidden",
					active && split && "omp-session-pane--active",
				)}
			>
				{split && (
					<header className="flex min-h-8 shrink-0 items-center gap-2 border-b border-(--omp-border-muted) pe-1 ps-3 text-omp-sm">
						<span
							aria-hidden
							className={cx("omp-signal-light", signalActive && "omp-signal-light--active")}
							style={{ color: signalColor }}
						/>
						<span
							className="min-w-0 flex-1 truncate font-medium text-(--omp-text)"
							title={`${label} · ${tab.cwd}`}
						>
							{label}
						</span>
						<button
							aria-label={t("titlebar.togglePanel")}
							aria-pressed={active && panelVisible}
							className="omp-pressable flex size-7 shrink-0 items-center justify-center rounded-md text-(--omp-text) hover:bg-(--omp-selected-bg) aria-pressed:bg-(--omp-accent-dim)"
							data-inspector-trigger
							data-pane-review
							onClick={() => void openReview()}
							title={t("titlebar.togglePanel")}
							type="button"
						>
							<PanelRight aria-hidden="true" size={15} />
						</button>
						<button
							type="button"
							data-pane-remove
							onClick={() => void unsplit(otherPane ?? tabId)}
							aria-label={t("split.removePane")}
							title={t("split.removePane")}
							className="omp-pressable flex size-7 shrink-0 items-center justify-center rounded-md text-(--omp-dim) hover:bg-(--omp-selected-bg) hover:text-(--omp-text)"
						>
							<X size={13} />
						</button>
					</header>
				)}
				<div className="relative isolate flex min-h-0 min-w-0 flex-1 overflow-hidden">
					<div className="relative flex min-w-0 flex-1 overflow-hidden">
						<div className="flex min-w-0 flex-1 flex-col overflow-hidden">
							<SessionPaneBody
								active={active}
								label={label}
								showTodos={showTodos}
								tabId={tabId}
								visible={visible && (!focusedOnly || active)}
							/>
						</div>
						{active && <ModesPanel open={modesOpen} onClose={closeModes} initialTab={modesTab} split={split} />}
					</div>
					<PanelContainer open={active && panelVisible} split={split} />
				</div>
			</section>
		</SessionRuntimeProvider>
	);
}

/**
 * The conversation, or one of the tab's subagent pages in its place, or a
 * page beside it (plan/24 §7). The conversation unmounts while a page is
 * shown; its saved transcript view and draft bring it back as it was.
 */
function SessionPaneBody({
	tabId,
	label,
	active,
	showTodos,
	visible,
}: {
	tabId: string;
	label: string;
	active: boolean;
	showTodos: boolean;
	visible: boolean;
}) {
	const shownPage = useAgentPagesStore(state => state.shown[tabId] ?? null);
	const besidePage = useAgentPagesStore(state => state.beside[tabId] ?? null);
	const sessionId = useSessionStore(state => state.sessionId);
	useSubagentStreamPoll(visible);
	// Pages belong to a session: a new session in this tab closes them.
	useEffect(() => {
		const recorded = useAgentPagesStore.getState().sessions[tabId];
		if (recorded && sessionId && recorded !== sessionId) useAgentPagesStore.getState().drop(tabId);
	}, [sessionId, tabId]);

	if (shownPage) return <AgentPage agentId={shownPage} key={shownPage} tabId={tabId} visible={visible} />;
	const conversation = <SessionConversation active={active} showTodos={showTodos} visible={visible} />;
	if (!besidePage) return conversation;
	return (
		<AgentBeside
			conversation={
				<>
					<header className="flex h-8 shrink-0 items-center gap-2 border-b border-[var(--omp-border-muted)] px-3 text-omp-sm">
						<span className="min-w-0 flex-1 truncate font-medium text-[var(--omp-text)]">{label}</span>
					</header>
					{conversation}
				</>
			}
			page={<AgentPage agentId={besidePage} beside key={besidePage} tabId={tabId} visible={visible} />}
		/>
	);
}

function SessionConversation({
	active,
	showTodos,
	visible,
}: {
	active: boolean;
	showTodos: boolean;
	visible: boolean;
}) {
	const { attachFiles, readOnly } = useComposerFiles();
	const [draggingFiles, setDraggingFiles] = useState(false);
	const [chatHost, setChatHost] = useState<HTMLDivElement | null>(null);
	return (
		<div
			className={cx(
				"omp-session-conversation relative isolate flex min-h-0 min-w-0 flex-1 flex-col",
				draggingFiles &&
					!readOnly &&
					"after:pointer-events-none after:absolute after:inset-0 after:z-10 after:rounded-lg after:border-2 after:border-(--omp-accent)",
			)}
			onDragOver={event => {
				if (!event.dataTransfer.types.includes("Files")) return;
				event.preventDefault();
				event.stopPropagation();
				event.dataTransfer.dropEffect = readOnly ? "none" : "copy";
				setDraggingFiles(!readOnly);
			}}
			onDragLeave={event => {
				const next = event.relatedTarget;
				if (next instanceof Node && event.currentTarget.contains(next)) return;
				setDraggingFiles(false);
			}}
			onDrop={event => {
				setDraggingFiles(false);
				if (event.dataTransfer.files.length === 0) return;
				event.preventDefault();
				event.stopPropagation();
				if (readOnly) return;
				attachFiles(Array.from(event.dataTransfer.files));
				const composer = event.currentTarget.querySelector<HTMLTextAreaElement>(".omp-composer-box textarea");
				requestAnimationFrame(() => composer?.focus());
			}}
		>
			<ConversationWallpaper active={visible} />
			{showTodos && <TodoRibbon active={active} />}
			<div ref={setChatHost} className="relative isolate flex min-h-0 min-w-0 flex-1 flex-col">
				<ChatStream footer={<WorkspaceDock />} subagentDialogHost={chatHost} />
			</div>
			<ComposerQuestions>
				<InputArea />
			</ComposerQuestions>
		</div>
	);
}

function splitGrid(axis: SplitAxis, ratio: number): CSSProperties {
	const tracks = `minmax(0, ${ratio}fr) ${DIVIDER_SIZE}px minmax(0, ${1 - ratio}fr)`;
	return axis === "columns"
		? { gridTemplateColumns: tracks, gridTemplateRows: "minmax(0, 1fr)" }
		: { gridTemplateColumns: "minmax(0, 1fr)", gridTemplateRows: tracks };
}

export function SplitWorkspace({
	showTodos,
	visible,
	focusedOnly,
}: {
	showTodos: boolean;
	visible: boolean;
	focusedOnly: boolean;
}) {
	const t = useT();
	useDefaultWorkspace();
	const { sessions } = useSessionList("global");
	const tabs = useTabsStore(state => state.tabs);
	const activeTabId = useTabsStore(state => state.activeTabId);
	const split = useTabsStore(state => state.split);
	const splitTab = useTabsStore(state => state.splitTab);
	const replacePane = useTabsStore(state => state.replacePane);
	const setSplitRatio = useTabsStore(state => state.setSplitRatio);
	const rootRef = useRef<HTMLDivElement>(null);
	const [workspaceWidth, setWorkspaceWidth] = useState(0);
	const narrow = workspaceWidth > 0 && workspaceWidth < MIN_COLUMN_SPLIT_WIDTH;
	const axis = split?.axis === "rows" || narrow ? "rows" : "columns";
	// Clamp the rendered divider, not the saved split. Resizing the window back
	// restores the user's ratio and axis without writing to the tabs store.
	const minRatio =
		axis === "columns" && workspaceWidth >= MIN_COLUMN_SPLIT_WIDTH
			? Math.max(0.2, MIN_COLUMN_PANE_WIDTH / (workspaceWidth - DIVIDER_SIZE))
			: 0.2;
	const clampRatio = (ratio: number) => Math.min(1 - minRatio, Math.max(minRatio, ratio));
	const renderedRatio = clampRatio(split?.ratio ?? 0.5);
	const draggingRef = useRef(false);
	const pendingRatioRef = useRef<number | null>(null);
	const frameRef = useRef<number | null>(null);
	const [dragTabId, setDragTabId] = useState<string | null>(null);
	/** The drag is over this workspace (a drag along the tab strip only reorders). */
	const [dragOver, setDragOver] = useState(false);
	const [dropPlacement, setDropPlacement] = useState<SplitPlacement>("right");
	const [dropPane, setDropPane] = useState<string | null>(null);
	const sessionsById = useMemo(() => new Map(sessions.map(session => [session.id, session])), [sessions]);
	const sessionsByPath = useMemo(() => new Map(sessions.map(session => [session.path, session])), [sessions]);
	const titleOf = (tab: (typeof tabs)[number]) => {
		const indexedSession =
			(tab.sessionPath ? sessionsByPath.get(tab.sessionPath) : undefined) ??
			(tab.sessionId ? sessionsById.get(tab.sessionId) : undefined);
		return tabDisplayTitle(tab, tabs, indexedSession, t("sidebar.untitled"));
	};
	const pane = (tabId: string, isSplit: boolean) => {
		const tab = tabs.find(entry => entry.id === tabId);
		if (!tab) return null;
		const title = titleOf(tab);
		const first = split?.firstTabId === tabId;
		const other = split && tabs.find(entry => entry.id === (first ? split.secondTabId : split.firstTabId));
		const label = other && titleOf(other) === title ? title + (first ? " #1" : " #2") : title;
		return (
			<SessionPane
				key={tabId}
				tabId={tabId}
				split={isSplit}
				label={label}
				showTodos={showTodos}
				visible={visible}
				focusedOnly={focusedOnly}
			/>
		);
	};

	useEffect(
		() => () => {
			if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
		},
		[],
	);
	useLayoutEffect(() => {
		if (!activeTabId) return;
		const root = rootRef.current;
		if (!root) return;
		const update = () => setWorkspaceWidth(root.clientWidth);
		update();
		if (typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(update);
		observer.observe(root);
		return () => observer.disconnect();
	}, [activeTabId]);
	useEffect(() => {
		const onTabDrag = (event: Event) => {
			const tabId = (event as CustomEvent<{ tabId: string | null }>).detail.tabId;
			setDragTabId(tabId);
			if (!tabId) setDragOver(false);
		};
		window.addEventListener("omp:tab-drag", onTabDrag);
		return () => window.removeEventListener("omp:tab-drag", onTabDrag);
	}, []);

	if (!activeTabId) return null;
	// A tab already on screen is not a valid drop target — re-dropping it would
	// silently reset the ratio/axis (the store refuses it anyway; the overlay
	// must not invite the gesture).
	const canDrop =
		dragTabId !== null &&
		dragTabId !== activeTabId &&
		!(split && (split.firstTabId === dragTabId || split.secondTabId === dragTabId));
	// Over one session the drop pairs the dragged tab with it, on the side the
	// pointer picks; over a pair it replaces the pane under the pointer.
	const paneFromPointer = (event: DragEvent<HTMLDivElement>): string | null => {
		if (!split) return null;
		const bounds = event.currentTarget.getBoundingClientRect();
		const first =
			axis === "columns"
				? event.clientX - bounds.left < (bounds.width - DIVIDER_SIZE) * renderedRatio + DIVIDER_SIZE / 2
				: event.clientY - bounds.top < (bounds.height - DIVIDER_SIZE) * renderedRatio + DIVIDER_SIZE / 2;
		return first ? split.firstTabId : split.secondTabId;
	};
	const dropProps = {
		onDragOver: (event: DragEvent<HTMLDivElement>) => {
			if (!canDrop) return;
			event.preventDefault();
			event.dataTransfer.dropEffect = "move";
			setDragOver(true);
			if (split) setDropPane(paneFromPointer(event));
			else setDropPlacement(placementFromPointer(event));
		},
		onDragLeave: (event: DragEvent<HTMLDivElement>) => {
			if (!event.currentTarget.contains(event.relatedTarget as globalThis.Node | null)) setDragOver(false);
		},
		onDrop: (event: DragEvent<HTMLDivElement>) => {
			if (!canDrop || !dragTabId) return;
			event.preventDefault();
			const pane = paneFromPointer(event);
			if (pane) void replacePane(pane, dragTabId);
			else void splitTab(dragTabId, placementFromPointer(event));
			setDragTabId(null);
			setDragOver(false);
		},
	};
	const showDrop = canDrop && dragOver;
	if (!split) {
		return (
			<div ref={rootRef} className="omp-split-workspace relative grid min-h-0 flex-1" {...dropProps}>
				{pane(activeTabId, false)}
				{showDrop && <SplitDropOverlay placement={dropPlacement} />}
			</div>
		);
	}

	const applyRatio = (ratio: number) => {
		pendingRatioRef.current = ratio;
		if (frameRef.current !== null) return;
		frameRef.current = requestAnimationFrame(() => {
			frameRef.current = null;
			if (!rootRef.current || pendingRatioRef.current === null) return;
			Object.assign(rootRef.current.style, splitGrid(axis, pendingRatioRef.current));
		});
	};
	const ratioFromPointer = (event: PointerEvent<HTMLDivElement>) => {
		const bounds = rootRef.current?.getBoundingClientRect();
		if (!bounds) return renderedRatio;
		const space = (axis === "columns" ? bounds.width : bounds.height) - DIVIDER_SIZE;
		if (space <= 0) return renderedRatio;
		const along = axis === "columns" ? event.clientX - bounds.left : event.clientY - bounds.top;
		return clampRatio((along - DIVIDER_SIZE / 2) / space);
	};
	const finishDrag = (event: PointerEvent<HTMLDivElement>) => {
		if (!draggingRef.current) return;
		draggingRef.current = false;
		event.currentTarget.releasePointerCapture(event.pointerId);
		const ratio = pendingRatioRef.current;
		pendingRatioRef.current = null;
		if (ratio !== null && ratio !== renderedRatio) setSplitRatio(ratio);
	};
	const adjustFromKeyboard = (event: KeyboardEvent<HTMLDivElement>) => {
		const decrement = axis === "columns" ? event.key === "ArrowLeft" : event.key === "ArrowUp";
		const increment = axis === "columns" ? event.key === "ArrowRight" : event.key === "ArrowDown";
		if (!decrement && !increment) return;
		event.preventDefault();
		const ratio = clampRatio(renderedRatio + (increment ? RATIO_STEP : -RATIO_STEP));
		if (ratio !== renderedRatio) setSplitRatio(ratio);
	};

	return (
		<div
			ref={rootRef}
			className="omp-split-workspace relative grid min-h-0 flex-1"
			style={splitGrid(axis, renderedRatio)}
			{...dropProps}
		>
			{pane(split.firstTabId, true)}
			<div
				role="separator"
				tabIndex={0}
				aria-label={t("split.resize")}
				aria-orientation={axis === "columns" ? "vertical" : "horizontal"}
				aria-valuemin={Math.round(minRatio * 100)}
				aria-valuemax={Math.round((1 - minRatio) * 100)}
				aria-valuenow={Math.round(renderedRatio * 100)}
				onKeyDown={adjustFromKeyboard}
				onPointerDown={event => {
					draggingRef.current = true;
					event.currentTarget.setPointerCapture(event.pointerId);
				}}
				onPointerMove={event => {
					if (draggingRef.current) applyRatio(ratioFromPointer(event));
				}}
				onPointerUp={finishDrag}
				onPointerCancel={finishDrag}
				className={cx(
					"omp-split-divider relative touch-none bg-(--omp-border-muted) transition-colors hover:bg-(--omp-border-strong) focus-visible:bg-(--omp-accent)",
					axis === "columns" ? "cursor-col-resize" : "cursor-row-resize",
				)}
			/>
			{pane(split.secondTabId, true)}
			{showDrop && dropPane && (
				<PaneDropOverlay axis={axis} ratio={renderedRatio} firstPane={dropPane === split.firstTabId} />
			)}
		</div>
	);
}
