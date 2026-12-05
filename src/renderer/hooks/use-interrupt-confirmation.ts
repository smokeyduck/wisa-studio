import { useCallback, useEffect, useRef, useState } from "react";
import { abortActiveTurn } from "../lib/messages";
import { acceptsActiveTabEvents, onActiveTabRouteState } from "../lib/tab-routing";
import { focusedTabRpc } from "../lib/tab-rpc";
import { type SessionStore, useSessionStore } from "../stores/session";
import {
	focusedSessionRuntime,
	onFocusedSessionRuntimeChange,
	onSessionRuntimeListChange,
	sessionRuntime,
	sessionRuntimeStore,
} from "../stores/session-runtime-context";
import { useSettingsStore } from "../stores/settings";

function isMainTurn(state: SessionStore): boolean {
	return (
		state.isStreaming &&
		!state.isCompacting &&
		!state.isBackgroundCompacting &&
		!state.retryInfo &&
		state.collab?.role !== "guest"
	);
}

export interface InterruptConfirmationControls {
	interruptByEscape: () => void;
	confirmation: { confirm: () => void; cancel: () => void } | null;
}

/** The confirmation belongs to one Escape, one tab and one agent run. The Stop controls bypass it. */
export function useInterruptConfirmation(): InterruptConfirmationControls {
	const [confirmation, setConfirmation] = useState<InterruptConfirmationControls["confirmation"]>(null);
	const pending = useRef<(() => void) | null>(null);
	useEffect(() => () => pending.current?.(), []);

	const interruptByEscape = useCallback(() => {
		if (pending.current || !acceptsActiveTabEvents()) return;
		const runtime = focusedSessionRuntime();
		const tabId = runtime?.tabId ?? null;
		const session = sessionRuntimeStore<SessionStore>(tabId, "session") ?? useSessionStore;
		const start = session.getState();
		if (start.switchPending) return;
		const rpc = focusedTabRpc();
		if (!useSettingsStore.getState().confirmInterrupt || !isMainTurn(start)) {
			void abortActiveTurn(rpc, tabId);
			return;
		}

		const sessionId = start.sessionId;
		const generation = runtime?.sessionGeneration;
		const sameSession = () => sessionRuntime(tabId) === runtime && runtime?.sessionGeneration === generation;
		const stillRunning = (state: SessionStore) =>
			isMainTurn(state) &&
			state.sessionId === sessionId &&
			state.status === start.status &&
			!state.switchPending &&
			sameSession();
		const answer = (confirmed: boolean) => {
			if (pending.current !== dispose) return;
			const shouldAbort =
				confirmed &&
				focusedSessionRuntime() === runtime &&
				acceptsActiveTabEvents() &&
				stillRunning(session.getState());
			dispose();
			setConfirmation(null);
			if (shouldAbort) void abortActiveTurn(rpc, tabId);
		};
		const dispose = () => {
			pending.current = null;
			unsubscribeSession();
			unsubscribeRuntimes();
			unsubscribeFocus();
			unsubscribeRoute();
		};
		// Zustand notifies synchronously, including agent_end/agent_start in the
		// same event batch. A React render might only see the later running turn.
		const unsubscribeSession = session.subscribe(state => {
			if (!stillRunning(state)) answer(false);
		});
		const unsubscribeRuntimes = onSessionRuntimeListChange(() => {
			if (!sameSession()) answer(false);
		});
		const unsubscribeFocus = onFocusedSessionRuntimeChange(() => answer(false));
		const unsubscribeRoute = onActiveTabRouteState(ready => {
			if (!ready) answer(false);
		});
		pending.current = dispose;
		setConfirmation({ confirm: () => answer(true), cancel: () => answer(false) });
	}, []);

	return { interruptByEscape, confirmation };
}
