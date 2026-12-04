import { describe, expect, it } from "vitest";
import type { AgentMessage } from "../../../shared/rpc-types";
import { buildHistoryRows, buildTranscriptRowKeys } from "./chat-stream-utils";
import { HISTORY_PAGE_MESSAGES, historyWindowStart } from "./history-window";

const messages: AgentMessage[] = Array.from({ length: 600 }, (_, index) => ({
	role: index % 2 === 0 ? "user" : "assistant",
	entryId: `entry-${index}`,
	timestamp: index,
	content: `Message ${index}`,
	stopReason: "stop",
}));

describe("incremental history admission", () => {
	it("opens at a recent complete turn and admits every older message without dropping the loaded tail", () => {
		let start = historyWindowStart(messages);
		expect(messages[start]?.entryId).toBe("entry-520");
		const tailKeys = buildTranscriptRowKeys(buildHistoryRows(messages.slice(start)));
		while (start > 0) {
			const next = historyWindowStart(messages, start);
			expect(next).toBeLessThan(start);
			const keys = buildTranscriptRowKeys(buildHistoryRows(messages.slice(next)));
			expect(keys.slice(-tailKeys.length)).toEqual(tailKeys);
			start = next;
		}
		expect(buildHistoryRows(messages.slice(start))[0]).toMatchObject({
			kind: "message",
			message: { entryId: "entry-0" },
		});
	});

	it("does not walk an entire long tool run looking for its prompt", () => {
		const run: AgentMessage[] = [
			messages[0]!,
			...Array.from(
				{ length: 500 },
				(_, index) =>
					({
						role: "assistant",
						timestamp: index + 1,
						content: [{ type: "toolCall", id: `read-${index}`, name: "read", arguments: {} }],
					}) as AgentMessage,
			),
		];
		const start = historyWindowStart(run);
		expect(run.length - start).toBe(HISTORY_PAGE_MESSAGES);
		const rows = buildHistoryRows(run.slice(start));
		expect(rows).toHaveLength(1);
		expect(rows[0]).toMatchObject({ kind: "process", stepCount: HISTORY_PAGE_MESSAGES });
	});

	it("starts before a nearby non-steering prompt and keeps short transcripts complete", () => {
		const head = historyWindowStart(messages);
		const shifted = messages.map((message, index) => (index === head ? { ...message, steering: true } : message));
		expect(historyWindowStart(shifted)).toBe(head - 2);
		expect(historyWindowStart(messages.slice(0, 20))).toBe(0);
	});

	it("finds one turn boundary across the committed and live history seam", () => {
		const committed = messages.slice(0, 521);
		const live = [
			messages[521]!,
			{ ...messages[522]!, steering: true },
			...messages.slice(523),
		];
		expect(historyWindowStart(committed, 603, live)).toBe(520);
		live.push(...messages.slice(0, 4));
		expect(historyWindowStart(committed, 602, live)).toBe(520);
		expect(historyWindowStart(committed, undefined, live)).toBe(524);
	});
});
