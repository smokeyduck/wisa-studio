import { useEffect } from "react";
import type { RpcSkillsResult } from "../../shared/rpc-types";
import { type TabRpc, useTabRpc } from "../lib/tab-rpc";
import { useSessionStore } from "../stores/session";
import { focusedRuntimeTabId, useRuntimeTabId } from "../stores/session-runtime-context";
import { useSkillReviewStore } from "../stores/skill-review";
import { useActiveTabRouteReady } from "./use-active-tab-route";

let latestRequest = 0;

/** A delayed response from a previously focused session must not replace the selected scope. */
export async function refreshLearnedSkills(rpc: Pick<TabRpc, "getSkills">, tabId: string | null): Promise<void> {
	if (tabId !== focusedRuntimeTabId()) return;
	const request = ++latestRequest;
	try {
		const response = await rpc.getSkills();
		if (!response.success || request !== latestRequest || tabId !== focusedRuntimeTabId()) return;
		useSkillReviewStore.getState().setLearned((response.data as RpcSkillsResult | undefined)?.skills ?? [], tabId);
	} catch {
		// The sidebar badge is advisory; the next change notice or open retries.
	}
}

/**
 * Keeps the learned-skill review count current for the whole window: once the
 * sidecar is up, and whenever omp writes a learned skill (from any session or
 * process — the main process watches the folder).
 */
export function useLearnedSkillsSync(): void {
	const rpc = useTabRpc();
	const tabId = useRuntimeTabId();
	const ready = useSessionStore(state => state.status === "ready");
	const routeReady = useActiveTabRouteReady();

	useEffect(() => {
		void useSkillReviewStore.getState().hydrate();
	}, []);

	useEffect(() => {
		if (!ready || !routeReady) return;
		void refreshLearnedSkills(rpc, tabId);
		return window.omp.events.onMemoryChanged(change => {
			if (change.skills) void refreshLearnedSkills(rpc, tabId);
		});
	}, [ready, routeReady, rpc, tabId]);
}
