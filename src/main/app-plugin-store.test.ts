import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AppPluginPackage } from "../shared/app-plugins";
import { AppPluginBridge } from "./app-plugin-bridge";
import type { AppPluginTransport } from "./app-plugin-network";
import {
	APP_PLUGIN_PACKAGE_LIMIT,
	APP_PLUGIN_STORAGE_LIMIT,
	AppPluginStore,
	parseAppPlugin,
	pluginId,
} from "./app-plugin-store";

const directories: string[] = [];
function directory(): string {
	const dir = mkdtempSync(join(tmpdir(), "wisa-app-plugin-"));
	directories.push(dir);
	return dir;
}
function source(id = "example"): AppPluginPackage {
	return {
		format: "wisa-app-plugin",
		manifest: {
			apiVersion: 1,
			id,
			name: "Example",
			version: "1",
			description: "Example plugin",
			permissions: { network: ["https://example.com"] },
			contributes: [{ id: "main", title: "Main", kind: "view", entry: "index.html" }],
		},
		files: { "index.html": "<!doctype html>\n<script>throw new Error('never execute on import')</script>" },
	};
}
function installed() {
	const store = new AppPluginStore(directory());
	store.install(source());
	const item = store.get("example");
	return { store, revision: item.revision };
}
afterEach(() => {
	for (const dir of directories.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("application Plugin validation and persistence", () => {
	it("rejects traversal, noncanonical origins, excessive/malformed fields and confusing consent text", () => {
		for (const id of ["../example", "EXAMPLE", "a/b", "", "a".repeat(65), "a.b"])
			expect(() => pluginId(id)).toThrow();
		for (const origin of [
			"file:///etc",
			"https://example.com/",
			"https://example.com/path",
			"https://user:pass@example.com",
			"*",
		]) {
			const pkg = source();
			pkg.manifest.permissions = { network: [origin] };
			expect(() => parseAppPlugin(pkg)).toThrow();
		}
		for (const path of ["../index.html", "/index.html", "a/../index.html", "a\\index.html", "a//index.html"]) {
			const pkg = source();
			pkg.files = { [path]: "<html></html>" };
			pkg.manifest.contributes[0].entry = path;
			expect(() => parseAppPlugin(pkg)).toThrow();
		}
		const pkg = source();
		pkg.manifest.name = "Trusted\nNo network permission";
		expect(() => parseAppPlugin(pkg)).toThrow();
		expect(() => parseAppPlugin({ ...source(), execute: "shell" })).toThrow();
		expect(() =>
			parseAppPlugin({ ...source(), files: { "index.html": "x".repeat(APP_PLUGIN_PACKAGE_LIMIT) } }),
		).toThrow();
	});
	it("validates all contributions, including component dimensions and duplicate IDs", () => {
		const pkg = source();
		pkg.manifest.contributes.push(pkg.manifest.contributes[0]);
		expect(() => parseAppPlugin(pkg)).toThrow("Duplicate");
		pkg.manifest.contributes = [
			{
				id: "widget",
				kind: "component",
				title: "Widget",
				entry: "index.html",
				slot: "workspace.header",
				height: 48,
			},
		];
		expect(parseAppPlugin(pkg)).toEqual(pkg);
		pkg.manifest.contributes[0] = {
			id: "widget",
			kind: "component",
			title: "Widget",
			entry: "index.html",
			slot: "workspace.header",
			height: 321,
		};
		expect(() => parseAppPlugin(pkg)).toThrow();
	});
	it("persists approvals, immutable source, own storage and disable across restart; removal leaves other plugins intact", () => {
		const dir = directory();
		const store = new AppPluginStore(dir);
		const pkg = source();
		store.install(pkg);
		store.install(source("other"));
		const revision = store.get("example").revision;
		pkg.files["index.html"] = "mutated";
		expect(store.html("example", revision, "main")).toContain("never execute");
		store.storageSet("example", revision, "__proto__", { safe: true });
		expect(store.storageGet("other", store.get("other").revision, "__proto__")).toBeNull();
		let restored = new AppPluginStore(dir);
		expect(restored.storageGet("example", revision, "__proto__")).toEqual({ safe: true });
		restored.setEnabled("example", false);
		restored = new AppPluginStore(dir);
		expect(restored.get("example").enabled).toBe(false);
		expect(() => restored.html("example", revision, "main")).toThrow("revoked");
		restored.remove("example");
		expect(new AppPluginStore(dir).snapshot().plugins.map(item => item.manifest.id)).toEqual(["other"]);
	});
	it("preserves corrupt files and fails closed for reads and writes", () => {
		const dir = directory();
		const path = join(dir, "app-plugins.json");
		const original = '{"version":1,"plugins":[';
		writeFileSync(path, original);
		const store = new AppPluginStore(dir);
		expect(() => store.snapshot()).toThrow("preserved");
		expect(() => store.install(source())).toThrow("preserved");
		expect(readFileSync(path, "utf8")).toBe(original);
	});
	it("rejects tampered persisted revision and oversized storage without mutating data", () => {
		const { store, revision } = installed();
		expect(() => store.storageSet("example", revision, "large", "x".repeat(APP_PLUGIN_STORAGE_LIMIT))).toThrow();
		expect(store.storageGet("example", revision, "large")).toBeNull();
		const path = join(store.directory, "app-plugins.json");
		const data = JSON.parse(readFileSync(path, "utf8"));
		data.plugins[0].source.files["index.html"] = "tampered";
		writeFileSync(path, JSON.stringify(data));
		expect(() => new AppPluginStore(store.directory).snapshot()).toThrow("revision");
	});
});

describe("application Plugin capability bridge", () => {
	it("allows only approved origins, methods, headers and bounded input; never invokes fetch for rejected requests", async () => {
		const { store, revision } = installed();
		const fetcher = vi.fn<AppPluginTransport>();
		const bridge = new AppPluginBridge(store, fetcher);
		for (const args of [
			{ url: "https://evil.example" },
			{ url: "https://example.com.evil.example" },
			{ url: "https://user:pass@example.com" },
			{ url: "http://localhost" },
			{ url: "https://example.com", headers: { Cookie: "secret" } },
			{ url: "https://example.com", headers: { Host: "evil" } },
			{ url: "https://example.com", headers: { "Proxy-Authorization": "secret" } },
			{ url: "https://example.com", method: "TRACE" },
			{ url: "https://example.com", body: "GET body" },
		])
			await expect(bridge.request("example", revision, "network.fetch", args)).rejects.toThrow();
		await expect(bridge.request("example", revision, "shell", {})).rejects.toThrow();
		await expect(
			bridge.request("example", revision, "storage.set", { key: "a", value: undefined }),
		).rejects.toThrow();
		await expect(bridge.request("example", revision, "storage.get", { key: "a", extra: true })).rejects.toThrow();
		expect(fetcher).not.toHaveBeenCalled();
	});
	it("uses credential-free redirect-error transport and filters response credentials", async () => {
		const { store, revision } = installed();
		const fetcher = vi
			.fn<AppPluginTransport>()
			.mockResolvedValue(new Response("ok", { headers: { "set-cookie": "secret", "content-type": "text/plain" } }));
		const bridge = new AppPluginBridge(store, fetcher);
		const result = await bridge.request("example", revision, "network.fetch", {
			url: "https://example.com/data",
			method: "POST",
			body: "data",
			headers: { "Content-Type": "text/plain" },
		});
		expect(fetcher.mock.calls[0][1]).toMatchObject({
			credentials: "omit",
			redirect: "error",
			referrerPolicy: "no-referrer",
			method: "POST",
		});
		expect(result).toMatchObject({ status: 200, body: "ok", headers: { "content-type": "text/plain" } });
		expect(result).not.toHaveProperty("headers.set-cookie");
	});
	it("rejects declared and streamed excessive responses and undeclared final origins", async () => {
		const { store, revision } = installed();
		const fetcher = vi.fn<AppPluginTransport>();
		const bridge = new AppPluginBridge(store, fetcher);
		fetcher.mockResolvedValueOnce(new Response("x", { headers: { "content-length": "2097153" } }));
		await expect(
			bridge.request("example", revision, "network.fetch", { url: "https://example.com" }),
		).rejects.toThrow("size");
		fetcher.mockResolvedValueOnce(new Response(new Uint8Array(2097153)));
		await expect(
			bridge.request("example", revision, "network.fetch", { url: "https://example.com" }),
		).rejects.toThrow("size");
		const redirected = new Response("bad");
		Object.defineProperty(redirected, "url", { value: "https://evil.example" });
		fetcher.mockResolvedValueOnce(redirected);
		await expect(
			bridge.request("example", revision, "network.fetch", { url: "https://example.com" }),
		).rejects.toThrow("redirect");
	});
	it.each(["disable", "update", "remove"])(
		"aborts and rejects late in-flight responses on %s, even if fetch ignores abort",
		async action => {
			const { store, revision } = installed();
			const deferred = Promise.withResolvers<Response>();
			const fetcher = vi.fn<AppPluginTransport>(() => deferred.promise);
			const bridge = new AppPluginBridge(store, fetcher);
			const pending = bridge.request("example", revision, "network.fetch", { url: "https://example.com" });
			const rejection = expect(pending).rejects.toThrow();
			bridge.revoke("example");
			if (action === "disable") store.setEnabled("example", false);
			else if (action === "remove") store.remove("example");
			else {
				const pkg = source();
				pkg.manifest.version = "2";
				store.install(pkg);
			}
			expect(fetcher.mock.calls[0][1]?.signal?.aborted).toBe(true);
			deferred.resolve(new Response("must not leak"));
			await rejection;
			await expect(
				bridge.request("example", revision, "storage.set", { key: "late", value: "bad" }),
			).rejects.toThrow();
		},
	);
	it("limits concurrent calls and rate independently for each plugin", async () => {
		const { store, revision } = installed();
		const resolves: Array<(response: Response) => void> = [];
		const fetcher = vi.fn<AppPluginTransport>(() => {
			const deferred = Promise.withResolvers<Response>();
			resolves.push(deferred.resolve);
			return deferred.promise;
		});
		const bridge = new AppPluginBridge(store, fetcher);
		const pending = Array.from({ length: 8 }, () =>
			bridge.request("example", revision, "network.fetch", { url: "https://example.com" }),
		);
		await expect(bridge.request("example", revision, "storage.get", { key: "a" })).rejects.toThrow("concurrency");
		for (const resolve of resolves) resolve(new Response("ok"));
		await Promise.all(pending);
		for (let i = 0; i < 112; i++) await bridge.request("example", revision, "storage.get", { key: "a" });
		await expect(bridge.request("example", revision, "storage.get", { key: "a" })).rejects.toThrow("rate");
		store.install(source("other"));
		expect(await bridge.request("other", store.get("other").revision, "storage.get", { key: "a" })).toBeNull();
	});
});
