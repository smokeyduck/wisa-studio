import { once } from "node:events";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron } from "playwright";
import { appProfilePaths } from "../src/shared/profile-paths";

test("welcome visibility and all scene text can be edited from Choose theme and survive restart", async () => {
	const profile = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-welcome-"));
	const userData = appProfilePaths(profile, false).userData;
	const project = path.join(profile, "project");
	await Promise.all([fs.mkdir(userData, { recursive: true }), fs.mkdir(project)]);
	await fs.writeFile(path.join(userData, "prefs.json"), JSON.stringify({ language: "en", firstRunComplete: true }));
	const env = {
		...process.env,
		WISA_PROFILE_ROOT: profile,
		OMP_SIDECAR: "source",
		OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
		OMP_BUNDLED_OMP: path.resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
	};
	Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
	const mainWindow = (page: { url: () => string }) => page.url().includes("/out/renderer/index.html");
	let app = await electron.launch({ args: [path.resolve("."), project], env });
	const errors: string[] = [];
	try {
		await expect.poll(() => app.windows().some(mainWindow)).toBe(true);
		let page = app.windows().find(mainWindow)!;
		page.on("pageerror", error => errors.push(error.message));
		await page.setViewportSize({ width: 1280, height: 900 });
		await page.emulateMedia({ reducedMotion: "reduce" });
		await expect(page.locator(".omp-empty-canvas img")).toBeVisible();
		await expect(page.getByRole("heading", { name: "What should we build?", exact: true })).toBeVisible();
		await page.getByRole("button", { name: "Choose theme", exact: true }).click();
		let themes = page.getByRole("dialog", { name: "Choose theme", exact: true });
		const toggle = themes.getByRole("switch", { name: "Show welcome screen", exact: true });
		await expect(toggle).toHaveAttribute("aria-checked", "true");
		await page.screenshot({ path: "test-results/welcome-theme-controls.png" });
		await toggle.click();
		await expect(toggle).toHaveAttribute("aria-checked", "false");
		await expect(page.locator(".omp-empty-canvas")).toHaveCount(0);
		await themes.getByRole("button", { name: "Edit welcome content", exact: true }).click();
		const editor = page.getByRole("dialog", { name: "Edit welcome content", exact: true });
		for (const mode of ["code", "work", "chat"]) {
			await editor.getByRole("combobox", { name: "Mode", exact: true }).selectOption(mode);
			for (const scene of mode === "chat" ? ["constellation"] : ["constellation", "blueprint", "folio"]) {
				await editor.getByRole("combobox", { name: "Scene", exact: true }).selectOption(scene);
				await editor.getByRole("textbox", { name: "Title", exact: true }).fill(`${mode} ${scene} greeting`);
				await editor
					.getByRole("textbox", { name: "Description", exact: true })
					.fill(`${mode} ${scene} description`);
			}
		}
		await page.screenshot({ path: "test-results/welcome-content-editor.png" });
		await editor.getByRole("button", { name: "Save", exact: true }).click();
		await expect(editor).toHaveCount(0);
		await toggle.click();
		await expect(toggle).toHaveAttribute("aria-checked", "true");
		await themes.getByRole("button", { name: "Close", exact: true }).click();
		await expect(page.getByRole("heading", { name: "code constellation greeting", exact: true })).toBeVisible();
		await expect(page.getByText("code constellation description", { exact: true })).toBeVisible();
		await page.screenshot({ path: "test-results/welcome-customized.png" });
		await page.getByRole("button", { name: "Choose theme", exact: true }).click();
		await toggle.click();
		await expect(toggle).toHaveAttribute("aria-checked", "false");

		const exited = once(app.process(), "exit");
		await app.evaluate(({ app }) => app.exit(0));
		await exited;
		app = await electron.launch({ args: [path.resolve("."), project], env });
		await expect.poll(() => app.windows().some(mainWindow)).toBe(true);
		page = app.windows().find(mainWindow)!;
		page.on("pageerror", error => errors.push(error.message));
		await page.setViewportSize({ width: 1280, height: 900 });
		await page.emulateMedia({ reducedMotion: "reduce" });
		await expect(page.locator(".omp-composer-box textarea")).toBeVisible();
		await expect(page.locator(".omp-empty-canvas")).toHaveCount(0);
		await page.getByRole("button", { name: "Choose theme", exact: true }).click();
		themes = page.getByRole("dialog", { name: "Choose theme", exact: true });
		const restoredToggle = themes.getByRole("switch", { name: "Show welcome screen", exact: true });
		await expect(restoredToggle).toHaveAttribute("aria-checked", "false");
		await restoredToggle.click();
		await expect(restoredToggle).toHaveAttribute("aria-checked", "true");
		await themes.getByRole("button", { name: "Close", exact: true }).click();
		await expect(page.getByRole("heading", { name: "code constellation greeting", exact: true })).toBeVisible();
		await page.getByRole("button", { name: "Choose theme", exact: true }).click();
		await themes.getByRole("button", { name: "Edit welcome content", exact: true }).click();
		const restoredEditor = page.getByRole("dialog", { name: "Edit welcome content", exact: true });
		await restoredEditor.getByRole("button", { name: "Reset this scene's content", exact: true }).click();
		await expect(restoredEditor.getByRole("textbox", { name: "Title", exact: true })).toHaveValue(
			"What should we build?",
		);
		await restoredEditor.getByRole("button", { name: "Save", exact: true }).click();
		await expect(restoredEditor).toHaveCount(0);
		await themes.getByRole("button", { name: "Close", exact: true }).click();
		await expect(page.getByRole("heading", { name: "What should we build?", exact: true })).toBeVisible();
		const stored = await page.evaluate(() => window.omp.prefs.get("welcome"));
		expect(stored).toMatchObject({
			enabled: true,
			copies: {
				"code.blueprint": { title: "code blueprint greeting" },
				"work.folio": { title: "work folio greeting" },
				"chat.constellation": { title: "chat constellation greeting" },
			},
		});
		expect(errors).toEqual([]);
	} finally {
		if (app.process().exitCode === null) {
			const exited = once(app.process(), "exit");
			await app.evaluate(({ app }) => app.exit(0));
			await exited;
		}
		await fs.rm(profile, { recursive: true, force: true });
	}
});
