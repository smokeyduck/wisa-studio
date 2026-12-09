import { execFileSync } from "node:child_process";
import { once } from "node:events";
import * as fs from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron, type Page } from "playwright";
import { vi } from "../src/renderer/locales/vi";
import { DEFAULT_CATALOGS } from "../src/shared/agent-pack-catalogs";
import type { AppPluginSdk } from "../src/shared/app-plugin-sdk";
import type { AppPluginPackage } from "../src/shared/app-plugins";
import { appProfilePaths } from "../src/shared/profile-paths";
import { openSessionSwitcher } from "./session-switcher";

const isMain = (page: Page) => new URL(page.url()).pathname.endsWith("/renderer/index.html");
async function launch(profile: string) {
	const env = {
		...process.env,
		WISA_PROFILE_ROOT: profile,
		WISA_BROWSER_USE_AUTO_UPDATE: "0",
		OMP_SIDECAR: "source",
		OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
		OMP_BUNDLED_OMP: path.resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
	};
	Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
	const app = await electron.launch({ args: ["."], env });
	await expect.poll(() => app.windows().some(isMain)).toBe(true);
	const page = app.windows().find(isMain)!;
	await (await app.browserWindow(page)).evaluate(window => window.setContentSize(1280, 900));
	await page.emulateMedia({ reducedMotion: "reduce", colorScheme: null });
	await expect.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status).toBe("ready");
	return { app, page };
}
async function stop(app: ElectronApplication) {
	if (app.process().exitCode !== null) return;
	const exited = once(app.process(), "exit");
	await app.evaluate(({ app }) => app.exit(0));
	await exited;
}
async function dialogs(app: ElectronApplication, file: string, response = 1) {
	await app.evaluate(
		({ dialog }, choice) => {
			dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [choice.file] });
			dialog.showMessageBox = async () => ({ response: choice.response, checkboxChecked: false });
		},
		{ file, response },
	);
}
async function sdkResult(page: Page, surface: string, action: "isolation" | "network", url: string) {
	const frame = page.frames().find(frame => frame.url().startsWith(`wisa-plugin://workbench-notes/${surface}?`));
	if (!frame) throw new Error(`Missing Plugin frame ${surface}`);
	return frame.evaluate(
		async ({ action, url }) => {
			const sdk = (window as unknown as { wisa: AppPluginSdk }).wisa;
			await sdk.ready;
			if (action === "network") {
				try {
					return await sdk.network.fetch(url);
				} catch (error) {
					return { error: error instanceof Error ? error.message : String(error) };
				}
			}
			let parentBlocked = false;
			try {
				void parent.document.body;
			} catch {
				parentBlocked = true;
			}
			let directNetworkBlocked = false;
			try {
				await fetch(url);
			} catch {
				directNetworkBlocked = true;
			}
			return {
				parentBlocked,
				directNetworkBlocked,
				omp: typeof Reflect.get(window, "omp"),
				require: typeof Reflect.get(window, "require"),
				rtc: typeof Reflect.get(window, "RTCPeerConnection"),
			};
		},
		{ action, url },
	);
}

test("public Plugin package runs all four surfaces with private storage, consent and revocable network", async () => {
	const profile = await fs.mkdtemp(path.join(tmpdir(), "wisa-app-plugins-"));
	const bundlePath = path.join(profile, "workbench.wisa-app-plugin.json");
	execFileSync("bun", ["run", "plugin:pack", "examples/plugins/workbench", bundlePath]);
	const userData = appProfilePaths(profile, false).userData;
	await fs.mkdir(userData, { recursive: true });
	await fs.writeFile(path.join(userData, "prefs.json"), JSON.stringify({ firstRunComplete: true, language: "en" }));
	let requests = 0;
	const server = createServer((_request, response) => {
		requests++;
		response.setHeader("content-type", "application/json");
		response.end('{"source":"plugin-only"}');
	});
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	const address = server.address();
	if (!address || typeof address === "string") throw new Error("No test server port");
	const origin = `http://127.0.0.1:${address.port}`;
	let running: ElectronApplication | undefined;
	try {
		let { app, page } = await launch(profile);
		running = app;
		const composer = page.locator('.omp-session-pane[data-active="true"] .omp-composer-box textarea');
		await composer.fill("Draft survives Plugin navigation");
		const manager = () => page.locator(".app-plugin-manager");
		const closeTool = () =>
			page
				.locator('.omp-workspace-dialog[role="dialog"]')
				.last()
				.getByRole("button", { name: "Close", exact: true })
				.click();
		const openTool = async (name: string) => {
			const index = page.locator("#sidebar-tool-index");
			if (!(await index.isVisible())) {
				await page.getByRole("button", { name: "Tool index", exact: true }).click();
			}
			await index.getByRole("button", { name, exact: true }).click();
		};
		const openManager = () => openTool("Plugins");
		const openDetails = () => manager().getByRole("button", { name: "View details for Workbench Notes" }).click();
		await expect(
			page.locator(".omp-session-sidebar").getByRole("button", { name: "Plugins", exact: true }),
		).toHaveCount(0);
		await page.setViewportSize({ width: 1682, height: 1192 });
		expect(await page.evaluate(() => ({ width: innerWidth, height: innerHeight }))).toEqual({
			width: 1682,
			height: 1192,
		});
		await page.getByRole("button", { name: "Tool index", exact: true }).click();
		await page
			.locator("#sidebar-tool-index")
			.getByRole("button", { name: "Plugins", exact: true })
			.scrollIntoViewIfNeeded();
		await page.screenshot({ path: "test-results/plugins-tool-index-1682.png", animations: "disabled" });
		await openManager();
		await expect(manager()).toBeVisible();
		await page.setViewportSize({ width: 1280, height: 900 });
		await dialogs(app, bundlePath, 0);
		await manager().getByRole("button", { name: "Import JSON file", exact: true }).click();
		await expect(manager().getByRole("heading", { name: "Workbench Notes", exact: true })).toHaveCount(0);
		await dialogs(app, bundlePath);
		await manager().getByRole("button", { name: "Import JSON file", exact: true }).click();
		await expect(manager().getByRole("heading", { name: "Workbench Notes", exact: true })).toBeVisible();
		await expect(page.locator("[data-plugin-slot]")).toHaveCount(3);
		await closeTool();
		await openTool("Workbench Notes");
		const notes = page.frameLocator('iframe[title="Workbench Notes: Workbench Notes"]');
		// Commit the newly mounted cross-origin frame before pointer input reaches its compositor hit regions.
		await page.screenshot({ path: "test-results/app-plugin-ready-1280.png", animations: "disabled" });
		await notes.getByLabel("Notes", { exact: true }).fill("Private persistent note");
		await notes.getByRole("button", { name: "Save notes", exact: true }).click();
		await expect(notes.locator("#saved")).toHaveText("Saved");
		expect(await sdkResult(page, "notes", "isolation", `${origin}/direct`)).toEqual({
			parentBlocked: true,
			directNetworkBlocked: true,
			omp: "undefined",
			require: "undefined",
			rtc: "undefined",
		});
		expect(await sdkResult(page, "notes", "network", `${origin}/denied`)).toEqual({
			error: expect.stringContaining("Network origin not approved"),
		});
		expect(requests).toBe(0);
		await notes.getByRole("button", { name: "Open board", exact: true }).click();
		const board = page.frameLocator('iframe[title="Workbench Notes: Notes board"]');
		await expect(board.getByLabel("Notes", { exact: true })).toHaveValue("Private persistent note");
		await board.getByRole("button", { name: "Open panel", exact: true }).click();
		const panel = page.frameLocator('iframe[title="Workbench Notes: Notes panel"]');
		await expect(panel.getByLabel("Notes", { exact: true })).toHaveValue("Private persistent note");
		await expect(composer).toHaveValue("Draft survives Plugin navigation");
		await page.screenshot({ path: "test-results/app-plugin-panel-1280.png", animations: "disabled" });
		await page.keyboard.press("Escape");
		await openSessionSwitcher(page);
		await page.locator('[data-tour="tabs"]').getByRole("tab", { selected: true }).click();
		await page.locator("[data-session-switcher-trigger]").click();
		await expect(page.locator('iframe[title="Workbench Notes: Notes panel"]')).toHaveCount(0);
		await expect(composer).toBeVisible();
		await openManager();
		await closeTool();
		await expect(manager()).toHaveCount(0);
		await page.keyboard.press("Escape");
		await expect(composer).toHaveValue("Draft survives Plugin navigation");
		await openManager();
		await openDetails();
		await manager().getByRole("button", { name: "Disable", exact: true }).click();
		await expect(page.locator("[data-plugin-slot]")).toHaveCount(0);
		const installed = (await page.evaluate(() => window.omp.appPlugins.list())).plugins[0];
		expect(
			await page.evaluate(async item => {
				try {
					await window.omp.appPlugins.request(item.manifest.id, item.revision, "storage.get", { key: "note" });
					return "accepted";
				} catch (error) {
					return error instanceof Error ? error.message : String(error);
				}
			}, installed),
		).toContain("revoked");
		await dialogs(app, bundlePath, 0);
		await manager().getByRole("button", { name: "Enable", exact: true }).click();
		await expect(page.locator("[data-plugin-slot]")).toHaveCount(0);
		await dialogs(app, bundlePath);
		await manager().getByRole("button", { name: "Enable", exact: true }).click();
		await expect(page.locator("[data-plugin-slot]")).toHaveCount(3);
		const pkg = JSON.parse(await fs.readFile(bundlePath, "utf8")) as AppPluginPackage;
		pkg.manifest.version = "1.1.0";
		pkg.manifest.permissions = { network: [origin] };
		await fs.writeFile(bundlePath, JSON.stringify(pkg));
		await manager().getByRole("button", { name: "Import JSON file", exact: true }).click();
		await expect(manager()).toContainText("1.1.0");
		await expect(manager()).toContainText(origin);
		await closeTool();
		await openTool("Workbench Notes");
		await expect(notes.getByLabel("Notes", { exact: true })).toHaveValue("Private persistent note");
		expect(await sdkResult(page, "notes", "network", `${origin}/approved`)).toMatchObject({
			status: 200,
			body: '{"source":"plugin-only"}',
		});
		expect(requests).toBe(1);
		await page.reload();
		await expect(page.locator("[data-plugin-slot]")).toHaveCount(3);
		await openTool("Workbench Notes");
		await expect(notes.getByLabel("Notes", { exact: true })).toHaveValue("Private persistent note");
		await page.screenshot({ path: "test-results/app-plugin-view-1280.png", animations: "disabled" });
		await stop(app);
		running = undefined;
		({ app, page } = await launch(profile));
		running = app;
		await openTool("Workbench Notes");
		await expect(
			page.frameLocator('iframe[title="Workbench Notes: Workbench Notes"]').getByLabel("Notes", { exact: true }),
		).toHaveValue("Private persistent note");
		await closeTool();
		await openManager();
		await openDetails();
		await dialogs(app, bundlePath);
		await manager().getByRole("button", { name: "Remove", exact: true }).click();
		await expect(page.locator("[data-plugin-slot]")).toHaveCount(0);
		expect((await page.evaluate(() => window.omp.appPlugins.list())).plugins).toEqual([]);
	} finally {
		if (running) await stop(running);
		await new Promise<void>(resolve => server.close(() => resolve()));
		await fs.rm(profile, { recursive: true, force: true });
	}
});

test("Community keeps its catalog beside the detail sidebar and installs offline plugins disabled", async () => {
	const profile = await fs.mkdtemp(path.join(tmpdir(), "wisa-app-plugin-community-"));
	let running: ElectronApplication | undefined;
	try {
		const { userData } = appProfilePaths(profile, false);
		await fs.mkdir(userData, { recursive: true });
		await fs.writeFile(
			path.join(userData, "prefs.json"),
			JSON.stringify({
				firstRunComplete: true,
				language: "vi",
				networkLookupEnabled: false,
				pluginCatalogsOffered: DEFAULT_CATALOGS.map(catalog => catalog.source),
			}),
		);
		const { app, page } = await launch(profile);
		running = app;
		const viewport = { width: 1536, height: 1088 };
		await (await app.browserWindow(page)).evaluate(
			(window, size) => window.setContentSize(size.width, size.height),
			viewport,
		);
		await page.setViewportSize(viewport);
		await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
		expect(await page.evaluate(() => ({ width: innerWidth, height: innerHeight }))).toEqual(viewport);
		await app.evaluate(({ dialog, shell }) => {
			const opened: string[] = [];
			const reviews: string[] = [];
			Object.assign(globalThis, { communityOpened: opened, communityReviews: reviews });
			shell.openExternal = async url => {
				opened.push(url);
			};
			dialog.showMessageBox = async (...args: unknown[]) => {
				const options = args.at(-1) as { message: string };
				reviews.push(options.message);
				return { response: reviews.length === 1 ? 0 : 1, checkboxChecked: false };
			};
		});
		await page.getByRole("button", { name: vi["sidebar.navigation.index"], exact: true }).click();
		await page
			.locator("#sidebar-tool-index")
			.getByRole("button", { name: vi["appPlugins.title"], exact: true })
			.click();
		const manager = page.locator(".app-plugin-manager");
		await expect(manager.getByRole("tab", { name: vi["skills.tab.installed"] })).toHaveAttribute(
			"aria-selected",
			"true",
		);
		await expect(manager.getByText(vi["appPlugins.empty"], { exact: true })).toBeVisible();
		await manager.getByRole("tab", { name: vi["skills.tab.community"] }).click();
		const pluginCard = (name: string) =>
			manager.getByRole("article").filter({ has: page.getByRole("heading", { name, exact: true }) });
		const openDetails = (name: string) =>
			manager.getByRole("button", { name: vi["appPlugins.openDetails"].replace("{name}", name), exact: true });
		const sidebar = (name: string) => manager.getByRole("complementary", { name, exact: true });
		const card = pluginCard("Workbench Notes");
		const open = openDetails("Workbench Notes");
		const details = sidebar("Workbench Notes");
		const sourcePlugins = [
			{ id: "unix-timestamp", name: "Timestamp Converter" },
			{ id: "word-counter", name: "Word & Character Counter" },
		];
		for (const { name } of sourcePlugins) await expect(pluginCard(name)).toBeVisible();
		await expect(open).toBeVisible();
		const box = await card.boundingBox();
		if (!box) throw new Error("Missing community card bounds");
		expect(box.width).toBeGreaterThan(200);
		expect(box.height).toBeCloseTo(box.width, 0);
		await page.screenshot({ path: "test-results/app-plugin-community-1536x1088.png", animations: "disabled" });
		const install = card.getByRole("button", { name: vi["marketplace.install"], exact: true });
		await install.click();
		await expect
			.poll(() => app.evaluate(() => Reflect.get(globalThis, "communityReviews")))
			.toEqual([expect.stringContaining("Workbench Notes")]);
		await expect(install).toBeEnabled();
		expect((await page.evaluate(() => window.omp.appPlugins.list())).plugins).toEqual([]);
		await open.press("Enter");
		await expect(details.getByRole("heading", { name: "Workbench Notes" })).toBeFocused();
		await expect(open).toHaveAttribute("aria-expanded", "true");
		await expect(details.getByText(vi["appPlugins.networkNone"], { exact: true })).toBeVisible();
		await expect(card).toBeVisible();
		const [currentCard, pane, workspace] = await Promise.all([
			card.boundingBox(),
			details.boundingBox(),
			manager.boundingBox(),
		]);
		if (!currentCard || !pane || !workspace) throw new Error("Missing catalog or detail sidebar bounds");
		expect(currentCard.x).toBeCloseTo(box.x, 0);
		expect(currentCard.width).toBeCloseTo(box.width, 0);
		expect(currentCard.width).toBeCloseTo(currentCard.height, 0);
		expect(pane.x).toBeGreaterThan(currentCard.x + currentCard.width);
		expect(pane.x + pane.width).toBeCloseTo(workspace.x + workspace.width, 0);
		expect(pane.width).toBeLessThan(workspace.width / 2);
		await openDetails("Timestamp Converter").click();
		await expect(details).toHaveCount(0);
		await expect(sidebar("Timestamp Converter")).toBeVisible();
		await page.keyboard.press("Escape");
		await expect(sidebar("Timestamp Converter")).toHaveCount(0);
		await expect(openDetails("Timestamp Converter")).toBeFocused();
		await open.click();
		await details.getByRole("button", { name: vi["appPlugins.viewGitHub"], exact: true }).click();
		await expect
			.poll(() => app.evaluate(() => Reflect.get(globalThis, "communityOpened")))
			.toEqual([
				"https://github.com/smokeyduck/wisa-studio/tree/aeb0f7b32bc802e0a1784d6c968669ef45005c2b/examples/plugins/workbench",
			]);
		await page.screenshot({ path: "test-results/app-plugin-community-detail-1536x1088.png", animations: "disabled" });
		await details.getByRole("button", { name: vi["marketplace.install"], exact: true }).click();
		await expect(details.getByRole("button", { name: vi["skills.tab.installed"], exact: true })).toBeVisible();
		expect((await page.evaluate(() => window.omp.appPlugins.list())).plugins).toMatchObject([
			{ manifest: { id: "workbench-notes", version: "1.0.0" }, enabled: false },
		]);
		await expect(page.locator('iframe[src^="wisa-plugin://workbench-notes/"]')).toHaveCount(0);
		await details.getByRole("button", { name: vi["appPlugins.closeDetails"], exact: true }).click();
		await expect(details).toHaveCount(0);
		await expect(open).toBeFocused();
		await expect(card.getByText(vi["skills.tab.installed"], { exact: true })).toBeVisible();
		for (const { id, name } of sourcePlugins) {
			const sourceCard = pluginCard(name);
			await sourceCard.getByRole("button", { name: vi["marketplace.install"], exact: true }).click();
			await expect(sourceCard.getByText(vi["skills.tab.installed"], { exact: true })).toBeVisible();
			await expect(page.locator(`iframe[src^="wisa-plugin://${id}/"]`)).toHaveCount(0);
		}
		await manager.getByRole("tab", { name: vi["skills.tab.installed"] }).click();
		await expect(card.getByText(vi["appPlugins.statusDisabled"], { exact: true })).toBeVisible();
		await page.screenshot({ path: "test-results/app-plugin-installed-1536x1088.png", animations: "disabled" });
		await open.click();
		await manager.getByRole("button", { name: vi["appPlugins.enable"], exact: true }).click();
		await expect(page.locator("[data-plugin-slot]")).toHaveCount(3);
		await details.getByRole("button", { name: vi["appPlugins.closeDetails"], exact: true }).click();
		async function openInstalled(name: string, enable = false) {
			if (!(await manager.isVisible())) {
				if (!(await page.locator("#sidebar-tool-index").isVisible())) {
					await page.getByRole("button", { name: vi["sidebar.navigation.index"], exact: true }).click();
				}
				await page
					.locator("#sidebar-tool-index")
					.getByRole("button", { name: vi["appPlugins.title"], exact: true })
					.click();
			}
			if (enable)
				await expect(pluginCard(name).getByText(vi["appPlugins.statusDisabled"], { exact: true })).toBeVisible();
			await openDetails(name).click();
			if (enable) await sidebar(name).getByRole("button", { name: vi["appPlugins.enable"], exact: true }).click();
			await sidebar(name).getByRole("button", { name: vi["appPlugins.open"], exact: true }).click();
			return page.frameLocator(`iframe[title="${name}: ${name}"]`);
		}
		const closeView = (name: string) =>
			page
				.getByRole("dialog", { name, exact: true })
				.getByRole("button", { name: vi["common.close"], exact: true })
				.click();
		const converter = await openInstalled("Timestamp Converter", true);
		await converter.getByLabel("Unix Timestamp").fill("0");
		await expect(converter.locator("#utcTime")).toContainText("January 1, 1970");
		await closeView("Timestamp Converter");
		const counter = await openInstalled("Word & Character Counter", true);
		await counter.getByPlaceholder("Start writing here...").fill("hello world");
		await expect(counter.locator(".word-count")).toHaveText("2");
		await expect(counter.locator(".char-count")).toHaveText("11");
		await expect(counter.locator(".save-status")).toHaveText("Saved");
		await closeView("Word & Character Counter");
		await openInstalled("Word & Character Counter");
		await expect(counter.getByPlaceholder("Start writing here...")).toHaveValue("hello world");
	} finally {
		if (running) await stop(running);
		await fs.rm(profile, { recursive: true, force: true });
	}
});
