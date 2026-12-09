import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron, type Page } from "playwright";
import { DEFAULT_CATALOGS } from "../src/shared/agent-pack-catalogs";
import { appProfilePaths } from "../src/shared/profile-paths";

test("Files menu mutates workspace files and tab menu protects unsaved drafts", async () => {
	const profile = await fs.mkdtemp(path.join(await fs.realpath(os.tmpdir()), "wisa-files-panel-"));
	const project = path.join(profile, "project");
	const { userData } = appProfilePaths(profile, false);
	let app: ElectronApplication | undefined;
	try {
		await Promise.all([
			fs.mkdir(path.join(project, "docs"), { recursive: true }),
			fs.mkdir(userData, { recursive: true }),
		]);
		await Promise.all([
			fs.writeFile(path.join(project, "alpha.txt"), "alpha on disk"),
			fs.writeFile(path.join(project, "docs", "seed.txt"), "seed on disk"),
			fs.writeFile(
				path.join(userData, "prefs.json"),
				JSON.stringify({
					language: "en",
					firstRunComplete: true,
					onboarding: { tutorialCompleted: { v1: true } },
					pluginCatalogsOffered: DEFAULT_CATALOGS.map(entry => entry.source),
				}),
			),
		]);
		const env = {
			...Object.fromEntries(
				Object.entries(process.env).filter(([key]) => !/^(OMP_|PI_|WISA_|ELECTRON_RUN_AS_NODE$)/i.test(key)),
			),
			WISA_PROFILE_ROOT: profile,
			OMP_SIDECAR: "source",
			OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
			OMP_BUNDLED_OMP: path.resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
		};
		app = await electron.launch({ args: [".", project], env });
		const studio = app;
		const isRenderer = (page: Page) => !page.isClosed() && page.url().includes("/renderer/index.html");
		await expect.poll(() => studio.windows().some(isRenderer), { timeout: 15_000 }).toBe(true);
		const page = studio.windows().find(isRenderer);
		if (!page) throw new Error("Studio main renderer did not open");
		await expect.poll(async () => (await page.evaluate(() => window.omp?.rpc.getState()))?.success).toBe(true);
		const mainWindow = await studio.browserWindow(page);
		await mainWindow.evaluate(window => window.setContentSize(1440, 960));
		await page.getByRole("button", { name: "Right sidebar", exact: true }).click();
		await page.getByRole("button", { name: "Files", exact: true }).click();
		const tree = page.getByRole("tree");
		const entry = (id: string) => tree.locator(`[data-tree-id="${id}"]`);
		const tabs = page.getByRole("tablist", { name: "Open files" });
		const fileTab = (name: string) => tabs.getByRole("tab", { name, exact: true });
		const item = (name: string) => page.getByRole("menuitem", { name, exact: true });
		const dialog = (name: string) => page.getByRole("dialog", { name, exact: true });
		const editor = page.getByRole("textbox", { name: "File content", exact: true });

		await entry("file:alpha.txt").click();
		await page.getByRole("button", { name: "New file", exact: true }).click();
		const create = dialog("New file");
		await create.getByRole("textbox", { name: "File name" }).fill("alpha.txt");
		await create.getByRole("button", { name: "New file" }).click();
		await expect(create.locator("[data-field-error]")).toBeVisible();
		expect(await fs.readFile(path.join(project, "alpha.txt"), "utf8")).toBe("alpha on disk");
		await create.getByRole("textbox", { name: "File name" }).fill("beta.txt");
		await create.getByRole("button", { name: "New file" }).click();
		await expect(entry("file:beta.txt")).toBeVisible();
		await expect(fileTab("beta.txt")).toHaveAttribute("aria-selected", "true");
		expect(await fs.readFile(path.join(project, "beta.txt"), "utf8")).toBe("");

		await entry("file:beta.txt").click({ button: "right" });
		await expect(item("Copy path")).toBeVisible();
		await item("Rename file").click();
		const rename = dialog("Rename file");
		await expect(rename.getByRole("textbox", { name: "File name" })).toHaveValue("beta.txt");
		await rename.getByRole("textbox", { name: "File name" }).fill("renamed.txt");
		await rename.getByRole("button", { name: "Save", exact: true }).click();
		await expect(entry("file:beta.txt")).toHaveCount(0);
		await expect(entry("file:renamed.txt")).toBeVisible();
		await expect(fileTab("renamed.txt")).toHaveAttribute("aria-selected", "true");
		await expect(fs.stat(path.join(project, "beta.txt"))).rejects.toMatchObject({ code: "ENOENT" });

		await entry("dir:docs").click({ button: "right" });
		await item("New file").click();
		await create.getByRole("textbox", { name: "File name" }).fill("nested.txt");
		await create.getByRole("button", { name: "New file" }).click();
		const nested = entry("file:docs/nested.txt");
		await expect(nested).toBeVisible();
		await expect(fileTab("nested.txt")).toHaveAttribute("aria-selected", "true");
		await nested.click({ button: "right" });
		await item("Move to Trash").click();
		const trash = dialog("Move to Trash");
		await expect(trash).toContainText("docs/nested.txt");
		await trash.getByRole("button", { name: "Cancel" }).click();
		await expect(nested).toBeVisible();
		expect(await fs.readFile(path.join(project, "docs", "nested.txt"), "utf8")).toBe("");
		await nested.click({ button: "right" });
		await item("Move to Trash").click();
		await trash.getByRole("button", { name: "Move to Trash", exact: true }).click();
		await expect(nested).toHaveCount(0);
		await expect(entry("file:docs/seed.txt")).toBeVisible();
		await expect(fileTab("nested.txt")).toHaveCount(0);
		await expect(fileTab("renamed.txt")).toHaveAttribute("aria-selected", "true");
		await expect(fs.stat(path.join(project, "docs", "nested.txt"))).rejects.toMatchObject({ code: "ENOENT" });

		await editor.fill("do not drop my draft");
		await fileTab("alpha.txt").focus();
		await page.keyboard.press("Shift+F10");
		await item("Close tabs to the right").click();
		const discard = dialog("Discard changes");
		await discard.getByRole("button", { name: "Cancel" }).click();
		await expect(tabs.getByRole("tab")).toHaveText(["alpha.txt", "renamed.txt"]);
		await expect(editor).toContainText("do not drop my draft");

		await entry("file:docs/seed.txt").click();
		await fileTab("alpha.txt").click({ button: "right" });
		await item("Close tabs to the right").click();
		await expect(discard).toContainText("renamed.txt");
		await discard.getByRole("button", { name: "Discard changes" }).click();
		await expect(tabs.getByRole("tab")).toHaveText(["alpha.txt"]);
		expect(await fs.readFile(path.join(project, "renamed.txt"), "utf8")).toBe("");

		await entry("file:docs/seed.txt").click();
		await fileTab("alpha.txt").click({ button: "right" });
		await item("Close other tabs").click();
		await expect(tabs.getByRole("tab")).toHaveText(["alpha.txt"]);
		await fileTab("alpha.txt").click({ button: "right" });
		await item("Close").click();
		await expect(tabs).toHaveCount(0);
		await entry("file:alpha.txt").click();
		await entry("file:docs/seed.txt").click();
		await fileTab("seed.txt").click({ button: "right" });
		await item("Close all tabs").click();
		await expect(tabs).toHaveCount(0);

		const inspector = page.locator(".omp-inspector");
		await inspector.locator("header").getByRole("button", { name: "Close", exact: true }).click();
		await expect(inspector).toHaveCount(0);
		const reply = await page.evaluate(() => window.omp.rpc.prompt("fixture poster"));
		if (!reply.success) throw new Error(reply.error);
		await expect(inspector.locator('.omp-file-preview img[alt="poster.svg"]')).toBeVisible();
	} finally {
		try {
			if (app) {
				const closed = app.waitForEvent("close", { timeout: 5_000 });
				await app.evaluate(({ app }) => app.exit(0)).catch(() => {});
				await closed;
			}
		} finally {
			await fs.rm(profile, { recursive: true, force: true });
		}
	}
});
