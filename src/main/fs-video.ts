import { randomUUID } from "node:crypto";
import { constants, promises as fs, type ReadStream, type Stats } from "node:fs";
import type { FileHandle } from "node:fs/promises";
import { Readable } from "node:stream";

export const VIDEO_SCHEME = "wisa-video";

const WEBM_HEADER = Buffer.from([0x1a, 0x45, 0xdf, 0xa3]);
const WEBM_DOCTYPE = Buffer.from([0x42, 0x82, 0x84, 0x77, 0x65, 0x62, 0x6d]);

function videoMime(header: Buffer): string | null {
	if (header.length >= 16 && header.toString("latin1", 4, 8) === "ftyp") {
		const end = Math.min(header.readUInt32BE(0), header.length);
		for (let offset = 8; offset + 4 <= end; offset += offset === 8 ? 8 : 4) {
			const brand = header.toString("latin1", offset, offset + 4);
			if (/^(isom|iso[2-9]|mp4[12]|avc1|M4V |dash)$/.test(brand)) return "video/mp4";
		}
	}
	if (header.subarray(0, 4).equals(WEBM_HEADER) && header.includes(WEBM_DOCTYPE, 4)) return "video/webm";
	return null;
}

async function openRegularFile(path: string) {
	// The path may change between stat and open. O_NONBLOCK prevents a substituted
	// FIFO from hanging an fs worker on POSIX; fstat rejects non-files after open.
	if (!(await fs.stat(path)).isFile()) throw new Error("Not a file");
	return fs.open(path, constants.O_RDONLY | constants.O_NONBLOCK);
}

async function sniffVideo(file: FileHandle): Promise<string | null> {
	const header = Buffer.alloc(512);
	const { bytesRead } = await file.read(header, 0, header.length, 0);
	return videoMime(header.subarray(0, bytesRead));
}

interface VideoEntry {
	path: string;
	owner: AbortSignal;
	dev: number;
	ino: number;
	streams: Set<ReadStream>;
}

/** Bearer URLs scoped to the issuing webContents' document lifetime. URLs never encode a file path. */
export class VideoFiles {
	private readonly files = new Map<string, VideoEntry>();

	async open(path: string, owner: AbortSignal): Promise<string | null> {
		if (owner.aborted) return null;
		const file = await openRegularFile(path);
		let stat: Stats;
		try {
			stat = await file.stat();
			if (!stat.isFile() || !(await sniffVideo(file))) return null;
		} finally {
			await file.close();
		}
		if (owner.aborted) return null;
		const url = `${VIDEO_SCHEME}://media/${randomUUID()}`;
		this.files.set(url, { path, owner, dev: stat.dev, ino: stat.ino, streams: new Set() });
		return url;
	}

	release(url: string, owner: AbortSignal): void {
		const entry = this.files.get(url);
		if (entry?.owner !== owner) return;
		this.files.delete(url);
		for (const stream of entry.streams) stream.destroy();
	}

	releaseOwner(owner: AbortSignal): void {
		for (const [url, entry] of this.files) if (entry.owner === owner) this.release(url, owner);
	}

	async respond(request: Request): Promise<Response> {
		const entry = this.files.get(request.url);
		if (!entry) return new Response(null, { status: 404 });
		if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405 });
		const file = await openRegularFile(entry.path).catch(() => null);
		if (!file) return new Response(null, { status: 404 });
		let streaming = false;
		try {
			const stat = await file.stat();
			if (!stat.isFile() || stat.dev !== entry.dev || stat.ino !== entry.ino)
				return new Response(null, { status: 404 });
			const mime = await sniffVideo(file);
			if (!this.files.has(request.url)) return new Response(null, { status: 404 });
			if (!mime) return new Response(null, { status: 415 });
			const headers = new Headers({
				"Content-Type": mime,
				"Accept-Ranges": "bytes",
				"Cache-Control": "no-store",
				"X-Content-Type-Options": "nosniff",
			});
			let start = 0;
			let end = stat.size - 1;
			const range = request.headers.get("range");
			if (range !== null) {
				const match = /^bytes=(\d*)-(\d*)$/i.exec(range);
				if (match && (match[1] || match[2])) {
					start = match[1] ? Number(match[1]) : Math.max(0, stat.size - Number(match[2]));
					if (match[1] && match[2]) end = Math.min(Number(match[2]), end);
				}
				if (!match || !(match[1] || match[2]) || !Number.isSafeInteger(start) || start > end) {
					headers.set("Content-Range", `bytes */${stat.size}`);
					return new Response(null, { status: 416, headers });
				}
				headers.set("Content-Range", `bytes ${start}-${end}/${stat.size}`);
			}
			headers.set("Content-Length", String(end - start + 1));
			const status = range === null ? 200 : 206;
			if (request.method === "HEAD") return new Response(null, { status, headers });
			const body = file.createReadStream({ start, end });
			streaming = true;
			entry.streams.add(body);
			body.once("close", () => entry.streams.delete(body));
			// Node and DOM declare different BYOB overloads for the same WHATWG stream.
			const stream = Readable.toWeb(body) as unknown as ReadableStream<Uint8Array>;
			return new Response(stream, { status, headers });
		} catch {
			return new Response(null, { status: 404 });
		} finally {
			if (!streaming) await file.close();
		}
	}
}
