import { create } from "zustand";

interface PluginStudioStore {
	open: boolean;
	tabId: string | null;
	show: (tabId: string) => void;
	close: () => void;
}

export const usePluginStudioStore = create<PluginStudioStore>(set => ({
	open: false,
	tabId: null,
	show: tabId => set({ open: true, tabId }),
	close: () => set({ open: false, tabId: null }),
}));
