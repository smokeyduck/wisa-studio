import { once } from "node:events";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron } from "playwright";
import { appProfilePaths } from "../src/shared/profile-paths";

for (const savedDetail of [undefined, "compact", "full"] as const) {
	test(`transcript progress is readable without a log wall (${savedDetail ?? "new profile"})`, async () => {
		const profile = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-activity-"));
		const desktop = appProfilePaths(profile, false).userData;
		const project = path.join(profile, "project");
		await Promise.all([fs.mkdir(desktop, { recursive: true }), fs.mkdir(project)]);
		await fs.writeFile(
			path.join(desktop, "prefs.json"),
			JSON.stringify({
				language: "en",
				firstRunComplete: true,
				...(savedDetail ? { transcriptDetail: savedDetail } : {}),
			}),
		);
		const env = {
			...process.env,
			WISA_PROFILE_ROOT: profile,
			OMP_SIDECAR: "source",
			OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
			OMP_BUNDLED_OMP: path.resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
			OMP_GUI_TEST_HISTORY: "80",
		};
		Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
		const app = await electron.launch({ args: [path.resolve("."), project], env });
		const mainWindow = (page: { url: () => string }) => page.url().includes("/out/renderer/index.html");
		await expect.poll(() => app.windows().some(mainWindow)).toBe(true);
		const page = app.windows().find(mainWindow)!;
		const errors: string[] = [];
		page.on("pageerror", error => errors.push(error.message));
		try {
			await page.setViewportSize({ width: 1280, height: 900 });
			await page.emulateMedia({ reducedMotion: "reduce" });
			const input = page.locator(".omp-composer-box textarea");
			await expect(input).toBeVisible();
			await expect
				.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status)
				.toBe("ready");
			const prefs = await page.evaluate(() => window.omp.prefs.get());
			expect((prefs as Record<string, unknown>).transcriptDetail).toBe(savedDetail);
			await page.getByRole("button", { name: "Settings", exact: true }).click();
			const settings = page.getByRole("dialog", { name: "Settings", exact: true });
			await expect(settings).toBeVisible();
			const options = settings.locator('input[name="transcriptDetail"]');
			await expect(options).toHaveCount(0);
			await expect(settings.getByText("Conversation detail", { exact: true })).toHaveCount(0);
			await page.keyboard.press("Escape");
			await expect(settings).toHaveCount(0);

			await page.evaluate(() => window.omp.rpc.prompt("fixture activity"));
			const group = page.locator(".omp-execution-group").last();
			const preview = group.locator(".omp-execution-preview");
			const header = group.locator(".omp-execution-group-header");
			await expect(header).toHaveAttribute("aria-expanded", "true");
			await expect(group.locator(".omp-read-group-header")).toHaveCount(1);
			// Activity opens automatically; reasoning and long output keep their own disclosures.
			await expect(group.locator(".omp-thinking-header")).toBeVisible();
			await expect(group.locator(".omp-thinking-body")).toHaveCount(0);
			const narration = page.getByText("I am inspecting the transcript and checking the build.", { exact: true });
			await expect(narration).toHaveCount(1);
			await page.screenshot({ path: `test-results/transcript-activity-${savedDetail ?? "default"}.png` });

			// Legacy Compact also uses Default and collapses on interruption.
			if (savedDetail === "compact") {
				await page.getByRole("button", { name: "Abort", exact: true }).click();
				await expect(header).toHaveAttribute("aria-expanded", "false");
				await expect(group.locator('[role="status"]')).toContainText("interrupted");
				await expect(preview.locator("li")).toHaveCount(1);
				await expect(preview.locator('[data-status="interrupted"]')).toContainText("transcriptDetail");
				await page.screenshot({ path: "test-results/transcript-activity-interrupted.png" });
				expect(errors).toEqual([]);
				return;
			}

			await header.click();
			await expect(header).toHaveAttribute("aria-expanded", "false");
			await expect(preview.locator("li")).toHaveCount(3);
			await expect(preview).toContainText("bun run check:types");
			await expect(preview).toContainText("bun run build");
			await expect(preview).toContainText("transcriptDetail");
			// Details are keyboard reachable. Opening the preview keeps a stable focus target.
			await preview.locator("button").first().focus();
			await page.keyboard.press("Enter");
			await expect(header).toBeFocused();
			await expect(header).toHaveAttribute("aria-expanded", "true");
			await expect(group.locator(".omp-read-group-header")).toHaveCount(1);
			const failedCard = group.locator('.omp-tool-card[data-tool-error="true"]');
			await failedCard.locator(".omp-tool-header").click();
			await expect(failedCard).toContainText("Build failed: missing local dependency");
			await group.getByRole("button", { name: "Collapse process", exact: true }).click();
			await expect(header).toHaveAttribute("aria-expanded", "false");
			await expect(group.locator(".omp-tool-body")).toHaveCount(0);

			await page.setViewportSize({ width: 800, height: 720 });
			const overflows = await preview
				.locator(".omp-execution-activity-step")
				.evaluateAll(nodes => nodes.some(node => node.scrollWidth > node.clientWidth + 1));
			expect(overflows).toBe(false);
			await page.setViewportSize({ width: 1280, height: 900 });
			await preview.locator("button").first().click();
			await expect(header).toHaveAttribute("aria-expanded", "true");
			await page.evaluate(() => window.omp.rpc.bash("fixture:activity:finish"));
			await expect(page.getByRole("button", { name: "Abort", exact: true })).toHaveCount(0);
			await expect(header).toHaveAttribute("aria-expanded", "false");
			await expect(
				page.getByText("Type checks passed. The build needs a local dependency.", { exact: true }),
			).toBeVisible();
			await expect(group.locator(".omp-tool-body, .omp-thinking-body")).toHaveCount(0);
			await expect(preview.locator("li")).toHaveCount(1);
			await expect(preview).toContainText("bun run build");
			await page.screenshot({ path: "test-results/transcript-activity-settled.png" });
			// Settled history remains available through the same disclosure.
			await header.click();
			await expect(header).toHaveAttribute("aria-expanded", "true");
			await expect(group.locator(".omp-read-group-header")).toHaveCount(1);
			await header.click();

			await page.evaluate(() => window.omp.rpc.prompt("fixture delegate"));
			const scroll = page.locator(".omp-transcript-scroll");
			const cards = scroll.locator('[data-transcript-kind="subagent"] button[aria-haspopup="dialog"]');
			await expect(scroll.getByText("Delegation complete.", { exact: true })).toBeVisible();
			await expect(cards).toHaveCount(1);
			await expect(cards.first().getByText("Replied", { exact: true })).toHaveCount(1);
			await expect(scroll.getByText("Agent fixture-review replied.", { exact: true })).toHaveCount(0);
			await expect(page.getByText("Agent fixture-review replied.", { exact: true })).toHaveCount(0);
			await page.screenshot({ path: "test-results/subagent-replies-folded.png" });
			await cards.first().click();
			const dialog = page.getByRole("dialog", { name: "Fixture reviewer", exact: true });
			await expect(dialog.getByText("The first review is complete.", { exact: true })).toBeVisible();
			await dialog.getByRole("button", { name: "Close", exact: true }).click();
			await page.reload();
			await expect(scroll.getByText("Delegation complete.", { exact: true })).toBeVisible();
			await expect(cards).toHaveCount(1);
			await expect(cards.first().getByText("Replied", { exact: true })).toHaveCount(1);
			await expect(scroll.getByText("Agent fixture-review replied.", { exact: true })).toHaveCount(0);
			expect(errors).toEqual([]);
		} finally {
			await app.evaluate(({ app }) => app.exit(0));
			await fs.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
		}
	});
}

for (const reducedMotion of ["no-preference", "reduce"] as const) {
	test(`assistant commentary never overlaps activity while layout changes (${reducedMotion})`, async () => {
		const profile = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-commentary-"));
		const desktop = appProfilePaths(profile, false).userData;
		const project = path.join(profile, "project");
		await Promise.all([fs.mkdir(desktop, { recursive: true }), fs.mkdir(project)]);
		await fs.writeFile(path.join(desktop, "prefs.json"), JSON.stringify({ language: "en", firstRunComplete: true }));
		const env = {
			...process.env,
			WISA_PROFILE_ROOT: profile,
			OMP_SIDECAR: "source",
			OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
			OMP_BUNDLED_OMP: path.resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
			OMP_GUI_TEST_HISTORY: "80",
		};
		Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
		const app = await electron.launch({ args: [path.resolve("."), project], env });
		const mainWindow = (page: { url: () => string }) => page.url().includes("/out/renderer/index.html");
		await expect.poll(() => app.windows().some(mainWindow)).toBe(true);
		const page = app.windows().find(mainWindow)!;
		const errors: string[] = [];
		page.on("pageerror", error => errors.push(error.message));
		try {
			await page.setViewportSize({ width: 1000, height: 800 });
			await page.emulateMedia({ reducedMotion });
			await expect(page.locator(".omp-composer-box textarea")).toBeVisible();
			await expect
				.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status)
				.toBe("ready");
			// Sample every painted frame, not only after ResizeObserver/React have settled.
			await page.evaluate(() => {
				const geometry = { frames: 0, violations: [] as string[], stopped: false, sample: () => {} };
				geometry.sample = () => {
					geometry.frames++;
					const rows = [...document.querySelectorAll<HTMLElement>(".omp-transcript-window > [data-index]")];
					let previous: { bottom: number; key: string | undefined } | undefined;
					for (const row of rows) {
						const content = row.querySelector<HTMLElement>(":scope > .omp-transcript-row")!;
						const bounds = content.getBoundingClientRect();
						if (bounds.height === 0) continue;
						if (previous && bounds.top < previous.bottom - 0.75 && geometry.violations.length < 10) {
							geometry.violations.push(
								`${previous.key} overlaps ${row.dataset.rowKey} by ${previous.bottom - bounds.top}px`,
							);
						}
						previous = { bottom: bounds.bottom, key: row.dataset.rowKey };
					}
				};
				Object.assign(window, { commentaryGeometry: geometry });
				const frame = () => {
					if (geometry.stopped) return;
					geometry.sample();
					requestAnimationFrame(frame);
				};
				requestAnimationFrame(frame);
			});
			await page.evaluate(() => window.omp.rpc.prompt("fixture commentary overlap"));
			const first = page.locator(".omp-execution-group").last();
			const firstHeader = first.locator(".omp-execution-group-header");
			await expect(firstHeader).toHaveAttribute("aria-expanded", "true");
			await firstHeader.evaluate(element => {
				element.setAttribute("data-handover-proof", "original");
			});
			await page.evaluate(() => window.omp.rpc.bash("fixture:commentary:complete-first"));
			await expect(first).toHaveAttribute("data-state", "failed");
			await expect(firstHeader).toHaveAttribute("aria-expanded", "true");
			await page.evaluate(() => window.omp.rpc.bash("fixture:commentary:begin"));
			const narration = page.locator(".markdown-body p").filter({ hasText: "Có nhánh trong Core ép Computer" });
			await expect(narration).toHaveCount(1);
			await expect(firstHeader).toHaveAttribute("data-handover-proof", "original");
			await expect(firstHeader).toHaveAttribute("aria-expanded", "true");
			await firstHeader.click();
			await expect(firstHeader).toHaveAttribute("aria-expanded", "false");
			for (let index = 0; index < 4; index++) {
				const before = (await narration.innerText()).length;
				await page.evaluate(() => window.omp.rpc.bash("fixture:commentary:append"));
				await expect.poll(async () => (await narration.innerText()).length).toBeGreaterThan(before);
				await expect(firstHeader).toHaveAttribute("aria-expanded", "false");
			}
			await page.evaluate(() => window.omp.rpc.bash("fixture:commentary:finish"));
			await expect(narration).toContainText("nhận bắt buộc từ hệ điều hành/nhà cung cấp.");
			const group = page.locator(".omp-execution-group").last();
			const header = group.locator(".omp-execution-group-header");
			await expect(header).toHaveAttribute("aria-expanded", "true");
			await expect(page.locator('[data-handover-proof="original"]')).toHaveAttribute("aria-expanded", "false");
			for (const width of [440, 620, 390]) {
				// Force line wrapping and read geometry in the same task, before the
				// virtualizer can replace cached heights. Actual siblings must still fit.
				await page.evaluate(width => {
					const scroll = document.querySelector<HTMLElement>(".omp-transcript-scroll")!;
					scroll.style.width = `${width}px`;
					const { commentaryGeometry } = window as unknown as {
						commentaryGeometry: { sample: () => void };
					};
					commentaryGeometry.sample();
				}, width);
				await header.click();
				await expect(header).toHaveAttribute("aria-expanded", "false");
				await header.click();
				await expect(header).toHaveAttribute("aria-expanded", "true");
			}
			await page.getByRole("button", { name: "Abort", exact: true }).click();
			await expect(header).toHaveAttribute("aria-expanded", "false");
			await expect(narration).toHaveCount(1);
			expect((await narration.innerText()).replace(/\s+/g, " ")).toBe(
				"Có nhánh trong Core ép Computer sang prompt khi thiếu cờ UI trong context, nên vẫn có thể hỏi dù đang ở Full access. Tôi sẽ bỏ nhánh này trong Wisa và dùng chính sách quyền chung: mặc định tự duyệt, vẫn giữ các chặn được cấu hình rõ và xác nhận bắt buộc từ hệ điều hành/nhà cung cấp.",
			);
			await page.screenshot({ path: `test-results/transcript-commentary-${reducedMotion}.png` });
			const geometry = await page.evaluate(() => {
				const { commentaryGeometry } = window as unknown as {
					commentaryGeometry: { frames: number; violations: string[]; stopped: boolean; sample: () => void };
				};
				commentaryGeometry.sample();
				commentaryGeometry.stopped = true;
				return {
					frames: commentaryGeometry.frames,
					violations: commentaryGeometry.violations,
					transitions: [
						...document.querySelectorAll<HTMLElement>(
							".omp-transcript-canvas, .omp-transcript-window, .omp-transcript-window > [data-index]",
						),
					].map(element => getComputedStyle(element).transitionProperty),
				};
			});
			expect(geometry.frames).toBeGreaterThan(0);
			expect(geometry.violations).toEqual([]);
			expect([...new Set(geometry.transitions)]).toEqual(["none"]);
			expect(errors).toEqual([]);
		} finally {
			if (app.process().exitCode === null) {
				const exited = once(app.process(), "exit", { signal: AbortSignal.timeout(15_000) });
				await app.evaluate(({ app }) => app.exit(0));
				await exited;
			}
			await fs.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
		}
	});
}

for (const hideThinkingBlock of [false, true]) {
	test(`reasoning is ${hideThinkingBlock ? "hidden with a reduced-motion-aware status" : "localized and collapses at the first answer delta"}`, async () => {
		const profile = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-thinking-"));
		const desktop = appProfilePaths(profile, false).userData;
		const project = path.join(profile, "project");
		await Promise.all([fs.mkdir(desktop, { recursive: true }), fs.mkdir(project)]);
		await fs.writeFile(
			path.join(desktop, "prefs.json"),
			JSON.stringify({
				language: hideThinkingBlock ? "en" : "vi",
				firstRunComplete: true,
				displayPreferences: { hideThinkingBlock },
			}),
		);
		const env = {
			...process.env,
			WISA_PROFILE_ROOT: profile,
			OMP_SIDECAR: "source",
			OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
			OMP_BUNDLED_OMP: path.resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
		};
		Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
		const app = await electron.launch({ args: [path.resolve("."), project], env });
		try {
			const mainWindow = (page: { url: () => string }) => page.url().includes("/out/renderer/index.html");
			await expect.poll(() => app.windows().some(mainWindow)).toBe(true);
			const page = app.windows().find(mainWindow)!;
			await page.emulateMedia({ reducedMotion: "no-preference" });
			await expect
				.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status)
				.toBe("ready");
			await page.evaluate(() => window.omp.rpc.prompt("fixture thinking"));
			if (!hideThinkingBlock) {
				const header = page.locator(".omp-thinking-header");
				const body = page.locator(".omp-thinking-body");
				await expect(header).toContainText("Đang suy luận…");
				await expect(header).toHaveAttribute("aria-expanded", "true");
				await expect(body).toHaveText("Planning the next step.");
				await page.screenshot({ path: "test-results/transcript-reasoning-vi.png" });
				await page.evaluate(() => window.omp.rpc.setSetting("fixture.answerAfterThinking", true));
				await expect(page.getByText("The answer is ready.", { exact: true })).toBeVisible();
				await expect(header).toContainText("Đã suy luận");
				await expect(header).toHaveAttribute("aria-expanded", "false");
				await expect(body).toHaveCount(0);
				await header.click();
				await expect(body).toHaveText("Planning the next step.");
				return;
			}
			const indicator = page.locator(".omp-thinking-block--pulse");
			const spinner = indicator.locator("svg");
			await expect(indicator).toHaveText("Thinking…");
			await expect(spinner).toHaveCSS("animation-timing-function", "linear");
			const poses = await spinner.evaluate(async element => {
				const transforms = new Set<string>();
				for (let frame = 0; frame < 8; frame++) {
					await new Promise<number>(resolve => requestAnimationFrame(resolve));
					transforms.add(getComputedStyle(element).transform);
				}
				return transforms.size;
			});
			expect(poses).toBeGreaterThan(4);
			await page.screenshot({ path: "test-results/transcript-thinking.png" });
			await page.emulateMedia({ reducedMotion: "reduce" });
			await expect(spinner).toHaveCSS("animation-name", "none");
			await expect(indicator).toHaveText("Thinking…");
			await page.getByRole("button", { name: "Abort", exact: true }).click();
			await expect(indicator).toHaveCount(0);
		} finally {
			if (app.process().exitCode === null) {
				const exited = once(app.process(), "exit", { signal: AbortSignal.timeout(15_000) });
				await app.evaluate(({ app }) => app.exit(0));
				await exited;
			}
			await fs.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
		}
	});
}
