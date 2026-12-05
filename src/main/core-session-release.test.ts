import { describe, it } from "vitest";
import { coreReleaseRoot, runCoreRegression } from "./core-release-test-utils";

const sessionTests = "packages/coding-agent/test/";

describe.skipIf(!coreReleaseRoot)("inherited behavior of the pinned Core session", () => {
	it("applies /sampling to requests, restores it on reopen, and keeps new sessions independent", async () => {
		await runCoreRegression(
			`${sessionTests}agent-session-message-pipeline.test.ts`,
			/(restores saved \/sampling overrides on switch and startup without carrying them into \/new|keeps \/sampling overrides across settings changes and rejects invalid values without changing requests)$/,
			2,
		);
	}, 20_000);

	it("reports terminal empty replies, discards them durably, and starts the next retry with a fresh budget", async () => {
		await runCoreRegression(
			`${sessionTests}agent-session-empty-stop-guard.test.ts`,
			/(caps (empty|orphaned tool-use|provider-empty) retries at three, durably discarding the final turn|ends auto-retry state when empty stop retries hit the cap, then grants a fresh retry budget)$/,
			4,
		);
	}, 20_000);

	it("reports which fallback could not fit the context when a turn fails", async () => {
		await runCoreRegression(
			`${sessionTests}agent-session-retry-fallback.test.ts`,
			/(names the fallback skipped for context fit when the (provider's wait ends the saga \(#21531\)|retry budget ends the saga)|keeps skipped fallback models on the terminal (non-retryable error|provider refusal))$/,
			4,
		);
	}, 20_000);

	it("closes RPC compaction progress on both success and nothing to compact", async () => {
		await runCoreRegression(
			`${sessionTests}rpc-progress-events.test.ts`,
			/manual RPC compaction opens and closes its own progress events on success and skip$/,
		);
	}, 20_000);

	it("combines compaction hooks without dropping earlier context or preserved keys", async () => {
		await runCoreRegression(
			`${sessionTests}extensions-runner.test.ts`,
			/(merges preserveData from every handler|concatenates context from every handler|lets a later handler's preserveData value win).*\(#20004\)$/,
			3,
		);
	}, 20_000);

	it("keeps the latest instruction from an oversized image archive, including for text-only models", async () => {
		await runCoreRegression(
			`${sessionTests}session-context-archive-overflow.test.ts`,
			/(keeps the latest user instruction (in the rebuilt context|for a reader without image input) when frames overflow the budget|drops the oldest retained prompts and cuts the one that overflows the budget|omits the budget-cut notice when every retained prompt fits)$/,
			4,
		);
	}, 20_000);

	it("continues a reasoning loop or a Gemini planning runaway without dropping the retained reasoning", async () => {
		await runCoreRegression(
			"packages/ai/test/thinking-loop.test.ts",
			/(continues a streamSimple turn from the reasoning before the loop on the same prefix and options|fails closed when the continuation loops too, committing neither attempt|cuts the planning and continues with all of it and a tool-call reminder)$/,
			3,
		);
	}, 20_000);

	it("retries an unrecoverable thinking loop by replaying the unchanged context", async () => {
		await runCoreRegression(
			`${sessionTests}agent-session-thinking-loop-retry.test.ts`,
			/(drops a chunked thinking-loop error and retries the turn|retries an errorId-only thinking loop on the unchanged context)$/,
			2,
		);
	}, 20_000);
});
