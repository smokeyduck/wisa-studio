import { once } from "node:events";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron } from "playwright";
import { appProfilePaths } from "../src/shared/profile-paths";

for (const theme of ["light", "dark"] as const) {
	test(`transcript keeps one reading column while activity opens (${theme})`, async () => {
		const testInfo = test.info();
		const profile = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-transcript-layout-"));
		const userData = appProfilePaths(profile, false).userData;
		const project = path.join(profile, "project");
		await Promise.all([fs.mkdir(userData, { recursive: true }), fs.mkdir(project)]);
		await fs.writeFile(
			path.join(userData, "prefs.json"),
			JSON.stringify({ language: "en", firstRunComplete: true, themeName: theme }),
		);
		const env = {
			...process.env,
			WISA_PROFILE_ROOT: profile,
			OMP_SIDECAR: "source",
			OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
			OMP_BUNDLED_OMP: path.resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
		};
		Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
		let app: Awaited<ReturnType<typeof electron.launch>> | undefined;
		try {
			app = await electron.launch({ args: [path.resolve("."), project, "--force-device-scale-factor=1"], env });
			const mainWindow = (page: { url: () => string }) => page.url().includes("/out/renderer/index.html");
			await expect.poll(() => app?.windows().some(mainWindow)).toBe(true);
			const page = app.windows().find(mainWindow)!;
			await page.setViewportSize({ width: 1280, height: 976 });
			await page.emulateMedia({ reducedMotion: "reduce" });
			await page.clock.setFixedTime(new Date(1781704900000));
			const input = page.locator(".omp-composer-box textarea");
			await expect(input).toBeVisible();
			await expect
				.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status)
				.toBe("ready");
			const send = async (text: string) => {
				await input.fill(text);
				await input.press("Enter");
			};
			const log = page.locator(".omp-transcript-scroll");
			const prompt = log.locator(".omp-user-bubble").first();
			const heading = log.getByRole("heading", { name: "Transcript review" });
			const rail = page.locator(".omp-conversation-nav");
			const capture = async (name: string) => {
				await page.evaluate(async () => {
					await document.fonts.ready;
					await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
				});
				await page.mouse.move(5, 5);
				await log.screenshot({
					path: testInfo.outputPath(`${name}-log.png`),
					scale: "css",
					animations: "disabled",
				});
				await page.screenshot({
					path: testInfo.outputPath(`${name}-window.png`),
					scale: "css",
					animations: "disabled",
				});
			};
			await send("Review the transcript layout.");
			await expect(heading).toBeVisible();
			await expect(log.getByRole("listitem")).toHaveText(["First item", "Second item"]);
			await expect(log.locator("blockquote")).toHaveText("Keep this note visible.");
			await expect(rail).toHaveCount(0);
			await capture("single");

			const [firstBubble, firstHeading, logBox] = await Promise.all([
				prompt.boundingBox(),
				heading.boundingBox(),
				log.boundingBox(),
			]);
			if (!firstBubble || !firstHeading || !logBox) throw new Error("Missing transcript content");
			expect(firstBubble.x).toBe(firstHeading.x);
			expect(firstBubble.width).toBe(firstHeading.width);
			expect(firstBubble.y - logBox.y).toBe(30);
			expect(firstHeading.y - firstBubble.y - firstBubble.height).toBeCloseTo(30, 1);

			await send("Check the transcript spacing.");
			const answer = log.getByText("The spacing is consistent.", { exact: true });
			await expect(answer).toBeVisible();
			await expect(rail.getByRole("button")).toHaveCount(2);
			const activity = log.locator(".omp-execution-group-header");
			await expect(activity).toHaveAttribute("aria-expanded", "false");
			await expect(log.getByText("spacing OK", { exact: true })).toHaveCount(0);
			await capture("two-turns");
			const closedAnswer = await answer.boundingBox();
			await activity.focus();
			await page.keyboard.press("Enter");
			const command = log.getByRole("button", { name: /Inspect transcript spacing/ });
			await expect(command).toBeVisible();
			await expect(command).toContainText("exit 0", { useInnerText: true });
			await expect(command).not.toContainText("done", { useInnerText: true });
			await command.click();
			const output = log.getByText("spacing OK", { exact: true });
			await expect(output).toBeVisible();
			await expect(log.locator(".omp-bash-command")).toHaveText('printf "spacing OK\\n"', { useInnerText: true });
			await expect(log.getByRole("button", { name: "Collapse process" })).toHaveCount(0);
			await capture("tool-open");
			const [expandedAnswer, outputFrame] = await Promise.all([
				answer.boundingBox(),
				log.locator(".omp-bash-output").boundingBox(),
			]);
			if (!closedAnswer || !expandedAnswer || !outputFrame) throw new Error("Missing tool output or reply");
			expect(expandedAnswer.x).toBe(closedAnswer.x);
			// FreeHand leaves 37 CSS px between the output frame and the next paragraph.
			expect(expandedAnswer.y - outputFrame.y - outputFrame.height).toBeCloseTo(37, -1);
			expect(await prompt.boundingBox()).toEqual(firstBubble);

			await page.setViewportSize({ width: 800, height: 900 });
			const [narrowLog, narrowReply, narrowTool] = await Promise.all([
				log.boundingBox(),
				answer.boundingBox(),
				command.boundingBox(),
			]);
			if (!narrowLog || !narrowReply || !narrowTool) throw new Error("Missing narrow transcript content");
			expect(narrowReply.x + narrowReply.width).toBeLessThanOrEqual(narrowLog.x + narrowLog.width);
			expect(narrowTool.x + narrowTool.width).toBeLessThanOrEqual(narrowLog.x + narrowLog.width);
			await capture("narrow-tool-open");
		} finally {
			if (app && app.process().exitCode === null) {
				const exited = once(app.process(), "exit", { signal: AbortSignal.timeout(15_000) });
				const [[code]] = await Promise.all([
					exited,
					app
						.evaluate(({ app }) => app.exit(0))
						.catch((error: unknown) => {
							if (
								!(error instanceof Error) ||
								!error.message.includes("Target page, context or browser has been closed")
							) {
								throw error;
							}
						}),
				]);
				expect(code).toBe(0);
			}
			await fs.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
		}
	});
}
