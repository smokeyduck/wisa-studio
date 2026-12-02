import { useEffect, useRef } from "react";
import { isPlanWritePath, livePlanWritePath } from "../lib/plan-tool";
import { usePlanApprovalStore } from "../stores/plan-approval";
import { useSessionStore } from "../stores/session";
import { useSessionRuntime } from "../stores/session-runtime-context";
import { useTabsStore } from "../stores/tabs";
import { useToolsStore } from "../stores/tools";
import { useUiStore } from "../stores/ui";

/** A plan write or proposal reveals the inspector; arming plan mode never does. */
export function usePlanSidebar(): void {
	const tabId = useTabsStore(state => state.activeTabId);
	const runtime = useSessionRuntime();
	const scope = useSessionStore(state => `${state.cwd}:${state.sessionId || state.sessionFile || "new"}`);
	const enabled = useSessionStore(state => state.planModeEnabled);
	const streaming = useSessionStore(state => state.isStreaming);
	const switching = useSessionStore(state => state.switchPending);
	const proposal = usePlanApprovalStore(state => state.pending);
	const writing = useToolsStore(state => livePlanWritePath(state.activeTools, null) !== null);
	const seen = useRef<{ tabId: string; scope: string; writing: boolean; revealedWrite: boolean } | null>(null);
	const seenProposals = useRef(new WeakSet<NonNullable<typeof proposal>>());
	useEffect(() => {
		if (!tabId || switching || (runtime && runtime.tabId !== tabId)) return;
		const before = seen.current;
		const sameSession = before?.tabId === tabId && before.scope === scope;
		let revealedWrite = sameSession && before.revealedWrite && (streaming || writing);
		if (
			(enabled && writing && sameSession && !before.writing && !revealedWrite) ||
			(proposal && !seenProposals.current.has(proposal))
		) {
			useUiStore.getState().setPanelTab("plan");
			revealedWrite ||= writing;
		}
		if (proposal) seenProposals.current.add(proposal);
		seen.current = { tabId, scope, writing, revealedWrite };
	}, [tabId, scope, enabled, proposal, runtime, streaming, switching, writing]);

	useEffect(() => {
		if (!enabled || !tabId || switching || (runtime && runtime.tabId !== tabId)) return;
		return window.omp?.events?.onTabBatch?.((events, owner) => {
			if (owner !== tabId || useTabsStore.getState().activeTabId !== tabId) return;
			const current = seen.current;
			if (!current || current.tabId !== tabId || current.scope !== scope || current.revealedWrite) return;
			// A fast write can start and finish inside one renderer batch, with no live tool state to observe.
			if (
				events.some(
					event =>
						event.type === "tool_execution_start" &&
						event.toolName === "write" &&
						isPlanWritePath(event.args.path),
				)
			) {
				current.revealedWrite = true;
				useUiStore.getState().setPanelTab("plan");
			}
		});
	}, [enabled, runtime, scope, switching, tabId]);
}
