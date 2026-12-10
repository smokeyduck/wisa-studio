import { describe, expect, it } from "vitest";
import type { AgentMessage } from "../../../shared/rpc-types";
import { buildHistoryRows, transcriptMessageContent } from "./chat-stream-utils";

const reply = (content: string): AgentMessage => ({
	role: "assistant",
	timestamp: 1,
	content: [{ type: "toolCall", id: "reply", name: "write", arguments: { path: "out://status.md", content } }],
});
describe("out protocol display projection", () => {
	it("shows growing reply text during streaming without mutating the underlying tool call", () => {
		for (const text of ["First", "First paragraph", "First paragraph completed"]) {
			const message = reply(text);
			expect(transcriptMessageContent(message)).toEqual([{ type: "text", text }]);
			expect(message.content).toEqual([
				{ type: "toolCall", id: "reply", name: "write", arguments: { path: "out://status.md", content: text } },
			]);
		}
	});
	it("rebuilds history as prose rather than a write process card and keeps ordinary writes", () => {
		const ordinary: AgentMessage = {
			role: "assistant",
			timestamp: 2,
			content: [{ type: "toolCall", id: "file", name: "write", arguments: { path: "report.txt", content: "file" } }],
		};
		const rows = buildHistoryRows([reply("completed response"), ordinary]);
		expect(rows[0]).toMatchObject({
			kind: "message",
			message: { content: [{ type: "text", text: "completed response" }] },
		});
		expect(rows[1]).toMatchObject({ kind: "process", toolCallIds: ["file"], toolNames: ["write"] });
	});
});
