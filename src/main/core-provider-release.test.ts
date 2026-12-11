import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";
import { coreReleaseRoot, runCoreRegression, runWindowsCredentialRegression } from "./core-release-test-utils";

const aiTests = "packages/ai/test";
const agentTests = "packages/coding-agent/test";
const exec = promisify(execFile);

// Run only after runCoreRegression verifies the pin and native addon for this suite.
async function probeCore(home: string, script: string): Promise<unknown> {
	const env = Object.fromEntries(
		Object.entries(process.env).filter(([key]) => /^(PATH|SYSTEMROOT|WINDIR|COMSPEC|PATHEXT|LANG)$/i.test(key)),
	);
	const { stdout } = await exec("bun", ["--no-env-file", "-e", script], {
		cwd: coreReleaseRoot,
		env: { ...env, HOME: home, USERPROFILE: home, NO_COLOR: "1" },
		timeout: 8_000,
		killSignal: "SIGKILL",
	});
	return JSON.parse(stdout);
}

async function withHome(run: (home: string) => Promise<void>): Promise<void> {
	const home = await mkdtemp(join(tmpdir(), "wisa-core-provider-"));
	try {
		await run(home);
	} finally {
		await rm(home, { recursive: true, force: true });
	}
}

describe.skipIf(!coreReleaseRoot)("inherited behavior of the pinned Core providers", () => {
	it("keeps shutdown credentials removable while rejecting both sign-in paths with the policy reason", async () => {
		if (process.platform === "win32") {
			await runWindowsCredentialRegression();
			return;
		}
		await runCoreRegression(
			`${agentTests}/rpc-set-api-key.test.ts`,
			/pastes keys, respects scheduled pauses, and removes only the selected provider's stored credentials$/,
			1,
			{ timeoutMs: 35_000 },
		);
	}, 50_000);

	it("loads the none-tool-choice override from models.yml and strips tools only for endpoints that need it", async () => {
		await runCoreRegression(
			`${aiTests}/anthropic-fable-request-shaping.test.ts`,
			/omits tools and tool_choice when toolChoice is none on MiniMax-M4, while Claude Fable keeps none$/,
		);
		await withHome(async home => {
			const valid = join(home, "models.yml");
			const invalid = join(home, "invalid.yml");
			const yaml = `providers:
  gateway:
    baseUrl: https://gateway.example.invalid/v1
    api: anthropic-messages
    auth: none
    compat:
      supportsNoneToolChoice: false
    models:
      - id: compatible
      - id: native
        compat:
          supportsNoneToolChoice: true
`;
			await Promise.all([
				writeFile(valid, yaml),
				writeFile(invalid, yaml.replace("supportsNoneToolChoice: false", 'supportsNoneToolChoice: "false"')),
			]);
			const result = await probeCore(
				home,
				`
import { AuthStorage } from "./packages/ai/src/index.ts";
import { ModelRegistry } from "./packages/coding-agent/src/config/model-registry.ts";
import { ModelsConfigFile } from "./packages/coding-agent/src/config/models-config.ts";
const storage = await AuthStorage.create(":memory:");
const registry = new ModelRegistry(storage, ${JSON.stringify(valid)});
const invalid = ModelsConfigFile.relocate(${JSON.stringify(invalid)}).tryLoad();
console.log(JSON.stringify({
  provider: registry.find("gateway", "compatible")?.compat?.supportsNoneToolChoice,
  model: registry.find("gateway", "native")?.compat?.supportsNoneToolChoice,
  error: invalid.status === "error" ? invalid.error.message : null,
}));`,
			);
			expect(result).toEqual({
				provider: false,
				model: true,
				error: expect.stringMatching(/supportsNoneToolChoice.*boolean/),
			});
		});
	}, 25_000);

	it("requests progress instead of summaries only on supported Claude models when the setting is on", async () => {
		await runCoreRegression(
			`${aiTests}/anthropic-alignment.test.ts`,
			/asks .* for progress updates only where it writes them$/,
			2,
		);
		await withHome(async home => {
			const result = await probeCore(
				home,
				`
import { getBundledModel } from "./packages/catalog/src/models.ts";
import { Settings } from "./packages/coding-agent/src/config/settings.ts";
import { cfgThinkingProgressUpdates } from "./packages/coding-agent/src/session/settings.ts";
import { createSettingsAwareStreamFn } from "./packages/coding-agent/src/session/settings-stream-fn.ts";
const settings = Settings.isolated();
const stream = createSettingsAwareStreamFn(settings);
const seen = [];
async function send(id) {
  const model = getBundledModel("anthropic", id);
  if (!model) throw new Error("Missing bundled model: " + id);
  await (await stream(model, { messages: [{ role: "user", content: "Hi", timestamp: 0 }] }, {
    apiKey: "sk-ant-api-test",
    reasoning: "high",
    fetch: async (_input, init) => {
      const body = JSON.parse(init.body);
      const beta = new Headers(init.headers).get("anthropic-beta") ?? "";
      seen.push([id, body.thinking?.display, beta.includes("thinking-display-updates-2026-08-18")]);
      return Response.json({ type: "error", error: { type: "invalid_request_error", message: "Captured request" } }, { status: 400 });
    },
  })).result();
}
await send("claude-opus-5-5");
cfgThinkingProgressUpdates.set(settings, true);
for (const id of ["claude-fable-5", "claude-mythos-5-1", "claude-opus-5-5", "claude-sonnet-5-5", "claude-opus-4-7"]) {
  await send(id);
}
console.log(JSON.stringify(seen));`,
			);
			expect(result).toEqual([
				["claude-opus-5-5", "summarized", false],
				["claude-fable-5", "updates", true],
				["claude-mythos-5-1", "updates", true],
				["claude-opus-5-5", "updates", true],
				["claude-sonnet-5-5", "updates", true],
				["claude-opus-4-7", "summarized", false],
			]);
		});
	}, 25_000);

	it("keeps an eligible Claude subscription prompt cache warm only while the session remains active and opted in", async () => {
		await runCoreRegression(
			`${agentTests}/settings-stream-fn.test.ts`,
			/stops Anthropic cache touches immediately and ignores responses from before the opt-out$/,
		);
		await runCoreRegression(
			`${aiTests}/anthropic-cache-keepalive.test.ts`,
			/(touches the record of a request the server keeps alive|stops renewing once the session has been idle for an hour|turns keepalive off when the touch route refuses the login)$/,
			3,
		);
	}, 25_000);

	it("keeps default local discovery failures silent and bypasses cooldown on explicit refreshes", async () => {
		await runCoreRegression(
			`${agentTests}/model-discovery.test.ts`,
			/(implicit local probes share an in-flight reservation and retry after the offline cooldown|an explicit targeted refresh bypasses the implicit local cooldown and clears it on recovery|an explicit catalog refresh rediscovers a local server before the offline cooldown ends|warns with the env var only when an env-redirected implicit endpoint fails discovery)$/,
			4,
		);
	}, 20_000);

	it("runs completion by the configured role and tries its retry chain if that model fails", async () => {
		await runCoreRegression(
			`${agentTests}/eval/completion-bridge.test.ts`,
			/(resolves the configured first available model and calls completeSimple with that model|tries the role's chain entry after the role model's completeSimple rejects|matches a model-keyed fallback chain at the effort the role configures)$/,
			3,
		);
		await runCoreRegression(`${agentTests}/model-resolver.test.ts`, /task with roles .*?,.*\}$/, 2);
	}, 25_000);

	it("picks up newly served models after the discovery cache ages out for configured and extension providers", async () => {
		await runCoreRegression(
			`${agentTests}/model-discovery.test.ts`,
			/refreshIfStale (picks up models another process discovered once the catalog is a TTL old|refetches a configured discovery provider once its catalog is past the TTL)$/,
			2,
		);
		await runCoreRegression(
			`${agentTests}/model-registry-runtime-provider.test.ts`,
			/refreshRuntimeProviders refetches an extension catalog once it is past the TTL$/,
		);
	}, 25_000);
});
