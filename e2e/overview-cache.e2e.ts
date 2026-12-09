import { once } from "node:events";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron } from "playwright";
import { vi } from "../src/renderer/locales/vi";
import { appProfilePaths } from "../src/shared/profile-paths";

for (const theme of ["light", "dark"] as const) {
	test(`overview exposes cache and live work without covering chat (${theme})`, async () => {
		const profile = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-overview-cache-"));
		const userData = appProfilePaths(profile, false).userData;
		await fs.mkdir(userData, { recursive: true });
		await fs.writeFile(
			path.join(userData, "prefs.json"),
			JSON.stringify({ language: "vi", firstRunComplete: true, theme, themeName: theme }),
		);
		const env = {
			...process.env,
			WISA_PROFILE_ROOT: profile,
			OMP_SIDECAR: "source",
			OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
			OMP_BUNDLED_OMP: path.resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
			OMP_GUI_TEST_OVERVIEW: "1",
		};
		Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
		const app = await electron.launch({ args: [path.resolve("out/main/index.js")], env });
		try {
			await expect
				.poll(() => app.windows().some(page => new URL(page.url()).pathname.endsWith("/renderer/index.html")))
				.toBe(true);
			const page = app.windows().find(page => new URL(page.url()).pathname.endsWith("/renderer/index.html"))!;
			const errors: string[] = [];
			page.on("pageerror", error => errors.push(error.message));
			const main = await app.browserWindow(page);
			await main.evaluate(window => window.setContentSize(1280, 900));
			await page.emulateMedia({ reducedMotion: "reduce", colorScheme: null });
			await expect
				.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status)
				.toBe("ready");
			await page.getByRole("button", { name: vi["titlebar.togglePanel"], exact: true }).click();
			const inspector = page.locator(".omp-inspector");
			await inspector.getByRole("button", { name: vi["panel.tabs.overview"], exact: true }).click();
			const cache = inspector.locator("[data-session-cache]");
			const read = cache.locator("dl > div").filter({ hasText: vi["metrics.cacheRead"] }).locator("dd");
			const write = cache.locator("dl > div").filter({ hasText: vi["metrics.cacheWrite"] }).locator("dd");
			await expect(read).toContainText("70.0%");
			await expect(read).toContainText("70.0k");
			await expect(write).toContainText("20.0%");
			await expect(write).toContainText("20.0k");
			const workspace = inspector.getByRole("region", { name: vi["overview.workspace.title"], exact: true });
			await expect(workspace.getByLabel(vi["overview.workspace.primaryModel"], { exact: true })).toContainText(
				"Local fixture",
			);
			const used = workspace.getByLabel(vi["overview.workspace.usedModels"], { exact: true });
			await expect(used).toContainText("Claude Sonnet 4.5");
			await expect(used).toContainText("GPT 5.1 Codex");
			await expect(used).not.toContainText("Local fixture");
			await expect(workspace.getByRole("button", { name: vi["links.openFolder"], exact: true })).toBeEnabled();
			if (theme === "light") {
				const folder = await workspace.locator(".omp-workspace-folder").getAttribute("title");
				await app.evaluate(({ shell }) => {
					const open = shell.openPath.bind(shell);
					const results: Array<{ target: string; error: string }> = [];
					(globalThis as Record<string, unknown>).__workspaceOpenResults = results;
					shell.openPath = async target => {
						const error = await open(target);
						results.push({ target, error });
						return error;
					};
				});
				await workspace.getByRole("button", { name: vi["links.openFolder"], exact: true }).click();
				await expect
					.poll(() => app.evaluate(() => (globalThis as Record<string, unknown>).__workspaceOpenResults))
					.toEqual([{ target: folder, error: "" }]);
			}
			await page.evaluate(() => window.omp.rpc.prompt("fixture activity"));
			const running = inspector.getByRole("region", { name: vi["overview.running.title"], exact: true });
			await expect(running).toContainText("Hoàn thiện giao diện và giới hạn To-Do trong vùng hội thoại");
			await expect(running.getByRole("progressbar")).toHaveAttribute("value", "1");
			const steps = running.getByRole("list", { name: vi["chat.process.title"] });
			await expect(steps.getByText("Check TypeScript types", { exact: true })).toBeVisible();
			await expect(steps.locator('li[data-state="working"]').filter({ hasText: "transcriptDetail" })).toBeVisible();
			await expect(
				steps.locator('li[data-state="error"]').filter({ hasText: "Read the saved report" }),
			).toContainText(vi["tools.status.failed"]);
			await expect(steps).not.toContainText("Report was not found");
			await running.scrollIntoViewIfNeeded();
			await expect
				.poll(() => inspector.evaluate(node => node.scrollWidth - node.clientWidth))
				.toBeLessThanOrEqual(1);
			await expect
				.poll(() =>
					page.locator("[data-todo-ribbon]").evaluate(node => {
						const chat = node.closest(".omp-session-conversation")?.getBoundingClientRect();
						const box = node.getBoundingClientRect();
						return chat !== undefined && box.left >= chat.left - 1 && box.right <= chat.right + 1;
					}),
				)
				.toBe(true);
			await page.screenshot({ path: `test-results/overview-cache-${theme}.png`, animations: "disabled" });
			await page.evaluate(() => window.omp.rpc.bash("fixture:activity:finish"));
			await expect(
				steps.locator('li[data-state="done"]').filter({ hasText: "Check TypeScript types" }),
			).toBeVisible();
			await page.evaluate(() => window.omp.rpc.prompt("fixture no reply"));
			await expect(steps).toHaveCount(0);
			expect(errors).toEqual([]);
		} finally {
			const exited = once(app.process(), "exit");
			await app.evaluate(({ app }) => app.exit(0));
			await exited;
			await fs.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
		}
	});
}
