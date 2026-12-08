import { createStore } from "zustand/vanilla";
import type { AgentMessage, AgentSessionEvent, MessagesPage } from "../../shared/rpc-types";
import { isLegacyCompactionCommandMessage } from "../lib/event-parser";
import { isStrippedCopyOf, messageIdentity, sameMessageContent } from "../lib/message-identity";
import { createScopedStoreApi, useScopedStore } from "./session-runtime-context";

/**
 * Session-tab snapshot of committed history plus the active run overlay. The
 * accumulated strings are sufficient
 * to resume after a tab switch; keeping a second chunk-array copy only made
 * every snapshot and every join progressively more expensive.
 */
export interface MessagesSnapshot {
	messages: AgentMessage[];
	liveMessages: AgentMessage[];
	lastAppended: AgentMessage[];
	streamingMessage: AgentMessage | null;
	streamingText: string;
	streamingThinking: string;
	streamingReasoning: boolean;
	totalMessages: number;
	nextCursor: string | undefined;
	isLoadingPage: boolean;
	transcriptStatus: MessagesStore["transcriptStatus"];
	olderThanEntryId: string | undefined;
}

export interface MessagesStore {
	messages: AgentMessage[];
	/** Uncommitted local echo and message_end deliveries for the active run. */
	liveMessages: AgentMessage[];
	/**
	 * Messages appended by the most recent applyEvents/appendMessage call —
	 * the voice auto-speak watcher's clean signal: hydration/pagination
	 * replaces `messages` wholesale without touching this field, so watchers
	 * only ever see genuinely new finalized messages (never history).
	 */
	lastAppended: AgentMessage[];
	streamingMessage: AgentMessage | null;
	streamingText: string;
	streamingThinking: string;
	/** Whether the latest assistant output is reasoning, not merely whether reasoning was previously received. */
	streamingReasoning: boolean;
	totalMessages: number;
	nextCursor: string | undefined;
	isLoadingPage: boolean;
	transcriptStatus: "pending" | "ready" | "error";
	olderThanEntryId: string | undefined;
	/**
	 * A settled run left delivered rows its agent_end did not commit (a retried
	 * or continued run reports only its own messages). They were kept in
	 * `messages` without entry ids; the next transcript fetch replaces them.
	 */
	needsTranscriptSync: boolean;
	applyEvents: (events: AgentSessionEvent[]) => void;
	loadPage: (page: MessagesPage) => void;
	appendMessage: (message: AgentMessage) => void;
	removeMessage: (message: AgentMessage) => void;
	appendLiveMessage: (message: AgentMessage) => void;
	removeLiveMessage: (message: AgentMessage) => void;
	/** Clear partial assistant stream buffers without touching committed or live rows. */
	clearStreaming: () => void;
	/** Drop delivered live rows after an idle transcript hydrate; keep unsent local echo. */
	clearDeliveredLiveMessages: () => void;
	/**
	 * Apply a fetched committed transcript. In-flight stable rows are merged by
	 * mergeFetchedTranscript before this replacement.
	 */
	reconcileFetched: (fetched: AgentMessage[], olderThanEntryId?: string) => void;
	/** Capture the full stream state (fields + buffers) for a session-tab switch. */
	snapshot: () => MessagesSnapshot;
	/** Restore a captured snapshot; null resets to the empty initial state. */
	restoreSnapshot: (snapshot: MessagesSnapshot | null) => void;
	reset: () => void;
}

const initialState = {
	messages: [] as AgentMessage[],
	liveMessages: [] as AgentMessage[],
	lastAppended: [] as AgentMessage[],
	streamingMessage: null as AgentMessage | null,
	streamingText: "",
	streamingThinking: "",
	streamingReasoning: false,
	totalMessages: 0,
	nextCursor: undefined as string | undefined,
	isLoadingPage: false,
	transcriptStatus: "pending" as MessagesStore["transcriptStatus"],
	olderThanEntryId: undefined as string | undefined,
	needsTranscriptSync: false,
};

function isOptimisticUser(message: AgentMessage): boolean {
	return message.role === "user" && message.optimistic === true;
}

/**
 * A transcript fetch answered after the run persisted this message but before
 * its batched message_end arrived: the committed row already shows it.
 */
function alreadyCommitted(message: AgentMessage, committed: AgentMessage[]): boolean {
	const identity = messageIdentity(message);
	if (identity === undefined) return false;
	return committed.some(
		entry => entry.entryId !== undefined && messageIdentity(entry) === identity && sameMessageContent(message, entry),
	);
}

/**
 * A transcript read while a reply's tools run returns that reply without its
 * tool calls. Put the delivered reply back in its place under the committed
 * entry id, so the row keeps its tool rows and matches the live delivery.
 */
function restoreStrippedReplies(committed: AgentMessage[], delivered: readonly AgentMessage[]): AgentMessage[] {
	let next = committed;
	for (const message of delivered) {
		if (
			message.role !== "assistant" ||
			!Array.isArray(message.content) ||
			!message.content.some(block => block.type === "toolCall")
		) {
			continue;
		}
		const index = next.findIndex(entry => entry.entryId !== undefined && isStrippedCopyOf(entry, message));
		const entry = next[index];
		if (!entry) continue;
		if (next === committed) next = [...committed];
		next[index] = { ...message, entryId: entry.entryId };
	}
	return next;
}

function appendLiveMessages(
	messages: AgentMessage[],
	delivered: AgentMessage[],
	committed: AgentMessage[],
): AgentMessage[] {
	let next = messages;
	for (const message of delivered) {
		const shown = alreadyCommitted(message, committed);
		const optimisticIndex =
			message.role === "user" && !message.steering
				? next.findIndex(entry => isOptimisticUser(entry) && !entry.optimisticDelivered)
				: -1;
		if (optimisticIndex >= 0) {
			const optimistic = next[optimisticIndex];
			next = [...next];
			// The delivery still retires its echo, even when it adds no row of its own.
			if (shown) next.splice(optimisticIndex, 1);
			else
				next[optimisticIndex] = {
					...message,
					optimistic: true,
					optimisticDelivered: true,
					optimisticAfterEntryId: optimistic?.optimisticAfterEntryId,
				};
			continue;
		}
		if (!shown) next = [...next, message];
	}
	return next;
}

/** Match the delivered prompt after its anchor, without consuming an unrelated queued prompt. */
function optimisticUserWasCommitted(message: AgentMessage, fetched: AgentMessage[]): boolean {
	if (!isOptimisticUser(message) || message.optimisticAfterEntryId === undefined) return false;
	const anchorIndex =
		message.optimisticAfterEntryId === null
			? -1
			: fetched.findIndex(entry => entry.entryId === message.optimisticAfterEntryId);
	if (message.optimisticAfterEntryId !== null && anchorIndex < 0) return false;
	return fetched
		.slice(anchorIndex + 1)
		.some(entry => entry.entryId !== undefined && sameMessageContent(message, entry));
}

/** A delivered live row as a plain transcript row: the local-echo markers only mean something in `liveMessages`. */
function settledLiveRow(message: AgentMessage): AgentMessage {
	if (!isOptimisticUser(message)) return message;
	const {
		optimistic: _optimistic,
		optimisticDelivered: _delivered,
		optimisticAfterEntryId: _anchor,
		...row
	} = message;
	return row;
}

/**
 * Delivered live rows the run's commit does not cover. An auto-retry or other
 * continuation runs a fresh agent loop, and the deferred agent_end carries only
 * that last loop's messages — never the prompt that started the saga.
 */
function uncommittedLiveRows(liveMessages: AgentMessage[], committed: AgentMessage[]): AgentMessage[] {
	const pending = committed.filter(message => message.entryId);
	return liveMessages.filter(message => {
		if (isOptimisticUser(message) && !message.optimisticDelivered) return false;
		const identity = messageIdentity(message);
		const index = pending.findIndex(
			entry => messageIdentity(entry) === identity && sameMessageContent(message, entry),
		);
		if (index < 0) return true;
		pending.splice(index, 1);
		return false;
	});
}

function upsertCommittedMessages(current: AgentMessage[], committed: AgentMessage[]): AgentMessage[] {
	const persisted = committed.filter(message => message.entryId);
	if (persisted.length === 0) return current;
	const indexByEntryId = new Map<string, number>();
	current.forEach((message, index) => {
		if (message.entryId) indexByEntryId.set(message.entryId, index);
	});
	const next = [...current];
	for (const message of persisted) {
		if (!message.entryId) continue;
		const index = indexByEntryId.get(message.entryId);
		if (index === undefined) {
			indexByEntryId.set(message.entryId, next.length);
			next.push(message);
		} else {
			next[index] = message;
		}
	}
	return next;
}

/** Restore local command output using the preceding persisted entry as its anchor. */
function restoreCommandOutput(transcript: AgentMessage[], current: AgentMessage[]): AgentMessage[] {
	let byAnchor: Map<string | null, AgentMessage[]> | undefined;
	for (const message of current) {
		const anchor = message.commandOutputAfterEntryId;
		if (anchor === undefined || isLegacyCompactionCommandMessage(message)) continue;
		byAnchor ??= new Map();
		const group = byAnchor.get(anchor);
		if (group) group.push(message);
		else byAnchor.set(anchor, [message]);
	}
	if (!byAnchor) return transcript;
	const next = byAnchor.get(null) ?? [];
	byAnchor.delete(null);
	for (const message of transcript) {
		next.push(message);
		if (!message.entryId) continue;
		const group = byAnchor.get(message.entryId);
		if (!group) continue;
		for (const row of group) next.push(row);
		byAnchor.delete(message.entryId);
	}
	// Folded or rewritten history may no longer expose the old anchor.
	if (byAnchor.size > 0) {
		for (const message of current) {
			const anchor = message.commandOutputAfterEntryId;
			if (anchor !== undefined && byAnchor.has(anchor) && !isLegacyCompactionCommandMessage(message)) {
				next.push(message);
			}
		}
	}
	return next;
}

/** Preserve committed rows appended during the request and local-only command output. */
export function mergeFetchedTranscript(
	fetched: AgentMessage[],
	before: AgentMessage[],
	current: AgentMessage[],
): AgentMessage[] {
	const prefixIntact =
		current === before ||
		(current.length >= before.length &&
			before.every((message, index) => {
				const currentMessage = current[index];
				if (!currentMessage) return false;
				return message.entryId || currentMessage.entryId
					? message.entryId !== undefined && message.entryId === currentMessage.entryId
					: message === currentMessage;
			}));
	if (!prefixIntact || current.length === before.length) return restoreCommandOutput(fetched, current);
	const fetchedIds = new Set<string>();
	for (const message of fetched) {
		if (message.entryId) fetchedIds.add(message.entryId);
	}
	const tail: AgentMessage[] = [];
	for (let index = before.length; index < current.length; index++) {
		const message = current[index];
		if (message?.entryId && !fetchedIds.has(message.entryId)) tail.push(message);
	}
	return restoreCommandOutput(tail.length === 0 ? fetched : [...fetched, ...tail], current);
}

export const createMessagesStore = () =>
	createStore<MessagesStore>()((set, get) => ({
		...initialState,
		applyEvents: events => {
			const state = get();
			let {
				messages,
				liveMessages,
				streamingMessage,
				streamingText,
				streamingThinking,
				streamingReasoning,
				needsTranscriptSync,
			} = state;
			for (const event of events) {
				switch (event.type) {
					case "message_start":
						// Only assistant messages stream. Other deliveries are atomic.
						if (event.message.role !== "assistant") break;
						streamingMessage = event.message;
						streamingText = "";
						streamingThinking = "";
						streamingReasoning = false;
						break;
					case "message_update": {
						const update = event.assistantMessageEvent;
						if (update.type === "thinking_delta") {
							streamingThinking += update.delta;
							if (update.delta) streamingReasoning = true;
						} else {
							if (update.type === "text_delta") streamingText += update.delta;
							streamingReasoning = false;
						}
						break;
					}
					case "message_end":
						// A transcript read that overtook this delivery may hold the reply without its tool calls.
						if (event.message.role === "assistant") messages = restoreStrippedReplies(messages, [event.message]);
						liveMessages = appendLiveMessages(liveMessages, [event.message], messages);
						if (event.message.role === "assistant") {
							streamingMessage = null;
							streamingText = "";
							streamingThinking = "";
							streamingReasoning = false;
						}
						break;
					case "todo_reminder":
						// Core persists the developer reminder without a message_end frame.
						needsTranscriptSync = true;
						break;
					case "agent_end":
						if (event.messages) {
							const committed = event.messages.some(message => message.entryId);
							// Keep what the commit missed in wire order, ahead of the rows it adds.
							const uncommitted = committed
								? uncommittedLiveRows(liveMessages, event.messages).map(settledLiveRow)
								: [];
							if (uncommitted.length > 0) needsTranscriptSync = true;
							messages = upsertCommittedMessages(
								uncommitted.length > 0 ? [...messages, ...uncommitted] : messages,
								event.messages,
							);
							if (committed) {
								// A prompt queued locally after this run ended is not part of its commit.
								liveMessages = liveMessages.filter(
									message =>
										isOptimisticUser(message) &&
										!message.optimisticDelivered &&
										!optimisticUserWasCommitted(message, messages),
								);
							}
						}
						streamingMessage = null;
						streamingText = "";
						streamingThinking = "";
						streamingReasoning = false;
						break;
				}
			}
			if (
				messages === state.messages &&
				liveMessages === state.liveMessages &&
				streamingMessage === state.streamingMessage &&
				streamingText === state.streamingText &&
				streamingThinking === state.streamingThinking &&
				streamingReasoning === state.streamingReasoning &&
				needsTranscriptSync === state.needsTranscriptSync
			)
				return;
			// Preserve wire order above; publish only once per presentation frame.
			const appended = messages.length > state.messages.length ? messages.slice(state.messages.length) : undefined;
			set({
				messages,
				liveMessages,
				streamingMessage,
				streamingText,
				streamingThinking,
				streamingReasoning,
				needsTranscriptSync,
				...(messages !== state.messages ? { totalMessages: messages.length } : {}),
				...(appended ? { lastAppended: appended } : {}),
			});
		},
		loadPage: page =>
			set({
				messages: page.messages,
				liveMessages: [],
				lastAppended: [],
				totalMessages: page.totalMessages,
				nextCursor: page.nextCursor,
				isLoadingPage: false,
				transcriptStatus: "ready",
				olderThanEntryId: undefined,
				needsTranscriptSync: false,
			}),
		appendMessage: message =>
			set(s => ({
				messages: [...s.messages, message],
				lastAppended: [message],
				totalMessages: s.totalMessages + 1,
			})),
		/** Drop a locally appended placeholder (e.g. the composer's running-eval bubble) by identity. */
		removeMessage: message =>
			set(s => {
				const messages = s.messages.filter(entry => entry !== message);
				const removed = s.messages.length - messages.length;
				if (removed === 0) return s;
				return { messages, totalMessages: Math.max(0, s.totalMessages - removed) };
			}),
		appendLiveMessage: message => set(s => ({ liveMessages: [...s.liveMessages, message] })),
		removeLiveMessage: message => set(s => ({ liveMessages: s.liveMessages.filter(entry => entry !== message) })),
		clearStreaming: () =>
			set({ streamingMessage: null, streamingText: "", streamingThinking: "", streamingReasoning: false }),
		clearDeliveredLiveMessages: () =>
			set(s => ({
				liveMessages: s.liveMessages.filter(message => isOptimisticUser(message) && !message.optimisticDelivered),
			})),
		reconcileFetched: (transcript, olderThanEntryId) => {
			const state = get();
			const fetched = restoreStrippedReplies(transcript, state.liveMessages);
			let liveMessages = state.liveMessages;
			if (liveMessages.length > 0) {
				const liveIdentities = new Set(liveMessages.map(messageIdentity));
				const committedByIdentity = new Map<string, AgentMessage[]>();
				for (const message of fetched) {
					if (!message.entryId) continue;
					const identity = messageIdentity(message);
					if (!identity || !liveIdentities.has(identity)) continue;
					const matches = committedByIdentity.get(identity);
					if (matches) matches.push(message);
					else committedByIdentity.set(identity, [message]);
				}
				const remaining = liveMessages.filter(message => {
					const identity = messageIdentity(message);
					const matches = identity ? committedByIdentity.get(identity) : undefined;
					const index = matches?.findIndex(entry => sameMessageContent(message, entry)) ?? -1;
					if (index >= 0) {
						matches?.splice(index, 1);
						return false;
					}
					return !optimisticUserWasCommitted(message, fetched);
				});
				if (remaining.length !== liveMessages.length) liveMessages = remaining;
			}
			const messagesUnchanged =
				fetched === state.messages ||
				(fetched.length === state.messages.length &&
					fetched.every((message, index) => message === state.messages[index]));
			if (
				messagesUnchanged &&
				liveMessages === state.liveMessages &&
				!state.needsTranscriptSync &&
				state.transcriptStatus === "ready" &&
				olderThanEntryId === state.olderThanEntryId
			)
				return;
			set({
				messages: fetched,
				needsTranscriptSync: false,
				liveMessages,
				totalMessages: fetched.length,
				transcriptStatus: "ready",
				olderThanEntryId,
			});
		},
		snapshot: () => {
			const state = get();
			return {
				messages: state.messages,
				liveMessages: state.liveMessages,
				lastAppended: state.lastAppended,
				streamingMessage: state.streamingMessage,
				streamingText: state.streamingText,
				streamingThinking: state.streamingThinking,
				streamingReasoning: state.streamingReasoning,
				totalMessages: state.totalMessages,
				nextCursor: state.nextCursor,
				isLoadingPage: state.isLoadingPage,
				transcriptStatus: state.transcriptStatus,
				olderThanEntryId: state.olderThanEntryId,
			};
		},
		restoreSnapshot: snapshot => {
			if (!snapshot) {
				get().reset();
				return;
			}
			set({
				messages: snapshot.messages,
				liveMessages: snapshot.liveMessages,
				lastAppended: snapshot.lastAppended,
				streamingMessage: snapshot.streamingMessage,
				streamingText: snapshot.streamingText,
				streamingThinking: snapshot.streamingThinking,
				streamingReasoning: snapshot.streamingReasoning,
				totalMessages: snapshot.totalMessages,
				nextCursor: snapshot.nextCursor,
				isLoadingPage: snapshot.isLoadingPage,
				transcriptStatus: snapshot.transcriptStatus,
				olderThanEntryId: snapshot.olderThanEntryId,
			});
		},
		reset: () => set(initialState),
	}));

const defaultMessagesStore = createMessagesStore();
function useMessages(): MessagesStore;
function useMessages<U>(selector: (state: MessagesStore) => U): U;
function useMessages<U = MessagesStore>(selector?: (state: MessagesStore) => U): U {
	return useScopedStore("messages", defaultMessagesStore, selector);
}
export const useMessagesStore = Object.assign(useMessages, createScopedStoreApi("messages", defaultMessagesStore));
