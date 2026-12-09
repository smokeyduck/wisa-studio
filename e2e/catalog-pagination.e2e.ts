import { once } from "node:events";
import * as fs from "node:fs/promises";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron, type Page } from "playwright";
import { DEFAULT_CATALOGS } from "../src/shared/agent-pack-catalogs";
import type { AppPluginPackage } from "../src/shared/app-plugins";
import { appProfilePaths } from "../src/shared/profile-paths";
import { COMMUNITY_BOARDS } from "../src/shared/skills-community";

const viewport = { width: 1280, height: 907 };

async function withStudio(run: (app: ElectronApplication, page: Page) => Promise<void>) {
	const profile = await fs.mkdtemp(path.join(tmpdir(), "wisa-catalog-pages-"));
	let app: ElectronApplication | undefined;
	try {
		const { root, userData } = appProfilePaths(profile, false);
		const gui = path.join(root, "gui");
		await fs.mkdir(userData, { recursive: true });
		await fs.mkdir(gui, { recursive: true });
		await fs.writeFile(
			path.join(userData, "prefs.json"),
			JSON.stringify({
				firstRunComplete: true,
				language: "en",
				networkLookupEnabled: false,
				pluginCatalogsOffered: DEFAULT_CATALOGS.map(catalog => catalog.source),
			}),
		);
		const boards = Object.fromEntries(
			COMMUNITY_BOARDS.map(board => [
				board,
				{
					rows: Array.from({ length: 160 }, (_, index) => ({
						source: "fixture/catalog",
						skillId: `${board}-${index + 1}`,
						name: `${board} skill ${index + 1}`,
						installs: 160 - index,
					})),
					total: 160,
					complete: true,
				},
			]),
		);
		await fs.writeFile(
			path.join(gui, "skills-catalog.json"),
			JSON.stringify({ fetchedAt: new Date().toISOString(), boards }),
		);
		const env = {
			...process.env,
			WISA_PROFILE_ROOT: profile,
			WISA_BROWSER_USE_AUTO_UPDATE: "0",
			OMP_SIDECAR: "source",
			OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
			OMP_GUI_TEST_CATALOG: "2808",
		};
		Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
		app = await electron.launch({ args: [".", profile], env });
		const isMain = (page: Page) => new URL(page.url()).pathname.endsWith("/renderer/index.html");
		const host = app;
		await expect.poll(() => host.windows().some(isMain)).toBe(true);
		const page = host.windows().find(isMain)!;
		await (await host.browserWindow(page)).evaluate(
			(window, size) => window.setContentSize(size.width, size.height),
			viewport,
		);
		await page.setViewportSize(viewport);
		await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
		await expect.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status).toBe("ready");
		expect(await page.evaluate(() => ({ width: innerWidth, height: innerHeight }))).toEqual(viewport);
		await run(host, page);
	} finally {
		if (app && app.process().exitCode === null) {
			const exited = once(app.process(), "exit");
			await app.evaluate(({ app }) => app.exit(0));
			await exited;
		}
		await fs.rm(profile, { recursive: true, force: true });
	}
}

async function openSidebarTool(page: Page, name: string) {
	const index = page.locator("#sidebar-tool-index");
	if (!(await index.isVisible())) await page.getByRole("button", { name: "Tool index", exact: true }).click();
	await index.getByRole("button", { name, exact: true }).click();
}

const screenshot = (page: Page, file: string) =>
	page.screenshot({ path: `test-results/${file}-1280x907.png`, animations: "disabled", scale: "css" });

test("Agent Packs and all three Skills boards paginate in Settings and from the sidebar", async () => {
	await withStudio(async (_app, page) => {
		await page.getByRole("button", { name: "Settings", exact: true }).click();
		const settings = page.getByRole("dialog");
		await settings.getByRole("button", { name: "Agent Packs & resources", exact: true }).click();
		const pager = page.getByRole("navigation", { name: "Pagination", exact: true });
		const search = settings.getByRole("textbox", { name: "Search Agent Packs" });
		await expect(search).toBeInViewport({ ratio: 1 });
		await expect(pager).toBeInViewport({ ratio: 1 });
		await expect(pager).toContainText("1–50 of 2808");
		await expect(settings.getByRole("button", { name: /^Open Fixture Pack / })).toHaveCount(50);
		for (const name of ["Uncategorized", "Development", "Utilities"]) {
			await expect(settings.getByRole("button", { name: new RegExp(`^${name}\\s*936$`) })).toBeVisible();
		}
		await pager.getByRole("button", { name: "Next page" }).click();
		await expect(pager).toContainText("51–100 of 2808");
		await expect(settings.getByRole("button", { name: "Open Fixture Pack 0051", exact: true })).toBeInViewport();
		const jump = pager.getByRole("textbox", { name: "Go to page" });
		await jump.fill("56");
		await jump.press("Enter");
		await expect(pager).toContainText("2751–2800 of 2808");
		await expect(pager.getByRole("button", { name: "Page 56", exact: true })).toHaveAttribute("aria-current", "page");
		await screenshot(page, "agent-packs-settings");
		await search.fill("fixture-pack-2808");
		await expect(pager).toContainText("1–1 of 1");
		await expect(settings.getByRole("button", { name: "Open Fixture Pack 2808", exact: true })).toBeVisible();
		await search.fill("");
		await expect(pager).toContainText("2751–2800 of 2808");

		await settings.getByRole("button", { name: "Skills", exact: true }).click();
		await settings.getByRole("tab", { name: "Community", exact: true }).click();
		const boards = [
			{ label: "All time", pageNumber: 2, range: "51–100 of 160", first: "all-time skill 51" },
			{ label: "Trending", pageNumber: 3, range: "101–150 of 160", first: "trending skill 101" },
			{ label: "Hot", pageNumber: 4, range: "151–160 of 160", first: "hot skill 151" },
		];
		for (const { label, pageNumber, range, first } of boards) {
			await settings.getByRole("tab", { name: label, exact: true }).click();
			await pager.getByRole("button", { name: `Page ${pageNumber}`, exact: true }).click();
			await expect(pager).toContainText(range);
			await expect(settings.getByText(first, { exact: true })).toBeInViewport();
		}
		await expect(pager).toBeInViewport({ ratio: 1 });
		await screenshot(page, "skills-settings");
		await page.keyboard.press("Escape");
		await expect(settings).toHaveCount(0);
		await openSidebarTool(page, "Skills");
		await page.getByRole("tab", { name: "Community", exact: true }).click();
		for (const { label, range, first } of boards) {
			await page.getByRole("tab", { name: label, exact: true }).click();
			await expect(pager).toContainText(range);
			await expect(page.getByText(first, { exact: true })).toBeInViewport();
		}
		await expect(pager).toBeInViewport({ ratio: 1 });
		await screenshot(page, "skills-sidebar");
		await page.getByRole("dialog", { name: "Skills", exact: true }).getByRole("button", { name: "Close", exact: true }).click();
		await openSidebarTool(page, "Agent Packs");
		await expect(pager).toContainText("2751–2800 of 2808");
		await expect(pager).toBeInViewport({ ratio: 1 });
		await screenshot(page, "agent-packs-sidebar");
	});
});

test("GitHub package goes through native approval and is installed without running", async () => {
	await withStudio(async (app, page) => {
		const pkg: AppPluginPackage = {
			format: "wisa-app-plugin",
			manifest: {
				apiVersion: 1,
				id: "clock",
				name: "Fixture Clock",
				version: "1",
				description: "An inert package for testing GitHub import.",
				contributes: [{ id: "main", title: "Clock", kind: "panel", entry: "index.html" }],
			},
			files: { "index.html": "<p>Fixture clock</p>" },
		};
		await app.evaluate(({ dialog }, bundle) => {
			const fetch = globalThis.fetch;
			Reflect.set(globalThis, "fetch", async (input: URL | RequestInfo, options?: RequestInit) => {
				const url = String(input);
				if (url === "https://raw.githubusercontent.com/owner/clock/HEAD/clock.wisa-app-plugin.json") {
					return Response.json(bundle);
				}
				if (url === "https://raw.githubusercontent.com/owner/other/HEAD/other.wisa-app-plugin.json") {
					return new Response(null, { status: 404 });
				}
				return fetch(input, options);
			});
			dialog.showMessageBox = async (...args: unknown[]) => {
				const options = args.at(-1) as { buttons?: string[] };
				if (options.buttons?.[1] !== "Install disabled") throw new Error("Unexpected native confirmation");
				return { response: 1, checkboxChecked: false };
			};
		}, pkg);
		await openSidebarTool(page, "Plugins");
		const manager = page.locator(".app-plugin-manager");
		await expect(manager.getByRole("button", { name: "Import JSON file", exact: true })).toBeVisible();
		await manager.getByRole("button", { name: "Import from GitHub", exact: true }).click();
		const url = manager.getByLabel("GitHub URL", { exact: true });
		const review = manager.getByRole("button", { name: "Review package", exact: true });
		await url.fill("https://github.com/owner/clock.git");
		await screenshot(page, "app-plugin-import-github");
		await url.fill("https://github.com/owner/other.git");
		await review.click();
		await expect(manager.getByRole("alert")).toContainText("No WISA Plugin package was found");
		await url.fill("https://github.com/owner/clock.git");
		await review.click();
		await manager.getByRole("button", { name: "View details for Fixture Clock", exact: true }).click();
		const details = manager.getByRole("complementary", { name: "Fixture Clock", exact: true });
		await expect(details.getByRole("button", { name: "Enable", exact: true })).toBeVisible();
		expect((await page.evaluate(() => window.omp.appPlugins.list())).plugins).toMatchObject([
			{ manifest: { id: "clock" }, enabled: false },
		]);
		await expect(page.locator('iframe[src^="wisa-plugin://clock/"]')).toHaveCount(0);
		await screenshot(page, "app-plugin-github-disabled");
	});
});
