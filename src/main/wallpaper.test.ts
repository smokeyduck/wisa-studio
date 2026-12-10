import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COMMUNITY_THEMES } from "../shared/community-themes";
import type { ConversationWallpaper } from "../shared/wallpaper";
import {
	WALLPAPER_IMAGE_MAX_BYTES,
	WALLPAPER_VIDEO_MAX_BYTES,
	WallpaperStore,
	wallpaperFileFromUrl,
	wallpaperMedia,
	wallpaperRange,
} from "./wallpaper";

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48]);
const MP4 = Buffer.from("000000186674797069736f6d0000020069736f6d6d703432", "hex");
let directory: string;
let profile: string;
let changed: Array<ConversationWallpaper | null>;
let store: WallpaperStore;

beforeEach(async () => {
	directory = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-wallpaper-"));
	profile = path.join(directory, "profile");
	changed = [];
	store = new WallpaperStore(profile, value => changed.push(value));
});
afterEach(async () => {
	vi.unstubAllGlobals();
	await fs.rm(directory, { recursive: true, force: true });
});

async function source(name: string, bytes: Buffer = PNG): Promise<string> {
	const file = path.join(directory, name);
	await fs.writeFile(file, bytes);
	return file;
}

function request(url: string, range?: string, method = "GET"): Request {
	return new Request(url, { method, headers: range ? { Range: range } : {} });
}

describe("wallpaper media validation", () => {
	it("accepts only supported matching image/container signatures", () => {
		expect(wallpaperMedia(PNG, "png")).toEqual({ kind: "image", mime: "image/png" });
		expect(wallpaperMedia(PNG, "jpg")).toBeNull();
		expect(wallpaperMedia(Buffer.from("<svg/>"), "svg")).toBeNull();
		expect(wallpaperMedia(Buffer.from("<!doctype html>"), "png")).toBeNull();
		expect(wallpaperMedia(MP4, "mp4")).toEqual({ kind: "video", mime: "video/mp4" });
		expect(wallpaperMedia(MP4, "mov")).toBeNull();
		expect(wallpaperMedia(Buffer.alloc(0), "webm")).toBeNull();
		expect(wallpaperMedia(Buffer.from("1a45dfa3007765626d", "hex"), "webm")?.mime).toBe("video/webm");
		expect(wallpaperMedia(Buffer.from("1a45dfa3006d6174726f736b61", "hex"), "webm")).toBeNull();
	});

	it("accepts only opaque owned URLs, never paths, escapes, credentials or query strings", () => {
		const file = `${randomUUID()}.mp4`;
		expect(wallpaperFileFromUrl(`wisa-wallpaper://media/${file}`)).toBe(file);
		for (const url of [
			`file:///tmp/${file}`,
			`wisa-wallpaper://other/${file}`,
			`wisa-wallpaper://user@media/${file}`,
			`wisa-wallpaper://media/../${file}`,
			`wisa-wallpaper://media/%2e%2e/${file}`,
			`wisa-wallpaper://media/%2f${file}`,
			`wisa-wallpaper://media/${file}?path=/tmp/a`,
			`wisa-wallpaper://media/${file}#x`,
			"wisa-wallpaper://media/selection.json",
		])
			expect(wallpaperFileFromUrl(url)).toBeNull();
	});
});

describe("single byte ranges", () => {
	it.each([
		["bytes=0-0", { start: 0, end: 0 }],
		["bytes=5-", { start: 5, end: 9 }],
		["bytes=-3", { start: 7, end: 9 }],
		["bytes=-50", { start: 0, end: 9 }],
		["bytes=2-50", { start: 2, end: 9 }],
	])("parses %s", (header, expected) => {
		expect(wallpaperRange(header, 10)).toEqual(expected);
	});
	it.each([
		"bytes=-0",
		"bytes=-",
		"bytes=10-",
		"bytes=8-2",
		"bytes=0-1,3-4",
		"items=0-1",
		"bytes=1.5-2",
		"bytes=9007199254740992-",
	])("rejects %s", header => {
		expect(wallpaperRange(header, 10)).toBeNull();
	});
	it("rejects an empty resource", () => {
		expect(wallpaperRange("bytes=0-", 0)).toBeNull();
	});
});

describe("profile-owned wallpaper", () => {
	it("copies locally, persists before notifying, survives source deletion and cleans obsolete media", async () => {
		const original = await source("private-name.png");
		const selected = await store.select(original);
		expect(selected).toEqual({
			kind: "image",
			name: "private-name.png",
			url: expect.stringMatching(/^wisa-wallpaper:\/\/media\//),
		});
		expect(JSON.stringify(selected)).not.toContain(directory);
		expect(changed).toEqual([selected]);
		await fs.unlink(original);
		expect(await new WallpaperStore(profile, () => {}).get()).toEqual(selected);
		const response = await store.respond(request(selected?.url ?? ""));
		expect(response.headers.get("Content-Type")).toBe("image/png");
		expect(Buffer.from(await response.arrayBuffer())).toEqual(PNG);
		const video = await store.select(await source("loop.mp4", MP4));
		expect(video?.kind).toBe("video");
		expect(await fs.readdir(path.join(profile, "conversation-wallpaper"))).toEqual(
			expect.arrayContaining(["selection.json", wallpaperFileFromUrl(video?.url ?? "")]),
		);
		expect(await store.respond(request(selected?.url ?? ""))).toHaveProperty("status", 404);
		await store.clear();
		expect(await store.get()).toBeNull();
		expect(changed).toEqual([selected, video, null]);
		expect(await fs.readdir(path.join(profile, "conversation-wallpaper"))).toEqual(["selection.json"]);
		expect(await new WallpaperStore(profile, () => {}).get()).toBeNull();
	});

	it("streams exact video ranges, HEAD and 416 responses", async () => {
		const selected = await store.select(await source("loop.mp4", MP4));
		const url = selected?.url ?? "";
		const response = await store.respond(request(url, "bytes=4-11"));
		expect(response.status).toBe(206);
		expect(response.headers.get("Content-Range")).toBe(`bytes 4-11/${MP4.length}`);
		expect(response.headers.get("Content-Length")).toBe("8");
		expect(response.headers.get("Content-Type")).toBe("video/mp4");
		expect(Buffer.from(await response.arrayBuffer())).toEqual(MP4.subarray(4, 12));
		const suffix = await store.respond(request(url, "bytes=-4"));
		expect(Buffer.from(await suffix.arrayBuffer())).toEqual(MP4.subarray(-4));
		const head = await store.respond(request(url, undefined, "HEAD"));
		expect(head.headers.get("Content-Length")).toBe(String(MP4.length));
		expect(await head.text()).toBe("");
		const invalid = await store.respond(request(url, "bytes=999-"));
		expect(invalid.status).toBe(416);
		expect(invalid.headers.get("Content-Range")).toBe(`bytes */${MP4.length}`);
		expect((await store.respond(request(url, undefined, "POST"))).status).toBe(405);
	});

	it("rejects oversized sparse images and videos without replacing the previous media", async () => {
		const previous = await store.select(await source("safe.png"));
		for (const [name, bytes, limit] of [
			["large.png", PNG, WALLPAPER_IMAGE_MAX_BYTES],
			["large.mp4", MP4, WALLPAPER_VIDEO_MAX_BYTES],
		] as const) {
			const file = await source(name, bytes);
			await fs.truncate(file, limit + 1);
			await expect(store.select(file)).rejects.toThrow(/limit/);
		}
		await expect(store.select(await source("fake.png", Buffer.from("not an image")))).rejects.toThrow(/Unsupported/);
		expect(await store.get()).toEqual(previous);
		expect(changed).toEqual([previous]);
	});

	it("keeps the old selection and removes uncommitted media if atomic manifest replacement fails", async () => {
		const previous = await store.select(await source("safe.png"));
		const root = path.join(profile, "conversation-wallpaper");
		const manifest = path.join(root, "selection.json");
		await fs.rename(manifest, `${manifest}.saved`);
		await fs.mkdir(manifest);
		await expect(store.select(await source("new.mp4", MP4))).rejects.toThrow();
		expect(await store.get()).toEqual(previous);
		expect(changed).toEqual([previous]);
		expect((await fs.readdir(root)).filter(file => file.endsWith(".mp4") || file.endsWith(".tmp"))).toEqual([]);
		await fs.rmdir(manifest);
		await fs.rename(`${manifest}.saved`, manifest);
		expect(await new WallpaperStore(profile, () => {}).get()).toEqual(previous);
	});

	it("refuses source and owned-media symlinks", async () => {
		const original = await source("original.png");
		const link = path.join(directory, "link.png");
		await fs.symlink(original, link);
		await expect(store.select(link)).rejects.toThrow();
		const selected = await store.select(original);
		const owned = path.join(profile, "conversation-wallpaper", wallpaperFileFromUrl(selected?.url ?? "") ?? "");
		await fs.unlink(owned);
		await fs.symlink(original, owned);
		expect((await store.respond(request(selected?.url ?? ""))).status).toBe(404);
		expect(await new WallpaperStore(profile, () => {}).get()).toBeNull();
		expect(await fs.readFile(original)).toEqual(PNG);
	});

	it("refuses a symlinked profile media directory", async () => {
		await fs.mkdir(profile);
		await fs.symlink(
			directory,
			path.join(profile, "conversation-wallpaper"),
			process.platform === "win32" ? "junction" : "dir",
		);
		await expect(store.get()).rejects.toThrow(/Unsafe/);
	});

	it("ignores a malicious manifest and does not remove unrelated profile files", async () => {
		const root = path.join(profile, "conversation-wallpaper");
		await fs.mkdir(root, { recursive: true });
		await fs.writeFile(
			path.join(root, "selection.json"),
			JSON.stringify({ file: "../../secret.png", name: "unsafe" }),
		);
		await fs.writeFile(path.join(root, "unrelated.txt"), "keep");
		expect(await store.get()).toBeNull();
		expect(await fs.readFile(path.join(root, "unrelated.txt"), "utf8")).toBe("keep");
	});
});

describe("offline community wallpapers", () => {
	const theme = COMMUNITY_THEMES[0];
	const bytes = theme.file.endsWith(".webm") ? Buffer.from("1a45dfa3007765626d", "hex") : MP4;
	let bundled: string;
	let original: string;

	beforeEach(async () => {
		bundled = path.join(directory, "community-themes");
		await fs.mkdir(bundled);
		original = path.join(bundled, theme.file);
		await fs.writeFile(original, bytes);
		store = new WallpaperStore(profile, value => changed.push(value), bundled);
	});

	it("copies a catalog video and persists its identity across restart without depending on the bundle", async () => {
		const selected = await store.selectCommunity(theme.id);
		expect(selected).toEqual({
			kind: "video",
			name: theme.name,
			communityThemeId: theme.id,
			url: expect.stringMatching(/^wisa-wallpaper:\/\/media\//),
		});
		expect(changed).toEqual([selected]);
		expect(JSON.stringify(selected)).not.toContain(directory);
		await fs.unlink(original);
		const restarted = new WallpaperStore(profile, () => {});
		expect(await restarted.get()).toEqual(selected);
		const response = await restarted.respond(request(selected?.url ?? ""));
		expect(Buffer.from(await response.arrayBuffer())).toEqual(bytes);
	});

	it("previews the exact catalog file before selection with ranges and HEAD", async () => {
		const url = `wisa-wallpaper://community/${theme.id}`;
		const response = await store.respond(request(url, "bytes=1-3"));
		expect(response.status).toBe(206);
		expect(response.headers.get("Content-Range")).toBe(`bytes 1-3/${bytes.length}`);
		expect(response.headers.get("Content-Type")).toBe(theme.file.endsWith(".webm") ? "video/webm" : "video/mp4");
		expect(Buffer.from(await response.arrayBuffer())).toEqual(bytes.subarray(1, 4));
		const head = await store.respond(request(url, undefined, "HEAD"));
		expect(head.status).toBe(200);
		expect(head.headers.get("Content-Length")).toBe(String(bytes.length));
		expect(await head.text()).toBe("");
		expect((await store.respond(request(url, "bytes=999-"))).status).toBe(416);
		expect(await store.get()).toBeNull();
		expect(changed).toEqual([]);
	});

	it("rejects unknown IDs, runtime nonstrings and malformed preview URLs", async () => {
		for (const id of ["not-in-catalog", "../secret", theme.file, `${theme.id}?x`, "", null, {}, 42]) {
			await expect(store.selectCommunity(id as string)).rejects.toThrow();
		}
		for (const url of [
			"wisa-wallpaper://community/not-in-catalog",
			`wisa-wallpaper://user@community/${theme.id}`,
			`wisa-wallpaper://community:80/${theme.id}`,
			`wisa-wallpaper://community/../${theme.id}`,
			`wisa-wallpaper://community/%2e%2e/${theme.id}`,
			`wisa-wallpaper://community/%2f${theme.id}`,
			`wisa-wallpaper://community/${theme.id}?path=/tmp/a`,
			`wisa-wallpaper://community/${theme.id}#x`,
			`wisa-wallpaper://community/${theme.id}/extra`,
			`wisa-wallpaper://community/${theme.file}`,
		]) {
			// Preserve raw traversal syntax: Request itself normalizes dot segments.
			expect((await store.respond({ url, method: "GET", headers: new Headers() } as Request)).status).toBe(404);
		}
		expect(await store.get()).toBeNull();
		expect(changed).toEqual([]);
	});

	it("removes community identity when selecting local media or clearing", async () => {
		await store.selectCommunity(theme.id);
		const local = await store.select(await source("local.png"));
		expect(local).not.toHaveProperty("communityThemeId");
		expect(await new WallpaperStore(profile, () => {}).get()).toEqual(local);
		await store.selectCommunity(theme.id);
		await store.clear();
		expect(await new WallpaperStore(profile, () => {}).get()).toBeNull();
	});

	it("fails closed for missing, corrupt and symlinked bundled media without replacing the selection", async () => {
		const previous = await store.select(await source("safe.png"));
		const preview = `wisa-wallpaper://community/${theme.id}`;
		await fs.unlink(original);
		await expect(store.selectCommunity(theme.id)).rejects.toThrow();
		expect((await store.respond(request(preview))).status).toBe(404);
		await fs.writeFile(original, "not video");
		await expect(store.selectCommunity(theme.id)).rejects.toThrow(/Unsupported/);
		expect((await store.respond(request(preview))).status).toBe(404);
		await fs.unlink(original);
		await fs.symlink(await source("outside.mp4", bytes), original);
		await expect(store.selectCommunity(theme.id)).rejects.toThrow();
		expect((await store.respond(request(preview))).status).toBe(404);
		expect(await store.get()).toEqual(previous);
		expect(changed).toEqual([previous]);
	});

	it("rejects a symlinked bundle directory and unavailable community configuration", async () => {
		await fs.rename(bundled, `${bundled}-real`);
		await fs.symlink(`${bundled}-real`, bundled, process.platform === "win32" ? "junction" : "dir");
		await expect(store.selectCommunity(theme.id)).rejects.toThrow(/Unsafe/);
		expect((await store.respond(request(`wisa-wallpaper://community/${theme.id}`))).status).toBe(404);
		await expect(new WallpaperStore(profile, () => {}).selectCommunity(theme.id)).rejects.toThrow();
	});
});

describe("personal-use community downloads", () => {
	function remoteTheme() {
		const theme = COMMUNITY_THEMES.find(entry => entry.downloadUrl);
		if (!theme) throw new Error("Expected a downloadable community theme");
		return theme;
	}

	it("downloads only the fixed catalog URL and persists the validated video and identity", async () => {
		const theme = remoteTheme();
		const fetcher = vi.fn().mockResolvedValue(new Response(MP4));
		vi.stubGlobal("fetch", fetcher);
		expect((await store.respond(request(`wisa-wallpaper://community/${theme.id}`))).status).toBe(404);
		expect(fetcher).not.toHaveBeenCalled();
		const selected = await store.selectCommunity(theme.id);
		expect(fetcher).toHaveBeenCalledWith(theme.downloadUrl, { redirect: "error", signal: expect.any(AbortSignal) });
		expect(selected).toMatchObject({ name: theme.name, kind: "video", communityThemeId: theme.id });
		expect(await new WallpaperStore(profile, () => {}).get()).toEqual(selected);
		const preview = await store.respond(request(`wisa-wallpaper://community/${theme.id}`, "bytes=0-3"));
		expect(preview.status).toBe(206);
		expect(Buffer.from(await preview.arrayBuffer())).toEqual(MP4.subarray(0, 4));
		expect(
			(await fs.readdir(path.join(profile, "conversation-wallpaper"))).some(file => file.startsWith(".download-")),
		).toBe(false);
	});

	it("preserves the previous selection and cleans temporary downloads on HTTP, network, size and media failures", async () => {
		const theme = remoteTheme();
		const previous = await store.select(await source("safe.png"));
		const fetcher = vi.fn();
		vi.stubGlobal("fetch", fetcher);
		for (const response of [
			new Response(null, { status: 404 }),
			new Response(MP4, { headers: { "Content-Length": String(WALLPAPER_VIDEO_MAX_BYTES + 1) } }),
			new Response("not a video"),
		]) {
			fetcher.mockResolvedValueOnce(response);
			await expect(store.selectCommunity(theme.id)).rejects.toThrow();
			expect(await store.get()).toEqual(previous);
		}
		fetcher.mockRejectedValueOnce(new Error("redirect rejected"));
		await expect(store.selectCommunity(theme.id)).rejects.toThrow("redirect rejected");
		expect(await store.get()).toEqual(previous);
		expect(changed).toEqual([previous]);
		expect(
			(await fs.readdir(path.join(profile, "conversation-wallpaper"))).some(file => file.startsWith(".download-")),
		).toBe(false);
	});

	it("serves only fixed catalog poster URLs and rejects invalid, missing, oversized or nonimage responses", async () => {
		const theme = remoteTheme();
		if (!theme.posterUrl) throw new Error("Expected an upstream poster");
		const fetcher = vi.fn().mockResolvedValueOnce(new Response(PNG)).mockResolvedValueOnce(new Response(PNG));
		vi.stubGlobal("fetch", fetcher);
		const url = `wisa-wallpaper://poster/${theme.id}`;
		const image = await store.respond(request(url));
		expect(image.status).toBe(200);
		expect(image.headers.get("Content-Type")).toBe("image/png");
		expect(image.headers.get("X-Content-Type-Options")).toBe("nosniff");
		expect(Buffer.from(await image.arrayBuffer())).toEqual(PNG);
		expect(fetcher).toHaveBeenCalledWith(theme.posterUrl, { redirect: "error", signal: expect.any(AbortSignal) });
		const head = await store.respond(request(url, undefined, "HEAD"));
		expect(head.status).toBe(200);
		expect(await head.text()).toBe("");
		for (const invalid of ["missing", `${theme.id}?url=https://example.com`, `${theme.id}/extra`]) {
			expect((await store.respond(request(`wisa-wallpaper://poster/${invalid}`))).status).toBe(404);
		}
		expect(fetcher).toHaveBeenCalledTimes(2);
		for (const response of [new Response("<svg/>"), new Response(null, { status: 404 })]) {
			fetcher.mockResolvedValueOnce(response);
			expect((await store.respond(request(url))).status).toBe(404);
		}
		fetcher.mockResolvedValueOnce(
			new Response(PNG, { headers: { "Content-Length": String(WALLPAPER_IMAGE_MAX_BYTES + 1) } }),
		);
		expect((await store.respond(request(url))).status).toBe(413);
		fetcher.mockRejectedValueOnce(new Error("redirect rejected"));
		expect((await store.respond(request(url))).status).toBe(404);
		expect(await store.get()).toBeNull();
	});
});
