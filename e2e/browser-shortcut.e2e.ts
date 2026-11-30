import { once } from "node:events";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron, type Page } from "playwright";
import { en } from "../src/renderer/locales/en";
import { BROWSER_CHANNELS, type BrowserCommand, type BrowserState } from "../src/shared/browser";
import { appProfilePaths } from "../src/shared/profile-paths";

test("BrowserOS shortcut replaces the browser inspector and preserves other inspector preferences", async () => {
	const profile = await mkdtemp(join(tmpdir(), "wisa-browser-shortcut-"));
	const userData = appProfilePaths(profile, false).userData;
	const prefs = join(userData, "prefs.json");
	const project = join(profile, "project");
	const errors: string[] = [];
	let app: ElectronApplication | undefined;
	const env = {
		...process.env,
		WISA_PROFILE_ROOT: profile,
		OMP_SIDECAR: "source",
		OMP_SIDECAR_CLI: resolve("e2e/sidecar-fixture.ts"),
		OMP_GUI_TEST_OVERVIEW: "1",
	};
	Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
	const launch = async () => {
		const running = await electron.launch({ args: [".", project], env });
		app = running;
		const isMainRenderer = (page: Page) =>
			!page.isClosed() && new URL(page.url()).pathname.endsWith("/renderer/index.html");
		await expect.poll(() => running.windows().some(isMainRenderer)).toBe(true);
		const page = running.windows().find(isMainRenderer);
		if (!page) throw new Error("Studio main renderer did not open");
		page.on("pageerror", error => errors.push(error.message));
		const main = await running.browserWindow(page);
		await main.evaluate(window => window.setContentSize(1280, 900));
		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.waitForFunction(() => window.omp?.sidecar != null);
		await expect.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status).toBe("ready");
		return { running, page, main };
	};
	const close = async () => {
		if (!app) return;
		await Promise.all([
			once(app.process(), "exit", { signal: AbortSignal.timeout(10_000) }),
			app.evaluate(({ app }) => app.exit(0)),
		]);
		app = undefined;
	};
	try {
		await mkdir(userData, { recursive: true });
		await mkdir(project);
		await writeFile(
			prefs,
			JSON.stringify({ language: "en", firstRunComplete: true, defaultPanelTab: "diff", lastPanelTab: "browser" }),
		);
		const { running, page, main } = await launch();
		const inspector = page.locator('.omp-session-pane[data-active="true"] .omp-inspector');
		const tab = (label: string) => inspector.getByRole("button", { name: label, exact: true });
		const savedSelection = async () => JSON.parse(await readFile(prefs, "utf8")).lastPanelTab;
		await page.getByRole("button", { name: en["titlebar.togglePanel"], exact: true }).click();
		await expect(tab(en["panel.tabs.diff"])).toHaveAttribute("aria-pressed", "true");
		await expect(tab("Browsers")).toHaveCount(0);
		await expect(page.locator("[data-browser-marketplace]")).toHaveCount(0);
		await expect.poll(savedSelection).toBe("diff");
		await tab(en["panel.tabs.files"]).click();
		await expect.poll(savedSelection).toBe("files");

		// Use the real renderer and preload, but replace the browser command before any click.
		// This UI regression neither downloads BrowserOS nor opens an external browser.
		const ready: BrowserState = {
			status: "ready",
			installed: true,
			engine: "browseros",
			version: "1",
			error: null,
			endpoint: "",
		};
		await running.evaluate(
			({ ipcMain }, { channels, ready }) => {
				let state = ready;
				ipcMain.removeHandler(channels.get);
				ipcMain.handle(channels.get, () => state);
				ipcMain.removeHandler(channels.command);
				ipcMain.handle(channels.command, (_event, command: BrowserCommand): BrowserState => {
					if (command.action === "open" && state.status === "ready") state = { ...state, status: "paused" };
					else if (command.action === "resume" && state.status === "paused")
						state = { ...state, status: "connected" };
					else throw new Error(`Unexpected browser shortcut command: ${command.action}`);
					return state;
				});
			},
			{ channels: BROWSER_CHANNELS, ready },
		);
		const open = page.getByRole("button", { name: en["browser.open"], exact: true });
		await expect(page.getByRole("button", { name: /BrowserOS neo/ })).toBeAttached();
		await main.evaluate((window, { channel, ready }) => window.webContents.send(channel, ready), {
			channel: BROWSER_CHANNELS.changed,
			ready,
		});
		await expect(open).toHaveAttribute("title", `${en["browser.open"]} — ${en["browser.status.ready"]}`);
		await open.click();
		const resume = page.getByRole("button", { name: en["browser.resume"], exact: true });
		await expect(resume).toBeVisible();
		await resume.click();
		await expect(open).toHaveAttribute("title", `${en["browser.open"]} — ${en["browser.status.connected"]}`);
		await expect(tab(en["panel.tabs.files"])).toHaveAttribute("aria-pressed", "true");
		expect(await savedSelection()).toBe("files");

		await page.getByRole("button", { name: en["titlebar.settings"], exact: true }).click();
		const settings = page.getByRole("dialog", { name: en["settings.title"] });
		await expect(settings).toBeVisible();
		await expect(settings.locator("#setting-gui-panelDefault")).toBeVisible();
		await expect(settings.locator("#setting-gui-browser")).toHaveCount(0);
		await settings.getByRole("textbox", { name: en["settings.searchPlaceholder"] }).fill("Integrated browser");
		await expect(settings.getByText(en["settings.noMatches"], { exact: true })).toBeVisible();
		await settings.getByRole("textbox", { name: en["settings.searchPlaceholder"] }).clear();
		await settings.getByRole("button", { name: en["updates.title"], exact: true }).click();
		const browserUpdates = settings.getByRole("region", { name: "BrowserOS neo", exact: true });
		const updateKey = process.platform === "linux" ? "updates.browser.managedLinux" : "updates.browser.auto";
		await expect(browserUpdates.getByText(en[updateKey], { exact: true })).toBeVisible();
		await expect(browserUpdates.getByText(en["browser.setup.installed"], { exact: true })).toBeVisible();
		await expect(browserUpdates.getByRole("button")).toHaveCount(0);

		await close();
		const { page: reopened } = await launch();
		await reopened.getByRole("button", { name: en["titlebar.togglePanel"], exact: true }).click();
		await expect(
			reopened.locator(".omp-inspector").getByRole("button", { name: en["panel.tabs.files"], exact: true }),
		).toHaveAttribute("aria-pressed", "true");
		expect(errors).toEqual([]);
	} finally {
		await close();
		await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
	}
});
