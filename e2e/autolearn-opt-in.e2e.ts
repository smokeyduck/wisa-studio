import { once } from "node:events";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron } from "playwright";
import { DEFAULT_CATALOGS } from "../src/shared/agent-pack-catalogs";
import { appProfilePaths } from "../src/shared/profile-paths";

for (const configured of [undefined, true, false]) {
	test(`auto-learn is opt-in and preserves explicit ${configured}`, async () => {
		const profile = await mkdtemp(join(await realpath(tmpdir()), "wisa-autolearn-opt-in-"));
		const { agentDir, userData } = appProfilePaths(profile, false);
		const project = join(profile, "project");
		await Promise.all([userData, agentDir, project].map(dir => mkdir(dir, { recursive: true })));
		await writeFile(
			join(userData, "prefs.json"),
			JSON.stringify({
				language: "en",
				firstRunComplete: true,
				onboarding: { tutorialCompleted: { v1: true } },
				pluginCatalogsOffered: DEFAULT_CATALOGS.map(entry => entry.source),
			}),
		);
		await writeFile(
			join(agentDir, "config.yml"),
			`stt:\n  enabled: false\nmodels:\n  offline: true\n${configured === undefined ? "" : `autolearn:\n  enabled: ${configured}\n`}`,
		);
		await writeFile(
			join(agentDir, "models.yml"),
			"providers:\n  proof:\n    baseUrl: http://127.0.0.1:1/v1\n    api: openai-completions\n    apiKey: local-only\n    models:\n      - id: opt-in-proof\n        contextWindow: 32768\n        maxTokens: 4096\n",
		);
		const env = Object.fromEntries(
			Object.entries(process.env).filter(
				(entry): entry is [string, string] =>
					entry[1] !== undefined && !/^(OMP_|PI_|WISA_|ELECTRON_RUN_AS_NODE$)/i.test(entry[0]),
			),
		);
		env.WISA_PROFILE_ROOT = profile;
		env.OMP_BUNDLED_OMP = resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp");
		let app: ElectronApplication | undefined;
		const launch = async () => {
			app = await electron.launch({ args: [resolve("out/main/index.js"), project], env });
			const page = await app.firstWindow();
			await expect.poll(async () => (await page.evaluate(() => window.omp.rpc.getState())).success).toBe(true);
			return page;
		};
		const quit = async () => {
			if (!app) return;
			await Promise.all([
				once(app.process(), "exit", { signal: AbortSignal.timeout(15_000) }),
				app
					.windows()[0]
					?.evaluate(() => window.omp.app.quit())
					.catch(() => {}),
			]);
			app = undefined;
		};
		try {
			let page = await launch();
			const values = () =>
				page.evaluate(async () => {
					const reply = await window.omp.rpc.getSettings(["autolearn.enabled", "memory.backend"]);
					return (reply.data as { values?: Record<string, unknown> })?.values;
				});
			await expect
				.poll(values)
				.toMatchObject({ "autolearn.enabled": configured ?? false, "memory.backend": "local" });
			await page.locator("#sidebar-tool-index-trigger").click();
			await page
				.locator("#sidebar-tool-index")
				.getByRole("button", { name: /^Memory(?: \d+)?$/ })
				.click();
			const memory = page.locator('[data-tour="memory"]');
			await memory.getByRole("tab").and(memory.locator('[data-tab-id="skills"]')).click();
			const toggle = memory.getByRole("switch", { name: "Learn new skills", exact: true });
			await expect(toggle).toHaveAttribute("aria-checked", String(configured ?? false));
			await expect(memory.getByText(/Off by default\./)).toBeVisible();
			await toggle.click();
			await expect(toggle).toHaveAttribute("aria-checked", String(!(configured ?? false)));
			await quit();
			page = await launch();
			await expect
				.poll(values)
				.toMatchObject({ "autolearn.enabled": !(configured ?? false), "memory.backend": "local" });
			await quit();
		} finally {
			if (app) {
				const exited = once(app.process(), "exit");
				await app.evaluate(({ app }) => app.exit(0));
				await exited;
			}
			await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
		}
	});
}
