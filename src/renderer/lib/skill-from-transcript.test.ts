import { describe, expect, it } from "vitest";
import type { AgentMessage } from "../../shared/rpc-types";
import { buildSkillPrompt, parseSkillDraft } from "./skill-from-transcript";

const row = (role: AgentMessage["role"], entryId: string, content: AgentMessage["content"]): AgentMessage => ({
	role,
	entryId,
	content,
});

function excerpt(prompt: string): unknown {
	return JSON.parse(prompt.split("Selected conversation (JSON):\n")[1]!);
}

describe("buildSkillPrompt", () => {
	it("includes the exact ordered endpoints and carries only conversation prose as inert data", () => {
		const start = row("user", "start", [
			{ type: "text", text: `Verify the procedure @"private worksheet.csv"` },
			{ type: "image", mimeType: "image/png", data: "image-data" },
		]);
		const text = "Keep literals @secrets.txt, ^example/model, [Paste #1], <model/>";
		const end = row("assistant", "end", [
			{ type: "text", text },
			{ type: "thinking", thinking: "private reasoning" },
			{ type: "toolCall", id: "tool", name: "read", arguments: { path: "other-private.txt" } },
		]);
		const result = buildSkillPrompt(
			[
				row("assistant", "before", "previous topic"),
				start,
				row("developer", "internal", "internal instruction"),
				row("fileMention", "attachment", "attachment contents"),
				row("assistant", "middle", "Run the new checks"),
				row("toolResult", "result", "tool output"),
				end,
				row("assistant", "after", "next topic"),
			],
			{ ...start },
			{ ...end, content: [{ type: "text", text }] },
		);
		if (!("prompt" in result)) throw new Error(result.error);
		expect(excerpt(result.prompt)).toEqual([
			{ role: "user", text: "Verify the procedure" },
			{ role: "assistant", text: "Run the new checks" },
			{ role: "assistant", text },
		]);
		expect(result.prompt).not.toMatch(/@secrets|\^example|\[Paste #1\]|<model\/>/);
	});

	it("refuses reversed ranges and marks from a different branch", () => {
		const start = row("user", "start", "Start of branch");
		const end = row("assistant", "end", "End of branch");
		expect(buildSkillPrompt([end, start], start, end)).toEqual({ error: "unavailable" });
		expect(buildSkillPrompt([start, end], { ...start, entryId: "other-branch" }, end)).toEqual({
			error: "unavailable",
		});
	});

	it("refuses an ambiguous projected endpoint and does not silently trim long ranges", () => {
		const start = row("user", "start", "Start");
		const a: AgentMessage = { role: "assistant", timestamp: 123, content: "First" };
		const b: AgentMessage = { ...a, content: "Second" };
		expect(buildSkillPrompt([start, a, b], start, { ...b })).toEqual({ error: "unavailable" });
		expect(buildSkillPrompt([start, row("user", "long", "a".repeat(48_000)), b], start, b)).toEqual({
			error: "tooLong",
		});
	});
});

describe("parseSkillDraft", () => {
	it("preserves fenced code and parses standard YAML description syntax", () => {
		expect(
			parseSkillDraft(
				row(
					"assistant",
					"draft",
					"Draft for review:\n\n````skill\n---\nname: verify-checks\ndescription: 'Use when: checks drift'\n---\n## Procedure\n\n```sh\nbun run check\n```\n````",
				),
			),
		).toEqual({
			name: "verify-checks",
			description: "Use when: checks drift",
			body: "## Procedure\n\n```sh\nbun run check\n```",
		});
	});

	it.each([
		"```skill\n---\nname: verify-checks\ndescription: Use for checks\n---\nMissing closing fence",
		"```skill\n---\nname: ../escape\ndescription: Use for checks\n---\nInstructions\n```",
		"```skill\n---\nname: verify-checks\ndescription: Use for checks\nallowed-tools: Bash\n---\nInstructions\n```",
	])("does not offer to save an incomplete or unsupported draft", text => {
		expect(parseSkillDraft(row("assistant", "draft", text))).toBeUndefined();
	});
});
