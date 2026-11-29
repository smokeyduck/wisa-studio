import { execFileSync } from "node:child_process";
import { once } from "node:events";
import * as fs from "node:fs/promises";
import { createServer } from "node:http";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron, type Page } from "playwright";
import type { AppPluginSdk } from "../src/shared/app-plugin-sdk";
import type { AppPluginPackage } from "../src/shared/app-plugins";

const isMain = (page: Page) => new URL(page.url()).pathname.endsWith("/renderer/index.html");
async function launch(profile: string) {
	const env = {
		...process.env,
		WISA_PROFILE_ROOT: profile,
		WISA_BROWSER_USE_AUTO_UPDATE: "0",
		OMP_SIDECAR: "source",
		OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
	};
	Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
	const app = await electron.launch({ args: [path.resolve("out/main/index.js")], env });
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
	const profile = await fs.mkdtemp("/tmp/wisa-app-plugins-");
	const bundlePath = path.join(profile, "workbench.wisa-app-plugin.json");
	execFileSync("bun", ["run", "plugin:pack", "examples/plugins/workbench", bundlePath]);
	const userData = path.join(profile, "appData", "wisa-studio-dev");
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
		const openTool = async (name: string) => {
			const index = page.locator("#sidebar-tool-index");
			if (!(await index.isVisible())) {
				await page.getByRole("button", { name: "Tool index", exact: true }).click();
			}
			await index.getByRole("button", { name, exact: true }).click();
			await expect(index).toBeHidden();
		};
		const openManager = () => openTool("Plugins");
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
		await manager().getByRole("button", { name: "Import Plugin", exact: true }).click();
		await expect(manager().getByRole("heading", { name: "Workbench Notes", exact: true })).toHaveCount(0);
		await dialogs(app, bundlePath);
		await manager().getByRole("button", { name: "Import Plugin", exact: true }).click();
		await expect(manager().getByRole("heading", { name: "Workbench Notes", exact: true })).toBeVisible();
		await expect(page.locator("[data-plugin-slot]")).toHaveCount(3);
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
		await page.getByRole("tab", { selected: true }).click();
		await expect(page.locator('iframe[title="Workbench Notes: Notes panel"]')).toHaveCount(0);
		await expect(composer).toBeVisible();
		await openManager();
		await page.getByRole("tab", { selected: true }).click();
		await expect(manager()).toHaveCount(0);
		await expect(composer).toHaveValue("Draft survives Plugin navigation");
		await openManager();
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
		await manager().getByRole("button", { name: "Import Plugin", exact: true }).click();
		await expect(manager()).toContainText("1.1.0");
		await expect(manager()).toContainText(origin);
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
		await openManager();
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
