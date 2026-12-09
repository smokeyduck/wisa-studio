import { sanitizeToolText } from "../../lib/format";

// Alternate wire names share a display label; RPC still uses the original ID.
const TOOL_LABEL_KEYS: Readonly<Record<string, string>> = {
	apply_patch: "tools.name.edit",
	ast_edit: "tools.name.edit",
	ast_grep: "tools.name.grep",
	browser_use: "tools.name.browser",
	checkpoint: "tools.checkpoint.title",
	context_notes: "tools.contextNotes.title",
	gh: "tools.name.github",
	goal: "tools.goal.title",
	ida: "tools.ida.title",
	learn: "tools.learn.title",
	manage_scheduled_tasks: "tools.manageTasks.title",
	manage_skill: "tools.manageSkill.title",
	memory_edit: "tools.name.memory",
	new_context: "tools.newContext.title",
	read: "tools.read.label",
	recall: "tools.name.memory",
	reflect: "tools.name.memory",
	retain: "tools.name.memory",
	rewind: "tools.rewind.title",
	schedule_task: "tools.scheduleTask.title",
	security_scan: "tools.securityScan.title",
	set_todos: "tools.name.todo",
	todo_write: "tools.name.todo",
	todowrite: "tools.name.todo",
	vibe_kill: "tools.name.vibe",
	vibe_list: "tools.name.vibe",
	vibe_send: "tools.name.vibe",
	vibe_spawn: "tools.name.vibe",
	vibe_wait: "tools.name.vibe",
	wait: "tools.coordination.wait",
	web_search: "tools.websearch.fallback",
};

export function toolLabel(name: string, t: (key: string) => string): string {
	const safeName = sanitizeToolText(name).slice(0, 80);
	if (!safeName) return t("tools.generic.unnamed");
	const key = Object.hasOwn(TOOL_LABEL_KEYS, safeName) ? TOOL_LABEL_KEYS[safeName] : `tools.name.${safeName}`;
	const label = t(key);
	return label === key ? safeName : label;
}

/** Explicit transcript label, never code or raw arguments. */
export function toolDescription(name: string, args: Record<string, unknown>): string | undefined {
	const value = name === "eval" ? args.title : args.description;
	return typeof value === "string" ? sanitizeToolText(value).replace(/\s+/g, " ").trim() || undefined : undefined;
}

/** Only public target fields; never a command, file body, or arbitrary args. */
const PROGRESS_TARGET_KEYS: Readonly<Record<string, readonly string[]>> = {
	read: ["path", "file_path", "file"],
	write: ["path", "file_path", "file"],
	edit: ["path", "file_path", "file", "filePath"],
	find: ["query", "path"],
	grep: ["pattern", "path"],
	glob: ["path", "pattern"],
	ast_grep: ["pat", "pattern", "query"],
	web_search: ["query", "i"],
};

export function toolProgressTarget(name: string, args: Record<string, unknown>): string | undefined {
	if (!Object.hasOwn(PROGRESS_TARGET_KEYS, name)) return undefined;
	for (const key of PROGRESS_TARGET_KEYS[name]!) {
		const value = args[key];
		if (typeof value !== "string") continue;
		const target = sanitizeToolText(value.slice(0, 512)).replace(/\s+/g, " ").trim();
		if (target) return target.length > 120 ? `${target.slice(0, 71)}…${target.slice(-48)}` : target;
	}
	return undefined;
}
