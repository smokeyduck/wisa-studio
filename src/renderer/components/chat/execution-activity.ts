import type { ToolEntry } from "../../stores/tools";

export interface ExecutionActivity {
	running: number;
	failed: number;
	interrupted: number;
	active: boolean;
	endedAt: number;
}

export function executionActivity(
	toolCallIds: readonly string[],
	tools: ReadonlyMap<string, ToolEntry>,
	live: boolean,
): ExecutionActivity {
	const seen = new Set<string>();
	let running = 0;
	let failed = 0;
	let interrupted = 0;
	let endedAt = 0;

	for (const id of toolCallIds) {
		if (seen.has(id)) continue;
		seen.add(id);
		const tool = tools.get(id);
		if (!tool) continue;

		const isRunning = tool.status === "pending" || tool.status === "running";
		const isFailed = tool.status === "error" || tool.isError;
		const isInterrupted = tool.status === "aborted";
		if (isRunning) running++;
		if (isFailed) failed++;
		if (isInterrupted) interrupted++;

		if (!isRunning && tool.endTime !== null) endedAt = Math.max(endedAt, tool.endTime);
	}
	const active = live || running > 0;

	return {
		running,
		failed,
		interrupted,
		active,
		endedAt,
	};
}
