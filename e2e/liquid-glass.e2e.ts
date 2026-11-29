import { once } from "node:events";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron, type Locator, type Page } from "playwright";

async function expectRestingGlass(surface: Locator, theme: "dark" | "light") {
	await expect(surface).toBeVisible();
	await expect(surface).not.toHaveCSS("background-image", "none");
	await expect(surface).toHaveCSS("box-shadow", /inset/);
	if (theme === "light") {
		const edges = await surface.evaluate(node => {
			const style = getComputedStyle(node);
			const colors =
				`${style.backgroundImage} ${style.boxShadow}`.match(
					/(?:rgba?|hsla?|color|oklab|oklch|lab|lch)\([^()]+\)/g,
				) ?? [];
			const canvas = document.createElement("canvas");
			canvas.width = canvas.height = 1;
			const context = canvas.getContext("2d");
			if (!context) throw new Error("Canvas unavailable");
			return colors.map(color => {
				context.clearRect(0, 0, 1, 1);
				context.fillStyle = color;
				context.fillRect(0, 0, 1, 1);
				const [r, g, b, alpha] = context.getImageData(0, 0, 1, 1).data;
				return { lightness: (r + g + b) / 3, alpha: alpha / 255 };
			});
		});
		// Light mode needs a visible highlight AND a dark refractive edge,
		// not just a transparent white wash over the canvas.
		expect(edges.some(edge => edge.lightness >= 180 && edge.alpha >= 0.12)).toBe(true);
		expect(edges.some(edge => edge.lightness <= 120 && edge.alpha >= 0.08)).toBe(true);
	}
}

async function withGlassWorkspace(
	theme: "dark" | "light",
	run: (page: Page, app: ElectronApplication) => Promise<void>,
) {
	const profile = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-liquid-glass-"));
	const userData = path.join(profile, "appData", "wisa-studio-dev");
	const project = path.join(profile, "glass-project");
	const alternateProject = path.join(profile, "client-workspace");
	const sessions = path.join(profile, ".wisa-studio-dev", "agent", "sessions", "glass-project");
	await Promise.all([fs.mkdir(project), fs.mkdir(sessions, { recursive: true })]);
	await fs.writeFile(
		path.join(sessions, "glass-session.jsonl"),
		`${[
			{ type: "title", v: 1, title: "Glass sidebar session" },
			{ type: "session", version: 3, id: "glass-session", cwd: project, timestamp: new Date().toISOString() },
		]
			.map(entry => JSON.stringify(entry))
			.join("\n")}\n`,
	);
	for (const [id, title, cwd] of [
		["review", "Review workspace changes", project],
		["runs", "Inspect recent runs", project],
		["client", "Prepare release notes", alternateProject],
	] as const) {
		await fs.writeFile(
			path.join(sessions, `${id}.jsonl`),
			`${[
				{ type: "title", v: 1, title },
				{ type: "session", version: 3, id, cwd, timestamp: new Date().toISOString() },
			]
				.map(entry => JSON.stringify(entry))
				.join("\n")}\n`,
		);
	}
	await fs.mkdir(alternateProject);
	await fs.mkdir(userData, { recursive: true });
	await fs.writeFile(
		path.join(userData, "prefs.json"),
		JSON.stringify({
			language: "en",
			firstRunComplete: true,
			themeName: theme,
			theme,
			sidebar: { lane: "code", pinnedNav: ["memory"], registeredWorkspaces: [project, alternateProject] },
		}),
	);
	const env = {
		...process.env,
		WISA_PROFILE_ROOT: profile,
		OMP_SIDECAR: "source",
		OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
		OMP_BUNDLED_OMP: path.resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
	};
	Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
	const app = await electron.launch({ args: [path.resolve(".")], env });
	try {
		let mainPage: Page | undefined;
		await expect
			.poll(
				() => {
					mainPage = app.windows().find(candidate => {
						try {
							return new URL(candidate.url()).pathname.endsWith("/out/renderer/index.html");
						} catch {
							return false;
						}
					});
					return mainPage !== undefined;
				},
				{ timeout: 30_000 },
			)
			.toBe(true);
		if (!mainPage) throw new Error("Main Studio renderer did not open");
		const page = mainPage;
		await page.waitForFunction(() => window.omp?.sidecar != null);
		await expect.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status).toBe("ready");
		await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
		const mainWindow = await app.browserWindow(page);
		await mainWindow.evaluate(window => window.setContentSize(1280, 900));
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await run(page, app);
	} finally {
		const exited = once(app.process(), "exit");
		await app.evaluate(({ app }) => app.exit(0));
		await exited;
		await fs.rm(profile, { recursive: true, force: true });
	}
}

async function expectSidebarGlass(page: Page, theme: "dark" | "light") {
	await page.mouse.move(10, 10);
	const sidebar = page.locator(".omp-session-sidebar");
	const workspaceRow = sidebar.locator(".omp-sidebar-workspace-row").filter({ hasText: "glass-project" });
	const sessionRow = sidebar.locator(".omp-sidebar-session-row").filter({ hasText: "Glass sidebar session" });
	const projectsHeader = sidebar.locator(".omp-sidebar-projects-header");
	const addProject = projectsHeader.locator(".omp-sidebar-action").first();
	const wallpaper = page.locator(".omp-wallpaper-choose");
	const memoryGroup = sidebar
		.locator(".omp-sidebar-tool-group:not([data-sidebar-index-item])")
		.filter({ has: page.getByRole("button", { name: /^Memory(?:\s|$)/ }) });
	const sidebarSurfaces = [sidebar, workspaceRow, sessionRow, projectsHeader, addProject, wallpaper, memoryGroup];
	for (const surface of [wallpaper, memoryGroup]) await expectRestingGlass(surface, theme);
	await expect(sidebar).toBeVisible();
	await expect(sidebar).not.toHaveCSS("background-image", "none");
	for (const row of [workspaceRow, sessionRow]) {
		await expect(row).toHaveCSS("background-image", "none");
		await expect(row).toHaveCSS("backdrop-filter", "none");
	}
	const geometry = await sidebar.evaluate(node => {
		const rows = [...node.querySelectorAll(".omp-sidebar-workspace-row, .omp-sidebar-session-row")];
		return rows.every(row => {
			const bounds = row.getBoundingClientRect();
			const parent = node.getBoundingClientRect();
			return bounds.left >= parent.left && bounds.right <= parent.right && row.scrollWidth <= row.clientWidth;
		});
	});
	expect(geometry).toBe(true);
	const workspaceBounds = await workspaceRow.boundingBox();
	const sessionBounds = await sessionRow.boundingBox();
	if (!workspaceBounds || !sessionBounds) throw new Error("Missing sidebar hierarchy bounds");
	expect(sessionBounds.x - workspaceBounds.x).toBeGreaterThanOrEqual(24);
	expect(sessionBounds.width).toBeLessThan(workspaceBounds.width - 24);
	expect(sessionBounds.x + sessionBounds.width).toBeLessThan(workspaceBounds.x + workspaceBounds.width);
	await expect(memoryGroup.locator(":scope > button")).toHaveCount(2);
	await expect(memoryGroup.locator("button button")).toHaveCount(0);
	for (const button of await memoryGroup.locator(":scope > button").all()) {
		await expect(button).toHaveCSS("background-image", "none");
		await expect(button).toHaveCSS("box-shadow", "none");
	}
	const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
	await page.screenshot({
		path: `test-results/liquid-glass-${theme}-sidebar-rest-${viewport.width}x${viewport.height}.png`,
		scale: "css",
		animations: "disabled",
	});
	const restingRow = await sessionRow.evaluate(node => getComputedStyle(node).backgroundColor);
	await sessionRow.hover();
	await expect.poll(() => sessionRow.evaluate(node => getComputedStyle(node).backgroundColor)).not.toBe(restingRow);
	await expect(sessionRow).toHaveCSS("backdrop-filter", "none");
	await page.mouse.move(10, 10);
	await wallpaper.focus();
	await expect(wallpaper).toBeFocused();
	return { sidebarSurfaces, memoryGroup, wallpaper };
}

for (const theme of ["dark", "light"] as const) {
	test(`Liquid Glass remains readable and keyboard-accessible in ${theme} mode`, async () => {
		await withGlassWorkspace(theme, async (page, app) => {
			const mainWindow = await app.browserWindow(page);
			const errors: string[] = [];
			page.on("pageerror", error => errors.push(error.message));

			const composer = page.locator(".omp-composer-box");
			await expect(composer).toBeVisible();
			await expect(composer).not.toHaveCSS("backdrop-filter", "none");
			await expect(composer.locator('[aria-label^="Workspace:"]')).toHaveCount(0);
			await expect(composer.locator(".omp-composer-model svg[data-brand]")).toBeVisible();
			const reasoning = composer.getByTitle("Thinking: Medium - click to change", { exact: true });
			await reasoning.click();
			const reasoningPanel = page.getByRole("dialog", { name: "Reasoning", exact: true });
			const range = reasoningPanel.getByRole("slider", { name: "Reasoning", exact: true });
			await expect(range).toBeFocused();
			await expect(reasoningPanel).not.toHaveCSS("backdrop-filter", "none");
			await range.press("End");
			await expect(range).toHaveAttribute("aria-valuetext", "High");
			await expect(composer.getByTitle("Thinking: High - click to change", { exact: true })).toBeVisible();
			await expect(range).toBeEnabled();
			const track = await range.boundingBox();
			if (!track) throw new Error("Missing reasoning track");
			await page.mouse.move(track.x + track.width - 12, track.y + track.height / 2);
			await page.mouse.down();
			await page.mouse.move(track.x + 12, track.y + track.height / 2, { steps: 5 });
			await page.mouse.up();
			await expect(range).toHaveAttribute("aria-valuetext", "Low");
			await expect(composer.getByTitle("Thinking: Low - click to change", { exact: true })).toBeVisible();
			await page.screenshot({ path: `test-results/liquid-glass-${theme}-reasoning.png`, animations: "disabled" });
			await range.press("Escape");
			await expect(reasoningPanel).toHaveCount(0);
			// Measure the welcome group against the actual free transcript area,
			// not the window (the composer and chrome occupy their own space).
			for (const [width, height] of [
				[1280, 900],
				[1000, 720],
			] as const) {
				await mainWindow.evaluate((window, size) => window.setContentSize(size.width, size.height), {
					width,
					height,
				});
				const transcript = page.locator(".omp-transcript-scroll");
				await expect(transcript.locator(".omp-empty-content")).toBeVisible();
				await expect(transcript.locator(".omp-starter-card, .omp-starter-grid, .omp-card")).toHaveCount(0);
				await expect
					.poll(() =>
						transcript.evaluate(node => {
							const group = node.querySelector(".omp-empty-content");
							if (!group) return Number.POSITIVE_INFINITY;
							const area = node.getBoundingClientRect();
							const content = group.getBoundingClientRect();
							return Math.max(
								Math.abs(content.x + content.width / 2 - (area.x + area.width / 2)),
								Math.abs(content.y + content.height / 2 - (area.y + area.height / 2)),
							);
						}),
					)
					.toBeLessThanOrEqual(2);
				const geometry = await transcript.evaluate(node => ({
					width: node.clientWidth,
					scrollWidth: node.scrollWidth,
					height: node.clientHeight,
					scrollHeight: node.scrollHeight,
				}));
				expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.width + 1);
				expect(geometry.scrollHeight).toBeLessThanOrEqual(geometry.height + 1);
				const toolbar = page.locator(".omp-composer-toolbar");
				await expect
					.poll(() => toolbar.evaluate(node => node.scrollWidth - node.clientWidth))
					.toBeLessThanOrEqual(1);
				const transcriptBox = await transcript.boundingBox();
				const composerBox = await composer.boundingBox();
				expect(transcriptBox).not.toBeNull();
				expect(composerBox).not.toBeNull();
				if (transcriptBox && composerBox) {
					expect(transcriptBox.y + transcriptBox.height).toBeLessThanOrEqual(composerBox.y + 1);
				}
				await page.screenshot({
					path: `test-results/liquid-glass-${theme}-empty-${width}x${height}.png`,
					animations: "disabled",
				});
			}
			await mainWindow.evaluate(window => window.setContentSize(1280, 900));
			const contextStrategy = page.getByRole("button", {
				name: "Context strategy: what happens when this model's context fills",
				exact: true,
			});
			await expect(contextStrategy).toContainText("at 108.8k");
			await contextStrategy.click();
			const contextSettings = page.getByRole("dialog", {
				name: "Context strategy: what happens when this model's context fills",
				exact: true,
			});
			await expect(contextSettings).toBeVisible();
			await expect(contextSettings.getByRole("radio", { name: "Balanced", exact: false })).toBeChecked();
			await expect(contextSettings.getByRole("radio", { name: "Auto", exact: true })).toBeChecked();
			await contextSettings.getByRole("radio", { name: "80%", exact: true }).click();
			await expect(contextStrategy).toContainText("at 102.4k");
			await contextSettings.getByRole("radio", { name: "Auto", exact: true }).click();
			await expect(contextStrategy).toContainText("at 108.8k");
			const contextBox = await contextSettings.boundingBox();
			expect(contextBox).not.toBeNull();
			if (contextBox) {
				expect(contextBox.y).toBeGreaterThanOrEqual(12);
				expect(contextBox.y + contextBox.height).toBeLessThanOrEqual(900);
			}
			await page.screenshot({
				path: `test-results/liquid-glass-${theme}-context-strategy.png`,
				animations: "disabled",
			});
			await contextSettings
				.getByRole("button", { name: "All compaction settings", exact: true })
				.scrollIntoViewIfNeeded();
			await page.keyboard.press("Escape");
			await expect(contextSettings).toHaveCount(0);
			const draft = composer.locator("textarea");
			await draft.fill("Liquid Glass keyboard draft");
			await expect(draft).toBeFocused();
			await expect(draft).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
			await expect(page.getByRole("button", { name: "Send (Enter)", exact: true })).toBeEnabled();

			await page.getByRole("button", { name: "Right sidebar", exact: true }).click();
			await expect(page.locator(".omp-inspector")).toBeVisible();
			const frames = await page.evaluate(async () => {
				const intervals: number[] = [];
				let previous = await new Promise<number>(resolve => requestAnimationFrame(resolve));
				for (let i = 0; i < 24; i++) {
					const current = await new Promise<number>(resolve => requestAnimationFrame(resolve));
					intervals.push(current - previous);
					previous = current;
				}
				intervals.sort((a, b) => a - b);
				return { medianMs: intervals[12], p95Ms: intervals[22] };
			});
			console.log(`Liquid Glass ${theme} idle frame intervals: ${JSON.stringify(frames)}`);
			await page.screenshot({ path: `test-results/liquid-glass-${theme}-workspace.png`, animations: "disabled" });
			const { sidebarSurfaces, memoryGroup, wallpaper } = await expectSidebarGlass(page, theme);
			// The sidebar must react locally, not just inherit the canvas gradient.
			const navigation = page.getByRole("button", { name: /^Commands(?:\s|$)/ });
			await page.mouse.move(10, 10);
			await expect(navigation).not.toHaveCSS("background-image", "none");
			await expect(navigation).not.toHaveCSS("box-shadow", "none");
			const restingGlass = await navigation.evaluate(node => getComputedStyle(node).backgroundImage);
			await navigation.hover({ position: { x: 12, y: 8 } });
			await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => resolve())));
			await expect
				.poll(() => navigation.evaluate(node => getComputedStyle(node).backgroundImage))
				.not.toBe(restingGlass);
			const leftLight = await navigation.evaluate(node => getComputedStyle(node).backgroundImage);
			await navigation.hover({ position: { x: 150, y: 24 } });
			await expect
				.poll(() => navigation.evaluate(node => getComputedStyle(node).backgroundImage))
				.not.toBe(leftLight);
			await page.screenshot({ path: `test-results/liquid-glass-${theme}-navigation.png`, animations: "disabled" });
			await page.getByRole("button", { name: /^Commands(?:\s|$)/ }).click();
			const palette = page.getByRole("dialog", { name: "Search commands", exact: true });
			await expect(palette).toBeVisible();
			await expect(palette).not.toHaveCSS("backdrop-filter", "none");
			await expect(page.locator(".omp-dialog-overlay")).toHaveCSS("backdrop-filter", "none");
			const search = palette.getByRole("textbox", { name: "Search commands", exact: true });
			await expect(search).toBeFocused();
			await search.fill("theme");
			await page.screenshot({ path: `test-results/liquid-glass-${theme}-palette.png`, animations: "disabled" });
			await search.press("Escape");
			await expect(palette).toHaveCount(0);
			await expect(draft).toHaveValue("Liquid Glass keyboard draft");

			await navigation.click();
			await expect(palette).toBeVisible();
			await search.fill("Model Roles");
			await palette.locator('button[data-command-name="model-roles"]').click();
			const assignments = page.getByRole("region", { name: "Model Roles", exact: true });
			const ghost = assignments.getByRole("button", { name: "Refresh", exact: true });
			await ghost.hover();
			await page.mouse.down();
			await expect(ghost).toHaveCSS("scale", "0.975");
			await page.screenshot({ path: `test-results/liquid-glass-${theme}-pressed.png`, animations: "disabled" });
			await page.mouse.move(10, 10);
			await page.mouse.up();
			await ghost.focus();
			await expect(ghost).toBeFocused();
			await page.emulateMedia({ reducedMotion: "reduce" });
			await expect(ghost).toHaveCSS("scale", "none");
			await ghost.hover({ position: { x: 5, y: 5 } });
			await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => resolve())));
			const stationaryLight = await ghost.evaluate(node => getComputedStyle(node).backgroundImage);
			await ghost.hover({ position: { x: 40, y: 15 } });
			await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => resolve())));
			expect(await ghost.evaluate(node => getComputedStyle(node).backgroundImage)).toBe(stationaryLight);
			await assignments.getByRole("button", { name: "Back to chat", exact: true }).click();
			await expect(draft).toHaveValue("Liquid Glass keyboard draft");

			await page.getByRole("button", { name: "Settings", exact: true }).click();
			const settings = page.locator(".omp-settings-window");
			await expect(settings).toBeVisible();
			await expect(settings.locator(".settings-sidebar")).toBeVisible();
			const backToChat = settings.getByRole("button", { name: "Back to chat", exact: true });
			await expect(backToChat).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
			await expect(backToChat).not.toHaveCSS("background-image", "none");
			await expect(backToChat).not.toHaveCSS("box-shadow", "none");
			await expect
				.poll(() =>
					settings.locator(".settings-nav-item").evaluateAll(nodes => {
						const bounds = nodes.map(node => node.getBoundingClientRect());
						return Math.min(...bounds.slice(1).map((box, index) => box.top - bounds[index].bottom));
					}),
				)
				.toBeGreaterThanOrEqual(6);
			await expect(settings).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
			// Settings form sections are real shared material cards; the welcome
			// canvas deliberately no longer supplies interactive sample cards.
			const card = settings.locator(".settings-form-measure > section").first();
			await expect(card).toBeVisible();
			await card.hover({ position: { x: 20, y: 20 } });
			await expect(card).toHaveCSS("border-radius", "20px");
			await expect(card).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
			await page.screenshot({ path: `test-results/liquid-glass-${theme}-cards.png`, animations: "disabled" });
			await page.screenshot({ path: `test-results/liquid-glass-${theme}-settings.png`, animations: "disabled" });
			await settings.getByRole("button", { name: "Back to chat", exact: true }).click();
			await expect(settings).toHaveCount(0);
			await expect(draft).toHaveValue("Liquid Glass keyboard draft");

			const cdp = await page.context().newCDPSession(page);
			await cdp.send("Emulation.setEmulatedMedia", {
				features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
			});
			await expect(composer).toHaveCSS("backdrop-filter", "none");
			for (const surface of sidebarSurfaces) {
				await expect(surface).toHaveCSS("backdrop-filter", "none");
			}
			expect(
				await composer.evaluate(node => {
					const canvas = document.createElement("canvas");
					canvas.width = canvas.height = 1;
					const context = canvas.getContext("2d");
					if (!context) throw new Error("Canvas unavailable");
					context.fillStyle = getComputedStyle(node).backgroundColor;
					context.fillRect(0, 0, 1, 1);
					return context.getImageData(0, 0, 1, 1).data[3];
				}),
			).toBe(255);
			await page.screenshot({ path: `test-results/liquid-glass-${theme}-opaque.png`, animations: "disabled" });
			await cdp.send("Emulation.setEmulatedMedia", {
				features: [{ name: "forced-colors", value: "active" }],
			});
			await expect(composer).toHaveCSS("backdrop-filter", "none");
			for (const surface of sidebarSurfaces) {
				await expect(surface).toHaveCSS("backdrop-filter", "none");
				await expect(surface).toHaveCSS("background-image", "none");
			}
			await wallpaper.focus();
			await expect(wallpaper).toBeFocused();
			await page.screenshot({
				path: `test-results/liquid-glass-${theme}-forced-colors.png`,
				animations: "disabled",
			});
			await expect(draft).toBeEditable();
			await cdp.send("Emulation.setEmulatedMedia", { features: [] });
			await cdp.detach();
			await expect(composer).not.toHaveCSS("backdrop-filter", "none");
			const memory = memoryGroup.getByRole("button", { name: /^Memory(?:\s|$)/ });
			const unpin = memoryGroup.getByRole("button", { name: "Unpin: Memory", exact: true });
			await memory.focus();
			await expect(memory).toBeFocused();
			await page.keyboard.press("Tab");
			await expect(unpin).toBeFocused();
			await page.keyboard.press("Enter");
			await expect(memoryGroup).toHaveCount(0);
			await expect.poll(() => page.evaluate(() => window.omp.prefs.get("sidebar"))).toMatchObject({ pinnedNav: [] });
			// Unpin is its own action: it must not also navigate to Memory.
			await expect(composer).toBeVisible();
			await expect(draft).toHaveValue("Liquid Glass keyboard draft");
			expect(errors).toEqual([]);
		});
	});

	test(`Sidebar hierarchy and shared glass preserve keyboard actions in ${theme} mode`, async () => {
		await withGlassWorkspace(theme, async page => {
			await page.setViewportSize({ width: 1682, height: 1192 });
			const errors: string[] = [];
			page.on("pageerror", error => errors.push(error.message));
			const composer = page.locator(".omp-composer-box");
			const draft = composer.locator("textarea");
			await draft.fill("Sidebar glass keyboard draft");
			const { sidebarSurfaces, memoryGroup, wallpaper } = await expectSidebarGlass(page, theme);
			const projectsHeader = page.locator(".omp-sidebar-projects-header");
			const projectPosition = await projectsHeader.boundingBox();
			if (!projectPosition) throw new Error("Projects header is missing");
			const indexToggle = page.getByRole("button", { name: "Tool index", exact: true });
			const toolIndex = page.getByRole("region", { name: "Tool index", exact: true });
			await indexToggle.click();
			await expect(toolIndex).toBeVisible();
			const indexBounds = await toolIndex.boundingBox();
			if (!indexBounds) throw new Error("Tool index is missing");
			expect(indexBounds.width).toBe(360);
			expect(indexBounds.x).toBeGreaterThanOrEqual(8);
			expect(indexBounds.x + indexBounds.width).toBeLessThanOrEqual(1674);
			expect(await toolIndex.evaluate(panel => panel.scrollWidth <= panel.clientWidth)).toBe(true);
			expect(await toolIndex.evaluate(panel => panel.scrollTop)).toBe(0);
			expect(await projectsHeader.boundingBox()).toEqual(projectPosition);
			const overlayCoversProjects = await toolIndex.evaluate((panel, y) => {
				const box = panel.getBoundingClientRect();
				return panel.contains(document.elementFromPoint(box.x + box.width / 2, y + 4));
			}, projectPosition.y);
			expect(overlayCoversProjects).toBe(true);
			await page.screenshot({
				path: `test-results/liquid-glass-${theme}-tool-index-overlay.png`,
				animations: "disabled",
			});
			expect(
				await toolIndex.evaluate(panel => {
					panel.scrollTop = panel.scrollHeight;
					return panel.scrollTop;
				}),
			).toBeGreaterThan(0);
			await page.keyboard.press("Escape");
			await expect(toolIndex).not.toBeVisible();
			await expect(indexToggle).toBeFocused();
			await indexToggle.click();
			await draft.click();
			await expect(toolIndex).not.toBeVisible();
			await expect(draft).toBeFocused();
			const workspace = page.locator(".omp-sidebar-workspace-row").filter({ hasText: "glass-project" });
			const disclosure = workspace.getByRole("button", { name: "glass-project", exact: true });
			const session = page.locator(".omp-sidebar-session-row").filter({ hasText: "Glass sidebar session" });
			await workspace.hover();
			await page.screenshot({
				path: `test-results/liquid-glass-${theme}-workspace-actions.png`,
				animations: "disabled",
			});
			await disclosure.click();
			await expect(session).not.toBeVisible();
			await disclosure.click();
			await expect(session).toBeVisible();
			await workspace.getByRole("button", { name: "Workspace actions", exact: true }).focus();
			await page.keyboard.press("Enter");
			await expect(page.getByRole("menu")).toBeVisible();
			await page.keyboard.press("Escape");
			const select = page.locator("[data-sidebar-select]");
			await select.click();
			await session.click();
			await expect(session).toHaveAttribute("aria-pressed", "true");
			await select.click();
			await expect(session).not.toHaveAttribute("aria-pressed");
			const cdp = await page.context().newCDPSession(page);
			for (const [name, value] of [
				["prefers-reduced-transparency", "reduce"],
				["prefers-contrast", "more"],
				["forced-colors", "active"],
			] as const) {
				await cdp.send("Emulation.setEmulatedMedia", { features: [{ name, value }] });
				for (const surface of sidebarSurfaces) {
					await expect(surface).toHaveCSS("backdrop-filter", "none");
					await expect(surface).toHaveCSS("background-image", "none");
				}
				await wallpaper.focus();
				await expect(wallpaper).toBeFocused();
				await expect(draft).toBeEditable();
			}
			await cdp.send("Emulation.setEmulatedMedia", { features: [] });
			await cdp.detach();
			const memory = memoryGroup.getByRole("button", { name: /^Memory(?:\s|$)/ });
			const unpin = memoryGroup.getByRole("button", { name: "Unpin: Memory", exact: true });
			await memory.focus();
			await page.keyboard.press("Tab");
			await expect(unpin).toBeFocused();
			await page.keyboard.press("Enter");
			await expect(memoryGroup).toHaveCount(0);
			await expect.poll(() => page.evaluate(() => window.omp.prefs.get("sidebar"))).toMatchObject({ pinnedNav: [] });
			await expect(composer).toBeVisible();
			await expect(draft).toHaveValue("Sidebar glass keyboard draft");
			expect(errors).toEqual([]);
		});
	});
}
