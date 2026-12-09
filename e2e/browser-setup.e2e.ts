import { once } from "node:events";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron, type Page } from "playwright";
import { vi as t } from "../src/renderer/locales/vi";
import { BROWSER_CHANNELS, type BrowserCommand, type BrowserState } from "../src/shared/browser";
import { appProfilePaths } from "../src/shared/profile-paths";

const finishInstall = "wisa-e2e-finish-browser-install";
const missing: BrowserState = {
	status: "missing",
	installed: false,
	engine: null,
	version: null,
	error: null,
	endpoint: "",
};

for (const route of ["onboarding", "settings"] as const) {
	test(`BrowserOS setup requires consent: ${route}`, async () => {
		const profile = await mkdtemp(join(tmpdir(), "wisa-browser-setup-"));
		const userData = appProfilePaths(profile, false).userData;
		const prefs = join(userData, "prefs.json");
		const project = join(profile, "project");
		const marker = join(profile, "model-linked");
		const theme = route === "onboarding" ? "dark" : "light";
		const width = route === "onboarding" ? 1280 : 800;
		let app: ElectronApplication | undefined;
		try {
			await mkdir(userData, { recursive: true });
			await mkdir(project);
			await writeFile(prefs, JSON.stringify({ language: "vi", firstRunComplete: true, theme, themeName: theme }));
			const env = {
				...process.env,
				WISA_PROFILE_ROOT: profile,
				OMP_SIDECAR: "source",
				OMP_SIDECAR_CLI: resolve("e2e/sidecar-fixture.ts"),
				OMP_GUI_TEST_BROWSER_MODEL_MARKER: marker,
			};
			Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
			app = await electron.launch({ args: [".", project], env });
			const running = app;
			const isRenderer = (page: Page) =>
				!page.isClosed() && new URL(page.url()).pathname.endsWith("/renderer/index.html");
			await expect
				.poll(() => running.windows().map(page => page.url()))
				.toEqual(expect.arrayContaining([expect.stringMatching(/\/renderer\/index\.html(?:[?#]|$)/)]));
			const page = running.windows().find(isRenderer);
			if (!page) throw new Error("Studio main renderer did not open");
			// Exercise the real preload and UI. Never touch a vendor installer or profile in this test.
			await app.evaluate(
				({ ipcMain }, { channels, missing, finishInstall }) => {
					let state = missing;
					ipcMain.removeHandler(channels.get);
					ipcMain.handle(channels.get, () => state);
					ipcMain.removeHandler(channels.command);
					ipcMain.handle(channels.command, async ({ sender }, command: BrowserCommand) => {
						if (command.action !== "install" || state.status !== "missing") {
							throw new Error(`Unexpected browser command: ${command.action}`);
						}
						state = { ...state, status: "installing" };
						sender.send(channels.changed, state);
						await new Promise<void>(resolve => ipcMain.once(finishInstall, () => resolve()));
						state = { ...state, status: "ready", installed: true };
						sender.send(channels.changed, state);
						return state;
					});
				},
				{ channels: BROWSER_CHANNELS, missing, finishInstall },
			);
			await page.reload();
			const main = await app.browserWindow(page);
			await main.evaluate((window, width) => window.setContentSize(width, 900), width);
			await page.emulateMedia({ reducedMotion: "reduce" });
			const modelSetup = page.getByRole("dialog", { name: t["onboarding.title"], exact: true });
			const browserSetup = page.getByRole("dialog", { name: t["browser.setup.title"], exact: true });
			const browserStatus = () => page.evaluate(async () => (await window.omp.browser.getState()).status);
			await expect(modelSetup).toBeVisible();
			await expect(browserSetup).toHaveCount(0);
			expect(await browserStatus()).toBe("missing");
			const choices = modelSetup.locator(".omp-onboarding-choices").getByRole("button");
			await expect(choices).toHaveCount(3);
			await expect(choices.nth(0)).toContainText(t["onboarding.wisa.benefit"]);
			await expect(modelSetup.getByText(t["onboarding.subscription.notice"], { exact: true })).toBeVisible();
			await page.screenshot({ path: test.info().outputPath(`model-setup-${theme}.png`) });
			await modelSetup.getByRole("button", { name: new RegExp(t["onboarding.local.action"]) }).click();
			const local = page.getByRole("dialog", { name: t["localModels.title"], exact: true });
			await expect(local.locator(".omp-local-models")).toBeVisible();
			await expect(modelSetup).toHaveCount(0);
			await local.getByRole("button", { name: t["localModels.back"], exact: true }).click();
			await expect(page.locator('[data-tour="providers"]')).toBeVisible();
			await writeFile(marker, "linked");
			await expect(browserSetup).toHaveCount(0);
			await page.keyboard.press("Escape");
			await expect(browserSetup).toBeVisible();
			await expect(modelSetup).toHaveCount(0);
			await expect(browserSetup.getByText(t["browser.setup.independent"], { exact: true })).toBeVisible();
			const panel = await browserSetup.boundingBox();
			if (!panel) throw new Error("Browser setup panel has no bounds");
			expect(panel.height).toBeCloseTo(panel.width, 0);
			const viewportWidth = await page.evaluate(() => window.innerWidth);
			expect(panel.x + panel.width / 2).toBeCloseTo(viewportWidth / 2, 0);
			await page.screenshot({ path: test.info().outputPath(`browser-setup-${theme}.png`) });
			expect(await browserStatus()).toBe("missing");

			let surface = browserSetup;
			if (route === "settings") {
				await browserSetup.getByRole("button", { name: t["onboarding.later"], exact: true }).click();
				await expect(browserSetup).toHaveCount(0);
				await expect(page.getByRole("button", { name: t["tutorial.skip"], exact: true })).toBeVisible();
				const saved = JSON.parse(await readFile(prefs, "utf8"));
				expect(saved.onboarding?.browserSetupHandled?.v1).toBe(true);
				expect(await browserStatus()).toBe("missing");
				await page.getByRole("button", { name: t["tutorial.skip"], exact: true }).click();
				await page.getByRole("button", { name: t["browser.installSettings"], exact: true }).click();
				surface = page.getByRole("region", { name: "BrowserOS neo", exact: true });
				await expect(surface.getByText(t["updates.browser.optional"], { exact: true })).toBeVisible();
				expect(await browserStatus()).toBe("missing");
			}
			await surface.getByRole("button", { name: t["browser.install"], exact: true }).click();
			await expect.poll(browserStatus).toBe("installing");
			await expect(surface.getByRole("button").filter({ hasText: t["browser.status.installing"] })).toBeDisabled();
			await app.evaluate(({ ipcMain }, event) => ipcMain.emit(event), finishInstall);
			if (route === "onboarding") {
				const success = page.getByRole("dialog", { name: t["browser.setup.installed"], exact: true });
				await expect(success).toBeVisible();
				await success.getByRole("button", { name: t["browser.setup.continue"], exact: true }).click();
				await expect(success).toHaveCount(0);
				await expect(page.getByRole("button", { name: t["tutorial.skip"], exact: true })).toBeVisible();
			} else {
				await expect(surface.getByText(t["browser.setup.installed"], { exact: true })).toBeVisible();
			}
			expect(await browserStatus()).toBe("ready");
		} finally {
			if (app) {
				await Promise.all([
					once(app.process(), "exit", { signal: AbortSignal.timeout(10_000) }),
					app.evaluate(({ app }) => app.exit(0)),
				]);
			}
			await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
		}
	});
}
