import { once } from "node:events";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron } from "playwright";
import { en } from "../src/renderer/locales/en";
import { vi } from "../src/renderer/locales/vi";
import { appProfilePaths } from "../src/shared/profile-paths";
import type { RpcCommand } from "../src/shared/rpc-types";

for (const language of ["vi", "en"] as const) {
	test(`session controls are independent and start guided goals (${language})`, async () => {
		const t = language === "vi" ? vi : en;
		const profile = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-session-controls-"));
		const userData = appProfilePaths(profile, false).userData;
		const record = path.join(profile, "commands.jsonl");
		await fs.mkdir(userData, { recursive: true });
		await fs.writeFile(path.join(userData, "prefs.json"), JSON.stringify({ language, firstRunComplete: true }));
		const smallWindow = language === "vi";
		const env = {
			...process.env,
			WISA_PROFILE_ROOT: profile,
			OMP_SIDECAR: "source",
			OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
			OMP_BUNDLED_OMP: path.resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
			OMP_GUI_TEST_RECORD: record,
			OMP_GUI_TEST_CONTEXT_WINDOW: smallWindow ? "128000" : "2000000",
		};
		Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
		const app = await electron.launch({ args: [path.resolve(".")], env });
		const commands = async (): Promise<RpcCommand[]> =>
			(await fs.readFile(record, "utf8"))
				.trim()
				.split("\n")
				.map(line => JSON.parse(line) as RpcCommand);
		try {
			const mainPage = () =>
				app
					.windows()
					.find(page => !page.isClosed() && new URL(page.url()).pathname.endsWith("/renderer/index.html"));
			await expect.poll(() => mainPage() !== undefined).toBe(true);
			const page = mainPage();
			if (!page) throw new Error("Main renderer did not open");
			const errors: string[] = [];
			page.on("pageerror", error => errors.push(error.message));
			await expect
				.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status)
				.toBe("ready");
			const mainWindow = await app.browserWindow(page);
			await mainWindow.evaluate(window => window.setContentSize(1536, 1088));
			const context = page.getByRole("button", { name: t["contextStrategy.title"], exact: true });
			const defaultThreshold = t["contextStrategy.at"].replace("{tokens}", smallWindow ? "25.6k" : "400.0k");
			await expect(context).toContainText(defaultThreshold);
			await context.click();
			const at = page.getByRole("radiogroup", { name: t["contextStrategy.compactAt"], exact: true });
			const automatic = at.getByRole("radio", { name: t["contextStrategy.auto"], exact: true });
			const early = at.getByRole("radio", { name: "20%", exact: true });
			const later = at.getByRole("radio", { name: "80%", exact: true });
			await expect(early).toBeChecked();
			await expect(automatic).not.toBeChecked();
			await expect(at.getByRole("radio", { name: "10%", exact: true })).toHaveCount(0);
			await later.click();
			const explicitThreshold = t["contextStrategy.at"].replace("{tokens}", smallWindow ? "102.4k" : "1.6M");
			await expect(context).toContainText(explicitThreshold);
			await expect(later).toBeChecked();
			await expect(early).not.toBeChecked();
			await automatic.click();
			const autoThreshold = t["contextStrategy.at"].replace("{tokens}", smallWindow ? "108.8k" : "400.0k");
			await expect(context).toContainText(autoThreshold);
			await expect(automatic).toBeChecked();
			await context.click();
			await expect(at).toHaveCount(0);
			const trigger = page.locator("[data-session-controls-trigger]");
			const controls = page.getByRole("complementary", { name: t["modesPanel.title"], exact: true });
			const composer = page.locator(".omp-composer-box textarea");
			await composer.fill("Keep this draft");
			await expect(page.getByRole("button", { name: t["input.plan.title"], exact: true })).toHaveCount(0);
			await trigger.click();
			await controls.locator("summary").filter({ hasText: t["input.more.label"] }).click();
			await controls.getByRole("switch", { name: t["input.plan.label"], exact: true }).click();
			await expect(controls.getByRole("switch", { name: t["input.plan.label"], exact: true })).toBeChecked();
			await expect(page.getByRole("button", { name: t["input.plan.title"], exact: true })).toHaveAttribute(
				"aria-pressed",
				"true",
			);
			await controls.getByRole("button", { name: t["modesPanel.close"], exact: true }).click();
			await expect(controls).toHaveCount(0);
			await trigger.click();
			await expect(controls).toBeVisible();
			await expect(page.locator(".omp-dialog-overlay")).toHaveCount(0);
			await expect(
				controls.getByRole("button", { name: t["modesPanel.goal.guidedStart"], exact: true }),
			).toBeEnabled();
			await expect(
				controls.getByRole("heading", { name: t["modesPanel.goal.guidedQuestion"], exact: true }),
			).toBeVisible();
			await controls.getByRole("button", { name: t["modesPanel.goal.guidedStart"], exact: true }).click();
			await expect(controls).toHaveCount(0);
			await expect
				.poll(async () =>
					(await commands()).some(command => command.type === "guided_goal" && command.initial === undefined),
				)
				.toBe(true);
			await expect(composer).toHaveValue("Keep this draft");
			await trigger.click();
			await expect(controls).toBeVisible();
			await expect
				.poll(() =>
					page.locator(".omp-session-pane[data-active='true']").evaluate(node => {
						const chat = node.querySelector(".omp-session-conversation")!.getBoundingClientRect();
						const panel = node.querySelector(".omp-session-controls")!.getBoundingClientRect();
						return chat.width >= 560 && chat.right <= panel.left + 1;
					}),
				)
				.toBe(true);
			await page.screenshot({ path: `test-results/session-controls-${language}-goal.png`, animations: "disabled" });
			await composer.click();
			await expect(controls).toHaveCount(0);
			await expect(composer).toBeFocused();
			await expect(composer).toHaveValue("Keep this draft");
			await trigger.click();
			await expect(controls).toBeVisible();
			await trigger.click();
			await expect(controls).toHaveCount(0);
			await trigger.click();
			await composer.fill("Draft remains editable");
			await expect(controls).toBeVisible();
			await controls.getByRole("tab", { name: t["modesPanel.tabs.loop"], exact: true }).click();
			await controls.getByRole("switch", { name: t["modesPanel.loop.toggleLabel"], exact: true }).click();
			await expect(
				controls.getByRole("switch", { name: t["modesPanel.loop.toggleLabel"], exact: true }),
			).toBeChecked();
			await controls.getByRole("tab", { name: t["modesPanel.tabs.vibe"], exact: true }).click();
			await controls.getByRole("switch", { name: t["modesPanel.vibe.toggleLabel"], exact: true }).click();
			await expect(
				controls.getByRole("switch", { name: t["modesPanel.vibe.toggleLabel"], exact: true }),
			).toBeChecked();
			await controls.getByRole("button", { name: t["modesPanel.close"], exact: true }).click();
			await expect(controls).toHaveCount(0);
			await expect(trigger).toBeFocused();
			await page.getByRole("button", { name: t["titlebar.togglePanel"], exact: true }).click();
			const inspector = page.locator(".omp-inspector");
			await expect(inspector).toBeVisible();
			await trigger.click();
			await expect(controls).toBeVisible();
			await expect(inspector).toBeVisible();
			await expect(inspector).toHaveAttribute("data-motion", "idle");
			const inspectorBounds = await inspector.boundingBox();
			await controls.getByRole("tab", { name: t["modesPanel.tabs.goal"], exact: true }).click();
			const idea = controls.getByRole("textbox", { name: t["modesPanel.goal.guidedInputLabel"], exact: true });
			await idea.fill("Ship reliable sync");
			await idea.press("Shift+Enter");
			await idea.press("a");
			await expect(idea).toHaveValue("Ship reliable sync\na");
			await idea.dispatchEvent("keydown", { key: "Enter", code: "Enter", isComposing: true });
			await expect(idea).toBeVisible();
			expect((await commands()).filter(command => command.type === "guided_goal")).toHaveLength(1);
			await idea.fill("Ship reliable sync");
			await idea.press("Enter");
			await expect(controls).toHaveCount(0);
			await expect
				.poll(async () =>
					(await commands()).some(
						command => command.type === "guided_goal" && command.initial === "Ship reliable sync",
					),
				)
				.toBe(true);
			await expect(
				page.getByText(t["chat.commandActivated"].replace("{command}", "/guided-goal"), { exact: true }),
			).toHaveCount(2);
			await expect(
				page.locator(".omp-transcript-content").getByText("Ship reliable sync", { exact: true }),
			).toBeVisible();
			await expect(
				page.getByText("Internal interview instructions must not appear in chat.", { exact: true }),
			).toHaveCount(0);
			await expect(inspector).toBeVisible();
			expect(await inspector.boundingBox()).toEqual(inspectorBounds);
			await expect(composer).toHaveValue("Draft remains editable");
			expect((await commands()).some(command => command.type === "set_goal")).toBe(false);
			await inspector.locator("header").getByRole("button", { name: t["common.close"], exact: true }).click();
			await mainWindow.evaluate(window => window.setContentSize(800, 720));
			const compact = page.locator("[data-run-settings-overflow-trigger]");
			if (await compact.isVisible()) await compact.click();
			await trigger.click();
			await expect(controls).toBeVisible();
			await expect.poll(() => controls.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
			await page.screenshot({
				path: `test-results/session-controls-${language}-narrow.png`,
				animations: "disabled",
			});
			await controls.getByRole("button", { name: t["modesPanel.close"], exact: true }).press("Escape");
			await expect(controls).toHaveCount(0);
			if (await compact.isVisible()) await compact.click();
			await trigger.click();
			await expect(controls).toBeVisible();
			await composer.click({ position: { x: 10, y: 10 } });
			await expect(controls).toHaveCount(0);
			await expect(composer).toBeFocused();
			expect(errors).toEqual([]);
		} finally {
			const exited = once(app.process(), "exit");
			await app.evaluate(({ app }) => app.exit(0));
			await exited;
			await fs.rm(profile, { recursive: true, force: true });
		}
	});
}
