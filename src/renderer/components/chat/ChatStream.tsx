import { useVirtualizer } from "@tanstack/react-virtual";
import { ArrowDown, ChevronDown, FileDiff, Folder, Handshake, Layers, RotateCw, X } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { LOCAL_MODEL_PROVIDER } from "../../../shared/local-models";
import type { AgentMessage, RpcQueuedMessage } from "../../../shared/rpc-types";
import { hydrateTabSession, loadEarlierTranscript } from "../../hooks/session-hydration";
import { useDisplayPreference } from "../../lib/display-preferences";
import { describeError, describeProviderError } from "../../lib/errors";
import { basename, cx, formatClock } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { messageTimestampMs } from "../../lib/message-identity";
import { abortActiveTurn, isRenderableMessageText, messageText } from "../../lib/messages";
import { PREVIEW_SCROLL_SM } from "../../lib/preview";
import { collapsibleReadTarget, groupReadRows, type ReadGroupEntry } from "../../lib/read-group";
import {
	buildSkillPrompt,
	isSkillRangeMessage,
	matchesSkillRangeMessage,
	type SkillDraft,
} from "../../lib/skill-from-transcript";
import { useTabRpc } from "../../lib/tab-rpc";
import type { ComposerStore } from "../../stores/composer";
import { useExtensionUiStore } from "../../stores/extension-ui";
import { useMessagesStore } from "../../stores/messages";
import { useModelStore } from "../../stores/model";
import { type QueueLane, useQueuedMessages, useQueueStore } from "../../stores/queue";
import { type SessionStore, useSessionStore } from "../../stores/session";
import { sessionRuntimeStore, useRuntimeTabId } from "../../stores/session-runtime-context";
import { useSettingsStore } from "../../stores/settings";
import { useSidebarPrefs } from "../../stores/sidebar-prefs";
import { useSubagentsStore } from "../../stores/subagents";
import { useActiveTabKind, useTabsStore } from "../../stores/tabs";
import { toast } from "../../stores/toast";
import { type ToolEntry, toolEntryKey, useToolsStore } from "../../stores/tools";
import { cachedTranscript } from "../../stores/transcript-cache";
import { TRANSCRIPT_FOCUS_TTL_MS, useTranscriptFocusStore } from "../../stores/transcript-focus";
import { useUiStore } from "../../stores/ui";
import { useTabIsWork } from "../../stores/workspace-mode";
import { subagentActivity } from "../agents/agent-activity";
import { LongTaskStatus } from "../common";
import { LiquidGlassLayer } from "../common/LiquidGlassLayer";
import { WorkspaceDialog } from "../dialogs/WorkspaceDialog";
import { buildEditCandidates } from "../panels/DiffPanel";
import { DiffStat } from "../panels/workspace-ui";
import { ReadGroupCard } from "../tools/ReadGroupCard";
import { ToolCard } from "../tools/ToolCard";
import { toolDescription, toolLabel, toolProgressTarget } from "../tools/tool-label";
import { ConversationNavigator } from "./ConversationNavigator";
import {
	buildConversationAnchors,
	buildHistoryRows,
	buildTranscriptRowKeys,
	claimRowEntrances,
	createRowEntranceState,
	findConversationAnchorIndex,
	foldConversationTurns,
	type GestureTowardTail,
	type HistoryRow,
	hasStreamingTranscriptContent,
	isTranscriptAtLiveEdge,
	locateEntryRow,
	type MountedTranscriptRow,
	mergeSubagentRows,
	type ProcessRow,
	processRowKey,
	processTurnAnchor,
	type Row,
	shouldRePinTranscript,
	summarizeTurnChanges,
	type TurnChangeSummary,
	tabAwaitsTranscript,
} from "./chat-stream-utils";
import { foldSubagentNotices } from "./completion-events";
import { SubagentHistoryCard, SubagentHistoryDialog } from "./dock/AgentsDockCard";
import { ExecutionGroup } from "./ExecutionGroup";
import {
	HISTORY_HEADER_PX,
	HISTORY_LOAD_THRESHOLD_PX,
	HISTORY_PAGE_MESSAGES,
	historyWindowStart,
} from "./history-window";
import { MessageBubble } from "./MessageBubble";
import { NetworkWaitHint } from "./NetworkWaitHint";
import { SkillDraftDialog } from "./SkillDraftDialog";
import { StreamingText } from "./StreamingText";
import { ThinkingBlock } from "./ThinkingBlock";
import { TranscriptAtomContext } from "./TranscriptAtoms";
import { TranscriptFindBar } from "./TranscriptFindBar";
import { TranscriptQuoteAction } from "./TranscriptQuoteAction";
import { indexTranscriptAtoms } from "./transcript-atoms";
import { findRangesInRow, findTranscriptMatches, paintFindHighlights } from "./transcript-find";
import { useReadOnlyTranscript } from "./transcript-mode";
import { WelcomeScenes } from "./WelcomeScenes";

// TanStack's end check needs one CSS pixel for fractional scrollTop rounding.
// User intent is enforced separately by switching away from end anchoring.
const LIVE_EDGE_THRESHOLD_PX = 1;
/** How long a message opened from search stays marked. */
const FOUND_MARK_MS = 1800;
/** A revealed row or match settles this far below the top, clear of the docked composer. */
const REVEAL_TOP_INSET_PX = 96;
/** Frames a reveal keeps re-aiming while rows above it are measured (~1.5s). */
const REVEAL_MAX_FRAMES = 90;
/** Consecutive frames without movement that count as settled. */
const REVEAL_STILL_FRAMES = 3;
const NO_TOOL_CALLS: readonly string[] = [];

function estimateRowSize(row: Row | undefined): number {
	const kind = row?.kind;
	if (kind === "streaming") return 80;
	if (kind === "pending" || kind === "queued" || kind === "turnChanges" || kind === "noReply") return 56;
	if (kind === "process" || kind === "working") return 33;
	if (kind === "subagent") return 48;
	if (kind === "message") return 72;
	return 160;
}

/**
 * Virtual-scroll message list. Stays pinned to the bottom while streaming
 * unless the user scrolls up; a floating "jump to latest" button appears when
 * unpinned. The in-flight assistant turn renders as live rows (thinking,
 * tool cards, streaming text) that unmount once message_end finalizes.
 */
interface ChatStreamProps {
	footer?: ReactNode;
	subagentDialogHost?: HTMLElement | null;
}

export function ChatStream(props: ChatStreamProps) {
	const tabId = useRuntimeTabId();
	const sessionId = useSessionStore(s => s.sessionId);
	return <SessionTranscript key={`${tabId ?? ""}:${sessionId}`} {...props} />;
}

function SessionTranscript({ footer, subagentDialogHost }: ChatStreamProps) {
	const t = useT();
	const tabId = useRuntimeTabId();
	// A subagent page: someone else's history, with nothing to start or review.
	const readOnly = useReadOnlyTranscript();
	const subagentMode = useSettingsStore(state => state.pinnedAgents);
	const showSubagents = subagentDialogHost !== undefined && readOnly === null && subagentMode !== "off";
	const replyTimes = useSubagentsStore(state => state.replyTimes);
	const [selectedSubagent, setSelectedSubagent] = useState<string | null>(null);
	const subagentTriggerKey = useRef<string | null>(null);
	const status = useSessionStore(s => s.status);
	const messages = useMessagesStore(s => s.messages);
	const liveMessages = useMessagesStore(s => s.liveMessages);
	const transcriptStatus = useMessagesStore(s => s.transcriptStatus);
	const olderThanEntryId = useMessagesStore(s => s.olderThanEntryId);
	const isLoadingPage = useMessagesStore(s => s.isLoadingPage);
	const sessionKey = useTabsStore(state => state.tabs.find(tab => tab.id === tabId)?.sessionPath ?? null);
	// A live local echo must not hide cached history before the persisted window arrives.
	const cachedSession = messages.length === 0 && transcriptStatus !== "ready" ? sessionKey : null;
	const cachedMessages = useMemo(() => cachedTranscript(cachedSession), [cachedSession]);
	const history = cachedMessages ?? messages;
	const historyAtoms = useMemo(() => indexTranscriptAtoms(history), [history]);
	const transcriptAtoms = useMemo(
		() => (liveMessages.length ? indexTranscriptAtoms(liveMessages, historyAtoms) : historyAtoms),
		[historyAtoms, liveMessages],
	);
	const messageCount = history.length + liveMessages.length;
	const hasConversation = messageCount > 0;
	const subagentAnchors = useSubagentsStore(
		useShallow(state => {
			const anchors = new Map<string, number>();
			if (showSubagents) {
				for (const agent of state.subagents.values()) {
					const activity = subagentActivity(agent);
					const active = activity === "working" || activity === "waiting";
					// A terminal registry entry's last update is not its spawn.
					const timestamp = agent.spawnedAt ?? (active ? agent.lastUpdate : undefined);
					if (timestamp !== undefined && (hasConversation || active)) anchors.set(agent.id, timestamp);
				}
			}
			return anchors;
		}),
	);
	const streamingMessage = useMessagesStore(s => s.streamingMessage);
	const hasStreamingText = useMessagesStore(s => isRenderableMessageText(s.streamingText));
	const hasStreamingThinking = useMessagesStore(s => isRenderableMessageText(s.streamingThinking));
	const streamingReasoning = useMessagesStore(s => s.streamingReasoning);
	const hasStreamingTools = useToolsStore(s => s.streamingToolKeys.length > 0);
	const isStreaming = useSessionStore(s => s.isStreaming);
	const isCompacting = useSessionStore(s => s.isCompacting || s.isBackgroundCompacting);
	const awaitingModelSince = useSessionStore(s => s.awaitingModelSince);
	const waitingForAnswer = useWaitingForAnswer();
	const retryInfo = useSessionStore(s => s.retryInfo);
	const compactionInfo = useSessionStore(s => s.compactionInfo);
	const manualMaintenance = useSessionStore(s => s.manualMaintenance);
	const warmingCache = useSessionStore(s => s.cacheWarming !== null && s.cacheWarming.outcome === undefined);
	const sessionId = useSessionStore(s => s.sessionId);
	const switchPending = useSessionStore(s => s.switchPending);
	const savedView = useSessionStore(s => s.transcriptView);
	const saveView = useSessionStore(s => s.saveTranscriptView);
	const [restoreView] = useState(() => (savedView?.sessionId === sessionId ? savedView : null));
	const [historyStart, setHistoryStart] = useState<number | null>(() =>
		restoreView ? (restoreView.historyStart ?? 0) : null,
	);
	const windowStart = Math.min(historyStart ?? historyWindowStart(history, undefined, liveMessages), messageCount);
	// Freeze the head after hydration: live appends must not evict what the reader opened.
	useLayoutEffect(() => {
		if (historyStart === null && messageCount > 0) setHistoryStart(windowStart);
	}, [historyStart, messageCount, windowStart]);
	// A live append should copy at most the admitted past, never the unseen transcript.
	const historyTail = useMemo(
		() => (windowStart === 0 ? history : history.slice(windowStart)),
		[history, windowStart],
	);
	const windowMessages = useMemo(() => {
		if (liveMessages.length === 0) return historyTail;
		if (windowStart >= history.length) return liveMessages.slice(windowStart - history.length);
		return historyTail.concat(liveMessages);
	}, [history.length, historyTail, liveMessages, windowStart]);
	const prependRef = useRef<{ key: string; offset: number; screenOffset?: number } | null>(null);
	const settlingAnchorRef = useRef<typeof prependRef.current>(null);
	const historyGestureRef = useRef(false);
	const [processExpansion, setProcessExpansion] = useState<ReadonlyMap<string, boolean>>(
		() => restoreView?.processExpansion ?? new Map(),
	);
	// Live disclosures are temporary: finalization must not inherit their auto-open state.
	const [liveProcessExpansion, setLiveProcessExpansion] = useState<{
		key: string;
		reply: "before" | "draft" | "committed";
		expanded: boolean;
	} | null>(null);
	const [expandedUserKeys, setExpandedUserKeys] = useState<Set<string>>(() => new Set());
	const [pinned, setPinned] = useState(restoreView?.pinned ?? true);
	const [atLiveEdge, setAtLiveEdge] = useState(restoreView?.pinned ?? true);
	const [visibleRowIndex, setVisibleRowIndex] = useState(Number.MAX_SAFE_INTEGER);
	// Virtualizer measurements and programmatic scrollToIndex both emit scroll
	// events. Only an actual wheel/touch/scrollbar/keyboard gesture may unpin the
	// transcript; otherwise a session hydrate can mistake its own layout shift
	// for user intent and strand the view in arbitrary history.
	const userScrollIntentRef = useRef(!pinned);
	// Where the reader was looking when they last moved the viewport themselves.
	const gestureAnchorRef = useRef<{ index: string; offset: number } | null>(null);
	// And which way they moved it: only a gesture toward the tail may re-engage
	// following, so a stray tail-follow write cannot masquerade as reader intent.
	const gestureTowardTailRef = useRef<GestureTowardTail>(null);
	// Stops an in-flight reveal (search hit, find match); any reader gesture calls it.
	const revealCancelRef = useRef<(() => void) | null>(null);

	const { historyMessages, completions, replies, visibleSubagents } = useMemo(() => {
		const completions = new Map<string, AgentMessage[]>();
		const replies = new Map<string, number[]>();
		const visibleSubagents = new Map<string, number>();
		const first = windowMessages.find(message => messageTimestampMs(message) > 0);
		const firstTime = first ? messageTimestampMs(first) : 0;
		for (const [id, timestamp] of subagentAnchors) {
			if (timestamp >= firstTime) visibleSubagents.set(id, timestamp);
		}
		const historyMessages =
			subagentAnchors.size === 0
				? windowMessages
				: foldSubagentNotices(windowMessages, id => visibleSubagents.has(id), completions, replies);
		for (const [id, timestamp] of replyTimes) {
			if (!visibleSubagents.has(id)) continue;
			const times = replies.get(id);
			if (times) times.push(timestamp);
			else replies.set(id, [timestamp]);
		}
		return { historyMessages, completions, replies, visibleSubagents };
	}, [windowMessages, replyTimes, subagentAnchors]);
	const historyRows = useMemo<HistoryRow[]>(() => {
		const built = foldConversationTurns(buildHistoryRows(historyMessages, undefined, subagentAnchors), isStreaming);
		const grouped = groupReadRows(built) as HistoryRow[];
		return mergeSubagentRows(grouped, visibleSubagents);
	}, [historyMessages, subagentAnchors, visibleSubagents, isStreaming]);
	const selectedCompletions = useMemo(() => {
		if (!selectedSubagent || windowStart === 0)
			return selectedSubagent ? completions.get(selectedSubagent) : undefined;
		// Opening a card asks for its complete results, including notices on older pages.
		const all = new Map<string, AgentMessage[]>();
		foldSubagentNotices(
			liveMessages.length > 0 ? history.concat(liveMessages) : history,
			id => id === selectedSubagent,
			all,
			new Map(),
		);
		return all.get(selectedSubagent);
	}, [selectedSubagent, windowStart, completions, history, liveMessages]);
	const [skillStart, setSkillStart] = useState<AgentMessage | null>(null);
	const [skillDraft, setSkillDraft] = useState<SkillDraft | null>(null);
	const [openingSkillChat, setOpeningSkillChat] = useState(false);
	const openingSkillChatRef = useRef(false);
	const skillStartRow = useMemo(
		() =>
			skillStart
				? historyRows.findIndex(row => row.kind === "message" && matchesSkillRangeMessage(row.message, skillStart))
				: -1,
		[historyRows, skillStart],
	);
	const handleSkillRange = useCallback(
		async (message: AgentMessage, action: "start" | "selected" | "end") => {
			if (openingSkillChatRef.current || switchPending || !tabId) return;
			if (action !== "end") {
				setSkillStart(action === "start" ? message : null);
				return;
			}
			if (!skillStart) return;
			const result = buildSkillPrompt(
				liveMessages.length > 0 ? history.concat(liveMessages) : history,
				skillStart,
				message,
			);
			if ("error" in result) {
				toast({ variant: "warning", message: t(`chat.skillRange.${result.error}`) });
				return;
			}
			const tabs = useTabsStore.getState();
			const cwd =
				sessionRuntimeStore<SessionStore>(tabId, "session")?.getState().cwd ||
				tabs.tabs.find(tab => tab.id === tabId)?.cwd;
			if (!cwd) {
				toast({ variant: "warning", message: t("chat.skillRange.unavailable") });
				return;
			}
			openingSkillChatRef.current = true;
			setOpeningSkillChat(true);
			try {
				const target = await tabs.openTab({ kind: "chat", cwd });
				if (!target) return;
				const composer = sessionRuntimeStore<ComposerStore>(target, "composer");
				if (!composer) {
					toast({ variant: "error", message: t("tabs.newFailed") });
					return;
				}
				composer.getState().setDraft(current => (current ? `${current}\n\n${result.prompt}` : result.prompt));
				setSkillStart(null);
			} catch (cause) {
				toast({ variant: "error", title: t("tabs.newFailed"), message: describeError(cause) });
			} finally {
				openingSkillChatRef.current = false;
				setOpeningSkillChat(false);
			}
		},
		[history, liveMessages, skillStart, switchPending, t, tabId],
	);
	const repliedRows = useMemo(() => {
		const result = new Set<HistoryRow>();
		const nextActivity = new Map<string, number>();
		for (let index = historyRows.length - 1; index >= 0; index--) {
			const row = historyRows[index];
			if (row?.kind !== "subagent") continue;
			const until = nextActivity.get(row.id) ?? Infinity;
			const times = replies.get(row.id);
			// Live spawn frames are stamped on receipt; a reply can carry a wire
			// timestamp earlier than that local stamp, but belongs to this agent.
			if (times?.some(time => time < until && (!row.reuse || time >= row.timestamp))) result.add(row);
			nextActivity.set(row.id, row.timestamp);
		}
		return result;
	}, [historyRows, replies]);

	// What the latest run changed on disk, once it has settled: closes the turn
	// with one line leading to the review drawer. Tool events stream in at a high
	// rate mid-run, so the map is only subscribed while idle.
	const toolsTab = useActiveTabKind() !== "chat" && readOnly === null;
	const { lastPrompt, endedWithoutReply, committedReply } = useMemo(() => {
		let reply: AgentMessage | undefined;
		for (let index = messageCount - 1; index >= 0; index--) {
			const message = index < history.length ? history[index] : liveMessages[index - history.length];
			if (!message) continue;
			if (message.role === "user" && !message.steering) {
				const endedWithoutReply =
					reply?.stopReason === "stop" &&
					!reply.errorMessage &&
					!isRenderableMessageText(messageText(reply)) &&
					!(
						Array.isArray(reply.content) &&
						reply.content.some(block => block.type === "toolCall" || block.type === "image")
					);
				return {
					lastPrompt: message,
					endedWithoutReply,
					committedReply: reply?.stopReason === "stop" && isRenderableMessageText(messageText(reply)),
				};
			}
			if (!reply && message.role === "assistant" && !message.steering) reply = message;
		}
		return { lastPrompt: null, endedWithoutReply: false, committedReply: false };
	}, [history, liveMessages, messageCount]);
	const lastPromptAt = lastPrompt ? messageTimestampMs(lastPrompt) : null;
	const turnAnchor = lastPrompt ? processTurnAnchor(lastPrompt) : undefined;
	// Main keeps the tab running through background work even when a single agent run has yielded.
	const tabRunning = useTabsStore(state => state.tabs.some(tab => tab.id === tabId && tab.status === "running"));
	const settledTools = useToolsStore(s => (isStreaming ? null : s.activeTools));
	const turnChanges = useMemo(
		() =>
			toolsTab && settledTools && lastPromptAt !== null
				? summarizeTurnChanges(buildEditCandidates(settledTools), lastPromptAt)
				: null,
		[toolsTab, settledTools, lastPromptAt],
	);

	// The live line exists before message_start, and survives empty assistant envelopes.
	const hasStreamedContent = hasStreamingTranscriptContent(
		streamingMessage,
		hasStreamingText || hasStreamingThinking || hasStreamingTools,
	);
	const hasStreamToolCalls =
		hasStreamingTools ||
		(Array.isArray(streamingMessage?.content) && streamingMessage.content.some(block => block.type === "toolCall"));
	const replyPhase =
		hasStreamingText && !streamingReasoning && !hasStreamToolCalls
			? "draft"
			: !streamingMessage && committedReply
				? "committed"
				: "before";

	// WISA keeps actionable retry, maintenance and approval notices separate from work.
	const awaitingModel = isStreaming && awaitingModelSince != null && !hasStreamedContent;
	const standaloneStatus =
		waitingForAnswer || retryInfo != null || compactionInfo != null || manualMaintenance != null || warmingCache;
	const showStatusRow = standaloneStatus;

	// Pending queue bubbles tail the stream in delivery order (steering
	// interrupts first, follow-ups after) — the future user turns, deletable
	// in place via queue_remove.
	const queued = useQueuedMessages();
	const showNoReply =
		readOnly === null &&
		status === "ready" &&
		!tabRunning &&
		!isStreaming &&
		!isCompacting &&
		!showStatusRow &&
		endedWithoutReply;

	// Streaming deltas rerender this component for the live row, but they do not
	// change finalized history. Keep the O(history) row/key projection stable so
	// a long transcript does not get rebuilt for every token.
	const { rows, rowKeys, liveProcessKey } = useMemo(() => {
		const nextRows: Row[] = [...historyRows];
		if (turnChanges && lastPromptAt !== null && !isStreaming && !showStatusRow) {
			nextRows.push({ kind: "turnChanges", since: lastPromptAt, summary: turnChanges });
		}
		if (showNoReply && lastPromptAt !== null) nextRows.push({ kind: "noReply", since: lastPromptAt });
		let liveProcessKey: string | null = null;
		if (isStreaming) {
			const liveMessage = hasStreamedContent ? streamingMessage : null;
			let processIndex = -1;
			let process: ProcessRow | undefined;
			for (let index = historyRows.length - 1; index >= 0; index--) {
				const row = historyRows[index]!;
				if (row.kind === "message" && row.message.role === "user") break;
				if (row.kind === "process") {
					processIndex = index;
					process = row;
					break;
				}
			}
			const anchor = process?.anchor ?? turnAnchor;
			if (liveMessage) {
				const row = { kind: "streaming" as const, anchor, message: liveMessage, process };
				liveProcessKey = processRowKey(row);
				if (process) nextRows.splice(processIndex, 1);
				nextRows.push(row);
			} else if (process) {
				liveProcessKey = processRowKey(process);
				if (processIndex !== nextRows.length - 1) {
					nextRows.splice(processIndex, 1);
					nextRows.push(process);
				}
			} else {
				const row = { kind: "working" as const, anchor };
				liveProcessKey = processRowKey(row);
				nextRows.push(row);
			}
		}
		if (showStatusRow) nextRows.push({ kind: "pending" });
		for (const item of queued.steering) {
			nextRows.push({ kind: "queued", item, lane: "steering" });
		}
		for (const item of queued.followUp) {
			nextRows.push({ kind: "queued", item, lane: "followUp" });
		}
		return {
			rows: nextRows,
			rowKeys: buildTranscriptRowKeys(nextRows),
			liveProcessKey,
		};
	}, [
		historyRows,
		turnChanges,
		lastPromptAt,
		isStreaming,
		hasStreamedContent,
		turnAnchor,
		showStatusRow,
		showNoReply,
		queued.steering,
		queued.followUp,
		streamingMessage,
	]);
	if (
		liveProcessExpansion &&
		(liveProcessExpansion.key !== liveProcessKey || liveProcessExpansion.reply !== replyPhase)
	) {
		setLiveProcessExpansion(null);
	}

	const parentRef = useRef<HTMLDivElement>(null);
	const canvasRef = useRef<HTMLDivElement>(null);
	const footerRef = useRef<HTMLDivElement>(null);
	const conversationAnchors = useMemo(() => buildConversationAnchors(rows, rowKeys), [rows, rowKeys]);
	const tailRowKey = rowKeys.at(-1);
	const activeConversationIndex = useMemo(
		() => findConversationAnchorIndex(conversationAnchors, visibleRowIndex),
		[conversationAnchors, visibleRowIndex],
	);
	const handleVirtualizerChange = useCallback((instance: { range: { startIndex: number } | null }) => {
		const next = instance.range?.startIndex;
		if (next == null) return;
		setVisibleRowIndex(current => (current === next ? current : next));
	}, []);

	/** Chat tabs keep conversation-oriented copy without implying tool access. */
	const isChat = useActiveTabKind() === "chat";
	// Sidecar readiness and transcript readiness are independent.
	const tabHasHistory = useTabsStore(state =>
		tabAwaitsTranscript(state.tabs.find(candidate => candidate.id === tabId)),
	);
	const emptySessionLoaded = useSessionStore(
		state => Boolean(state.sessionId) && state.sessionFile === sessionKey && state.messageCount === 0,
	);
	const awaitingTranscript =
		(tabHasHistory || readOnly !== null) &&
		!emptySessionLoaded &&
		transcriptStatus === "pending" &&
		(status === "starting" || status === "ready");
	const transcriptFailed = tabHasHistory && readOnly === null && transcriptStatus === "error";
	const hasHistoryHeader = windowStart > 0 || Boolean(olderThanEntryId);
	const activeTabId = useTabsStore(state => state.activeTabId);
	// TanStack invalidates all row measurements when this callback changes.
	const getItemKey = useCallback((index: number) => rowKeys[index] ?? index, [rowKeys]);

	const virtualizer = useVirtualizer({
		count: rows.length,
		paddingStart: hasHistoryHeader ? HISTORY_HEADER_PX : rows.length > 0 ? 20 : 0,
		// A new transcript follows the live edge. Starting at zero first mounts
		// and parses the oldest rows, only to discard them when the follower runs.
		// Seed the estimated end instead; measurements and the existing follower
		// settle the actual tail. Restored reading positions still win.
		initialOffset: () => restoreView?.scrollOffset ?? rows.reduce((size, row) => size + estimateRowSize(row), 0),
		initialMeasurementsCache: restoreView?.measurements,
		getItemKey,
		// Prepend and restore have one explicit pixel-anchor owner below.
		anchorTo: "start",
		// Appends are followed by the explicit `pinned` effect below. Keeping the
		// virtualizer's independent append follower enabled made a small manual
		// scroll-up lose to streaming growth before React could unpin the view.
		followOnAppend: false,
		scrollEndThreshold: LIVE_EDGE_THRESHOLD_PX,
		// Row measurements can arrive while React is committing hydrated history.
		// Async rerenders avoid react-dom flushSync re-entry and the stale compositor
		// layers it produced on large transcripts.
		useFlushSync: false,
		getScrollElement: () => parentRef.current,
		estimateSize: i => estimateRowSize(rows[i]),
		// Normal-flow siblings retain fractional line heights. Rounding each row
		// (the virtualizer default) makes the canvas extent depend on which rows
		// are mounted, feeding range/scroll oscillation at the live edge.
		measureElement: (element, entry) => entry?.borderBoxSize[0]?.blockSize ?? element.getBoundingClientRect().height,
		overscan: 8,
		onChange: handleVirtualizerChange,
	});
	const totalSize = virtualizer.getTotalSize();
	const virtualItems = virtualizer.getVirtualItems();
	const scrollToTail = useCallback(() => {
		const el = parentRef.current;
		if (!el) return;
		el.scrollTop = el.scrollHeight;
		setAtLiveEdge(true);
	}, []);
	const viewRef = useRef({ pinned, processExpansion, historyStart: windowStart });
	viewRef.current = { pinned, processExpansion, historyStart: windowStart };
	useLayoutEffect(
		() => () => {
			const settlingAnchor = settlingAnchorRef.current ?? prependRef.current;
			revealCancelRef.current?.();
			const scroller = parentRef.current;
			const scrollOffset = scroller?.scrollTop ?? virtualizer.scrollOffset ?? 0;
			const viewport = scroller?.getBoundingClientRect();
			const painted =
				viewport &&
				[...scroller!.querySelectorAll<HTMLElement>("[data-row-key]")].find(row => {
					const bounds = row.getBoundingClientRect();
					return bounds.bottom > viewport.top + 4 && bounds.top < viewport.bottom;
				});
			const anchor = virtualizer.getVirtualItemForOffset(scrollOffset);
			saveView({
				sessionId,
				...viewRef.current,
				scrollOffset,
				anchorKey:
					settlingAnchor?.key ??
					painted?.dataset.rowKey ??
					(typeof anchor?.key === "string" ? anchor.key : undefined),
				anchorOffset:
					settlingAnchor?.offset ??
					(painted && viewport
						? viewport.top - painted.getBoundingClientRect().top
						: anchor
							? scrollOffset - anchor.start
							: 0),
				measurements: virtualizer.takeSnapshot(),
			});
		},
		[sessionId, saveView, virtualizer],
	);
	const restoredAnchor = useRef(false);
	useLayoutEffect(() => {
		if (restoredAnchor.current || !restoreView || restoreView.pinned) return;
		const index = rowKeys.indexOf(restoreView.anchorKey ?? "");
		if (index < 0) return;
		const offset = virtualizer.getOffsetForIndex(index, "start")?.[0];
		if (offset === undefined) return;
		prependRef.current = {
			key: restoreView.anchorKey!,
			offset: restoreView.anchorOffset,
			screenOffset: -restoreView.anchorOffset,
		};
		restoredAnchor.current = true;
	}, [restoreView, rowKeys, virtualizer]);

	useLayoutEffect(() => {
		const anchor = prependRef.current;
		if (!anchor) return;
		prependRef.current = null;
		const index = rowKeys.indexOf(anchor.key);
		if (index < 0) return;
		const offset = virtualizer.getOffsetForIndex(index, "start")?.[0];
		if (offset !== undefined) virtualizer.scrollToOffset(offset + anchor.offset);
		if (anchor.screenOffset === undefined) return;
		// Newly admitted rows above the viewport still carry estimated heights.
		// Hold the actual painted row while those estimates settle, not just its
		// initial virtual offset. Any reader gesture cancels this short correction.
		revealCancelRef.current?.();
		settlingAnchorRef.current = anchor;
		let frames = 0;
		let still = 0;
		let handle = 0;
		const stop = () => {
			cancelAnimationFrame(handle);
			if (revealCancelRef.current === stop) revealCancelRef.current = null;
			if (settlingAnchorRef.current === anchor) settlingAnchorRef.current = null;
		};
		const aim = () => {
			const scroller = parentRef.current;
			if (!scroller || ++frames > REVEAL_MAX_FRAMES) return stop();
			const row = [...scroller.querySelectorAll<HTMLElement>("[data-row-key]")].find(
				row => row.dataset.rowKey === anchor.key,
			);
			if (!row) {
				virtualizer.scrollToIndex(index, { align: "start" });
			} else {
				const delta = row.getBoundingClientRect().top - scroller.getBoundingClientRect().top - anchor.screenOffset!;
				if (Math.abs(delta) >= 1) {
					scroller.scrollTop += delta;
					still = 0;
				} else if (++still >= REVEAL_STILL_FRAMES) return stop();
			}
			handle = requestAnimationFrame(aim);
		};
		revealCancelRef.current = stop;
		handle = requestAnimationFrame(aim);
	}, [rowKeys, virtualizer]);
	const captureHistoryAnchor = useCallback(() => {
		if (prependRef.current) return;
		const scroller = parentRef.current;
		const offset = scroller?.scrollTop ?? virtualizer.scrollOffset ?? 0;
		const viewport = scroller?.getBoundingClientRect();
		const top = viewport?.top ?? 0;
		const painted =
			scroller &&
			[...scroller.querySelectorAll<HTMLElement>("[data-row-key]")].find(row => {
				const bounds = row.getBoundingClientRect();
				return bounds.bottom > top + 4 && bounds.top < viewport!.bottom;
			});
		if (painted?.dataset.rowKey) {
			const screenOffset = painted.getBoundingClientRect().top - top;
			prependRef.current = { key: painted.dataset.rowKey, offset: -screenOffset, screenOffset };
		} else {
			const anchor = virtualizer.getVirtualItemForOffset(offset);
			if (anchor && typeof anchor.key === "string")
				prependRef.current = { key: anchor.key, offset: offset - anchor.start };
		}
	}, [virtualizer]);
	const expandHistory = useCallback(
		(start: number) => {
			if (start >= windowStart || prependRef.current) return;
			captureHistoryAnchor();
			setHistoryStart(start);
		},
		[windowStart, captureHistoryAnchor],
	);
	const loadEarlierPage = useCallback(() => {
		if (!tabId) return Promise.resolve();
		return loadEarlierTranscript(tabId, () => {
			captureHistoryAnchor();
			setHistoryStart(0);
		});
	}, [tabId, captureHistoryAnchor]);
	const loadEarlier = useCallback(() => {
		historyGestureRef.current = false;
		userScrollIntentRef.current = true;
		gestureTowardTailRef.current = false;
		viewRef.current.pinned = false;
		setPinned(false);
		if (windowStart > 0) expandHistory(historyWindowStart(history, windowStart, liveMessages));
		else if (olderThanEntryId && !isStreaming && !isLoadingPage) {
			void loadEarlierPage().catch(error =>
				toast({ variant: "error", title: t("chat.loading.failed"), message: describeError(error) }),
			);
		}
	}, [
		history,
		liveMessages,
		windowStart,
		expandHistory,
		olderThanEntryId,
		isStreaming,
		isLoadingPage,
		loadEarlierPage,
		t,
	]);
	const maybeLoadEarlier = useCallback(() => {
		const el = parentRef.current;
		if (
			historyGestureRef.current &&
			gestureTowardTailRef.current !== true &&
			el &&
			el.scrollTop <= HISTORY_LOAD_THRESHOLD_PX
		)
			loadEarlier();
	}, [loadEarlier]);
	// Whether the tail belongs to the follower. An upward gesture is the only thing
	// that revokes it: `pinned` carries the reader's intent, and the measured edge is
	// the fallback for a stale unpinned flag from a restored view. Reading only the
	// measured edge lets one late measurement strand the stream far enough from
	// the edge that the follower would stop for the rest of the run.
	const followsTail = useCallback(
		(el: HTMLElement) =>
			!footerRef.current?.querySelector("[data-focused-card]") &&
			(viewRef.current.pinned || (isTranscriptAtLiveEdge(el) && gestureTowardTailRef.current !== false)),
		[],
	);

	// Both a committed row change and a ResizeObserver notification can ask to
	// follow the same growth. Do at most one scroll write before the next paint.
	const followFrame = useRef<number | null>(null);
	const scheduleFollow = useCallback(() => {
		if (followFrame.current !== null) return;
		followFrame.current = requestAnimationFrame(() => {
			followFrame.current = null;
			const el = parentRef.current;
			if (!el) return;
			if (!userScrollIntentRef.current && followsTail(el)) scrollToTail();
			else setAtLiveEdge(isTranscriptAtLiveEdge(el));
		});
	}, [followsTail, scrollToTail]);
	useEffect(() => {
		void tailRowKey;
		if (rows.length > 0 && totalSize > 0) scheduleFollow();
	}, [rows.length, scheduleFollow, tailRowKey, totalSize]);

	// Row measurements, fonts and images move the live edge after React has
	// committed the new rows: observe the canvas sizer. The viewport moves it
	// too — a composer growing with a long draft, a dock card opening, the window
	// resizing — so a pinned transcript follows the scroll container's own box
	// as well, instead of letting the latest turn slide under the composer.
	useEffect(() => {
		const el = parentRef.current;
		const canvas = canvasRef.current;
		if (!el || !canvas || typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(scheduleFollow);
		observer.observe(canvas);
		observer.observe(el);
		if (footerRef.current) observer.observe(footerRef.current);
		return () => observer.disconnect();
	}, [scheduleFollow]);
	useEffect(
		() => () => {
			if (followFrame.current === null) return;
			cancelAnimationFrame(followFrame.current);
			followFrame.current = null;
		},
		[],
	);

	// Entrance motion for content that genuinely arrives. Marking is imperative and
	// one-shot per row key so it never replays when the virtualizer recycles a row
	// back into the viewport, and never resets a fade that is still running.
	const lastAppended = useMessagesStore(s => s.lastAppended);
	const liveAppendRef = useRef(lastAppended);
	const entranceRef = useRef<ReturnType<typeof createRowEntranceState> | null>(null);
	// biome-ignore lint/correctness/useExhaustiveDependencies: the committed slots change when the virtual range moves.
	useLayoutEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const slots = new Map<string, HTMLElement>();
		const mounted: MountedTranscriptRow[] = [];
		for (const slot of canvas.querySelectorAll<HTMLElement>("[data-transcript-kind][data-row-key]")) {
			const key = slot.dataset.rowKey;
			const index = Number(slot.dataset.index);
			if (key === undefined || !Number.isFinite(index)) continue;
			slots.set(key, slot);
			mounted.push({ index, key });
		}
		entranceRef.current ??= createRowEntranceState(sessionId, rowKeys);
		const claims = claimRowEntrances(entranceRef.current, {
			sessionId,
			// `lastAppended` is untouched by hydration and pagination, so a change
			// here is a message this window has not shown before.
			live: isStreaming || lastAppended !== liveAppendRef.current,
			rowKeys,
			mounted,
		});
		liveAppendRef.current = lastAppended;
		for (const key of claims) slots.get(key)?.classList.add("omp-row-arrive");
	}, [isStreaming, lastAppended, rowKeys, sessionId, virtualItems]);

	// The row the reader is looking at, plus how far it sits from the top of the
	// viewport. Row indices are stable while a transcript streams, so this survives
	// the virtualizer swapping height estimates for measurements.
	const readingAnchor = useCallback((el: HTMLElement) => {
		const top = el.getBoundingClientRect().top;
		for (const row of el.querySelectorAll<HTMLElement>("[data-index]")) {
			const box = row.getBoundingClientRect();
			if (box.bottom > top + 4) return { index: row.dataset.index ?? "", offset: box.top - top };
		}
		return null;
	}, []);

	const handleScroll = useCallback(() => {
		const el = parentRef.current;
		if (!el) return;
		const atEdge = isTranscriptAtLiveEdge(el);
		setAtLiveEdge(atEdge);
		if (!userScrollIntentRef.current) return;
		if (el.scrollTop > HISTORY_LOAD_THRESHOLD_PX) historyGestureRef.current = true;
		maybeLoadEarlier();
		const anchor = readingAnchor(el);
		if (anchor) {
			const looked = gestureAnchorRef.current;
			gestureAnchorRef.current = anchor;
			// Same row, same place in it: the document moved under the reader, which
			// happens when measurements replace estimates above the viewport. Reading
			// that as "the reader came back" re-pins a view they just took.
			if (looked && looked.index === anchor.index && Math.abs(looked.offset - anchor.offset) < 2) return;
		}
		const nextPinned = shouldRePinTranscript(gestureTowardTailRef.current, atEdge);
		setPinned(nextPinned);
		// Reaching the live edge by a tailward gesture hands layout growth back to
		// the follower until another explicit gesture.
		if (nextPinned) userScrollIntentRef.current = false;
	}, [readingAnchor, maybeLoadEarlier]);

	// Every reader gesture takes the viewport: block the follower, forget the previous
	// reading anchor, and record which way they moved so only a trip back to the tail
	// can hand it over again.
	const beginGesture = useCallback((towardTail: GestureTowardTail) => {
		revealCancelRef.current?.();
		userScrollIntentRef.current = true;
		gestureAnchorRef.current = null;
		gestureTowardTailRef.current = towardTail;
		historyGestureRef.current = true;
	}, []);

	// A gesture can end without ever producing a scroll delta: a downward flick
	// while already at the bottom, or a scrollbar press that never moves. Since
	// handleScroll is the only other place the latch clears, an unlatched scroll
	// would leave the transcript latched forever — `pinned` stays true (so "jump
	// to latest" never appears) and both follow paths stay blocked.
	const endScrollGesture = useCallback(() => {
		const el = parentRef.current;
		userScrollIntentRef.current = false;
		gestureAnchorRef.current = null;
		if (el && isTranscriptAtLiveEdge(el)) setPinned(true);
	}, []);

	const releaseTailPin = useCallback(() => {
		beginGesture(null);
		setPinned(false);
		maybeLoadEarlier();
	}, [beginGesture, maybeLoadEarlier]);

	const handleWheel = useCallback(
		(event: React.WheelEvent<HTMLDivElement>) => {
			if (event.deltaY === 0) return; // A horizontal wheel claims nothing.
			revealCancelRef.current?.();
			if (event.deltaY > 0) {
				// Toward the tail needs no veto: an unpinned follower never moves the view,
				// and `handleScroll` re-pins once the movement lands. Latching here could
				// strand the transcript for good — a wheel that stops a few pixels short of
				// the edge emits no further scroll event to release the latch, so a pinned
				// view would stop following with nothing for the reader to act on.
				gestureTowardTailRef.current = true;
				return;
			}
			beginGesture(false);
			setPinned(false);
			maybeLoadEarlier();
		},
		[beginGesture, maybeLoadEarlier],
	);

	const handleScrollPointerDown = useCallback(
		(event: React.PointerEvent<HTMLDivElement>) => {
			const right = event.currentTarget.getBoundingClientRect().right;
			if (event.clientX >= right - 20) {
				beginGesture(null);
				setPinned(false);
			}
		},
		[beginGesture],
	);

	const handleScrollKeyDown = useCallback(
		(event: React.KeyboardEvent<HTMLDivElement>) => {
			if (["ArrowDown", "PageDown", "End", " "].includes(event.key)) {
				revealCancelRef.current?.();
				gestureTowardTailRef.current = true;
				return;
			}
			if (["ArrowUp", "PageUp", "Home"].includes(event.key)) {
				beginGesture(false);
				setPinned(false);
				maybeLoadEarlier();
			}
		},
		[beginGesture, maybeLoadEarlier],
	);

	const jumpToLatest = useCallback(() => {
		userScrollIntentRef.current = false;
		gestureAnchorRef.current = null;
		gestureTowardTailRef.current = true;
		setPinned(true);
		scrollToTail();
	}, [scrollToTail]);

	// A send reclaims the live edge even when the user had scrolled up. Mounted
	// keyed per tab+session, so seeding from the mount-time value keeps a
	// historical nonce from yanking a restored mid-transcript view to the bottom.
	const pinNonce = useSessionStore(s => s.transcriptPinNonce);
	const lastPinNonce = useRef(pinNonce);
	useEffect(() => {
		if (lastPinNonce.current === pinNonce) return;
		lastPinNonce.current = pinNonce;
		jumpToLatest();
	}, [pinNonce, jumpToLatest]);

	// Bring one row (or a spot inside it) near the top of the view and hold it
	// there. Rows above it measure taller than their estimates as they mount, and
	// the virtualizer never re-anchors on its own (see `anchorTo`), so a single
	// scrollToIndex lands short and the row drifts out of view; re-aim each frame
	// until it holds still. Any reader gesture cancels it.
	const revealRow = useCallback(
		(index: number, locate?: (row: HTMLElement) => number | null) => {
			revealCancelRef.current?.();
			userScrollIntentRef.current = false;
			gestureAnchorRef.current = null;
			gestureTowardTailRef.current = false;
			viewRef.current.pinned = false;
			setPinned(false);
			virtualizer.scrollToIndex(index, { align: "start" });
			let frames = 0;
			let still = 0;
			let handle = 0;
			const stop = () => {
				cancelAnimationFrame(handle);
				if (revealCancelRef.current === stop) revealCancelRef.current = null;
			};
			const aim = () => {
				const scroller = parentRef.current;
				if (!scroller || ++frames > REVEAL_MAX_FRAMES) return stop();
				const row = scroller.querySelector<HTMLElement>(`[data-index="${index}"]`);
				if (!row) {
					virtualizer.scrollToIndex(index, { align: "start" });
					handle = requestAnimationFrame(aim);
					return;
				}
				const inset = Math.min(REVEAL_TOP_INSET_PX, scroller.clientHeight / 4);
				const top = locate?.(row) ?? row.getBoundingClientRect().top;
				const delta = top - scroller.getBoundingClientRect().top - inset;
				const before = scroller.scrollTop;
				if (Math.abs(delta) >= 1) scroller.scrollTop = before + delta;
				// Settled, or pinned against either end of the document.
				if (Math.abs(delta) < 1 || scroller.scrollTop === before) {
					if (++still >= REVEAL_STILL_FRAMES) return stop();
				} else {
					still = 0;
				}
				handle = requestAnimationFrame(aim);
			};
			revealCancelRef.current = stop;
			handle = requestAnimationFrame(aim);
		},
		[virtualizer],
	);
	useEffect(() => () => revealCancelRef.current?.(), []);
	const jumpToConversation = useCallback((rowIndex: number) => revealRow(rowIndex), [revealRow]);
	const updateProcessExpanded = useCallback((key: string, expanded: boolean) => {
		setProcessExpansion(current => (current.get(key) === expanded ? current : new Map(current).set(key, expanded)));
	}, []);
	const updateUserTextExpanded = useCallback((key: string, expanded: boolean) => {
		setExpandedUserKeys(current => {
			if (current.has(key) === expanded) return current;
			const next = new Set(current);
			if (expanded) next.add(key);
			else next.delete(key);
			return next;
		});
	}, []);

	// Open at a message (conversation search): once this tab shows the requested
	// session file with its history loaded, bring the message near the top of the
	// view and mark it. A folded process group opens to show it. A message on
	// another branch says so.
	const sessionFile = useSessionStore(s => s.sessionFile);
	const focusTarget = useTranscriptFocusStore(s => s.target);
	const settleFocus = useTranscriptFocusStore(s => s.settle);
	const [foundKey, setFoundKey] = useState<string | null>(null);
	useEffect(() => {
		const target = focusTarget;
		if (!target || target.sessionPath !== sessionFile) return;
		if (Date.now() - target.requestedAt > TRANSCRIPT_FOCUS_TTL_MS) {
			settleFocus(target.nonce);
			return;
		}
		if (status !== "ready" || switchPending || messages.length === 0) return;
		const committedIndex = history.findIndex(message => message.entryId === target.entryId);
		const liveIndex = committedIndex < 0 ? liveMessages.findIndex(message => message.entryId === target.entryId) : -1;
		const targetIndex = liveIndex < 0 ? committedIndex : history.length + liveIndex;
		if (targetIndex >= 0 && targetIndex < windowStart) {
			expandHistory(historyWindowStart(history, targetIndex + HISTORY_PAGE_MESSAGES, liveMessages));
			return;
		}
		if (targetIndex < 0 && olderThanEntryId) {
			if (isLoadingPage || isStreaming) return;
			void loadEarlierPage().catch(error => {
				settleFocus(target.nonce);
				toast({ variant: "error", title: t("chat.loading.failed"), message: describeError(error) });
			});
			return;
		}
		const found = locateEntryRow(rows, target.entryId);
		settleFocus(target.nonce);
		if (!found) {
			toast({ variant: "info", message: t("search.notOnBranch") });
			return;
		}
		const key = rowKeys[found.index] ?? null;
		if (found.kind === "process" && key) updateProcessExpanded(key, true);
		const row = rows[found.index];
		if (row?.kind === "message" && row.message.role === "user" && key) updateUserTextExpanded(key, true);
		// Hold the view on the message: no tail following until the reader heads back down.
		revealRow(found.index);
		setFoundKey(key);
	}, [
		focusTarget,
		sessionFile,
		status,
		switchPending,
		messages.length,
		history,
		liveMessages,
		windowStart,
		expandHistory,
		olderThanEntryId,
		isLoadingPage,
		isStreaming,
		loadEarlierPage,
		rows,
		rowKeys,
		settleFocus,
		t,
		updateProcessExpanded,
		updateUserTextExpanded,
		revealRow,
	]);
	useEffect(() => {
		if (foundKey === null) return;
		const timer = window.setTimeout(() => setFoundKey(null), FOUND_MARK_MS);
		return () => clearTimeout(timer);
	}, [foundKey]);

	// Find in this conversation (⌘F). Matches come from the message data, since
	// rows scrolled out of view are not in the DOM for the browser's own find.
	const findRequest = useUiStore(s => s.transcriptFindRequest);
	const [findOpen, setFindOpen] = useState(false);
	const [findQuery, setFindQuery] = useState("");
	const [findIndex, setFindIndex] = useState(0);
	const findInputRef = useRef<HTMLInputElement>(null);
	const seenFindRequest = useRef(findRequest.nonce);
	// The handlers below are rebuilt every render; the request effect reads the latest.
	const findActions = useRef({ changeQuery: (_query: string) => {}, step: (_direction: 1 | -1) => {} });
	useEffect(() => {
		if (findRequest.nonce === seenFindRequest.current) return;
		seenFindRequest.current = findRequest.nonce;
		// Split panes each hold a transcript; only the focused tab answers.
		if (tabId && tabId !== activeTabId) return;
		if (findRequest.command !== "find") {
			findActions.current.step(findRequest.command === "next" ? 1 : -1);
			return;
		}
		// Selected text on one line becomes the query, and the view goes to it.
		// Finding is an explicit request to inspect the entire conversation, not
		// merely the loaded page. Keep ordinary opening/scrolling incremental.
		expandHistory(0);
		const selected = window.getSelection()?.toString().trim();
		if (selected && !selected.includes("\n")) findActions.current.changeQuery(selected);
		setFindOpen(true);
		// A bar that is already open takes focus back; a new one autofocuses.
		findInputRef.current?.focus();
		findInputRef.current?.select();
	}, [findRequest, tabId, activeTabId, expandHistory]);
	const findMatches = useMemo(
		() => (findOpen ? findTranscriptMatches(rows, findQuery) : []),
		[findOpen, rows, findQuery],
	);
	const findCurrent = findMatches.length === 0 ? 0 : Math.min(findIndex, findMatches.length - 1);
	const goToMatch = useCallback(
		(match: { rowIndex: number; occurrence: number }, query: string) => {
			const row = rows[match.rowIndex];
			const key = rowKeys[match.rowIndex];
			if (key && (row?.kind === "process" || (row?.kind === "streaming" && row.process)))
				updateProcessExpanded(key, true);
			if (row?.kind === "message" && row.message.role === "user" && key) updateUserTextExpanded(key, true);
			revealRow(match.rowIndex, element => {
				const ranges = findRangesInRow(element, query);
				return ranges[Math.min(match.occurrence, ranges.length - 1)]?.getBoundingClientRect().top ?? null;
			});
		},
		[rows, rowKeys, revealRow, updateProcessExpanded, updateUserTextExpanded],
	);
	const changeFindQuery = (query: string) => {
		setFindQuery(query);
		// A new query starts from where the reader is, not from the top.
		const matches = findTranscriptMatches(rows, query);
		const ahead = matches.findIndex(match => match.rowIndex >= visibleRowIndex);
		const next = ahead === -1 ? 0 : ahead;
		setFindIndex(next);
		const match = matches[next];
		if (match) goToMatch(match, query);
	};
	const stepFind = (direction: 1 | -1) => {
		if (findMatches.length === 0) return;
		const next = (findCurrent + direction + findMatches.length) % findMatches.length;
		setFindIndex(next);
		const match = findMatches[next];
		if (match) goToMatch(match, findQuery);
	};
	findActions.current = { changeQuery: changeFindQuery, step: stepFind };
	const closeFind = () => {
		setFindOpen(false);
		paintFindHighlights([], null);
		parentRef.current?.focus({ preventScroll: true });
	};
	// Repaint after every render while open: rows mount and unmount as the reader scrolls.
	useLayoutEffect(() => {
		if (!findOpen) return;
		const scroller = parentRef.current;
		if (!scroller || findMatches.length === 0) {
			paintFindHighlights([], null);
			return;
		}
		const current = findMatches[findCurrent];
		const matchedRows = new Set(findMatches.map(match => match.rowIndex));
		const all: Range[] = [];
		let currentRange: Range | null = null;
		for (const element of scroller.querySelectorAll<HTMLElement>("[data-index]")) {
			const index = Number(element.dataset.index);
			if (!matchedRows.has(index)) continue;
			const ranges = findRangesInRow(element, findQuery);
			all.push(...ranges);
			if (current?.rowIndex === index)
				currentRange = ranges[Math.min(current.occurrence, ranges.length - 1)] ?? null;
		}
		paintFindHighlights(all, currentRange);
	});
	useEffect(() => () => paintFindHighlights([], null), []);

	// Messages hydrate via hydrateSession (use-rpc-events) on sidecar ready -
	// no separate fetch here (that would double-download the transcript).

	const showWelcome =
		!awaitingTranscript &&
		!transcriptFailed &&
		rows.length === 0 &&
		!isStreaming &&
		!switchPending &&
		readOnly === null;
	// Loading an empty surface must not move the editor to the footer and back.
	const startLayout = rows.length === 0 && !isStreaming && readOnly === null && !transcriptFailed;

	return (
		<TranscriptAtomContext.Provider value={transcriptAtoms}>
			<div
				className="omp-transcript-editorial relative flex min-h-0 flex-1 flex-col bg-transparent [container-type:size]"
				data-start-layout={startLayout || undefined}
			>
				{findOpen && (
					<TranscriptFindBar
						current={findCurrent}
						inputRef={findInputRef}
						onClose={closeFind}
						onQueryChange={changeFindQuery}
						onStep={stepFind}
						query={findQuery}
						total={findMatches.length}
					/>
				)}
				{skillStart && !switchPending && (
					<div className="flex items-center justify-between gap-3 border-b border-(--omp-border-muted) px-4 py-1.5 text-omp-xs text-(--omp-muted)">
						<span role="status">{t("chat.skillRange.marked")}</span>
						<button
							className="rounded-md px-2 py-1 hover:bg-(--omp-selected-bg) disabled:opacity-50"
							disabled={openingSkillChat}
							onClick={() => setSkillStart(null)}
							type="button"
						>
							{t("common.cancel")}
						</button>
					</div>
				)}
				<div
					ref={parentRef}
					aria-label={t("chat.transcript.label")}
					aria-busy={awaitingTranscript || Boolean(switchPending)}
					data-history-start={windowStart}
					onScroll={handleScroll}
					onWheel={handleWheel}
					onTouchMove={releaseTailPin}
					onTouchEnd={endScrollGesture}
					onPointerDown={handleScrollPointerDown}
					onPointerUp={endScrollGesture}
					onPointerCancel={endScrollGesture}
					onKeyDown={handleScrollKeyDown}
					tabIndex={0}
					className={cx(
						"omp-transcript-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain",
						!startLayout && (rows.length > 0 ? "pb-8" : Boolean(footer) && "pb-4"),
					)}
				>
					{readOnly === null && <TranscriptQuoteAction tabId={tabId} transcriptRef={parentRef} />}
					{switchPending && (
						<div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px overflow-hidden">
							<div className="omp-indeterminate-progress h-full bg-[var(--omp-accent)]" />
						</div>
					)}
					{transcriptFailed && !switchPending && (
						<div className="flex items-center gap-2 px-4 py-2 text-omp-sm text-(--omp-muted)">
							<span role="status">{t("chat.loading.failed")}</span>
							{tabId && (
								<button
									className="omp-pressable rounded-md px-2 py-1"
									type="button"
									onClick={() => void hydrateTabSession(tabId)}
								>
									{t("common.retry")}
								</button>
							)}
						</div>
					)}
					{startLayout && (
						<div
							style={{ visibility: showWelcome ? undefined : "hidden" }}
							aria-hidden={!showWelcome || undefined}
						>
							<WelcomeScenes mode={isChat ? "chat" : "agent"} footer={!isChat && <StartWorkspacePicker />} />
						</div>
					)}
					<div
						ref={canvasRef}
						className="omp-transcript-canvas"
						// Geometry is committed by the virtualizer, never a CSS transition
						// (including the universal reduced-motion transition duration).
						style={{ height: totalSize, position: "relative", width: "100%", transitionProperty: "none" }}
					>
						{hasHistoryHeader && (
							<div
								className="absolute inset-x-0 top-0 flex items-center justify-center"
								style={{ height: HISTORY_HEADER_PX }}
							>
								<button
									type="button"
									onClick={loadEarlier}
									disabled={windowStart === 0 && (isLoadingPage || isStreaming)}
									aria-busy={isLoadingPage}
									className="rounded-md px-3 py-1 text-omp-sm text-[var(--omp-muted)] hover:text-[var(--omp-text)] focus-visible:outline focus-visible:outline-2"
								>
									{t(isLoadingPage ? "chat.loading.earlier" : "chat.history.earlier")}
								</button>
							</div>
						)}
						{/* The virtual canvas owns scroll extent; only its painted window flows.
						    A row growing before measurement must push its mounted siblings. */}
						<div
							className="omp-transcript-window"
							style={{
								position: "absolute",
								top: virtualItems[0]?.start ?? 0,
								left: 0,
								width: "100%",
								display: "flex",
								flexDirection: "column",
								transitionProperty: "none",
							}}
						>
							{virtualItems.map(item => {
								const row = rows[item.index];
								if (!row) return null;
								const rowKey = rowKeys[item.index] ?? String(item.key);
								const processKey =
									row.kind === "process" || row.kind === "streaming" || row.kind === "working"
										? processRowKey(row)
										: rowKey;
								const liveProcess = processKey === liveProcessKey;
								const canMarkSkill =
									readOnly === null &&
									tabId &&
									!switchPending &&
									row.kind === "message" &&
									isSkillRangeMessage(row.message);
								const skillAction = canMarkSkill
									? item.index === skillStartRow
										? "selected"
										: skillStartRow >= 0 && item.index > skillStartRow && row.message.role === "assistant"
											? "end"
											: "start"
									: undefined;
								return (
									<div
										key={item.key}
										data-index={item.index}
										data-row-key={rowKey}
										data-transcript-kind={row.kind}
										className={rowKey === foundKey ? "omp-row-found" : undefined}
										ref={virtualizer.measureElement}
										style={{
											position: "relative",
											width: "100%",
											flexShrink: 0,
											transitionProperty: "none",
										}}
									>
										<div className="omp-transcript-row">
											{row.kind === "message" ? (
												<MessageBubble
													message={row.message}
													onReviewSkillDraft={
														readOnly === null && isChat && !switchPending ? setSkillDraft : undefined
													}
													onSkillRangeAction={skillAction ? handleSkillRange : undefined}
													onUserTextExpandedChange={
														row.message.role === "user" ? updateUserTextExpanded : undefined
													}
													reaction={row.reaction}
													repeats={row.repeats}
													rowKey={row.message.role === "user" ? rowKey : undefined}
													runningIndicator="dot"
													skillRangeAction={skillAction}
													skillRangeBusy={openingSkillChat}
													todoReminders={row.todoReminders}
													userTextExpanded={
														row.message.role === "user" ? expandedUserKeys.has(rowKey) : undefined
													}
												/>
											) : row.kind === "readGroup" ? (
												<ReadGroupCard entries={row.entries} runningIndicator="dot" usage={row.usage} />
											) : row.kind === "process" || row.kind === "streaming" || row.kind === "working" ? (
												<ProcessTurn
													awaitingModel={awaitingModel && !standaloneStatus && liveProcess}
													expanded={
														liveProcess
															? liveProcessExpansion?.expanded === true
															: processExpansion.get(processKey) === true
													}
													immediateClose={
														liveProcess
															? liveProcessExpansion === null
															: !processExpansion.has(processKey)
													}
													onExpandedChange={expanded =>
														liveProcess
															? setLiveProcessExpansion({
																	key: processKey,
																	reply: replyPhase,
																	expanded,
																})
															: updateProcessExpanded(processKey, expanded)
													}
													process={
														row.kind === "process"
															? row
															: row.kind === "streaming"
																? row.process
																: undefined
													}
													streamingMessage={row.kind === "streaming" ? row.message : undefined}
													working={liveProcess}
													liveStartedAt={lastPromptAt || undefined}
												/>
											) : row.kind === "subagent" ? (
												<SubagentHistoryCard
													agentId={row.id}
													full={subagentMode === "full"}
													onOpen={() => {
														subagentTriggerKey.current = rowKey;
														setSelectedSubagent(row.id);
													}}
													replied={repliedRows.has(row)}
													reused={row.reuse !== undefined}
												/>
											) : row.kind === "queued" ? (
												<QueuedMessageBubble item={row.item} lane={row.lane} />
											) : row.kind === "turnChanges" ? (
												<TurnChangesRow summary={row.summary} />
											) : row.kind === "noReply" ? (
												<div
													role="status"
													className="ps-(--omp-editorial-inset) pe-(--omp-editorial-edge) py-2 text-omp-sm text-[var(--omp-muted)]"
												>
													{t("chat.turn.noReply")}
												</div>
											) : (
												<TurnStatusRow />
											)}
										</div>
									</div>
								);
							})}
						</div>
					</div>
					{footer && (
						<div className="omp-transcript-row" ref={footerRef}>
							{footer}
						</div>
					)}
				</div>
				<ConversationNavigator
					activeIndex={pinned ? conversationAnchors.length - 1 : activeConversationIndex}
					anchors={conversationAnchors}
					onNavigate={jumpToConversation}
				/>
				{rows.length > 0 && !pinned && !atLiveEdge && (
					<button
						type="button"
						onClick={jumpToLatest}
						className="absolute bottom-5 left-1/2 flex h-9 -translate-x-1/2 items-center gap-2 rounded-full border border-[var(--omp-border)] bg-[var(--omp-bg-elevated)] px-4 text-omp-md font-medium text-[var(--omp-text)] shadow-[var(--omp-shadow-md)] hover:bg-[var(--omp-selected-bg)]"
					>
						<ArrowDown aria-hidden size={14} />
						{t("chat.jumpToLatest")}
					</button>
				)}
			</div>
			{subagentDialogHost && showSubagents && (
				<SubagentHistoryDialog
					agentId={selectedSubagent}
					completions={selectedCompletions}
					dialogHost={subagentDialogHost}
					fallbackRestoreFocus={() => {
						const transcript = parentRef.current;
						const key = subagentTriggerKey.current;
						if (!transcript || key === null) return transcript;
						return (
							transcript.querySelector<HTMLElement>(
								`[data-row-key="${CSS.escape(key)}"] button[aria-haspopup="dialog"]`,
							) ?? transcript
						);
					}}
					onClose={() => setSelectedSubagent(null)}
				/>
			)}
			{skillDraft && <SkillDraftDialog draft={skillDraft} onClose={() => setSkillDraft(null)} />}
		</TranscriptAtomContext.Provider>
	);
}

function StartWorkspacePicker() {
	const t = useT();
	const cwd = useSessionStore(state => state.cwd);
	const tabId = useRuntimeTabId();
	const isWork = useTabIsWork(tabId);
	const alias = useSidebarPrefs(state => state.groupAliases[cwd]);
	const [open, setOpen] = useState(false);
	const label = isWork || !cwd ? t("sidebar.defaultWorkspace") : (alias ?? (basename(cwd) || cwd));
	return (
		<>
			<button
				type="button"
				aria-label={t("titlebar.openProject")}
				aria-haspopup="dialog"
				aria-expanded={open}
				data-start-workspace-picker
				title={isWork ? label : cwd || label}
				onClick={() => setOpen(true)}
				className="omp-start-workspace-picker omp-pressable"
			>
				<LiquidGlassLayer />
				<Folder size={15} aria-hidden="true" className="shrink-0" />
				<span className="truncate">{label}</span>
				<ChevronDown size={13} aria-hidden="true" className="shrink-0" />
			</button>
			{open && <WorkspaceDialog open intent="start" onClose={() => setOpen(false)} />}
		</>
	);
}

function ProcessMessages({ messages }: { messages: readonly AgentMessage[] }) {
	const rows = groupReadRows(messages.map(message => ({ kind: "message" as const, message })));
	return rows.map((row, index) =>
		row.kind === "readGroup" ? (
			<ReadGroupCard
				inset
				key={`read-${row.entries[0]?.toolKey ?? index}`}
				entries={row.entries}
				usage={row.usage}
				runningIndicator="dot"
			/>
		) : (
			<MessageBubble
				compact
				key={`${row.message.id ?? row.message.entryId ?? String(row.message.timestamp ?? "process")}-${index}`}
				message={row.message}
				runningIndicator="dot"
			/>
		),
	);
}

/** Keep eval titles visible without mounting the other tools or reasoning. */
function splitProcessEvals(process: ProcessRow | undefined) {
	const evals: StreamingToolCard[] = [];
	if (!process?.toolNames.includes("eval")) {
		return { evals, messages: process?.messages, toolCallIds: process?.toolCallIds };
	}
	const messages: AgentMessage[] = [];
	const seen = new Set<string>();
	for (const message of process.messages) {
		if (
			!Array.isArray(message.content) ||
			!message.content.some(block => block.type === "toolCall" && block.name === "eval")
		) {
			messages.push(message);
			continue;
		}
		const content = message.content.filter(block => {
			if (block.type !== "toolCall" || block.name !== "eval") return true;
			const id = toolEntryKey(block);
			if (!seen.has(id)) {
				seen.add(id);
				evals.push({ id, name: block.name, args: block.arguments });
			}
			return false;
		});
		if (content.length > 0) messages.push({ ...message, content });
	}
	return {
		evals,
		messages,
		toolCallIds: process.toolCallIds.filter((_, index) => process.toolNames[index] !== "eval"),
	};
}

/** The process stays mounted when the same virtual row gains or loses live prose. */
export function ProcessTurn({
	awaitingModel = false,
	expanded,
	immediateClose,
	liveStartedAt,
	onExpandedChange,
	process,
	streamingMessage,
	working = false,
}: {
	awaitingModel?: boolean;
	expanded: boolean;
	immediateClose?: boolean;
	liveStartedAt?: number;
	onExpandedChange: (expanded: boolean) => void;
	process?: ProcessRow;
	streamingMessage?: AgentMessage;
	working?: boolean;
}) {
	const t = useT();
	const hideThinking = useDisplayPreference("hideThinkingBlock");
	const hasThinking = useMessagesStore(s => !!streamingMessage && isRenderableMessageText(s.streamingThinking));
	const reasoning = useMessagesStore(s => !!streamingMessage && s.streamingReasoning);
	const hasText = useMessagesStore(s => !!streamingMessage && isRenderableMessageText(s.streamingText));
	const replyText =
		streamingMessage && Array.isArray(streamingMessage.content)
			? streamingMessage.content
					.flatMap(block =>
						block.type === "toolCall" &&
						block.name === "write" &&
						typeof block.arguments?.path === "string" &&
						block.arguments.path.startsWith("out://") &&
						typeof block.arguments.content === "string"
							? [block.arguments.content]
							: [],
					)
					.join("\n\n")
			: "";
	// Only the live row watches pending tool cards. Historical groups subscribe
	// to their own calls in ExecutionGroup and ToolCard.
	const activeTools = useToolsStore(s => (streamingMessage && s.streamingToolKeys.length > 0 ? s.activeTools : null));
	const streamingToolKeys = useToolsStore(s => (streamingMessage ? s.streamingToolKeys : null));
	const cards = streamingMessage
		? streamingProcessCards(streamingMessage, streamingToolKeys, activeTools, process)
		: null;
	const { evals, messages, toolCallIds: processToolIds } = useMemo(() => splitProcessEvals(process), [process]);
	const liveEvals = cards?.filter(card => card.name === "eval");
	const detailCards = liveEvals?.length ? cards?.filter(card => card.name !== "eval") : cards;
	const liveSteps = detailCards?.length ?? 0;
	const hasDetails =
		liveSteps > 0 ||
		(!hideThinking && hasThinking) ||
		!!messages?.some(
			message =>
				!hideThinking ||
				!Array.isArray(message.content) ||
				message.content.some(block => block.type !== "thinking"),
		);
	const live = working || reasoning || liveSteps > 0;
	const liveTool = live ? detailCards?.findLast(card => card.name) : undefined;
	const target = liveTool && toolProgressTarget(liveTool.name, liveTool.args);
	const description = liveTool
		? target
			? `${toolLabel(liveTool.name, t)} ${target}`
			: (toolDescription(liveTool.name, liveTool.args)?.slice(0, 120) ?? toolLabel(liveTool.name, t))
		: undefined;
	const first = process?.messages[0];
	const last = process?.messages.at(-1);
	const startedAt = first ? messageTimestampMs(first) : 0;
	const endedAt = last ? messageTimestampMs(last) : 0;
	const turnClass = hasText ? "omp-assistant-turn" : "omp-assistant-turn--compact";

	const hasEvals = evals.length > 0 || !!liveEvals?.length;
	const showGroup =
		hasDetails ||
		!!process?.backgroundEvents ||
		!!process?.failedEvents ||
		live ||
		(!hasEvals && (process || hasThinking));
	const work = (hasEvals || showGroup) && (
		<div key="work" className="omp-transcript-process ps-(--omp-editorial-inset) pe-(--omp-editorial-edge)">
			{hasEvals && (
				<div className="omp-eval-progress">
					{[...evals, ...(liveEvals ?? [])].map(({ id, args }) => (
						<ToolCard
							key={id}
							toolCallId={id}
							toolName="eval"
							args={args}
							runningIndicator="dot"
							inlineProgress
						/>
					))}
				</div>
			)}
			{showGroup && (
				<ExecutionGroup
					backgroundEvents={process?.backgroundEvents}
					description={description}
					endedAt={endedAt}
					expanded={expanded}
					failureCount={process?.failedEvents}
					hasDetails={hasDetails}
					immediateClose={immediateClose}
					live={live}
					liveStartedAt={liveStartedAt}
					onExpandedChange={onExpandedChange}
					startedAt={startedAt}
					toolCallIds={
						live && detailCards?.length
							? [...(processToolIds ?? NO_TOOL_CALLS), ...detailCards.map(card => card.id)]
							: (processToolIds ?? NO_TOOL_CALLS)
					}
				>
					{messages && <ProcessMessages messages={messages} />}
					{hasThinking && !hideThinking && <ThinkingBlock live />}
					{detailCards && liveSteps > 0 && <StreamingToolCards cards={detailCards} />}
				</ExecutionGroup>
			)}
		</div>
	);
	const prose = streamingMessage && (
		<div key="prose" className={cx("omp-streaming-turn flex", turnClass)}>
			<div className="omp-transcript-content min-w-0">
				<StreamingText replyText={replyText} />
			</div>
		</div>
	);
	// Leave every streamed passage above the live disclosure; only settled work heads the answer.
	return (
		<>
			{working ? [prose, work] : [work, prose]}
			{awaitingModel && <TurnStatusRow hintOnly />}
		</>
	);
}

interface StreamingToolCard {
	id: string;
	name: string;
	args: Record<string, unknown>;
}

function streamingProcessCards(
	message: AgentMessage,
	streamingToolKeys: readonly string[] | null,
	activeTools: ReadonlyMap<string, ToolEntry> | null,
	process: ProcessRow | undefined,
): StreamingToolCard[] {
	const cards: StreamingToolCard[] = [];
	const seen = new Set(process?.toolCallIds);
	if (Array.isArray(message.content)) {
		for (const block of message.content) {
			if (block.type !== "toolCall") continue;
			if (
				block.name === "write" &&
				typeof block.arguments?.path === "string" &&
				block.arguments.path.startsWith("out://")
			)
				continue;
			const id = toolEntryKey(block);
			if (seen.has(id)) continue;
			seen.add(id);
			cards.push({ id, name: block.name, args: block.arguments });
		}
	}
	if (streamingToolKeys && activeTools) {
		for (const id of streamingToolKeys) {
			const entry = activeTools.get(id);
			if (
				entry?.toolName &&
				!seen.has(id) &&
				!(
					entry.toolName === "write" &&
					typeof entry.args?.path === "string" &&
					entry.args.path.startsWith("out://")
				)
			)
				cards.push({ id, name: entry.toolName, args: entry.args });
		}
	}
	return cards;
}

function StreamingToolCards({ cards }: { cards: readonly StreamingToolCard[] }) {
	// Keep read grouping identical to the finalized path, including lone reads.
	const children: ReactNode[] = [];
	let reads: ReadGroupEntry[] = [];
	const flush = () => {
		if (reads.length === 0) return;
		children.push(<ReadGroupCard inset key={`rg-${reads[0]?.callId}`} entries={reads} runningIndicator="dot" />);
		reads = [];
	};
	for (const card of cards) {
		const read = card.name === "read" ? collapsibleReadTarget(card.args) : null;
		if (read) {
			reads.push({ callId: card.id, toolKey: card.id, ...read, args: card.args });
			continue;
		}
		flush();
		children.push(
			<ToolCard key={card.id} toolCallId={card.id} toolName={card.name} args={card.args} runningIndicator="dot" />,
		);
	}
	flush();
	return <div>{children}</div>;
}

/** Elapsed time stays hidden for answers that arrive promptly — a counter on every turn is noise. */
const ELAPSED_VISIBLE_SECONDS = 5;
/** Seconds past which the waiting row escalates to the slow-response hint. */
const SLOW_RESPONSE_HINT_SECONDS = 30;
/**
 * Seconds past which the row escalates again to the stalled-connection hint.
 * The provider first-event watchdog fires at ~300s (and auto-retry may
 * follow); telling the user that up front turns a silent 5-minute wait into
 * an informed one — they know it's still alive, why, and that Stop aborts now.
 */
const STALLED_RESPONSE_HINT_SECONDS = 90;

function useWaitingForAnswer(): boolean {
	return useExtensionUiStore(s =>
		s.pendingRequests.some(
			request => request.method === "form" || request.method === "ask" || request.method === "askDialog",
		),
	);
}

/**
 * Live status row for the windows where the agent is busy but the transcript
 * has nothing to show yet:
 *
 * - retry: a provider failure the agent is retrying — countdown, attempt,
 *   the failure (unless the failed reply above already shows it), and Stop.
 * - compaction: `{reason}{action}…` for auto-maintenance, same reason/action
 *   vocabulary as the TUI loader.
 * - manual maintenance: a compaction or handoff, with its elapsed time and Stop.
 * - waiting: between turn_start and the first streamed event. Elapsed time
 *   appears only once the wait is noticeable; past 30s a slow-response hint,
 *   past 90s a stalled hint with Stop.
 */
export function TurnStatusRow({ hintOnly = false }: { hintOnly?: boolean } = {}) {
	const t = useT();
	const rpc = useTabRpc();
	const tabId = useRuntimeTabId();
	const waitingForAnswer = useWaitingForAnswer();
	const retryInfo = useSessionStore(s => s.retryInfo);
	const compactionInfo = useSessionStore(s => s.compactionInfo);
	const manualMaintenance = useSessionStore(s => s.manualMaintenance);
	const warmingCache = useSessionStore(s => s.cacheWarming !== null && s.cacheWarming.outcome === undefined);
	const awaitingModelSince = useSessionStore(s => s.awaitingModelSince);
	const waitingForLocalModel = useModelStore(s => s.model?.provider === LOCAL_MODEL_PROVIDER);
	// The failed reply already in the transcript, so the retry row never prints its error twice.
	const shownError = useMessagesStore(s => {
		const last = s.liveMessages.at(-1) ?? s.messages.at(-1);
		return last?.role === "assistant" && typeof last.errorMessage === "string" ? last.errorMessage : null;
	});
	const now = Date.now();
	// 1s ticking clock shared by the countdown/elapsed variants.
	const [, setNowTick] = useState(0);
	useEffect(() => {
		if (waitingForAnswer) return;
		const interval = setInterval(() => setNowTick(tick => tick + 1), 1000);
		return () => clearInterval(interval);
	}, [waitingForAnswer]);
	const stop = () => void abortActiveTurn(rpc, tabId);

	if (waitingForAnswer) {
		return (
			<div
				className="omp-status-turn ps-(--omp-editorial-inset) pe-(--omp-editorial-edge) text-omp-md text-(--omp-muted)"
				role="status"
			>
				{t("chat.waitingForAnswer")}
			</div>
		);
	}

	if (retryInfo) {
		const remainingSeconds = Math.max(0, Math.ceil((retryInfo.startedAt + retryInfo.delayMs - now) / 1000));
		const when =
			remainingSeconds >= 60
				? t("chat.retry.scheduled", { time: formatClock(retryInfo.startedAt + retryInfo.delayMs) })
				: remainingSeconds > 0
					? t("chat.retry.pending", { seconds: remainingSeconds })
					: t("chat.retry.inflight");
		const detail = retryInfo.errorMessage && retryInfo.errorMessage !== shownError ? retryInfo.errorMessage : null;
		return (
			<div className="omp-status-turn ps-(--omp-editorial-inset) pe-(--omp-editorial-edge)">
				<span aria-atomic="true" aria-live="polite" className="sr-only" role="status">
					{t("chat.retry.announcement", { attempt: retryInfo.attempt, maxAttempts: retryInfo.maxAttempts })}
				</span>
				<div className="omp-retry-card flex min-w-0 items-start gap-3 rounded-xl border px-3.5 py-2.5">
					<RotateCw aria-hidden size={14} className="mt-0.5 shrink-0 animate-spin text-[var(--omp-warning)]" />
					<div className="min-w-0 flex-1">
						<p className="text-omp-md text-[var(--omp-text)]">
							{when}
							<span className="ms-2 text-omp-sm tabular-nums text-[var(--omp-dim)]">
								{t("chat.retry.attempt", { attempt: retryInfo.attempt, maxAttempts: retryInfo.maxAttempts })}
							</span>
						</p>
						{detail && (
							<p className="mt-0.5 line-clamp-2 break-words text-omp-sm text-[var(--omp-muted)]" title={detail}>
								{describeProviderError(detail)}
							</p>
						)}
					</div>
					<button
						type="button"
						onClick={stop}
						className="omp-pressable -my-0.5 h-7 shrink-0 rounded-full px-2.5 text-omp-sm font-medium text-[var(--omp-muted)] hover:bg-[var(--omp-selected-bg)] hover:text-[var(--omp-text)]"
					>
						{t("chat.retry.stop")}
					</button>
				</div>
			</div>
		);
	}

	if (!compactionInfo && manualMaintenance) {
		return (
			<div className="omp-status-turn ps-(--omp-editorial-inset) pe-(--omp-editorial-edge)">
				<LongTaskStatus
					card={{
						icon: manualMaintenance.kind === "compact" ? <Layers size={15} /> : <Handshake size={15} />,
						detail: t(`chat.maintenance.detail.${manualMaintenance.kind}`),
					}}
					label={t(`chat.maintenance.${manualMaintenance.kind}`)}
					onStop={() => void rpc.abortCompaction()}
					slowHint={t("chat.maintenance.slow")}
					startedAt={manualMaintenance.startedAt}
				/>
			</div>
		);
	}

	let label: string;
	let announcement: string;
	let elapsed: string | null = null;
	let hint: { text: ReactNode; tone: "dim" | "warning"; stop: boolean } | null = null;
	if (compactionInfo) {
		const reason = compactionInfo.reason === "threshold" ? "" : t(`chat.compaction.reason.${compactionInfo.reason}`);
		const actionKey =
			compactionInfo.action === "handoff"
				? "chat.compaction.action.handoff"
				: compactionInfo.action === "shake"
					? "chat.compaction.action.shake"
					: compactionInfo.action === "snapcompact"
						? "chat.compaction.action.snapcompact"
						: "chat.compaction.action.default";
		label = `${reason}${t(actionKey)}…`;
		announcement = label;
	} else if (awaitingModelSince != null) {
		const elapsedSeconds = Math.max(0, Math.floor((now - awaitingModelSince) / 1000));
		label = t("chat.awaitingModel");
		announcement = t("chat.awaitingModel.announcement");
		if (elapsedSeconds >= ELAPSED_VISIBLE_SECONDS) elapsed = t("time.secondsShort", { count: elapsedSeconds });
		if (waitingForLocalModel && elapsed !== null) {
			// Cache use isn't known until the model reports usage for this reply.
			const text = t("chat.awaitingModel.localSlow");
			hint = {
				text,
				tone: "dim",
				stop: elapsedSeconds >= SLOW_RESPONSE_HINT_SECONDS,
			};
			announcement = `${announcement} ${text}`;
		} else if (elapsedSeconds >= SLOW_RESPONSE_HINT_SECONDS) {
			const stalled = elapsedSeconds >= STALLED_RESPONSE_HINT_SECONDS;
			hint = {
				text: <NetworkWaitHint startedAt={awaitingModelSince} elapsedSeconds={elapsedSeconds} stalled={stalled} />,
				tone: stalled ? "warning" : "dim",
				stop: stalled,
			};
		}
	} else if (warmingCache) {
		label = t("sessionInfo.cache.warming.active");
		announcement = label;
	} else {
		return null;
	}
	if (hintOnly && !hint) return null;

	return (
		<div className="omp-status-turn flex flex-col gap-1 ps-(--omp-editorial-inset) pe-(--omp-editorial-edge)">
			{!hintOnly && (
				<>
					<span aria-atomic="true" aria-live="polite" className="sr-only" role="status">
						{announcement}
					</span>
					<div className="flex items-center gap-2.5 text-omp-md">
						<span className="omp-shimmer-text">{label}</span>
						{elapsed && <span className="tabular-nums text-[var(--omp-dim)]">{elapsed}</span>}
					</div>
				</>
			)}
			{hint && (
				<div className="flex items-center gap-2 text-omp-sm">
					<div
						className={hint.tone === "warning" ? "text-[var(--omp-warning)]" : "text-[var(--omp-dim)]"}
						role={hintOnly ? "status" : undefined}
					>
						{hint.text}
					</div>
					{hint.stop && (
						<button
							type="button"
							onClick={stop}
							className="omp-pressable h-6 shrink-0 rounded-full px-2 font-medium text-[var(--omp-muted)] hover:bg-[var(--omp-selected-bg)] hover:text-[var(--omp-text)]"
						>
							{t("chat.retry.stop")}
						</button>
					)}
				</div>
			)}
		</div>
	);
}

/**
 * Closes a settled run that changed files: how many, by how much, and the way
 * to review them — the session's edits in the review drawer, the same edits
 * this line counted.
 */
function TurnChangesRow({ summary }: { summary: TurnChangeSummary }) {
	const t = useT();
	const openChanges = useUiStore(s => s.openChanges);
	return (
		<div className="ps-(--omp-editorial-inset) pe-(--omp-editorial-edge) pt-2 pb-4">
			<button
				className="omp-turn-changes text-omp-sm"
				onClick={() => openChanges("current")}
				title={t("chat.turnChanges.review")}
				type="button"
			>
				<FileDiff aria-hidden size={14} />
				<span>{t("chat.turnChanges.files", { count: summary.files, plural: summary.files === 1 ? "" : "s" })}</span>
				{summary.adds + summary.removes > 0 && <DiffStat adds={summary.adds} removes={summary.removes} />}
			</button>
		</div>
	);
}

/**
 * Grey pending bubble for one queued steer/follow-up message (queue_update
 * data source), rendered at the message-stream tail in delivery order —
 * steering (mid-run interrupt) first, then follow-ups. The × deletes the
 * entry via queue_remove; the queue_update frame the removal emits confirms
 * success. Failed responses and rejected transport calls re-enable the action,
 * toast the error, and attempt an authoritative refresh.
 */
function QueuedMessageBubble({ item, lane }: { item: RpcQueuedMessage; lane: QueueLane }) {
	const t = useT();
	const rpc = useTabRpc();
	const refreshQueue = useQueueStore(state => state.refresh);
	const [removing, setRemoving] = useState(false);
	const [expanded, setExpanded] = useState(false);
	const previewId = useId();

	const remove = async () => {
		setRemoving(true);
		let failure: string | undefined;
		try {
			const response = await rpc.queueRemove(item.id);
			if (response.success) return;
			failure = response.error;
		} catch (cause) {
			failure = describeError(cause);
		}
		setRemoving(false);
		toast({ variant: "error", title: t("pendingBubble.removeFailed"), message: failure });
		await refreshQueue();
	};

	return (
		<div className="group flex justify-end ps-(--omp-editorial-inset) pe-(--omp-editorial-edge) py-1.5">
			<div className="omp-transcript-content omp-queued-bubble flex items-start gap-2 border border-dashed border-(--omp-border) px-3.5 py-2.5">
				<div className="min-w-0 flex-1">
					<div className="mb-1 flex items-center justify-between gap-3 text-omp-xs text-[var(--omp-dim)]">
						<span className="font-semibold">
							{t(lane === "steering" ? "pendingBubble.steering" : "pendingBubble.followUp")}
						</span>
						<button
							type="button"
							aria-expanded={expanded}
							aria-controls={previewId}
							className="omp-pressable shrink-0 rounded px-1 text-[var(--omp-muted)] hover:text-[var(--omp-text)]"
							onClick={() => setExpanded(value => !value)}
						>
							{t(expanded ? "chat.userMessage.collapse" : "chat.userMessage.expand")}
						</button>
					</div>
					<div
						id={previewId}
						className={cx(
							"whitespace-pre-wrap break-words text-omp-sm leading-snug text-[var(--omp-muted)]",
							expanded ? PREVIEW_SCROLL_SM : "line-clamp-2",
						)}
					>
						{expanded ? item.text || "…" : item.text.slice(0, 240) + (item.text.length > 240 ? "…" : "") || "…"}
					</div>
				</div>
				<button
					type="button"
					onClick={() => void remove()}
					disabled={removing}
					title={t("pendingBubble.remove")}
					className="omp-pressable -mr-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[var(--omp-dim)] hover:bg-[var(--omp-selected-bg)] hover:text-[var(--omp-error)] disabled:opacity-50"
				>
					<X size={13} />
				</button>
			</div>
		</div>
	);
}

export type { HistoryRow, Row, TimelineMarkerSeed } from "./chat-stream-utils";
// Re-export transcript helpers for consumers/tests that import them from ChatStream.
export {
	buildConversationAnchors,
	buildHistoryRowKeys,
	buildHistoryRows,
	buildTimelineMarkers,
	buildTranscriptRowKeys,
	claimRowEntrances,
	createRowEntranceState,
	findConversationAnchorIndex,
	hasStreamingTranscriptContent,
	isTranscriptAtLiveEdge,
	LIVE_EDGE_SLACK_PX,
	locateEntryRow,
	ROW_ENTRANCE_TAIL_ROWS,
	shouldRePinTranscript,
	summarizeTurnChanges,
	tabAwaitsTranscript,
} from "./chat-stream-utils";
