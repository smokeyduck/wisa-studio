import { createHash, randomUUID } from "node:crypto";
import {
	closeSync,
	existsSync,
	mkdirSync,
	openSync,
	readFileSync,
	renameSync,
	statSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";
import type { AppPluginPackage, AppPluginsSnapshot, InstalledAppPlugin } from "../shared/app-plugins";

export const APP_PLUGIN_PACKAGE_LIMIT = 8 * 1024 * 1024;
export const APP_PLUGIN_STORAGE_LIMIT = 1024 * 1024;
const STORE_LIMIT = 320 * 1024 * 1024;
export function record(value: unknown): Record<string, unknown> {
	if (!value || typeof value !== "object" || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype)
		throw new Error("Expected plain object");
	return value as Record<string, unknown>;
}
export function exact(value: Record<string, unknown>, keys: string[]): void {
	if (Object.keys(value).some(key => !keys.includes(key))) throw new Error("Unknown field");
}
function text(value: unknown, max: number, empty = false): string {
	if (
		typeof value !== "string" ||
		(!empty && !value.trim()) ||
		value.length > max ||
		/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(value)
	)
		throw new Error("Invalid text");
	return value;
}
export function pluginId(value: unknown): string {
	if (typeof value !== "string" || !/^[a-z][a-z0-9-]{0,63}$/.test(value)) throw new Error("Invalid plugin ID");
	return value;
}
export function jsonBytes(value: unknown, limit: number): string {
	const seen = new Set<object>();
	function visit(item: unknown, depth: number): void {
		if (depth > 32) throw new Error("JSON nesting limit");
		if (item === null || typeof item === "string" || typeof item === "boolean") return;
		if (typeof item === "number" && Number.isFinite(item)) return;
		if (typeof item !== "object" || !item || seen.has(item)) throw new Error("Invalid JSON value");
		seen.add(item);
		if (Array.isArray(item)) for (const child of item) visit(child, depth + 1);
		else for (const child of Object.values(record(item))) visit(child, depth + 1);
		seen.delete(item);
	}
	visit(value, 0);
	const result = JSON.stringify(value);
	if (Buffer.byteLength(result) > limit) throw new Error("JSON size limit");
	return result;
}
export function parseAppPlugin(value: unknown): AppPluginPackage {
	jsonBytes(value, APP_PLUGIN_PACKAGE_LIMIT);
	const source = record(value);
	exact(source, ["format", "manifest", "files"]);
	if (source.format !== "wisa-app-plugin") throw new Error("Invalid Plugin package format");
	const m = record(source.manifest);
	exact(m, ["apiVersion", "id", "name", "version", "description", "author", "permissions", "contributes"]);
	if (m.apiVersion !== 1) throw new Error("Unsupported Plugin API version");
	pluginId(m.id);
	text(m.name, 128);
	text(m.version, 64);
	text(m.description, 2048, true);
	if (m.author !== undefined) text(m.author, 256);
	if (m.permissions !== undefined) {
		const permissions = record(m.permissions);
		exact(permissions, ["network"]);
		if (permissions.network !== undefined) {
			if (!Array.isArray(permissions.network) || permissions.network.length > 32)
				throw new Error("Invalid network permissions");
			for (const origin of permissions.network) {
				const url = new URL(text(origin, 2048));
				if (!["https:", "http:"].includes(url.protocol) || url.origin !== origin || url.username || url.password)
					throw new Error("Network permissions must be exact HTTP origins");
			}
		}
	}
	const files = record(source.files);
	if (Object.keys(files).length < 1 || Object.keys(files).length > 32) throw new Error("Invalid file count");
	for (const [path, html] of Object.entries(files)) {
		if (
			!/^[a-zA-Z0-9_-][a-zA-Z0-9_/-]*\.html$/.test(path) ||
			path.includes("//") ||
			path.split("/").some(part => part === "." || part === "..") ||
			path.length > 192
		)
			throw new Error("Invalid HTML entry path");
		if (typeof html !== "string" || !html.trim() || html.length > APP_PLUGIN_PACKAGE_LIMIT || html.includes("\u0000"))
			throw new Error("Invalid HTML source");
	}
	if (!Array.isArray(m.contributes) || m.contributes.length < 1 || m.contributes.length > 32)
		throw new Error("Invalid contributions");
	const ids = new Set<string>();
	for (const item of m.contributes) {
		const surface = record(item);
		exact(surface, ["id", "title", "entry", "kind", ...(surface.kind === "component" ? ["slot", "height"] : [])]);
		const id = pluginId(surface.id);
		if (ids.has(id)) throw new Error("Duplicate surface ID");
		ids.add(id);
		text(surface.title, 128);
		if (typeof surface.entry !== "string" || !Object.hasOwn(files, surface.entry))
			throw new Error("Missing HTML entry");
		if (!["panel", "sidebar", "view", "component"].includes(String(surface.kind)))
			throw new Error("Invalid surface kind");
		if (
			surface.kind === "component" &&
			(!["workspace.header", "workspace.footer", "sidebar.footer"].includes(String(surface.slot)) ||
				!Number.isInteger(surface.height) ||
				Number(surface.height) < 48 ||
				Number(surface.height) > 320)
		)
			throw new Error("Invalid component slot/height");
	}
	// Return a detached JSON tree: callers cannot mutate validated source after consent.
	return JSON.parse(JSON.stringify(value)) as AppPluginPackage;
}
export function packageRevision(pkg: AppPluginPackage): string {
	return createHash("sha256").update(JSON.stringify(pkg)).digest("hex");
}
interface Entry {
	source: AppPluginPackage;
	revision: string;
	enabled: boolean;
	storage: Record<string, unknown>;
}
interface Data {
	version: 1;
	plugins: Entry[];
}

/** One atomic file keeps source, approval and private storage in a single consistent transaction. */
export class AppPluginStore {
	#data?: Data;
	#failure?: Error;
	readonly #path: string;
	constructor(readonly directory: string) {
		this.#path = join(directory, "app-plugins.json");
	}
	#load(): Data {
		if (this.#failure) throw this.#failure;
		if (this.#data) return this.#data;
		try {
			if (!existsSync(this.#path)) {
				this.#data = { version: 1, plugins: [] };
				return this.#data;
			}
			if (statSync(this.#path).size > STORE_LIMIT) throw new Error("Plugin store size limit");
			const raw = record(JSON.parse(readFileSync(this.#path, "utf8")));
			exact(raw, ["version", "plugins"]);
			if (raw.version !== 1 || !Array.isArray(raw.plugins) || raw.plugins.length > 32)
				throw new Error("Invalid Plugin store");
			const ids = new Set<string>();
			const plugins = raw.plugins.map(value => {
				const row = record(value);
				exact(row, ["source", "revision", "enabled", "storage"]);
				const source = parseAppPlugin(row.source);
				if (
					ids.has(source.manifest.id) ||
					row.revision !== packageRevision(source) ||
					typeof row.enabled !== "boolean"
				)
					throw new Error("Invalid persisted Plugin revision");
				ids.add(source.manifest.id);
				const storage = record(row.storage);
				jsonBytes(storage, APP_PLUGIN_STORAGE_LIMIT);
				return { source, revision: row.revision, enabled: row.enabled, storage } as Entry;
			});
			this.#data = { version: 1, plugins };
			return this.#data;
		} catch (error) {
			this.#failure = new Error(`Plugin store is unreadable; original data preserved: ${String(error)}`);
			throw this.#failure;
		}
	}
	#commit(plugins: Entry[]): void {
		const data: Data = { version: 1, plugins };
		const encoded = JSON.stringify(data);
		if (Buffer.byteLength(encoded) > STORE_LIMIT) throw new Error("Plugin store size limit");
		mkdirSync(this.directory, { recursive: true, mode: 0o700 });
		const temporary = `${this.#path}.${randomUUID()}.tmp`;
		try {
			const fd = openSync(temporary, "wx", 0o600);
			try {
				writeFileSync(fd, encoded, "utf8");
			} finally {
				closeSync(fd);
			}
			renameSync(temporary, this.#path);
			this.#data = data;
		} finally {
			if (existsSync(temporary)) unlinkSync(temporary);
		}
	}
	snapshot(): AppPluginsSnapshot {
		return {
			plugins: this.#load().plugins.map(entry => ({
				manifest: structuredClone(entry.source.manifest),
				revision: entry.revision,
				enabled: entry.enabled,
			})),
		};
	}
	install(source: AppPluginPackage, enabled = true): void {
		const pkg = parseAppPlugin(source);
		const entries = this.#load().plugins;
		const old = entries.find(entry => entry.source.manifest.id === pkg.manifest.id);
		if (!old && entries.length >= 32) throw new Error("Installed Plugin limit");
		const next = { source: pkg, revision: packageRevision(pkg), enabled, storage: old?.storage ?? {} };
		this.#commit([...entries.filter(entry => entry !== old), next]);
	}
	setEnabled(id: string, enabled: boolean): void {
		this.get(id);
		this.#commit(
			this.#load().plugins.map(entry => (entry.source.manifest.id === id ? { ...entry, enabled } : entry)),
		);
	}
	remove(id: string): void {
		this.get(id);
		this.#commit(this.#load().plugins.filter(entry => entry.source.manifest.id !== id));
	}
	get(id: string): InstalledAppPlugin {
		pluginId(id);
		const entry = this.#load().plugins.find(item => item.source.manifest.id === id);
		if (!entry) throw new Error("Plugin not installed");
		return { manifest: structuredClone(entry.source.manifest), revision: entry.revision, enabled: entry.enabled };
	}
	assertActive(id: string, revision: string): void {
		const item = this.get(id);
		if (!item.enabled || item.revision !== revision) throw new Error("Plugin permission revoked");
	}
	html(id: string, revision: string, surfaceId: string): string {
		this.assertActive(id, revision);
		const entry = this.#load().plugins.find(item => item.source.manifest.id === id);
		const surface = entry?.source.manifest.contributes.find(item => item.id === surfaceId);
		if (!entry || !surface) throw new Error("Unknown Plugin surface");
		return entry.source.files[surface.entry];
	}
	storageGet(id: string, revision: string, key: string): unknown {
		this.assertActive(id, revision);
		const storage = this.#load().plugins.find(item => item.source.manifest.id === id)?.storage;
		return storage && Object.hasOwn(storage, key) ? structuredClone(storage[key]) : null;
	}
	storageSet(id: string, revision: string, key: string, value: unknown): void {
		this.assertActive(id, revision);
		const plugins = this.#load().plugins.map(entry => {
			if (entry.source.manifest.id !== id) return entry;
			const storage = { ...entry.storage, [key]: JSON.parse(jsonBytes(value, APP_PLUGIN_STORAGE_LIMIT)) };
			jsonBytes(storage, APP_PLUGIN_STORAGE_LIMIT);
			return { ...entry, storage };
		});
		this.#commit(plugins);
	}
}
