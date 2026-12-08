// LinkeDOM's worker entry has no optional native canvas dependency.
import { parseHTML } from "linkedom/worker";
import { z } from "zod";
import {
	type LocalModelVariant,
	OLLAMA_CAPABILITIES,
	OLLAMA_PAGE_WINDOW,
	OLLAMA_SIZES,
	OLLAMA_SORTS,
	type OllamaFamily,
	type OllamaSearchPage,
} from "../shared/local-models";

const LIBRARY = "https://ollama.com";
const REGISTRY = "https://registry.ollama.ai";
const FAMILY = /^(?:[a-z0-9][a-z0-9._-]{0,63}\/)?[a-z0-9][a-z0-9._-]{0,127}$/;
const TAG = /^[\w][\w.-]{0,127}$/;
const searchOptions = z.object({
	query: z.string().trim().max(120),
	capabilities: z.array(z.enum(OLLAMA_CAPABILITIES)).max(OLLAMA_CAPABILITIES.length),
	sort: z.enum(OLLAMA_SORTS),
	size: z.enum(OLLAMA_SIZES),
	page: z.number().int().min(1).max(10_000),
});

export function splitOllamaId(value: unknown): [string, string] {
	if (typeof value === "string" && value.length <= 322) {
		const match = /^([^:]+):([^:]+)$/.exec(value);
		if (match && FAMILY.test(match[1]) && TAG.test(match[2]) && !/(?:^|[-_.])cloud$/i.test(match[2])) {
			return [match[1], match[2]];
		}
	}
	throw new Error("Choose a local model and tag from Ollama Library.");
}

function familyFromPath(path: string): string | undefined {
	const name = path.startsWith("/library/") ? path.slice(9) : path.slice(1);
	if (path.startsWith("/") && FAMILY.test(name)) return name;
}

function pagePath(family: string): string {
	if (!FAMILY.test(family)) throw new Error("Invalid Ollama model family.");
	return family.includes("/") ? `/${family}` : `/library/${family}`;
}

function text(node: Element | null): string {
	return node?.textContent?.trim().replace(/\s+/g, " ") ?? "";
}

// Ollama publishes discovery in HTML, not in the Ollama runtime's /api/tags.
// Parse the same HTMX fragments as the website; no scripts, HTML or external URLs reach the renderer.
export function parseOllamaSearch(html: string, page: number): OllamaSearchPage {
	// Infinite-scroll responses are bare <li> fragments (empty after the last page).
	if (page > 1 && !html.trim()) return { families: [] };
	const { document } = parseHTML(html);
	// With data-has-more, data-result-count counts this page (normally 20), not all matches.
	const count = document.querySelector("[data-result-count]");
	if (page === 1 && !count) throw new Error("Ollama changed its catalog response.");
	const families: OllamaFamily[] = [];
	const names = new Set<string>();
	for (const anchor of document.querySelectorAll("li > a[href]")) {
		const name = familyFromPath(anchor.getAttribute("href") ?? "");
		if (!name || !anchor.querySelector("h2") || names.has(name)) continue;
		names.add(name);
		const badges = new Set(Array.from(anchor.querySelectorAll("span"), node => text(node)));
		const downloads = anchor.querySelector('[title$=" downloads"]')?.getAttribute("title")?.split(" ")[0];
		const description = text(anchor.querySelector("p"));
		families.push({
			name,
			// Keep the model and source link, but don't surface runtime-specific publisher copy.
			description: /\bollama\b/i.test(description) ? "" : description,
			capabilities: OLLAMA_CAPABILITIES.filter(capability => badges.has(capability)),
			downloads,
		});
	}
	if (!families.length && count?.getAttribute("data-result-count") !== "0") {
		throw new Error("Could not read models from Ollama Library.");
	}
	const next = document.querySelector('li[hx-get^="/search?page="]')?.getAttribute("hx-get");
	const nextPage = next ? Number(new URL(next, LIBRARY).searchParams.get("page")) : undefined;
	return { families, nextPage: nextPage === page + 1 && nextPage <= 10_000 ? nextPage : undefined };
}

function tagSizeBytes(value: string, unit: string): number {
	return Math.round(Number(value) * 1000 ** ("KMGT".indexOf(unit[0]) + 1));
}

export function parseOllamaVariants(html: string, family: string): LocalModelVariant[] {
	const { document } = parseHTML(html);
	const prefix = `${pagePath(family)}:`;
	const variants: LocalModelVariant[] = [];
	const seen = new Set<string>();
	let hasTags = false;
	for (const anchor of document.querySelectorAll(`a[href^="${prefix}"]`)) {
		const tag = anchor.getAttribute("href")?.slice(prefix.length) ?? "";
		if (!TAG.test(tag)) continue;
		hasTags = true;
		if (seen.has(tag) || /(?:^|[-_.])cloud$/i.test(tag)) continue;
		// The mobile row includes size and context as text; the duplicate desktop link contains only the ID.
		const fields = text(anchor).split("•");
		const size = /^\s*(\d+(?:\.\d+)?)\s*(KB|MB|GB|TB)(?:\s*[-–]\s*(\d+(?:\.\d+)?)\s*(KB|MB|GB|TB))?\s*$/.exec(
			fields[1] ?? "",
		);
		if (!size) continue; // Cloud variants show usage, not a download size.
		const bytes = tagSizeBytes(size[3] ?? size[1], size[4] ?? size[2]);
		const minBytes = size[3] ? tagSizeBytes(size[1], size[2]) : undefined;
		if (
			!Number.isSafeInteger(bytes) ||
			bytes <= 0 ||
			(minBytes !== undefined && (minBytes <= 0 || minBytes > bytes))
		) {
			continue;
		}
		const context = /^\s*(\d+(?:\.\d+)?)\s*([KM]?)\s+context\b/.exec(fields[2] ?? "");
		seen.add(tag);
		variants.push({
			id: `${family}:${tag}`,
			bytes,
			minBytes,
			manifestId: /\b([a-f0-9]{12})$/.exec(fields[0].trimEnd())?.[1],
			contextWindow: context
				? Math.floor(Number(context[1]) * (context[2] === "M" ? 1048576 : context[2] === "K" ? 1024 : 1))
				: undefined,
		});
	}
	if (!hasTags) throw new Error("Ollama changed its model tag response.");
	return variants;
}

async function request(url: URL, signal: AbortSignal, headers?: HeadersInit): Promise<Response> {
	const response = await fetch(url, {
		headers,
		redirect: "error",
		signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]),
	});
	if (!response.ok) {
		await response.body?.cancel();
		throw new Error(`Ollama ${url.pathname}: HTTP ${response.status}`);
	}
	return response;
}

const LIBRARY_TTL_MS = 30 * 60_000;
const PRELOAD_FAMILIES = 6;

class LibraryCache<T> {
	readonly #entries = new Map<string, { value: T; expires: number }>();
	readonly #pending = new Map<string, Promise<T>>();
	readonly #capacity: number;

	constructor(capacity: number) {
		this.#capacity = capacity;
	}

	get(key: string, load: () => Promise<T>): Promise<T> {
		const entry = this.#entries.get(key);
		if (entry) {
			this.#entries.delete(key);
			if (entry.expires > Date.now()) {
				this.#entries.set(key, entry);
				return Promise.resolve(entry.value);
			}
		}
		const pending = this.#pending.get(key);
		if (pending) return pending;
		const request = load()
			.then(value => {
				this.#entries.set(key, { value, expires: Date.now() + LIBRARY_TTL_MS });
				if (this.#entries.size > this.#capacity) {
					const oldest = this.#entries.keys().next();
					if (!oldest.done) this.#entries.delete(oldest.value);
				}
				return value;
			})
			.finally(() => this.#pending.delete(key));
		this.#pending.set(key, request);
		return request;
	}
}

export class OllamaLibrary {
	readonly #pages = new LibraryCache<OllamaSearchPage>(32);
	readonly #variants = new LibraryCache<LocalModelVariant[]>(128);
	readonly #signal: AbortSignal;

	constructor(signal: AbortSignal) {
		this.#signal = signal;
	}

	async search(value: unknown): Promise<OllamaSearchPage> {
		const { query, capabilities, sort, size, page } = searchOptions.parse(value);
		const url = new URL("/search", LIBRARY);
		for (const capability of OLLAMA_CAPABILITIES) {
			if (capabilities.includes(capability)) url.searchParams.append("c", capability);
		}
		url.searchParams.append("c", "local");
		if (sort !== "popular") url.searchParams.set("o", sort);
		if (query) url.searchParams.set("q", query);
		if (size) url.searchParams.set("s", size);
		if (page > 1) url.searchParams.set("page", String(page));
		return this.#loadPage(url, page);
	}

	#loadPage(url: URL, page: number): Promise<OllamaSearchPage> {
		return this.#pages.get(url.search, async () => {
			const response = await request(url, this.#signal, { "HX-Request": "true", "HX-Target": "searchresults" });
			const result = parseOllamaSearch(await response.text(), page);
			if (url.search === "?c=local") {
				this.#preloadVariants(result.families);
				if (result.nextPage) void this.#preloadPages(new URL(url), result.nextPage);
			}
			return result;
		});
	}

	async variants(family: unknown): Promise<LocalModelVariant[]> {
		if (typeof family !== "string") throw new Error("Invalid Ollama model family.");
		const path = pagePath(family);
		return this.#variants.get(family, async () => {
			const response = await request(new URL(`${path}/tags`, LIBRARY), this.#signal);
			return parseOllamaVariants(await response.text(), family);
		});
	}

	async #preloadPages(url: URL, nextPage: number): Promise<void> {
		while (nextPage <= OLLAMA_PAGE_WINDOW && !this.#signal.aborted) {
			url.searchParams.set("page", String(nextPage));
			const result = await this.#loadPage(url, nextPage).catch(() => undefined);
			if (!result?.nextPage) return;
			nextPage = result.nextPage;
		}
	}

	#preloadVariants(families: readonly OllamaFamily[]): void {
		let index = 0;
		const limit = Math.min(PRELOAD_FAMILIES, families.length);
		const worker = async () => {
			while (index < limit && !this.#signal.aborted) {
				await this.variants(families[index++].name).catch(() => {});
			}
		};
		void worker();
		void worker();
	}
}

const manifestLayer = z.object({
	mediaType: z.string(),
	size: z.number().int().nonnegative().safe(),
	digest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
});
const manifest = z.object({ config: manifestLayer, layers: z.array(manifestLayer) });

export async function registryDownloadParts(
	family: string,
	tag: string,
	signal: AbortSignal,
): Promise<Map<string, number>> {
	const name = family.includes("/") ? family : `library/${family}`;
	const response = await request(new URL(`/v2/${name}/manifests/${tag}`, REGISTRY), signal, {
		Accept: "application/vnd.docker.distribution.manifest.v2+json",
	});
	const { config, layers } = manifest.parse(await response.json());
	if (!layers.length || layers.some(layer => layer.mediaType === "application/vnd.ollama.image.remote")) {
		throw new Error("This Ollama tag is not a local download.");
	}
	return new Map([config, ...layers].map(layer => [layer.digest, layer.size]));
}
