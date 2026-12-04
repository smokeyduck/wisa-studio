import { expect, it } from "vitest";
import type { ToolEntry } from "../../stores/tools";
import { buildEditCandidates } from "./DiffPanel";

it("separates multi-file edits, failed results, write snapshots and virtual artifacts", () => {
	const base: ToolEntry = {
		toolName: "edit",
		args: {},
		status: "done",
		partialResult: null,
		streamingArgs: "",
		result: null,
		isError: false,
		startTime: 1,
		endTime: 2,
	};
	const entries = new Map<string, ToolEntry>([
		["pending", { ...base, status: "running" }],
		[
			"multi",
			{
				...base,
				result: {
					details: {
						perFileResults: [
							{ path: "a.ts", diff: "--- a/a.ts\n+++ b/a.ts\n@@ -1 +1 @@\n-a\n+b" },
							{ path: "b.ts", error: "permission denied", diff: "@@ -1 +1 @@\n-old\n-new" },
						],
					},
				},
			},
		],
		[
			"numbered",
			{
				...base,
				toolName: "ast_edit",
				args: { file: "numbered.ts" },
				result: { details: { diff: "-1|old\n+1|new\n+2|extra\n\n 3|context" } },
			},
		],
		["write", { ...base, toolName: "write", args: { path: "c.ts", content: "replacement content" } }],
		["virtual", { ...base, toolName: "write", args: { path: "artifact://plan.md", content: "plan" } }],
	]);
	const rows = buildEditCandidates(entries);
	expect(rows.map(row => row.file)).toEqual(["a.ts", "b.ts", "numbered.ts", "c.ts", "artifact://plan.md"]);
	expect(rows[0]).toMatchObject({ adds: 1, removes: 1, isContent: false });
	expect(rows[1]).toMatchObject({ adds: 0, removes: 0, isError: true, diff: "permission denied" });
	expect(rows[2]).toMatchObject({ adds: 2, removes: 1, isContent: false });
	expect(rows[3]).toMatchObject({ adds: 0, removes: 0, isContent: true });
	expect(rows[4].isVirtual).toBe(true);
});
