import { describe, it } from "vitest";
import { coreReleaseRoot, runCoreRegression } from "./core-release-test-utils";

const codingTests = "packages/coding-agent/test";

function regression(summary: string, file: string, title: RegExp, passed = 1): void {
	it(summary, () => runCoreRegression(`${codingTests}/${file}`, title, passed), 20_000);
}

describe.skipIf(!coreReleaseRoot)("turn and agent contracts of the pinned Core", () => {
	regression(
		"includes only the current session's recorded coordinator and reviewers in the Core Hub projection",
		"agent-hub-session-scope.test.ts",
		/lists a security scan's tree that names the current session, wherever its transcripts live$/,
	);
	regression(
		"lists detached helpers as status records without exposing transcripts or lifecycle actions over RPC",
		"rpc-roster-only-agents.test.ts",
		/lists current-root helper records without granting transcript or lifecycle access$/,
	);
	regression(
		"counts a recorded helper and its reviewers in the root spend but excludes the root and another session",
		"modes/subagent-tree-cost.test.ts",
		/counts a main-kind helper session that names this root, and its subagents, outside the transcript tree$/,
	);
	regression(
		"adds detached helper spend to the session total without counting a recorded task result twice",
		"agent-session-stats.test.ts",
		/includes detached helper spend without billing a recorded task result twice$/,
	);
	regression(
		"sends tool descriptions on the first request after a Gemini prewalk handoff",
		"inline-tool-descriptors-model-switch.test.ts",
		/sends required tool descriptions to the model a prewalk handoff lands on mid-run$/,
	);
	regression(
		"arms prewalk on a worker that can perform the handoff but not on a read-only worker",
		"task/executor-prewalk.test.ts",
		/(skips an agent whose tools cannot reach the hand-off|arms an agent whose tools can reach the hand-off through bash)$/,
		2,
	);
	regression(
		"closes the rendered approval dialog and applies the first accepted extension answer",
		"extensions-runner.test.ts",
		/reports the rendered prompt and closes the open dialog when the extension answers first$/,
	);
	regression(
		"resolves effort and speed on model mentions, preserving unsupported ones as text",
		"session/model-mentions.test.ts",
		/tags speeds in either order canonically, leaving ones a model cannot realize literal, and dispatches without them$/,
	);
	regression(
		"applies valid startup speed suffixes and refuses speeds the startup model cannot run",
		"cli-service-tier-flag.test.ts",
		/(sets the startup model's family tier:|refuses a speed the model cannot run$)/,
		4,
	);
	regression(
		"preserves the requested UUID at startup and RPC creation without replacing the session on invalid input",
		"session-explicit-id.test.ts",
		/(starts a new session under an unused id, and opens it when launched with the id again|names the --fork copy, keeping the source as its parent|names a --no-session session|starts the new session under the id|refuses .* and keeps the current session)$/,
		6,
	);
	regression(
		"delivers the attached image and its source context without inserting the path into the visible user message",
		"image-paste-source-path.test.ts",
		/links the draft and delivers the original file path to the model and advisor \(#12244\)$/,
	);
});
