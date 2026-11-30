import { once } from "node:events";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron } from "playwright";
import { COMMUNITY_THEMES } from "../src/shared/community-themes";
import { appProfilePaths } from "../src/shared/profile-paths";

async function stop(app: ElectronApplication): Promise<void> {
	const exited = once(app.process(), "exit");
	await app.evaluate(({ app }) => app.exit(0));
	await exited;
}

test("community originals decode offline, apply, pause, survive restart and leave cleanly", async () => {
	const profile = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-community-themes-"));
	const desktop = appProfilePaths(profile, false).userData;
	const project = path.join(profile, "project");
	await Promise.all([fs.mkdir(desktop, { recursive: true }), fs.mkdir(project)]);
	await fs.writeFile(
		path.join(desktop, "prefs.json"),
		JSON.stringify({ language: "en", firstRunComplete: true, themeName: "light", theme: "light" }),
	);
	const env = {
		...process.env,
		WISA_PROFILE_ROOT: profile,
		OMP_SIDECAR: "source",
		OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
		OMP_BUNDLED_OMP: path.resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
	};
	Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
	let app: ElectronApplication | undefined;
	const errors: string[] = [];
	try {
		app = await electron.launch({ args: [path.resolve("."), project], env });
		let page = await app.firstWindow();
		page.on("pageerror", error => errors.push(error.message));
		await page.route("https://**/*", route => route.abort());
		await page.setViewportSize({ width: 1280, height: 900 });
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.getByRole("button", { name: "Choose theme", exact: true }).click();
		let dialog = page.getByRole("dialog", { name: "Choose theme", exact: true });
		await dialog.getByRole("tab", { name: /^Community/ }).click();
		const cards = dialog.locator('[data-theme-choice^="community:"]');
		const bundled = COMMUNITY_THEMES.filter(theme => !theme.downloadUrl);
		await expect(cards).toHaveCount(Math.min(6, COMMUNITY_THEMES.length));
		await expect(dialog.getByRole("button", { name: "Original source", exact: true })).toHaveCount(0);
		await expect(dialog.getByRole("button", { name: "Public domain", exact: true })).toHaveCount(0);
		for (const [index, theme] of COMMUNITY_THEMES.entries()) {
			if (index > 0 && index % 6 === 0) {
				await dialog.getByRole("button", { name: "Next page", exact: true }).click();
			}
			const card = dialog.getByRole("button", { name: theme.name, exact: true });
			await card.scrollIntoViewIfNeeded();
			if (theme.downloadUrl) {
				await expect(card).toContainText("Download on apply");
				await expect(card.locator("video")).not.toHaveAttribute("src");
				continue;
			}
			await expect
				.poll(() => card.locator("video").evaluate(video => (video as HTMLVideoElement).readyState))
				.toBeGreaterThanOrEqual(2);
			expect(await card.locator("video").evaluate(video => (video as HTMLVideoElement).videoWidth)).toBeGreaterThan(
				0,
			);
		}
		while (await dialog.getByRole("button", { name: "Previous page", exact: true }).isEnabled()) {
			await dialog.getByRole("button", { name: "Previous page", exact: true }).click();
		}
		const baseline = await page.locator("html").evaluate(node => ({
			background: node.style.getPropertyValue("--omp-bg-primary"),
			accent: node.style.getPropertyValue("--omp-accent"),
			sidebar: node.style.getPropertyValue("--omp-sidebar-bg"),
		}));
		const chosen = bundled[0];
		const first = dialog.getByRole("button", { name: chosen.name, exact: true });
		await first.hover();
		await expect.poll(() => first.locator("video").evaluate(video => (video as HTMLVideoElement).paused)).toBe(false);
		await expect
			.poll(() =>
				cards
					.locator("video")
					.evaluateAll(videos => videos.filter(video => !(video as HTMLVideoElement).paused).length),
			)
			.toBe(1);
		await page.screenshot({ path: "test-results/community-themes-gallery.png" });
		await first.press("Enter");
		await expect(dialog).toHaveCount(0);
		await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
		await expect
			.poll(() => page.evaluate(() => window.omp.wallpaper.get()))
			.toMatchObject({
				kind: "video",
				communityThemeId: chosen.id,
			});
		await expect.poll(() => page.evaluate(() => window.omp.prefs.get("themeName"))).toBe(`community:${chosen.id}`);
		const applied = await page.locator("html").evaluate(node => ({
			background: node.style.getPropertyValue("--omp-bg-primary"),
			accent: node.style.getPropertyValue("--omp-accent"),
			sidebar: node.style.getPropertyValue("--omp-sidebar-bg"),
		}));
		expect(applied.background).not.toBe(baseline.background);
		expect(applied.accent).not.toBe(baseline.accent);
		expect(applied.sidebar).not.toBe(baseline.sidebar);
		let video = page.locator(".omp-wallpaper-layer video");
		await expect(video).toBeVisible();
		await expect.poll(() => video.evaluate(node => (node as HTMLVideoElement).currentTime)).toBeGreaterThan(0.1);
		expect(
			await video.evaluate(node => {
				const media = node as HTMLVideoElement;
				return { muted: media.muted, loop: media.loop };
			}),
		).toEqual({ muted: true, loop: true });
		await page.screenshot({ path: "test-results/community-themes-applied.png" });
		await stop(app);
		app = undefined;

		app = await electron.launch({ args: [path.resolve("."), project], env });
		page = await app.firstWindow();
		page.on("pageerror", error => errors.push(error.message));
		await page.setViewportSize({ width: 1280, height: 900 });
		await page.emulateMedia({ reducedMotion: "reduce" });
		video = page.locator(".omp-wallpaper-layer video");
		await expect(video).toBeVisible();
		await expect.poll(() => video.evaluate(node => (node as HTMLVideoElement).paused)).toBe(true);
		expect(
			await page.locator("html").evaluate(node => ({
				background: node.style.getPropertyValue("--omp-bg-primary"),
				accent: node.style.getPropertyValue("--omp-accent"),
				sidebar: node.style.getPropertyValue("--omp-sidebar-bg"),
			})),
		).toEqual(applied);
		await page.getByRole("button", { name: "Choose theme", exact: true }).click();
		dialog = page.getByRole("dialog", { name: "Choose theme", exact: true });
		await expect(dialog.getByRole("tab", { name: /^Community/ })).toHaveAttribute("aria-selected", "true");
		await expect(dialog.getByRole("button", { name: chosen.name, exact: true })).toHaveAttribute(
			"aria-pressed",
			"true",
		);
		await page.keyboard.press("Escape");
		await page.locator(".omp-wallpaper-control").hover();
		await page.getByRole("button", { name: "Play background video", exact: true }).click();
		await expect.poll(() => video.evaluate(node => (node as HTMLVideoElement).paused)).toBe(false);
		await page.getByRole("button", { name: "Pause background video", exact: true }).click();
		await expect.poll(() => video.evaluate(node => (node as HTMLVideoElement).paused)).toBe(true);
		await page.getByRole("button", { name: "Choose theme", exact: true }).click();
		const lightCommunity = COMMUNITY_THEMES.find(theme => theme.id === "indigo-drop")!;
		await dialog.getByRole("textbox", { name: "Search themes…", exact: true }).fill(lightCommunity.name);
		await dialog.getByRole("button", { name: lightCommunity.name, exact: true }).click();
		await expect(dialog).toHaveCount(0);
		await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
		await expect
			.poll(() => page.locator("html").evaluate(node => node.style.getPropertyValue("--omp-bg-primary")))
			.toBe(lightCommunity.palette.background);
		await expect
			.poll(() => page.evaluate(() => window.omp.wallpaper.get()))
			.toMatchObject({ communityThemeId: lightCommunity.id });
		await page.getByRole("button", { name: "Choose theme", exact: true }).click();
		await dialog.getByRole("tab", { name: /^Light/ }).click();
		await dialog.getByRole("button", { name: "WISA Light", exact: true }).click();
		await expect(dialog).toHaveCount(0);
		await expect(video).toHaveCount(0);
		await expect.poll(() => page.evaluate(() => window.omp.wallpaper.get())).toBeNull();
		await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
		expect(errors).toEqual([]);
	} finally {
		if (app) await stop(app);
		await fs.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
	}
});
