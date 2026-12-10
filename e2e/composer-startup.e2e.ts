import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron, type Page } from "playwright";
import { appProfilePaths } from "../src/shared/profile-paths";

async function watchComposer(page: Page): Promise<void> {
	await page.evaluate(() => {
		const samples: number[] = [];
		Object.assign(window, { composerStartupSamples: samples });
		const sample = () => {
			const pane = document.querySelector(".omp-session-conversation");
			const editor = pane?.querySelector(".omp-composer-box");
			if (pane && editor) {
				const bounds = editor.getBoundingClientRect();
				if (bounds.height > 0) samples.push(bounds.top - pane.getBoundingClientRect().top);
			}
			requestAnimationFrame(sample);
		};
		requestAnimationFrame(sample);
	});
}

async function expectStableComposer(page: Page): Promise<void> {
	await expect(page.locator(".omp-transcript-editorial[data-start-layout]")).toBeVisible();
	await expect(page.locator(".omp-empty-canvas")).toBeVisible();
	await expect(page.locator("[data-model-picker-trigger]")).toContainText("Local fixture");
	await expect
		.poll(() =>
			page.evaluate(() => {
				const samples = Reflect.get(window, "composerStartupSamples") as number[];
				return samples.length;
			}),
		)
		.toBeGreaterThan(60);
	const samples = await page.evaluate(() => Reflect.get(window, "composerStartupSamples") as number[]);
	expect(Math.max(...samples) - Math.min(...samples)).toBeLessThanOrEqual(2);
	await expect(page.getByText("Choose a model to get started", { exact: true })).toHaveCount(0);
}

test("empty sessions keep the composer centered through delayed state and transcript hydration", async () => {
	const profile = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-composer-startup-"));
	const { userData } = appProfilePaths(profile, false);
	await fs.mkdir(userData, { recursive: true });
	await fs.writeFile(path.join(userData, "prefs.json"), JSON.stringify({ language: "en", firstRunComplete: true }));
	const env = {
		...process.env,
		WISA_PROFILE_ROOT: profile,
		OMP_SIDECAR: "source",
		OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
		OMP_BUNDLED_OMP: path.resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
		OMP_GUI_TEST_STARTUP_LAYOUT: "1",
		OMP_GUI_TEST_SESSION_FILE: path.join(profile, "empty-session.jsonl"),
	};
	Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
	const app = await electron.launch({ args: [path.resolve("out/main/index.js")], env });
	try {
		const page = await app.firstWindow();
		const errors: string[] = [];
		page.on("pageerror", error => errors.push(error.message));
		await (await app.browserWindow(page)).evaluate(win => win.setContentSize(1280, 976));
		await expect(page.locator(".omp-empty-canvas")).toBeVisible();
		await watchComposer(page);
		await page.locator("[data-sidebar-new-agent]").click();
		await expectStableComposer(page);
		await page.screenshot({ path: "test-results/composer-startup-stable.png" });

		await page.addInitScript(() => {
			const samples: number[] = [];
			Object.assign(window, { composerStartupSamples: samples });
			const sample = () => {
				const pane = document.querySelector(".omp-session-conversation");
				const editor = pane?.querySelector(".omp-composer-box");
				if (pane && editor) {
					const bounds = editor.getBoundingClientRect();
					if (bounds.height > 0) samples.push(bounds.top - pane.getBoundingClientRect().top);
				}
				requestAnimationFrame(sample);
			};
			requestAnimationFrame(sample);
		});
		await page.reload();
		await expectStableComposer(page);
		await page.evaluate(() => window.omp.rpc.setSetting("fixture.missingModel", true));
		await expect(page.getByText("Choose a model to get started", { exact: true })).toBeVisible();
		await page.getByRole("button", { name: "Choose model", exact: true }).click();
		await expect(page.locator("#omp-model-picker")).toBeVisible();
		await page.getByRole("option").filter({ hasText: "Local fixture" }).click();
		await expect(page.getByText("Choose a model to get started", { exact: true })).toHaveCount(0);
		expect(errors).toEqual([]);
	} finally {
		await app.evaluate(({ app }) => app.exit(0));
		await fs.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
	}
});
