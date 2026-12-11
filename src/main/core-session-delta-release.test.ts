import { describe, it } from "vitest";
import { coreReleaseRoot, runCoreRegression } from "./core-release-test-utils";

const coding = "packages/coding-agent/test/";
describe.skipIf(!coreReleaseRoot)("session deltas inherited by Desktop", () => {
	it(
		"restores the full transcript after deletion before or after opening its append writer",
		() =>
			runCoreRegression(
				`${coding}session-manager/file-operations.test.ts`,
				/restores the full deleted transcript with an open writer/,
				2,
			),
		20_000,
	);
	it(
		"keeps settled background output and file changes across native reopen and subagent incremental reads",
		() =>
			runCoreRegression(
				`${coding}rpc-job-result-projection.test.ts`,
				/projects settled background output and file changes after reopen/,
				1,
			),
		20_000,
	);
	it(
		"spills cold history without losing persisted content or in-place changes",
		() =>
			runCoreRegression(
				`${coding}session-manager/cold-history.test.ts`,
				/releases a compacted-away tool result from memory while it reads and persists unchanged|persists an in-place edit of a compacted-away tool result/,
				2,
			),
		20_000,
	);
	it(
		"preserves remote compaction prefix across Azure, verbosity and effort changes",
		() =>
			runCoreRegression(
				"packages/agent/test/remote-compaction.test.ts",
				/sends the Azure normal-turn prefix in V2 compaction|V2 compaction sends the normal turn's text verbosity so the cached prefix matches|V2 compaction replays a mid-session effort change and leaves the session's controls alone|sends V2 tools without forcing a tool choice an ordinary turn leaves unset/,
				4,
			),
		20_000,
	);
	it(
		"hands worker jobs to the parent and enforces block-mode waiting",
		() =>
			runCoreRegression(
				`${coding}task/executor-async-quiescence.test.ts`,
				/hands a still-running job to the parent and returns the yield without waiting|denies a block-mode yield with a nonholding job until the worker cancels it|hands jobs off when a message-result run ends its turn|keeps waiting on the job when an isolated run cannot hand it off/,
				4,
				{
					// Upstream's old registry stub predates the resolver's getAvailable() contract.
					preload: `import { beforeEach, vi } from "bun:test";
import * as helpers from ${JSON.stringify(`${coreReleaseRoot?.replaceAll("\\", "/")}/packages/coding-agent/test/helpers/Ucodingagen10.ts`)};
const original = helpers.executorOptions;
beforeEach(() => vi.spyOn(helpers, "executorOptions").mockImplementation((...args) => {
 const options = original(...args);
 options.modelRegistry = { ...options.modelRegistry, getAvailable: () => [] };
 return options;
}));`,
				},
			),
		20_000,
	);
	it(
		"keeps session leases across failed switches and same-session reloads",
		() =>
			runCoreRegression(
				`${coding}session/switch-failure-keeps-lease.test.ts`,
				/keeps the lease when the target has a malformed header|keeps the lease when onCwdChange rejects a switch to another project's session|keeps the lease across a same-session reload and releases it cleanly on dispose|releases the previous session's lease once a switch to another valid session commits/,
				4,
			),
		20_000,
	);
	it(
		"parents telemetry correctly without overriding explicit or active spans",
		() =>
			runCoreRegression(
				"packages/agent/test/otel-traceparent-env.test.ts",
				/attaches a root span to the trace in TRACEPARENT|lets an active span win over TRACEPARENT|lets an explicit parent win over TRACEPARENT/,
				3,
			),
		20_000,
	);
	it(
		"assigns dropped prompts and withdrawn queue messages their own outcome",
		() =>
			runCoreRegression(
				`${coding}rpc-prompt-result.test.ts`,
				/reports a prompt the cost gate refused before dispatch as cost_cap, then settles the session|withdraw reports a queued prompt the host takes back as aborted, before session_settled|reports aborted when an abort's queued steer releases a stale input hook/,
				3,
			),
		20_000,
	);
	it(
		"waits for native session transitions before declaring settlement",
		() =>
			runCoreRegression(
				`${coding}rpc-session-settle.test.ts`,
				/waitForSettled waits out a switch_session that rolls back a rejected cwd and settles once the restored follow-up is removed|waitForSettled resolves after abort drops an admitted prompt before agent_start/,
				2,
			),
		20_000,
	);
	it(
		"records provider retry and keepalive-aware silence diagnostics",
		() =>
			runCoreRegression(
				`${coding}session/request-trace.test.ts`,
				/records the provider's retries and a minute-long silence on the reply, forwarding every hook|does not count keepalive pings as data: a silence padded with pings is still recorded/,
				2,
			),
		20_000,
	);
});

describe.skipIf(!coreReleaseRoot)("agent error and compaction lifecycle deltas", () => {
	it(
		"restores stop-boundary notifications when a queued follow-up fails",
		() =>
			runCoreRegression(
				"packages/agent/test/agent-loop.test.ts",
				/discards stop-boundary asides when the follow-up drain throws/,
				1,
			),
		20_000,
	);
	it(
		"distinguishes harness exceptions from provider failures and logs the stack",
		() =>
			runCoreRegression(
				"packages/agent/test/agent.test.ts",
				/marks a throw nothing classifies as internal and logs it with its stack; a provider failure stays one/,
				1,
			),
		20_000,
	);
	it(
		"routes prefix-free idle compaction only on cold resume and falls through unavailable Spotlight",
		() =>
			runCoreRegression(
				`${coding}idle-compaction-prefix-routing.test.ts`,
				/runs prefix-free idle compaction on cold resumption|skips spotlight when Stencil auth or Spotlight privileges/,
				2,
			),
		20_000,
	);
	it(
		"preserves oversized signed thinking and strips only covered duplicate signatures",
		() =>
			runCoreRegression(
				`${coding}session-persistence-reasoning-dedup.test.ts`,
				/keeps oversized signed thinking and redactedThinking verbatim but truncates unsigned blocks|drops only signatures the payload covers, keeping orphans/,
				2,
			),
		20_000,
	);
	it(
		"spills older thinking without crediting provider-replayed reasoning",
		() =>
			runCoreRegression(
				`${coding}shake.test.ts`,
				/drops older turns' thinking into the artifact beside their elided blocks and keeps the tail's|keeps thinking the Responses request replays from native history|keeps live Antigravity thinking and sends only the next user message after block elisions/,
				3,
			),
		20_000,
	);
	it(
		"pauses the shell deadline while approval is awaiting the user",
		() =>
			runCoreRegression(
				`${coding}tools/tool-command-approval-gate.test.ts`,
				/pauses the run's deadline while the approval dialog is open/,
				1,
			),
		20_000,
	);
	it(
		"preserves minted secret references after disabling protection and branching",
		() =>
			runCoreRegression(
				`${coding}secrets-e2e.test.ts`,
				/keeps deobfuscating and redacting previously minted placeholders in bash after switching secrets.enabled to off mid-session|keeps resolving minted placeholders on a branch taken after secrets.enabled is switched off/,
				2,
			),
		20_000,
	);
	it(
		"streams out replies under secret obfuscation without write cards",
		() =>
			runCoreRegression(
				`${coding}modes/controllers/event-controller-reply-write.test.ts`,
				/streams a `write out:\/\/` under secrets as growing prose, never a card or a working-row intent/,
				1,
			),
		20_000,
	);
});

describe.skipIf(!coreReleaseRoot)("compaction persisted history contracts", () => {
	it(
		"counts eval state before committing compaction without rewriting the journal",
		() =>
			runCoreRegression(
				`${coding}agent-session-eval-compaction-fork.test.ts`,
				/counts the eval snapshot in an auto-compaction's tokensAfter without rewriting the session file/,
				1,
			),
		20_000,
	);
	it(
		"uses the complete live context and does not retry an opted-out native compaction",
		() =>
			runCoreRegression(
				"packages/agent/test/anthropic-native-compaction.test.ts",
				/builds the request from the host's live provider context of the whole history|honors the caller's oneshot retry opt-out: one full-context attempt, then the native failure/,
				2,
			),
		20_000,
	);
});

describe.skipIf(!coreReleaseRoot)("grounded search plan authentication", () => {
	it(
		"uses Google Ultra per-user quota and keeps UTF-8 grounded citations",
		() =>
			runCoreRegression(
				`${coding}tools/web-search-gemini.test.ts`,
				/grounds through the per-user quota method and cites UTF-8 byte spans/,
				1,
			),
		20_000,
	);
});
