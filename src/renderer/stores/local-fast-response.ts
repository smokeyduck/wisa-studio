import { create } from "zustand";
import { translate } from "../lib/i18n";
import { toast } from "./toast";

const useStore = create<{
	ids: ReadonlySet<string> | undefined;
	pending: ReadonlySet<string>;
}>(() => ({ ids: undefined, pending: new Set() }));

export function startLocalFastResponseSync(): () => void {
	const api = window.omp.localModels;
	const apply = (ids: string[]) => useStore.setState({ ids: new Set(ids) });
	let initial = true;
	const unsubscribe = api.onFastResponse(ids => {
		initial = false;
		apply(ids);
	});
	void api.fastResponseModels().then(
		ids => {
			if (initial) apply(ids);
		},
		cause => {
			if (initial) console.error("Could not load local model fast response preferences", cause);
		},
	);
	return () => {
		initial = false;
		unsubscribe();
	};
}

export function useLocalFastResponse(id: string | undefined): boolean | undefined {
	return useStore(state => (id === undefined ? undefined : state.ids?.has(id)));
}

export function useLocalFastResponsePending(id: string | undefined): boolean {
	return useStore(state => id !== undefined && state.pending.has(id));
}

export async function toggleLocalFastResponse(id: string): Promise<void> {
	const { ids, pending } = useStore.getState();
	if (!ids || pending.has(id)) return;
	useStore.setState({ pending: new Set(pending).add(id) });
	try {
		await window.omp.localModels.setFastResponse(id, !ids.has(id));
	} catch (cause) {
		console.error("Could not change local model fast response preference", cause);
		toast({ variant: "error", message: translate("localModels.fastResponseFailed") });
	} finally {
		const pending = new Set(useStore.getState().pending);
		pending.delete(id);
		useStore.setState({ pending });
	}
}
