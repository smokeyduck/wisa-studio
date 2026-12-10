import { describe, expect, it } from "vitest";
import type { AgentMessage } from "../../../shared/rpc-types";
import { mergeSubagentTranscript } from "./SubagentTranscript";

const running: AgentMessage = {
	role: "toolResult",
	toolCallId: "background",
	toolName: "bash",
	content: [{ type: "text", text: "Backgrounded" }],
	timestamp: 1,
};
describe("subagent incremental background results", () => {
	it("replaces the running receipt in place and preserves following conversation", () => {
		const answer: AgentMessage = { role: "user", content: "next instruction", timestamp: 2 };
		const settled: AgentMessage = {
			...running,
			content: [{ type: "text", text: "completed stdout" }],
			details: {
				async: { state: "completed" },
				changes: [
					{
						tool: "write",
						mode: "execute",
						exitCode: 0,
						args: { path: "report.txt", content: "completed" },
						inner: { resolvedPath: "report.txt" },
					},
				],
			},
		};
		expect(mergeSubagentTranscript([running, answer], [settled])).toEqual([settled, answer]);
		expect(running.content).toEqual([{ type: "text", text: "Backgrounded" }]);
	});
});
