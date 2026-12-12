import { once } from "node:events";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron, type Locator, type Page } from "playwright";
import { appProfilePaths } from "../src/shared/profile-paths";
import { openSessionSwitcher } from "./session-switcher";

async function expectFlat(surface: Locator) {
	await expect(surface).toBeVisible();
	// Persistent navigation and large dialogs do not filter the content below them.
	await expect(surface).toHaveCSS("backdrop-filter", "none");
}

async function expectGlass(surface: Locator) {
	const layer = surface.locator(":scope > .wisa-liquid-layer, :scope > header > .wisa-liquid-layer");
	await expect(layer).toHaveCount(1);
	await expect(layer).toHaveCSS("pointer-events", "none");
}

async function withWorkspace(
	theme: "dark" | "light",
	run: (page: Page, app: ElectronApplication) => Promise<void>,
	{ openProject = false } = {},
) {
	const profile = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-workspace-surfaces-"));
	const { agentDir, userData } = appProfilePaths(profile, false);
	const project = path.join(profile, "glass-project");
	const alternateProject = path.join(profile, "client-workspace");
	const sessions = path.join(agentDir, "sessions", "glass-project");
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
		["fork", "Follow up on sidebar review", project],
		["client", "Prepare release notes", alternateProject],
	] as const) {
		await fs.writeFile(
			path.join(sessions, `${id}.jsonl`),
			`${[
				{ type: "title", v: 1, title },
				{
					type: "session",
					version: 3,
					id,
					cwd,
					timestamp: new Date().toISOString(),
					...(id === "fork" ? { parentSession: "glass-session" } : {}),
				},
				...(id === "runs" ? [{ type: "tool_execution_start" }] : []),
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
			sidebar: {
				pinnedNav: ["memory"],
				pinnedSessions: [path.join(sessions, "review.jsonl")],
				registeredWorkspaces: [project, alternateProject],
			},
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
	const app = await electron.launch({ args: openProject ? [path.resolve("."), project] : [path.resolve(".")], env });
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
		await mainWindow.evaluate(window => window.setContentSize(1280, 976));
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await run(page, app);
	} finally {
		const exited = once(app.process(), "exit");
		await app.evaluate(({ app }) => app.exit(0));
		await exited;
		await fs.rm(profile, { recursive: true, force: true });
	}
}

async function expectSidebar(page: Page, theme: "dark" | "light") {
	await page.mouse.move(10, 10);
	const sidebar = page.locator(".omp-session-sidebar");
	await expect(sidebar.getByRole("group", { name: "Choose session lane" })).toHaveCount(0);
	await expect(sidebar.getByText("WISA", { exact: true })).toBeVisible();
	const workspaceRow = sidebar.locator(".omp-sidebar-workspace-row").filter({ hasText: "glass-project" });
	const sessionRow = sidebar.locator(".omp-sidebar-session-row").filter({ hasText: "Glass sidebar session" });
	const projectsHeader = sidebar.locator(".omp-sidebar-projects-header");
	const addProject = projectsHeader.locator(".omp-sidebar-action").first();
	const wallpaper = page.locator(".omp-wallpaper-choose");
	const memoryGroup = sidebar
		.locator(".omp-sidebar-tool-group:not([data-sidebar-index-item])")
		.filter({ has: page.getByRole("button", { name: /^Memory(?:\s|$)/ }) });
	const sidebarSurfaces = [sidebar, workspaceRow, sessionRow, projectsHeader, addProject, wallpaper, memoryGroup];
	for (const surface of sidebarSurfaces) await expectFlat(surface);
	await expect(sidebar).toBeVisible();
	const geometry = await sidebar.evaluate(node => {
		const rows = [...node.querySelectorAll(".omp-sidebar-workspace-row, .omp-sidebar-session-row")];
		return rows.every(row => {
			const bounds = row.getBoundingClientRect();
			const parent = node.getBoundingClientRect();
			return bounds.left >= parent.left && bounds.right <= parent.right && row.scrollWidth <= row.clientWidth;
		});
	});
	expect(geometry).toBe(true);
	const workspaceActions = workspaceRow.getByRole("button", { name: "Workspace actions", exact: true });
	const workspaceAdd = workspaceRow.getByRole("button", { name: "New agent session here", exact: true });
	await expect(workspaceActions).toHaveCSS("opacity", "1");
	const actionBounds = await workspaceActions.boundingBox();
	const addBounds = await workspaceAdd.boundingBox();
	if (!actionBounds || !addBounds) throw new Error("Missing workspace action bounds");
	expect(actionBounds.width).toBe(addBounds.width);
	expect(actionBounds.height).toBe(addBounds.height);
	await workspaceActions.click();
	await expect(page.getByRole("menu")).toBeVisible();
	await page.keyboard.press("Escape");
	const rowGaps = await sidebar.evaluate(node => {
		const rows = [...node.querySelectorAll(".omp-sidebar-workspace-row, .omp-sidebar-session-row")]
			.map(row => row.getBoundingClientRect())
			.filter(bounds => bounds.height > 0);
		return rows.slice(1).map((bounds, index) => bounds.top - rows[index].bottom);
	});
	expect(rowGaps.length).toBeGreaterThan(1);
	for (const gap of rowGaps) expect(gap).toBeGreaterThanOrEqual(4);
	const newSession = await sidebar.locator("[data-sidebar-new-agent]").boundingBox();
	const search = await sidebar.getByRole("button", { name: "Search", exact: true }).boundingBox();
	if (!newSession || !search) throw new Error("Missing sidebar navigation bounds");
	expect(search.y - newSession.y - newSession.height).toBeGreaterThanOrEqual(4);
	const workspaceBounds = await workspaceRow.boundingBox();
	const sessionBounds = await sessionRow.boundingBox();
	if (!workspaceBounds || !sessionBounds) throw new Error("Missing sidebar hierarchy bounds");
	expect(sessionBounds.x).toBeGreaterThan(workspaceBounds.x);
	expect(sessionBounds.x + sessionBounds.width).toBe(workspaceBounds.x + workspaceBounds.width);
	const workspaceTitle = await workspaceRow.locator(".omp-sidebar-title").boundingBox();
	const sessionTitle = await sessionRow.locator(".omp-sidebar-title").boundingBox();
	const pinnedRow = sidebar.locator(".omp-sidebar-session-row").filter({ hasText: "Review workspace changes" });
	await expect(pinnedRow.locator('[aria-label="Pinned"]')).toBeVisible();
	const pinnedTitle = await pinnedRow.locator(".omp-sidebar-title").boundingBox();
	if (!workspaceTitle || !sessionTitle || !pinnedTitle) throw new Error("Missing sidebar titles");
	expect(sessionTitle.x).toBe(workspaceTitle.x);
	expect(pinnedTitle.x).toBe(workspaceTitle.x);
	await expect(memoryGroup.locator(":scope > button")).toHaveCount(2);
	await expect(memoryGroup.locator("button button")).toHaveCount(0);
	for (const button of await memoryGroup.locator(":scope > button").all()) {
		await expect(button).toHaveCSS("border-radius", "999px");
		await expect(button).toHaveCSS("backdrop-filter", "none");
	}
	const pinnedTools = sidebar.locator("header [data-sidebar-pinned-tools]");
	await expect(pinnedTools).toContainText("Memory");
	const searchBounds = await sidebar.getByRole("button", { name: "Search", exact: true }).boundingBox();
	const pinnedBounds = await pinnedTools.boundingBox();
	const projectBounds = await projectsHeader.boundingBox();
	if (!searchBounds || !pinnedBounds || !projectBounds) throw new Error("Missing pinned navigation bounds");
	expect(pinnedBounds.y).toBeGreaterThanOrEqual(searchBounds.y + searchBounds.height);
	expect(pinnedBounds.y + pinnedBounds.height).toBeLessThanOrEqual(projectBounds.y);
	for (const header of [
		workspaceRow,
		sidebar.locator("[data-sidebar-default-workspace] > .omp-sidebar-workspace-row"),
	]) {
		await expect(header).toHaveCSS("border-radius", "999px");
		await expect(header).not.toHaveCSS("background-image", "none");
		await expect(header).not.toHaveCSS("box-shadow", "none");
		await expectFlat(header);
	}
	await expect(sessionRow).toHaveCSS("background-image", "none");
	await expect(sessionRow).toHaveCSS("box-shadow", "none");
	const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
	await page.screenshot({
		path: `test-results/workspace-${theme}-sidebar-${viewport.width}x${viewport.height}.png`,
		scale: "css",
		animations: "disabled",
	});
	const runningRow = sidebar.locator(".omp-sidebar-session-row").filter({ hasText: "Inspect recent runs" });
	const loading = runningRow.getByRole("img", { name: "Running", exact: true });
	const time = sessionRow.locator("time");
	await expect(loading).toBeVisible();
	await expect(time).toBeVisible();
	const loadingBounds = await loading.boundingBox();
	const timeBounds = await time.boundingBox();
	if (!loadingBounds || !timeBounds) throw new Error("Missing sidebar status geometry");
	expect(loadingBounds.x + loadingBounds.width).toBeCloseTo(timeBounds.x + timeBounds.width, 0);
	expect(sessionBounds.x + sessionBounds.width - loadingBounds.x - loadingBounds.width).toBeLessThanOrEqual(8);
	await expect(runningRow.locator("time")).toHaveCount(0);
	await runningRow.hover();
	await expect(loading).toBeVisible();
	const restingRow = await sessionRow.evaluate(node => getComputedStyle(node).backgroundColor);
	await sessionRow.hover();
	await expect.poll(() => sessionRow.evaluate(node => getComputedStyle(node).backgroundColor)).not.toBe(restingRow);
	await expect(sessionRow).toHaveCSS("backdrop-filter", "none");
	await page.mouse.move(10, 10);
	await expect(wallpaper).toHaveAccessibleName("Background");
	const restingWidth = await wallpaper.evaluate(node => node.getBoundingClientRect().width);
	await wallpaper.hover();
	await expect(wallpaper).not.toHaveAttribute("title", /.+/);
	await expect(wallpaper).toHaveText("");
	expect(await wallpaper.evaluate(node => node.getBoundingClientRect().width)).toBe(restingWidth);
	await wallpaper.focus();
	await expect(wallpaper).toBeFocused();
	return { sidebarSurfaces, memoryGroup, wallpaper };
}

for (const theme of ["dark", "light"] as const) {
	test(`Pinned tools stay above projects with glass workspace headers in ${theme} mode`, async () => {
		await withWorkspace(theme, async (page, app) => {
			await expectSidebar(page, theme);
			await (await app.browserWindow(page)).evaluate(window => window.setContentSize(800, 600));
			const pinned = page.locator("header [data-sidebar-pinned-tools]");
			await expect(pinned).toBeInViewport();
			await page.locator(".omp-sidebar-list").evaluate(node => {
				node.scrollTop = node.scrollHeight;
			});
			await expect(pinned).toBeInViewport();
			await page.screenshot({ path: `test-results/sidebar-pinned-${theme}-800x600.png`, animations: "disabled" });
			await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
			const header = page.locator("[data-sidebar-default-workspace] > .omp-sidebar-workspace-row");
			await expect(header).toHaveCSS("background-image", "none");
			await expect(header).toHaveCSS("box-shadow", "none");
		});
	});
	test(`Workspace remains readable and keyboard-accessible in ${theme} mode`, async () => {
		await withWorkspace(theme, async (page, app) => {
			const mainWindow = await app.browserWindow(page);
			const errors: string[] = [];
			page.on("pageerror", error => errors.push(error.message));
			const composer = page.locator(".omp-composer-box");
			await expect(composer).toBeVisible();
			await expectGlass(composer);
			await expect(composer.locator('[aria-label^="Workspace:"]')).toHaveCount(0);
			await expect(composer.locator(".omp-composer-model svg[data-brand]")).toBeVisible();
			const reasoning = composer.getByRole("button", { name: "Thinking: Medium - click to change", exact: true });
			await reasoning.click();
			const reasoningPanel = page.getByRole("dialog", { name: "Reasoning", exact: true });
			const range = reasoningPanel.getByRole("slider", { name: "Reasoning", exact: true });
			await expect(range).toBeFocused();
			await expectGlass(reasoningPanel);
			await range.press("End");
			await expect(range).toHaveAttribute("aria-valuetext", "High");
			await expect(
				composer.getByRole("button", { name: "Thinking: High - click to change", exact: true }),
			).toBeVisible();
			await expect(range).toBeEnabled();
			const track = await range.boundingBox();
			if (!track) throw new Error("Missing reasoning track");
			await page.mouse.move(track.x + track.width - 12, track.y + track.height / 2);
			await page.mouse.down();
			await page.mouse.move(track.x + 12, track.y + track.height / 2, { steps: 5 });
			await page.mouse.up();
			await expect(range).toHaveAttribute("aria-valuetext", "Low");
			await expect(
				composer.getByRole("button", { name: "Thinking: Low - click to change", exact: true }),
			).toBeVisible();
			await page.screenshot({ path: `test-results/workspace-${theme}-reasoning.png`, animations: "disabled" });
			await range.press("Escape");
			await expect(reasoningPanel).toHaveCount(0);
			// The editor and empty conversation share a center without moving the mounted draft.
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
						page.locator(".omp-session-conversation").evaluate(node => {
							const welcome = node.querySelector(".omp-empty-canvas")?.getBoundingClientRect();
							const editor = node.querySelector(".omp-composer-region")?.getBoundingClientRect();
							if (!welcome || !editor) return Number.POSITIVE_INFINITY;
							const area = node.getBoundingClientRect();
							return Math.max(
								Math.abs(welcome.x + welcome.width / 2 - (area.x + area.width / 2)),
								Math.abs((welcome.top + editor.bottom) / 2 - (area.top + area.height / 2)),
							);
						}),
					)
					.toBeLessThanOrEqual(3);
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
					path: `test-results/workspace-${theme}-empty-${width}x${height}.png`,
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
				path: `test-results/workspace-${theme}-context-strategy.png`,
				animations: "disabled",
			});
			await contextSettings
				.getByRole("button", { name: "All compaction settings", exact: true })
				.scrollIntoViewIfNeeded();
			await page.keyboard.press("Escape");
			await expect(contextSettings).toHaveCount(0);
			const draft = composer.locator("textarea");
			await draft.fill("Keep this workspace draft");
			await expect(draft).toBeFocused();
			await expect(draft).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
			await expect(page.getByRole("button", { name: "Send (Enter)", exact: true })).toBeEnabled();

			const titlebar = page.locator(".omp-titlebar");
			const primary = process.platform === "darwin" ? "Command" : "Ctrl";
			const panelToggle = titlebar.getByRole("button", { name: "Right sidebar", exact: true });
			await panelToggle.hover();
			await expect(panelToggle).toHaveAttribute(
				"title",
				`Right sidebar (${primary} + J${process.platform === "darwin" ? " / Ctrl + J" : ""})`,
			);
			await expect(page.locator("[data-sidebar-new-agent]")).toHaveAttribute(
				"title",
				`New session (${primary} + T)`,
			);
			await expect(page.locator("[data-sidebar-settings]")).toHaveAttribute(
				"title",
				`Settings (${primary} + ,${process.platform === "darwin" ? " / Ctrl + ," : ""})`,
			);
			await expect(page.getByRole("tablist", { name: "Open sessions", exact: true })).toHaveCount(0);
			await expect(titlebar.locator(".omp-session-metrics")).toHaveCount(0);
			await expect(titlebar.getByRole("button", { name: "Application menu", exact: true })).toHaveCount(0);
			await expect(titlebar.locator("[data-current-session-title]")).toBeVisible();
			await expect(titlebar).toHaveCSS("height", "32px");
			const actionIcon = titlebar.getByRole("button", { name: "Session actions", exact: true }).locator("svg");
			await expect(actionIcon).toHaveCSS("width", "14px");
			if (process.platform === "win32") {
				const caption = await page.evaluate(() => {
					const overlay = (navigator as Navigator & { windowControlsOverlay: { getTitlebarAreaRect(): DOMRect } })
						.windowControlsOverlay;
					return overlay.getTitlebarAreaRect().toJSON() as { height: number; right: number };
				});
				expect(Math.abs(caption.height - 32)).toBeLessThanOrEqual(1);
				const icon = await actionIcon.boundingBox();
				if (!icon) throw new Error("Missing session actions icon");
				expect(icon.x + icon.width).toBeLessThan(caption.right);
			}
			await openSessionSwitcher(page);
			await expect(page.getByRole("tablist", { name: "Open sessions", exact: true })).toBeVisible();
			await page.keyboard.press("Escape");
			await expect(page.getByRole("tablist", { name: "Open sessions", exact: true })).toHaveCount(0);
			const sidebar = page.locator(".omp-session-sidebar");
			await sidebar.getByRole("button", { name: "Toggle sidebar", exact: true }).click();
			await expect(sidebar).toHaveCount(0);
			await titlebar.getByRole("button", { name: "Toggle sidebar", exact: true }).click();
			await expect(sidebar).toBeVisible();
			const workspace = titlebar.getByRole("button", { name: "Session actions", exact: true });
			await workspace.click();
			await expect(page.getByRole("menuitem", { name: "Files", exact: true })).toBeFocused();
			await workspace.click();
			await expect(page.getByRole("menu")).toHaveCount(0);
			await workspace.press("Enter");
			await page.keyboard.press("Enter");
			const inspector = page.locator(".omp-inspector");
			await expectFlat(inspector);
			await expect(inspector.getByRole("button", { name: "Files", exact: true })).toHaveAttribute(
				"aria-pressed",
				"true",
			);
			await expect(draft).toHaveValue("Keep this workspace draft");
			await page.screenshot({ path: `test-results/workspace-${theme}-inspector.png`, animations: "disabled" });
			await inspector.locator("header").getByRole("button", { name: "Close", exact: true }).click();
			await expect(inspector).toBeHidden();
			const { sidebarSurfaces, memoryGroup, wallpaper } = await expectSidebar(page, theme);
			for (const width of [1280, 800]) {
				await mainWindow.evaluate((window, width) => window.setContentSize(width, 900), width);
				await openSessionSwitcher(page);
				const switcher = page.locator("#omp-open-sessions");
				await expect(switcher).toHaveCSS("position", "fixed");
				const placement = await switcher.evaluate(node => {
					const bounds = node.getBoundingClientRect();
					const chips = [...node.querySelectorAll<HTMLElement>('[role="tab"]')];
					return {
						insideViewport:
							bounds.left >= 0 && bounds.top >= 0 && bounds.right <= innerWidth && bounds.bottom <= innerHeight,
						uncovered: chips.every(chip => {
							const box = chip.getBoundingClientRect();
							return chip.contains(
								document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2),
							);
						}),
						count: chips.length,
					};
				});
				expect(placement.count).toBeGreaterThan(0);
				expect(placement.insideViewport).toBe(true);
				expect(placement.uncovered).toBe(true);
				await switcher.getByRole("tab").first().click();
				await expect(switcher).toBeVisible();
				await page.screenshot({
					path: `test-results/workspace-${theme}-sessions-${width}.png`,
					animations: "disabled",
				});
				await page.keyboard.press("Escape");
				await expect(switcher).toHaveCount(0);
				await expect(page.locator("[data-session-switcher-trigger]")).toBeFocused();
			}
			await mainWindow.evaluate(window => window.setContentSize(1280, 900));
			await expect(
				page.locator(".omp-session-sidebar").getByRole("button", { name: "Commands", exact: true }),
			).toHaveCount(0);
			const openPalette = () => page.keyboard.press(process.platform === "darwin" ? "Meta+k" : "Control+k");
			await openPalette();
			const palette = page.getByRole("dialog", { name: "Search commands", exact: true });
			await expect(palette).toBeVisible();
			await expectGlass(palette);
			await expect(page.locator(".omp-dialog-overlay")).toHaveCSS("backdrop-filter", "none");
			const search = palette.getByRole("textbox", { name: "Search commands", exact: true });
			await expect(search).toBeFocused();
			await search.fill("theme");
			await page.screenshot({ path: `test-results/workspace-${theme}-palette.png`, animations: "disabled" });
			await search.press("Escape");
			await expect(palette).toHaveCount(0);
			await expect(draft).toHaveValue("Keep this workspace draft");

			await openPalette();
			await expect(palette).toBeVisible();
			await search.fill("Model Roles");
			await palette.locator('button[data-command-name="model-roles"]').click();
			const assignments = page.getByRole("dialog", { name: "Model Roles", exact: true });
			await expect(assignments).toBeVisible();
			await expect(assignments.getByRole("button", { name: "Close", exact: true })).toBeFocused();
			await assignments.getByRole("button", { name: "Close", exact: true }).click();
			await expect(draft).toHaveValue("Keep this workspace draft");

			await page.getByRole("button", { name: "Settings", exact: true }).click();
			const settings = page.locator(".omp-settings-window");
			await expectFlat(settings);
			await expectGlass(settings.locator(".settings-page-header"));
			await expectFlat(settings.locator(".settings-sidebar"));
			const backToChat = settings.getByRole("button", { name: "Back to chat", exact: true });
			await expect(backToChat).toBeVisible();
			await expect(settings.locator(".settings-nav-item").first()).toBeVisible();
			await expect(settings.locator(".settings-form-measure > section").first()).toBeVisible();
			const bounds = await settings.boundingBox();
			if (!bounds) throw new Error("Settings not visible");
			expect(bounds.x).toBeGreaterThan(0);
			expect(bounds.y).toBeGreaterThan(0);
			await page.screenshot({ path: `test-results/workspace-${theme}-settings.png`, animations: "disabled" });
			await page.setViewportSize({ width: 740, height: 650 });
			await expect.poll(async () => (await settings.boundingBox())?.width).toBe(740);
			await backToChat.focus();
			await expect(backToChat).toBeFocused();
			await backToChat.click();
			await expect(settings).toHaveCount(0);
			await expect(draft).toHaveValue("Keep this workspace draft");
			await page.setViewportSize({ width: 1280, height: 900 });

			await page.emulateMedia({ forcedColors: "active" });
			for (const surface of [composer, ...sidebarSurfaces]) await expectFlat(surface);
			await wallpaper.focus();
			await expect(wallpaper).toBeFocused();
			await expect(draft).toBeEditable();
			await page.emulateMedia({ forcedColors: null });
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
			await expect(draft).toHaveValue("Keep this workspace draft");
			expect(errors).toEqual([]);
		});
	});

	test(`Compact project tree preserves keyboard actions in ${theme} mode`, async () => {
		await withWorkspace(theme, async (page, app) => {
			await expect.poll(() => page.evaluate(() => innerWidth)).toBe(1280);
			const errors: string[] = [];
			page.on("pageerror", error => errors.push(error.message));
			const composer = page.locator(".omp-composer-box");
			const draft = composer.locator("textarea");
			await draft.fill("Keep this project draft");
			const { sidebarSurfaces, memoryGroup, wallpaper } = await expectSidebar(page, theme);
			const projectsHeader = page.locator(".omp-sidebar-projects-header");
			const projectPosition = await projectsHeader.boundingBox();
			if (!projectPosition) throw new Error("Projects header is missing");
			const indexToggle = page.getByRole("button", { name: "Tool index", exact: true });
			const toolIndex = page.getByRole("dialog", { name: "Tool index", exact: true });
			await indexToggle.click();
			await expect(toolIndex).toBeVisible();
			await expect(indexToggle).toHaveAttribute("aria-expanded", "true");
			await expect(composer).toBeVisible();
			expect(await projectsHeader.boundingBox()).toEqual(projectPosition);
			const closeIndex = toolIndex.getByRole("button", { name: "Close", exact: true });
			const directory = await toolIndex.boundingBox();
			const closeBounds = await closeIndex.boundingBox();
			if (!directory || !closeBounds) throw new Error("Tool directory or close button is missing");
			expect(directory.x + directory.width / 2).toBeCloseTo(640, 0);
			expect(directory.x + directory.width - closeBounds.x - closeBounds.width).toBeLessThanOrEqual(10);
			const body = toolIndex.locator(".omp-tool-directory-body");
			const auditTile = toolIndex.getByRole("button", { name: "SEO / GEO / AEO", exact: true });
			const memoryTile = toolIndex.getByRole("button", { name: /^Memory(?:\s|$)/ });
			for (const width of [1280, 800]) {
				await (await app.browserWindow(page)).evaluate((window, w) => window.setContentSize(w, 900), width);
				await expect.poll(() => page.evaluate(() => innerWidth)).toBe(width);
				expect(await body.evaluate(node => node.scrollWidth - node.clientWidth)).toBe(0);
				await expect(auditTile).toBeInViewport();
				const categories = toolIndex.locator(".omp-tool-categories");
				await categories.getByRole("button", { name: /^Insights/ }).click();
				await expect(toolIndex.locator("[data-sidebar-index-item]")).toHaveCount(2);
				await expect(toolIndex.getByRole("button", { name: "Session stats", exact: true })).toBeInViewport();
				await categories.getByRole("button", { name: /^All tools/ }).click();
				const search = toolIndex.getByRole("searchbox", { name: "Find a tool…" });
				await search.fill("unmatched-tool-zz");
				await expect(toolIndex.getByRole("status")).toHaveText("No tools match your search");
				await expect(toolIndex.locator("[data-sidebar-index-item]")).toHaveCount(0);
				await search.fill("memory");
				await expect(toolIndex.locator("[data-sidebar-index-item]")).toHaveCount(1);
				await expect(memoryTile).toBeInViewport();
				await search.fill("");
			}
			await (await app.browserWindow(page)).evaluate(window => window.setContentSize(1280, 976));
			await expect.poll(() => page.evaluate(() => innerWidth)).toBe(1280);
			await page.screenshot({ path: `test-results/tool-directory-${theme}.png`, animations: "disabled" });
			const audit = page.getByRole("dialog", { name: "SEO / GEO / AEO Audit", exact: true });
			await auditTile.click();
			await expect(audit).toBeVisible();
			await expect.poll(() => audit.evaluate(node => node.contains(document.activeElement))).toBe(true);
			await expect(toolIndex).toBeVisible();
			await page.keyboard.press("Escape");
			await expect(audit).toHaveCount(0);
			await expect(auditTile).toBeFocused();
			await memoryTile.click();
			const child = page.getByRole("dialog", { name: "Memory", exact: true });
			await expect(child).toBeVisible();
			await expect(toolIndex).toBeVisible();
			await expect(child).toHaveCSS("width", "1200px");
			await expect(toolIndex).toHaveCSS("width", "1200px");
			await expect.poll(() => child.evaluate(node => node.contains(document.activeElement))).toBe(true);
			await page.keyboard.press("Escape");
			await expect(child).toHaveCount(0);
			await expect(memoryTile).toBeFocused();
			await page.screenshot({
				path: `test-results/workspace-${theme}-tool-index-overlay.png`,
				animations: "disabled",
			});
			await page.keyboard.press("Escape");
			await expect(toolIndex).not.toBeVisible();
			await expect(indexToggle).toBeFocused();
			await indexToggle.click();
			await closeIndex.click();
			await expect(toolIndex).toHaveCount(0);
			await expect(draft).toHaveValue("Keep this project draft");
			const workspace = page.locator(".omp-sidebar-workspace-row").filter({ hasText: "glass-project" });
			const disclosure = workspace.getByRole("button", { name: "glass-project", exact: true });
			const session = page.locator(".omp-sidebar-session-row").filter({ hasText: "Glass sidebar session" });
			await workspace.hover();
			await page.screenshot({
				path: `test-results/workspace-${theme}-project-actions.png`,
				animations: "disabled",
			});
			await disclosure.click();
			await expect(session).not.toBeVisible();
			await disclosure.click();
			await expect(session).toBeVisible();
			const childSession = page.getByText("Follow up on sidebar review", { exact: true });
			await expect(session).toHaveAttribute("aria-expanded", "false");
			await expect(childSession).not.toBeVisible();
			await session.focus();
			await page.keyboard.press("ArrowRight");
			await expect(session).toHaveAttribute("aria-expanded", "true");
			await expect(childSession).toBeVisible();
			const childBounds = await childSession.boundingBox();
			const parentBounds = await session.locator(".omp-sidebar-title").boundingBox();
			if (!childBounds || !parentBounds) throw new Error("Missing session family titles");
			expect(childBounds.x).toBeGreaterThan(parentBounds.x);
			await page.keyboard.press("ArrowLeft");
			await expect(childSession).not.toBeVisible();
			await workspace.getByRole("button", { name: "Workspace actions", exact: true }).focus();
			await page.keyboard.press("Enter");
			await expect(page.getByRole("menu")).toBeVisible();
			await page.keyboard.press("Escape");
			const sessionTitle = session.locator(".omp-sidebar-title");
			const titleBeforeMenu = await sessionTitle.boundingBox();
			await expect(session.getByRole("button", { name: "Session actions", exact: true })).toHaveCount(0);
			const rename = page.getByRole("menuitem", { name: "Rename session", exact: true });
			await session.click({ button: "right" });
			await expect(rename).toBeVisible();
			await page.keyboard.press("Escape");
			await expect(session).toBeFocused();
			await session.press("Shift+F10");
			await expect(rename).toBeVisible();
			await page.keyboard.press("Escape");
			await expect(session).toBeFocused();
			const select = page.locator("[data-sidebar-select]");
			await select.click();
			await session.click();
			await expect(session).toHaveAttribute("aria-pressed", "true");
			expect((await sessionTitle.boundingBox())?.x).toBe(titleBeforeMenu?.x);
			await select.click();
			await expect(session).not.toHaveAttribute("aria-pressed");
			await page.emulateMedia({ forcedColors: "active" });
			for (const surface of sidebarSurfaces) await expectFlat(surface);
			await wallpaper.focus();
			await expect(wallpaper).toBeFocused();
			await expect(draft).toBeEditable();
			await page.emulateMedia({ forcedColors: null });
			const memory = memoryGroup.getByRole("button", { name: /^Memory(?:\s|$)/ });
			const unpin = memoryGroup.getByRole("button", { name: "Unpin: Memory", exact: true });
			await memory.focus();
			await page.keyboard.press("Tab");
			await expect(unpin).toBeFocused();
			await page.keyboard.press("Enter");
			await expect(memoryGroup).toHaveCount(0);
			await expect.poll(() => page.evaluate(() => window.omp.prefs.get("sidebar"))).toMatchObject({ pinnedNav: [] });
			await expect(composer).toBeVisible();
			await expect(draft).toHaveValue("Keep this project draft");
			await session.click();
			const title = page.locator("[data-current-session-title]");
			const workspaceLabel = page.locator("[data-current-workspace]");
			await expect(title).toHaveText("Glass sidebar session");
			await expect(workspaceLabel).toHaveText("glass-project");
			const titleBounds = await title.boundingBox();
			const workspaceBounds = await workspaceLabel.boundingBox();
			if (!titleBounds || !workspaceBounds) throw new Error("Missing session heading");
			expect(titleBounds.x).toBeGreaterThan(workspaceBounds.x + workspaceBounds.width);
			expect(titleBounds.y + titleBounds.height / 2).toBeCloseTo(workspaceBounds.y + workspaceBounds.height / 2, 0);
			const client = page.locator(".omp-sidebar-workspace-row").filter({ hasText: "client-workspace" });
			await client.getByRole("button", { name: "client-workspace", exact: true }).focus();
			await page.keyboard.press("Tab");
			const add = client.getByRole("button", { name: "New agent session here", exact: true });
			await expect(add).toBeFocused();
			await page.keyboard.press("Enter");
			await expect(workspaceLabel).toHaveText("client-workspace");
			expect(errors).toEqual([]);
		});
	});

	test(`Tab close stays easy to hit on single tabs and split pairs in ${theme} mode`, async () => {
		const verifyClose = async (page: Page) => {
			const startPicker = page
				.locator(".omp-empty-canvas")
				.getByRole("button", { name: "Open project", exact: true });
			await expect(startPicker).toContainText("glass-project");
			await startPicker.press("Enter");
			const projects = page.getByRole("dialog", { name: "Workspaces", exact: true });
			await expect(projects.getByRole("option", { name: /^client-workspace/ })).toBeVisible();
			await page.keyboard.press("Escape");
			await expect(projects).toHaveCount(0);
			await expect(startPicker).toBeFocused();
			await page.setViewportSize({ width: 1536, height: 1088 });
			const strip = page.locator(".omp-tab-scroller");
			for (const label of ["Tab actions", "All tabs", "New Agent Tab", "New Chat Tab"]) {
				await expect(page.getByRole("button", { name: label, exact: true })).toHaveCount(0);
			}
			const titlebar = page.locator(".omp-titlebar");
			const workspace = titlebar.getByRole("button", { name: "Session actions", exact: true });
			await workspace.click();
			await page.getByRole("menuitem", { name: "New Worktree Tab" }).click();
			const worktreeDialog = page.getByRole("dialog", { name: "New worktree tab", exact: true });
			await expect(worktreeDialog).toBeVisible();
			await page.keyboard.press("Escape");
			await expect(worktreeDialog).toHaveCount(0);
			await page.keyboard.press("ControlOrMeta+t");
			await expect(strip).toHaveCount(0);
			await openSessionSwitcher(page);
			await expect(strip.getByRole("tab")).toHaveCount(2);
			// A process can be ready before get_state hydrates its model and replaces the temporary tab title.
			await expect(page.locator("[data-model-picker-trigger]")).toContainText("Local fixture");
			await expect(strip.locator("[data-tab-title]")).toHaveText(["Audit session", "Audit session"]);
			await page.evaluate(() => document.fonts.ready.then(() => undefined));
			for (const tab of await strip.getByRole("tab").all()) {
				await expect(tab.getByRole("img", { name: "Ready", exact: true })).toHaveCount(1);
			}
			const closeOf = (tab: Locator) => tab.getByRole("button", { name: "Close tab", exact: true });
			const tabBounds = () =>
				strip.getByRole("tab").evaluateAll(tabs => tabs.map(tab => tab.getBoundingClientRect().toJSON()));
			const expectSteadyClose = async (tab: Locator) => {
				await workspace.focus();
				await page.mouse.move(5, 150);
				const close = closeOf(tab);
				await expect(close).toBeHidden();
				const atRest = await tabBounds();
				await tab.hover({ position: { x: 24, y: 12 } });
				await expect(close).toBeVisible();
				expect(await tabBounds()).toEqual(atRest);
				const bounds = await close.boundingBox();
				expect(bounds?.width).toBeGreaterThanOrEqual(24);
				expect(bounds?.height).toBeGreaterThanOrEqual(24);
				return close;
			};
			const inactive = strip.locator('[role="tab"][aria-selected="false"]');
			const active = strip.getByRole("tab", { selected: true });
			const indicatorColor = (tab: Locator) => tab.evaluate(node => getComputedStyle(node).borderBottomColor);
			expect(await indicatorColor(active)).not.toBe(await indicatorColor(inactive));
			await page.screenshot({ path: `test-results/session-tabs-${theme}-1536x1088.png`, scale: "css" });
			await expect(closeOf(strip.locator('[role="tab"][aria-selected="true"]'))).toBeVisible();
			await expectSteadyClose(inactive);
			await inactive.click({ button: "right" });
			await page.getByRole("menuitem", { name: "Split right", exact: true }).click();
			const pair = strip.locator("[data-tab-pair]");
			await expect(pair.getByRole("tab")).toHaveCount(2);
			await expect(page.locator(".omp-review-toggle")).toHaveCount(0);
			const partnerId = await pair.locator('[role="tab"][aria-selected="true"]').getAttribute("id");
			await page.setViewportSize({ width: 820, height: 760 });
			const backgroundHalf = pair.locator('[role="tab"][aria-selected="false"]');
			const close = await expectSteadyClose(backgroundHalf);
			await page.mouse.move(5, 150);
			await page.screenshot({ path: `test-results/tab-close-${theme}-820x760.png`, scale: "css" });
			await backgroundHalf.focus();
			await expect(close).toBeVisible();
			await page.keyboard.press("Tab");
			await expect(close).toBeFocused();
			// Click inside the enlarged target, outside the X glyph itself.
			await close.click({ position: { x: 3, y: 4 } });
			await expect(pair).toHaveCount(0);
			await expect(page.locator(".omp-review-toggle")).toBeVisible();
			const remaining = strip.getByRole("tab");
			await expect(remaining).toHaveCount(1);
			await expect(remaining).toHaveAttribute("id", partnerId ?? "");
			await expect(closeOf(remaining)).toHaveCount(0);
			await page.keyboard.press("Escape");
			await expect(strip).toHaveCount(0);
		};
		await withWorkspace(theme, verifyClose, { openProject: true });
	});
}
