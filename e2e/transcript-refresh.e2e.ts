import { once } from "node:events";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron } from "playwright";
import { appProfilePaths } from "../src/shared/profile-paths";

test("Force reload restores a live assistant stream and its settled transcript without duplicate cards", async () => {
	const profile = await fs.mkdtemp(path.join(await fs.realpath(os.tmpdir()), "wisa-transcript-refresh-"));
	const desktop = appProfilePaths(profile, false).userData;
	const project = path.join(profile, "project");
	await Promise.all([fs.mkdir(desktop, { recursive: true }), fs.mkdir(project)]);
	await fs.writeFile(path.join(desktop, "prefs.json"), JSON.stringify({ language: "en", firstRunComplete: true }));
	const env: Record<string, string> = {
		WISA_PROFILE_ROOT: profile,
		OMP_SIDECAR: "source",
		OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
		OMP_BUNDLED_OMP: path.resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
		OMP_GUI_TEST_HISTORY: "2",
	};
	for (const [key, value] of Object.entries(process.env)) {
		if (value !== undefined && !/^(?:OMP_|PI_|WISA_|ELECTRON_RUN_AS_NODE$)/i.test(key)) env[key] = value;
	}
	const app = await electron.launch({ args: [path.resolve("."), project], env });
	try {
		const mainWindow = (page: { url: () => string }) => page.url().includes("/out/renderer/index.html");
		await expect.poll(() => app.windows().some(mainWindow)).toBe(true);
		const page = app.windows().find(mainWindow)!;
		const forceReload = () =>
			Promise.all([
				page.waitForEvent("domcontentloaded"),
				app.evaluate(({ BrowserWindow, Menu }) => {
					const items = Menu.getApplicationMenu()?.items.flatMap(item => item.submenu?.items ?? []);
					const reload = items?.find(item => item.accelerator === "CmdOrCtrl+Shift+R");
					const win = BrowserWindow.getAllWindows().find(item =>
						item.webContents.getURL().includes("/out/renderer/index.html"),
					);
					if (!reload || !win) throw new Error("Force reload menu item or main window not found");
					reload.click(reload, win, {});
				}),
			]);
		const priorAnswer = page.getByText("History answer 1. This is a bounded local performance fixture.", {
			exact: true,
		});
		const prefix = page.getByText("Streaming text before reload.", { exact: true });
		const wholeText = "Streaming text before reload. Streaming text after reload.";
		const whole = page.getByText(wholeText, { exact: true });
		const settledAnswer = page.locator('[data-transcript-kind="message"]').getByText(wholeText, { exact: true });
		const parkedCard = page.locator('[data-transcript-kind="subagent"]');
		await expect(priorAnswer).toBeVisible();
		const sessionId = await page.evaluate(async () => {
			const response = await window.omp.rpc.getState();
			const state = response.success ? response.data : undefined;
			if (!state || typeof state !== "object" || !("sessionId" in state) || typeof state.sessionId !== "string") {
				throw new Error("Core did not report the active session id");
			}
			return state.sessionId;
		});
		expect((await page.evaluate(() => window.omp.rpc.prompt("fixture refresh"))).success).toBe(true);
		await expect(prefix).toBeVisible();

		await forceReload();
		await expect(prefix).toBeVisible();
		await expect(priorAnswer).toBeVisible();
		await expect(parkedCard).toHaveCount(1);
		await expect(page.getByText("Old worker outside the transcript", { exact: true })).toHaveCount(0);
		await expect(page.getByText("Old worker without a spawn time", { exact: true })).toHaveCount(0);
		expect((await page.evaluate(() => window.omp.rpc.bash("fixture:refresh:append"))).success).toBe(true);
		await expect(whole).toBeVisible();

		expect((await page.evaluate(() => window.omp.rpc.bash("fixture:refresh:settle"))).success).toBe(true);
		await expect(settledAnswer).toBeVisible();
		await forceReload();
		await expect(settledAnswer).toBeVisible();
		await expect(whole).toHaveCount(1);
		await expect(priorAnswer).toBeVisible();
		await expect(parkedCard).toHaveCount(1);
		await expect
			.poll(async () => (await page.evaluate(() => window.omp.rpc.getState())).data)
			.toMatchObject({ sessionId, isStreaming: false });
	} finally {
		const closed = once(app.process(), "exit");
		await app.evaluate(({ app }) => app.exit(0));
		await closed;
		await fs.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
	}
});
