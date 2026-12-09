import { once } from "node:events";
import { constants } from "node:fs";
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron, type Page } from "playwright";
import { CONTEXT_SETTING_PATHS } from "../src/renderer/lib/context-strategy";
import { en } from "../src/renderer/locales/en";
import { DEFAULT_CATALOGS } from "../src/shared/agent-pack-catalogs";
import {
	LOCAL_MODEL_CHANNELS,
	LOCAL_MODEL_CONTEXT_WINDOW,
	LOCAL_MODEL_PROVIDER,
	type LocalModelSystem,
} from "../src/shared/local-models";
import { appProfilePaths } from "../src/shared/profile-paths";
import type { AgentMessage, RpcCommand, RpcSessionState } from "../src/shared/rpc-types";

const modelId = "qwen3:0.6b";

async function openProviders(page: Page) {
	await page.getByRole("button", { name: /^Commands\b/ }).click();
	const search = page.getByRole("dialog", { name: "Search commands" }).getByRole("textbox");
	await search.fill("providers");
	await search.press("Enter");
	await expect(page.locator("[data-tour=providers]")).toBeVisible();
}

async function openLocalModels(page: Page) {
	await openProviders(page);
	await page
		.locator("[data-tour=providers]")
		.getByRole("button", { name: en["localModels.title"], exact: true })
		.click();
	return page.locator(".omp-local-models");
}

async function close(app: ElectronApplication) {
	if (app.process().exitCode !== null) return;
	const exited = once(app.process(), "exit");
	await app.evaluate(({ app }) => {
		setImmediate(() => app.quit());
	});
	await exited;
}

async function withStudio(
	run: (launch: () => Promise<{ app: ElectronApplication; page: Page }>) => Promise<void>,
	setupMain?: () => void,
	ollamaCache?: string,
) {
	const profile = await mkdtemp(join(tmpdir(), "wisa-local-models-"));
	const { agentDir, userData } = appProfilePaths(profile, false);
	const project = join(profile, "project");
	let app: ElectronApplication | undefined;
	try {
		await Promise.all([mkdir(agentDir, { recursive: true }), mkdir(userData, { recursive: true }), mkdir(project)]);
		if (ollamaCache) {
			// Clone where supported; Ollama can update manifests and prune only its isolated copy.
			await cp(ollamaCache, join(userData, "ollama"), {
				recursive: true,
				mode: constants.COPYFILE_FICLONE,
				verbatimSymlinks: true,
			});
		}
		await Promise.all([
			writeFile(
				join(userData, "prefs.json"),
				JSON.stringify({
					language: "en",
					firstRunComplete: true,
					theme: "system",
					themeName: "system",
					proxyDirect: true,
					networkLookupEnabled: false,
					pluginCatalogsOffered: DEFAULT_CATALOGS.map(({ source }) => source),
					onboarding: { tutorialCompleted: { v1: true } },
				}),
			),
			writeFile(
				join(agentDir, "models.yml"),
				`providers:
  openai:
    api: openai-completions
    baseUrl: http://127.0.0.1:1/v1
    auth: none
    models:
      - id: local-test-model
        contextWindow: 65536
        maxTokens: 4096
  cac:
    api: openai-completions
    baseUrl: http://127.0.0.1:1/v1
    auth: none
    models:
      - id: cac-test-model
  WISA-lab:
    api: openai-completions
    baseUrl: http://127.0.0.1:1/v1
    auth: none
    models:
      - id: wisa-test-model
`,
			),
		]);
		let entry = resolve("out/main/index.js");
		if (setupMain) {
			// Install the fixture before evaluating the actual Electron entry module.
			const fixture = join(profile, "catalog-fixture.mjs");
			await writeFile(
				fixture,
				`(${setupMain.toString()})();\nawait import(${JSON.stringify(pathToFileURL(entry).href)});\n`,
			);
			entry = fixture;
		}
		await run(async () => {
			const env: Record<string, string> = {};
			for (const [key, value] of Object.entries(process.env)) {
				if (value !== undefined && !/^(?:ELECTRON_|OMP_|PI_|WISA_)/i.test(key)) env[key] = value;
			}
			env.WISA_PROFILE_ROOT = profile;
			env.WISA_BROWSER_USE_AUTO_UPDATE = "0";
			env.OMP_BUNDLED_OMP =
				process.env.OMP_BUNDLED_OMP ??
				resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp");
			app = await electron.launch({ args: [entry, project], env, timeout: 30_000 });
			await expect
				.poll(() => app?.windows().some(page => page.url().endsWith("/out/renderer/index.html")))
				.toBe(true);
			const page = app.windows().find(page => page.url().endsWith("/out/renderer/index.html"))!;
			await (await app.browserWindow(page)).evaluate(window => window.setContentSize(1536, 1088));
			await expect
				.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status)
				.toBe("ready");
			return { app, page };
		});
	} finally {
		if (app) await close(app);
		await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
	}
}

async function sessionModel(page: Page) {
	return page.evaluate(async () => {
		const response = await window.omp.rpc.getState();
		if (!response.success) return null;
		const state: RpcSessionState = response.data as RpcSessionState;
		return state.model;
	});
}

async function ollamaKeepAliveMinutes(page: Page, id: string) {
	const baseUrl = await page.evaluate(
		provider =>
			window.omp.models.listProviders().then(models => models.find(model => model.id === provider)?.baseUrl),
		LOCAL_MODEL_PROVIDER,
	);
	if (!baseUrl) return 0;
	const response = await fetch(new URL("/api/ps", baseUrl));
	if (!response.ok) throw new Error(`Ollama /api/ps: ${response.status}`);
	const data = (await response.json()) as { models: { model: string; expires_at: string }[] };
	const runner = data.models.find(model => model.model === id);
	return runner ? (Date.parse(runner.expires_at) - Date.now()) / 60_000 : 0;
}

async function expectLocalReply(page: Page, text: string, id = modelId, timeout = 40_000) {
	const prompt = await page.evaluate(value => window.omp.rpc.prompt(value), text);
	expect(prompt.success ? null : prompt.error).toBeNull();
	let observed: AgentMessage | undefined;
	await expect
		.poll(
			async () => {
				const reply = await page.evaluate(async value => {
					const result = await window.omp.rpc.getMessages();
					if (!result.success) throw new Error(result.error);
					const { messages } = result.data as { messages: AgentMessage[] };
					const turn = messages.findLastIndex(
						message =>
							message.role === "user" &&
							(Array.isArray(message.content)
								? message.content.some(part => part.type === "text" && part.text === value)
								: message.content === value),
					);
					const assistant = messages.findLastIndex(message => message.role === "assistant");
					return turn >= 0 && assistant > turn ? messages[assistant] : undefined;
				}, text);
				if (reply?.stopReason === "error") throw new Error(reply.errorMessage ?? "Ollama inference failed");
				observed = reply;
				return reply;
			},
			{ timeout },
		)
		.toMatchObject({
			provider: LOCAL_MODEL_PROVIDER,
			model: id,
			role: "assistant",
			content: expect.arrayContaining([
				expect.objectContaining({ type: "text", text: expect.stringMatching(/\S/) }),
			]),
		});
	return observed as AgentMessage;
}

test("warms the catalog and versions before selection and reopens without the network", async () => {
	await withStudio(async launch => {
		const { app, page } = await launch();
		const requests = () =>
			app.evaluate(() => {
				const fixture = Reflect.get(globalThis, "catalogFixture") as { completed: string[]; requests: string[] };
				return fixture;
			});
		const route = (index: number) => `/library/fixture-${index}/tags`;
		const warmed = ["/search", ...Array.from({ length: 6 }, (_, index) => route(index + 1))];
		await expect.poll(async () => (await requests()).completed.sort()).toEqual([...warmed].sort());
		await app.evaluate(() => {
			Reflect.get(globalThis, "catalogFixture").allowed = "/library/fixture-7/tags";
		});
		await openProviders(page);
		const open = page
			.locator("[data-tour=providers]")
			.getByRole("button", { name: en["localModels.title"], exact: true });
		const catalog = page.locator(".omp-local-models");
		const variants = catalog.getByRole("list", { name: en["localModels.variant"] });
		const start = performance.now();
		await open.click();
		await expect(variants.getByRole("button", { name: /^latest\b/ })).toBeVisible();
		const openMs = Math.round(performance.now() - start);
		const attempted = [...warmed, route(7), route(8)].sort();
		const seventh = catalog.getByRole("button", { name: /^fixture-7\b/ });
		await expect(seventh.getByRole("img", { name: /should run/ })).toBeVisible();
		await expect.poll(async () => (await requests()).completed).toContain(route(7));
		await app.evaluate(() => {
			Reflect.get(globalThis, "catalogFixture").allowed = "";
		});
		const selectStart = performance.now();
		await seventh.click();
		await expect(catalog.getByText("fixture-7:latest", { exact: true })).toBeVisible();
		const selectMs = Math.round(performance.now() - selectStart);
		await expect.poll(async () => (await requests()).requests.sort()).toEqual(attempted);
		const eighth = catalog.getByRole("button", { name: /^fixture-8\b/ });
		await eighth.click();
		const retry = catalog.getByRole("button", { name: en["common.retry"], exact: true });
		await expect(retry).toBeVisible();
		await expect(eighth.getByRole("img", { name: /should run/ })).toHaveCount(0);
		await app.evaluate(() => {
			Reflect.get(globalThis, "catalogFixture").allowed = "/library/fixture-8/tags";
		});
		await retry.click();
		await expect(eighth.getByRole("img", { name: /should run/ })).toBeVisible();
		await expect(catalog.getByText("fixture-8:latest", { exact: true })).toBeVisible();
		await app.evaluate(() => {
			Reflect.get(globalThis, "catalogFixture").allowed = "";
		});
		await catalog.getByRole("button", { name: en["localModels.back"], exact: true }).click();
		await open.click();
		await expect(catalog.getByText("fixture-1:latest", { exact: true })).toBeVisible();
		expect((await requests()).requests.sort()).toEqual([...attempted, route(8)].sort());
		console.log(
			`Warm catalog and first versions: ${openMs}ms; prefetched selection: ${selectMs}ms; no network reads.`,
		);
	}, installSlowCatalog);
});

function installSlowCatalog() {
	const fixture = { allowed: null as string | null, completed: [] as string[], requests: [] as string[] };
	Reflect.set(globalThis, "catalogFixture", fixture);
	const fetch = globalThis.fetch;
	Reflect.set(globalThis, "fetch", async (input: URL | RequestInfo, init?: RequestInit) => {
		const url = new URL(input instanceof Request ? input.url : String(input));
		if (url.origin !== "https://ollama.com") return fetch(input, init);
		const path = url.pathname;
		fixture.requests.push(path);
		if (fixture.allowed !== null && fixture.allowed !== path) return new Response(null, { status: 503 });
		await new Promise(resolve => setTimeout(resolve, 250));
		fixture.completed.push(path);
		if (path === "/search") {
			const rows = Array.from({ length: 8 }, (_, index) => {
				const name = `fixture-${index + 1}`;
				return `<li><a href="/library/${name}"><h2>${name}</h2><span>tools</span></a></li>`;
			}).join("");
			return new Response(`<div data-result-count="8"></div>${rows}`);
		}
		return new Response(`<a href="${path.replace(/\/tags$/, ":latest")}">latest • 123MB</a>`);
	});
}

function installPaginatedCatalog() {
	const fixture = { offline: false, requests: [] as string[] };
	Reflect.set(globalThis, "paginationFixture", fixture);
	const fetch = globalThis.fetch;
	Reflect.set(globalThis, "fetch", async (input: URL | RequestInfo, init?: RequestInit) => {
		const url = new URL(input instanceof Request ? input.url : String(input));
		if (url.origin !== "https://ollama.com") return fetch(input, init);
		if (url.pathname.endsWith("/tags")) {
			if (url.pathname === "/library/all-1-1/tags") {
				return new Response(
					`<a href="/library/all-1-1:latest">latest <span>459a8d86cc84</span> • 2.4GB • 128K context</a>
					<a href="/library/all-1-1:2b-q4">2b-q4 • 1GB • 16K context</a>
					<a href="/library/all-1-1:2b-q8">2b-q8 • 1.2GB • 16K context</a>
					<a href="/library/all-1-1:2b-fp16">2b-fp16 • 3GB • 16K context</a>
					<a href="/library/all-1-1:4b-q4">4b-q4 <span>459a8d86cc84</span> • 2.4GB • 128K context</a>
					<a href="/library/all-1-1:12b-q4">12b-q4 • 11GB • 128K context</a>`,
				);
			}
			return new Response(`<a href="${url.pathname.replace(/\/tags$/, ":latest")}">latest • 123MB</a>`);
		}
		if (url.pathname !== "/search") return new Response(null, { status: 404 });
		const page = Number(url.searchParams.get("page") ?? "1");
		const query = url.searchParams.get("q");
		const lastPage = query ? 2 : 6;
		fixture.requests.push(`${query ?? "all"}:${page}`);
		if (fixture.offline && !query) return new Response(null, { status: 503 });
		if (page > lastPage) return new Response("");
		const count = page < lastPage ? 20 : 2;
		const head = page === 1 ? `<div data-result-count="${count}" data-has-more="true"></div>` : "";
		const rows = Array.from({ length: count }, (_, index) => {
			const name = `${query ?? "all"}-${page}-${index + 1}`;
			return `<li><a href="/library/${name}"><h2>${name}</h2></a></li>`;
		}).join("");
		const suffix = query ? `&amp;q=${query}` : "";
		const next = page < lastPage ? `<li hx-get="/search?page=${page + 1}${suffix}" hx-trigger="revealed"></li>` : "";
		return new Response(`${head}${rows}${next}`);
	});
}

test("jumps to a warmed catalog page and stops pagination at the filtered last page", async () => {
	await withStudio(async launch => {
		const { app, page } = await launch();
		const catalog = await openLocalModels(page);
		const pagination = catalog.getByRole("navigation", { name: en["localModels.browse"], exact: true });
		const numbered = (number: number) =>
			pagination.getByRole("button", {
				name: en["localModels.page"].replace("{page}", String(number)),
				exact: true,
			});
		const next = pagination.getByRole("button", { name: en["localModels.next"], exact: true });
		const rows = catalog.getByRole("list", { name: en["localModels.browse"], exact: true });
		await expect(numbered(6)).toBeVisible();
		await expect(pagination.getByRole("button", { name: /^Page \d+$/ })).toHaveText(["1", "2", "3", "4", "5", "6"]);
		await expect(numbered(1)).toHaveAttribute("aria-current", "page");
		await app.evaluate(() => {
			Reflect.get(globalThis, "paginationFixture").offline = true;
		});
		await numbered(6).click();
		await expect(rows.getByRole("button", { name: /^all-6-1(?:\s|$)/ })).toBeVisible();
		await expect(numbered(6)).toHaveAttribute("aria-current", "page");
		await expect(next).toBeDisabled();
		await numbered(1).click();
		await expect(rows.getByRole("button", { name: /^all-1-1(?:\s|$)/ })).toBeVisible();
		await catalog.getByRole("searchbox", { name: en["localModels.search"] }).fill("narrow");
		await expect(rows.getByRole("button", { name: /^narrow-1-1(?:\s|$)/ })).toBeVisible();
		await expect(pagination.getByRole("button", { name: /^Page \d+$/ })).toHaveText(["1", "2"]);
		await numbered(2).press("Enter");
		await expect(rows.getByRole("button", { name: /^narrow-2-1(?:\s|$)/ })).toBeVisible();
		await expect(numbered(2)).toHaveAttribute("aria-current", "page");
		await expect(next).toBeDisabled();
		const requests = await app.evaluate(() => Reflect.get(globalThis, "paginationFixture").requests as string[]);
		expect(requests).toEqual(["all:1", "all:2", "all:3", "all:4", "all:5", "all:6", "narrow:1", "narrow:2"]);
		await (await app.browserWindow(page)).evaluate(window => window.setContentSize(720, 740));
		const inferenceDevice = catalog.getByRole("combobox", { name: en["localModels.gpuDevice"] });
		if (process.platform === "win32" || process.platform === "linux") {
			await expect(inferenceDevice).toHaveValue("auto");
			await inferenceDevice.selectOption("cpu");
			await expect(inferenceDevice).toBeEnabled();
			expect(await page.evaluate(() => window.omp.localModels.inspect())).toMatchObject({
				gpu: { selected: "cpu", restartRequired: false },
				graphics: { kind: "cpu" },
				runtimeInstalled: false,
			});
			await inferenceDevice.selectOption("auto");
			await expect(inferenceDevice).toBeEnabled();
			await expect(page.evaluate(() => window.omp.localModels.setGpu("cuda:nonexistent"))).rejects.toThrow(
				"Local inference device not found",
			);
		} else {
			await expect(inferenceDevice).toHaveCount(0);
		}
	}, installPaginatedCatalog);
});

test("orders variants by estimated quality and summarizes device fit in one badge", async () => {
	await withStudio(async launch => {
		const { app, page } = await launch();
		const gib = 2 ** 30;
		const hardware: LocalModelSystem = {
			graphics: { kind: "dedicated", bytes: 5 * gib },
			memoryBytes: 8 * gib,
			freeDiskBytes: 100e9,
			supported: true,
			runtimeInstalled: false,
			setupDiskBytes: 4e9,
			installedModels: [],
			fastResponseModelIds: [],
		};
		const setHardware = (system: LocalModelSystem) =>
			app.evaluate(
				({ ipcMain }, { channel, system }) => {
					ipcMain.removeHandler(channel);
					ipcMain.handle(channel, () => system);
				},
				{ channel: LOCAL_MODEL_CHANNELS.inspect, system },
			);
		await setHardware(hardware);
		const catalog = await openLocalModels(page);
		const panel = catalog.getByRole("complementary", { name: en["localModels.requirements"] });
		const variants = panel.getByRole("list", { name: en["localModels.variant"] });
		const recommended = variants.getByText(en["localModels.recommended"], { exact: true });
		const summary = panel.locator(".omp-local-overview");
		const requirements = panel.locator("summary").filter({ hasText: en["localModels.requirements"] });
		const context = summary.locator("dl > div").filter({ hasText: en["localModels.contextWindow"] });
		const badge = catalog.getByRole("button", { name: /^all-1-1(?:\s|$)/ }).getByRole("img", { name: /should run/ });
		const segments = badge.locator("[data-category]");
		await expect(badge).toHaveAccessibleName("2 should run · 3 slow or unconfirmed · 1 below requirements");
		await expect(segments).toHaveText(["2", "3", "1"]);
		await expect(badge).toBeVisible();
		const segmentColors = await segments.evaluateAll(nodes => nodes.map(node => getComputedStyle(node).color));
		expect(new Set(segmentColors).size).toBe(3);
		const secondFamily = catalog.getByRole("button", { name: /^all-1-2(?:\s|$)/ });
		await expect(secondFamily).toHaveAttribute("aria-pressed", "false");
		await expect(secondFamily.getByRole("img", { name: /1 should run/ })).toBeVisible();
		await expect(panel.getByText(en["localModels.variantOrder"], { exact: true })).toBeVisible();
		await expect(variants.getByRole("button")).toHaveText([
			/^12b-q4/,
			/^latest/,
			/^4b-q4/,
			/^2b-fp16/,
			/^2b-q8/,
			/^2b-q4/,
		]);
		await expect(variants.getByRole("button", { pressed: true })).toContainText("2b-q8");
		await expect(variants.getByRole("button", { name: /^2b-q8/ })).toContainText(en["localModels.recommended"]);
		await expect(recommended).toHaveCount(1);
		await expect(summary).toContainText("1.2 GB");
		await expect(context).toContainText("16 K");
		await expect(summary.getByText(en["localModels.fit.smooth"], { exact: true })).toBeVisible();
		await expect(panel.getByText(en["localModels.machineVram"], { exact: true })).toBeHidden();
		await requirements.press("Enter");
		const deviceVram = panel.locator("dl > div").filter({ hasText: en["localModels.machineVram"] });
		await expect(deviceVram).toBeVisible();
		await expect(deviceVram).toContainText("5 GiB");
		await variants.getByRole("button", { name: /^12b-q4/ }).click();
		await expect(summary).toContainText("11 GB");
		await expect(context).toContainText("32 K");
		await expect(summary.getByText(en["localModels.fit.unavailable"], { exact: true })).toBeVisible();
		await expect(variants.getByRole("button", { name: /^2b-q8/ })).toContainText(en["localModels.recommended"]);
		const back = catalog.getByRole("button", { name: en["localModels.back"], exact: true });
		const reopenWith = async (system: LocalModelSystem) => {
			await back.click();
			await setHardware(system);
			await page.getByRole("button", { name: en["localModels.title"], exact: true }).click();
		};
		await reopenWith({ ...hardware, memoryBytes: 4 * gib, graphics: { kind: "unknown" } });
		await expect(summary.getByText(en["localModels.fit.unknown"], { exact: true })).toBeVisible();
		await expect(recommended).toHaveCount(0);
		await expect(badge).toHaveAccessibleName("0 should run · 6 slow or unconfirmed · 0 below requirements");
		await requirements.click();
		await expect(deviceVram).toContainText(en["localModels.vramUnknown"]);
		await reopenWith({ ...hardware, graphics: { kind: "unified" } });
		await expect(recommended).toBeVisible();
		await requirements.click();
		await expect(panel.getByText(en["localModels.machineUnified"], { exact: true })).toBeVisible();
		await expect(deviceVram).toHaveCount(0);
		const browser = catalog.locator(".omp-local-browser");
		await expect
			.poll(async () => {
				const bounds = (await browser.boundingBox())!;
				return (await panel.boundingBox())!.x - bounds.x - bounds.width;
			})
			.toBeGreaterThan(0);
		await (await app.browserWindow(page)).evaluate(window => window.setContentSize(800, 700));
		await expect
			.poll(async () => {
				const bounds = (await browser.boundingBox())!;
				return (await panel.boundingBox())!.y - bounds.y - bounds.height;
			})
			.toBeGreaterThan(0);
		await expect.poll(() => catalog.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThan(2);
		await expect(badge).toBeVisible();
		await summary.scrollIntoViewIfNeeded();
		await expect(context).toBeInViewport();
		await expect(catalog.getByRole("button", { name: en["localModels.download"], exact: true })).toBeInViewport();
	}, installPaginatedCatalog);
});

test("square provider cards and local model details at desktop and narrow widths", async () => {
	await withStudio(async launch => {
		const { app, page } = await launch();
		await openProviders(page);
		const providers = page.locator("[data-tour=providers]");
		const card = providers.locator('.omp-provider-card[data-provider="openai"]');
		const first = providers.locator(".omp-provider-card-grid > .omp-provider-card").first();
		await expect(first).toHaveAttribute("data-provider", "wisa");
		await expect(first.getByRole("button", { name: en["wisaAuth.signIn"] })).toBeVisible();
		await expect(first.getByText(/askwisa\.com/i)).toHaveCount(0);
		for (const tile of [first, card]) {
			await expect(tile).toBeVisible();
			const bounds = (await tile.boundingBox())!;
			expect(Math.abs(bounds.height - bounds.width)).toBeLessThan(2);
		}
		const watermark = card.locator(".omp-provider-card-watermark [data-brand]");
		await expect(watermark).toHaveAttribute("data-brand", "openai");
		await expect(watermark).toHaveCSS("filter", "blur(1px)");
		for (const [id, brand] of Object.entries({
			"openai-codex-device": "codex",
			"zai-coding-plan": "zai",
			"zhipu-coding-plan": "zhipu",
			"kimi-code-global": "kimi",
			"github-copilot": "githubcopilot",
			openrouter: "openrouter",
			cac: "custom",
			"WISA-lab": "wisa",
		})) {
			const logo = providers.locator(`.omp-provider-card[data-provider="${id}"] .omp-provider-logo`).last();
			await expect(logo).toHaveAttribute("data-brand", brand);
			await expect(logo).toBeVisible();
		}
		const outlineLogos = [
			"scaleway",
			"verda",
			"coralbricks",
			"modular",
			"nanogpt",
			"modal",
			"refuseless",
			"umans",
			"aiand",
			"gitlab-duo-agent",
			"gitlab-duo",
			"otari",
			"yolo-auto",
			"helmcode",
			"factory-droid",
		];
		const rasterLogos = [
			"singularityapi-dev",
			"singularityapi-tech",
			"llama.cpp",
			"stencil",
			"bifrost",
			"charm-hyper",
		];
		const liteLLM = providers.locator('.omp-provider-card[data-provider="litellm"] .omp-provider-logo').last();
		const liteLLMSources: string[] = [];
		for (const colorScheme of ["dark", "light"] as const) {
			await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
			await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
			const surface = colorScheme === "dark" ? "rgb(28, 28, 27)" : "rgb(250, 249, 247)";
			await expect(first).toHaveCSS("background-color", surface);
			await expect(card).toHaveCSS("background-color", surface);
			await expect(first).toHaveCSS(
				"border-top-color",
				colorScheme === "dark" ? "rgb(232, 183, 95)" : "rgb(138, 90, 0)",
			);
			await expect(first).toHaveCSS("box-shadow", "none");
			for (const id of outlineLogos) {
				const logo = providers.locator(`.omp-provider-card[data-provider="${id}"] .omp-provider-logo`).last();
				await expect(logo).toBeVisible();
				const contrast = await logo.evaluate(node => {
					const luminance = (rgb: string) =>
						(rgb.match(/\d+(?:\.\d+)?/g) ?? []).slice(0, 3).reduce((sum, value, index) => {
							const channel = Number(value) / 255;
							const linear = channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
							return sum + [0.2126, 0.7152, 0.0722][index] * linear;
						}, 0);
					const style = getComputedStyle(node);
					if (style.maskImage === "none" || style.backgroundColor === "rgba(0, 0, 0, 0)") return 0;
					const mark = luminance(style.backgroundColor);
					const surface = luminance(getComputedStyle(node.closest(".omp-provider-card")!).backgroundColor);
					return (Math.max(mark, surface) + 0.05) / (Math.min(mark, surface) + 0.05);
				});
				expect(contrast, `${id} on ${colorScheme}`).toBeGreaterThan(3);
			}
			for (const id of rasterLogos) {
				const logo = providers.locator(`.omp-provider-card[data-provider="${id}"] .omp-provider-logo`).last();
				await expect(logo).toBeVisible();
				await expect(logo).toHaveCSS("filter", "grayscale(1)");
			}
			await expect(liteLLM).toBeVisible();
			await expect(liteLLM).not.toHaveCSS("background-image", "none");
			liteLLMSources.push(await liteLLM.evaluate(node => getComputedStyle(node).backgroundImage));
			const brokenLogos = await providers.locator(".omp-provider-logo").evaluateAll(async logos => {
				const sources = new Set<string>();
				for (const logo of logos) {
					const image = logo instanceof HTMLImageElement ? logo : logo.querySelector("img");
					if (image) sources.add(image.src);
					const style = getComputedStyle(logo);
					for (const value of [style.maskImage, style.backgroundImage]) {
						if (value.startsWith("url(")) sources.add(value.replace(/^url\("?|"?\)$/g, ""));
					}
				}
				const broken = await Promise.all(
					Array.from(sources, async src => {
						const image = new Image();
						image.src = src;
						return image.decode().then(
							() => null,
							() => src,
						);
					}),
				);
				return broken.filter(Boolean);
			});
			expect(brokenLogos).toEqual([]);
		}
		expect(liteLLMSources[0]).not.toBe(liteLLMSources[1]);
		const local = providers.getByRole("button", { name: en["localModels.title"], exact: true });
		const add = providers.getByRole("button", { name: en["providerCfg.list.add"], exact: true });
		expect((await local.boundingBox())!.x).toBeLessThan((await add.boundingBox())!.x);
		await local.click();
		const catalog = page.locator(".omp-local-models");
		const details = catalog.getByRole("complementary", { name: en["localModels.requirements"] });
		const variants = details.getByRole("list", { name: en["localModels.variant"] });
		const small = variants.getByRole("button", { name: /^0\.6b\s/ });
		const large = variants.getByRole("button", { name: /^235b\s/ });
		const body = page.locator(".omp-workspace-dialog-body").filter({ has: catalog });
		await expect
			.poll(async () => (await body.boundingBox())!.height - (await catalog.boundingBox())!.height)
			.toBeLessThan(33);
		const rows = catalog.locator(".omp-local-row");
		await expect.poll(() => rows.count()).toBeGreaterThan(6);
		const tools = catalog.getByRole("button", { name: en["localModels.cap.tools"], exact: true });
		await tools.click();
		await expect(tools).toHaveAttribute("aria-pressed", "true");
		await catalog.getByRole("combobox", { name: en["localModels.sort"] }).selectOption("newest");
		await expect(
			rows.first().locator(".omp-local-capability").getByText(en["localModels.cap.tools"], { exact: true }),
		).toBeVisible();
		const names = catalog.locator(".omp-local-row-name");
		const pageOne = await names.allTextContents();
		await catalog.getByRole("button", { name: en["localModels.next"], exact: true }).click();
		await expect.poll(() => names.count()).toBeGreaterThan(0);
		expect(await names.allTextContents()).not.toEqual(pageOne);
		await catalog.getByRole("button", { name: en["localModels.previous"], exact: true }).click();
		await expect(names).toHaveText(pageOne);
		const search = catalog.getByRole("searchbox", { name: en["localModels.search"] });
		await search.fill("wisa-no-matching-model-9935f52baad6");
		await expect(catalog.getByText(en["localModels.noResults"], { exact: true })).toBeVisible();
		await expect.poll(async () => (await details.boundingBox())!.height).toBeLessThan(240);
		await tools.click();
		await catalog.getByRole("combobox", { name: en["localModels.sort"] }).selectOption("popular");
		await search.fill("qwen3");
		const multimodal = rows.filter({ has: page.getByText("qwen3.5", { exact: true }) });
		for (const capability of ["tools", "thinking", "vision"] as const) {
			await expect(
				multimodal.locator(".omp-local-capability").getByText(en[`localModels.cap.${capability}`], { exact: true }),
			).toBeVisible();
		}
		const row = rows.filter({ has: page.getByText("qwen3", { exact: true }) });
		await row.click();
		await expect(details.getByRole("heading", { name: "qwen3", exact: true })).toBeVisible();
		await expect(variants.getByRole("button", { pressed: true })).toHaveCount(1);
		await expect(small.locator("[data-fit]")).toBeVisible();
		await expect(large.locator("[data-fit]")).toBeVisible();
		const displayedFit = () =>
			variants.locator("[data-fit]").evaluateAll(badges => badges.map(badge => badge.getAttribute("data-fit")));
		const fits = await displayedFit();
		expect(new Set(fits).size).toBeGreaterThan(1);
		const versionNames = variants.locator(".omp-local-variant-name");
		const namesInOrder = await versionNames.allTextContents();
		expect(namesInOrder.findIndex(name => name.startsWith("235b"))).toBeLessThan(
			namesInOrder.findIndex(name => name.startsWith("0.6b")),
		);
		const dock = catalog.locator(".omp-local-action");
		const download = dock.getByRole("button", { name: en["localModels.download"], exact: true });
		const dockClearance = () =>
			dock.evaluate(element => {
				const footer = element.getBoundingClientRect();
				const layout = element.previousElementSibling!.getBoundingClientRect();
				const page = element.closest(".omp-workspace-dialog-body")!.getBoundingClientRect();
				return Math.max(Math.abs(footer.bottom - page.bottom), Math.abs(footer.top - layout.bottom));
			});
		await expect.poll(dockClearance).toBeLessThan(2);
		await expect(catalog).not.toContainText(/ollama/i);
		await small.click();
		await expect(small).toHaveAttribute("aria-pressed", "true");
		await expect(large).toHaveAttribute("aria-pressed", "false");
		const hardware = await page.evaluate(() => window.omp.localModels.inspect());
		const memoryLabel =
			hardware.graphics.kind === "unified" ? en["localModels.unifiedNeeded"] : en["localModels.cpuRam"];
		await details.locator("summary").filter({ hasText: en["localModels.requirements"] }).click();
		const estimate = details.locator(".omp-local-specs > div").filter({ hasText: memoryLabel }).locator("dd");
		const smallEstimate = await estimate.innerText();
		await large.click();
		await expect(large).toHaveAttribute("aria-pressed", "true");
		await expect(dock.getByText("qwen3:235b", { exact: true })).toBeVisible();
		expect(await displayedFit()).toEqual(fits);
		await expect.poll(dockClearance).toBeLessThan(2);
		await expect(estimate).not.toHaveText(smallEstimate);
		const browser = catalog.locator(".omp-local-browser");
		const wide = (await browser.boundingBox())!;
		expect((await details.boundingBox())!.x).toBeGreaterThan(wide.x + wide.width);
		await (await app.browserWindow(page)).evaluate(window => window.setContentSize(800, 700));
		await expect.poll(() => catalog.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThan(2);
		await expect(details.getByText(memoryLabel, { exact: true })).toBeVisible();
		await small.click();
		await expect(estimate).toHaveText(smallEstimate);
		await expect
			.poll(async () => {
				const list = (await browser.boundingBox())!;
				return (await details.boundingBox())!.y - (list.y + list.height);
			})
			.toBeGreaterThan(0);
		await expect.poll(dockClearance).toBeLessThan(2);
		await expect(dock.getByText(modelId, { exact: true })).toBeVisible();
		await expect(download).toBeInViewport();
		await expect(download).toBeEnabled();
		await catalog.getByRole("button", { name: en["localModels.installed"] }).click();
		await expect(catalog.getByText(en["localModels.noInstalled"], { exact: true })).toBeVisible();
		await catalog.getByRole("button", { name: en["localModels.back"], exact: true }).click();
		await expect(add).toBeVisible();
		const narrow = (await first.boundingBox())!;
		expect(Math.abs(narrow.height - narrow.width)).toBeLessThan(2);
	});
});

test("uses the selected NVIDIA GPU and defers switching to CPU until relaunch", async () => {
	test.skip(process.env.WISA_TEST_OLLAMA_GPU !== "1", "Set WISA_TEST_OLLAMA_GPU=1 on a machine with CUDA");
	test.setTimeout(480_000);
	await withStudio(async launch => {
		const { app, page } = await launch();
		const catalog = await openLocalModels(page);
		const device = catalog.getByRole("combobox", { name: en["localModels.gpuDevice"] });
		const system = await page.evaluate(() => window.omp.localModels.inspect());
		const gpu = system.gpu?.options.find(
			option => option.backend === "cuda" && option.bytes && option.bytes >= 2 ** 31,
		);
		if (!gpu) throw new Error("Expected a CUDA GPU with at least 2 GiB of dedicated VRAM");
		await device.selectOption(gpu.id);
		await expect(device).toBeEnabled();
		await expect(page.evaluate(() => window.omp.localModels.inspect())).resolves.toMatchObject({
			gpu: { selected: gpu.id, restartRequired: false },
			graphics: { kind: "dedicated", bytes: gpu.bytes },
		});
		await page.evaluate(id => window.omp.localModels.enqueue(id), modelId);
		const transfer = catalog.locator(`[data-download-id="${modelId}"]`);
		await expect(transfer).toHaveAttribute("data-download-phase", /^(complete|failed)$/, { timeout: 360_000 });
		if ((await transfer.getAttribute("data-download-phase")) === "failed") {
			const userData = await app.evaluate(({ app }) => app.getPath("userData"));
			const log = await readFile(join(userData, "logs", "gui-runtime.jsonl"), "utf8").catch(() => "");
			throw new Error(
				`Managed Ollama setup failed: ${log.split("\n").findLast(line => line.includes('"local-models"')) ?? "no runtime log"}`,
			);
		}
		const baseUrl = await page.evaluate(async provider => {
			return (await window.omp.models.listProviders()).find(model => model.id === provider)?.baseUrl;
		}, LOCAL_MODEL_PROVIDER);
		if (!baseUrl) throw new Error("Expected the managed Ollama provider");
		async function generateAndReadVram() {
			const reply = await fetch(new URL("/api/generate", baseUrl), {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					model: modelId,
					prompt: "Reply with one word: hello",
					stream: false,
					options: { num_predict: 4 },
				}),
			});
			expect(reply.ok, await reply.text()).toBe(true);
			const running = await fetch(new URL("/api/ps", baseUrl));
			expect(running.ok).toBe(true);
			const data = (await running.json()) as { models: { model: string; size_vram: number }[] };
			return data.models.find(model => model.model === modelId)?.size_vram;
		}
		expect(await generateAndReadVram()).toBeGreaterThan(0);
		await device.selectOption("cpu");
		await expect(catalog.getByRole("status").filter({ hasText: en["localModels.gpuRestart"] })).toBeVisible();
		expect(await generateAndReadVram()).toBeGreaterThan(0);
		await close(app);
		const { page: reopened } = await launch();
		const reopenedCatalog = await openLocalModels(reopened);
		await expect(reopenedCatalog.getByRole("combobox", { name: en["localModels.gpuDevice"] })).toHaveValue("cpu");
		await expect(reopenedCatalog.getByText(en["localModels.gpuRestart"])).toHaveCount(0);
		expect(await generateAndReadVram()).toBe(0);
	});
});

// Opt in: downloads the real pinned Ollama and the lightweight Qwen3 model.
test("first use downloads Ollama and produces local output through Core, then survives relaunch", async () => {
	test.skip(process.env.WISA_TEST_OLLAMA !== "1", "Set WISA_TEST_OLLAMA=1 for vendor download and local inference");
	test.setTimeout(240_000);
	await withStudio(async launch => {
		const { app, page } = await launch();
		expect(await page.evaluate(() => window.omp.localModels.inspect())).toMatchObject({
			supported: true,
			runtimeInstalled: false,
		});
		await expect(page.evaluate(() => window.omp.localModels.enqueue("qwen3:cloud"))).rejects.toThrow(
			"Choose a local model and tag from Ollama Library",
		);
		await openProviders(page);
		await page
			.locator("[data-tour=providers]")
			.getByRole("button", { name: en["localModels.title"], exact: true })
			.click();
		const catalog = page.locator(".omp-local-models");
		await catalog.getByRole("searchbox", { name: en["localModels.search"] }).fill("qwen3");
		await catalog
			.locator(".omp-local-row")
			.filter({ has: page.getByText("qwen3", { exact: true }) })
			.click();
		await catalog
			.getByRole("list", { name: en["localModels.variant"] })
			.getByRole("button", { name: /^0\.6b\s/ })
			.click();
		const action = catalog.locator(".omp-local-action-row");
		const transfer = catalog.locator(`[data-download-id="${modelId}"]`);
		const turbo = catalog.getByRole("checkbox", { name: en["localModels.turbo"] });
		await turbo.check();
		await expect(turbo).toBeChecked();
		await action.getByRole("button", { name: en["localModels.download"], exact: true }).click();
		await action.getByRole("button", { name: en["localModels.stopDownload"], exact: true }).click();
		await expect(transfer).toHaveAttribute("data-download-phase", "stopped");
		await action.getByRole("button", { name: en["localModels.retryDownload"], exact: true }).click();
		await expect(catalog.getByText(en["localModels.downloadContinues"])).toBeVisible();
		await catalog.getByRole("button", { name: en["localModels.back"], exact: true }).click();
		await page
			.locator("[data-tour=providers]")
			.getByRole("button", { name: en["localModels.title"], exact: true })
			.click();
		await expect(transfer).toHaveAttribute("data-download-phase", "complete", { timeout: 170_000 });
		expect(await sessionModel(page)).not.toMatchObject({ provider: LOCAL_MODEL_PROVIDER, id: modelId });
		await catalog.getByRole("button", { name: en["localModels.installed"] }).click();
		const variants = catalog.getByRole("list", { name: en["localModels.variant"] });
		const fast = catalog.getByRole("button", { name: en["localModels.fastResponse"] });
		await expect(fast).toHaveAttribute("aria-pressed", "false");
		await fast.click();
		await expect(fast).toHaveAttribute("aria-pressed", "true");
		await expect.poll(() => ollamaKeepAliveMinutes(page, modelId)).toBeGreaterThan(29);
		await variants.getByRole("button", { name: /^4b\s/ }).click();
		await expect(action.getByRole("button", { name: en["localModels.download"], exact: true })).toBeEnabled();
		await expect(fast).toHaveCount(0);
		await variants.getByRole("button", { name: /^0\.6b\s/ }).click();
		await expect(fast).toHaveAttribute("aria-pressed", "true");
		await action.getByRole("button", { name: en["localModels.use"], exact: true }).click();
		await expect(catalog).toBeHidden();
		await expect
			.poll(() => sessionModel(page))
			.toMatchObject({
				provider: LOCAL_MODEL_PROVIDER,
				id: modelId,
				contextWindow: LOCAL_MODEL_CONTEXT_WINDOW,
			});
		const trigger = page.locator("[data-model-picker-trigger]:visible");
		const badge = trigger.locator(".omp-local-fast-badge");
		const label = en["localModels.fastResponse"];
		const browserWindow = await app.browserWindow(page);
		await browserWindow.evaluate(window => window.setContentSize(800, 700));
		await expect(badge).toBeInViewport();
		await expect(trigger).toHaveAccessibleDescription(label);
		await trigger.click();
		const picker = page.locator("#omp-model-picker");
		const search = picker.getByRole("textbox");
		await search.fill("local-test-model");
		await expect(picker.getByRole("option")).toBeVisible();
		await expect(picker.getByRole("switch")).toHaveCount(0);
		await search.fill(modelId);
		const pickerFast = picker.getByRole("switch", { name: new RegExp(`^${label} · `) });
		await expect(pickerFast).toHaveAttribute("aria-checked", "true");
		await pickerFast.press("Space");
		await expect(pickerFast).toHaveAttribute("aria-checked", "false");
		await expect(badge).toHaveCount(0);
		await expect(picker.getByRole("option", { selected: true })).toBeVisible();
		await pickerFast.press("Escape");
		await expect(picker).toBeHidden();
		await page.getByRole("button", { name: en["contextStrategy.title"], exact: true }).click();
		const context = page.getByRole("dialog", { name: en["contextStrategy.title"] });
		await expect(context.getByRole("switch", { name: en["contextStrategy.promotion"] })).toBeVisible();
		const contextFast = context.getByRole("switch", { name: label });
		await expect(contextFast).toHaveAttribute("aria-checked", "false");
		await contextFast.click();
		await expect(contextFast).toHaveAttribute("aria-checked", "true");
		await expect(badge).toBeInViewport();
		await contextFast.press("Escape");
		await expect(context).toBeHidden();
		await browserWindow.evaluate(window => window.setContentSize(1536, 1088));
		const threshold = CONTEXT_SETTING_PATHS.thresholdPercent;
		const readThreshold = (page: Page) => page.evaluate(path => window.omp.rpc.getSettings([path]), threshold);
		expect(await readThreshold(page)).toMatchObject({
			data: { values: { [threshold]: -1 } },
		});
		await expectLocalReply(page, "Complete in one word: The opposite of hot is");
		await close(app);
		const { page: reopened } = await launch();
		expect(await reopened.evaluate(() => window.omp.localModels.downloads())).toMatchObject({
			turbo: true,
			jobs: [],
		});
		await expect.poll(() => sessionModel(reopened)).toMatchObject({ provider: LOCAL_MODEL_PROVIDER, id: modelId });
		await expect(reopened.locator("[data-model-picker-trigger]:visible")).toHaveAccessibleDescription(label);
		expect(await reopened.evaluate(() => window.omp.localModels.inspect())).toMatchObject({
			runtimeInstalled: true,
			installedModels: [expect.objectContaining({ id: modelId })],
			fastResponseModelIds: [modelId],
		});
		expect(await readThreshold(reopened)).toMatchObject({
			data: { values: { [threshold]: -1 } },
		});
		await expect.poll(() => ollamaKeepAliveMinutes(reopened, modelId), { timeout: 25_000 }).toBeGreaterThan(29);
		const restored = await openLocalModels(reopened);
		await restored.getByRole("button", { name: en["localModels.installed"] }).click();
		const savedMode = restored.getByRole("button", { name: en["localModels.fastResponse"] });
		await expect(savedMode).toHaveAttribute("aria-pressed", "true");
		await savedMode.click();
		await expect(savedMode).toHaveAttribute("aria-pressed", "false");
		// Ollama publishes the new expiry only once all requests to the runner go idle.
		await expect.poll(async () => Math.round(await ollamaKeepAliveMinutes(reopened, modelId))).toBe(15);
		// Relaunch preserves the model but not the previous process's evaluated prompt cache.
		await expectLocalReply(reopened, "Complete in one word: The opposite of dark is", modelId, 75_000);
	});
});

test("removes the downloaded version from disk and protects models selected in background tabs", async () => {
	test.skip(process.env.WISA_TEST_OLLAMA !== "1", "Set WISA_TEST_OLLAMA=1 for vendor download and model removal");
	test.setTimeout(220_000);
	await withStudio(async launch => {
		const { app, page } = await launch();
		await page.evaluate(id => window.omp.localModels.enqueue(id), modelId);
		const catalog = await openLocalModels(page);
		const transfer = catalog.locator(`[data-download-id="${modelId}"]`);
		await expect(transfer).toHaveAttribute("data-download-phase", "complete", { timeout: 170_000 });
		const userData = await app.evaluate(({ app }) => app.getPath("userData"));
		const blobDir = join(userData, "ollama", "models", "blobs");
		expect(await readdir(blobDir)).toEqual(expect.arrayContaining([expect.stringMatching(/^sha256-/)]));
		await catalog.getByRole("button", { name: en["localModels.installed"] }).click();
		const remove = catalog.getByRole("button", { name: en["localModels.remove.title"], exact: true });
		const confirm = page.getByRole("dialog", { name: en["localModels.remove.title"] });
		const deleteButton = confirm.getByRole("button", { name: en["common.delete"], exact: true });
		const cancel = confirm.getByRole("button", { name: en["common.cancel"], exact: true });
		await remove.click();
		await expect(confirm).toContainText(modelId);
		await cancel.click();
		await expect(remove).toBeVisible();

		const tab = await page.evaluate(async () => {
			const active = (await window.omp.tabs.list()).find(tab => tab.active);
			if (!active) throw new Error("No active tab");
			return window.omp.tabs.spawn({ cwd: active.cwd });
		});
		if (!tab?.tabId) throw new Error("Could not open a background tab");
		const { tabId } = tab;
		const command = (rpc: RpcCommand) =>
			page.evaluate(({ tabId, rpc }) => window.omp.rpc.commandForTab(tabId, rpc), { tabId, rpc });
		await expect.poll(async () => (await command({ type: "get_state" })).success).toBe(true);
		const discovery = await command({
			type: "get_available_models",
			provider: LOCAL_MODEL_PROVIDER,
			forceRefresh: true,
		});
		expect(discovery.success ? null : discovery.error).toBeNull();
		const selected = await command({ type: "set_model", provider: LOCAL_MODEL_PROVIDER, modelId });
		expect(selected.success ? null : selected.error).toBeNull();
		expect(await sessionModel(page)).not.toMatchObject({ provider: LOCAL_MODEL_PROVIDER, id: modelId });
		await remove.click();
		await deleteButton.click();
		await expect(confirm.getByRole("alert")).toHaveText(en["localModels.remove.inUse"]);
		await cancel.click();

		const replacement = await command({ type: "set_model", provider: "openai", modelId: "local-test-model" });
		expect(replacement.success ? null : replacement.error).toBeNull();
		await remove.click();
		await deleteButton.click();
		await expect(confirm).toBeHidden();
		await expect(catalog.getByText(en["localModels.noInstalled"], { exact: true })).toBeVisible();
		await expect(transfer).toHaveCount(0);
		expect((await readdir(blobDir)).filter(file => file.startsWith("sha256-"))).toEqual([]);
		await catalog.getByRole("button", { name: en["localModels.browse"], exact: true }).click();
		await catalog.getByRole("searchbox", { name: en["localModels.search"] }).fill("qwen3");
		await catalog
			.locator(".omp-local-row")
			.filter({ has: page.getByText("qwen3", { exact: true }) })
			.click();
		await catalog
			.getByRole("list", { name: en["localModels.variant"] })
			.getByRole("button", { name: /^0\.6b\s/ })
			.click();
		await expect(catalog.getByRole("button", { name: en["localModels.download"], exact: true })).toBeEnabled();
		await close(app);
		const { page: reopened } = await launch();
		expect(await reopened.evaluate(() => window.omp.localModels.inspect())).toMatchObject({
			installedModels: [],
			registeredModelIds: [],
			fastResponseModelIds: [],
		});
	});
});

test("preloads MiMo V2.6 9B without opting in and reuses context in a real Agent conversation", async () => {
	const cache = process.env.WISA_TEST_MIMO_CACHE;
	test.skip(!cache, "Set WISA_TEST_MIMO_CACHE to a Wisa Ollama directory containing MiMo V2.6 9B Q4_K_M");
	test.setTimeout(180_000);
	const id = "mimo-v2.6:9b-q4_K_M";
	await withStudio(
		async launch => {
			const { page } = await launch();
			await page.evaluate(model => window.omp.localModels.enqueue(model), id);
			const catalog = await openLocalModels(page);
			await expect(catalog.locator(`[data-download-id="${id}"]`)).toHaveAttribute("data-download-phase", "complete");
			await catalog.getByRole("button", { name: en["localModels.installed"] }).click();
			const variants = catalog.getByRole("list", { name: en["localModels.variant"] });
			await expect(variants.getByRole("button", { name: /^9b\s/ })).toContainText("6.6 GB – 8.7 GB");
			await variants.getByRole("button", { name: /^9b-q4_K_M\s/ }).click();
			const fast = catalog.getByRole("button", { name: en["localModels.fastResponse"] });
			await expect(fast).toHaveAttribute("aria-pressed", "false");
			const loadStart = performance.now();
			await catalog.getByRole("button", { name: en["localModels.use"], exact: true }).click();
			await expect(catalog).toBeHidden();
			await expect.poll(() => ollamaKeepAliveMinutes(page, id), { timeout: 30_000 }).toBeGreaterThan(14);
			const loadSeconds = (performance.now() - loadStart) / 1000;
			await expect(page.locator(".omp-context-bar")).toContainText("at 26.2k");
			const first = await expectLocalReply(page, "Complete in one word: The opposite of hot is", id, 110_000);
			const next = await expectLocalReply(page, "Complete in one word: The opposite of dark is", id, 45_000);
			const usage = (message: AgentMessage) => message.usage as { input: number; cacheRead: number };
			expect(usage(next).cacheRead).toBeGreaterThan(0);
			console.log(
				`MiMo 9B: preload ${loadSeconds.toFixed(1)} s; ` +
					`first TTFT ${first.ttft} ms (${usage(first).input} uncached); ` +
					`follow-up TTFT ${next.ttft} ms (${usage(next).cacheRead} cached, ${usage(next).input} uncached)`,
			);
		},
		undefined,
		cache,
	);
});
