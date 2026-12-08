import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { expect, test } from "vitest";
import { LogWatcher } from "./log-watcher";

test("opening logs later replays complete lines once, including split appends", async () => {
	const directory = await fs.mkdtemp(path.join(os.tmpdir(), "omp-log-test-"));
	const file = path.join(directory, "omp.test.log");
	await fs.writeFile(file, "previous run\n");
	const watcher = new LogWatcher(directory);
	const batches: ReturnType<LogWatcher["getSnapshot"]>[] = [];
	watcher.onLines = (lines, nextSequence) => batches.push({ lines, nextSequence });
	try {
		await watcher.prepare();
		await fs.appendFile(file, "[info] waiting before opening\n");
		await watcher.start();
		expect(watcher.getBuffer()).toEqual(["[info] waiting before opening"]);
		await fs.appendFile(file, "[info] split");
		await delay(200);
		expect(watcher.getBuffer()).toEqual(["[info] waiting before opening"]);
		await fs.appendFile(file, " message\n[error] failed\n");
		const lines = ["[info] waiting before opening", "[info] split message", "[error] failed"];
		await expect.poll(() => watcher.getBuffer()).toEqual(lines);
		await expect.poll(() => batches.flatMap(batch => batch.lines)).toEqual(lines);
		expect(watcher.getSnapshot()).toEqual({ lines, nextSequence: 3 });
	} finally {
		watcher.stop();
		await fs.rm(directory, { recursive: true, force: true });
	}
});

test("closing the last viewer releases the watch, and reopening replays new and rotated logs once", async () => {
	const directory = await fs.mkdtemp(path.join(os.tmpdir(), "omp-log-test-"));
	const old = path.join(directory, "omp.2026-01-01.111.log");
	await fs.writeFile(old, "finished run\n");
	const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
	await fs.utimes(old, twoDaysAgo, twoDaysAgo);
	const watchHandles = () => process.getActiveResourcesInfo().filter(kind => kind === "FSEventWrap").length;
	const before = watchHandles();
	const watcher = new LogWatcher(directory);
	try {
		await watcher.prepare();
		expect(watchHandles()).toBe(before);
		await watcher.start();
		expect(watchHandles() - before).toBe(1);
		await fs.appendFile(old, "[info] woke up\n");
		await expect.poll(() => watcher.getBuffer()).toEqual(["[info] woke up"]);
		watcher.stop();
		await expect.poll(watchHandles).toBe(before);
		await fs.rename(old, `${old}.old`);
		await fs.writeFile(old, "[info] new file after rotation, even though longer\n");
		expect(watcher.getSnapshot()).toEqual({ lines: ["[info] woke up"], nextSequence: 1 });
		await watcher.start();
		expect(watcher.getSnapshot()).toEqual({
			lines: ["[info] woke up", "[info] new file after rotation, even though longer"],
			nextSequence: 2,
		});
	} finally {
		watcher.stop();
		await fs.rm(directory, { recursive: true, force: true });
	}
});

test("replay skips an oversized partial line and rejoins UTF-8 split across writes", async () => {
	const directory = await fs.mkdtemp(path.join(os.tmpdir(), "omp-log-test-"));
	const file = path.join(directory, "omp.test.log");
	const watcher = new LogWatcher(directory);
	try {
		await watcher.prepare();
		await fs.writeFile(file, `${"x".repeat(300 * 1024)}\n[info] complete\n`);
		const line = Buffer.from("[info] tiếng Việt\n");
		const split = line.indexOf(0xe1) + 1;
		await fs.appendFile(file, line.subarray(0, split));
		await watcher.start();
		expect(watcher.getBuffer()).toEqual(["[info] complete"]);
		await fs.appendFile(file, line.subarray(split));
		await expect
			.poll(() => watcher.getSnapshot())
			.toEqual({
				lines: ["[info] complete", "[info] tiếng Việt"],
				nextSequence: 2,
			});
	} finally {
		watcher.stop();
		await fs.rm(directory, { recursive: true, force: true });
	}
});
