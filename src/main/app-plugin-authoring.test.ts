import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { APP_PLUGIN_AUTHORING_TOOL, APP_PLUGIN_EXAMPLE } from "../shared/app-plugin-authoring";
import { AppPluginAuthoring } from "./app-plugin-authoring";
import { AppPluginStore } from "./app-plugin-store";

const directories: string[] = [];
function setup() {
	const directory = mkdtempSync(join(tmpdir(), "wisa-plugin-drafts-"));
	directories.push(directory);
	const changed = vi.fn();
	return { directory, changed, drafts: new AppPluginAuthoring(directory, changed) };
}
afterEach(() => {
	for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true });
});
describe("application Plugin source authoring", () => {
	it("persists immutable revisions atomically, rejects stale updates and broadcasts source summaries", () => {
		const { directory, drafts, changed } = setup();
		const first = drafts.execute({ action: "save", package: APP_PLUGIN_EXAMPLE }).draft!;
		expect(changed).toHaveBeenCalledWith(drafts.snapshot());
		const source = structuredClone(APP_PLUGIN_EXAMPLE);
		source.files["notes.html"] += "<p>Updated</p>";
		expect(() => drafts.execute({ action: "save", package: source })).toThrow("revision changed");
		const next = drafts.execute({ action: "save", package: source, expectedRevision: first.revision }).draft!;
		expect(next.revision).not.toBe(first.revision);
		expect(() => drafts.read(source.manifest.id, first.revision)).toThrow("revision changed");
		expect(new AppPluginAuthoring(directory).read(source.manifest.id)).toEqual(next);
		const stored = JSON.parse(readFileSync(join(directory, "drafts.json"), "utf8"));
		expect(stored.revisions).toEqual([first, next]);
		next.source.files["notes.html"] = "mutated";
		expect(drafts.read(source.manifest.id).source).toEqual(source);
		expect(new AppPluginStore(directory).snapshot().plugins).toEqual([]);
	});
	it("example saves real SDK source without installing; rejects forbidden tool actions and invalid source", () => {
		const { drafts } = setup();
		expect(drafts.execute({ action: "example" }).draft?.source).toEqual(APP_PLUGIN_EXAMPLE);
		expect(drafts.snapshot().drafts).toHaveLength(1);
		expect(drafts.execute({ action: "example" }).draft).toEqual(drafts.read("quick-notes"));
		for (const action of ["install", "export", "import", "delete", "enable"])
			expect(() => drafts.execute({ action })).toThrow("cannot");
		expect(() =>
			drafts.execute({ action: "save", package: { ...APP_PLUGIN_EXAMPLE, format: "agent-pack" } }),
		).toThrow();
		expect(APP_PLUGIN_AUTHORING_TOOL.name).toBe("customize_plugin");
		expect(APP_PLUGIN_AUTHORING_TOOL.description).toContain("window.wisa");
	});
	it("revocation and corrupt persisted source preserve existing bytes", () => {
		const { drafts, directory } = setup();
		const signal = AbortSignal.abort();
		expect(() => drafts.execute({ action: "save", package: APP_PLUGIN_EXAMPLE }, signal)).toThrow();
		expect(drafts.snapshot().drafts).toEqual([]);
		const path = join(directory, "drafts.json");
		writeFileSync(path, '{"version":99}');
		const broken = new AppPluginAuthoring(directory);
		expect(() => broken.execute({ action: "save", package: APP_PLUGIN_EXAMPLE })).toThrow();
		expect(readFileSync(path, "utf8")).toBe('{"version":99}');
	});
});
