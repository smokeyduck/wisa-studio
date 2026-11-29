import { useEffect, useRef, useState } from "react";
import type { SessionStats } from "../../shared/rpc-types";
import { useTabRpc } from "../lib/tab-rpc";
import { useMessagesStore } from "../stores/messages";
import { type SessionStore, useSessionStore } from "../stores/session";
import { sessionRuntimeStore, useRuntimeTabId } from "../stores/session-runtime-context";

/** Usage reads follow settled appends and snapshot pulses, never token deltas. */
export function useSessionStats(): SessionStats | null {
	const rpc = useTabRpc();
	const tabId = useRuntimeTabId();
	const sessionId = useSessionStore(state => state.sessionId);
	const status = useSessionStore(state => state.status);
	const isStreaming = useSessionStore(state => state.isStreaming);
	const isCompacting = useSessionStore(state => state.isCompacting);
	const statsPulse = useSessionStore(state => state.statsPulse);
	const messageCount = useMessagesStore(state => state.messages.length);
	const trigger = isStreaming ? `streaming:${statsPulse}` : `idle:${messageCount}:${statsPulse}`;
	const [stats, setStats] = useState<SessionStats | null>(null);
	const previousSession = useRef<string | null>(null);

	// biome-ignore lint/correctness/useExhaustiveDependencies: trigger represents settled transcript and sidecar snapshot changes.
	useEffect(() => {
		if (!sessionId || status !== "ready") {
			setStats(null);
			previousSession.current = null;
			return;
		}
		if (previousSession.current !== sessionId) setStats(null);
		previousSession.current = sessionId;
		// Compaction rewrites the journal; retain the last reading until it settles.
		if (isCompacting) return;
		let cancelled = false;
		const origin = sessionRuntimeStore<SessionStore>(tabId, "session") ?? useSessionStore;
		void rpc
			.getSessionStats()
			.then(response => {
				if (!cancelled && response.success && origin.getState().sessionId === sessionId) {
					setStats(response.data as SessionStats);
				}
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	}, [sessionId, trigger, status, rpc.getSessionStats, tabId, isCompacting]);

	return status === "ready" && stats?.sessionId === sessionId ? stats : null;
}
