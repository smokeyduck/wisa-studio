import { useSyncExternalStore } from "react";
import { BLOCKING_UI_METHODS } from "../../shared/rpc-types";
import { type ExtensionUiStore, useExtensionUiStore } from "../stores/extension-ui";
import { type PlanApprovalStore, usePlanApprovalStore } from "../stores/plan-approval";
import { allSessionRuntimes, onSessionRuntimeListChange, sessionRuntimeStore } from "../stores/session-runtime-context";

/**
 * True while the attached session blocks on a user confirmation — plan
 * approval, ask, or a permission prompt. Shared by the sidebar signal light
 * and the window-title run-state marker.
 */
export function useAwaitingConfirmation(): boolean {
	const planApprovalPending = usePlanApprovalStore(s => s.pending != null);
	const extensionInputPending = useExtensionUiStore(s =>
		s.pendingRequests.some(request => BLOCKING_UI_METHODS[request.method] === true),
	);
	return planApprovalPending || extensionInputPending;
}

let waitingTabIds: readonly string[] = [];

function confirmationTabSnapshot(): readonly string[] {
	const next = allSessionRuntimes()
		.filter(runtime => {
			const plan = sessionRuntimeStore<PlanApprovalStore>(runtime.tabId, "planApproval")?.getState();
			const extension = sessionRuntimeStore<ExtensionUiStore>(runtime.tabId, "extensionUi")?.getState();
			return (
				plan?.pending != null || extension?.pendingRequests.some(request => BLOCKING_UI_METHODS[request.method])
			);
		})
		.map(runtime => runtime.tabId);
	if (next.length !== waitingTabIds.length || next.some((id, index) => id !== waitingTabIds[index])) {
		waitingTabIds = next;
	}
	return waitingTabIds;
}

function subscribeConfirmationTabs(onChange: () => void): () => void {
	let subscriptions: (() => void)[] = [];
	const attach = () => {
		for (const unsubscribe of subscriptions) unsubscribe();
		subscriptions = [];
		for (const runtime of allSessionRuntimes()) {
			for (const key of ["extensionUi", "planApproval"] as const) {
				const store = runtime.stores.get(key);
				if (store) subscriptions.push(store.subscribe(onChange));
			}
		}
		onChange();
	};
	const stop = onSessionRuntimeListChange(attach);
	attach();
	return () => {
		stop();
		for (const unsubscribe of subscriptions) unsubscribe();
	};
}

/** Follows pending input in every tab, including parked and replaced runtimes. */
export function useAwaitingConfirmationTabIds(): readonly string[] {
	return useSyncExternalStore(subscribeConfirmationTabs, confirmationTabSnapshot);
}
