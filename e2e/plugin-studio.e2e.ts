import { once } from "node:events";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron } from "playwright";
import { DEFAULT_CATALOGS } from "../src/renderer/components/panels/plugins/catalog-model";
import { appProfilePaths } from "../src/shared/profile-paths";
import type { AvailableCommand, RpcActiveToolsResult, RpcPluginsResult } from "../src/shared/rpc-types";

// Real bundled Core; all source, installations and dialog destinations stay in a disposable profile.
test("Plugin Studio opts in, reviews and reloads a prompt plugin, shares source and activates a native extension", async () => {
	const profile = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-plugin-e2e-"));
	const userData = appProfilePaths(profile, false).userData;
	const project = path.join(profile, "project");
	const bundlePath = path.join(profile, "shared.wisa-plugin.json");
	await fs.mkdir(userData, { recursive: true });
	await fs.mkdir(project);
	// Catalog downloads are unrelated to local authoring and must not outlive this isolated smoke.
	await fs.writeFile(
		path.join(userData, "prefs.json"),
		JSON.stringify({
			language: "en",
			firstRunComplete: true,
			pluginCatalogsOffered: DEFAULT_CATALOGS.map(catalog => catalog.source),
		}),
	);
	const env = {
		...process.env,
		WISA_PROFILE_ROOT: profile,
		WISA_BROWSER_USE_AUTO_UPDATE: "0",
		OMP_BUNDLED_OMP: path.resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
	};
	for (const key of ["ELECTRON_RUN_AS_NODE", "OMP_SIDECAR", "OMP_SIDECAR_CLI"]) Reflect.deleteProperty(env, key);
	const app = await electron.launch({ args: [path.resolve("."), project], env });
	try {
		await expect.poll(() => app.windows().some(page => page.url().includes("/out/renderer/index.html"))).toBe(true);
		const page = app.windows().find(page => page.url().includes("/out/renderer/index.html"))!;
		const errors: string[] = [];
		page.on("pageerror", error => errors.push(error.message));
		await page.emulateMedia({ reducedMotion: "reduce" });
		await (await app.browserWindow(page)).evaluate(window => window.setContentSize(1280, 900));
		await expect.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status).toBe("ready");
		const tabId = (await page.evaluate(() => window.omp.tabs.list()))[0].tabId;
		const tools = async () => {
			const response = await page.evaluate(
				id => window.omp.rpc.commandForTab(id, { type: "get_active_tools" }),
				tabId,
			);
			expect(response.success).toBe(true);
			return (response.data as RpcActiveToolsResult).tools.map(tool => tool.name);
		};
		const plugins = async () => {
			const response = await page.evaluate(id => window.omp.rpc.commandForTab(id, { type: "get_plugins" }), tabId);
			expect(response.success).toBe(true);
			return (response.data as RpcPluginsResult).plugins;
		};
		const commands = async () => {
			const response = await page.evaluate(
				id => window.omp.rpc.commandForTab(id, { type: "get_available_commands" }),
				tabId,
			);
			expect(response.success).toBe(true);
			return (response.data as { commands: AvailableCommand[] }).commands;
		};
		expect(await tools()).not.toContain("customize_agent_pack");
		const welcome = page.getByRole("dialog", { name: "Welcome to Wisa", exact: true });
		await expect(welcome).toBeVisible();
		await welcome.getByRole("button", { name: "Later", exact: true }).click();
		await expect(welcome).toHaveCount(0);
		const composer = page.locator('.omp-session-pane[data-active="true"] .omp-composer-box textarea');
		await composer.fill("/customize-agent-pack");
		await page.getByRole("button", { name: "Send (Enter)", exact: true }).click();
		const studio = page.getByRole("dialog", { name: "Agent Pack Studio", exact: true });
		await expect(studio).toBeVisible();
		expect(await tools()).toContain("customize_agent_pack");
		await studio.getByRole("button", { name: "Create example", exact: true }).click();
		await expect(studio.getByRole("heading", { name: "quick-brief", exact: true })).toBeVisible();
		await studio.getByRole("combobox", { name: "Source file", exact: true }).selectOption("commands/quick-brief.md");
		await expect(studio.locator("pre")).toContainText("checks actually run");
		await expect(studio.getByText("All Agent Packs are untrusted.", { exact: false })).toBeVisible();
		await page.screenshot({ path: "test-results/plugin-studio-source.png" });

		// Dialog acceptance is test-only and scoped to this disposable Electron process.
		await app.evaluate(({ dialog }, target) => {
			const original = dialog.showMessageBox.bind(dialog);
			dialog.showMessageBox = (async (...args: unknown[]) => {
				const options = args.at(-1) as { title?: string; detail?: string };
				if (options.title === "Wisa — Review Agent Pack") {
					if (!options.detail?.includes("NOT a sandbox") || !options.detail.includes("Revision:"))
						throw new Error("Incomplete native source confirmation");
					return { response: 1, checkboxChecked: false };
				}
				return Reflect.apply(original, dialog, args);
			}) as typeof dialog.showMessageBox;
			dialog.showSaveDialog = (async () => ({ canceled: false, filePath: target })) as typeof dialog.showSaveDialog;
			dialog.showOpenDialog = (async () => ({
				canceled: false,
				filePaths: [target],
			})) as typeof dialog.showOpenDialog;
		}, bundlePath);
		await studio.getByRole("button", { name: "Apply this version", exact: true }).click();
		await expect(studio.getByRole("status")).toHaveText("Operation completed.");
		expect((await plugins()).some(plugin => plugin.name === "quick-brief" && plugin.enabled)).toBe(true);
		expect(
			(await commands()).some(command => command.name === "quick-brief:quick-brief" && command.source === "file"),
		).toBe(true);
		await studio.getByRole("button", { name: "Export package", exact: true }).click();
		await expect
			.poll(async () =>
				fs
					.readFile(bundlePath, "utf8")
					.then(text => JSON.parse(text).format)
					.catch(() => null),
			)
			.toBe("wisa-plugin");
		const exported = JSON.parse(await fs.readFile(bundlePath, "utf8"));
		expect(exported.files["commands/quick-brief.md"]).toContain("checks actually run");
		expect(Object.keys(exported).sort()).toEqual(["files", "format", "id", "version"]);

		// Community import remains inert until Apply; its extension only adds a native notification command.
		await fs.writeFile(
			bundlePath,
			JSON.stringify({
				format: "wisa-plugin",
				version: 1,
				id: "studio-native-demo",
				files: {
					".claude-plugin/plugin.json": JSON.stringify({
						name: "studio-native-demo",
						version: "1.0.0",
						description: "A native command built in Plugin Studio",
					}),
					"package.json": JSON.stringify({
						name: "studio-native-demo",
						version: "1.0.0",
						omp: { extensions: ["./extension.ts"] },
					}),
					"extension.ts":
						'export default function(api) { api.registerCommand("studio-hello", { description: "Plugin Studio native command", handler: async (_args, ctx) => { ctx.ui.notify("Plugin Studio native extension is active", "info"); } }); }\n',
				},
			}),
		);
		await studio.getByRole("button", { name: "Import package", exact: true }).click();
		await expect(studio.getByRole("heading", { name: "studio-native-demo", exact: true })).toBeVisible();
		expect((await plugins()).some(plugin => plugin.name === "studio-native-demo")).toBe(false);
		await studio.getByRole("combobox", { name: "Source file", exact: true }).selectOption("extension.ts");
		await expect(studio.locator("pre")).toContainText("registerCommand");
		await studio.getByRole("button", { name: "Apply this version", exact: true }).click();
		await expect(studio.getByRole("button", { name: "Apply this version", exact: true })).toBeEnabled();
		await expect
			.poll(async () =>
				(await commands()).some(command => command.name === "studio-hello" && command.source === "extension"),
			)
			.toBe(true);
		await studio.getByRole("button", { name: "Close", exact: true }).click();
		await composer.fill("/studio-hello");
		await page.getByRole("button", { name: "Send (Enter)", exact: true }).click();
		await expect(page.getByText("Plugin Studio native extension is active", { exact: true })).toBeVisible();
		expect(await tools()).not.toContain("customize_agent_pack");
		await composer.fill("/customize-agent-pack on");
		await page.getByRole("button", { name: "Send (Enter)", exact: true }).click();
		await expect(studio).toBeVisible();
		expect(await tools()).toContain("customize_agent_pack");
		await page.screenshot({ path: "test-results/plugin-studio-native.png" });
		await studio.getByRole("button", { name: "Close", exact: true }).click();
		await composer.fill("/customize-agent-pack off");
		await page.getByRole("button", { name: "Send (Enter)", exact: true }).click();
		await expect.poll(tools).not.toContain("customize_agent_pack");
		expect((await plugins()).some(plugin => plugin.name === "studio-native-demo" && plugin.enabled)).toBe(true);
		expect(errors).toEqual([]);
	} finally {
		if (app.process().exitCode === null) {
			const exited = once(app.process(), "exit");
			await app.evaluate(({ app }) => app.quit());
			await exited;
		}
		await fs.rm(profile, { recursive: true, force: true });
	}
});
