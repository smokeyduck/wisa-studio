import { useSyncExternalStore } from "react";
import { useSessionList } from "../../hooks/use-session-list";
import { useT } from "../../lib/i18n";
import { manufacturerLabel } from "../../lib/model-manufacturer";
import { resolveMascot, useMascotStore } from "../../stores/mascots";
import type { ModelStore } from "../../stores/model";
import type { SessionStore } from "../../stores/session";
import { onSessionRuntimeListChange, sessionRuntime, sessionRuntimeStore } from "../../stores/session-runtime-context";
import { type SessionTab, tabDisplayTitle, useTabsStore } from "../../stores/tabs";
import { type MascotPose, MascotSprite } from "./MascotSprite";

const noopSubscription = () => () => {};

export function useMascotSessionKey(tab: SessionTab | undefined): string | undefined {
	const tabId = tab?.id ?? null;
	useSyncExternalStore(onSessionRuntimeListChange, () => sessionRuntime(tabId));
	const store = sessionRuntimeStore<SessionStore>(tabId, "session");
	// Tab IDs outlive /new and can refer to a different conversation after restart.
	return useSyncExternalStore(
		store?.subscribe ?? noopSubscription,
		() => store?.getState().sessionId || tab?.sessionId,
	);
}

export function useCurrentRoomSession() {
	const t = useT();
	const tabs = useTabsStore(state => state.tabs);
	const tabId = useTabsStore(state => state.activeTabId);
	const tab = tabs.find(entry => entry.id === tabId);
	const { sessions } = useSessionList("global");
	const indexed = tab && sessions.find(session => session.id === tab.sessionId || session.path === tab.sessionPath);
	const sessionKey = useMascotSessionKey(tab);
	return { tab, sessionKey, title: tab ? tabDisplayTitle(tab, tabs, indexed, t("sidebar.untitled")) : undefined };
}

export function SessionMascot({ tab, pose, className }: { tab: SessionTab; pose: MascotPose; className?: string }) {
	const prefs = useMascotStore(state => state.prefs);
	const sessionKey = useMascotSessionKey(tab);
	const { mascotId, image } = resolveMascot(prefs, sessionKey);
	const store = useSyncExternalStore(onSessionRuntimeListChange, () =>
		sessionRuntimeStore<ModelStore>(tab.id, "model"),
	);
	const model = useSyncExternalStore(store?.subscribe ?? noopSubscription, () => store?.getState().model ?? null);
	const manufacturer = model
		? manufacturerLabel({ id: model.id.slice(model.id.lastIndexOf("/") + 1) }) || manufacturerLabel(model)
		: undefined;
	return (
		<MascotSprite
			mascotId={mascotId}
			image={image}
			manufacturer={manufacturer}
			pose={pose}
			motion={prefs.motion}
			className={className}
		/>
	);
}
