import { useEffect } from "react";
import { useMcpStore } from "../stores/mcp";
import { useSessionStore } from "../stores/session";
import { useRuntimeTabId, useSessionRuntime } from "../stores/session-runtime-context";
import { useTabsStore } from "../stores/tabs";
import { useActiveTabRouteReady } from "./use-active-tab-route";

/** Shared live snapshot for Overview and Settings, scoped to the owning task. */
export function useMcpServers(enabled = true) {
	const state = useMcpStore();
	const status = useSessionStore(s => s.status);
	const sessionId = useSessionStore(s => s.sessionId);
	const cwd = useSessionStore(s => s.cwd);
	const runtimeTabId = useRuntimeTabId();
	const runtime = useSessionRuntime();
	const activeTabId = useTabsStore(s => s.activeTabId);
	const tabId = runtimeTabId ?? activeTabId;
	const routeReady = useActiveTabRouteReady();
	const ready = status === "ready" && (runtime !== null || routeReady);
	const sessionKey = `${tabId}:${cwd}:${sessionId ?? "new"}`;
	const { watch, refresh } = state;

	useEffect(() => {
		if (!enabled || !ready) return;
		return watch(sessionKey, onChange => {
			const events = window.omp.events;
			const stopMcp = events.onTabMcpServersChanged?.(origin => {
				if (origin === tabId) onChange();
			});
			const stopConfig = events.onTabConfigUpdate
				? events.onTabConfigUpdate((_, origin) => {
						if (origin === tabId) onChange();
					})
				: events.onConfigUpdate(onChange);
			return () => {
				stopMcp?.();
				stopConfig();
			};
		});
	}, [enabled, ready, sessionKey, tabId, watch]);

	return {
		sessionKey,
		data: enabled && ready && state.sessionKey === sessionKey ? state.data : null,
		error: enabled && ready && state.sessionKey === sessionKey ? state.error : null,
		loading: state.loading,
		ready,
		refresh,
	};
}
