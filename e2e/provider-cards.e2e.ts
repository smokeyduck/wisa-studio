import { once } from "node:events";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron } from "playwright";
import { vi } from "../src/renderer/locales/vi";
import { DEFAULT_CATALOGS } from "../src/shared/agent-pack-catalogs";
import { appProfilePaths } from "../src/shared/profile-paths";
import type { ProvidersResult } from "../src/shared/rpc-types";

const customId = "mcp-model-gateway";
const mcpIds = ["mcp_oauth:profile:default:https://docs.example/mcp", "mcp_oauth_legacy"];

test("provider cards hide MCP OAuth entries and delete custom providers only after confirmation", async () => {
	const profile = await mkdtemp(join(tmpdir(), "wisa-provider-cards-"));
	const { agentDir, userData } = appProfilePaths(profile, false);
	const project = join(profile, "project");
	const modelsFile = join(agentDir, "models.yml");
	let app: ElectronApplication | undefined;
	try {
		await Promise.all([mkdir(agentDir, { recursive: true }), mkdir(userData, { recursive: true }), mkdir(project)]);
		await Promise.all([
			writeFile(
				join(userData, "prefs.json"),
				JSON.stringify({
					language: "vi",
					firstRunComplete: true,
					pluginCatalogsOffered: DEFAULT_CATALOGS.map(({ source }) => source),
					onboarding: { tutorialCompleted: { v1: true } },
				}),
			),
			writeFile(
				modelsFile,
				`providers:\n  ${customId}:\n    baseUrl: http://127.0.0.1:1/v1\n    api: openai-completions\n    auth: none\n    models:\n      - id: private-model\n`,
			),
		]);
		const env = {
			...process.env,
			WISA_PROFILE_ROOT: profile,
			OMP_SIDECAR: "source",
			OMP_SIDECAR_CLI: resolve("e2e/sidecar-fixture.ts"),
			OMP_BUNDLED_OMP: resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
			OMP_GUI_TEST_PROVIDER_CARDS: modelsFile,
		};
		for (const key of ["ELECTRON_RUN_AS_NODE", "ELECTRON_RENDERER_URL"]) Reflect.deleteProperty(env, key);
		app = await electron.launch({ args: [resolve("."), project], env });
		const page = await app.firstWindow();
		await (await app.browserWindow(page)).evaluate(window => window.setContentSize(1280, 976));
		await expect.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status).toBe("ready");
		await page.getByRole("button", { name: vi["titlebar.commands"], exact: true }).click();
		const search = page.getByRole("dialog", { name: vi["palette.searchLabel"], exact: true }).getByRole("textbox");
		await search.fill("providers");
		await search.press("Enter");
		await expect(page.getByRole("heading", { name: vi["providers.title"], exact: true })).toBeVisible();

		const card = (id: string) => page.locator(`[data-tour=providers] [data-provider="${id}"]`);
		const deleteLabel = vi["providerCfg.list.delete"];
		const remove = card(customId).getByRole("button", { name: deleteLabel, exact: true });
		const models = () => page.evaluate(async () => (await window.omp.models.listProviders()).map(p => p.id));
		const reportedIds = () =>
			page.evaluate(async () => {
				const response = await window.omp.rpc.getProviders();
				if (!response.success) throw new Error(response.error);
				const data = response.data as ProvidersResult;
				return data.providers.map(provider => provider.id);
			});
		await expect(remove).toBeVisible();
		await expect(card("openai-codex")).toBeVisible();
		await expect(card("openai-codex").getByRole("button", { name: deleteLabel, exact: true })).toHaveCount(0);
		expect(await reportedIds()).toEqual(expect.arrayContaining(mcpIds));
		for (const id of mcpIds) await expect(card(id)).toHaveCount(0);

		const dialog = page.getByRole("dialog", { name: vi["providerCfg.delete.title"], exact: true });
		const cancel = dialog.getByRole("button", { name: vi["providerCfg.delete.cancel"], exact: true });
		await remove.click();
		await expect(dialog).toBeVisible();
		await expect(dialog).toContainText(customId);
		await cancel.click();
		await expect(dialog).toBeHidden();
		expect(await models()).toContain(customId);
		await expect(remove).toBeVisible();

		await remove.click();
		await dialog.getByRole("button", { name: vi["providerCfg.delete.confirm"], exact: true }).click();
		await expect(card(customId)).toHaveCount(0);
		expect(await models()).not.toContain(customId);
		expect(await reportedIds()).toEqual(expect.arrayContaining(mcpIds));
		await expect(card("openai-codex")).toBeVisible();
	} finally {
		if (app?.process().exitCode === null) {
			const exited = once(app.process(), "exit", { signal: AbortSignal.timeout(15_000) });
			await app.evaluate(({ app }) => app.exit(0));
			await exited;
		}
		await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
	}
});
