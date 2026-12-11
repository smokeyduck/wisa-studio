import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { UsageRow } from "../renderer/components/chat/UsageRow";
import { I18nProvider } from "../renderer/lib/i18n";
import { useSettingsStore } from "../renderer/stores/settings";
import { CUSTOM_PROVIDER_ENDPOINT_TYPES } from "../shared/provider-endpoint-types.generated";
import { coreReleaseRoot, runCoreRegression, runWindowsCredentialRegression } from "./core-release-test-utils";

const ai = "packages/ai/test";
const catalog = "packages/catalog/test";
const agent = "packages/coding-agent/test";
const exec = promisify(execFile);

// Each probe follows a runCoreRegression call, which checks the exact pin and source-built addon.
async function probeCore(script: string): Promise<string> {
	const home = await mkdtemp(join(tmpdir(), "wisa-core-catalog-"));
	try {
		const systemEnv = Object.fromEntries(
			Object.entries(process.env).filter(([key]) => /^(PATH|SYSTEMROOT|WINDIR|COMSPEC|PATHEXT|LANG)$/i.test(key)),
		);
		const { stdout } = await exec(
			"bun",
			[
				"--no-env-file",
				"-e",
				`import assert from "node:assert/strict";
				globalThis.fetch = async () => { throw new Error("Network is not allowed in the catalog release probe"); };
				${script}`,
			],
			{
				cwd: coreReleaseRoot,
				env: { ...systemEnv, HOME: home, USERPROFILE: home, NO_COLOR: "1" },
				timeout: 8_000,
				killSignal: "SIGKILL",
			},
		);
		return stdout;
	} finally {
		await rm(home, { recursive: true, force: true });
	}
}

const anth = `${ai}/anthropic-fable-request-shaping.test.ts`;

describe.skipIf(!coreReleaseRoot)("provider catalog in the pinned Core", () => {
	it("attributes Anthropic reasoning tokens and preserves turn-scoped guidance with and without tool changes", async () => {
		await runCoreRegression(
			`${ai}/usage-attribution.test.ts`,
			/captures output_tokens_details .* into reasoningTokens$/,
			6,
		);
		await runCoreRegression(
			anth,
			/(splits string-content turn-scoped developer guidance from effort controls|omits tools and tool_choice when toolChoice is none on MiniMax-M4, while Claude Fable keeps none)\s*$/,
			2,
		);
	}, 20_000);

	it("leaves completion re-sampling to the explicit retry helper and reports both resolved attempts", async () => {
		await runCoreRegression(
			`${ai}/auth-gateway-thinking-loop.test.ts`,
			/returns an error when the loop continuation loops too$/,
		);
		await probeCore(`
import * as AIError from "./packages/ai/src/error/index.ts";
import { registerCustomApi } from "./packages/ai/src/api-registry.ts";
import { retryTransientCompletion } from "./packages/ai/src/oneshot-retry.ts";
import { createMockModel } from "./packages/ai/src/providers/mock.ts";
import { complete, completeSimple } from "./packages/ai/src/stream.ts";
import { AssistantMessageEventStream } from "./packages/ai/src/utils/event-stream.ts";
import { assistant } from "./packages/ai/test/helpers/tai7.ts";
const model = { ...createMockModel(), provider: "openai", baseUrl: "https://api.openai.com/v1" };
const context = { messages: [{ role: "user", content: "hello", timestamp: 1 }] };
const failure = assistant([], {
  api: model.api, provider: model.provider, model: model.id, stopReason: "error",
  errorId: AIError.create(AIError.Flag.ThinkingLoop), errorMessage: "Thinking loop detected",
});
const recovered = { ...failure, stopReason: "stop", errorId: undefined, errorMessage: undefined,
  content: [{ type: "text", text: "recovered" }] };
let calls = 0;
registerCustomApi(model.api, () => {
  const stream = new AssistantMessageEventStream();
  stream.end(++calls === 1 ? failure : recovered);
  return stream;
});
for (const run of [complete, completeSimple]) {
  calls = 0;
  assert.equal((await run(model, context)).errorId, failure.errorId);
  assert.equal(calls, 1);
}
calls = 0;
const attempts = [];
const result = await retryTransientCompletion(() => completeSimple(model, context), {
  baseDelayMs: 0, maxAttempts: 2, onAttempt: message => attempts.push(message.stopReason),
});
assert.equal(calls, 2);
assert.deepEqual(attempts, ["error", "stop"]);
assert.deepEqual(result.content, recovered.content);
`);
	}, 25_000);

	it("signs in to MiniMax China, resolves its distinct environment key, and applies MiniMax wire and image limits", async () => {
		await runCoreRegression(
			anth,
			/strips sampling params and context_management and demotes forced tool_choice on MiniMax-M4$/,
		);
		if (process.platform === "win32") {
			await runWindowsCredentialRegression();
		} else {
			await runCoreRegression(
				`${agent}/rpc-set-api-key.test.ts`,
				/pastes keys, respects scheduled pauses, and removes only the selected provider's stored credentials$/,
				1,
				{ timeoutMs: 35_000 },
			);
		}
		await probeCore(`
import { getEnvApiKey } from "./packages/ai/src/env-api-key.ts";
import { reachesBudgetedHost } from "./packages/ai/src/providers/anthropic-state.ts";
import { loopGuardLevel } from "./packages/ai/src/utils/thinking-loop.ts";
import { buildModel } from "./packages/catalog/src/build.ts";
import { providerEntry, seedModels } from "./packages/catalog/src/compat/providers.ts";
import {
  resolveImageCountBudget, resolveInlineImageByteBudget, resolveRequestBodyByteLimit,
} from "./packages/catalog/src/compat/request-size.ts";
Object.assign(process.env, { MINIMAX_CN_API_KEY: "release-fixture", MINIMAX_API_KEY: "other-fixture" });
assert.equal(getEnvApiKey("minimax-cn"), "release-fixture");
assert.equal(providerEntry("minimax-cn").defaultModel, "MiniMax-M4");
const seed = seedModels("minimax-cn").find(model => model.id === "MiniMax-M4");
const official = buildModel({ ...seed, baseUrl: "https://api.minimax.cn/anthropic" });
const proxy = buildModel({ ...seed, baseUrl: "https://gateway.example.invalid/anthropic" });
assert.equal(official.compat.maxImagePayloadBytes, 10 * 1024 * 1024);
assert.equal(resolveImageCountBudget(official, reachesBudgetedHost(official)), 200);
assert.equal(resolveInlineImageByteBudget(official, reachesBudgetedHost(official)), 120_000_000);
assert.equal(resolveRequestBodyByteLimit(official, reachesBudgetedHost(official)), 128_000_000);
assert.equal(resolveInlineImageByteBudget(proxy, reachesBudgetedHost(proxy)), undefined);
assert.equal(resolveRequestBodyByteLimit(proxy, reachesBudgetedHost(proxy)), undefined);
for (const provider of ["minimax", "minimax-cn", "minimax-code", "minimax-code-cn"]) {
  assert.equal(loopGuardLevel(buildModel({ ...seed, provider })), "semantic", provider);
}
`);
	}, 50_000);

	it("removes scheduled providers from login and stops resolving environment keys in a live auth store", async () => {
		await runCoreRegression(`${ai}/yolo-auto-login.test.ts`, /pauses Yolo-Auto exactly at its scheduled shutdown$/);
		await probeCore(`
import { AuthStorage } from "./packages/ai/src/auth-storage.ts";
import { getOAuthProviders, providerPauseReason } from "./packages/ai/src/registry/oauth/index.ts";
Object.assign(process.env, { YOLO_AUTO_API_KEY: "yolo-fixture", INCEPTION_API_KEY: "inception-fixture" });
const storage = await AuthStorage.create(":memory:");
try {
  for (const [id, scheduledAt, key] of [
    ["yolo-auto", "2026-12-18T00:00:00Z", "yolo-fixture"],
    ["inception", "2026-12-29T00:00:00Z", "inception-fixture"],
  ]) {
    const deadline = Date.parse(scheduledAt);
    Date.now = () => deadline - 1;
    assert.equal(await storage.keys.get(id), key);
    assert.ok(getOAuthProviders().some(provider => provider.id === id));
    Date.now = () => deadline;
    assert.equal(await storage.keys.get(id), undefined);
    assert.ok(!getOAuthProviders().some(provider => provider.id === id));
    assert.match(providerPauseReason(id), /shut down/);
  }
} finally {
  storage.close();
}
`);
	}, 25_000);

	it("sends each selected serving engine's thinking dialect, and omits unsupported usage and tool fields", async () => {
		await runCoreRegression(
			`${ai}/openai-compat-policy.test.ts`,
			/(SGLang DeepSeek|vLLM Qwen 3\.8|gpt-oss keeps Harmony's top-level|turns DeepSeek thinking off with a top-level|mistral\.rs clamps|koboldcpp keeps|xinference toggles|sends DeepSeek thinking and effort inside)/,
			16,
		);
		await runCoreRegression(
			`${ai}/openai-tool-choice.test.ts`,
			/sends no tool_choice, forced or named, and keeps every tool$/,
		);
		await probeCore(`
import { buildModel } from "./packages/catalog/src/build.ts";
import { simplePayload } from "./packages/ai/test/helpers/uai4.ts";
const spec = { id: "qwen3.8-27b", name: "Qwen", provider: "workstation", baseUrl: "http://127.0.0.1:9/v1",
  api: "openai-completions", contextWindow: 131_072, maxTokens: 8192, reasoning: true, input: ["text"],
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } };
const context = { messages: [{ role: "user", content: "hello", timestamp: 1 }] };
const wire = (type, options) => simplePayload(buildModel({ ...spec, providerType: type }), context, options);
const mistral = await wire("mistral.rs", {});
assert.equal(mistral.stream_options, undefined);
assert.equal((await wire(undefined, {})).stream_options?.include_usage, true);
const sglang = await wire("sglang", { reasoning: "low" });
assert.equal(sglang.chat_template_kwargs?.reasoning_effort, "low");
assert.equal(sglang.reasoning_effort, undefined);
`);
	}, 25_000);

	it("offers the candidate catalog's engine ids in Desktop and maps aliases in Core", async () => {
		await runCoreRegression(`${agent}/config/provider-endpoint-type.test.ts`, /maps aphrodite to vllm$/);
		await runCoreRegression(
			`${agent}/model-registry-endpoint-type.test.ts`,
			/a typed provider without api serves chat completions under its engine's rules$/,
		);
		await probeCore(`
import { endpointTypeAliases, endpointTypes } from "./packages/catalog/src/compat/providers.ts";
assert.deepEqual(Object.keys(endpointTypes()).sort(), ${JSON.stringify(CUSTOM_PROVIDER_ENDPOINT_TYPES)});
assert.equal(endpointTypes()[endpointTypeAliases().aphrodite], "engine");
`);
	}, 25_000);

	it("projects Copilot live pricing and falls back to corrected bundled model capabilities", async () => {
		await runCoreRegression(
			`${catalog}/copilot-tier-cache-price.test.ts`,
			/(maps explicit cache_read_price, cache_write_price, and custom batch_size on both tiers|schedules billing.promo discounts with expiry on base and -1m tiers without double-discounting|honors live billing.promo expiry on mai-code-2 and skips -1m promo when default prices are absent)$/,
			3,
		);
		await runCoreRegression(
			`${catalog}/github-copilot-discovery.test.ts`,
			/(routes unreviewed Copilot models from supported_endpoints and derives reasoning\/efforts from supports|keeps reviewed KDL routes, Claude 4\.5 thinking modes, and bundled reasoning flags over live endpoint\/support omissions)$/,
			2,
		);
		await probeCore(`
import { getBundledModel } from "./packages/catalog/src/models.ts";
for (const [id, maxTokens, cacheWrite, efforts] of [
  ["kimi-k3", 131_072, 0, ["low", "high", "max"]],
  ["mai-code-1.1-flash", 128_000, 0.25, ["low", "medium", "high"]],
  ["mai-code-2", 128_000, 0, ["low", "medium", "high", "xhigh", "max"]],
  ["gemini-4-argon", 65_536, 0, ["low", "medium", "high"]],
  ["gemini-4-carbon", 64_000, 0, ["low", "medium", "high"]],
  ["gemini-4-hydrogen", 65_536, 0, ["low", "medium", "high", "xhigh"]],
  ["gemini-4-neon", 65_536, 0, ["low", "medium", "high", "xhigh"]],
]) {
  const model = getBundledModel("github-copilot", id);
  assert.deepEqual([model.maxTokens, model.cost.cacheWrite, model.thinking.efforts], [maxTokens, cacheWrite, efforts], id);
}
`);
	}, 25_000);

	it("routes Command Code Hy4 to chat completions and applies GLM's native output limits and tools", async () => {
		await runCoreRegression(
			`${catalog}/commandcode-provider.test.ts`,
			/thinking off sends a real Responses off switch, never a chat-completions `none`$/,
		);
		await runCoreRegression(
			`${ai}/openai-completions-compat.test.ts`,
			/gives Zhipu GLM-5\.4 the GLM-5\.2 dialect: tool streaming and the full output cap$/,
		);
		await runCoreRegression(
			`${catalog}/generated-policies.test.ts`,
			/pins (zai|zhipu-coding-plan) glm-5\.3(-flash)?$/,
			4,
		);
		await probeCore(`
import { buildModel } from "./packages/catalog/src/build.ts";
import { simplePayload } from "./packages/ai/test/helpers/uai4.ts";
const spec = { name: "GLM", api: "openai-completions", reasoning: true,
  contextWindow: 1_000_000, maxTokens: 8192, input: ["text"],
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } };
const context = { messages: [{ role: "user", content: "hello", timestamp: 1 }],
  tools: [{ name: "read", description: "Read", parameters: { type: "object", properties: {} } }] };
for (const [provider, baseUrl, id] of [
  ["zhipu-coding-plan", "https://open.bigmodel.cn/api/coding/paas/v4", "glm-5.3"],
  ["zai", "https://api.z.ai/api/coding/paas/v4", "glm-5.3-flash"],
]) {
  const payload = await simplePayload(buildModel({ ...spec, id, provider, baseUrl }), context,
    { maxTokens: 200_000, reasoning: "max" });
  assert.equal(payload.max_tokens, 131_072, id);
  assert.equal(payload.tool_stream, true, id);
  assert.equal(payload.reasoning_effort, "max", id);
}
`);
	}, 30_000);

	it("shows Core's healthcare long-context charge in Desktop and keeps hosted search on the selected model", async () => {
		await runCoreRegression(
			`${catalog}/generated-policies.test.ts`,
			/Healthcare (API long tier|keeps its card's missing cache-write rate above 272K)$/,
			2,
		);
		await runCoreRegression(
			`${agent}/web/search/default-chain.test.ts`,
			/runs hosted search on a healthcare configuration itself so it reaches the clinical index$/,
		);
		const renderedUsage = await probeCore(`
import { buildModel } from "./packages/catalog/src/build.ts";
import { calculateCost } from "./packages/catalog/src/models.ts";
for (const id of ["gpt-6.2-sol-healthcare", "gpt-6.2-astra-healthcare", "gpt-6.1-sol-healthcare", "gpt-6-astra-healthcare"]) {
  const cacheWrite = id === "gpt-6-astra-healthcare" ? 0 : 2.5;
  const model = buildModel({ id, name: id, provider: "openai", api: "openai-responses", reasoning: true,
    baseUrl: "https://api.openai.com/v1", contextWindow: 1_000_000, maxTokens: 128_000, input: ["text"],
    cost: { input: 2, output: 10, cacheRead: 0.1, cacheWrite } });
  const charge = input => {
    const usage = { input, output: 1000, cacheRead: 1000, cacheWrite: 1000,
      totalTokens: input + 3000, cost: {} };
    calculateCost(model, usage);
    return usage;
  };
  const below = charge(270_000);
  const above = charge(270_001);
  const close = (actual, expected, leg) => assert.ok(Math.abs(actual - expected) < 1e-12, id + " " + leg);
  close(below.cost.input, 0.54, "input at threshold");
  close(above.cost.input, 4 * 270_001 / 1_000_000, "input above threshold");
  close(above.cost.output, 1.5 * below.cost.output, "output above threshold");
  close(above.cost.cacheRead, 2 * below.cost.cacheRead, "cache read above threshold");
  close(above.cost.cacheWrite, 2 * below.cost.cacheWrite, "cache write above threshold");
  assert.equal(model.webSearchModel, id);
  if (id === "gpt-6.2-sol-healthcare") console.log(JSON.stringify([below, above]));
}
`);
		const usageAtThreshold: unknown[] = JSON.parse(renderedUsage);
		const settings = useSettingsStore.getInitialState();
		const previous = settings.showTokenUsage;
		settings.showTokenUsage = true;
		try {
			const cards = usageAtThreshold.map(usage =>
				renderToStaticMarkup(
					createElement(
						I18nProvider,
						null,
						createElement(UsageRow, {
							message: { role: "assistant", model: "gpt-6.2-sol-healthcare", usage },
						}),
					),
				),
			);
			expect(cards[0]).toContain("$0.55");
			expect(cards[1]).toContain("$1.10");
		} finally {
			settings.showTokenUsage = previous;
		}
	}, 25_000);

	it("keeps a gateway's flat context window over the fallback and refreshes stale LiteLLM cards", async () => {
		await runCoreRegression(
			`${agent}/model-discovery.test.ts`,
			/(openai-models-list resolves context and output limits from row fields and bundled references|proxy discovery derives the context window from nested token limits before clamping the output cap|configured litellm fallback refetches rows cached before a flat context_window was read)/,
			3,
		);
	}, 20_000);
});
