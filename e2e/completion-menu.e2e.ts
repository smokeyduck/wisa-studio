import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron } from "playwright";
import { appProfilePaths } from "../src/shared/profile-paths";

for (const theme of ["light", "dark"] as const) {
	test(`completion menu stays below the toolbar and opaque in ${theme}`, async () => {
		const profile = await fs.mkdtemp(path.join(await fs.realpath(os.tmpdir()), "wisa-completion-"));
		const { userData } = appProfilePaths(profile, false);
		await fs.mkdir(userData, { recursive: true });
		await fs.writeFile(
			path.join(userData, "prefs.json"),
			JSON.stringify({
				language: "en",
				firstRunComplete: true,
				theme,
				themeName: theme,
			}),
		);
		const env = Object.fromEntries(
			Object.entries(process.env).filter(
				(entry): entry is [string, string] =>
					entry[1] !== undefined && !/^(OMP_|PI_|WISA_|ELECTRON_RUN_AS_NODE$)/i.test(entry[0]),
			),
		);
		Object.assign(env, {
			WISA_PROFILE_ROOT: profile,
			OMP_SIDECAR: "source",
			OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
			OMP_BUNDLED_OMP: path.resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
		});
		const app = await electron.launch({ args: [path.resolve("out/main/index.js")], env });
		try {
			const page = await app.firstWindow();
			const errors: string[] = [];
			page.on("pageerror", error => errors.push(error.message));
			await expect
				.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status)
				.toBe("ready");
			await page.emulateMedia({ reducedMotion: "reduce" });
			const win = await app.browserWindow(page);
			const editor = page.locator(".omp-composer-box textarea");
			const menu = page.locator("[data-completion-menu]");
			await editor.fill("/");
			await expect(menu).toBeVisible();
			for (const [width, height] of [
				[1280, 976],
				[800, 600],
			]) {
				await win.evaluate((win, size) => win.setContentSize(size[0], size[1]), [width, height]);
				await expect
					.poll(() =>
						menu.evaluate(node => {
							const bounds = node.getBoundingClientRect();
							const conversation = document.querySelector(".omp-session-conversation")!.getBoundingClientRect();
							const toolbar = document.querySelector(".omp-titlebar")!.getBoundingClientRect();
							return (
								bounds.top >= Math.max(conversation.top, toolbar.bottom) + 7 &&
								bounds.height <= 321 &&
								bounds.bottom <= window.innerHeight
							);
						}),
					)
					.toBe(true);
				await expect(menu.locator("[data-liquid-glass]")).toHaveCount(0);
				const color = await menu.evaluate(node => getComputedStyle(node).backgroundColor);
				expect(color).toMatch(/^rgb\(\d+, \d+, \d+\)$/);
				expect(await menu.evaluate(node => node.scrollHeight > node.clientHeight)).toBe(true);
				const count = await menu.locator("button").count();
				for (let index = 0; index < count - 1; index++) await editor.press("ArrowDown");
				const active = menu.locator('[data-menu-active="true"]');
				await expect(active).toBeInViewport();
				expect(
					await active.evaluate(node => {
						const row = node.getBoundingClientRect();
						const list = node.parentElement!.getBoundingClientRect();
						return row.top >= list.top && row.bottom <= list.bottom;
					}),
				).toBe(true);
				await page.screenshot({ path: `test-results/completion-${theme}-${width}.png` });
			}
			await editor.fill("/computer of");
			await menu
				.locator("button")
				.filter({ has: page.getByText("off", { exact: true }) })
				.click();
			await expect(editor).toHaveValue("/computer off ");
			await expect(menu).toHaveCount(0);
			expect(errors).toEqual([]);
		} finally {
			await app.evaluate(({ app }) => app.exit(0));
			await fs.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
		}
	});
}
