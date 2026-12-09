import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron } from "playwright";
import { appProfilePaths } from "../src/shared/profile-paths";

test("New session opens without a project and the picker stays responsive with hundreds of projects", async () => {
	const profile = await fs.mkdtemp(path.join(await fs.realpath(os.tmpdir()), "wisa-workspace-picker-"));
	const { userData } = appProfilePaths(profile, false);
	const projects = Array.from({ length: 600 }, (_, i) => path.join(profile, `project-${String(i).padStart(3, "0")}`));
	const first = projects[0];
	const last = projects[projects.length - 1];
	const added = path.join(profile, "new-project");
	await Promise.all([fs.mkdir(userData, { recursive: true }), fs.mkdir(first), fs.mkdir(last), fs.mkdir(added)]);
	await fs.writeFile(
		path.join(userData, "prefs.json"),
		JSON.stringify({
			language: "en",
			firstRunComplete: true,
			sidebar: { registeredWorkspaces: projects },
		}),
	);
	const env: Record<string, string> = {
		WISA_PROFILE_ROOT: profile,
		OMP_SIDECAR: "source",
		OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
		OMP_BUNDLED_OMP: path.resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
	};
	for (const [key, value] of Object.entries(process.env)) {
		if (value !== undefined && !/^(?:OMP_|PI_|WISA_|ELECTRON_RUN_AS_NODE$)/i.test(key)) env[key] = value;
	}
	const app = await electron.launch({ args: [path.resolve("out/main/index.js"), first], env });
	try {
		const page = await app.firstWindow();
		const win = await app.browserWindow(page);
		await win.evaluate(window => window.setContentSize(1280, 976));
		const newSession = page.getByRole("button", { name: "New session", exact: true });
		await expect.poll(() => page.evaluate(() => window.omp.rpc.getState())).toMatchObject({ success: true });
		await newSession.click();
		const trigger = page.locator("[data-start-workspace-picker]");
		const dialog = page.getByRole("dialog", { name: "Workspaces" });
		await expect(trigger).toHaveText("Work");
		await expect(dialog).toHaveCount(0);
		await page.screenshot({ path: "test-results/wisa-new-session-1280x976.png", animations: "disabled" });
		// Two rAFs include the first paint opportunity rather than just the React commit.
		const samples: { ms: number; mounted: number; backdrop: string }[] = [];
		for (let i = 0; i < 5; i++) {
			await trigger.evaluate(button => {
				delete button.dataset.openSample;
				button.addEventListener(
					"click",
					() => {
						const start = performance.now();
						const observer = new MutationObserver(() => {
							const panel = document.querySelector('.omp-dialog-panel[role="dialog"]');
							if (!panel?.querySelector(".omp-pressable")) return;
							observer.disconnect();
							requestAnimationFrame(() => {
								requestAnimationFrame(() => {
									button.dataset.openSample = JSON.stringify({
										ms: performance.now() - start,
										mounted: panel.querySelectorAll(".omp-pressable").length - 1,
										backdrop: getComputedStyle(panel).backdropFilter,
									});
								});
							});
						});
						observer.observe(document.body, { childList: true, subtree: true });
					},
					{ once: true, capture: true },
				);
			});
			await trigger.click();
			await expect(trigger).toHaveAttribute("data-open-sample", /.+/);
			samples.push(JSON.parse((await trigger.getAttribute("data-open-sample"))!));
			if (i < 4) {
				await page.keyboard.press("Escape");
				await expect(dialog).toHaveCount(0);
			}
		}
		const gpu = await app.evaluate(({ app }) => app.getGPUFeatureStatus().gpu_compositing);
		await test.info().attach("workspace-picker-measurements", {
			body: JSON.stringify({ gpu, samples }),
			contentType: "application/json",
		});
		expect(Math.max(...samples.map(sample => sample.mounted))).toBeLessThan(40);
		if (process.platform === "win32") expect(samples.every(sample => sample.backdrop === "none")).toBe(true);

		const list = dialog.getByRole("listbox");
		const close = dialog.getByRole("button", { name: "Close", exact: true });
		const add = dialog.getByRole("button", { name: "Add project…", exact: true });
		await expect(close).toBeFocused();
		await page.keyboard.press("Tab");
		await expect(add).toBeFocused();
		await page.keyboard.press("Tab");
		await expect(list).toBeFocused();
		await page.keyboard.press("Tab");
		await expect(close).toBeFocused();
		await page.keyboard.press("Shift+Tab");
		await expect(list).toBeFocused();
		await list.hover();
		await page.mouse.wheel(0, 100_000);
		await expect(list.getByRole("option", { name: /^project-599/ })).toBeInViewport();
		await page.keyboard.press("End");
		const finalOption = list.getByRole("option", { name: /^project-599/ });
		await expect(finalOption).toBeInViewport();
		await expect(list).toHaveAttribute("aria-activedescendant", (await finalOption.getAttribute("id")) ?? "missing");
		await page.keyboard.press("Home");
		await expect(list.getByRole("option", { name: /^project-000/ })).toBeInViewport();
		await page.keyboard.press("End");
		const selectedAt = performance.now();
		await page.keyboard.press("Enter");
		await expect(dialog).toHaveCount(0);
		await expect
			.poll(() => page.evaluate(() => window.omp.rpc.getState()))
			.toMatchObject({ success: true, data: { cwd: last } });
		await expect.poll(() => page.evaluate(async () => (await window.omp.tabs.list()).length)).toBe(2);
		await test.info().attach("workspace-ready-timing", {
			body: JSON.stringify({ selectToWorkspaceReadyMs: Math.round(performance.now() - selectedAt) }),
			contentType: "application/json",
		});
		await newSession.click();
		await expect(trigger).toHaveText("Work");
		await trigger.click();
		await app.evaluate(({ dialog }, folder) => {
			dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] });
		}, added);
		await add.click();
		await expect(dialog).toHaveCount(0);
		await expect(page.locator("[data-workspace-drop-zone] .omp-sidebar-title").first()).toHaveText("new-project");
		await expect
			.poll(() => page.evaluate(() => window.omp.prefs.get("sidebar")))
			.toMatchObject({
				workspaceOrder: [added],
			});
	} finally {
		await Promise.all([
			app.waitForEvent("close", { timeout: 10_000 }),
			app.evaluate(({ app }) => app.exit(0)).catch(() => {}),
		]);
		await fs.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
	}
});
