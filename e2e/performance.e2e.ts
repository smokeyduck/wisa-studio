import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron, type Locator, type Page } from "playwright";
import { appProfilePaths } from "../src/shared/profile-paths";
import { openSessionSwitcher } from "./session-switcher";

interface FrameTimes {
	frames: number;
	medianMs: number | null;
	p95Ms: number | null;
	framesOver50Ms: number;
}

async function frameTimes(page: Page, action: () => Promise<void>): Promise<FrameTimes> {
	const recorder = await page.evaluateHandle(() => {
		const times: number[] = [];
		let previous: number | undefined;
		let frame = requestAnimationFrame(function sample(now) {
			if (previous !== undefined) times.push(now - previous);
			previous = now;
			frame = requestAnimationFrame(sample);
		});
		return () => {
			cancelAnimationFrame(frame);
			return times;
		};
	});
	let times: number[];
	try {
		await action();
	} finally {
		times = await recorder.evaluate(stop => stop());
		await recorder.dispose();
	}
	times.sort((a, b) => a - b);
	return {
		frames: times.length,
		medianMs: times[Math.floor(times.length * 0.5)] ?? null,
		p95Ms: times[Math.max(0, Math.ceil(times.length * 0.95) - 1)] ?? null,
		framesOver50Ms: times.filter(ms => ms > 50).length,
	};
}

async function scrollForFrames(scroller: Locator, delta: number): Promise<void> {
	await scroller.evaluate(async (element, delta) => {
		for (let frame = 0; frame < 24; frame++) {
			await new Promise(requestAnimationFrame);
			element.scrollTop += delta;
		}
	}, delta);
}

async function dragDivider(page: Page, separator: Locator, delta: number): Promise<void> {
	const rect = await separator.boundingBox();
	if (!rect) throw new Error("The resize divider is outside the viewport");
	const x = rect.x + rect.width / 2;
	const y = rect.y + rect.height / 2;
	await page.mouse.move(x, y);
	await page.mouse.down();
	for (let frame = 1; frame <= 24; frame++) {
		await page.evaluate(() => new Promise(requestAnimationFrame));
		await page.mouse.move(x + (delta * frame) / 24, y);
	}
	await page.mouse.up();
}

test("bounded history rendering and workspace interaction responsiveness", async () => {
	test.skip(process.env.OMP_GUI_PERFORMANCE !== "1", "Explicit local performance audit");
	test.setTimeout(900_000);
	const results: object[] = [];
	const roots = [
		{ name: "candidate", root: process.cwd() },
		...(process.env.OMP_GUI_BASELINE_DIR ? [{ name: "baseline", root: process.env.OMP_GUI_BASELINE_DIR }] : []),
	];
	const counts = process.env.OMP_GUI_PERFORMANCE_MESSAGES
		? process.env.OMP_GUI_PERFORMANCE_MESSAGES.split(",").map(Number)
		: [5_000, 20_000, 50_000];
	const runs = Number(process.env.OMP_GUI_PERFORMANCE_RUNS ?? 3);
	for (const count of counts)
		for (let run = 0; run < runs; run++)
			for (const subject of run % 2 ? [...roots].reverse() : roots) {
				const profile = await fs.mkdtemp(path.join(await fs.realpath(os.tmpdir()), "omp-gui-perf-"));
				const project = path.join(profile, "project");
				const desktop = appProfilePaths(profile, false).userData;
				await Promise.all([fs.mkdir(project), fs.mkdir(desktop, { recursive: true })]);
				await fs.writeFile(
					path.join(desktop, "prefs.json"),
					JSON.stringify({
						language: "en",
						firstRunComplete: true,
						sidebar: {
							lane: "code",
							registeredWorkspaces: Array.from({ length: 600 }, (_, i) => path.join(profile, `project-${i}`)),
						},
					}),
				);
				const env: Record<string, string> = {
					WISA_PROFILE_ROOT: profile,
					OMP_SIDECAR: "source",
					OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
					OMP_BUNDLED_OMP: path.resolve("resources", process.platform === "win32" ? "omp.exe" : "omp"),
					OMP_GUI_TEST_HISTORY: String(count),
				};
				for (const [key, value] of Object.entries(process.env)) {
					if (value !== undefined && !/^(?:OMP_|PI_|WISA_|ELECTRON_RUN_AS_NODE$)/i.test(key)) env[key] = value;
				}
				const started = performance.now();
				const app = await electron.launch({
					args: [path.join(subject.root, "out/main/index.js"), project],
					env,
				});
				const isMain = (page: { url(): string }) => page.url().endsWith("/renderer/index.html");
				await expect.poll(() => app.windows().some(isMain)).toBe(true);
				const page = app.windows().find(isMain)!;
				const errors: string[] = [];
				page.on("pageerror", error => errors.push(error.message));
				try {
					await expect(page.locator("[data-transcript-kind]").first()).toBeVisible({ timeout: 60000 });
					const browserWindow = await app.browserWindow(page);
					await browserWindow.evaluate(window => window.setContentSize(1280, 900));
					const startupMs = performance.now() - started;
					const mountedRows = await page.locator("[data-transcript-kind]").count();
					expect(mountedRows).toBeLessThan(150);
					const input = page.locator("textarea").first();
					await input.click();
					const inputMs: number[] = [];
					for (const character of "abcdefghijklmnopqrst") {
						const before = performance.now();
						await page.keyboard.type(character);
						await page.evaluate(() =>
							(() => {
								const { promise, resolve } = Promise.withResolvers<void>();
								requestAnimationFrame(() => resolve());
								return promise;
							})(),
						);
						inputMs.push(performance.now() - before);
					}
					await expect(input).toHaveValue("abcdefghijklmnopqrst");
					const switchMs: number[] = [];
					let interactions: Record<string, FrameTimes> | undefined;
					if (count === counts[0] && run === 0) {
						await page.evaluate(() => window.omp.rpc.prompt("fixture stream"));
						await expect(page.getByRole("button", { name: "Abort", exact: true })).toBeVisible();
						const sidebar = page.locator(".omp-session-sidebar");
						const projects = sidebar.locator(".omp-sidebar-list");
						await expect.poll(() => projects.evaluate(list => list.scrollHeight)).toBeGreaterThan(4_000);
						const sidebarScroll = await frameTimes(page, () => scrollForFrames(projects, 120));
						expect(await projects.evaluate(list => list.scrollTop)).toBeGreaterThan(2_000);
						const sidebarHandle = sidebar.getByRole("separator");
						const sidebarBefore = (await sidebar.boundingBox())!.width;
						const sidebarResize = await frameTimes(page, () => dragDivider(page, sidebarHandle, 55));
						await expect.poll(async () => (await sidebar.boundingBox())!.width).toBeGreaterThan(sidebarBefore + 35);
						await page.getByRole("button", { name: "Right sidebar", exact: true }).click();
						const inspector = page.locator('.omp-inspector[data-layout="docked"]');
						await expect(inspector).toBeVisible();
						await expect(inspector).toHaveAttribute("data-motion", "idle");
						const inspectorHandle = inspector.getByRole("separator");
						// Start at the minimum so the drag does not hit the conversation-width cap.
						await inspectorHandle.press("Home");
						await expect(inspectorHandle).toHaveAttribute("aria-valuenow", "360");
						const inspectorBefore = (await inspector.boundingBox())!.width;
						const inspectorResize = await frameTimes(page, () => dragDivider(page, inspectorHandle, -55));
						await expect.poll(async () => (await inspector.boundingBox())!.width).toBeGreaterThan(inspectorBefore + 35);
						const transcript = page.locator(".omp-transcript-scroll");
						await expect(transcript.locator(".omp-streaming").first()).toBeVisible();
						const streamScroll = await frameTimes(page, async () => {
							await transcript.hover();
							await page.mouse.wheel(0, -450);
							await scrollForFrames(transcript, -50);
						});
						interactions = { sidebarScroll, sidebarResize, inspectorResize, streamScroll };
						for (let index = 1; index < 5; index++) {
							await page.keyboard.press(process.platform === "darwin" ? "Meta+t" : "Control+t");
							await expect
								.poll(async () => (await page.evaluate(() => window.omp.tabs.list())).length)
								.toBe(index + 1);
							await expect(page.locator("[data-transcript-kind]").first()).toBeVisible();
						}
						// Measure switching itself, not opening the session list.
						await openSessionSwitcher(page);
						for (let index = 0; index < 20; index++) {
							const before = performance.now();
							await page
								.locator('.omp-tab-scroller [role="tab"]')
								.nth(index % 5)
								.click();
							await expect(page.locator("textarea").first()).toBeEnabled();
							await page.evaluate(() =>
								(() => {
									const { promise, resolve } = Promise.withResolvers<void>();
									requestAnimationFrame(() => resolve());
									return promise;
								})(),
							);
							switchMs.push(performance.now() - before);
						}
						await page.locator("[data-session-switcher-trigger]").click();
					}
					const gpu = await app.evaluate(({ app }) => app.getGPUFeatureStatus().gpu_compositing);
					const item = {
						subject: subject.name,
						count,
						run,
						gpu,
						startupMs,
						mountedRows,
						inputMs,
						switchMs,
						interactions,
						errors,
					};
					results.push(item);
					await fs.writeFile("test-results/performance.json", JSON.stringify(results, null, 2));
					expect(errors).toEqual([]);
				} finally {
					const exited = new Promise<void>(resolve => app.process().once("exit", () => resolve()));
					await app.evaluate(({ app }) => app.exit(0));
					await exited;
					await fs.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
				}
			}
});
