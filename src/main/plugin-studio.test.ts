import {
	cpSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { PluginStudio } from "./plugin-studio";

const directories: string[] = [];
function directory(): string {
	const path = mkdtempSync(join(realpathSync(tmpdir()), "wisa-plugin-studio-"));
	directories.push(path);
	return path;
}
function files(id = "brief", text = "Summarize the current project."): Record<string, string> {
	return {
		".claude-plugin/plugin.json": JSON.stringify({
			name: id,
			version: "1.0.0",
			description: "A useful context brief",
		}),
		"commands/brief.md": text,
	};
}
function save(studio: PluginStudio, source = files(), expectedRevision?: string) {
	const result = studio.execute({ action: "save", id: "brief", files: source, expectedRevision });
	if (!result.plugin) throw new Error("Save did not return a plugin");
	return result.plugin;
}
afterEach(() => {
	for (const path of directories.splice(0)) rmSync(path, { recursive: true, force: true });
});

describe("Plugin Studio native source lifecycle", () => {
	it("persists complete revisions, rejects stale saves, replaces files and rolls back after restart", () => {
		const root = directory();
		const changed: unknown[] = [];
		const studio = new PluginStudio(root, snapshot => changed.push(snapshot));
		const first = save(studio, { ...files(), "assets/notes.txt": "old" });
		const second = save(studio, files("brief", "New summary"), first.revision);
		expect(second.files["assets/notes.txt"]).toBeUndefined();
		expect(() => save(studio, files(), first.revision)).toThrow("Revision conflict");
		const restored = new PluginStudio(root);
		expect(restored.execute({ action: "read", id: "brief", revision: first.revision }).plugin?.files).toEqual(
			first.files,
		);
		expect(() =>
			restored.execute({
				action: "rollback",
				id: "brief",
				revision: first.revision,
				expectedRevision: first.revision,
			}),
		).toThrow("Revision conflict");
		const rolled = restored.execute({
			action: "rollback",
			id: "brief",
			revision: first.revision,
			expectedRevision: second.revision,
		}).plugin;
		expect(rolled?.files).toEqual(first.files);
		expect(rolled?.revisions).toHaveLength(2);
		expect(new PluginStudio(root).snapshot().plugins[0].revision).toBe(first.revision);
		expect(changed).toHaveLength(2);
	});
	it("refreshes revision comparisons across concurrent Studio instances", () => {
		const root = directory();
		const a = new PluginStudio(root);
		const b = new PluginStudio(root);
		const first = save(a);
		const second = save(b, files("brief", "Other editor"), first.revision);
		expect(() => save(a, files("brief", "Stale editor"), first.revision)).toThrow("Revision conflict");
		expect(a.execute({ action: "read", id: "brief" }).plugin?.revision).toBe(second.revision);
	});
	it("does not expose mutable references and deduplicates identical source", () => {
		const studio = new PluginStudio(directory());
		const first = save(studio);
		first.files["commands/brief.md"] = "mutated";
		first.revisions.length = 0;
		const same = save(studio, files(), first.revision);
		expect(same.revisions).toHaveLength(1);
		expect(same.files).toEqual(files());
		expect(studio.snapshot().plugins[0]).not.toHaveProperty("files");
	});
	it("roundtrips a portable selected revision without state and never overwrites imports", () => {
		const source = new PluginStudio(directory());
		const first = save(source);
		save(source, files("brief", "Later"), first.revision);
		const serialized = source.serialize("brief", first.revision);
		expect(Object.keys(JSON.parse(serialized))).toEqual(["format", "version", "id", "files"]);
		const target = new PluginStudio(directory());
		const imported = target.importBundle(serialized).plugin;
		expect(imported?.files).toEqual(first.files);
		expect(imported?.revision).toBe(first.revision);
		expect(target.serialize("brief", imported?.revision)).toBe(serialized);
		expect(() => target.importBundle(serialized)).toThrow("already exists");
		expect(target.snapshot().plugins).toHaveLength(1);
		for (const value of [
			"{}",
			"[]",
			'{"format":"other","version":1}',
			serialized.replace('"version": 1', '"version": 2'),
		])
			expect(() => target.importBundle(value)).toThrow();
	});
	it("generates useful noncolliding prompt-only examples", () => {
		const studio = new PluginStudio(directory());
		const one = studio.execute({ action: "example" }).plugin;
		const two = studio.execute({ action: "example" }).plugin;
		expect(one?.id).toBe("quick-brief");
		expect(two?.id).toBe("quick-brief-2");
		expect(one?.files["commands/quick-brief.md"]).toContain("checks actually run");
		expect(JSON.parse(two?.files[".claude-plugin/plugin.json"] ?? "{}").name).toBe(two?.id);
	});
	it("bounds revisions without silently discarding history", () => {
		const studio = new PluginStudio(directory());
		let current = save(studio);
		for (let i = 1; i < 32; i++) current = save(studio, files("brief", `Revision ${i}`), current.revision);
		expect(() => save(studio, files("brief", "Overflow"), current.revision)).toThrow("32 revisions");
		expect(studio.snapshot().plugins[0].revisions).toHaveLength(32);
	});
});

describe("Plugin Studio input and persistence boundaries", () => {
	it.each(["", "A", "a_b", "a--b", "-a", "a-", "a/b", "a".repeat(65), "constructor"])(
		"rejects noncanonical id %s",
		id => {
			const studio = new PluginStudio(directory());
			expect(() => studio.execute({ action: "save", id, files: files(id) })).toThrow();
			expect(studio.snapshot().plugins).toEqual([]);
		},
	);
	it.each([
		"../escape",
		"/escape",
		"a//b",
		"a/./b",
		"a/../b",
		"a\\b",
		"C:/file",
		"a:b",
		"a\0b",
		"__proto__/x",
		"a/constructor",
		"node_modules/x",
		".git/config",
		"CON.txt",
		"a. ",
		"a.",
		"a?b",
		"secrets.json",
		".env.local",
		"id_rsa",
		"assets/key.pem",
	])("rejects unsafe or credential path %s", path => {
		const studio = new PluginStudio(directory());
		expect(() => save(studio, { ...files(), [path]: "text" })).toThrow();
	});
	it("rejects case-fold and file/directory collisions, malformed manifests and nontext", () => {
		const studio = new PluginStudio(directory());
		for (const source of [
			{ ...files(), "assets/A.txt": "a", "assets/a.txt": "b" },
			{ ...files(), assets: "a", "assets/a.txt": "b" },
			{ ...files(), ".claude-plugin/plugin.json": "{}" },
			{
				...files(),
				".claude-plugin/plugin.json": JSON.stringify({ name: "other", version: "1.0.0", description: "x" }),
			},
			{ ...files(), "assets/binary": "a\0b" },
			{ ...files(), "assets/invalid": "\ud800" },
			JSON.parse('{"__proto__":"pollution"}'),
		])
			expect(() => save(studio, source)).toThrow();
		expect(studio.snapshot().plugins).toEqual([]);
	});
	it("enforces UTF-8 byte boundaries, file count and total size", () => {
		const studio = new PluginStudio(directory());
		const first = save(studio, { ...files(), "assets/limit.txt": "é".repeat(256 * 1024) });
		expect(() =>
			save(studio, { ...files(), "assets/limit.txt": `${"é".repeat(256 * 1024)}a` }, first.revision),
		).toThrow("512 KiB");
		const many = files();
		for (let i = 0; i < 127; i++) many[`assets/${i}.txt`] = "x";
		expect(() => save(studio, many, first.revision)).toThrow("128 files");
		const large = files();
		for (let i = 0; i < 4; i++) large[`assets/${i}.txt`] = "x".repeat(512 * 1024);
		expect(() => save(studio, large, first.revision)).toThrow("2 MiB");
	});
	it("accepts native extension/MCP source as inert text but rejects install steps and embedded credentials", () => {
		const studio = new PluginStudio(directory());
		const source = {
			...files(),
			"package.json": JSON.stringify({ name: "brief", version: "1.0.0", omp: { extensions: ["./extension.ts"] } }),
			"extension.ts": 'throw new Error("must never execute");',
			".mcp.json": JSON.stringify({
				mcpServers: { local: { command: "node", args: ["server.js"], env: { API_KEY: `\${BRIEF_API_KEY}` } } },
			}),
		};
		const first = save(studio, source);
		expect(first.executableFiles).toEqual(expect.arrayContaining(["extension.ts", "package.json", ".mcp.json"]));
		for (const key of [
			"scripts",
			"dependencies",
			"devDependencies",
			"optionalDependencies",
			"peerDependencies",
			"workspaces",
		])
			expect(() =>
				save(
					studio,
					{ ...source, "package.json": JSON.stringify({ name: "brief", version: "1.0.0", [key]: {} }) },
					first.revision,
				),
			).toThrow("not supported");
		expect(() =>
			save(studio, { ...source, "assets/config.json": '{"apiKey":"actual-private-token"}' }, first.revision),
		).toThrow("credentials");
		expect(() =>
			save(studio, { ...source, "assets/data.txt": "-----BEGIN PRIVATE KEY-----" }, first.revision),
		).toThrow("credentials");
	});
	it("fails closed and preserves malformed or tampered persistence", () => {
		const root = directory();
		const path = join(root, "plugin-studio.json");
		for (const corrupt of [
			'{"version":1,"plugins":[',
			'{"version":2,"plugins":[]}',
			'{"version":1,"plugins":[{"id":"brief","current":"missing","revisions":[]}]}',
		]) {
			writeFileSync(path, corrupt);
			expect(() => new PluginStudio(root)).toThrow();
			expect(readFileSync(path, "utf8")).toBe(corrupt);
		}
		rmSync(path);
		save(new PluginStudio(root));
		const data = JSON.parse(readFileSync(path, "utf8"));
		data.plugins[0].revisions[0].files["commands/brief.md"] = "tamper";
		const corrupt = JSON.stringify(data);
		writeFileSync(path, corrupt);
		expect(() => new PluginStudio(root)).toThrow("Corrupt");
		expect(readFileSync(path, "utf8")).toBe(corrupt);
	});
	it("refuses symlink storage and never follows prepared symlinks", () => {
		const root = directory();
		const outside = directory();
		symlinkSync(outside, join(root, "linked"), process.platform === "win32" ? "junction" : "dir");
		expect(() => new PluginStudio(join(root, "linked"))).toThrow("Symlink");
		const studio = new PluginStudio(root);
		const first = save(studio);
		mkdirSync(join(root, "catalog"));
		symlinkSync(outside, join(root, "catalog", "revisions"), process.platform === "win32" ? "junction" : "dir");
		expect(() => studio.prepare("brief", first.revision)).toThrow("Symlink");
	});
});

describe("Plugin Studio immutable native marketplace preparation", () => {
	it("keeps one stable catalog, independent immutable revisions and consistent cache-busting manifests", () => {
		const root = directory();
		const studio = new PluginStudio(root);
		const source = {
			...files(),
			"package.json": JSON.stringify({ name: "brief", version: "1.0.0", omp: { extensions: ["./extension.ts"] } }),
			"extension.ts": 'throw new Error("not executed");',
		};
		const first = save(studio, source);
		const prepared = studio.prepare("brief", first.revision);
		const catalogPath = join(prepared.source, ".claude-plugin", "marketplace.json");
		const catalog = JSON.parse(readFileSync(catalogPath, "utf8"));
		const nativeRoot = join(prepared.source, catalog.plugins[0].source);
		const originalPrepared = readFileSync(join(nativeRoot, ".claude-plugin", "plugin.json"), "utf8");
		const nativeManifest = JSON.parse(originalPrepared);
		expect(nativeManifest.version).toBe(`1.0.0+wisa.${first.revision}`);
		expect(JSON.parse(readFileSync(join(nativeRoot, "package.json"), "utf8")).version).toBe(nativeManifest.version);
		expect(catalog.plugins[0].version).toBe(nativeManifest.version);
		expect(prepared.pluginId).toBe(`brief@${prepared.marketplace}`);
		expect(studio.execute({ action: "read", id: "brief" }).plugin?.files).toEqual(source);
		const second = save(studio, { ...source, "commands/brief.md": "Second revision" }, first.revision);
		expect(readFileSync(catalogPath, "utf8")).toBe(`${JSON.stringify(catalog, null, 2)}\n`);
		const preparedSecond = studio.prepare("brief", second.revision);
		expect(preparedSecond).toEqual(prepared);
		expect(readFileSync(join(nativeRoot, ".claude-plugin", "plugin.json"), "utf8")).toBe(originalPrepared);
		expect(JSON.parse(readFileSync(catalogPath, "utf8")).plugins[0].source).not.toBe(catalog.plugins[0].source);
		const restored = new PluginStudio(root);
		expect(restored.prepare("brief", first.revision)).toEqual(prepared);
		expect(readFileSync(join(nativeRoot, ".claude-plugin", "plugin.json"), "utf8")).toBe(originalPrepared);
		restored.execute({ action: "delete", id: "brief", expectedRevision: second.revision });
		expect(restored.snapshot().plugins).toEqual([]);
		expect(readFileSync(join(nativeRoot, ".claude-plugin", "plugin.json"), "utf8")).toBe(originalPrepared);
	});
	it("keeps installed pack identity when its profile moves", () => {
		const legacy = directory();
		const studio = new PluginStudio(legacy);
		const first = save(studio);
		const original = studio.prepare("brief", first.revision);
		const canonical = directory();
		cpSync(legacy, canonical, { recursive: true });
		const migrated = new PluginStudio(canonical);
		const next = save(migrated, files("brief", "Updated after moving"), first.revision);
		expect(migrated.prepare("brief", next.revision)).toEqual({ ...original, source: join(canonical, "catalog") });
	});
	it("retains other published plugins and rejects modified snapshots instead of rewriting them", () => {
		const studio = new PluginStudio(directory());
		const first = save(studio);
		const prepared = studio.prepare("brief", first.revision);
		const example = studio.execute({ action: "example" }).plugin;
		studio.prepare(example?.id, example?.revision);
		const catalogPath = join(prepared.source, ".claude-plugin", "marketplace.json");
		const catalog = JSON.parse(readFileSync(catalogPath, "utf8"));
		expect(catalog.plugins.map((entry: { name: string }) => entry.name)).toEqual(["brief", "quick-brief"]);
		const path = join(prepared.source, catalog.plugins[0].source, "commands/brief.md");
		writeFileSync(path, "tampered");
		expect(() => studio.prepare("brief", first.revision)).toThrow("modified");
		expect(readFileSync(path, "utf8")).toBe("tampered");
	});
});
