import { describe, it } from "vitest";
import { coreReleaseRoot, runCoreRegression } from "./core-release-test-utils";

const root = "packages/coding-agent/test";
function regression(summary: string, file: string, title: RegExp, count = 1): void {
	it(summary, () => runCoreRegression(`${root}/${file}`, title, count), 20_000);
}

describe.skipIf(!coreReleaseRoot)("settings behavior inherited by the desktop sidecar", () => {
	regression(
		"stops detached auto-learn at the configured request limit even without the loop guard",
		"autolearn-controller.test.ts",
		/stops a capture whose calls never repeat at .* model requests, with the loop guard off/,
		2,
	);
	regression(
		"merges workspace extension disables and explicit re-enables without dropping global policy",
		"ui/overlays/panels/extensions-dashboard-disabled.test.ts",
		/keeps global disables in a project that disables its own|lets a project re-enable a globally disabled id with enabledExtensions/,
		2,
	);
	regression(
		"retains normalized conversation tags without losing project tags",
		"hindsight-conversation-timestamps.test.ts",
		/trims and deduplicates configured tags against project and conversation tags|preserves the original tags when no conversation tags are configured|uses configured tags without a project tag and skips invalid entries/,
		3,
	);
	regression(
		"refreshes explicit provider usage requests when background polling is disabled",
		"slash-commands/usage-report.test.ts",
		/drops cached reports before a user-requested read only when polling is off/,
	);
	regression(
		"sends lite highlights or full summaries according to Exa search mode",
		"tools/web-search-exa.test.ts",
		/omits empty filters and defaults to lite search with highlights|asks for auto search with summaries in full mode and translates populated filters/,
		2,
	);
	regression(
		"keeps cache retention scoped to the named worker and persists it for cold revival",
		"config/cache-retention.test.ts",
		/applies an entry to the named child only|reads a child's entry back from its session contract for a cold revive|rejects a malformed value on settings load/,
		3,
	);
	regression(
		"resolves only exact-name cache retention overrides when dispatching a worker",
		"task/structured-subagent.test.ts",
		/resolves (an exact cache retention|no cache retention for another case)$/,
		2,
	);
	it(
		"applies MCP overrides without widening access past the spawner's allowed servers",
		() =>
			runCoreRegression(
				`${root}/task/executor-pass-through.test.ts`,
				/lets `task.agentMcp` replace the frontmatter declaration either way|rejects a malformed `task.agentMcp` entry at load instead of guessing|never lets a nested child see a server its spawner could not/,
				3,
				{
					// Complete the old fixture registry without replacing the MCP behavior under test.
					preload: `import { beforeEach, vi } from "bun:test";
import * as helpers from ${JSON.stringify(`${coreReleaseRoot?.replaceAll("\\", "/")}/packages/coding-agent/test/helpers/ucodingagen9.ts`)};
const original = helpers.executorOptions;
beforeEach(() => {
 vi.spyOn(helpers, "executorOptions").mockImplementation((...args) => {
  const options = original(...args);
  if (!options.modelRegistry.getAvailable) {
   options.modelRegistry = { ...options.modelRegistry, getAvailable: () => [] };
  }
  return options;
 });
});`,
				},
			),
		20_000,
	);
	regression(
		"does not replay foreign reasoning after Claude refuses to accept it",
		"agent-session-anthropic-native-compaction.test.ts",
		/leaves out other models' reasoning the session stopped sending after a refusal/,
	);
	regression(
		"selects idle and cold-resume compaction methods without calling Spotlight on warm context",
		"idle-compaction-prefix-routing.test.ts",
		/partitions idleMethodOrder|does NOT arm the idle timer|runs prefix-free idle compaction on cold resumption|skips spotlight when Stencil auth/,
		4,
	);
	regression(
		"preserves effective config precedence when saving through a writable overlay",
		"settings-manager.test.ts",
		/applies edits to the main config at its overlay position before saving/,
	);
	it(
		"keeps main and worker CPU separate and ranks stalls within the requested report span",
		() =>
			runCoreRegression(
				`${root}/perf/report.test.ts`,
				/keeps the caller and leaf of a deep hot path without pooling worker CPU into main|ranks eaters, buckets stalls by duration, and leaves out windows before the span/,
				2,
				{
					// Closed Bun SQLite handles can retain statements until GC on Windows.
					// Finalize them at fixture teardown; keep the original rm and its errors intact.
					preload: `import { vi } from "bun:test";
import * as fs from "node:fs/promises";
const remove = fs.rm;
vi.spyOn(fs, "rm").mockImplementation((...args) => {
 Bun.gc(true);
 return remove(...args);
});`,
				},
			),
		20_000,
	);
	regression(
		"starts a native guided goal interview on admission and restores tools after failed dispatch",
		"rpc-guided-goal.test.ts",
		/preserves the model kickoff|answers once the interview turn is admitted|restores the prior tool set|queues an interview during streaming/,
		4,
	);
	regression(
		"parks only excess idle workers and preserves their revival contract",
		"registry/agent-lifecycle.test.ts",
		/parks the longest-idle agents beyond the cap and keeps them revivable|neither counts nor parks running agents or sessions owing IRC/,
		2,
	);
	regression(
		"leaves fast eval inline and delivers the final output of automatically backgrounded cells",
		"tools/eval-auto-background.test.ts",
		/keeps fast cells inline without a job row or delivery|backgrounds a cell that outlives the threshold and delivers its result/,
		2,
	);
});
