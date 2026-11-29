/** Local, profile-owned conversation media. No renderer-controlled filesystem paths. */
import { randomUUID } from "node:crypto";
import { constants, promises as fs } from "node:fs";
import type { FileHandle } from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as NodeReadableStream } from "node:stream/web";
import { communityTheme } from "../shared/community-themes";
import type { ConversationWallpaper } from "../shared/wallpaper";
import { sniffImageMime } from "./fs-image";

export const WALLPAPER_IMAGE_MAX_BYTES = 50 * 1024 * 1024;
export const WALLPAPER_VIDEO_MAX_BYTES = 1024 * 1024 * 1024;
export const WALLPAPER_EXTENSIONS = ["png", "jpg", "jpeg", "webp", "gif", "avif", "mp4", "webm", "mov"];
const OWNED_FILE =
	/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(?:png|jpg|jpeg|webp|gif|avif|mp4|webm|mov)$/;
const TEMP_FILE = /^\.[a-f0-9-]{36}\.tmp$/;
const MIME: Record<string, string> = {
	png: "image/png",
	jpg: "image/jpeg",
	jpeg: "image/jpeg",
	webp: "image/webp",
	gif: "image/gif",
	avif: "image/avif",
	mp4: "video/mp4",
	webm: "video/webm",
	mov: "video/quicktime",
};
interface Selection {
	file: string;
	name: string;
	communityThemeId?: string;
}

/** Reject SVG/HTML and renamed content; containers still depend on Chromium's installed codecs. */
export function wallpaperMedia(header: Buffer, extension: string): { kind: "image" | "video"; mime: string } | null {
	const mime = Object.hasOwn(MIME, extension) ? MIME[extension] : undefined;
	if (!mime) return null;
	if (mime.startsWith("image/")) return sniffImageMime(header) === mime ? { kind: "image", mime } : null;
	if (extension === "webm") {
		if (header.length < 8 || header.readUInt32BE(0) !== 0x1a45dfa3 || !header.includes(Buffer.from("webm")))
			return null;
	} else {
		if (header.length < 12 || header.toString("ascii", 4, 8) !== "ftyp") return null;
		const brand = header.toString("ascii", 8, 12);
		if (extension === "mov" ? brand !== "qt  " : !/^(?:isom|iso[2-9]|mp4[12]|avc1|M4V |MSNV|dash)$/.test(brand))
			return null;
	}
	return { kind: "video", mime };
}

/** Only our exact URL shape is accepted, before URL normalization can hide traversal. */
export function wallpaperFileFromUrl(url: string): string | null {
	const match = /^wisa-wallpaper:\/\/media\/([^/?#]+)$/.exec(url);
	return match && OWNED_FILE.test(match[1]) ? match[1] : null;
}

/** A single HTTP byte range, including suffix and open-ended forms. null means unsatisfiable. */
export function wallpaperRange(value: string, size: number): { start: number; end: number } | null {
	const match = /^bytes=(\d*)-(\d*)$/.exec(value);
	if (!match || (!match[1] && !match[2]) || size <= 0) return null;
	const first = match[1] ? Number(match[1]) : null;
	const last = match[2] ? Number(match[2]) : null;
	if ((first !== null && !Number.isSafeInteger(first)) || (last !== null && !Number.isSafeInteger(last))) return null;
	if (first === null) return last && last > 0 ? { start: Math.max(0, size - last), end: size - 1 } : null;
	if (first >= size || (last !== null && last < first)) return null;
	return { start: first, end: Math.min(last ?? size - 1, size - 1) };
}

export class WallpaperStore {
	readonly #root: string;
	readonly #communityRoot?: string;
	readonly #changed: (value: ConversationWallpaper | null) => void;
	#selection: Selection | null = null;
	#loaded = false;
	#queue: Promise<unknown> = Promise.resolve();

	constructor(userData: string, changed: (value: ConversationWallpaper | null) => void, communityRoot?: string) {
		this.#root = path.join(userData, "conversation-wallpaper");
		this.#changed = changed;
		this.#communityRoot = communityRoot;
	}

	#serial<T>(operation: () => Promise<T>): Promise<T> {
		const next = this.#queue.then(operation);
		this.#queue = next.catch(() => {});
		return next;
	}

	async #directory(): Promise<void> {
		await fs.mkdir(this.#root, { recursive: true, mode: 0o700 });
		const stat = await fs.lstat(this.#root);
		if (!stat.isDirectory() || stat.isSymbolicLink()) {
			throw new Error("Unsafe wallpaper directory");
		}
	}

	async #open(file: string, root = this.#root): Promise<FileHandle> {
		if (root === this.#root) await this.#directory();
		else {
			const directory = await fs.lstat(root);
			if (!directory.isDirectory() || directory.isSymbolicLink()) throw new Error("Unsafe wallpaper directory");
		}
		const target = path.join(root, file);
		const before = await fs.lstat(target);
		if (!before.isFile() || before.isSymbolicLink()) throw new Error("Unsafe wallpaper file");
		const handle = await fs.open(target, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
		try {
			const opened = await handle.stat();
			if (!opened.isFile() || opened.ino !== before.ino || opened.dev !== before.dev) {
				throw new Error("Wallpaper file changed");
			}
			return handle;
		} catch (error) {
			await handle.close();
			throw error;
		}
	}

	async #communitySource(id: unknown): Promise<{ source: string; name: string; id: string; downloadUrl?: string }> {
		const theme = typeof id === "string" && /^[a-zA-Z0-9_-]+$/.test(id) ? communityTheme(id) : undefined;
		if (!theme || !/^[a-zA-Z0-9_.-]+\.(?:mp4|webm)$/.test(theme.file)) {
			throw new Error("Invalid community wallpaper");
		}
		if (theme.downloadUrl) {
			const url = new URL(theme.downloadUrl);
			if (url.protocol !== "https:" || url.username || url.password)
				throw new Error("Unsafe community download URL");
			return { source: theme.file, name: theme.name, id: theme.id, downloadUrl: url.href };
		}
		if (!this.#communityRoot) throw new Error("Invalid community wallpaper");
		const directory = await fs.lstat(this.#communityRoot);
		if (!directory.isDirectory() || directory.isSymbolicLink()) throw new Error("Unsafe wallpaper directory");
		return { source: path.join(this.#communityRoot, theme.file), name: theme.name, id: theme.id };
	}

	async #load(): Promise<void> {
		if (this.#loaded) return;
		await this.#directory();
		let manifest: FileHandle | undefined;
		try {
			manifest = await this.#open("selection.json");
			const info = await manifest.stat();
			if (!info.isFile() || info.size > 4096) throw new Error("Invalid wallpaper selection");
			const value: unknown = JSON.parse(await manifest.readFile("utf8"));
			if (
				value &&
				typeof value === "object" &&
				"file" in value &&
				"name" in value &&
				typeof value.file === "string" &&
				OWNED_FILE.test(value.file) &&
				typeof value.name === "string"
			) {
				const media = await this.#open(value.file);
				try {
					const stat = await media.stat();
					const header = Buffer.alloc(512);
					const { bytesRead } = await media.read(header, 0, header.length, 0);
					const format = wallpaperMedia(header.subarray(0, bytesRead), path.extname(value.file).slice(1));
					if (stat.isFile() && format && stat.size > 0 && stat.size <= this.#limit(format.kind)) {
						this.#selection = { file: value.file, name: value.name.slice(0, 255) };
						if (
							"communityThemeId" in value &&
							typeof value.communityThemeId === "string" &&
							communityTheme(value.communityThemeId)
						) {
							this.#selection.communityThemeId = value.communityThemeId;
						}
					}
				} finally {
					await media.close();
				}
			}
		} catch (error) {
			// Missing, corrupt or externally replaced media reverts to the default.
			if (error instanceof Error && "code" in error && error.code === "EACCES") throw error;
		} finally {
			await manifest?.close();
		}
		this.#loaded = true;
		await this.#cleanup();
	}

	#limit(kind: "image" | "video"): number {
		return kind === "image" ? WALLPAPER_IMAGE_MAX_BYTES : WALLPAPER_VIDEO_MAX_BYTES;
	}

	#view(): ConversationWallpaper | null {
		if (!this.#selection) return null;
		return {
			kind: MIME[path.extname(this.#selection.file).slice(1)].startsWith("video/") ? "video" : "image",
			url: `wisa-wallpaper://media/${this.#selection.file}`,
			name: this.#selection.name,
			...(this.#selection.communityThemeId ? { communityThemeId: this.#selection.communityThemeId } : {}),
		};
	}

	async #cleanup(): Promise<void> {
		for (const file of await fs.readdir(this.#root).catch(() => [] as string[])) {
			if ((OWNED_FILE.test(file) && file !== this.#selection?.file) || TEMP_FILE.test(file)) {
				await fs.unlink(path.join(this.#root, file)).catch(() => {});
			}
		}
	}

	async #persist(selection: Selection | null): Promise<void> {
		const temp = path.join(this.#root, `.${randomUUID()}.tmp`);
		try {
			const handle = await fs.open(temp, "wx", 0o600);
			try {
				await handle.writeFile(JSON.stringify(selection));
				await handle.sync();
			} finally {
				await handle.close();
			}
			await fs.rename(temp, path.join(this.#root, "selection.json"));
		} finally {
			await fs.unlink(temp).catch(() => {});
		}
		this.#selection = selection;
		this.#changed(this.#view());
		await this.#cleanup();
	}

	get(): Promise<ConversationWallpaper | null> {
		return this.#serial(async () => {
			await this.#load();
			return this.#view();
		});
	}

	clear(): Promise<void> {
		return this.#serial(async () => {
			await this.#load();
			await this.#persist(null);
		});
	}

	select(source: string): Promise<ConversationWallpaper | null> {
		return this.#select(source, path.basename(source));
	}

	async selectCommunity(id: string): Promise<ConversationWallpaper | null> {
		const theme = await this.#communitySource(id);
		if (!theme.downloadUrl) return this.#select(theme.source, theme.name, theme.id);
		await this.#directory();
		const directory = await fs.mkdtemp(path.join(this.#root, ".download-"));
		const source = path.join(directory, theme.source);
		try {
			// Only a fixed catalog URL is fetched, never a renderer URL. Reject every redirect.
			const response = await fetch(theme.downloadUrl, { redirect: "error", signal: AbortSignal.timeout(120_000) });
			if (!response.ok || !response.body) throw new Error("Community wallpaper download failed");
			const declared = Number(response.headers.get("content-length"));
			if (declared > WALLPAPER_VIDEO_MAX_BYTES) {
				await response.body.cancel();
				throw new Error("Community wallpaper exceeds its size limit");
			}
			let downloaded = 0;
			const bounded = new Transform({
				transform(chunk: Buffer, _encoding, callback) {
					downloaded += chunk.length;
					callback(
						downloaded > WALLPAPER_VIDEO_MAX_BYTES
							? new Error("Community wallpaper exceeds its size limit")
							: null,
						chunk,
					);
				},
			});
			await pipeline(
				Readable.fromWeb(response.body as unknown as NodeReadableStream<Uint8Array>),
				bounded,
				(await fs.open(source, "wx", 0o600)).createWriteStream(),
			);
			return await this.#select(source, theme.name, theme.id);
		} finally {
			await fs.rm(directory, { recursive: true, force: true });
		}
	}

	#select(source: string, name: string, communityThemeId?: string): Promise<ConversationWallpaper | null> {
		return this.#serial(async () => {
			await this.#load();
			const extension = path.extname(source).slice(1).toLowerCase();
			const before = await fs.lstat(source);
			if (!before.isFile() || before.isSymbolicLink()) throw new Error("Wallpaper must be a regular file");
			const input = await fs.open(source, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
			const temp = path.join(this.#root, `.${randomUUID()}.tmp`);
			const file = `${randomUUID()}.${extension}`;
			let installed = false;
			try {
				const stat = await input.stat();
				if (!stat.isFile() || stat.ino !== before.ino || stat.dev !== before.dev) {
					throw new Error("Wallpaper file changed");
				}
				const header = Buffer.alloc(512);
				const { bytesRead } = await input.read(header, 0, header.length, 0);
				const format = wallpaperMedia(header.subarray(0, bytesRead), extension);
				if (!format) throw new Error("Unsupported wallpaper media");
				const limit = this.#limit(format.kind);
				if (stat.size <= 0 || stat.size > limit)
					throw new Error(`Wallpaper exceeds ${limit / 1024 / 1024} MiB limit`);
				let copied = 0;
				const bounded = new Transform({
					transform(chunk: Buffer, _encoding, callback) {
						copied += chunk.length;
						callback(copied > limit ? new Error("Wallpaper grew beyond its size limit") : null, chunk);
					},
				});
				await pipeline(
					input.createReadStream({ start: 0, autoClose: false }),
					bounded,
					(await fs.open(temp, "wx", 0o600)).createWriteStream(),
				);
				if (copied !== stat.size) throw new Error("Wallpaper changed while copying");
				const output = await fs.open(temp, "r+");
				try {
					const { bytesRead: copiedHeaderBytes } = await output.read(header, 0, header.length, 0);
					if (!wallpaperMedia(header.subarray(0, copiedHeaderBytes), extension)) {
						throw new Error("Wallpaper changed while copying");
					}
					await output.sync();
				} finally {
					await output.close();
				}
				await fs.rename(temp, path.join(this.#root, file));
				installed = true;
				await this.#persist({ file, name: name.slice(0, 255), ...(communityThemeId ? { communityThemeId } : {}) });
				return this.#view();
			} catch (error) {
				if (installed && this.#selection?.file !== file)
					await fs.unlink(path.join(this.#root, file)).catch(() => {});
				throw error;
			} finally {
				await input.close();
				await fs.unlink(temp).catch(() => {});
			}
		});
	}

	/** Streams only exact catalog previews or the currently selected owned file from a checked descriptor. */
	async respond(request: Request): Promise<Response> {
		if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405 });
		const poster = /^wisa-wallpaper:\/\/poster\/([a-zA-Z0-9_-]+)$/.exec(request.url);
		if (poster) {
			const theme = communityTheme(poster[1]);
			if (!theme?.posterUrl) return new Response(null, { status: 404 });
			try {
				const url = new URL(theme.posterUrl);
				if (url.protocol !== "https:" || url.username || url.password) return new Response(null, { status: 404 });
				const response = await fetch(url.href, { redirect: "error", signal: AbortSignal.timeout(30_000) });
				if (!response.ok || !response.body) return new Response(null, { status: 404 });
				const reader = response.body.getReader();
				const chunks: Uint8Array[] = [];
				let size = 0;
				try {
					if (Number(response.headers.get("content-length")) > WALLPAPER_IMAGE_MAX_BYTES)
						return new Response(null, { status: 413 });
					while (true) {
						const { done, value } = await reader.read();
						if (done) break;
						size += value.byteLength;
						if (size > WALLPAPER_IMAGE_MAX_BYTES) return new Response(null, { status: 413 });
						chunks.push(value);
					}
				} finally {
					await reader.cancel();
				}
				const bytes = Buffer.concat(chunks, size);
				const mime = sniffImageMime(bytes.subarray(0, 512));
				if (!mime || mime === "image/svg+xml") return new Response(null, { status: 404 });
				return new Response(request.method === "HEAD" ? null : bytes, {
					headers: {
						"Content-Type": mime,
						"Content-Length": String(size),
						"X-Content-Type-Options": "nosniff",
						"Cache-Control": "no-store",
					},
				});
			} catch {
				return new Response(null, { status: 404 });
			}
		}
		let file = wallpaperFileFromUrl(request.url);
		let handle: FileHandle | null = null;
		const preview = /^wisa-wallpaper:\/\/community\/([a-zA-Z0-9_-]+)$/.exec(request.url);
		if (preview) {
			try {
				const theme = await this.#communitySource(preview[1]);
				if (theme.downloadUrl) {
					const selected = await this.get();
					if (selected?.communityThemeId !== theme.id) return new Response(null, { status: 404 });
					return this.respond(new Request(selected.url, { method: request.method, headers: request.headers }));
				}
				file = path.basename(theme.source);
				handle = await this.#open(file, this.#communityRoot);
				const header = Buffer.alloc(512);
				const { bytesRead } = await handle.read(header, 0, header.length, 0);
				const stat = await handle.stat();
				if (
					!wallpaperMedia(header.subarray(0, bytesRead), path.extname(file).slice(1)) ||
					stat.size <= 0 ||
					stat.size > WALLPAPER_VIDEO_MAX_BYTES
				) {
					await handle.close();
					return new Response(null, { status: 404 });
				}
			} catch {
				await handle?.close();
				return new Response(null, { status: 404 });
			}
		} else {
			if (!file) return new Response(null, { status: 404 });
			const ownedFile = file;
			handle = await this.#serial(async () => {
				await this.#load();
				if (this.#selection?.file !== ownedFile) return null;
				return this.#open(ownedFile).catch(() => null);
			});
		}
		if (!handle || !file) return new Response(null, { status: 404 });
		try {
			const stat = await handle.stat();
			if (!stat.isFile()) {
				await handle.close();
				return new Response(null, { status: 404 });
			}
			const headers = new Headers({
				"Content-Type": MIME[path.extname(file).slice(1)],
				"Accept-Ranges": "bytes",
				"X-Content-Type-Options": "nosniff",
				"Cache-Control": "no-store",
			});
			const rangeHeader = request.headers.get("range");
			const range = rangeHeader ? wallpaperRange(rangeHeader, stat.size) : { start: 0, end: stat.size - 1 };
			if (!range) {
				await handle.close();
				headers.set("Content-Range", `bytes */${stat.size}`);
				return new Response(null, { status: 416, headers });
			}
			headers.set("Content-Length", String(range.end - range.start + 1));
			if (rangeHeader) headers.set("Content-Range", `bytes ${range.start}-${range.end}/${stat.size}`);
			if (request.method === "HEAD") {
				await handle.close();
				return new Response(null, { status: rangeHeader ? 206 : 200, headers });
			}
			const stream = handle.createReadStream({ start: range.start, end: range.end, autoClose: true });
			return new Response(Readable.toWeb(stream) as unknown as ReadableStream<Uint8Array>, {
				status: rangeHeader ? 206 : 200,
				headers,
			});
		} catch (error) {
			await handle.close();
			throw error;
		}
	}
}
