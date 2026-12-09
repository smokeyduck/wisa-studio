import { once } from "node:events";
import * as fs from "node:fs/promises";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron } from "playwright";
import { vi } from "../src/renderer/locales/vi";
import { appProfilePaths } from "../src/shared/profile-paths";
import { openSessionSwitcher } from "./session-switcher";

for (const theme of ["light", "dark"] as const) {
	test(`unanswered background tabs stay discoverable until answered (${theme})`, async () => {
		const profile = await fs.mkdtemp(path.join(tmpdir(), "wisa-tab-reply-"));
		const userData = appProfilePaths(profile, false).userData;
		const project = path.join(profile, "project");
		await Promise.all([fs.mkdir(userData, { recursive: true }), fs.mkdir(project)]);
		await fs.writeFile(
			path.join(userData, "prefs.json"),
			JSON.stringify({
				language: "vi",
				firstRunComplete: true,
				theme,
				themeName: theme,
				mascots: { visible: true },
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
		const app = await electron.launch({ args: [path.resolve("out/main/index.js"), project], env });
		try {
			const isMain = (page: { url(): string }) => page.url().endsWith("/renderer/index.html");
			await expect.poll(() => app.windows().some(isMain)).toBe(true);
			const page = app.windows().find(isMain)!;
			const errors: string[] = [];
			page.on("pageerror", error => errors.push(error.message));
			const main = await app.browserWindow(page);
			await main.evaluate(window => window.setContentSize(1280, 976));
			await page.emulateMedia({ reducedMotion: "no-preference", colorScheme: null });
			await expect
				.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status)
				.toBe("ready");
			const spawned = await page.evaluate(cwd => window.omp.tabs.spawn({ cwd }), project);
			expect(spawned?.tabId).toBeTruthy();
			const target = spawned!.tabId!;
			await openSessionSwitcher(page);
			await expect(page.locator('.omp-tab-scroller [role="tab"]')).toHaveCount(2);
			await expect
				.poll(
					async () =>
						(await page.evaluate(() => window.omp.tabs.list())).find(tab => tab.tabId === target)?.status,
				)
				.toBe("ready");
			await page.evaluate(
				tabId => window.omp.rpc.commandForTab(tabId, { type: "prompt", message: "fixture question" }),
				target,
			);
			const waiting = page.locator('[role="tab"][data-needs-reply="true"]');
			const jump = page.locator(".omp-tab-attention-jump");
			await expect(waiting).toHaveCount(1);
			await expect(waiting).toContainText("Cần trả lời");
			await expect(waiting).toHaveAttribute("aria-selected", "false");
			const mascotHand = waiting.locator(".wisa-mascot-arm-right");
			await expect(mascotHand).toHaveCSS("animation-name", "wisa-mascot-wave");
			await expect(jump).toHaveText("Cần trả lời · 1");
			await expect(page.getByRole("dialog")).toHaveCount(0);
			await expect(waiting).toHaveCSS("outline-style", "solid");
			expect(await waiting.evaluate(node => getComputedStyle(node, "::before").animationName)).toBe(
				"omp-tab-input-ping",
			);
			await page.screenshot({ path: `test-results/tab-needs-reply-${theme}-1280.png` });
			await page.emulateMedia({ reducedMotion: "reduce" });
			await expect(mascotHand).toHaveCSS("animation-name", "none");
			expect(await waiting.evaluate(node => getComputedStyle(node, "::before").animationName)).toBe("none");
			await page.locator("[data-session-switcher-trigger]").click();
			await expect(jump).toBeVisible();
			await jump.click();
			await openSessionSwitcher(page);
			await expect(waiting).toHaveAttribute("aria-selected", "true");
			const question = page.locator(".omp-question-dock");
			await expect(question).toContainText("Which environment should receive the build?");
			await expect(waiting).toHaveCount(1);
			// Revisiting is not answering: the prompt and reminder survive another switch.
			await page.locator('.omp-tab-scroller [role="tab"]').first().click();
			await expect(question).toHaveCount(0);
			await expect(waiting).toHaveAttribute("aria-selected", "false");
			await jump.click();
			await page.locator("[data-session-switcher-trigger]").click();
			await expect(question).toBeVisible();
			await question.getByRole("textbox").fill("staging");
			await question.getByRole("button", { name: vi["extDialog.submit"], exact: true }).click();
			await expect(question).toHaveCount(0);
			await openSessionSwitcher(page);
			await expect(waiting).toHaveCount(0);
			await expect(jump).toHaveCount(0);
			expect(errors).toEqual([]);
		} finally {
			const exited = once(app.process(), "exit");
			await app.evaluate(({ app }) => app.exit(0));
			await exited;
			await fs.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
		}
	});
}
