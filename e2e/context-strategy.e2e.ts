import { once } from "node:events";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron } from "playwright";
import { vi } from "../src/renderer/locales/vi";
import { DEFAULT_CATALOGS } from "../src/shared/agent-pack-catalogs";
import { appProfilePaths } from "../src/shared/profile-paths";
import type { RpcCommand, RpcSessionState } from "../src/shared/rpc-types";

const threshold = "compaction.thresholdPercent";

test("Studio applies 80% and Core Auto after resetting a provider session", async () => {
	const profile = await realpath(await mkdtemp(join(tmpdir(), "wisa-context-strategy-")));
	const { agentDir, userData } = appProfilePaths(profile, false);
	const project = join(profile, "project");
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
			writeFile(join(agentDir, "config.yml"), "models:\n  offline: true\nstt:\n  enabled: false\n"),
			writeFile(
				join(agentDir, "models.yml"),
				"providers:\n  proof:\n    baseUrl: http://127.0.0.1:1/v1\n    api: openai-completions\n    apiKey: local-only\n    models:\n      - id: context-proof\n        contextWindow: 200000\n        maxTokens: 4096\n",
			),
		]);
		const env = {
			...process.env,
			WISA_PROFILE_ROOT: profile,
			OMP_BUNDLED_OMP: resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
		};
		for (const key of ["OMP_SIDECAR", "OMP_SIDECAR_CLI", "ELECTRON_RUN_AS_NODE", "ELECTRON_RENDERER_URL"]) {
			Reflect.deleteProperty(env, key);
		}
		app = await electron.launch({ args: [resolve("out/main/index.js"), project], env, timeout: 15_000 });
		const page = await app.firstWindow();
		const activeTab = () => page.evaluate(async () => (await window.omp.tabs.list()).find(tab => tab.active));
		await expect.poll(async () => (await activeTab())?.status).toBe("ready");
		const { tabId } = (await activeTab())!;
		const rpc = (command: RpcCommand) =>
			page.evaluate(({ tabId, command }) => window.omp.rpc.commandForTab(tabId, command), { tabId, command });
		expect(await rpc({ type: "set_model", provider: "proof", modelId: "context-proof" })).toMatchObject({
			success: true,
		});
		const state = await rpc({ type: "get_state" });
		expect(state.success).toBe(true);
		const { sessionId } = state.data as RpcSessionState;
		expect(await rpc({ type: "get_settings", paths: [threshold] })).toMatchObject({
			data: { values: { [threshold]: 20 } },
		});
		expect(await rpc({ type: "fresh" })).toMatchObject({ success: true });
		expect(await rpc({ type: "set_session_name", name: "Context threshold proof" })).toMatchObject({ success: true });
		await expect.poll(async () => (await activeTab())?.sessionId).toBe(sessionId);

		const trigger = page.getByRole("button", { name: vi["contextStrategy.title"], exact: true });
		await expect(trigger).toContainText("40.0k");
		await trigger.click();
		const dialog = page.getByRole("dialog", { name: vi["contextStrategy.title"], exact: true });
		await expect(dialog.getByText(/Tự động dùng 20%/)).toHaveCount(0);
		const initial = dialog.getByRole("radio", { name: "20%", exact: true });
		const later = dialog.getByRole("radio", { name: "80%", exact: true });
		const auto = dialog.getByRole("radio", { name: vi["contextStrategy.auto"], exact: true });
		await expect(initial).toBeChecked();
		await later.click();
		await expect(later).toBeChecked();
		await expect(trigger).toContainText("160.0k");
		expect(await rpc({ type: "get_settings", paths: [threshold] })).toMatchObject({
			data: { values: { [threshold]: 80 } },
		});
		await auto.click();
		await expect(auto).toBeChecked();
		await expect(trigger).toContainText("170.0k");
		expect(await rpc({ type: "get_settings", paths: [threshold] })).toMatchObject({
			data: { values: { [threshold]: -2 } },
		});
	} finally {
		if (app) {
			const exited = once(app.process(), "exit");
			await app.evaluate(({ app }) => app.exit(0));
			await exited;
		}
		await rm(profile, { recursive: true, force: true });
	}
});

test("Studio translates the fixed-context compaction warning in toasts and history", async () => {
	const profile = await realpath(await mkdtemp(join(tmpdir(), "wisa-compaction-warning-")));
	const { userData } = appProfilePaths(profile, false);
	const project = join(profile, "project");
	let app: ElectronApplication | undefined;
	try {
		await Promise.all([mkdir(userData, { recursive: true }), mkdir(project)]);
		await writeFile(join(userData, "prefs.json"), JSON.stringify({ language: "vi", firstRunComplete: true }));
		const env = {
			...process.env,
			WISA_PROFILE_ROOT: profile,
			OMP_SIDECAR: "source",
			OMP_SIDECAR_CLI: resolve("e2e/sidecar-fixture.ts"),
			OMP_BUNDLED_OMP: resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
		};
		for (const key of ["ELECTRON_RUN_AS_NODE", "ELECTRON_RENDERER_URL"]) Reflect.deleteProperty(env, key);
		app = await electron.launch({ args: [resolve("out/main/index.js"), project], env });
		const page = await app.firstWindow();
		await expect.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status).toBe("ready");
		const emit = (message: string) =>
			page.evaluate(value => window.omp.rpc.setSetting("fixture.compactionWarning", value), message);
		const raw =
			"Compaction cannot create headroom — pausing automatic maintenance. " +
			"The system prompt and always-sent tool schemas alone exceed the recovery band; " +
			"reduce fixed context or adjust compaction.modelThresholds.";
		expect(await emit(raw)).toMatchObject({ success: true });
		const toast = page
			.locator('[aria-live="polite"] [role="status"]')
			.filter({ hasText: "Đã tạm dừng nén tự động." });
		await expect(toast.getByText("Nén ngữ cảnh", { exact: true })).toBeVisible();
		await expect(toast).toContainText("compaction.modelThresholds");
		const history = page.locator('.omp-context-turn [role="status"]');
		await expect(history.filter({ hasText: "Đã tạm dừng nén tự động." })).toContainText("compaction.modelThresholds");
		await expect(page.getByText(raw, { exact: true })).toHaveCount(0);

		const unknown = "Unrecognized Core compaction warning";
		expect(await emit(unknown)).toMatchObject({ success: true });
		await expect(page.locator('[aria-live="polite"]').getByText(unknown, { exact: true })).toBeVisible();
		await expect(history.filter({ hasText: unknown })).toBeVisible();
	} finally {
		if (app) {
			const exited = once(app.process(), "exit", { signal: AbortSignal.timeout(15_000) });
			await app.evaluate(({ app }) => app.exit(0));
			await exited;
		}
		await rm(profile, { recursive: true, force: true });
	}
});
