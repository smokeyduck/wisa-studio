/** Replays this Studio run's Core logs and follows them only while a viewer is subscribed. */
import { type FSWatcher, type Stats, watch } from "node:fs";
import { open, readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import type { LogBatch } from "../shared/ipc-types";
import { agentDir } from "./agent-paths";

const RING_BUFFER_SIZE = 1000;
const FLUSH_INTERVAL_MS = 150;
const FALLBACK_POLL_MS = 15_000;
const MAX_READ_BYTES = 256 * 1024;
const EMPTY = Buffer.alloc(0);

interface Cursor {
	dev: number;
	ino: number;
	offset: number;
	/** Null means the first bytes of this line were skipped. */
	partial: Buffer | null;
}

interface WatchRun {
	ready: Promise<void>;
	watcher: FSWatcher | null;
	poll?: NodeJS.Timeout;
	dirty: Set<string>;
	scan: boolean;
	draining: boolean;
}

function isLogFile(name: string): boolean {
	return name.startsWith("omp.") && name.endsWith(".log");
}

function sameFile(cursor: Cursor | undefined, file: Stats): cursor is Cursor {
	return cursor?.dev === file.dev && cursor.ino === file.ino;
}

export class LogWatcher {
	#logsDir: string;
	#cursors = new Map<string, Cursor>();
	#baseline?: Promise<void>;
	#buffer: string[] = [];
	#pending: string[] = [];
	#sequence = 0;
	#flushTimer?: NodeJS.Timeout;
	#run: WatchRun | null = null;

	onLines: ((lines: string[], nextSequence: number) => void) | null = null;

	constructor(logsDir?: string) {
		this.#logsDir = logsDir ?? join(agentDir(), "..", "logs");
	}

	/** Record existing offsets, without opening data streams or holding any watch handles. */
	prepare(): Promise<void> {
		this.#baseline ??= this.#recordBaseline();
		return this.#baseline;
	}

	start(): Promise<void> {
		if (this.#run) return this.#run.ready;
		const run: WatchRun = {
			ready: this.prepare().then(async () => {
				if (this.#run !== run) return;
				this.#watchDirectory(run);
				for (const path of (await this.#logPaths()) ?? []) {
					if (this.#run !== run) return;
					await this.#read(run, path);
				}
				if (this.#run !== run) return;
				run.draining = false;
				run.poll = setInterval(() => {
					run.scan = true;
					void this.#drain(run);
				}, FALLBACK_POLL_MS);
				// New writes queued during replay are live frames, not part of the snapshot wait.
				void this.#drain(run);
			}),
			watcher: null,
			dirty: new Set(),
			scan: false,
			draining: true,
		};
		this.#run = run;
		return run.ready;
	}

	stop(): void {
		const run = this.#run;
		this.#run = null;
		run?.watcher?.close();
		clearInterval(run?.poll);
		clearTimeout(this.#flushTimer);
		this.#flushTimer = undefined;
		this.#pending = [];
	}

	getBuffer(): string[] {
		return [...this.#buffer];
	}

	getSnapshot(): LogBatch {
		return { lines: this.getBuffer(), nextSequence: this.#sequence };
	}

	async #logPaths(): Promise<string[] | undefined> {
		try {
			return (await readdir(this.#logsDir)).filter(isLogFile).map(name => join(this.#logsDir, name));
		} catch {
			return undefined; // Core may not have created the directory yet.
		}
	}

	async #recordBaseline(): Promise<void> {
		for (const path of (await this.#logPaths()) ?? []) {
			const file = await stat(path).catch(() => null);
			if (file?.isFile()) {
				this.#cursors.set(path, { dev: file.dev, ino: file.ino, offset: file.size, partial: EMPTY });
			}
		}
	}

	#watchDirectory(run: WatchRun): void {
		try {
			const watcher = watch(this.#logsDir, (_eventType, name) => {
				if (this.#run !== run) return;
				if (!name) run.scan = true;
				else if (isLogFile(name)) run.dirty.add(join(this.#logsDir, name));
				else return;
				void this.#drain(run);
			});
			watcher.on("error", () => {
				watcher.close();
				run.watcher = null; // Next poll reattaches to a replaced directory.
			});
			run.watcher = watcher;
		} catch {
			// The fallback poll discovers the directory if it appears later.
		}
	}

	async #drain(run: WatchRun): Promise<void> {
		if (this.#run !== run || run.draining) return;
		run.draining = true;
		try {
			while (this.#run === run && (run.scan || run.dirty.size)) {
				if (run.scan) {
					run.scan = false;
					if (!run.watcher) this.#watchDirectory(run);
					const paths = await this.#logPaths();
					if (this.#run !== run) return;
					for (const path of paths ?? []) run.dirty.add(path);
				}
				for (const path of run.dirty) {
					if (this.#run !== run) return;
					// Delete before reading so a write during the read queues another pass.
					run.dirty.delete(path);
					await this.#read(run, path);
				}
			}
		} finally {
			run.draining = false;
		}
	}

	async #read(run: WatchRun, path: string): Promise<void> {
		const previous = this.#cursors.get(path);
		try {
			const observed = await stat(path);
			if (this.#run !== run || !observed.isFile()) return;
			if (sameFile(previous, observed) && previous.offset === observed.size) return;
			const fd = await open(path, "r");
			try {
				const file = await fd.stat();
				if (this.#run !== run || !file.isFile()) return;
				const resume = sameFile(previous, file) && previous.offset <= file.size ? previous : undefined;
				const offset = resume?.offset ?? 0;
				if (file.size === offset) {
					if (!resume) this.#cursors.set(path, { dev: file.dev, ino: file.ino, offset, partial: EMPTY });
					return;
				}
				const skipped = file.size - offset > MAX_READ_BYTES;
				// Include the byte before the tail to detect a cut exactly at a line boundary.
				const start = skipped ? file.size - MAX_READ_BYTES - 1 : offset;
				const buffer = Buffer.allocUnsafe(file.size - start);
				let length = 0;
				while (length < buffer.length && this.#run === run) {
					const { bytesRead } = await fd.read(buffer, length, buffer.length - length, start + length);
					if (bytesRead === 0) break;
					length += bytesRead;
				}
				if (this.#run !== run || !length) return;
				let content = buffer.subarray(0, length);
				if (skipped || resume?.partial === null) {
					const first = content.indexOf(10);
					if (first === -1) {
						this.#cursors.set(path, { dev: file.dev, ino: file.ino, offset: start + length, partial: null });
						return;
					}
					content = content.subarray(first + 1);
				} else if (resume?.partial.length) {
					content = Buffer.concat([resume.partial, content]);
				}
				const last = content.lastIndexOf(10) + 1;
				const tail = content.subarray(last);
				const partial = tail.length > MAX_READ_BYTES ? null : tail.length ? Buffer.from(tail) : EMPTY;
				this.#cursors.set(path, { dev: file.dev, ino: file.ino, offset: start + length, partial });
				if (last)
					this.#pushLines(
						content
							.toString("utf8", 0, last)
							.split("\n")
							.filter(line => line.trim()),
					);
			} finally {
				await fd.close();
			}
		} catch (error) {
			if (this.#run === run && (error as NodeJS.ErrnoException).code === "ENOENT") this.#cursors.delete(path);
			// A rotated or temporarily unreadable log is retried by the poll.
		}
	}

	#pushLines(lines: string[]): void {
		if (!lines.length) return;
		this.#sequence += lines.length;
		const recent = lines.length > RING_BUFFER_SIZE ? lines.slice(-RING_BUFFER_SIZE) : lines;
		for (const target of [this.#buffer, this.#pending]) {
			const overflow = target.length + recent.length - RING_BUFFER_SIZE;
			if (overflow > 0) target.splice(0, overflow);
			target.push(...recent);
		}
		this.#flushTimer ??= setTimeout(() => {
			this.#flushTimer = undefined;
			const batch = this.#pending;
			this.#pending = [];
			this.onLines?.(batch, this.#sequence);
		}, FLUSH_INTERVAL_MS);
	}
}
