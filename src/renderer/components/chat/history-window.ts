import type { AgentMessage } from "../../../shared/rpc-types";

/** Page raw messages before grouping/formatting, not an already-built row array. */
export const HISTORY_PAGE_MESSAGES = 80;
export const HISTORY_LOAD_THRESHOLD_PX = 160;
export const HISTORY_HEADER_PX = 40;

/** Prefer a nearby turn boundary without scanning an arbitrarily long tool run. */
export function historyWindowStart(messages: readonly AgentMessage[], before = messages.length): number {
	const start = Math.max(0, Math.min(before, messages.length) - HISTORY_PAGE_MESSAGES);
	const floor = Math.max(0, start - HISTORY_PAGE_MESSAGES + 1);
	for (let index = start; index >= floor; index--) {
		const message = messages[index];
		if (message?.role === "user" && !message.steering) return index;
	}
	return start;
}
