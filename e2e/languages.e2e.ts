import { once } from "node:events";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron, type Page } from "playwright";
import { DE_MAIN_TEXT } from "../src/main/native-de";
import { ES_MAIN_TEXT } from "../src/main/native-es";
import { FR_MAIN_TEXT } from "../src/main/native-fr";
import { JA_MAIN_TEXT } from "../src/main/native-ja";
import { KO_MAIN_TEXT } from "../src/main/native-ko";
import { VI_MAIN_TEXT } from "../src/main/native-vi";
import { de } from "../src/renderer/locales/de";
import { en } from "../src/renderer/locales/en";
import { es } from "../src/renderer/locales/es";
import { fr } from "../src/renderer/locales/fr";
import { ja } from "../src/renderer/locales/ja";
import { ko } from "../src/renderer/locales/ko";
import { ru } from "../src/renderer/locales/ru";
import { th } from "../src/renderer/locales/th";
import { vi } from "../src/renderer/locales/vi";
import { zh } from "../src/renderer/locales/zh";
import { LANGUAGES, type Language } from "../src/shared/languages";
import { appProfilePaths } from "../src/shared/profile-paths";

const dictionaries = { en, ru, zh, th, vi, ja, ko, fr, de, es };
const nativeFileLabels: Partial<Record<Language, string>> = {
	de: DE_MAIN_TEXT["menu.file"],
	es: ES_MAIN_TEXT["menu.file"],
	fr: FR_MAIN_TEXT["menu.file"],
	ja: JA_MAIN_TEXT["menu.file"],
	ko: KO_MAIN_TEXT["menu.file"],
	vi: VI_MAIN_TEXT["menu.file"],
};
const isMain = (page: Page) => new URL(page.url()).pathname.endsWith("/renderer/index.html");

async function launch(profile: string): Promise<{ app: ElectronApplication; page: Page }> {
	const env = {
		...process.env,
		WISA_PROFILE_ROOT: profile,
		OMP_SIDECAR: "source",
		OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
		OMP_GUI_TEST_MODEL_ID: "deepseek-v4.1-flash",
		OMP_GUI_TEST_MODEL_NAME: "deepseek-v4.1-flash",
		OMP_GUI_TEST_OVERVIEW: "1",
	};
	Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
	const app = await electron.launch({ args: [path.resolve("out/main/index.js")], env });
	await expect.poll(() => app.windows().some(isMain)).toBe(true);
	const page = app.windows().find(isMain)!;
	const main = await app.browserWindow(page);
	await main.evaluate(window => window.setContentSize(1280, 900));
	await page.emulateMedia({ reducedMotion: "reduce", colorScheme: null });
	await expect.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status).toBe("ready");
	return { app, page };
}

async function stop(app: ElectronApplication): Promise<void> {
	const exited = once(app.process(), "exit");
	await app.evaluate(({ app }) => app.exit(0));
	await exited;
}

async function currentLanguage(page: Page): Promise<Language> {
	return page.evaluate(() => document.documentElement.lang as Language);
}

async function openLanguageMenu(page: Page): Promise<void> {
	const language = await currentLanguage(page);
	await page.getByRole("button", { name: dictionaries[language]["lang.switch"], exact: true }).click();
	await expect(page.getByRole("menuitem")).toHaveCount(LANGUAGES.length + 1);
}

test("automatic language, ten translations and readable Overview survive window sync and restart", async () => {
	const profile = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-languages-"));
	const userData = appProfilePaths(profile, false).userData;
	await fs.mkdir(userData, { recursive: true });
	await fs.writeFile(path.join(userData, "prefs.json"), JSON.stringify({ firstRunComplete: true }));
	let running: ElectronApplication | undefined;
	try {
		let { app, page } = await launch(profile);
		running = app;
		const systemLanguage = await page.evaluate(() => window.omp.systemLanguage!);
		await expect.poll(() => currentLanguage(page)).toBe(systemLanguage);
		expect(await page.evaluate(() => window.omp.prefs.get("language"))).toBeUndefined();
		await openLanguageMenu(page);
		await expect(page.getByRole("menuitem").first().locator("svg.lucide-check")).toBeVisible();
		await expect(page.getByRole("menuitem").last()).toBeInViewport();
		await page.screenshot({ path: "test-results/languages-auto-1280.png", animations: "disabled" });
		await page.keyboard.press("Escape");

		for (const { id, name } of LANGUAGES) {
			await openLanguageMenu(page);
			await page.getByRole("menuitem", { name, exact: true }).click();
			await expect.poll(() => currentLanguage(page)).toBe(id);
			await expect.poll(() => page.evaluate(() => window.omp.prefs.get("language"))).toBe(id);
			const toolIndex = page.getByRole("button", {
				name: dictionaries[id]["sidebar.navigation.index"],
				exact: true,
			});
			await toolIndex.click();
			await expect(
				page
					.getByRole("dialog", { name: dictionaries[id]["sidebar.navigation.index"], exact: true })
					.getByRole("button", {
						name: dictionaries[id]["titlebar.skills"],
						exact: true,
					}),
			).toBeVisible();
			await page.keyboard.press("Escape");
			await expect(toolIndex).toBeFocused();
			if (nativeFileLabels[id]) {
				await expect
					.poll(() =>
						app.evaluate(
							({ Menu }) => Menu.getApplicationMenu()?.items[process.platform === "darwin" ? 1 : 0].label,
						),
					)
					.toBe(nativeFileLabels[id]);
			}
			if (["ja", "ko", "fr", "de", "es"].includes(id)) {
				await page.getByRole("button", { name: dictionaries[id]["titlebar.settings"], exact: true }).click();
				await expect(page.getByRole("dialog")).toBeVisible();
				await page.screenshot({ path: `test-results/language-${id}-1280.png`, animations: "disabled" });
				await page.keyboard.press("Escape");
			}
		}

		await openLanguageMenu(page);
		await page.getByRole("menuitem", { name: "Tiếng Việt", exact: true }).click();
		await page.getByRole("button", { name: vi["titlebar.togglePanel"], exact: true }).click();
		const inspector = page.locator(".omp-inspector");
		await inspector.getByRole("button", { name: vi["panel.tabs.overview"], exact: true }).click();
		const workspace = inspector.getByRole("region", { name: vi["overview.workspace.title"], exact: true });
		await expect(workspace.getByLabel(vi["overview.workspace.primaryModel"], { exact: true })).toContainText(
			"DeepSeek V4.1 Flash",
		);
		await expect(workspace.locator('[title="fixture/deepseek-v4.1-flash"]')).toBeVisible();
		await expect(workspace.getByLabel(vi["overview.workspace.usedModels"], { exact: true })).toContainText(
			"Claude Sonnet 4.5",
		);
		await page.screenshot({ path: "test-results/language-overview-vi-1280.png", animations: "disabled" });

		await app.evaluate(({ Menu }, label) => {
			const item = Menu.getApplicationMenu()
				?.items.flatMap(menu => menu.submenu?.items ?? [])
				.find(item => item.label === label);
			if (!item) throw new Error("New window menu item missing");
			Reflect.apply(item.click, item, []);
		}, VI_MAIN_TEXT["menu.newWindow"]);
		await expect.poll(() => app.windows().filter(isMain).length).toBe(2);
		const other = app.windows().find(candidate => isMain(candidate) && candidate !== page)!;
		await expect.poll(() => currentLanguage(other)).toBe("vi");
		await openLanguageMenu(page);
		await page.getByRole("menuitem", { name: vi["lang.auto"], exact: true }).click();
		await expect.poll(() => currentLanguage(page)).toBe(systemLanguage);
		await expect.poll(() => currentLanguage(other)).toBe(systemLanguage);
		await expect.poll(() => page.evaluate(() => window.omp.prefs.get("language"))).toBe("auto");
		await page.reload();
		await expect.poll(() => currentLanguage(page)).toBe(systemLanguage);
		await openLanguageMenu(page);
		await expect(page.getByRole("menuitem").first().locator("svg.lucide-check")).toBeVisible();
		await stop(app);
		running = undefined;

		({ app, page } = await launch(profile));
		running = app;
		await expect.poll(() => currentLanguage(page)).toBe(systemLanguage);
		expect(await page.evaluate(() => window.omp.prefs.get("language"))).toBe("auto");
		await openLanguageMenu(page);
		await page.getByRole("menuitem", { name: "Tiếng Việt", exact: true }).click();
		await expect.poll(() => page.evaluate(() => window.omp.prefs.get("language"))).toBe("vi");
		await stop(app);
		running = undefined;

		({ app, page } = await launch(profile));
		running = app;
		await expect.poll(() => currentLanguage(page)).toBe("vi");
		expect(await page.evaluate(() => window.omp.initialLanguagePreference)).toBe("vi");
	} finally {
		if (running) await stop(running);
		await fs.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
	}
});

test("Vietnamese sidebar labels stay readable at narrow widths", async () => {
	const profile = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-narrow-sidebar-"));
	const { userData } = appProfilePaths(profile, false);
	await fs.mkdir(userData, { recursive: true });
	await fs.writeFile(path.join(userData, "prefs.json"), JSON.stringify({ language: "vi", firstRunComplete: true }));
	const { app, page } = await launch(profile);
	try {
		const main = await app.browserWindow(page);
		const sidebar = page.locator(".omp-session-sidebar");
		for (const zoom of [1, 1.4]) {
			await main.evaluate((window, factor) => {
				window.setContentSize(800, 907);
				window.webContents.setZoomFactor(factor);
			}, zoom);
			await expect.poll(() => sidebar.evaluate(node => node.clientWidth)).toBeLessThanOrEqual(216 / zoom + 2);
			for (const text of [
				vi["sidebar.newSession"],
				vi["titlebar.search"],
				vi["sidebar.navigation.index"],
				vi["titlebar.settings"],
			]) {
				const label = sidebar.getByText(text, { exact: true });
				if (text !== vi["titlebar.settings"]) await label.scrollIntoViewIfNeeded();
				await expect(label).toBeInViewport({ ratio: 0.99 });
				await expect
					.poll(
						() =>
							label.evaluate(node => {
								const bounds = node.getBoundingClientRect();
								const row = node.closest("button")?.getBoundingClientRect() ?? bounds;
								const range = document.createRange();
								range.selectNodeContents(node);
								return Array.from(range.getClientRects()).every(
									line =>
										line.left >= bounds.left - 1 &&
										line.right <= bounds.right + 1 &&
										line.top >= row.top - 1 &&
										line.bottom <= row.bottom + 1,
								);
							}),
						{ message: `Full label fits without clipping: ${text} (${zoom}×)` },
					)
					.toBe(true);
			}
			if (zoom === 1) {
				await sidebar.screenshot({ path: "test-results/sidebar-navigation-narrow-vi.png", animations: "disabled" });
			}
			const toolIndex = sidebar.locator("#sidebar-tool-index-trigger");
			await toolIndex.click();
			await expect(page.locator("#sidebar-tool-index")).toBeInViewport();
			await expect(
				page.locator("#sidebar-tool-index").getByText(vi["security.title"], { exact: true }),
			).toBeInViewport();
			await expect(
				page.locator("#sidebar-tool-index").getByText(vi["titlebar.memory"], { exact: true }),
			).toBeVisible();
			await page.keyboard.press("Escape");
			await expect(toolIndex).toBeFocused();
		}
		const toolIndex = sidebar.locator("#sidebar-tool-index-trigger");
		await toolIndex.click();
		await page.locator("#sidebar-tool-index").getByText(vi["titlebar.memory"], { exact: true }).click();
		await expect(page.locator('[data-tour="memory"]')).toBeVisible();
	} finally {
		await stop(app);
		await fs.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
	}
});
