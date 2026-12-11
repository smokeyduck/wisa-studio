import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { describe, it } from "vitest";
import { coreReleaseRoot, runCoreRegression } from "./core-release-test-utils";

const exec = promisify(execFile);

describe.skipIf(!coreReleaseRoot)("pinned Core prompt delta contracts", () => {
	it(
		"release-notes:a7e78d83c05398bf2a68",
		() =>
			runCoreRegression(
				"packages/coding-agent/test/extension-session-modes.test.ts",
				/lets a mode_changed handler act on modes restored at startup/,
				1,
			),
		20_000,
	);
	it(
		"release-notes:0a7589f9c89ae264079c",
		() =>
			runCoreRegression(
				"packages/coding-agent/test/extension-session-modes.test.ts",
				/hides the main session's controls from contexts serving an advisor/,
				1,
			),
		20_000,
	);
	it(
		"release-notes:58e7fa4adf8561dcf3c3",
		() =>
			runCoreRegression(
				"packages/coding-agent/test/cache-warmer.test.ts",
				/reschedules from the entry write time after a tier change, not from the reschedule|adopts the 1h tier the provider reports writing for a resolver-keyed request/,
				2,
			),
		20_000,
	);
	it(
		"release-notes:4fa895589b29ed506627",
		() =>
			runCoreRegression(
				"packages/coding-agent/test/spotlight/wire.test.ts",
				/names .* in one line with its ray instead of dumping HTML/,
				2,
			),
		20_000,
	);
	it(
		"release-notes:db49b57f19fe9cd85d37",
		() =>
			runCoreRegression(
				"packages/coding-agent/test/agent-session-tool-rebuild-skip.test.ts",
				/sends no mount notice for commands a before_agent_start override keeps from the base catalog|sends no mount notice when a before_agent_start override rewrites only blocks after the catalog/,
				2,
			),
		20_000,
	);
	it(
		"release-notes:d60108a69ae0b4de3d53",
		() =>
			runCoreRegression(
				"packages/coding-agent/test/agent-session-tool-rebuild-skip.test.ts",
				/skips prompt rebuild on a no-op reconcileBuiltinTools while still rebuilding when live tool metadata changes/,
				1,
			),
		20_000,
	);
	it(
		"release-notes:b0514b6a8dfbf9580774",
		() =>
			runCoreRegression(
				"packages/coding-agent/test/agent-session-tool-rebuild-skip.test.ts",
				/preserves prefix-bound freezing for later implicit changes after a startup no-op reconcileBuiltinTools/,
				1,
			),
		20_000,
	);
	it(
		"release-notes:70c499b4a9a1d6b41781",
		() =>
			runCoreRegression("packages/coding-agent/test/judgment-chain.test.ts", /an unbilled Bifrost-routed answer/, 5),
		20_000,
	);
	it(
		"release-notes:f404a01a23b5d17dfb86",
		() =>
			runCoreRegression(
				"packages/coding-agent/test/extension-context-breakdown.test.ts",
				/gives an extension the same per-category breakdown that \/context renders|includes the snapcompact wire savings that \/context reports once snapcompact is on/,
				2,
			),
		20_000,
	);
	it(
		"release-notes:9e84a226e827a0cbf995",
		() =>
			runCoreRegression(
				"packages/coding-agent/test/system-prompt-at-imports.test.ts",
				/expands imports in an APPEND_SYSTEM.md file|expands imports in a discovered APPEND_SYSTEM.md on the CLI session path|leaves a literal append prompt untouched|expands imports in a SYSTEM.md file/,
				4,
			),
		20_000,
	);
	it(
		"release-notes:9b8a2f1f7c7fc23e3755",
		() =>
			runCoreRegression(
				"packages/coding-agent/test/inline-tool-descriptors-model-switch.test.ts",
				/gates wire description pruning on rendered inventory for/,
				5,
			),
		20_000,
	);
	it(
		"release-notes:0b8bc81943872505cdcf",
		() =>
			runCoreRegression(
				"packages/coding-agent/test/cli/auth-gateway-catalog.test.ts",
				/a pi-native provider keeps its gateway roster when reloaded from the model cache/,
				1,
			),
		20_000,
	);
	it(
		"release-notes:5d0236bfbd91bba3680f",
		() =>
			runCoreRegression(
				"packages/coding-agent/test/stt-online-worker.test.ts",
				/loads the Whisper model before the Sherpa VAD shares its process/,
				1,
			),
		20_000,
	);
	it(
		"release-notes:13cfe82d396c73dfd476",
		() =>
			runCoreRegression(
				"packages/coding-agent/test/model-registry.test.ts",
				/skips the invalid declared models alone; the provider keeps its gateway and key for every row|keeps a valid declared model next to an invalid one/,
				2,
			),
		20_000,
	);
	it(
		"release-notes:8386aca7b7b0e6ac1794",
		() =>
			runCoreRegression(
				"packages/snapcompact/test/snapcompact.test.ts",
				/applies the configured fallback only to hosts no rule budgets/,
				1,
			),
		20_000,
	);
	it(
		"release-notes:b4467aefd90fe086bd3c",
		() =>
			runCoreRegression(
				"packages/ai/test/transform-messages-thinking-dialect.test.ts",
				/relocates structured technical items into the turn's non-error toolResult for Claude targets on opt-in/,
				1,
			),
		20_000,
	);
	it(
		"late Codex credential source tags the new account with its Ultrafast offer",
		() =>
			runCoreRegression(
				"packages/coding-agent/test/model-discovery.test.ts",
				/Codex discovery tags an account a credential source lends after discovery landed/,
				1,
			),
		20_000,
	);
	it(
		"Kiro account catalog selects the login serving the model",
		() =>
			runCoreRegression(
				"packages/coding-agent/test/model-registry-kiro-accounts.test.ts",
				/Kiro discovery lists every login's models and routes each to a login serving it/,
				1,
			),
		20_000,
	);
	it(
		"Refuseless keeps image payloads inline",
		() =>
			runCoreRegression(
				"packages/coding-agent/test/blob-broker.test.ts",
				/supportsRemoteImageUrls.*via refuseless/,
				1,
			),
		20_000,
	);
	it(
		"retry cancellation ends queued and in-flight attempts",
		() =>
			runCoreRegression(
				"packages/coding-agent/test/agent-session-retry-recovery.test.ts",
				/ends a retry cancelled on its own while the continuation is queued, without dispatching it|one cancel stops a retried request in flight and ends the retry/,
				2,
			),
		20_000,
	);
	it(
		"quota retry exhaustion advances the fallback chain",
		() =>
			runCoreRegression(
				"packages/coding-agent/test/agent-session-retry-fallback.test.ts",
				/falls back to the chain when credential rotation exhausts the retry budget/,
				1,
			),
		20_000,
	);
	it(
		"image provider HTTP failures advance the image chain",
		() =>
			runCoreRegression(
				"packages/coding-agent/test/tools/image-gen.test.ts",
				/advances after provider HTTP failures and aggregates an exhausted chain/,
				1,
			),
		20_000,
	);
	it(
		"automatic prewalk leaves the first request free of the plan nudge",
		() =>
			runCoreRegression(
				"packages/coding-agent/test/agent-session-prewalk-auto.test.ts",
				/on arms a confident prewalk from the active model, and the todo-gated first write does the switch/,
				1,
			),
		20_000,
	);
	it(
		"prewalk restart restores the planning arm",
		() =>
			runCoreRegression(
				"packages/coding-agent/test/agent-session-prewalk.test.ts",
				/prewalk restart returns to @default and re-arms @smol/,
				1,
			),
		20_000,
	);

	it("native setting metadata and models.yml fallback budget schema", async () => {
		// This focused native regression also verifies the checkout SHA and native addon.
		await runCoreRegression(
			"packages/snapcompact/test/snapcompact.test.ts",
			/applies the configured fallback only to hosts no rule budgets/,
			1,
		);
		const home = await mkdtemp(join(tmpdir(), "wisa-prompt-probe-"));
		const env = Object.fromEntries(
			Object.entries(process.env).filter(([key]) => /^(PATH|SYSTEMROOT|WINDIR|COMSPEC|PATHEXT|LANG)$/i.test(key)),
		);
		try {
			await exec(
				"bun",
				[
					"--no-env-file",
					"--eval",
					`
import assert from "node:assert/strict";
import { cfgRelocateForeignReasoning } from "./packages/coding-agent/src/session/settings.ts";
import { getModelsConfigSchema } from "./packages/coding-agent/src/config/models-config-schema-bundle.ts";
import { OmpErrors } from "@oh-my-pi/omptype";
import { buildSystemPrompt } from "./packages/coding-agent/src/system-prompt.ts";
import { lookup } from "./packages/coding-agent/src/config/registry.ts";
import { roleDefaultModels } from "./packages/catalog/src/compat/behavior.ts";
const imageDefaults = roleDefaultModels().image;
assert.ok(imageDefaults.includes("antigravity-cli/gemini-nano-banana-3"));
assert.ok(imageDefaults.indexOf("google/gemini-nano-banana-3") < imageDefaults.indexOf("antigravity-cli/gemini-nano-banana-3"));
import { Agent } from "./packages/agent/src/agent.ts";
import { SessionManager } from "./packages/coding-agent/src/session/session-manager.ts";
import { SessionStatsTracker } from "./packages/coding-agent/src/session/session-stats.ts";
import { logResetSpend } from "./packages/coding-agent/src/session/reset-fence.ts";
import { registerLogSink } from "./packages/utils/src/logger.ts";
const resetEvents = [];
const stopLog = registerLogSink(event => { if (event.message === "reset spend") resetEvents.push(event); });
for (const trigger of ["blocked", "sweep", "manual"]) logResetSpend({ trigger, target: { provider: "openai-codex", credentialId: "release-account", creditId: "credit" }, code: "fenced", reason: "blocked-account" });
stopLog();
assert.deepEqual(resetEvents.map(event => event.context.trigger), ["blocked", "sweep", "manual"]);
assert.ok(resetEvents.every(event => event.level === "info" && event.context.credentialId === "release-account" && event.context.code === "fenced"));
const usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, tokensMissing: true, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } };
const manager = SessionManager.inMemory();
const message = { role: "assistant", api: "openai-completions", provider: "custom", model: "local", content: [{ type: "text", text: "ok" }], stopReason: "stop", usage, timestamp: 1 };
manager.appendMessage(message);
const agent = new Agent({ initialState: { systemPrompt: [], tools: [], messages: [message] } });
const tracker = new SessionStatsTracker({ agent, session: { agent, systemPrompt: [] }, sessionManager: manager, model: () => undefined });
assert.equal(tracker.getSessionStats().tokensMissingCalls, 1);
import { InferConnection } from "./packages/coding-agent/src/daemon/modules/infer.ts";
let openCalled = false;
const connection = new InferConnection(async () => {
  assert.equal(connection instanceof InferConnection, true);
  openCalled = true;
  return { key: "tiny:release-tdz", params: {} };
}, () => {}, error => { throw error; });
assert.equal(openCalled, false);
await connection.close();
await Promise.resolve();
await Promise.resolve();
assert.equal(openCalled, true);
const prompt = await buildSystemPrompt({ cwd: process.cwd(), resolvedCustomPrompt: "CUSTOM-END", skills: [], contextFiles: [], alwaysApplyRules: [{ name: "required", path: "required.md", content: "RULE-START" }], secretsEnabled: true, workspaceTree: { rootPath: process.cwd(), rendered: "", truncated: false, totalLines: 0, agentsMdFiles: [] }, activeRepoContext: null });
assert.ok(prompt.systemPrompt[0].includes("CUSTOM-END\\n\\nRULE-START"));
assert.ok(prompt.systemPrompt[0].includes("\\n\\n<redacted-content>"));
const withSkills = await buildSystemPrompt({ cwd: process.cwd(), resolvedCustomPrompt: "CUSTOM-END", toolNames: ["read"], skills: [{ name: "release-skill", description: "Release skill", filePath: "SKILL.md", baseDir: process.cwd(), source: "user" }], contextFiles: [], workspaceTree: { rootPath: process.cwd(), rendered: "", truncated: false, totalLines: 0, agentsMdFiles: [] }, activeRepoContext: null });
assert.ok(withSkills.systemPrompt[0].includes("CUSTOM-END\\n\\nSkills are specialized knowledge."));
assert.equal(lookup("encourageEdits"), undefined);
const rendered = await buildSystemPrompt({ cwd: process.cwd(), personality: "pragmatic", toolNames: ["edit", "bash"], skills: [], contextFiles: [], workspaceTree: { rootPath: process.cwd(), rendered: "", truncated: false, totalLines: 0, agentsMdFiles: [] }, activeRepoContext: null });
const text = rendered.systemPrompt.join("\\n\\n");
assert.ok(text.includes("lead with the answer, verdict, or recommendation"));
assert.ok(text.includes("NEVER write diff walkthroughs or step-by-step narration"));
assert.ok(text.includes("AVOID statements of emotional response"));
assert.ok(text.includes("NEVER use python via") && text.includes("issue individual edits; MUST use"));
assert.ok(!text.includes("NEVER use sed") && !text.includes("NEVER use perl"));
const definition = cfgRelocateForeignReasoning.definition;
assert.equal(definition.default, false);
assert.equal(definition.ui.tab, "model");
assert.equal(definition.ui.group, "Thinking");
const schema = getModelsConfigSchema();
for (const value of [1, 5, "off"]) assert.ok(!(schema({ fallbackImageCountBudget: value }) instanceof OmpErrors));
for (const value of [0, -1, 1.5, "5"]) assert.ok(schema({ fallbackImageCountBudget: value }) instanceof OmpErrors);
`,
				],
				{
					cwd: coreReleaseRoot,
					env: { ...env, HOME: home, USERPROFILE: home, OMP_DAEMON_DIR: join(home, "d") },
					timeout: 15_000,
				},
			);
		} finally {
			await rm(home, { recursive: true, force: true, maxRetries: 5 });
		}
	}, 20_000);
});
