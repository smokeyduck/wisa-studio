import { create } from "zustand";
import type { AppPluginsSnapshot, InstalledAppPlugin } from "../../shared/app-plugins";

export interface AppPluginSelection {
	pluginId: string;
	surfaceId: string;
}
interface AppPluginStore {
	plugins: InstalledAppPlugin[];
	manager: boolean;
	managerTabId: string | null;
	selection: AppPluginSelection | null;
	loading: boolean;
	error: string | null;
	apply(snapshot: AppPluginsSnapshot): void;
	showManager(tabId?: string | null): void;
	open(pluginId: string, surfaceId: string): void;
	close(): void;
	run(action: () => Promise<AppPluginsSnapshot>): Promise<void>;
}

export const useAppPluginsStore = create<AppPluginStore>((set, get) => ({
	plugins: [],
	manager: false,
	managerTabId: null,
	selection: null,
	loading: false,
	error: null,
	apply: snapshot =>
		set(state => ({
			plugins: snapshot.plugins,
			selection:
				state.selection &&
				snapshot.plugins.some(
					plugin =>
						plugin.enabled &&
						plugin.manifest.id === state.selection?.pluginId &&
						plugin.manifest.contributes.some(surface => surface.id === state.selection?.surfaceId),
				)
					? state.selection
					: null,
		})),
	showManager: tabId => set({ manager: true, managerTabId: tabId ?? null, selection: null }),
	open: (pluginId, surfaceId) => {
		const plugin = get().plugins.find(plugin => plugin.manifest.id === pluginId && plugin.enabled);
		if (!plugin?.manifest.contributes.some(surface => surface.id === surfaceId))
			throw new Error("Plugin surface unavailable");
		set({ manager: false, selection: { pluginId, surfaceId } });
	},
	close: () => set({ manager: false, managerTabId: null, selection: null }),
	run: async action => {
		if (get().loading) return;
		set({ loading: true, error: null });
		try {
			get().apply(await action());
		} catch (error) {
			set({ error: error instanceof Error ? error.message : String(error) });
		} finally {
			set({ loading: false });
		}
	},
}));

/** Subscribe before the initial read; a newer change event must win over a stale read. */
export function subscribeAppPlugins(): () => void {
	let active = true;
	let changed = false;
	const unsubscribe = window.omp.appPlugins.onChanged(snapshot => {
		changed = true;
		if (active) useAppPluginsStore.getState().apply(snapshot);
	});
	void window.omp.appPlugins
		.list()
		.then(snapshot => {
			if (active && !changed) useAppPluginsStore.getState().apply(snapshot);
		})
		.catch(error => {
			if (active) useAppPluginsStore.setState({ error: error instanceof Error ? error.message : String(error) });
		});
	return () => {
		active = false;
		unsubscribe();
	};
}
