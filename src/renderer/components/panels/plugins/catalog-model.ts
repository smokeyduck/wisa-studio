/** Pure helpers behind the Plugins page: display names, search and filtering. */

import { DEFAULT_CATALOGS } from "../../../../shared/agent-pack-catalogs";
import { pluginLogoOwner } from "../../../../shared/plugin-source";
import type { RpcMarketplaceInfo, RpcMarketplacePluginInfo } from "../../../../shared/rpc-types";

export const OPENAI_MARKETPLACE = "openai-curated";

export type PluginAction = "install" | "uninstall" | "upgrade";

export interface CatalogPlugin {
	/** `name@marketplace`, the same id the agent uses for an installed plugin. */
	id: string;
	marketplace: string;
	marketplaceSource: string;
	title: string;
	logoOwner: string | null;
	info: RpcMarketplacePluginInfo;
}

export interface CatalogFilter {
	query: string;
	view: "all" | "installed";
	/** Category id; empty string means uncategorized, null means every category. */
	category: string | null;
	/** Catalog name, or null for every catalog. */
	catalog: string | null;
}

/** Words a slug spells in lowercase that nobody writes that way in a title. */
const UPPERCASE_WORDS = new Set([
	"ai",
	"api",
	"aws",
	"cli",
	"crm",
	"gcp",
	"llm",
	"lsp",
	"mcp",
	"pm",
	"pr",
	"sdk",
	"seo",
	"sql",
	"ui",
]);

export function humanizePluginName(name: string): string {
	return name
		.split(/[-_\s]+/)
		.filter(Boolean)
		.map(word =>
			UPPERCASE_WORDS.has(word.toLowerCase()) ? word.toUpperCase() : word[0].toUpperCase() + word.slice(1),
		)
		.join(" ");
}

export function toCatalogPlugin(marketplace: RpcMarketplaceInfo, info: RpcMarketplacePluginInfo): CatalogPlugin {
	return {
		id: `${info.name}@${marketplace.name}`,
		marketplace: marketplace.name,
		marketplaceSource: marketplace.source,
		title: info.displayName?.trim() || humanizePluginName(info.name) || info.name,
		logoOwner: pluginLogoOwner(info, marketplace.source),
		info,
	};
}

function matchesQuery(plugin: CatalogPlugin, terms: string[]): boolean {
	if (terms.length === 0) return true;
	const { info } = plugin;
	const haystack = [
		plugin.title,
		plugin.marketplace,
		info.name,
		info.description,
		info.author,
		info.category,
		...(info.tags ?? []),
	]
		.filter(Boolean)
		.join(" ")
		.toLowerCase();
	return terms.every(term => haystack.includes(term));
}

/** Where a plugin is hosted outside its catalog, or null when it lives in the catalog's own repository. */
function remoteOrigin({ source }: RpcMarketplacePluginInfo): string | null {
	if (source === undefined || typeof source === "string") return null;
	switch (source.source) {
		case "github":
			return `github:${source.repo.toLowerCase()}`;
		case "url":
			return `git:${source.url.toLowerCase().replace(/\.git$/, "")}`;
		case "git-subdir":
			return `git:${source.url.toLowerCase().replace(/\.git$/, "")}#${source.path}`;
		case "npm":
			return `npm:${source.package}`;
	}
}

function isSamePlugin(a: RpcMarketplacePluginInfo, b: RpcMarketplacePluginInfo): boolean {
	if (a.name !== b.name) return false;
	const origin = remoteOrigin(a);
	if (origin !== null && origin === remoteOrigin(b)) return true;
	return Boolean(a.description) && a.description === b.description;
}

const defaultCatalogRank = new Map(DEFAULT_CATALOGS.map(({ name }, rank) => [name.toLowerCase(), rank]));

function precedesAsDefault(candidate: CatalogPlugin, current: CatalogPlugin): boolean {
	const candidateRank = defaultCatalogRank.get(candidate.marketplace.toLowerCase());
	if (candidateRank === undefined) return false;
	const currentRank = defaultCatalogRank.get(current.marketplace.toLowerCase());
	return currentRank !== undefined && candidateRank < currentRank;
}

/**
 * One card per plugin when several catalogs list it: the installed copy, or else
 * the earlier default, or the first encountered when either catalog is custom.
 * An upgraded registry may list the defaults in a different order. A shared name
 * isn't enough to identify a plugin, and two installed copies both stay so either
 * can be removed.
 */
export function dedupeCatalog(plugins: readonly CatalogPlugin[]): CatalogPlugin[] {
	const kept: CatalogPlugin[] = [];
	const byName = new Map<string, number[]>();
	for (const plugin of plugins) {
		const { name } = plugin.info;
		let candidates = byName.get(name);
		if (!candidates) {
			candidates = [];
			byName.set(name, candidates);
		}
		const twin = candidates.find(index => isSamePlugin(kept[index].info, plugin.info));
		if (twin === undefined || (plugin.info.installed && kept[twin].info.installed)) {
			candidates.push(kept.length);
			kept.push(plugin);
		} else if (plugin.info.installed || (!kept[twin].info.installed && precedesAsDefault(plugin, kept[twin]))) {
			kept[twin] = plugin;
		}
	}
	return kept;
}

export function catalogCategory(plugin: CatalogPlugin): string {
	return plugin.info.category?.trim() ?? "";
}

/** Plugins matching every filter, in title order. */
export function filterCatalog(plugins: readonly CatalogPlugin[], filter: CatalogFilter): CatalogPlugin[] {
	const terms = filter.query.toLowerCase().split(/\s+/).filter(Boolean);
	const matches = plugins.filter(
		plugin =>
			(filter.view === "all" || plugin.info.installed) &&
			(filter.catalog === null || plugin.marketplace === filter.catalog) &&
			matchesQuery(plugin, terms),
	);
	const unique = filter.catalog === null ? dedupeCatalog(matches) : matches;
	return (
		filter.category === null ? unique : unique.filter(plugin => catalogCategory(plugin) === filter.category)
	).sort((a, b) => a.title.localeCompare(b.title));
}

/** Categories present in the catalog, most plugins first. */
export function catalogCategories(plugins: readonly CatalogPlugin[]): Array<{ id: string; count: number }> {
	const counts = new Map<string, number>();
	for (const plugin of plugins) {
		const category = catalogCategory(plugin);
		counts.set(category, (counts.get(category) ?? 0) + 1);
	}
	return [...counts]
		.map(([id, count]) => ({ id, count }))
		.sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));
}

/**
 * Removes images from a README, including image links such as badges. The page's
 * content security policy blocks remote images, so they would only show as broken.
 */
export function stripReadmeImages(markdown: string): string {
	return markdown
		.replace(/\[\s*!\[[^\]]*\]\([^)]*\)\s*\]\([^)]*\)/g, "")
		.replace(/!\[[^\]]*\]\([^)]*\)/g, "")
		.replace(/<img\b[^>]*>/gi, "")
		.replace(/\n{3,}/g, "\n\n")
		.trim();
}
