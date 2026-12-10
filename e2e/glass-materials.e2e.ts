import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron } from "playwright";
import { appProfilePaths } from "../src/shared/profile-paths";

for (const theme of ["light", "dark"] as const) {
	test(`live liquid glass keeps controls usable in ${theme}`, async () => {
		const profile = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-glass-"));
		const { userData } = appProfilePaths(profile, false);
		await fs.mkdir(userData, { recursive: true });
		await fs.writeFile(
			path.join(userData, "prefs.json"),
			JSON.stringify({ language: "en", firstRunComplete: true, theme, themeName: theme }),
		);
		const env: Record<string, string> = {};
		for (const [key, value] of Object.entries(process.env)) {
			if (value !== undefined && !/^(OMP_|PI_|WISA_)/.test(key) && key !== "ELECTRON_RUN_AS_NODE") env[key] = value;
		}
		Object.assign(env, {
			WISA_PROFILE_ROOT: profile,
			OMP_SIDECAR: "source",
			OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
			OMP_BUNDLED_OMP: path.resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
		});
		const app = await electron.launch({ args: [path.resolve("out/main/index.js")], env });
		try {
			const page = await app.firstWindow();
			const errors: string[] = [];
			page.on("pageerror", error => errors.push(error.stack ?? error.message));
			await (await app.browserWindow(page)).evaluate(win => win.setContentSize(1280, 976));
			await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
			const composer = page.locator(".omp-composer-box");
			const optical = composer.locator(":scope > .wisa-liquid-layer");
			const lens = optical.locator("[data-liquid-glass]");
			await expect(lens).toHaveCSS("backdrop-filter", /url\(/);
			await expect(lens.locator("feDisplacementMap")).toHaveCount(1);
			await expect(optical).toHaveCSS("pointer-events", "none");
			const sidebar = page.locator(".omp-session-sidebar");
			const sidebarLens = sidebar.locator("[data-liquid-glass]");
			await expect(sidebarLens).toHaveCount(1);
			await expect(sidebarLens).toHaveCSS("backdrop-filter", /url\(/);
			await expect(sidebar.getByRole("button", { name: "New session", exact: true })).toHaveCSS(
				"border-radius",
				"999px",
			);
			const controls = page.locator("[data-session-controls-trigger]");
			await expect(controls).toHaveText("Session controls");
			await expect(controls.locator(".omp-composer-control-label")).toBeVisible();
			await controls.click();
			await expect(controls).toHaveAttribute("aria-expanded", "true");
			await controls.click();
			await expect(controls).toHaveAttribute("aria-expanded", "false");
			const workspacePicker = page.locator("[data-start-workspace-picker]");
			await expect(workspacePicker).toHaveCSS("border-radius", "999px");
			await expect(workspacePicker.locator("[data-liquid-glass]")).toHaveCSS("backdrop-filter", /url\(/);
			await workspacePicker.click();
			await expect(workspacePicker).toHaveAttribute("aria-expanded", "true");
			await page.keyboard.press("Escape");
			await expect(workspacePicker).toHaveAttribute("aria-expanded", "false");
			const editor = composer.locator("textarea");
			await editor.fill("Keep my draft through material changes");
			await expect(editor).toBeFocused();
			// A deterministic backdrop makes surface transparency inspectable.
			await page.evaluate(() => {
				const pane = document.querySelector<HTMLElement>(".omp-session-conversation");
				if (pane)
					pane.style.backgroundImage = "repeating-linear-gradient(35deg, #537fa0 0 22px, #d5ad81 22px 44px)";
			});
			await editor.blur();
			const refracted = await composer.screenshot({ animations: "disabled" });
			await lens.evaluate(node => {
				node.style.backdropFilter = "blur(3px) saturate(1.2)";
			});
			const frosted = await composer.screenshot({ animations: "disabled" });
			expect(refracted.equals(frosted), "refraction must change rendered pixels, not just CSS").toBe(false);
			await lens.evaluate(node => node.style.removeProperty("backdrop-filter"));
			// Moving the cursor over the glass must not paint a moving spotlight.
			await page.mouse.move(0, 0);
			const unhovered = await composer.screenshot({ animations: "disabled" });
			await composer.hover({ position: { x: 8, y: 8 } });
			const hovered = await composer.screenshot({ animations: "disabled" });
			expect(hovered.equals(unhovered), "hover must not add a light over the glass").toBe(true);
			await page.screenshot({ path: `test-results/liquid-glass-${theme}-composer.png` });
			await page.evaluate(() => {
				const sidebar = document.querySelector<HTMLElement>(".omp-session-sidebar");
				const backdrop = sidebar?.parentElement;
				if (backdrop)
					backdrop.style.backgroundImage = "repeating-linear-gradient(35deg, #537fa0 0 22px, #d5ad81 22px 44px)";
			});
			const sidebarRefracted = await sidebar.screenshot({ animations: "disabled" });
			await sidebarLens.evaluate(node => {
				node.style.backdropFilter = "blur(3px) saturate(1.2)";
			});
			const sidebarFrosted = await sidebar.screenshot({ animations: "disabled" });
			expect(sidebarRefracted.equals(sidebarFrosted), "sidebar refraction must change rendered pixels").toBe(false);
			await sidebarLens.evaluate(node => node.style.removeProperty("backdrop-filter"));
			await page.screenshot({ path: `test-results/liquid-glass-${theme}-sidebar.png` });
			await sidebar.evaluate(node => node.parentElement?.style.removeProperty("background-image"));
			await page.evaluate(() => {
				const pane = document.querySelector<HTMLElement>(".omp-session-conversation");
				pane?.style.removeProperty("background-image");
			});

			const openPalette = () => page.keyboard.press(process.platform === "darwin" ? "Meta+k" : "Control+k");
			const palette = page.getByRole("dialog", { name: "Search commands", exact: true });
			await openPalette();
			await expect(palette).toBeVisible();
			await page.keyboard.press("Escape");
			await openPalette();
			await expect(palette).toBeVisible();
			await expect(palette).toHaveAttribute("data-motion", "idle");
			await expect(palette).toHaveCSS("opacity", "1");
			await expect(palette.locator("[data-liquid-glass]")).toHaveCSS("backdrop-filter", /url\(/);
			await expect(optical.locator("[data-liquid-glass]")).toHaveCount(0);
			await expect(palette.getByRole("textbox", { name: "Search commands", exact: true })).toBeFocused();
			await page.screenshot({ path: `test-results/liquid-glass-${theme}-palette.png` });
			await page.keyboard.press("Escape");
			await expect(palette).toHaveCount(0);
			await expect(editor).toHaveValue("Keep my draft through material changes");

			// Preference changes during a transition must settle without leaving a ghost panel.
			await openPalette();
			await page.emulateMedia({ reducedMotion: "reduce" });
			await expect(palette).toHaveAttribute("data-motion", "idle");
			await page.keyboard.press("Escape");
			await expect(palette).toHaveCount(0);
			await openPalette();
			await expect(palette).toHaveCSS("transform", "none");
			await page.keyboard.press("Escape");
			await expect(palette).toHaveCount(0);
			await page.emulateMedia({ reducedMotion: "no-preference", forcedColors: "active" });
			await expect(page.locator("[data-liquid-glass]")).toHaveCount(0);
			await expect(editor).toBeEditable();
			await page.emulateMedia({ forcedColors: "none" });
			await expect(lens).toHaveCSS("backdrop-filter", /url\(/);
			const cdp = await page.context().newCDPSession(page);
			await cdp.send("Emulation.setEmulatedMedia", {
				features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
			});
			await expect(page.locator("[data-liquid-glass]")).toHaveCount(0);
			await expect(editor).toHaveValue("Keep my draft through material changes");
			await cdp.send("Emulation.setEmulatedMedia", { features: [] });
			await cdp.detach();
			await expect(lens).toHaveCSS("backdrop-filter", /url\(/);
			await page.getByRole("button", { name: "Settings", exact: true }).click();
			const settings = page.locator(".omp-settings-window");
			await expect(settings).toBeVisible();
			await expect(settings).toHaveCSS("backdrop-filter", "none");
			await expect(settings.locator("[data-liquid-glass]")).toHaveCSS("backdrop-filter", /url\(/);
			await expect(lens).toHaveCount(0);
			await page.screenshot({ path: `test-results/liquid-glass-${theme}-settings.png` });
			await settings.getByRole("button", { name: "Back to chat", exact: true }).click();
			await expect(settings).toHaveCount(0);
			await expect(editor).toHaveValue("Keep my draft through material changes");
			await (await app.browserWindow(page)).evaluate(win => win.setContentSize(800, 900));
			await expect(editor).toBeEditable();
			await expect(controls.locator(".omp-composer-control-label")).toBeVisible();
			expect(await controls.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
			await expect.poll(() => composer.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
			await page.screenshot({ path: `test-results/liquid-glass-${theme}-compact.png` });
			const metrics = await page.context().newCDPSession(page);
			await metrics.send("Performance.enable");
			const beforeIdle = await metrics.send("Performance.getMetrics");
			await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 750)));
			const afterIdle = await metrics.send("Performance.getMetrics");
			const frames = await page.evaluate(async () => {
				const pane = document.querySelector<HTMLElement>(".omp-session-conversation");
				if (!pane) throw new Error("Missing conversation backdrop");
				pane.style.backgroundImage = "repeating-linear-gradient(35deg, #537fa0 0 22px, #d5ad81 22px 44px)";
				const intervals: number[] = [];
				try {
					await new Promise<void>(resolve => {
						let last = 0;
						const tick = (time: number) => {
							if (last) intervals.push(time - last);
							last = time;
							pane.style.backgroundPositionX = `${intervals.length}px`;
							if (intervals.length < 60) requestAnimationFrame(tick);
							else resolve();
						};
						requestAnimationFrame(tick);
					});
				} finally {
					pane.style.removeProperty("background-image");
					pane.style.removeProperty("background-position-x");
				}
				intervals.sort((a, b) => a - b);
				return { medianMs: intervals[30], p95Ms: intervals[57], maxMs: intervals[59] };
			});
			const metric = (result: typeof beforeIdle, name: string) =>
				result.metrics.find(entry => entry.name === name)?.value ?? 0;
			const measurement = {
				theme,
				idleTaskMs: (metric(afterIdle, "TaskDuration") - metric(beforeIdle, "TaskDuration")) * 1000,
				idleWindowMs: (metric(afterIdle, "Timestamp") - metric(beforeIdle, "Timestamp")) * 1000,
				...frames,
			};
			console.log("LIQUID_GLASS_RENDER", JSON.stringify(measurement));
			await test.info().attach(`glass-render-${theme}`, {
				body: JSON.stringify(measurement),
				contentType: "application/json",
			});
			await metrics.detach();
			expect(errors).toEqual([]);
		} finally {
			await app.evaluate(({ app }) => app.exit(0));
			await fs.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
		}
	});
}
