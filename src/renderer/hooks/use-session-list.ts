import { useSyncExternalStore } from "react";
import type { SessionInfo } from "../../shared/ipc-types";
import { describeError } from "../lib/errors";

interface SessionListResult {
	sessions: SessionInfo[];
	isLoading: boolean;
	/** Set when the last read failed; an empty list must not claim "nothing here". */
	error: string | null;
	refresh: (showSpinner?: boolean) => void;
	deleteSession: (path: string) => Promise<void>;
	renameSession: (path: string, name: string) => Promise<void>;
}

type SessionListSnapshot = Pick<SessionListResult, "sessions" | "isLoading" | "error">;
const emptySnapshot: SessionListSnapshot = { sessions: [], isLoading: true, error: null };

/** One scan and one watcher subscription per scope in each renderer, not per consumer. */
function createSessionList(scope: "local" | "global") {
	let snapshot = emptySnapshot;
	let firstLoadDone = false;
	let latestRead = 0;
	let reading = false;
	let debounceTimer: number | undefined;
	let unsubscribe: (() => void) | undefined;
	const listeners = new Set<() => void>();
	const publish = (next: SessionListSnapshot) => {
		snapshot = next;
		for (const listener of listeners) listener();
	};
	const refresh = (showSpinner = false) => {
		window.clearTimeout(debounceTimer);
		const isLoading = snapshot.isLoading || (showSpinner && !firstLoadDone);
		if (snapshot.error !== null || isLoading !== snapshot.isLoading) {
			publish({ ...snapshot, error: null, isLoading });
		}
		latestRead++;
		if (!reading) void readLatest();
	};
	const readLatest = async () => {
		reading = true;
		const read = latestRead;
		try {
			const sessions = await window.omp.sessions.list(scope);
			if (read === latestRead) {
				firstLoadDone = true;
				publish({ sessions, isLoading: false, error: null });
			}
		} catch (cause) {
			if (read === latestRead) publish({ ...snapshot, isLoading: false, error: describeError(cause) });
		} finally {
			reading = false;
			// Collapse any refreshes requested during a scan into one follow-up.
			if (read !== latestRead && listeners.size > 0) void readLatest();
		}
	};
	return {
		getSnapshot: () => snapshot,
		subscribe(listener: () => void) {
			listeners.add(listener);
			if (listeners.size === 1) {
				unsubscribe = window.omp.events.onSessionsChanged(() => {
					window.clearTimeout(debounceTimer);
					debounceTimer = window.setTimeout(refresh, 350);
				});
				refresh(true);
			}
			return () => {
				listeners.delete(listener);
				if (listeners.size !== 0) return;
				unsubscribe?.();
				unsubscribe = undefined;
				window.clearTimeout(debounceTimer);
				latestRead++;
				firstLoadDone = false;
				snapshot = emptySnapshot;
			};
		},
		refresh,
		async deleteSession(path: string) {
			await window.omp.sessions.delete(path);
			if (listeners.size === 0) return;
			publish({ ...snapshot, sessions: snapshot.sessions.filter(session => session.path !== path) });
			refresh();
		},
		async renameSession(path: string, name: string) {
			await window.omp.sessions.rename(path, name);
			if (listeners.size === 0) return;
			const sessions = snapshot.sessions.map(session =>
				session.path === path ? { ...session, title: name } : session,
			);
			publish({ ...snapshot, sessions });
			refresh();
		},
	};
}

const sessionLists = { local: createSessionList("local"), global: createSessionList("global") };

export function useSessionList(scope: "local" | "global" = "local"): SessionListResult {
	const { subscribe, getSnapshot, refresh, deleteSession, renameSession } = sessionLists[scope];
	const snapshot = useSyncExternalStore(subscribe, getSnapshot);
	return { ...snapshot, refresh, deleteSession, renameSession };
}
