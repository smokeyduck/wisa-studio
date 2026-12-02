import { once } from "node:events";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron } from "playwright";
import { appProfilePaths } from "../src/shared/profile-paths";

test("long model-role dropdowns flip upward and stay inside a short scrolling page", async () => {
	const profile = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-role-dropdown-"));
	const userData = appProfilePaths(profile, false).userData;
	const project = path.join(profile, "project");
	await Promise.all([fs.mkdir(userData, { recursive: true }), fs.mkdir(project)]);
	await fs.writeFile(
		path.join(userData, "prefs.json"),
		JSON.stringify({ language: "en", firstRunComplete: true, onboarding: { tutorialCompleted: { v1: true } } }),
	);
	const env = {
		...process.env,
		WISA_PROFILE_ROOT: profile,
		OMP_SIDECAR: "source",
		OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
		OMP_BUNDLED_OMP: path.resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
		OMP_GUI_TEST_DROPDOWNS: "1",
	};
	Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
	const app = await electron.launch({ args: [path.resolve("."), project], env });
	try {
		await expect.poll(() => app.windows().some(page => page.url().includes("/out/renderer/index.html"))).toBe(true);
		const page = app.windows().find(page => page.url().includes("/out/renderer/index.html"))!;
		const errors: string[] = [];
		page.on("pageerror", error => errors.push(error.message));
		await page.setViewportSize({ width: 1280, height: 900 });
		await page.emulateMedia({ reducedMotion: "reduce" });
		await expect(page.locator(".omp-composer-box textarea")).toBeVisible();
		await page.locator("[data-command-center-entry]").click();
		const palette = page.getByRole("dialog");
		await palette.getByRole("textbox").fill("Model Roles");
		await palette.locator('button[data-command-name="model-roles"]').click();
		await page.getByRole("button", { name: "Manual", exact: true }).click();
		const trigger = page.getByRole("button", { name: "Model for Default", exact: true });
		const picker = page.getByRole("listbox");
		const geometry = () =>
			trigger.evaluate(button => {
				const list = document.getElementById(button.getAttribute("aria-controls")!);
				const clip = button.closest(".omp-docked-page-content");
				if (!list || !clip) throw new Error("Open model dropdown or scrolling page missing");
				const anchor = button.getBoundingClientRect();
				const panel = list.getBoundingClientRect();
				const bounds = clip.getBoundingClientRect();
				return {
					anchorTop: anchor.top,
					anchorBottom: anchor.bottom,
					panelTop: panel.top,
					panelBottom: panel.bottom,
					panelHeight: panel.height,
					clipTop: Math.max(0, bounds.top),
					clipBottom: Math.min(window.innerHeight, bounds.bottom),
				};
			});
		const expectContained = async () => {
			await expect
				.poll(async () => {
					const box = await geometry();
					return box.panelTop >= box.clipTop + 7 && box.panelBottom <= box.clipBottom - 7 && box.panelHeight > 40;
				})
				.toBe(true);
		};
		await trigger.click();
		await expect(picker.getByRole("option")).toHaveCount(42);
		await expectContained();
		let box = await geometry();
		expect(box.panelTop).toBeGreaterThanOrEqual(box.anchorBottom + 3);
		await picker.getByRole("textbox").press("ArrowDown");
		await page.keyboard.press("End");
		await expect(picker.getByRole("option").last()).toBeFocused();
		await expect.poll(() => picker.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
		await page.keyboard.press("Escape");
		await expect(picker).toHaveCount(0);
		await expect(trigger).toBeFocused();

		await page.setViewportSize({ width: 1280, height: 320 });
		await trigger.click();
		await expectContained();
		box = await geometry();
		expect(box.panelBottom).toBeLessThanOrEqual(box.anchorTop - 3);
		await page.screenshot({ path: "test-results/model-role-dropdown-up.png" });
		await page.setViewportSize({ width: 1280, height: 300 });
		await expectContained();
		box = await geometry();
		expect(box.panelHeight).toBeLessThan(288);
		await page.screenshot({ path: "test-results/model-role-dropdown-short.png" });
		await picker.getByRole("textbox").fill("Local model 40");
		await expect(picker.getByRole("option", { name: /Local model 40/ })).toBeVisible();
		await expectContained();
		await page.getByText("General tasks", { exact: true }).click();
		await expect(picker).toHaveCount(0);
		expect(errors).toEqual([]);
	} finally {
		const exited = once(app.process(), "exit");
		await app.evaluate(({ app }) => app.exit(0));
		await exited;
		await fs.rm(profile, { recursive: true, force: true });
	}
});
