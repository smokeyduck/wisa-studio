import { sanitizeToolText } from "../../lib/format";
import type { ToolEntry } from "../../stores/tools";

interface PreviewEntry {
	id: string;
	index: number;
}

export function executionActivity(
	toolCallIds: readonly string[],
	tools: ReadonlyMap<string, ToolEntry>,
	live: boolean,
): {
	running: number;
	failed: number;
	interrupted: number;
	active: boolean;
	previewIds: string[];
	toolSummary: string;
} {
	const seen = new Set<string>();
	const names = new Map<string, number>();
	const pending: PreviewEntry[] = [];
	const completed: PreviewEntry[] = [];
	let latestIssue: PreviewEntry | undefined;
	let running = 0;
	let failed = 0;
	let interrupted = 0;

	for (let index = 0; index < toolCallIds.length; index++) {
		const id = toolCallIds[index];
		if (seen.has(id)) continue;
		seen.add(id);
		const tool = tools.get(id);
		if (!tool) continue;

		const name = sanitizeToolText(tool.toolName);
		names.set(name, (names.get(name) ?? 0) + 1);
		const isRunning = tool.status === "pending" || tool.status === "running";
		const isFailed = tool.status === "error" || tool.isError;
		const isInterrupted = tool.status === "aborted";
		if (isRunning) running++;
		if (isFailed) failed++;
		if (isInterrupted) interrupted++;

		if (isFailed || isInterrupted) {
			latestIssue = { id, index };
		} else if (isRunning) {
			if (pending.length < 3) pending.push({ id, index });
		} else if (tool.status === "done") {
			if (completed.length === 3) completed.shift();
			completed.push({ id, index });
		}
	}

	const active = live || running > 0;
	const preview: PreviewEntry[] = latestIssue ? [latestIssue] : [];
	if (active) {
		for (const entry of pending) {
			if (preview.length === 3) break;
			preview.push(entry);
		}
		for (let index = completed.length - 1; index >= 0 && preview.length < 3; index--) {
			preview.push(completed[index]);
		}
	}
	preview.sort((left, right) => left.index - right.index);

	const summary: string[] = [];
	for (const [name, count] of names) {
		if (summary.length === 3) {
			summary.push("…");
			break;
		}
		summary.push(count > 1 ? `${name} ×${count}` : name);
	}

	return {
		running,
		failed,
		interrupted,
		active,
		previewIds: preview.map(entry => entry.id),
		toolSummary: summary.join(" · "),
	};
}
