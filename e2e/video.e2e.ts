import { execFileSync, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron } from "playwright";
import { appProfilePaths } from "../src/shared/profile-paths";

test("restored local MP4 and WebM play and seek without agent autoplay", async () => {
	test.skip(spawnSync("ffmpeg", ["-version"]).error != null, "FFmpeg is needed to generate local video fixtures");
	const profile = await realpath(await mkdtemp(join(tmpdir(), "wisa-video-e2e-")));
	const project = join(profile, "project");
	const executablePath = process.env.OMP_GUI_TEST_APP;
	const { agentDir, userData } = appProfilePaths(profile, Boolean(executablePath));
	const sessionPath = join(agentDir, "sessions", "workspace", "video-session.jsonl");
	let app: ElectronApplication | undefined;
	try {
		await Promise.all([
			mkdir(project),
			mkdir(userData, { recursive: true }),
			mkdir(dirname(sessionPath), { recursive: true }),
		]);
		for (const [extension, codec] of [
			["mp4", "libx264"],
			["webm", "libvpx"],
		]) {
			execFileSync("ffmpeg", [
				"-v",
				"error",
				"-f",
				"lavfi",
				"-i",
				"testsrc2=size=160x90:rate=10",
				"-t",
				"4",
				"-c:v",
				codec,
				"-pix_fmt",
				"yuv420p",
				"-threads",
				"1",
				join(project, `clip.${extension}`),
			]);
		}
		const timestamp = new Date().toISOString();
		const webm = process.platform === "win32" ? join(project, "clip.webm") : "clip.webm";
		const content = `![MP4 clip](clip.mp4)\n\n<video src="${webm}" title="WebM clip" autoplay></video>`;
		const records = [
			{ type: "session", version: 3, id: randomUUID(), timestamp, cwd: project },
			{
				type: "message",
				id: "aabbccdd",
				parentId: null,
				timestamp,
				message: {
					role: "assistant",
					content: [{ type: "text", text: content }],
					api: "openai-completions",
					provider: "test",
					model: "test",
					usage: {
						input: 0,
						output: 0,
						cacheRead: 0,
						cacheWrite: 0,
						totalTokens: 0,
						cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
					},
					stopReason: "stop",
					timestamp: Date.now(),
				},
			},
		];
		await writeFile(sessionPath, `${records.map(value => JSON.stringify(value)).join("\n")}\n`);
		await writeFile(
			join(userData, "prefs.json"),
			JSON.stringify({
				language: "en",
				firstRunComplete: true,
				onboarding: { tutorialCompleted: { v1: true } },
				tabLayouts: [{ version: 1, tabs: [{ cwd: project, sessionPath, kind: "agent" }], activeIndex: 0 }],
			}),
		);
		const env = { ...process.env, WISA_PROFILE_ROOT: profile };
		Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
		Reflect.deleteProperty(env, "OMP_SIDECAR");
		Reflect.deleteProperty(env, "OMP_SIDECAR_CLI");
		app = await electron.launch({ executablePath, args: executablePath ? [] : [resolve("out/main/index.js")], env });
		const page = await app.firstWindow();
		const welcome = page.getByRole("dialog", { name: "Welcome to WISA" });
		await welcome.getByRole("button", { name: "Later", exact: true }).click();
		await expect(welcome).toHaveCount(0);
		const inspector = page.locator(".omp-inspector");
		await page.getByRole("button", { name: "Right sidebar", exact: true }).click();
		await inspector.getByRole("button", { name: "Files", exact: true }).click();
		for (const [label, file] of [
			["MP4 clip", "clip.mp4"],
			["WebM clip", "clip.webm"],
		] as const) {
			await inspector.locator(`[data-tree-id="file:${file}"]`).click();
			await expect(page.locator("video").and(page.getByLabel(label))).toHaveAttribute(
				"src",
				/^wisa-video:\/\/media\//,
			);
			const video = inspector.locator("video").and(inspector.getByLabel(file, { exact: true }));
			await expect(video).toHaveAttribute("src", /^wisa-video:\/\/media\//);
			await expect.poll(() => video.evaluate(node => (node as HTMLVideoElement).duration)).toBeCloseTo(4);
			expect(
				await video.evaluate(node => {
					const player = node as HTMLVideoElement;
					return { autoplay: player.autoplay, paused: player.paused, currentTime: player.currentTime };
				}),
			).toEqual({ autoplay: false, paused: true, currentTime: 0 });
			await video.evaluate(node => (node as HTMLVideoElement).play());
			await expect.poll(() => video.evaluate(node => (node as HTMLVideoElement).currentTime)).toBeGreaterThan(0.1);
			await video.evaluate(node => {
				const player = node as HTMLVideoElement;
				player.pause();
				player.currentTime = 3;
			});
			await expect
				.poll(() =>
					video.evaluate(node => {
						const player = node as HTMLVideoElement;
						return player.paused && !player.seeking && player.readyState >= 2 ? player.currentTime : 0;
					}),
				)
				.toBeCloseTo(3);
		}
	} finally {
		if (app) await app.evaluate(({ app }) => app.exit(0));
		await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
	}
});
