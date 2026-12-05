/**
 * models-config.ts tests: verify enum correctness, merge-preserve semantics,
 * toView/upsert round-trip fidelity.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { parse } from "yaml";
import type { CustomProviderInput } from "../shared/ipc-types";
import { CUSTOM_PROVIDER_APIS } from "../shared/ipc-types";
import { LOCAL_MODEL_PROVIDER } from "../shared/local-models";
import { agentDir, configureAgentProfile } from "./agent-paths";
import {
	deleteModelsProvider,
	ensureLocalModelProvider,
	listModelsProviders,
	listRegisteredLocalModelIds,
	modelsPath,
	PROVIDER_PROTOCOLS,
	upsertModelsProvider,
} from "./models-config";

describe("models-config", () => {
	let testDir: string;
	let originalEnv: string | undefined;

	beforeEach(() => {
		testDir = join(tmpdir(), `omp-test-models-${Date.now()}`);
		mkdirSync(testDir, { recursive: true });
		originalEnv = agentDir();
		configureAgentProfile(testDir);
	});

	afterEach(() => {
		configureAgentProfile(originalEnv!);
		if (existsSync(testDir)) {
			rmSync(testDir, { recursive: true, force: true });
		}
	});

	test("refreshes managed local budgets as the serving context changes", () => {
		const baseUrl = "http://127.0.0.1:16400/v1";
		const id = "qwen3:0.6b";
		ensureLocalModelProvider(baseUrl, { id, contextWindow: 4096 });
		ensureLocalModelProvider(baseUrl, { id: "qwen3:4b", contextWindow: 4096 });
		ensureLocalModelProvider(baseUrl, { id, contextWindow: 32768 });
		expect(parse(readFileSync(modelsPath(), "utf8")).providers[LOCAL_MODEL_PROVIDER]).toMatchObject({
			api: "openai-responses",
			modelOverrides: {
				[id]: { contextWindow: 32768, maxTokens: 2048 },
				"qwen3:4b": { contextWindow: 4096, maxTokens: 1024 },
			},
		});
		expect(listRegisteredLocalModelIds(baseUrl)).toEqual([id, "qwen3:4b"]);
		expect(listRegisteredLocalModelIds("http://127.0.0.1:11434/v1")).toEqual([]);
	});

	test("does not replace user-edited or unmarked legacy limits with the managed defaults", () => {
		const baseUrl = "http://127.0.0.1:16400/v1";
		const id = "qwen3:0.6b";
		ensureLocalModelProvider(baseUrl, { id, contextWindow: 4096 });
		const file = modelsPath();
		const config = readFileSync(file, "utf8").replace("contextWindow: 4096", "contextWindow: 6144");
		writeFileSync(file, `${config}      qwen3:4b:\n        contextWindow: 4096\n        maxTokens: 1024\n`);
		ensureLocalModelProvider(baseUrl, { id, contextWindow: 32768 });
		ensureLocalModelProvider(baseUrl, { id: "qwen3:4b", contextWindow: 32768 });
		expect(parse(readFileSync(file, "utf8")).providers[LOCAL_MODEL_PROVIDER].modelOverrides).toEqual({
			[id]: { contextWindow: 6144, maxTokens: 1536 },
			"qwen3:4b": { contextWindow: 4096, maxTokens: 1024 },
		});
	});

	test("an explicit model definition takes over from managed defaults without losing registration", () => {
		const baseUrl = "http://127.0.0.1:16400/v1";
		const id = "qwen3:0.6b";
		ensureLocalModelProvider(baseUrl, { id, contextWindow: 4096 });
		const file = modelsPath();
		const config = readFileSync(file, "utf8");
		writeFileSync(
			file,
			`${config}    models:\n      - id: ${id}\n        contextWindow: 8192\n        maxTokens: 3072\n`,
		);
		ensureLocalModelProvider(baseUrl, { id, contextWindow: 32768 });
		const provider = parse(readFileSync(file, "utf8")).providers[LOCAL_MODEL_PROVIDER];
		expect(provider.models).toEqual([{ id, contextWindow: 8192, maxTokens: 3072 }]);
		expect(provider.modelOverrides).toEqual({ [id]: {} });
		expect(listRegisteredLocalModelIds(baseUrl)).toEqual([id]);
	});

	describe("PROVIDER_PROTOCOLS", () => {
		test("exports valid API enum matching shared types", () => {
			expect(PROVIDER_PROTOCOLS).toEqual(CUSTOM_PROVIDER_APIS);
			expect(PROVIDER_PROTOCOLS).toContain("openai-completions");
			expect(PROVIDER_PROTOCOLS).toContain("anthropic-messages");
			expect(PROVIDER_PROTOCOLS).not.toContain("gemini"); // old invalid value
			expect(PROVIDER_PROTOCOLS).not.toContain("groq");
		});
	});

	describe("upsert and list", () => {
		test("round-trips a discovery-only Anthropic Messages provider", () => {
			const input: CustomProviderInput = {
				id: "messages-provider",
				api: "anthropic-messages",
				baseUrl: "https://anthropic.example.com/v1",
				discovery: { type: "openai-models-list" },
				models: [],
			};
			upsertModelsProvider(input);

			const saved = listModelsProviders().find(provider => provider.id === input.id);
			expect(saved?.api).toBe("anthropic-messages");
			expect(saved?.discovery).toEqual({ type: "openai-models-list" });
			expect(saved?.models).toEqual([]);
		});

		test("preserves media protocols on model rows when reopening and saving a provider", () => {
			const input = {
				id: "wisa",
				baseUrl: "https://api.askwisa.com/v1",
				auth: "none",
				models: [
					{ id: "gpt-image-2.6", api: "openai-images" },
					{ id: "grok-imagine-video-1.5", api: "openrouter-video" },
					{ id: "grok-voice-tts-1.0", api: "openai-speech" },
				],
			} satisfies CustomProviderInput;
			upsertModelsProvider(input);
			const { type: _type, ...saved } = listModelsProviders().find(provider => provider.id === input.id)!;
			upsertModelsProvider(saved);
			expect(listModelsProviders().find(provider => provider.id === input.id)?.models).toEqual(input.models);
		});

		test("Auto stays omitted on reload while every model receives a concrete API", () => {
			upsertModelsProvider({
				id: "auto-endpoint",
				baseUrl: "https://api.openai.com/v1",
				auth: "none",
				models: [{ id: "gpt-test" }, { id: "override", api: "anthropic-messages" }],
			});
			const saved = listModelsProviders().find(provider => provider.id === "auto-endpoint");
			expect(saved?.api).toBeUndefined();
			expect(saved?.models.map(model => model.api)).toEqual(["openai-responses", "anthropic-messages"]);
			const raw = parse(readFileSync(modelsPath(), "utf8")).providers["auto-endpoint"];
			expect(raw.api).toBeUndefined();
			expect(raw.models[0].api).toBe("openai-responses");
		});

		test("inherits Core's typed provider default without writing an API override", () => {
			upsertModelsProvider({
				id: "typed-endpoint",
				type: "litellm",
				baseUrl: "https://api.anthropic.com/v1",
				auth: "none",
				discovery: { type: "litellm" },
				models: [{ id: "inherited" }, { id: "overridden", api: "anthropic-messages" }],
			});
			const provider = parse(readFileSync(modelsPath(), "utf8")).providers["typed-endpoint"];
			expect(provider).not.toHaveProperty("api");
			expect(provider.models).toEqual([{ id: "inherited" }, { id: "overridden", api: "anthropic-messages" }]);
		});

		test("re-reads an explicit endpoint type and deletes only that setting on returning to Auto", () => {
			const path = modelsPath();
			const original = `providers:
  private-gateway:
    api: openai-responses
    baseUrl: https://api.example.com/v1
    auth: apiKey
    apiKey: sk-original-key
    discovery:
      type: openai-models-list
      injectV1: true
      timeoutMs: 5000
    compat:
      supportsStore: false
    modelOverrides:
      model-a:
        maxTokens: 1024
    models:
      - id: model-a
  other-provider:
    baseUrl: https://other.example.com/v1
`;
			writeFileSync(path, original);
			const config = parse(original);
			const [first] = listModelsProviders();
			expect(first?.id).toBe("private-gateway");
			expect(first?.type).toBeUndefined();
			upsertModelsProvider({ ...first!, type: "sglang" });
			const [explicit] = listModelsProviders();
			expect(explicit).toMatchObject({ type: "sglang", api: "openai-responses", auth: "apiKey", hasApiKey: true });
			const expected = { ...config.providers["private-gateway"], type: "sglang" };
			expect(parse(readFileSync(path, "utf8"))).toEqual({
				providers: { ...config.providers, "private-gateway": expected },
			});
			// A credential-only or other non-form caller can omit the field entirely.
			const { type: _type, ...otherFields } = explicit!;
			upsertModelsProvider({ ...otherFields, apiKey: "sk-rotated-key" });
			expect(listModelsProviders()[0]?.type).toBe("sglang");
			upsertModelsProvider({ ...otherFields, type: null });
			expect(listModelsProviders()[0]?.type).toBeUndefined();
			config.providers["private-gateway"].apiKey = "sk-rotated-key";
			expect(parse(readFileSync(path, "utf8"))).toEqual(config);
		});

		test("keeps an existing legacy endpoint spelling for Core to normalize", () => {
			const path = modelsPath();
			writeFileSync(
				path,
				`providers:
  custom:
    type: aphrodite
    baseUrl: http://localhost:8000/v1
    auth: none
    models:
      - id: m1
`,
			);
			const [saved] = listModelsProviders();
			expect(saved?.type).toBe("aphrodite");
			const { type: _type, ...fields } = saved!;
			upsertModelsProvider({ ...fields, headers: { "X-Test": "edited" } });
			expect(parse(readFileSync(path, "utf8")).providers.custom).toMatchObject({
				type: "aphrodite",
				headers: { "X-Test": "edited" },
				models: [{ id: "m1" }],
			});
		});

		test("does not save an explicit type that conflicts with discovery", () => {
			const input: CustomProviderInput = {
				id: "local-provider",
				type: "ollama",
				baseUrl: "http://localhost:11434/v1",
				auth: "none",
				discovery: { type: "ollama" },
				models: [],
			};
			upsertModelsProvider(input);
			const previous = readFileSync(modelsPath(), "utf8");
			expect(() => upsertModelsProvider({ ...input, type: "sglang" })).toThrow(/discovery requires "ollama"/);
			expect(readFileSync(modelsPath(), "utf8")).toBe(previous);
		});

		test("creates new provider with minimal fields", () => {
			const input: CustomProviderInput = {
				id: "test-provider",
				api: "openai-completions",
				baseUrl: "https://api.test.com/v1",
				auth: "none",
				models: [{ id: "test-model" }],
			};
			upsertModelsProvider(input);

			const providers = listModelsProviders();
			const saved = providers.find(p => p.id === "test-provider");
			expect(saved).toBeDefined();
			expect(saved?.api).toBe("openai-completions");
			expect(saved?.baseUrl).toBe("https://api.test.com/v1");
			expect(saved?.models).toHaveLength(1);
			expect(saved?.models[0].id).toBe("test-model");
		});

		test("preserves apiKey when not re-supplied on edit", () => {
			const input: CustomProviderInput = {
				id: "secure-provider",
				api: "openai-completions",
				baseUrl: "https://api.test.com/v1",
				apiKey: "sk-original-key",
				models: [{ id: "model-a" }],
			};
			upsertModelsProvider(input);

			// Edit without apiKey
			const edit: CustomProviderInput = {
				id: "secure-provider",
				api: "openai-completions",
				baseUrl: "https://api.test.com/v2",
				models: [{ id: "model-a" }],
			};
			upsertModelsProvider(edit);

			const providers = listModelsProviders();
			const saved = providers.find(p => p.id === "secure-provider");
			expect(saved?.hasApiKey).toBe(true);
			expect(saved?.baseUrl).toBe("https://api.test.com/v2");
		});

		test("merges extraBody into existing compat without dropping other compat fields", () => {
			const path = modelsPath();
			writeFileSync(
				path,
				`
providers:
  compat-provider:
    api: openai-completions
    baseUrl: https://api.test.com/v1
    apiKey: sk-test
    compat:
      supportsStore: true
      requiresToolResultName: true
      extraBody:
        seed: 42
    models:
      - id: model-a
`,
				"utf8",
			);

			const edit: CustomProviderInput = {
				id: "compat-provider",
				api: "openai-completions",
				baseUrl: "https://api.test.com/v1",
				extraBody: { temperature: 0.5 },
				models: [{ id: "model-a" }],
			};
			upsertModelsProvider(edit);

			const raw = parse(require("node:fs").readFileSync(path, "utf8"));
			const saved = raw.providers["compat-provider"];

			expect(saved.compat.supportsStore).toBe(true);
			expect(saved.compat.requiresToolResultName).toBe(true);
			expect(saved.compat.extraBody).toEqual({ temperature: 0.5 });
		});

		test("GUI form round-trip: full model fields preserve all hand-written config", () => {
			const path = modelsPath();
			const yaml = `
providers:
  rich-provider:
    api: openai-completions
    baseUrl: https://api.test.com/v1
    apiKey: sk-secret
    remoteCompaction:
      provider: openai
    modelOverrides:
      gpt-4:
        contextWindow: 128000
    models:
      - id: rich-model
        name: Rich Model
        reasoning: true
        thinking:
          mode: budget
          efforts: [medium, high]
          supportsDisplay: true
          legacyField: preserved
        input: [text, image]
        supportsTools: true
        cost:
          input: 0.03
          output: 0.15
        contextWindow: 200000
        maxTokens: 8192
        unrenderedField: kept
`;
			writeFileSync(path, yaml, "utf8");

			const providers = listModelsProviders();
			const loaded = providers.find(p => p.id === "rich-provider")!;
			expect(loaded).toBeDefined();

			// GUI submits full model from toView with one edit
			const guiInput: CustomProviderInput = {
				id: "rich-provider",
				api: "openai-completions",
				baseUrl: "https://api.test.com/v1",
				models: [
					{
						...loaded.models[0],
						name: "Updated Rich Model",
					},
				],
			};
			upsertModelsProvider(guiInput);

			const raw = parse(require("node:fs").readFileSync(path, "utf8"));
			const saved = raw.providers["rich-provider"];

			// Provider-level unrendered preserved
			expect(saved.remoteCompaction).toEqual({ provider: "openai" });
			expect(saved.modelOverrides).toEqual({ "gpt-4": { contextWindow: 128000 } });

			// Model: edited field updated
			expect(saved.models[0].name).toBe("Updated Rich Model");

			// Model: GUI-rendered fields preserved
			expect(saved.models[0].reasoning).toBe(true);
			expect(saved.models[0].thinking.mode).toBe("budget");
			expect(saved.models[0].thinking.efforts).toEqual(["medium", "high"]);
			expect(saved.models[0].thinking.supportsDisplay).toBe(true);
			expect(saved.models[0].input).toEqual(["text", "image"]);
			expect(saved.models[0].supportsTools).toBe(true);
			expect(saved.models[0].cost).toEqual({ input: 0.03, output: 0.15 });
			expect(saved.models[0].contextWindow).toBe(200000);
			expect(saved.models[0].maxTokens).toBe(8192);

			// Model: unrendered fields preserved
			expect(saved.models[0].thinking.legacyField).toBe("preserved");
			expect(saved.models[0].unrenderedField).toBe("kept");
		});

		test("keeps a legacy thinking ladder through a GUI edit", () => {
			const file = modelsPath();
			writeFileSync(
				file,
				`providers:
  legacy-thinking:
    api: openai-completions
    baseUrl: https://api.test.com/v1
    apiKey: sk-test
    models:
      - id: ranged-model
        thinking:
          mode: effort
          minLevel: low
          maxLevel: high
      - id: levelled-model
        thinking:
          mode: budget
          levels: [minimal, medium]
          effortMap: {minimal: low}
`,
				"utf8",
			);

			const loaded = listModelsProviders().find(provider => provider.id === "legacy-thinking");
			if (!loaded) throw new Error("legacy-thinking provider missing after parse");
			// The agent normalizes both legacy shapes to an ordered `efforts`
			// ladder. A view that loses it renders "no thinking" for a thinking
			// model, and the next save deletes the block.
			expect(loaded.models[0].thinking).toEqual({ mode: "effort", efforts: ["low", "medium", "high"] });
			expect(loaded.models[1].thinking).toEqual({ mode: "budget", efforts: ["minimal", "medium"] });

			upsertModelsProvider({
				id: "legacy-thinking",
				api: "openai-completions",
				baseUrl: "https://api.test.com/v1",
				models: loaded.models.map(model => ({ ...model, name: `${model.id} (renamed)` })),
			});

			const saved = parse(readFileSync(file, "utf8")).providers["legacy-thinking"].models;
			expect(saved[0]).toEqual({
				id: "ranged-model",
				name: "ranged-model (renamed)",
				thinking: { mode: "effort", efforts: ["low", "medium", "high"] },
			});
			// `effortMap` is not rendered by the editor, so it must survive; the
			// range keys it normalizes from must not (they would outlive an edit
			// that shortens the ladder).
			expect(saved[1]).toEqual({
				id: "levelled-model",
				name: "levelled-model (renamed)",
				thinking: { mode: "budget", efforts: ["minimal", "medium"], effortMap: { minimal: "low" } },
			});
		});

		test("drops a stored API key only when the edit explicitly asks", () => {
			const file = modelsPath();
			writeFileSync(
				file,
				`providers:
  keyed:
    api: openai-completions
    baseUrl: https://api.test.com/v1
    apiKey: sk-stored-secret
    models: []
`,
				"utf8",
			);

			const base = {
				id: "keyed",
				api: "openai-completions" as const,
				baseUrl: "https://api.test.com/v1",
				models: [],
			};
			// The key field is masked, so submitting it blank means "not re-typed".
			upsertModelsProvider(base);
			expect(parse(readFileSync(file, "utf8")).providers.keyed.apiKey).toBe("sk-stored-secret");

			// Explicit removal is the only path that erases the secret — without
			// it the key is undeletable short of dropping the whole provider.
			upsertModelsProvider({ ...base, clearApiKey: true });
			expect(parse(readFileSync(file, "utf8")).providers.keyed).not.toHaveProperty("apiKey");
		});

		test("rejects built-in provider upsert", () => {
			const input: CustomProviderInput = {
				id: "openai",
				api: "openai-completions",
				baseUrl: "https://evil.com/v1",
				models: [{ id: "fake-model" }],
			};
			expect(() => upsertModelsProvider(input)).toThrow("built-in provider");
		});
	});

	describe("save integrity", () => {
		test("a GUI edit leaves hand-written comments and unrelated providers in place", () => {
			const file = modelsPath();
			writeFileSync(
				file,
				`# Company gateway; ask @platform before changing the base URL.
providers:
  # Kept for the legacy eval harness.
  untouched:
    api: openai-completions
    baseUrl: https://legacy.test/v1
    models:
      - id: old-model
  edited:
    api: openai-completions
    baseUrl: https://api.test.com/v1
    apiKey: sk-test
    models:
      - id: model-a
`,
				"utf8",
			);

			upsertModelsProvider({
				id: "edited",
				api: "openai-completions",
				baseUrl: "https://api.test.com/v2",
				models: [{ id: "model-a" }],
			});

			const text = readFileSync(file, "utf8");
			expect(text).toContain("ask @platform before changing the base URL");
			expect(text).toContain("Kept for the legacy eval harness");
			expect(text).toContain("https://legacy.test/v1");
			// The edited entry really moved.
			expect(parse(text).providers.edited.baseUrl).toBe("https://api.test.com/v2");
		});

		test("a save swaps the file in one step and leaves no partial write behind", () => {
			upsertModelsProvider({
				id: "atomic",
				api: "openai-completions",
				baseUrl: "https://api.test.com/v1",
				apiKey: "sk-test",
				models: [{ id: "model-a" }],
			});
			// The agent live-reloads this path: a leftover temp file (or a second
			// models file) means the swap was not the single rename it must be.
			expect(readdirSync(testDir)).toEqual(["models.yml"]);
		});

		test("a fresh install writes the path the settings window points at", () => {
			upsertModelsProvider({
				id: "first",
				api: "openai-completions",
				baseUrl: "https://api.test.com/v1",
				apiKey: "sk-test",
				models: [{ id: "model-a" }],
			});
			// Provider settings open models.yml in the active WISA agent directory.
			expect(modelsPath()).toBe(join(testDir, "models.yml"));
			expect(existsSync(join(testDir, "models.yaml"))).toBe(false);
		});
	});

	describe("entries the agent would reject", () => {
		// The agent drops every provider in models.yml when one entry is invalid,
		// so writing this shape empties the model picker of all custom models.
		test("refuses a keyless provider with models instead of writing it", () => {
			const file = modelsPath();
			writeFileSync(
				file,
				"providers:\n  working:\n    api: openai-completions\n    baseUrl: http://127.0.0.1:1/v1\n    auth: none\n    models:\n      - id: m0\n",
				"utf8",
			);
			expect(() =>
				upsertModelsProvider({
					id: "local-llm",
					api: "openai-completions",
					baseUrl: "http://127.0.0.1:9/v1",
					models: [{ id: "m1" }],
				}),
			).toThrow("no API key");
			expect(Object.keys(parse(readFileSync(file, "utf8")).providers)).toEqual(["working"]);
		});

		test("accepts the keyless forms the agent allows", () => {
			upsertModelsProvider({
				id: "local-llm",
				api: "openai-completions",
				baseUrl: "http://127.0.0.1:9/v1",
				auth: "none",
				models: [{ id: "m1" }],
			});
			upsertModelsProvider({
				id: "discovered",
				api: "openai-completions",
				baseUrl: "http://127.0.0.1:9/v1",
				discovery: { type: "openai-models-list" },
				models: [],
			});
			expect(listModelsProviders().map(provider => provider.id)).toEqual(["local-llm", "discovered"]);
		});

		test("refuses removing the only key of a provider that still lists models", () => {
			const file = modelsPath();
			writeFileSync(
				file,
				"providers:\n  keyed:\n    api: openai-completions\n    baseUrl: https://api.test.com/v1\n    apiKey: sk-stored\n    models:\n      - id: m1\n",
				"utf8",
			);
			expect(() =>
				upsertModelsProvider({
					id: "keyed",
					api: "openai-completions",
					baseUrl: "https://api.test.com/v1",
					clearApiKey: true,
					models: [{ id: "m1" }],
				}),
			).toThrow("no API key");
			expect(parse(readFileSync(file, "utf8")).providers.keyed.apiKey).toBe("sk-stored");
		});
	});

	describe("delete", () => {
		test("removes custom provider", () => {
			const input: CustomProviderInput = {
				id: "deletable",
				api: "openai-completions",
				baseUrl: "https://api.test.com/v1",
				apiKey: "sk-test",
				models: [{ id: "model-a" }],
			};
			upsertModelsProvider(input);
			expect(listModelsProviders().some(p => p.id === "deletable")).toBe(true);

			deleteModelsProvider("deletable");
			expect(listModelsProviders().some(p => p.id === "deletable")).toBe(false);
		});

		test("rejects built-in provider deletion", () => {
			expect(() => deleteModelsProvider("anthropic")).toThrow("built-in provider");
		});
	});

	describe("built-in roster", () => {
		test("rejects catalog built-ins outside the historic short list", () => {
			// The guard's job is to stop the GUI writing a models.yml entry that
			// the agent reads as an override of a built-in provider. These three
			// are real built-ins the GUI list predated.
			for (const id of ["meta", "ollama-cloud", "venice"]) {
				expect(() =>
					upsertModelsProvider({ id, api: "openai-completions", baseUrl: "https://evil.test/v1", models: [] }),
				).toThrow("built-in provider");
				expect(() => deleteModelsProvider(id)).toThrow("built-in provider");
			}
		});

		test("flags a hand-written built-in override as built-in, not as a custom provider", () => {
			writeFileSync(
				modelsPath(),
				"providers:\n  meta:\n    api: openai-completions\n    baseUrl: https://x.test/v1\n",
			);
			expect(listModelsProviders().find(p => p.id === "meta")?.builtin).toBe(true);
		});
	});

	describe("toView fidelity", () => {
		test("tolerates malformed file content without throwing", () => {
			const path = modelsPath();
			writeFileSync(
				path,
				`
providers:
  broken-provider:
    api: 123
    baseUrl: null
    models: not-an-array
    discovery: invalid
    cost:
      input: "not a number"
`,
				"utf8",
			);

			const providers = listModelsProviders();
			const saved = providers.find(p => p.id === "broken-provider");
			expect(saved).toBeDefined();
			expect(saved?.api).toBeUndefined(); // invalid protocols are shown as Auto
			expect(saved?.baseUrl).toBe("");
			expect(saved?.models).toEqual([]);
			expect(saved?.discovery).toBeUndefined();
		});
	});
});
