import { once } from "node:events";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron } from "playwright";
import { vi } from "../src/renderer/locales/vi";
import { appProfilePaths } from "../src/shared/profile-paths";

async function checkComposerOverviewLayout(modelName: string): Promise<void> {
	const profile = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-composer-overview-"));
	const userData = appProfilePaths(profile, false).userData;
	await fs.mkdir(userData, { recursive: true });
	await fs.writeFile(path.join(userData, "prefs.json"), JSON.stringify({ language: "vi", firstRunComplete: true }));
	const env = {
		...process.env,
		WISA_PROFILE_ROOT: profile,
		OMP_SIDECAR: "source",
		OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
		OMP_BUNDLED_OMP: path.resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
		OMP_GUI_TEST_MODEL_NAME: modelName,
	};
	Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
	const app = await electron.launch({ args: [path.resolve("out/main/index.js")], env });
	try {
		const page = await app.firstWindow();
		const errors: string[] = [];
		page.on("pageerror", error => errors.push(error.message));
		await expect.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status).toBe("ready");
		await page.emulateMedia({ reducedMotion: "reduce" });
		const mainWindow = await app.browserWindow(page);
		const model = page.locator("[data-model-picker-trigger]");
		if (modelName === "Claude Fable 5.2") {
			await mainWindow.evaluate(win => win.setContentSize(1536, 1088));
			const level = page.locator('[data-tour="thinking"]');
			const policy = page.locator('[data-tour="approvals"]');
			const geometry = (button: HTMLElement) => {
				const style = getComputedStyle(button);
				return [
					button.getBoundingClientRect().height,
					style.borderTopLeftRadius,
					style.borderTopRightRadius,
					style.borderBottomRightRadius,
					style.borderBottomLeftRadius,
				];
			};
			const modelGeometry = await model.evaluate(geometry);
			for (const control of [level, policy]) {
				await expect.poll(() => control.evaluate(geometry)).toEqual(modelGeometry);
			}
			await expect(level.getByText(vi["input.thinking.name.medium"], { exact: true })).toBeInViewport();
			await expect(level).toHaveText(vi["input.thinking.name.medium"]);
			await expect(level.locator('[data-filled="true"]')).toHaveCount(2);
			await expect(policy.getByText(vi["input.approval.yolo"], { exact: true })).toBeInViewport();
			await expect(policy).toHaveText(vi["input.approval.yolo"]);
			await expect(policy).toHaveAttribute("data-warning", "true");
			await level.click();
			const slider = page.getByRole("slider", { name: vi["input.thinking.label"], exact: true });
			await slider.press("End");
			await slider.press("Escape");
			await expect(level.getByText(vi["input.thinking.name.high"], { exact: true })).toBeInViewport();
			await expect(level.locator('[data-filled="true"]')).toHaveCount(3);
			await page.locator(".omp-composer-box").screenshot({ path: "test-results/composer-run-indicators-vi.png" });
			await mainWindow.evaluate(win => win.setContentSize(800, 900));
			await expect(level.getByText(vi["input.thinking.name.high"], { exact: true })).toBeInViewport();
			await expect(policy.getByText(vi["input.approval.yolo"], { exact: true })).toBeInViewport();
			await expect.poll(() => policy.evaluate(geometry)).toEqual(modelGeometry);
			await policy.click();
			await page.getByRole("menuitemradio", { name: new RegExp(`^${vi["input.approval.always-ask"]}`) }).click();
			await expect(policy.getByText(vi["input.approval.always-ask"], { exact: true })).toBeInViewport();
			await expect(policy).not.toHaveAttribute("data-warning");
			await page.locator(".omp-composer-box").screenshot({
				path: "test-results/composer-run-indicators-narrow-vi.png",
			});
			await mainWindow.evaluate(win => win.setContentSize(1280, 900));
			await expect(model).toHaveAttribute("aria-label", `${vi["input.model"]}: ${modelName}`);
			await expect
				.poll(() =>
					model.locator(".omp-composer-model-label").evaluate(node => {
						const text = node.querySelector("bdi");
						if (!text) throw new Error("Model label is missing");
						return Math.abs(node.getBoundingClientRect().width - text.getBoundingClientRect().width);
					}),
				)
				.toBeLessThanOrEqual(1);
			await page.screenshot({ path: "test-results/composer-short-model.png", animations: "disabled" });
		} else {
			await mainWindow.evaluate(win => win.setContentSize(1280, 900));
		}
		await page.getByRole("button", { name: vi["titlebar.togglePanel"], exact: true }).click();
		const inspector = page.locator(".omp-inspector");
		await inspector.getByRole("button", { name: vi["panel.tabs.overview"], exact: true }).click();
		const overview = inspector.locator(".omp-overview-scroll");
		await expect(inspector.getByRole("progressbar")).toBeVisible();
		await expect(inspector.getByText(vi["overview.servers.none"], { exact: true })).toBeVisible();
		await expect.poll(() => overview.evaluate(node => node.scrollHeight - node.clientHeight)).toBeLessThanOrEqual(1);
		await expect(
			inspector.getByRole("button", { name: vi["overview.servers.manage"], exact: true }),
		).toBeInViewport();
		await page.screenshot({ path: "test-results/composer-overview-1280.png", animations: "disabled" });

		const divider = inspector.getByRole("separator");
		await divider.press("End");
		await expect
			.poll(() =>
				inspector
					.locator(".omp-overview-grid")
					.evaluate(node => getComputedStyle(node).gridTemplateColumns.split(" ").length),
			)
			.toBe(2);
		await expect.poll(() => overview.evaluate(node => node.scrollHeight - node.clientHeight)).toBeLessThanOrEqual(1);
		await page.screenshot({ path: "test-results/overview-wide.png", animations: "disabled" });

		await divider.press("Home");
		await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(800, 560));
		await expect.poll(() => overview.evaluate(node => node.scrollHeight - node.clientHeight)).toBeGreaterThan(0);
		const manageMcp = inspector.getByRole("button", { name: vi["overview.servers.manage"], exact: true });
		await manageMcp.scrollIntoViewIfNeeded();
		await expect(manageMcp).toBeInViewport();
		await expect.poll(() => overview.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
		await page.screenshot({ path: "test-results/overview-short.png", animations: "disabled" });
		await inspector.locator("header").getByRole("button", { name: vi["common.close"], exact: true }).click();

		await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(600, 700));
		const composer = page.locator(".omp-composer-box textarea");
		await expect(composer).toHaveAttribute("placeholder", vi["input.placeholder.work"]);
		await expect.poll(() => composer.evaluate(node => node.scrollHeight - node.clientHeight)).toBeLessThanOrEqual(1);
		await expect(page.getByRole("button", { name: vi["input.plan.title"], exact: true })).toHaveCount(0);
		await expect(page.locator("[data-session-controls-trigger]")).toHaveAccessibleName(vi["modesPanel.title"]);
		await expect(model).toHaveAttribute("aria-label", `${vi["input.model"]}: ${modelName}`);
		if (modelName.startsWith("WISA ")) {
			await expect
				.poll(() =>
					model.locator(".omp-composer-model-label").evaluate(node => {
						const text = node.querySelector("bdi")?.firstChild;
						if (!text) return false;
						const range = document.createRange();
						const end = text.textContent?.length ?? 0;
						range.setStart(text, end - "Sonnet 5.5".length);
						range.setEnd(text, end);
						const suffix = range.getBoundingClientRect();
						const clip = node.getBoundingClientRect();
						return (
							node.scrollWidth > node.clientWidth && suffix.left >= clip.left && suffix.right <= clip.right + 1
						);
					}),
				)
				.toBe(true);
		}
		await page.screenshot({
			path: `test-results/composer-compact-${modelName.startsWith("WISA ") ? "long" : "short"}.png`,
			animations: "disabled",
		});
		await composer.fill("verylongtoken".repeat(40));
		await expect.poll(() => composer.evaluate(node => node.clientHeight)).toBeGreaterThan(44);
		await expect.poll(() => composer.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
		const longDraft = "Một dòng có dấu.\n".repeat(40);
		await composer.fill(longDraft);
		const metrics = () =>
			composer.evaluate(node => ({
				height: node.clientHeight,
				contentHeight: node.scrollHeight,
				paneHeight: node.closest(".omp-session-pane")!.clientHeight,
			}));
		const tall = await metrics();
		expect(tall.contentHeight).toBeGreaterThan(tall.height);
		expect(tall.height).toBeLessThanOrEqual(tall.paneHeight * 0.4 + 1);
		await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(600, 560));
		await expect.poll(async () => (await metrics()).height).toBeLessThan(tall.height);
		await expect(composer).toHaveValue(longDraft);
		await composer.fill("First line\nSecond line");
		await composer.evaluate((node: HTMLTextAreaElement) => node.setSelectionRange(6, 6));
		await page.keyboard.insertText("ô ");
		await expect(composer).toHaveValue("First ô line\nSecond line");
		await expect.poll(async () => (await metrics()).height).toBeLessThan(tall.height / 2);
		if (modelName === "Claude Fable 5.2") {
			await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
			await page.setViewportSize({ width: 1536, height: 1000 });
			const firstTab = await page.evaluate(async () => (await window.omp.tabs.list())[0]?.tabId);
			await page.getByRole("button", { name: vi["sidebar.mode.work"], exact: true }).click();
			await page.getByRole("button", { name: vi["sidebar.newWork"], exact: true }).click();
			await expect.poll(() => page.evaluate(async () => (await window.omp.tabs.list()).length)).toBe(2);
			await page.locator(`[id="omp-tab-${firstTab}"]`).click({ button: "right" });
			await page.getByRole("menuitem", { name: vi["tabs.menu.splitRight"], exact: true }).click();
			const toolbars = page.locator(".omp-session-pane .omp-composer-toolbar");
			await expect(toolbars).toHaveCount(2);
			await expect(page.getByRole("separator", { name: vi["split.resize"] })).toHaveAttribute(
				"aria-orientation",
				"vertical",
			);
			const rows = () =>
				toolbars.evaluateAll(nodes =>
					nodes.map(node => {
						const model = node.querySelector(".omp-composer-model")!.getBoundingClientRect();
						const settings = node.querySelector(".omp-composer-run-settings")!.getBoundingClientRect();
						const send = node.querySelector(".omp-send-button")!.getBoundingClientRect();
						const labels = node.querySelectorAll<HTMLElement>(".omp-run-indicator > span");
						return {
							offset: Math.round(model.top - settings.top),
							labelsFit:
								labels.length === 2 &&
								Array.from(labels).every(
									label => label.clientWidth > 0 && label.scrollWidth <= label.clientWidth,
								),
							sendFits: send.right <= node.getBoundingClientRect().right,
						};
					}),
				);
			await expect.poll(rows).toEqual([
				{ offset: 0, labelsFit: true, sendFits: true },
				{ offset: 0, labelsFit: true, sendFits: true },
			]);
			await page.screenshot({ path: test.info().outputPath("composer-split.png") });
			await page.setViewportSize({ width: 1100, height: 1000 });
			await expect
				.poll(async () =>
					(await rows()).every(({ offset, labelsFit, sendFits }) => offset > 0 && labelsFit && sendFits),
				)
				.toBe(true);
			await expect(toolbars.first().locator('[data-tour="approvals"]')).toBeInViewport();
			await page.screenshot({ path: test.info().outputPath("composer-split-narrow.png") });

			const activePane = page.locator('.omp-session-pane[data-active="true"]');
			const activeLevel = activePane.locator('[data-tour="thinking"]');
			const otherLevel = page.locator('.omp-session-pane[data-active="false"] [data-tour="thinking"]');
			await expect(activeLevel).toHaveText(vi["input.thinking.name.high"]);
			await expect(otherLevel).toHaveText(vi["input.thinking.name.medium"]);
			const workLane = page.getByRole("button", { name: vi["sidebar.mode.work"], exact: true });
			await workLane.focus();
			await page.keyboard.press("Tab");
			await expect(workLane).not.toBeFocused();
			await expect(activeLevel).toHaveText(vi["input.thinking.name.high"]);

			const activeComposer = activePane.locator(".omp-composer-box textarea");
			await activeComposer.fill("/sett");
			const suggestion = activePane.locator('[data-menu-active="true"]');
			await expect(suggestion).toContainText("/settings");
			await activeComposer.press("Tab");
			await expect(activeComposer).toHaveValue("/settings ");
			await expect(activeComposer).toBeFocused();
			await expect(suggestion).toHaveCount(0);
			await expect(activeLevel).toHaveText(vi["input.thinking.name.high"]);

			await activeComposer.fill("/no-such-wisa-command");
			await expect(suggestion).toHaveCount(0);
			await activeComposer.press("Tab");
			await expect(activeComposer).not.toBeFocused();
			await expect(activeComposer).toHaveValue("/no-such-wisa-command");
			await expect(activeLevel).toHaveText(vi["input.thinking.name.high"]);

			await activeComposer.press(process.platform === "darwin" ? "Meta+Shift+L" : "Control+Shift+L");
			await expect(activeLevel).toHaveText(vi["input.thinking.name.low"]);
			await expect(otherLevel).toHaveText(vi["input.thinking.name.medium"]);

			const planMode = activePane.locator("[data-composer-plan-mode]");
			await activeComposer.press("Shift+Tab");
			await expect(planMode).toBeVisible();
			await expect(activeComposer).toHaveValue("/no-such-wisa-command");
			await activeComposer.press("Shift+Tab");
			await expect(planMode).toHaveCount(0);
		}
		expect(errors).toEqual([]);
	} finally {
		const exited = once(app.process(), "exit");
		await app.evaluate(({ app }) => app.exit(0));
		await exited;
		await fs.rm(profile, { recursive: true, force: true });
	}
}

for (const modelName of ["Claude Fable 5.2", "WISA Custom Provider Experimental Preview Claude Sonnet 5.5"]) {
	test(`overview and compact composer preserve content with ${modelName}`, async () => {
		await checkComposerOverviewLayout(modelName);
	});
}
