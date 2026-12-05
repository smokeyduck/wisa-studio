/**
 * Side-question store: the GUI's view of this session's `/btw` topics.
 *
 * `get_btw_history` is the only snapshot source; `btw_delta` / `btw_record`
 * frames stream while a question runs. The TUI and the GUI share the same
 * session-local history, so a topic started in either host is visible here.
 * The modal (`BtwDialog`) and the drawer panel (`BtwPanel`) read this one
 * store, which keeps a question started in either surface visible in both.
 */
import { createStore } from "zustand/vanilla";
import {
	type BtwHistoryRecord,
	type BtwHistoryTurn,
	getBtwLatestTurn,
	type ImageContent,
	type RpcBtwFrame,
} from "../../shared/rpc-types";
import { describeError } from "../lib/errors";
import { activeTabCommand, createScopedStoreApi, type TabCommand, useScopedStore } from "./session-runtime-context";

interface BtwTopic extends BtwHistoryRecord {
	/** Latest turn's Core draft; null means Core offered the original question instead. */
	injectDraft?: string | null;
}

export interface BtwStore {
	/** Newest first, exactly as the sidecar returns them. */
	records: BtwTopic[];
	selectedId: string | null;
	/** Record completed in this process; `btw_branch` only promotes that one. */
	branchableId: string | null;
	/** A `btw` request is starting (the answer streams after it resolves). */
	pending: boolean;
	loading: boolean;
	error: string | null;
	refresh: () => Promise<void>;
	select: (id: string | null) => void;
	ask: (question: string, recordId?: string, images?: ImageContent[], inject?: boolean) => Promise<BtwHistoryRecord>;
	cancel: (recordId: string) => Promise<void>;
	branch: () => Promise<{ cancelled?: boolean }>;
	/** Send the topic's latest draft or question to the main session. */
	inject: (recordId: string) => Promise<{ sent: boolean; reason?: string }>;
	applyFrame: (frame: RpcBtwFrame) => void;
	reset: () => void;
}

function patchLatestTurn(record: BtwTopic, patch: Partial<BtwHistoryTurn>): BtwTopic {
	const followUps = record.followUps;
	if (!followUps || followUps.length === 0) return { ...record, ...patch };
	const last = followUps.length - 1;
	return {
		...record,
		followUps: [...followUps.slice(0, last), { ...followUps[last]!, ...patch }],
	};
}

/** Replace a record in place; a new topic goes to the front (newest-first list). */
function upsertRecord(records: readonly BtwTopic[], record: BtwTopic): BtwTopic[] {
	const index = records.findIndex(candidate => candidate.id === record.id);
	if (index === -1) return [record, ...records];
	const next = records.slice();
	next[index] = record;
	return next;
}

/** Reconcile tool snapshots and command responses without dropping streamed text or tool progress. */
function mergeRecord(local: BtwTopic | undefined, incoming: BtwTopic, live = false): BtwTopic {
	if (!local) return incoming;
	const turnDifference = (incoming.followUps?.length ?? 0) - (local.followUps?.length ?? 0);
	if (turnDifference !== 0) return turnDifference > 0 ? incoming : local;
	const localLatest = getBtwLatestTurn(local);
	const incomingLatest = getBtwLatestTurn(incoming);
	const localRunning = localLatest.status === "running";
	const incomingRunning = incomingLatest.status === "running";
	if (localRunning !== incomingRunning) return incomingRunning ? local : incoming;
	const newest = localLatest.updatedAt > incomingLatest.updatedAt ? local : incoming;
	if (!localRunning) {
		// The command snapshot can predate a live send-state update for this answer.
		const inject = live ? newest.inject : (local.inject ?? newest.inject);
		// Snapshots and send-state updates omit the draft. Never borrow one from an older turn.
		const injectDraft =
			typeof incoming.injectDraft === "string" || local.injectDraft === undefined
				? incoming.injectDraft
				: local.injectDraft;
		return newest.inject === inject && newest.injectDraft === injectDraft
			? newest
			: { ...newest, inject, injectDraft };
	}
	// Deltas do not carry timestamps. Keep the text we already streamed unless
	// the snapshot extends it, leaving updatedAt for comparison of Core snapshots.
	const answer = incomingLatest.answer.startsWith(localLatest.answer) ? incomingLatest.answer : localLatest.answer;
	const activity = (newest.activity?.length ?? 0) < (local.activity?.length ?? 0) ? local.activity : newest.activity;
	const merged = getBtwLatestTurn(newest).answer === answer ? newest : patchLatestTurn(newest, { answer });
	return merged.activity === activity ? merged : { ...merged, activity };
}

const INITIAL = {
	records: [] as BtwTopic[],
	selectedId: null as string | null,
	branchableId: null as string | null,
	pending: false,
	loading: false,
	error: null as string | null,
};

export function createBtwStore(command: TabCommand = activeTabCommand) {
	/** Invalidates stale `get_btw_history` responses inside this tab runtime. */
	let refreshVersion = 0;
	let sessionGeneration = 0;
	let selectionCleared = false;
	return createStore<BtwStore>()((set, get) => ({
		...INITIAL,
		refresh: async () => {
			const version = ++refreshVersion;
			set({ loading: true, error: null });
			try {
				const response = await command({ type: "get_btw_history" }, 30_000);
				if (version !== refreshVersion) return;
				if (!response.success) throw new Error(response.error);
				const records = (response.data as { records?: BtwHistoryRecord[] } | undefined)?.records;
				if (!Array.isArray(records)) throw new Error("Malformed /btw history response");
				set(state => {
					const local = new Map(state.records.map(record => [record.id, record]));
					const merged = records.map(record => mergeRecord(local.get(record.id), record));
					// A topic started or finished while the snapshot was read can be
					// missing from it. Keep the local copy instead of blanking the
					// drawer / losing the answer the user just watched.
					const incoming = new Set(records.map(record => record.id));
					for (const record of local.values()) {
						if (!incoming.has(record.id)) merged.push(record);
					}
					merged.sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id));
					return {
						records: merged,
						loading: false,
						error: null,
						selectedId: selectionCleared
							? null
							: merged.some(record => record.id === state.selectedId)
								? state.selectedId
								: (merged[0]?.id ?? null),
						branchableId:
							state.branchableId && merged.some(record => record.id === state.branchableId)
								? state.branchableId
								: null,
					};
				});
			} catch (cause) {
				if (version === refreshVersion) set({ loading: false, error: describeError(cause) });
			}
		},
		select: id => {
			selectionCleared = id === null;
			set({ selectedId: id });
		},
		ask: async (question, recordId, images, inject) => {
			if (get().pending) throw new Error("A side question is already starting");
			const generation = sessionGeneration;
			set({ pending: true });
			try {
				const response = await command(
					{
						type: "btw",
						question,
						...(recordId ? { recordId } : {}),
						...(images?.length ? { images } : {}),
						...(inject === undefined ? {} : { inject }),
					},
					120_000,
				);
				if (generation !== sessionGeneration)
					throw new Error("The session changed while starting the side question");
				if (!response.success) throw new Error(response.error);
				const record = (response.data as { record?: BtwHistoryRecord } | undefined)?.record;
				if (!record) throw new Error("Malformed /btw response");
				const existing = get().records.find(candidate => candidate.id === record.id);
				const next = mergeRecord(existing, record);
				selectionCleared = false;
				set(state => ({
					records: upsertRecord(state.records, next),
					selectedId: next.id,
					branchableId:
						state.branchableId === next.id && getBtwLatestTurn(next).status === "complete" ? next.id : null,
					pending: false,
				}));
				return next;
			} catch (cause) {
				if (generation === sessionGeneration) set({ pending: false });
				throw cause;
			}
		},
		cancel: async recordId => {
			const generation = sessionGeneration;
			const response = await command({ type: "btw_cancel", recordId });
			if (!response.success) throw new Error(response.error);
			const data = (response.data ?? {}) as { cancelled?: boolean };
			// The sidecar already settled (or the id no longer matches): re-read the
			// history so a stale local `running` state cannot disable the composers.
			if (data.cancelled === false && generation === sessionGeneration) await get().refresh();
		},
		branch: async () => {
			const generation = sessionGeneration;
			const response = await command({ type: "btw_branch" });
			if (!response.success) throw new Error(response.error);
			const data = (response.data ?? {}) as { cancelled?: boolean };
			if (data.cancelled !== true && generation === sessionGeneration) set({ branchableId: null });
			return data;
		},
		inject: async recordId => {
			const response = await command({ type: "btw_inject", recordId });
			if (!response.success) throw new Error(response.error);
			return (response.data ?? { sent: false }) as { sent: boolean; reason?: string };
		},
		applyFrame: frame => {
			if (frame.type === "btw_delta") {
				set(state => {
					const index = state.records.findIndex(record => record.id === frame.recordId);
					if (index === -1) return state;
					const record = state.records[index]!;
					const latest = getBtwLatestTurn(record);
					if (latest.status !== "running") return state;
					const patched = patchLatestTurn(record, { answer: latest.answer + frame.delta });
					const records = state.records.slice();
					records[index] = patched;
					return { records };
				});
				return;
			}
			const record = frame.record;
			set(state => {
				const existing = state.records.find(candidate => candidate.id === record.id);
				const complete = getBtwLatestTurn(record).status === "complete";
				const previousComplete =
					complete &&
					existing &&
					getBtwLatestTurn(existing).status === "complete" &&
					(existing.followUps?.length ?? 0) === (record.followUps?.length ?? 0)
						? existing
						: undefined;
				const sendUpdate = previousComplete !== undefined && previousComplete.inject !== record.inject;
				const injectDraft = complete
					? (frame.inject ?? (record.inject === "ready" && !sendUpdate ? null : undefined))
					: undefined;
				const next = mergeRecord(existing, injectDraft === undefined ? record : { ...record, injectDraft }, true);
				if (next === existing) return state;
				const latest = getBtwLatestTurn(next);
				return {
					records: upsertRecord(state.records, next),
					branchableId: sendUpdate
						? state.branchableId
						: latest.status === "complete" && next.leafId !== null
							? next.id
							: null,
				};
			});
		},
		reset: () => {
			sessionGeneration += 1;
			refreshVersion += 1;
			selectionCleared = false;
			set({ ...INITIAL });
		},
	}));
}

const defaultBtwStore = createBtwStore();
function useBtw(): BtwStore;
function useBtw<U>(selector: (state: BtwStore) => U): U;
function useBtw<U = BtwStore>(selector?: (state: BtwStore) => U): U {
	return useScopedStore("btw", defaultBtwStore, selector);
}
export const useBtwStore = Object.assign(useBtw, createScopedStoreApi("btw", defaultBtwStore));
