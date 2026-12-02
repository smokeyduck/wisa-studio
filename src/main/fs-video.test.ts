import { execFileSync } from "node:child_process";
import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { VIDEO_SCHEME, VideoFiles } from "./fs-video";

const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypisom"), Buffer.alloc(2048, 7)]);
let dir: string;
let path: string;
let videos: VideoFiles;
let owner: AbortController;

beforeEach(async () => {
	dir = await fs.mkdtemp(join(tmpdir(), "wisa-video-"));
	path = join(dir, "clip.mp4");
	videos = new VideoFiles();
	owner = new AbortController();
	await fs.writeFile(path, mp4);
});

afterEach(async () => {
	videos.releaseOwner(owner.signal);
	await fs.rm(dir, { recursive: true, force: true });
});

async function open() {
	const url = await videos.open(path, owner.signal);
	if (!url) throw new Error("Fixture was not accepted");
	return url;
}

describe("local video streaming", () => {
	it("returns an opaque capability and streams byte ranges for seek", async () => {
		const url = await open();
		expect(url).toMatch(new RegExp(`^${VIDEO_SCHEME}://media/[a-f0-9-]{36}$`));
		const full = await videos.respond(new Request(url));
		expect(full.headers.get("Content-Type")).toBe("video/mp4");
		expect(Buffer.from(await full.arrayBuffer())).toEqual(mp4);
		for (const [range, start, end] of [
			["bytes=100-199", 100, 199],
			["bytes=2000-", 2000, mp4.length - 1],
			["bytes=-20", mp4.length - 20, mp4.length - 1],
		] as const) {
			const response = await videos.respond(new Request(url, { headers: { Range: range } }));
			expect(response.status).toBe(206);
			expect(response.headers.get("Content-Range")).toBe(`bytes ${start}-${end}/${mp4.length}`);
			expect(Buffer.from(await response.arrayBuffer())).toEqual(mp4.subarray(start, end + 1));
		}
		const invalid = await videos.respond(new Request(url, { headers: { Range: `bytes=${mp4.length}-` } }));
		expect(invalid.status).toBe(416);
		expect(invalid.headers.get("Content-Range")).toBe(`bytes */${mp4.length}`);
		expect(await invalid.text()).toBe("");
	});

	it("does not serve unissued capabilities or a different file after replacement", async () => {
		const url = await open();
		expect((await videos.respond(new Request(`${VIDEO_SCHEME}://media/clip.mp4`))).status).toBe(404);
		await fs.writeFile(path, "private text");
		expect(await videos.open(path, owner.signal)).toBeNull();
		expect((await videos.respond(new Request(url))).status).toBe(415);
		await fs.rename(path, join(dir, "old.mp4"));
		await fs.writeFile(path, mp4);
		expect((await videos.respond(new Request(url))).status).toBe(404);
	});

	it.skipIf(process.platform === "win32")("rejects a FIFO before opening it or streaming from it", async () => {
		const url = await open();
		await fs.unlink(path);
		execFileSync("mkfifo", [path]);
		await expect(videos.open(path, owner.signal)).rejects.toThrow("Not a file");
		expect((await videos.respond(new Request(url))).status).toBe(404);
	});

	it("only permits the owner to release a capability and revokes it on owner teardown", async () => {
		const url = await open();
		videos.release(url, new AbortController().signal);
		const head = await videos.respond(new Request(url, { method: "HEAD" }));
		expect(head.headers.get("Content-Length")).toBe(String(mp4.length));
		expect(await head.text()).toBe("");

		const pending = videos.open(path, owner.signal);
		owner.abort();
		videos.releaseOwner(owner.signal);
		expect(await pending).toBeNull();
		expect((await videos.respond(new Request(url))).status).toBe(404);
	});
});
