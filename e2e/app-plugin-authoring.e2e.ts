import { once } from "node:events";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron } from "playwright";
import type { AppPluginPackage } from "../src/shared/app-plugins";
import { appProfilePaths } from "../src/shared/profile-paths";
import type { RpcActiveToolsResult } from "../src/shared/rpc-types";
import { openSessionSwitcher } from "./session-switcher";

// Real bundled Core for host-tool registration; no model/provider requests.
test("customize-plugin authors application Plugins while Agent Packs use their separate command", async () => {
	const profile = await fs.mkdtemp("/tmp/wisa-plugin-authoring-");
	const project = path.join(profile, "project");
	const userData = appProfilePaths(profile, false).userData;
	const exported = path.join(profile, "quick-notes.wisa-app-plugin.json");
	await fs.mkdir(project);
	await fs.mkdir(userData, { recursive: true });
	await fs.writeFile(
		path.join(userData, "prefs.json"),
		JSON.stringify({ language: "en", firstRunComplete: true, pluginCatalogsOffered: [] }),
	);
	const env = {
		...process.env,
		WISA_PROFILE_ROOT: profile,
		WISA_BROWSER_USE_AUTO_UPDATE: "0",
		OMP_BUNDLED_OMP: path.resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
	};
	for (const key of ["ELECTRON_RUN_AS_NODE", "OMP_SIDECAR", "OMP_SIDECAR_CLI"]) Reflect.deleteProperty(env, key);
	const app = await electron.launch({ args: [path.resolve("out/main/index.js"), project], env });
	try {
		const isMain = (url: string) => new URL(url).pathname.endsWith("/renderer/index.html");
		await expect.poll(() => app.windows().some(page => isMain(page.url()))).toBe(true);
		const page = app.windows().find(page => isMain(page.url()))!;
		await (await app.browserWindow(page)).evaluate(window => window.setContentSize(1280, 900));
		await page.emulateMedia({ reducedMotion: "reduce", colorScheme: null });
		await expect.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status).toBe("ready");
		const welcome = page.getByRole("dialog", { name: "Welcome to WISA", exact: true });
		await expect(welcome).toBeVisible();
		await welcome.getByRole("button", { name: "Later", exact: true }).click();
		await expect(welcome).toHaveCount(0);
		const tabId = (await page.evaluate(() => window.omp.tabs.list()))[0].tabId;
		const tools = async () => {
			const response = await page.evaluate(
				id => window.omp.rpc.commandForTab(id, { type: "get_active_tools" }),
				tabId,
			);
			expect(response.success).toBe(true);
			return (response.data as RpcActiveToolsResult).tools.map(tool => tool.name);
		};
		const composer = page.locator('.omp-session-pane[data-active="true"] .omp-composer-box textarea');
		const submit = async (text: string) => {
			await composer.fill(text);
			await page.getByRole("button", { name: "Send (Enter)", exact: true }).click();
		};
		expect(await tools()).not.toContain("customize_plugin");
		expect(await tools()).not.toContain("customize_agent_pack");
		await submit("/customize-plugin");
		const manager = page.locator(".app-plugin-manager");
		await expect(manager).toBeVisible();
		await expect.poll(tools).toContain("customize_plugin");
		expect(await tools()).not.toContain("customize_agent_pack");
		await manager.getByRole("button", { name: "Create example", exact: true }).click();
		await expect(manager.getByRole("button", { name: "Review source", exact: true })).toBeVisible();
		expect((await page.evaluate(() => window.omp.appPlugins.list())).plugins).toEqual([]);
		await manager.getByRole("button", { name: "Review source", exact: true }).click();
		await expect(manager.locator("pre").filter({ hasText: "window.wisa" })).toBeVisible();
		await expect(manager.locator("pre").first()).toContainText("quick-notes");
		await page.screenshot({ path: "test-results/app-plugin-source-review-1280.png", animations: "disabled" });
		await app.evaluate(({ dialog }) => {
			dialog.showMessageBox = async () => ({ response: 0, checkboxChecked: false });
		});
		await manager.getByRole("button", { name: "Install this version", exact: true }).click();
		expect((await page.evaluate(() => window.omp.appPlugins.list())).plugins).toEqual([]);
		await app.evaluate(({ dialog }, filePath) => {
			dialog.showMessageBox = async () => ({ response: 1, checkboxChecked: false });
			dialog.showSaveDialog = async () => ({ canceled: false, filePath });
		}, exported);
		await manager.getByRole("button", { name: "Export source package", exact: true }).click();
		await expect
			.poll(async () =>
				fs
					.stat(exported)
					.then(() => true)
					.catch(() => false),
			)
			.toBe(true);
		const bundle = JSON.parse(await fs.readFile(exported, "utf8")) as AppPluginPackage;
		expect(bundle.format).toBe("wisa-app-plugin");
		expect(bundle.manifest.id).toBe("quick-notes");
		expect(bundle.manifest.contributes[0].kind).toBe("panel");
		await manager.getByRole("button", { name: "Install this version", exact: true }).click();
		await expect
			.poll(async () =>
				(await page.evaluate(() => window.omp.appPlugins.list())).plugins.map(plugin => plugin.manifest.id),
			)
			.toContain("quick-notes");
		await manager.getByRole("button", { name: "View details for Quick notes", exact: true }).click();
		await manager.getByRole("button", { name: "Open", exact: true }).click();
		const notes = page.frameLocator('iframe[title="Quick notes: Quick notes"]');
		await expect(notes.locator("textarea")).toBeVisible();
		await notes.locator("textarea").fill("Created through the application Plugin workflow");
		await notes.getByRole("button", { name: "Save", exact: true }).click();
		await expect(notes.getByRole("status")).toHaveText("Saved");
		await page.screenshot({ path: "test-results/app-plugin-created-1280.png", animations: "disabled" });
		await openSessionSwitcher(page);
		await page.locator(".omp-open-sessions").getByRole("tab", { selected: true }).click();
		await page.locator("[data-session-switcher-trigger]").click();
		await submit("/customize-plugin off");
		await expect.poll(tools).not.toContain("customize_plugin");
		expect((await page.evaluate(() => window.omp.appPlugins.list())).plugins[0].enabled).toBe(true);
		await submit("/customize-agent-pack");
		await expect.poll(tools).toContain("customize_agent_pack");
		expect(await tools()).not.toContain("customize_plugin");
		await expect(page.getByRole("dialog", { name: "Agent Pack Studio", exact: true })).toBeVisible();
		await page.keyboard.press("Escape");
		await submit("/customize-agent-pack off");
		await expect.poll(tools).not.toContain("customize_agent_pack");
	} finally {
		if (app.process().exitCode === null) {
			const exited = once(app.process(), "exit");
			await app.evaluate(({ app }) => app.exit(0));
			await exited;
		}
		await fs.rm(profile, { recursive: true, force: true });
	}
});
