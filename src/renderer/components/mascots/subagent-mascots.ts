import { useSyncExternalStore } from "react";
import { onSessionRuntimeListChange, sessionRuntimeStore } from "../../stores/session-runtime-context";
import type { SubagentNode, SubagentsStore } from "../../stores/subagents";
import { BUILTIN_MASCOTS } from "./catalog";
import type { MascotPose } from "./MascotSprite";

const EMPTY_SUBAGENTS: ReadonlyMap<string, SubagentNode> = new Map();
const noopSubscription = () => () => {};

/** Read an existing tab's roster, including when its process replaces the runtime. */
export function useMascotSubagents(tabId: string | null | undefined): ReadonlyMap<string, SubagentNode> {
	const store = useSyncExternalStore(tabId ? onSessionRuntimeListChange : noopSubscription, () =>
		sessionRuntimeStore<SubagentsStore>(tabId ?? null, "subagents"),
	);
	return useSyncExternalStore(
		store?.subscribe ?? noopSubscription,
		() => store?.getState().subagents ?? EMPTY_SUBAGENTS,
	);
}

export function subagentPose({ status, live }: SubagentNode): Exclude<MascotPose, "still"> {
	switch (status) {
		case "started":
		case "running":
			return live === false ? "idle" : "working";
		case "pending":
		case "waiting":
			return live === false ? "idle" : "waiting";
		case "parked":
			return "waiting";
		case "completed":
			return "done";
		case "idle":
			return "idle";
		default:
			return "stopped";
	}
}

export function subagentMascot(id: string) {
	let hash = 0;
	for (let index = 0; index < id.length; index++) hash = Math.imul(31, hash) + id.charCodeAt(index);
	return BUILTIN_MASCOTS[1 + ((hash >>> 0) % (BUILTIN_MASCOTS.length - 1))].id;
}
