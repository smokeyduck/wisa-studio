import { createStore } from "zustand/vanilla";
import type { SubagentFrame, SubagentSnapshot, SubagentSubscriptionLevel } from "../../shared/rpc-types";
import { describeError } from "../lib/errors";
import { activeTabCommand, createScopedStoreApi, type TabCommand, useScopedStore } from "./session-runtime-context";

/**
 * Subagent frames every tab subscribes to. `progress` carries lifecycle and
 * coalesced progress — all the dock, hub and DAG render; transcripts page in
 * through `get_subagent_messages`. `events` would add every subagent session
 * event, a full-message snapshot per streamed token, flooding the stdout pipe
 * that command responses share (gui#19).
 */
export const SUBAGENT_SUBSCRIPTION_LEVEL: SubagentSubscriptionLevel = "progress";

export type SubagentNode = SubagentSnapshot;

export interface SubagentsStore {
	subagents: Map<string, SubagentNode>;
	/** Session-related entries Core exposes for display in Agent Hub, not as manageable children. */
	rosterOnly: readonly SubagentNode[];
	/** Latest live reply per agent, including relays Core does not persist. */
	replyTimes: ReadonlyMap<string, number>;
	noteReply: (id: string) => void;
	/** Why the roster could not be read. Rows stay on screen when set; an empty
	    roster plus an error is "couldn't load", never "nothing spawned". */
	error: string | null;
	applyFrame: (frame: SubagentFrame) => void;
	setSnapshots: (snapshots: SubagentNode[]) => void;
	/**
	 * Pull the full roster over get_subagents and MERGE it. Unlike
	 * setSnapshots this keeps local terminal rows: the RPC registry deletes
	 * completed/failed agents on their terminal lifecycle frame (AgentRegistry
	 * retains only parked/aborted refs), so a wholesale replace would make
	 * finished agents vanish from the UI on every poll. Best-effort — a
	 * failed fetch leaves frame-driven state untouched.
	 */
	refresh: (options?: { expect?: () => boolean }) => Promise<void>;
	reset: () => void;
}

/**
 * Live (non-terminal) wire statuses, mirror of statusMeta().live in
 * components/panels/subagent-graph (component layer — not importable here).
 * Rows absent from a refresh fetch are dropped when live (released) but kept
 * when terminal (the server forgets them; the user is still looking at them).
 */
const LIVE_STATUSES: Record<string, true> = {
	started: true,
	running: true,
	pending: true,
	idle: true,
	waiting: true,
	parked: true,
	// Stale registrations remain server-owned rows and must disappear after
	// hub cancel removes them; do not retain them as terminal history.
	stale: true,
};

function normalizeSnapshot(snapshot: SubagentNode): SubagentNode {
	return {
		...snapshot,
		status:
			snapshot.live === false && ["started", "running", "pending", "waiting"].includes(snapshot.status)
				? "stale"
				: snapshot.status,
	};
}

/**
 * Merge one fetched row over the local one: the fetch wins EXCEPT it may never
 * blank a populated label/progress field. Server rows discovered late (bare
 * AgentRegistry refs) can lack task/assignment/description/progress/sessionFile
 * that a progress frame already delivered — replacing wholesale would blank
 * the card and lose durationMs mid-poll.
 */
function mergeFetchedSnapshot(fresh: SubagentNode, prev: SubagentNode): SubagentNode {
	return {
		...fresh,
		task: fresh.task ?? prev.task,
		assignment: fresh.assignment ?? prev.assignment,
		description: fresh.description ?? prev.description,
		progress: fresh.progress ?? prev.progress,
		sessionFile: fresh.sessionFile ?? prev.sessionFile,
		spawnedAt: prev.spawnedAt ?? fresh.spawnedAt,
	};
}

const EMPTY_ROSTER_ONLY: readonly SubagentNode[] = [];

export const createSubagentsStore = (command: TabCommand = activeTabCommand) => {
	let refreshVersion = 0;
	return createStore<SubagentsStore>()((set, get) => ({
		subagents: new Map(),
		rosterOnly: EMPTY_ROSTER_ONLY,
		replyTimes: new Map(),
		noteReply: id => set(state => ({ replyTimes: new Map(state.replyTimes).set(id, Date.now()) })),
		error: null,
		applyFrame: frame => {
			// Copy-on-first-write: frames that match no known subagent leave the
			// map untouched and must not trigger a re-render.
			let subagents: Map<string, SubagentNode> | null = null;

			switch (frame.type) {
				case "subagent_lifecycle": {
					const p = frame.payload;
					subagents = new Map(get().subagents);
					const existing = subagents.get(p.id);
					subagents.set(p.id, {
						id: p.id,
						index: p.index,
						agent: p.agent,
						agentSource: p.agentSource,
						description: p.description ?? existing?.description,
						status: p.status === "started" ? "running" : p.status,
						live: p.status === "started",
						task: existing?.task,
						assignment: existing?.assignment,
						sessionFile: p.sessionFile ?? existing?.sessionFile,
						lastUpdate: Date.now(),
						// The sidecar stamps rows it lists; a start seen live is stamped here.
						spawnedAt: existing?.spawnedAt ?? (p.status === "started" ? Date.now() : undefined),
						parentToolCallId: p.parentToolCallId ?? existing?.parentToolCallId,
						parentSubagentId: p.parentSubagentId ?? existing?.parentSubagentId,
						progress: existing?.progress,
						kind: existing?.kind ?? "sub",
					});
					break;
				}
				case "subagent_progress": {
					// Attribute by stable id, not the per-batch index. A progress
					// frame can be the first frame observed after a late subscription,
					// so materialize the row instead of silently dropping it.
					const progress = frame.payload.progress;
					if (!progress?.id) break;
					const existing = get().subagents.get(progress.id);
					subagents = new Map(get().subagents);
					subagents.set(progress.id, {
						id: progress.id,
						index: frame.payload.index,
						agent: frame.payload.agent,
						agentSource: frame.payload.agentSource,
						description: progress.description ?? existing?.description,
						status: progress.status,
						live: progress.status === "running" || progress.status === "pending",
						task: frame.payload.task || existing?.task,
						assignment: frame.payload.assignment || progress.assignment || existing?.assignment,
						sessionFile: frame.payload.sessionFile ?? existing?.sessionFile,
						lastUpdate: Date.now(),
						spawnedAt: existing?.spawnedAt,
						parentToolCallId: frame.payload.parentToolCallId ?? existing?.parentToolCallId,
						parentSubagentId: frame.payload.parentSubagentId ?? existing?.parentSubagentId,
						kind: existing?.kind ?? "sub",
						progress,
					});
					break;
				}
			}

			if (subagents) set({ subagents });
		},
		setSnapshots: snapshots => {
			refreshVersion++;
			const subagents = new Map<string, SubagentNode>();
			let rosterOnly: SubagentNode[] | undefined;
			for (const snap of snapshots) {
				const normalized = normalizeSnapshot(snap);
				if (normalized.rosterOnly) {
					rosterOnly ??= [];
					rosterOnly.push(normalized);
				} else subagents.set(normalized.id, normalized);
			}
			set({ subagents, rosterOnly: rosterOnly ?? EMPTY_ROSTER_ONLY });
		},
		refresh: async options => {
			const version = ++refreshVersion;
			const before = get().subagents;
			try {
				const res = await command({ type: "get_subagents" });
				// Post-await guard: the poll may have been sent for a tab/session
				// that is no longer foreground — its snapshots must not merge into
				// the new session's store.
				if (version !== refreshVersion || (options?.expect && !options.expect())) return;
				if (!res.success) {
					set({ error: describeError(res.error) });
					return;
				}
				const data = res.data as { subagents?: SubagentNode[] } | undefined;
				if (!data?.subagents) {
					set({ error: null });
					return;
				}
				const current = get().subagents;
				const fetched = new Map<string, SubagentNode>();
				let rosterOnly: SubagentNode[] | undefined;
				for (const snap of data.subagents) {
					const normalized = normalizeSnapshot(snap);
					if (normalized.rosterOnly) {
						rosterOnly ??= [];
						rosterOnly.push(normalized);
					} else fetched.set(normalized.id, normalized);
				}
				// Known rows keep their place: the roster reads this map's order as
				// spawn order, and a poll must not reshuffle it. New rows follow in
				// the server's order, which is spawn order too.
				const subagents = new Map<string, SubagentNode>();
				for (const [id, node] of current) {
					const fresh = fetched.get(id);
					if (fresh) subagents.set(id, node !== before.get(id) ? node : mergeFetchedSnapshot(fresh, node));
					// Terminal rows the server has forgotten survive the merge — see the
					// refresh docstring (RPC registry deletes completed/failed agents).
					else if (!LIVE_STATUSES[node.status] || node !== before.get(id)) subagents.set(id, node);
				}
				for (const [id, fresh] of fetched) if (!subagents.has(id)) subagents.set(id, fresh);
				set({ subagents, rosterOnly: rosterOnly ?? EMPTY_ROSTER_ONLY, error: null });
			} catch (cause) {
				// Best-effort poll: frames + hydration remain authoritative. The
				// failure is still recorded so the empty roster can name it.
				if (version !== refreshVersion || (options?.expect && !options.expect())) return;
				set({ error: describeError(cause) });
			}
		},
		reset: () => {
			refreshVersion++;
			set({ subagents: new Map(), rosterOnly: EMPTY_ROSTER_ONLY, replyTimes: new Map(), error: null });
		},
	}));
};

const defaultSubagentsStore = createSubagentsStore();
function useSubagents(): SubagentsStore;
function useSubagents<U>(selector: (state: SubagentsStore) => U): U;
function useSubagents<U = SubagentsStore>(selector?: (state: SubagentsStore) => U): U {
	return useScopedStore("subagents", defaultSubagentsStore, selector);
}
export const useSubagentsStore = Object.assign(useSubagents, createScopedStoreApi("subagents", defaultSubagentsStore));
