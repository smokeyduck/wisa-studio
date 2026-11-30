import { describe, expect, it } from "vitest";
import type { AgentMessage, SessionStats } from "../../../shared/rpc-types";
import { createToolTimingSelector, prepareSessionExecutionDuration, sessionCacheUsage } from "./session-metrics";

const stats = {
	tokens: { input: 100, output: 20, reasoning: 0, cacheRead: 300, cacheWrite: 100, total: 520 },
} as SessionStats;

describe("session metrics", () => {
	it("keeps timing snapshots stable for payload deltas but replaces them for timing, key and reset changes", () => {
		const select = createToolTimingSelector();
		const tool = { startTime: 1_000, endTime: null as number | null, partialResult: "first", streamingArgs: "{" };
		const initial = select({ activeTools: new Map([["a", tool]]) });
		expect(select({ activeTools: new Map([["a", { ...tool, partialResult: "next", streamingArgs: "{}" }]]) })).toBe(
			initial,
		);
		const settled = select({ activeTools: new Map([["a", { ...tool, endTime: 4_000 }]]) });
		expect(settled).not.toBe(initial);
		expect(initial.get("a")?.endTime).toBeNull();
		expect(settled.get("a")?.endTime).toBe(4_000);
		const restarted = select({ activeTools: new Map([["a", { ...tool, startTime: 2_000 }]]) });
		expect(restarted).not.toBe(settled);
		const switched = select({ activeTools: new Map([["b", tool]]) });
		expect(switched.has("a")).toBe(false);
		expect(switched.has("b")).toBe(true);
		const cleared = select({ activeTools: new Map() });
		expect(cleared.size).toBe(0);
		expect(select({ activeTools: new Map() })).toBe(cleared);
	});
	it("reports read hits and new writes as shares of input, excluding output", () => {
		expect(sessionCacheUsage(stats)).toEqual({ read: 300, write: 100, readPercent: 60, writePercent: 20 });
		expect(sessionCacheUsage(null)).toBeNull();
		expect(
			sessionCacheUsage({ ...stats, tokens: { ...stats.tokens, input: 0, cacheRead: 0, cacheWrite: 0 } }),
		).toEqual({ read: 0, write: null, readPercent: null, writePercent: null });
	});

	it("keeps the read hit rate but does not turn unconfirmed writes into zero percent or cache misses", () => {
		expect(sessionCacheUsage({ ...stats, tokens: { ...stats.tokens, input: 150, cacheWrite: 0 } })).toEqual({
			read: 300,
			write: null,
			readPercent: (300 / 450) * 100,
			writePercent: null,
		});
	});

	it("uses journal totals after compaction instead of mixing scopes", () => {
		const history = { input: 10, output: 500, cacheRead: 80, cacheWrite: 10 } as NonNullable<SessionStats["history"]>;
		expect(sessionCacheUsage({ ...stats, history })).toEqual({
			read: 80,
			write: 10,
			readPercent: 80,
			writePercent: 10,
		});
	});

	it("counts model and tool wall time without double-counting parallel work", () => {
		const messages = [
			{ role: "assistant", timestamp: 1_000, duration: 2_000 },
			{ role: "assistant", timestamp: 7_000, duration: 1_000 },
		] as AgentMessage[];
		const tools = new Map([
			["a", { startTime: 3_000, endTime: 7_000 }],
			["b", { startTime: 4_000, endTime: 6_000 }],
		]);
		expect(
			prepareSessionExecutionDuration({
				messages,
				streamingMessage: null,
				tools,
				awaitingModelSince: null,
				isStreaming: false,
			})(10_000),
		).toBe(7_000);
	});

	it("keeps the active request clock moving before the response arrives", () => {
		expect(
			prepareSessionExecutionDuration({
				messages: [],
				streamingMessage: null,
				tools: new Map(),
				awaitingModelSince: 8_000,
				isStreaming: true,
			})(10_000),
		).toBe(2_000);
	});

	it("reuses settled ranges while active work crosses overlapping and future intervals", () => {
		const durationAt = prepareSessionExecutionDuration({
			messages: [
				{ role: "assistant", timestamp: 1_000, duration: 3_000 },
				{ role: "assistant", timestamp: 3_000, duration: 3_000 },
				{ role: "assistant", timestamp: 9_000, duration: 2_000 },
			],
			streamingMessage: { role: "assistant", timestamp: 5_000 },
			tools: new Map([["active", { startTime: 4_000, endTime: null }]]),
			awaitingModelSince: 2_000,
			isStreaming: true,
		});
		expect(durationAt(3_000)).toBe(7_000);
		expect(durationAt(5_000)).toBe(7_000);
		expect(durationAt(8_000)).toBe(9_000);
		expect(durationAt(10_000)).toBe(10_000);
		expect(durationAt(12_000)).toBe(11_000);
	});
});
