import type { ToolEntry } from "../../stores/tools";
import { toolDescription, toolProgressTarget } from "../tools/tool-label";

export interface ExecutionActivity {
	failed: number;
	interrupted: number;
	endedAt: number;
	description?: string;
	runningDescription?: string;
	target?: string;
	runningTarget?: string;
	toolName?: string;
	runningToolName?: string;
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
	let target: string | undefined;
	let runningTarget: string | undefined;
	let toolName: string | undefined;
	let runningToolName: string | undefined;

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
		if (live && tool.toolName) {
			toolName = tool.toolName;
			target = toolProgressTarget(toolName, tool.args);
			description = toolDescription(toolName, tool.args)?.slice(0, 120);
			if (isRunning) {
				runningToolName = toolName;
				runningDescription = description;
				runningTarget = target;
			}
		}
	}

	return {
		failed,
		interrupted,
		endedAt,
		...(description && { description }),
		...(runningDescription && { runningDescription }),
		...(target && { target }),
		...(runningTarget && { runningTarget }),
		...(toolName && { toolName }),
		...(runningToolName && { runningToolName }),
	};
}
