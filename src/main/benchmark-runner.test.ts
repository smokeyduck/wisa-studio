import { describe, expect, it } from "vitest";
import { benchmarkArgs, parseBenchmarkSummary } from "./benchmark-runner";

describe("benchmark runner contract", () => {
	it("builds a bounded argv-only bench invocation", () => {
		expect(
			benchmarkArgs({ models: ["anthropic/opus", "openai/gpt-5.6"], profile: "mix", runs: 3, parallel: 2 }),
		).toEqual([
			"bench",
			"anthropic/opus",
			"openai/gpt-5.6",
			"--profile",
			"mix",
			"--runs",
			"3",
			"--par",
			"2",
			"--json",
		]);
		expect(() => benchmarkArgs({ models: ["--help"], profile: "chat", runs: 1, parallel: 1 })).toThrow(
			"Invalid model selector",
		);
	});

	it("accepts the summary shape consumed by the GUI", () => {
		expect(parseBenchmarkSummary('{"runs":1,"models":[],"failures":0}')).toEqual({
			runs: 1,
			models: [],
			failures: 0,
		});
		const metric = { mean: 1, min: 1, p50: 1, p95: 1, max: 1 };
		const stats = {
			ttftMs: metric,
			durationMs: metric,
			tokensPerSecond: metric,
			generationTps: metric,
			prefillTps: metric,
			inputTokens: 1,
			outputTokens: 1,
			cost: 0,
		};
		const model = { selector: "test/model", model: "test/model", stats: null, results: [{ ok: true }] };
		const report = { runs: 1, failures: 0, models: [model, { ...model, byChallenge: { prefill: stats } }] };
		expect(parseBenchmarkSummary(JSON.stringify(report)).models.map(entry => entry.byChallenge)).toEqual([
			{},
			{ prefill: stats },
		]);
	});
	it("rejects malformed nested reports before the results table can crash", () => {
		expect(() =>
			parseBenchmarkSummary(JSON.stringify({ runs: 1, models: [{ model: "one", results: null }], failures: 0 })),
		).toThrow("malformed JSON");
		expect(() => parseBenchmarkSummary("null")).toThrow("malformed JSON");
	});
});
