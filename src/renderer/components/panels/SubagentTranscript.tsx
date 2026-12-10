import { useTabRpc } from "../../lib/tab-rpc";
import { useRuntimeTabId, withSessionRuntime } from "../../stores/session-runtime-context";
/**
 * Lazily loaded subagent transcript (byte pagination), shared by the list
 * rows and the DAG detail pane. Loaded pages also feed the graph's tool-call
 * ownership registry so nested spawn edges resolve progressively.
 */

import { RefreshCw } from "lucide-react";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AgentMessage, SubagentSnapshot } from "../../../shared/rpc-types";
import { describeError } from "../../lib/errors";
import { cx } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { isRenderableMessageText, messageText } from "../../lib/messages";
import { MessageBubble } from "../chat/MessageBubble";
import { TranscriptAtomContext } from "../chat/TranscriptAtoms";
import { indexTranscriptAtoms } from "../chat/transcript-atoms";
import { ReadOnlyTranscriptContext } from "../chat/transcript-mode";
import { Button, Spinner } from "../common";
import { isLiveSubagentStatus, registerTranscriptToolCalls } from "./subagent-graph";

function conversationMessage(message: AgentMessage): AgentMessage | null {
	if (message.role !== "user" && message.role !== "assistant") return null;
	if (typeof message.content === "string") return isRenderableMessageText(message.content) ? message : null;
	const content = message.content?.filter(
		block => block.type === "image" || (block.type === "text" && isRenderableMessageText(block.text)),
	);
	return content?.length ? { ...message, content } : null;
}

/** Incremental journal reads may settle a tool result that an earlier page already returned. */
export function mergeSubagentTranscript(previous: AgentMessage[], incoming: AgentMessage[]): AgentMessage[] {
	const messages = [...previous];
	for (const message of incoming) {
		const index =
			message.role === "toolResult"
				? messages.findIndex(old => old.role === "toolResult" && old.toolCallId === message.toolCallId)
				: -1;
		if (index < 0) messages.push(message);
		else messages[index] = message;
	}
	return messages;
}

interface TranscriptState {
	loading: boolean;
	messages: AgentMessage[];
	nextByte: number;
	hasMore: boolean;
}

export const SubagentTranscript = memo(function SubagentTranscript({
	agent,
	conversationOnly = false,
	visible = true,
}: {
	agent: SubagentSnapshot;
	conversationOnly?: boolean;
	visible?: boolean;
}) {
	const t = useT();
	const rpc = useTabRpc();
	const tabId = useRuntimeTabId();
	const generation = useRef(0);
	const [error, setError] = useState<string | null>(null);
	const [state, setState] = useState<TranscriptState>({
		loading: true,
		messages: [],
		nextByte: 0,
		hasMore: true,
	});
	const loadingRef = useRef(false);
	const loadedSource = useRef<((fromByte: number) => Promise<void>) | null>(null);

	const load = useCallback(
		async (fromByte: number) => {
			if (loadingRef.current) return;
			loadingRef.current = true;
			const version = generation.current;
			setError(null);
			setState(prev => ({ ...prev, loading: true }));
			try {
				const response = await rpc.getSubagentMessages(agent.id, agent.sessionFile, fromByte);
				if (version !== generation.current) return;
				if (!response.success) {
					setError(describeError(response.error));
					setState(prev => ({ ...prev, loading: false }));
					return;
				}
				const data = response.data as {
					messages?: AgentMessage[];
					nextByte?: number;
					reset?: boolean;
				};
				const incoming = data.messages ?? [];
				if (tabId) withSessionRuntime(tabId, () => registerTranscriptToolCalls(agent.id, incoming));
				else registerTranscriptToolCalls(agent.id, incoming);
				setState(prev => ({
					loading: false,
					messages: data.reset || fromByte === 0 ? incoming : mergeSubagentTranscript(prev.messages, incoming),
					nextByte: data.nextByte ?? fromByte,
					hasMore: incoming.length > 0,
				}));
			} catch (cause) {
				if (version === generation.current) {
					setError(describeError(cause));
					setState(previous => ({ ...previous, loading: false }));
				}
			} finally {
				if (version === generation.current) loadingRef.current = false;
			}
		},
		[agent.id, agent.sessionFile, rpc.getSubagentMessages, tabId],
	);

	useEffect(() => {
		// Keep loaded pages while hidden, without starting a read for a hidden tab.
		if (!visible || loadedSource.current === load) return;
		loadedSource.current = load;
		generation.current++;
		loadingRef.current = false;
		setState({ loading: true, messages: [], nextByte: 0, hasMore: true });
		void load(0);
	}, [load, visible]);

	useEffect(() => {
		return () => {
			generation.current++;
			loadedSource.current = null;
		};
	}, []);

	const transcriptAtoms = useMemo(
		() => (visible && conversationOnly ? indexTranscriptAtoms(state.messages) : undefined),
		[visible, conversationOnly, state.messages],
	);
	if (!visible) return null;
	const conversationInset = conversationOnly && "mx-(--omp-editorial-inset)";
	const canRefresh = agent.live !== false && isLiveSubagentStatus(agent.status);

	const rows = state.messages.map((message, index) => {
		if (conversationOnly) {
			const entry = conversationMessage(message);
			return entry ? (
				<div className="omp-transcript-row" key={message.entryId ?? index}>
					<MessageBubble message={entry} />
				</div>
			) : null;
		}
		const text = messageText(message);
		if (!text) return null;
		return (
			<div className="rounded-sm border-l-2 border-(--omp-border-muted) px-2 py-1" key={index}>
				<div className="mb-0.5 text-omp-xxs font-semibold text-(--omp-dim)">{message.role}</div>
				<div className="text-omp-sm leading-snug break-words whitespace-pre-wrap text-(--omp-muted)">
					{text.length > 1200 ? `${text.slice(0, 1200)}…` : text}
				</div>
			</div>
		);
	});

	if (state.loading && state.messages.length === 0) {
		return (
			<div className={cx("py-3", conversationInset || "px-2")}>
				<Spinner label={t("subagent.loadingTranscript")} size="sm" />
			</div>
		);
	}

	return (
		<div className={cx("py-2", !conversationOnly && "space-y-1.5 px-2")}>
			{error && (
				<p role="alert" className={cx("text-omp-sm text-(--omp-error)", conversationInset)}>
					{error}
				</p>
			)}
			{!error && !rows.some(Boolean) && (
				<div className={cx("text-omp-sm text-(--omp-muted)", conversationInset)}>{t("subagent.noEntries")}</div>
			)}
			{conversationOnly ? (
				<ReadOnlyTranscriptContext.Provider value={{ authorLabel: t("subagent.messageSent") }}>
					<TranscriptAtomContext.Provider value={transcriptAtoms}>{rows}</TranscriptAtomContext.Provider>
				</ReadOnlyTranscriptContext.Provider>
			) : (
				rows
			)}
			{error ? (
				<div className={cx("mt-2", conversationInset)}>
					<Button
						icon={<RefreshCw aria-hidden="true" size={12} />}
						onClick={() => void load(state.nextByte)}
						size="sm"
						variant="secondary"
					>
						{t("common.retry")}
					</Button>
				</div>
			) : (
				(state.hasMore || canRefresh) && (
					<button
						className={cx(
							"flex min-h-8 items-center gap-1.5 rounded text-omp-sm text-(--omp-link) hover:underline focus-visible:outline-2 focus-visible:outline-(--omp-accent) disabled:opacity-50",
							conversationInset,
						)}
						disabled={state.loading}
						onClick={() => void load(state.nextByte)}
						type="button"
					>
						{state.loading ? <Spinner size="sm" /> : <RefreshCw aria-hidden="true" size={10} />}
						{state.hasMore ? t("subagent.loadMore") : t("common.refresh")}
					</button>
				)
			)}
		</div>
	);
});
