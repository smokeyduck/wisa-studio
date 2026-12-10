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
			OMP_GUI_TEST_ACTIVITY_BULK: savedDetail === undefined ? "1" : "0",
		};
		Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
		const app = await electron.launch({ args: [path.resolve("."), project], env });
		const mainWindow = (page: { url: () => string }) => page.url().includes("/out/renderer/index.html");
		await expect.poll(() => app.windows().some(mainWindow)).toBe(true);
		const page = app.windows().find(mainWindow)!;
		const errors: string[] = [];
		page.on("pageerror", error => errors.push(error.message));
		try {
			await page.setViewportSize({ width: 1280, height: 976 });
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
			const header = group.locator(".omp-execution-group-header");
			await expect(header).toHaveAttribute("aria-expanded", "false");
			await expect(header.getByRole("status")).toHaveText("Working");
			const step = header.locator(".omp-execution-group-description");
			await expect(step).toHaveText(
				savedDetail === undefined ? "Search text field55" : "Search text transcriptDetail",
			);
			const [chevron, label] = await Promise.all([
				header.locator(".omp-disclosure-chevron").boundingBox(),
				step.boundingBox(),
			]);
			if (!chevron || !label) throw new Error("Missing working step");
			expect(label.x).toBeGreaterThanOrEqual(chevron.x + chevron.width);
			await expect(header.locator(".omp-execution-group-elapsed")).toHaveText(/\d+s$/);
			await expect(header).not.toContainText("failed");
			await expect(page.locator('.omp-execution-group[data-state="running"]')).toHaveCount(1);
			await expect(group.locator(".omp-execution-group-body")).toHaveCount(0);
			await expect(group.getByRole("button")).toHaveCount(1);
			await expect(header.locator(".omp-shimmer-text")).toHaveCSS("animation-name", "none");
			const evalRows = page.locator(".omp-eval-progress .omp-tool-card");
			const evalStep = evalRows.nth(0);
			const failedEval = evalRows.nth(1);
			await expect(evalRows.locator(".omp-tool-summary")).toHaveText([
				"Check TypeScript types",
				"Read the saved report",
			]);
			await expect(evalRows.locator(".omp-tool-name")).toHaveCount(0);
			await expect(evalStep.locator(".omp-tool-status")).toHaveText("running");
			await expect(evalStep.locator(".omp-tool-summary.omp-shimmer-text")).toHaveText("Check TypeScript types");
			await expect(evalStep.locator(".omp-tool-header")).toHaveAttribute("aria-expanded", "false");
			await expect(failedEval.locator(".omp-tool-status")).toHaveText("Failed");
			await expect(evalRows.locator(".omp-tool-duration")).toHaveCount(0);
			await expect(evalRows.locator(".omp-tool-body")).toHaveCount(0);
			await page.screenshot({ path: `test-results/transcript-activity-${savedDetail ?? "default"}.png` });
			await header.focus();
			await page.keyboard.press("Enter");
			await expect(header).toHaveAttribute("aria-expanded", "true");
			await expect(group.locator(".omp-read-group-header")).toHaveCount(1);
			await expect(group.getByText("Check TypeScript types", { exact: true })).toHaveCount(0);
			await expect(evalStep.locator(".omp-tool-summary")).toBeVisible();
			// Tool results and reasoning are still available inside the disclosure.
			await expect(group.locator(".omp-thinking-header")).toBeVisible();
			await expect(group.locator(".omp-thinking-body")).toHaveCount(0);
			if (savedDetail === "full") {
				const command = group.locator(".omp-tool-header", { hasText: "bun run build" });
				await expect(command.locator(".omp-tool-command-icon")).toBeVisible();
				const [commandBox, groupBox] = await Promise.all([command.boundingBox(), group.boundingBox()]);
				expect(commandBox!.width).toBeGreaterThan(groupBox!.width * 0.8);
				await page.screenshot({ path: "test-results/transcript-activity-expanded.png" });
			}
			const narration = page.getByText("I am inspecting the transcript and checking the build.", { exact: true });
			await expect(narration).toHaveCount(1);
			const [narrationBox, workingBox] = await Promise.all([narration.boundingBox(), header.boundingBox()]);
			if (!narrationBox || !workingBox) throw new Error("Missing narration or working line");
			expect(narrationBox.y + narrationBox.height).toBeLessThanOrEqual(workingBox.y);

			// Legacy Compact can open the same disclosure; interruption closes it.
			if (savedDetail === "compact") {
				await page.getByRole("button", { name: "Abort", exact: true }).click();
				await expect(header).toHaveAttribute("aria-expanded", "false");
				await expect(group.locator('[role="status"]')).toContainText("interrupted");
				await expect(evalStep.locator(".omp-tool-status")).toHaveText("Interrupted");
				await expect(group.locator(".omp-execution-group-body")).toHaveCount(0);
				await page.screenshot({ path: "test-results/transcript-activity-interrupted.png" });
				expect(errors).toEqual([]);
				return;
			}

			await header.click();
			await expect(header).toHaveAttribute("aria-expanded", "false");
			await expect(group.locator(".omp-execution-group-body")).toHaveCount(0);
			await expect(group.getByRole("button")).toHaveCount(1);
			await header.focus();
			await page.keyboard.press("Enter");
			await expect(header).toBeFocused();
			await expect(header).toHaveAttribute("aria-expanded", "true");
			await expect(group.locator(".omp-read-group-header")).toHaveCount(1);
			const failedCard = group.locator('.omp-tool-card[data-tool-error="true"]');
			await failedCard.locator(".omp-tool-header").click();
			await expect(failedCard).toContainText("Build failed: missing local dependency");
			await header.click();
			await expect(header).toHaveAttribute("aria-expanded", "false");
			await expect(group.locator(".omp-tool-body")).toHaveCount(0);

			await page.setViewportSize({ width: 800, height: 720 });
			await expect(group.getByRole("button")).toHaveCount(1);
			await expect(evalStep.locator(".omp-tool-summary")).toBeVisible();
			await expect(evalRows.locator(".omp-tool-duration")).toHaveCount(0);
			expect(
				await header.evaluate(
					node => node.getBoundingClientRect().right <= node.parentElement!.getBoundingClientRect().right,
				),
			).toBe(true);
			await page.setViewportSize({ width: 1280, height: 976 });
			await header.click();
			await expect(header).toHaveAttribute("aria-expanded", "true");
			if (savedDetail === undefined) {
				await page.evaluate(() => window.omp.rpc.bash("fixture:activity:answer"));
				await expect(page.locator(".omp-streaming-turn")).toContainText("Type checks passed.");
				await expect(page.getByText("The build needs a local dependency.", { exact: false })).toHaveCount(0);
				await expect(page.getByRole("button", { name: "Abort", exact: true })).toBeVisible();
				await expect(group.getByText("Type checks passed.", { exact: true })).toHaveCount(0);
				await expect(page.locator(".omp-streaming-turn")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
				await expect(group).toHaveAttribute("data-state", "running");
				await expect(evalRows.locator(".omp-tool-duration")).toHaveCount(0);
				const [answerBox, workingBox] = await Promise.all([
					page.locator(".omp-streaming-turn").boundingBox(),
					header.boundingBox(),
				]);
				if (!answerBox || !workingBox) throw new Error("Missing streamed answer or working line");
				expect(answerBox.y + answerBox.height).toBeLessThanOrEqual(workingBox.y);
				await expect(header).toHaveAttribute("aria-expanded", "false");
				await expect(group.locator(".omp-execution-group-body")).toHaveCount(0);
				await header.click();
				await expect(group.locator(".omp-read-group-header")).toBeVisible();
				await page.evaluate(() => window.omp.rpc.bash("fixture:activity:commit"));
				await expect(page.getByText("Background check finished.", { exact: true })).toBeVisible();
				await expect(page.getByRole("button", { name: "Abort", exact: true })).toBeVisible();
				await expect(group).toHaveAttribute("data-state", "running");
				await expect(header).not.toContainText("failed");
				await expect(header).toHaveAttribute("aria-expanded", "false");
				await expect(group.locator(".omp-execution-group-body")).toHaveCount(0);
				const committed = page.getByText("Type checks passed. The build needs a local dependency.", {
					exact: true,
				});
				await expect(committed).toBeVisible();
				const [committedBox, liveBox] = await Promise.all([committed.boundingBox(), header.boundingBox()]);
				if (!committedBox || !liveBox) throw new Error("Missing committed answer or working line");
				expect(committedBox.y + committedBox.height).toBeLessThanOrEqual(liveBox.y);
			}
			await page.evaluate(() => window.omp.rpc.bash("fixture:activity:finish"));
			await expect(page.getByRole("button", { name: "Abort", exact: true })).toHaveCount(0);
			await expect(header).toHaveAttribute("aria-expanded", "false");
			await expect(
				page.getByText("Type checks passed. The build needs a local dependency.", { exact: true }),
			).toBeVisible();
			await expect(group.locator(".omp-tool-body, .omp-thinking-body")).toHaveCount(0);
			await expect(group.getByRole("button")).toHaveCount(1);
			await expect(group.locator(".omp-shimmer-text")).toHaveCount(0);
			await expect(header.getByRole("status")).toContainText("1 failed");
			await expect(header.getByRole("status")).not.toContainText("Check TypeScript types");
			await expect(step).toHaveCount(0);
			await expect(header.locator(".omp-execution-group-elapsed")).toHaveCount(0);
			await expect(evalRows.locator(".omp-tool-duration")).toHaveCount(0);
			await expect(evalRows.locator(".omp-tool-summary")).toHaveText([
				"Check TypeScript types",
				"Read the saved report",
			]);
			await expect(evalStep.locator(".omp-tool-status")).toHaveText("done");
			await expect(failedEval.locator(".omp-tool-status")).toHaveText("Failed");
			await failedEval.locator(".omp-tool-header").click();
			await expect(failedEval.locator(".omp-tool-body")).toContainText("Report was not found");
			await expect(header).toHaveAttribute("aria-expanded", "false");
			await failedEval.locator(".omp-tool-header").click();
			await expect(evalRows.locator(".omp-tool-body")).toHaveCount(0);
			const changes = page.locator(".omp-turn-changes");
			await expect(changes.getByText("1 file edited this turn")).toBeVisible();
			await expect(changes.getByText("+2").first()).toBeVisible();
			await expect(changes.getByText("−1").first()).toBeVisible();
			await page.screenshot({ path: `test-results/transcript-activity-settled-${savedDetail ?? "default"}.png` });
			if (savedDetail === "full") {
				await changes.click();
				await expect(page.getByRole("button", { name: "Choose which changes to show" })).toHaveText(
					"Session edits",
				);
				await expect(page.locator(".omp-diff-card-header", { hasText: "App.tsx" })).toBeVisible();
			}
			if (savedDetail === undefined) {
				const request = page.locator(".omp-user-bubble", { hasText: "fixture activity" });
				const reply = page.getByText("Type checks passed. The build needs a local dependency.", { exact: true });
				const [requestBox, replyBox, headerBox] = await Promise.all([
					request.boundingBox(),
					reply.boundingBox(),
					header.boundingBox(),
				]);
				if (!requestBox || !replyBox || !headerBox) throw new Error("Missing conversation layout");
				expect(Math.abs(requestBox.x - replyBox.x)).toBeLessThan(1);
				await expect(request).toHaveCSS("border-top-width", "1px");
				expect(
					await request.evaluate(node => {
						const probe = document.createElement("span");
						probe.style.backgroundColor = "var(--omp-user-msg-bg)";
						node.append(probe);
						const matches = getComputedStyle(node).backgroundColor === getComputedStyle(probe).backgroundColor;
						probe.remove();
						return matches;
					}),
				).toBe(true);
				await expect(header).toHaveCSS("border-top-width", "0px");
				await expect(header).toHaveCSS("box-shadow", "none");
				expect(Math.abs(headerBox.x - replyBox.x)).toBeLessThan(1);
				await changes.click();
				const inspector = page.locator(".omp-inspector");
				await expect(inspector.getByRole("button", { name: "Choose which changes to show" })).toBeVisible();
				await inspector.getByRole("button", { name: "Close", exact: true }).click();
			}
			// Settled history remains available through the same disclosure.
			await header.click();
			await expect(header).toHaveAttribute("aria-expanded", "true");
			await expect(group.locator(".omp-read-group-header")).toHaveCount(1);
			await header.click();
			if (savedDetail === undefined) {
				await page.reload();
				await expect(evalRows.locator(".omp-tool-summary")).toHaveText([
					"Check TypeScript types",
					"Read the saved report",
				]);
				await expect(evalStep.locator(".omp-tool-status")).toHaveText("done");
				await expect(failedEval.locator(".omp-tool-status")).toHaveText("Failed");
				await expect(evalRows.locator(".omp-tool-duration")).toHaveCount(0);
				await expect(header).toHaveAttribute("aria-expanded", "false");
			}

			await page.evaluate(() => window.omp.rpc.prompt("fixture delegate"));
			const scroll = page.locator(".omp-transcript-scroll");
			const cards = scroll.locator('[data-transcript-kind="subagent"] button[aria-haspopup="dialog"]');
			await expect(scroll.getByText("Delegation complete.", { exact: true })).toBeVisible();
			await expect(cards).toHaveCount(1);
			await expect(cards.first().getByText("Review the local fixture", { exact: true })).toBeVisible();
			await expect(cards.first()).not.toContainText(/Scope|Complete assignment thoroughly|task #1/);
			await expect(cards.first().getByText("Sent a message", { exact: true })).toHaveCount(1);
			await expect(scroll.getByText("Agent fixture-review replied.", { exact: true })).toHaveCount(0);
			await expect(page.getByText("Agent fixture-review replied.", { exact: true })).toHaveCount(0);
			await page.screenshot({ path: "test-results/subagent-replies-folded.png" });
			await cards.first().click();
			const dialog = page.getByRole("dialog", { name: "Review the local fixture", exact: true });
			const report = dialog.getByRole("tab", { name: "Report", exact: true });
			const conversation = dialog.getByRole("tab", { name: "Conversation", exact: true });
			await expect(report).toHaveAttribute("aria-selected", "true");
			await expect(dialog.getByText("Review complete.", { exact: true })).toBeVisible();
			await expect(dialog.getByText("The first review is complete.", { exact: true })).toHaveCount(0);
			await page.setViewportSize({ width: 1280, height: 976 });
			if (savedDetail === undefined) await dialog.screenshot({ path: "test-results/subagent-inspector-report.png" });
			await report.focus();
			await page.keyboard.press("ArrowRight");
			await expect(conversation).toBeFocused();
			await expect(report).toHaveAttribute("aria-selected", "true");
			await page.keyboard.press("Enter");
			await expect(conversation).toHaveAttribute("aria-selected", "true");
			await expect(dialog.getByText("The first review is complete.", { exact: true })).toBeVisible();
			await page.setViewportSize({ width: 760, height: 680 });
			await expect.poll(() => dialog.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
			if (savedDetail === undefined) await dialog.screenshot({ path: "test-results/subagent-inspector-thread.png" });
			if (savedDetail === "full") {
				const offset = await scroll.evaluate(node => node.scrollTop);
				await scroll.evaluate(node => {
					node.scrollTop = 0;
				});
				await expect(cards).toHaveCount(0);
				await scroll.evaluate((node, top) => {
					node.scrollTop = top;
				}, offset);
			}
			await expect(cards.first()).toBeInViewport();
			await page.keyboard.press("Escape");
			await expect(dialog).toHaveCount(0);
			await expect(cards.first()).toBeFocused();
			await page.reload();
			await expect(scroll.getByText("Delegation complete.", { exact: true })).toBeVisible();
			await expect(cards).toHaveCount(1);
			await expect(cards.first().getByText("Review the local fixture", { exact: true })).toBeVisible();
			await expect(cards.first().getByText("Sent a message", { exact: true })).toHaveCount(1);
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
			await expect(page.getByText("History answer 79. This is a bounded local performance fixture.")).toBeVisible();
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
			await expect(first).toHaveAttribute("data-state", "running");
			await expect(firstHeader).toHaveAttribute("aria-expanded", "false");
			await firstHeader.click();
			await expect(firstHeader).toHaveAttribute("aria-expanded", "true");
			await firstHeader.evaluate(element => {
				element.setAttribute("data-handover-proof", "original");
			});
			const completed = await page.evaluate(() => window.omp.rpc.bash("fixture:commentary:complete-first"));
			expect(completed.success).toBe(true);
			await expect(first).toHaveAttribute("data-state", "running");
			await expect(firstHeader.getByRole("status")).toHaveText("Working");
			await expect(firstHeader.locator(".omp-shimmer-text")).toHaveCount(1);
			await expect(page.locator(".omp-status-turn")).toHaveCount(0);
			await expect(firstHeader).toHaveAttribute("aria-expanded", "true");
			await page.evaluate(() => window.omp.rpc.bash("fixture:commentary:begin"));
			const narration = page.locator(".markdown-body p").filter({ hasText: "Có nhánh trong Core ép Computer" });
			await expect(narration).toHaveCount(1);
			await expect(firstHeader).toHaveAttribute("data-handover-proof", "original");
			const [commentaryBox, workingBox] = await Promise.all([narration.boundingBox(), firstHeader.boundingBox()]);
			if (!commentaryBox || !workingBox) throw new Error("Missing commentary or working line");
			expect(commentaryBox.y + commentaryBox.height).toBeLessThanOrEqual(workingBox.y);
			await expect(firstHeader).toHaveAttribute("aria-expanded", "false");
			await expect(first.locator(".omp-execution-group-body")).toHaveCount(0);
			await firstHeader.click();
			await expect(firstHeader).toHaveAttribute("aria-expanded", "true");
			for (let index = 0; index < 4; index++) {
				const before = (await narration.innerText()).length;
				await page.evaluate(() => window.omp.rpc.bash("fixture:commentary:append"));
				await expect.poll(async () => (await narration.innerText()).length).toBeGreaterThan(before);
				await expect(firstHeader).toHaveAttribute("aria-expanded", "true");
			}
			await page.evaluate(() => window.omp.rpc.bash("fixture:commentary:finish"));
			await expect(narration).toContainText("nhận bắt buộc từ hệ điều hành/nhà cung cấp.");
			const group = page.locator(".omp-execution-group").last();
			const header = group.locator(".omp-execution-group-header");
			await expect(header).toHaveAttribute("aria-expanded", "false");
			await header.click();
			await expect(page.locator('.omp-execution-group[data-state="running"]')).toHaveCount(1);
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
				await app
					.windows()[0]
					?.evaluate(() => window.omp.app.quit())
					.catch(() => undefined);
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
			const group = page.locator(".omp-execution-group");
			const processHeader = group.locator(".omp-execution-group-header");
			await expect(processHeader).toHaveAttribute("aria-expanded", "false");
			if (!hideThinkingBlock) {
				await processHeader.click();
				const header = page.locator(".omp-thinking-header");
				const body = page.locator(".omp-thinking-body");
				await expect(header).toContainText("Đang suy luận…");
				await expect(header).toHaveAttribute("aria-expanded", "true");
				await expect(body).toHaveText("Planning the next step.");
				const appendThinking = (text: string) =>
					page.evaluate(delta => window.omp.rpc.setSetting("fixture.thinkingDelta", delta), text);
				const gap = () => body.evaluate(node => node.scrollHeight - node.clientHeight - node.scrollTop);
				await appendThinking(`${"\n\nAnalysis paragraph.".repeat(36)}\n\nFirst live tail.`);
				await expect(body).toContainText("First live tail.");
				expect(await body.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
				await expect.poll(gap).toBeLessThanOrEqual(2);
				await body.evaluate(node => {
					node.scrollTop = 0;
					node.dispatchEvent(new Event("scroll"));
				});
				await appendThinking("\n\nReader stayed above the tail.");
				await expect(body).toContainText("Reader stayed above the tail.");
				expect(await body.evaluate(node => node.scrollTop)).toBe(0);
				await body.evaluate(node => {
					node.scrollTop = node.scrollHeight;
					node.dispatchEvent(new Event("scroll"));
				});
				await appendThinking("\n\nLatest reasoning is visible again.");
				await expect(body).toContainText("Latest reasoning is visible again.");
				await expect.poll(gap).toBeLessThanOrEqual(2);
				await page.screenshot({ path: "test-results/transcript-reasoning-vi.png" });
				await page.evaluate(() => window.omp.rpc.setSetting("fixture.answerAfterThinking", true));
				await expect(page.getByText("The answer is ready.", { exact: true })).toBeVisible();
				await expect(processHeader).toHaveAttribute("aria-expanded", "false");
				await expect(group.locator(".omp-execution-group-body")).toHaveCount(0);
				await expect(page.locator(".omp-streaming-turn")).toContainText("The answer is ready.");
				await processHeader.click();
				await expect(header).toContainText("Đã suy luận");
				await expect(header).toHaveAttribute("aria-expanded", "false");
				await header.click();
				await expect(body).toContainText("Latest reasoning is visible again.");
				return;
			}
			const indicator = processHeader.locator(".omp-shimmer-text");
			await expect(indicator).toHaveText("Working");
			await expect(indicator).toHaveCSS("animation-name", "omp-shimmer");
			await expect(page.locator(".omp-transcript-scroll .omp-shimmer-text")).toHaveCount(1);
			await page.screenshot({ path: "test-results/transcript-thinking.png" });
			await page.emulateMedia({ reducedMotion: "reduce" });
			await expect(indicator).toHaveCSS("animation-name", "none");
			await page.getByRole("button", { name: "Abort", exact: true }).click();
			await expect(indicator).toHaveCount(0);
		} finally {
			if (app.process().exitCode === null) {
				const page = app.windows().find(page => page.url().includes("/out/renderer/index.html"))!;
				await page.evaluate(() => window.omp.rpc.abort());
				await expect
					.poll(async () => {
						const state = await page.evaluate(() => window.omp.rpc.getState());
						return state.success && !(state.data as { isStreaming?: boolean }).isStreaming;
					})
					.toBe(true);
				const exited = once(app.process(), "exit", { signal: AbortSignal.timeout(15_000) });
				await app
					.windows()[0]
					?.evaluate(() => window.omp.app.quit())
					.catch(() => undefined);
				await exited;
			}
			await fs.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
		}
	});
}
