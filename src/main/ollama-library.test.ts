import { afterEach, expect, it, vi } from "vitest";
import { DEFAULT_LOCAL_MODEL_SEARCH } from "../shared/local-models";
import { OllamaLibrary, registryDownloadParts, splitOllamaId } from "./ollama-library";

const signal = new AbortController().signal;

function catalogResponse(body: string) {
	const fetch = vi.fn(async () => new Response(body));
	vi.stubGlobal("fetch", fetch);
	return fetch;
}

afterEach(() => {
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

it("requests the filtered local catalog and preserves namespaced models and pagination", async () => {
	catalogResponse(`
		<li><a href="/library/qwen3"><h2>Qwen3</h2><p> Local\n inference </p><span>tools</span><span>10 tags</span></a></li>
		<li><a href="/acme/custom"><h2>Custom</h2><p>Optimized for Ollama on Apple silicon.</p><span>vision</span></a></li>
		<li><a href="https://other.example/model"><h2>Not in the library</h2></a></li>
		<li hx-get="/search?page=3"></li>`);
	await expect(
		new OllamaLibrary(signal).search({
			query: " qwen ",
			capabilities: ["tools"],
			sort: "newest",
			size: "8",
			page: 2,
		}),
	).resolves.toMatchObject({
		families: [
			{ name: "qwen3", description: "Local inference", capabilities: ["tools"] },
			{ name: "acme/custom", description: "", capabilities: ["vision"] },
		],
		nextPage: 3,
	});
	expect(fetch).toHaveBeenCalledWith(
		new URL("https://ollama.com/search?c=tools&c=local&o=newest&q=qwen&s=8&page=2"),
		expect.objectContaining({ redirect: "error" }),
	);
});

it("distinguishes no matches from upstream markup it cannot parse", async () => {
	const library = new OllamaLibrary(signal);
	const options = { query: "unknown", capabilities: [], sort: "popular", size: "", page: 1 };
	catalogResponse('<div data-result-count="20"></div>');
	await expect(library.search(options)).rejects.toThrow("Could not read models");
	catalogResponse('<div data-result-count="0"></div>');
	await expect(library.search(options)).resolves.toEqual({ families: [], nextPage: undefined });
	catalogResponse("\n\t");
	await expect(library.search({ ...options, page: 2 })).resolves.toEqual({ families: [], nextPage: undefined });
	await expect(library.search({ ...options, query: "other" })).rejects.toThrow("changed its catalog response");
});

it("deduplicates desktop/mobile tag links and leaves cloud-only tags out of the picker", async () => {
	const library = new OllamaLibrary(signal);
	catalogResponse(`
		<a href="/acme/custom:0.6b">custom:0.6b</a>
		<a href="/acme/custom:0.6b">custom:0.6b • 523MB • 40K context window</a>
		<a href="/acme/custom:0.6b">custom:0.6b • 523MB • 40K context window</a>
		<a href="/acme/custom:large-cloud">custom:large-cloud • 1GB • 128K context window</a>
		<a href="/acme/custom:remote">custom:remote • Cloud • 128K context window</a>`);
	await expect(library.variants("acme/custom")).resolves.toEqual([
		{ id: "acme/custom:0.6b", bytes: 523_000_000, contextWindow: 40 * 1024 },
	]);
	await expect(library.variants("../wrong")).rejects.toThrow("Invalid Ollama model family");
	expect(() => splitOllamaId("acme/custom:large-cloud")).toThrow("Choose a local model");
});

it("lists hardware-dependent aliases and budgets for the larger download", async () => {
	catalogResponse(
		'<a href="/library/mimo-v2.6:9b">9b <span>459a8d86cc84</span> • 6.6GB - 8.7GB • 256K context window</a>',
	);
	await expect(new OllamaLibrary(signal).variants("mimo-v2.6")).resolves.toEqual([
		{
			id: "mimo-v2.6:9b",
			bytes: 8_700_000_000,
			minBytes: 6_600_000_000,
			contextWindow: 256 * 1024,
			manifestId: "459a8d86cc84",
		},
	]);
});

it("rejects remote aliases even when the requested tag is not named cloud", async () => {
	catalogResponse(
		JSON.stringify({
			config: {
				mediaType: "application/vnd.docker.container.image.v1+json",
				size: 256,
				digest: `sha256:${"a".repeat(64)}`,
			},
			layers: [{ mediaType: "application/vnd.ollama.image.remote", size: 128, digest: `sha256:${"b".repeat(64)}` }],
		}),
	);
	await expect(registryDownloadParts("acme/custom", "latest", signal)).rejects.toThrow("not a local download");
});

it("shares searches with equivalent filters without mixing pages or serving expired results", async () => {
	vi.useFakeTimers({ toFake: ["Date"] });
	const library = new OllamaLibrary(signal);
	const fetch = catalogResponse('<div data-result-count="0"></div>');
	const search = { ...DEFAULT_LOCAL_MODEL_SEARCH, query: " qwen ", capabilities: ["tools", "vision"] as const };
	const equivalent = { ...search, query: "qwen", capabilities: ["vision", "tools", "tools"] as const };
	await Promise.all([library.search(search), library.search(equivalent)]);
	await library.search(equivalent);
	expect(fetch).toHaveBeenCalledTimes(1);
	await library.search({ ...search, page: 2 });
	expect(fetch).toHaveBeenCalledTimes(2);
	vi.setSystemTime(Date.now() + 31 * 60_000);
	fetch.mockResolvedValueOnce(
		new Response('<div data-result-count="1"></div><li><a href="/library/new"><h2>New</h2></a></li>'),
	);
	await expect(library.search(search)).resolves.toMatchObject({ families: [{ name: "new" }] });
});

it.each([
	{ lastPage: 3, warmedPages: [1, 2, 3] },
	{ lastPage: 8, warmedPages: [1, 2, 3, 4, 5, 6] },
])("warms up to six catalog pages without reading beyond page $lastPage", async ({ lastPage, warmedPages }) => {
	const library = new OllamaLibrary(signal);
	const pages: number[] = [];
	const pageTwo = Promise.withResolvers<void>();
	vi.stubGlobal("fetch", async (url: URL) => {
		if (url.origin !== "https://ollama.com") throw new Error(`Unexpected request: ${url}`);
		if (url.pathname.endsWith("/tags")) {
			return new Response(`<a href="${url.pathname.replace(/\/tags$/, ":latest")}">latest • 123MB</a>`);
		}
		if (url.pathname !== "/search") throw new Error(`Unexpected request: ${url}`);
		const page = Number(url.searchParams.get("page") ?? 1);
		pages.push(page);
		if (page === 2) await pageTwo.promise;
		if (page > lastPage) return new Response("");
		const count = page === lastPage ? 3 : 20;
		const head = page === 1 ? `<div data-result-count="${count}" data-has-more="true"></div>` : "";
		const rows = Array.from({ length: count }, (_, index) => {
			const name = `model-${page}-${index + 1}`;
			return `<li><a href="/library/${name}"><h2>${name}</h2></a></li>`;
		}).join("");
		const next = page < lastPage ? `<li hx-get="/search?page=${page + 1}" hx-trigger="revealed"></li>` : "";
		return new Response(`${head}${rows}${next}`);
	});
	await expect(library.search(DEFAULT_LOCAL_MODEL_SEARCH)).resolves.toMatchObject({ nextPage: 2 });
	const selected = library.search({ ...DEFAULT_LOCAL_MODEL_SEARCH, page: 2 });
	expect(pages).toEqual([1, 2]);
	pageTwo.resolve();
	await expect(selected).resolves.toMatchObject({ nextPage: 3 });
	await vi.waitFor(() => expect(pages).toEqual(warmedPages));
	const lastWarmPage = warmedPages[warmedPages.length - 1];
	const cached = await library.search({ ...DEFAULT_LOCAL_MODEL_SEARCH, page: lastWarmPage });
	expect(cached.families[0]?.name).toBe(`model-${lastWarmPage}-1`);
	expect(cached.nextPage).toBe(lastWarmPage === lastPage ? undefined : lastWarmPage + 1);
	expect(pages).toEqual(warmedPages);
});

it("shares pending version loads and retries them after an upstream error", async () => {
	const library = new OllamaLibrary(signal);
	const fetch = catalogResponse('<a href="/library/qwen3:latest">latest • 523MB</a>');
	fetch.mockResolvedValueOnce(new Response(null, { status: 503 }));
	const responses = await Promise.allSettled([library.variants("qwen3"), library.variants("qwen3")]);
	expect(responses.map(response => response.status)).toEqual(["rejected", "rejected"]);
	expect(fetch).toHaveBeenCalledTimes(1);
	await expect(library.variants("qwen3")).resolves.toMatchObject([{ id: "qwen3:latest" }]);
	await expect(library.variants("qwen3")).resolves.toMatchObject([{ id: "qwen3:latest" }]);
	expect(fetch).toHaveBeenCalledTimes(2);
});
