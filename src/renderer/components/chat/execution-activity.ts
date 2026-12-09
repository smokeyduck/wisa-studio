import type { ToolEntry } from "../../stores/tools";
import { toolDescription } from "../tools/tool-label";

export interface ExecutionActivity {
	failed: number;
	interrupted: number;
	endedAt: number;
	description?: string;
	runningDescription?: string;
}

export function executionActivity(
	toolCallIds: readonly string[],
	tools: ReadonlyMap<string, ToolEntry>,
	live: boolean,
): ExecutionActivity {
	const seen = new Set<string>();
	let failed = 0;
	let interrupted = 0;
	let endedAt = 0;
	let description: string | undefined;
	let runningDescription: string | undefined;

	for (const id of toolCallIds) {
		if (seen.has(id)) continue;
		seen.add(id);
		const tool = tools.get(id);
		if (!tool) continue;

		const isRunning = tool.status === "pending" || tool.status === "running";
		const isInterrupted = tool.status === "aborted";
		const isFailed = !isInterrupted && (tool.status === "error" || tool.isError);
		if (isFailed) failed++;
		if (isInterrupted) interrupted++;

		if (!isRunning && tool.endTime !== null) endedAt = Math.max(endedAt, tool.endTime);
		if (live && tool.toolName !== "eval") {
			const label = toolDescription(tool.toolName, tool.args)?.slice(0, 120);
			if (label) {
				description = label;
				if (isRunning) runningDescription = label;
			}
		}
	}

	return {
		failed,
		interrupted,
		endedAt,
		...(description && { description }),
		...(runningDescription && { runningDescription }),
	};
}
