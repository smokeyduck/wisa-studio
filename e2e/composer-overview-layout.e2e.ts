import { once } from "node:events";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron } from "playwright";
import { vi } from "../src/renderer/locales/vi";
import { appProfilePaths } from "../src/shared/profile-paths";
import { openSessionSwitcher } from "./session-switcher";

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
		const box = page.locator(".omp-composer-box");
		const columnError = (gutter: number) =>
			box.evaluate((node, inset) => {
				const pane = node.closest(".omp-session-conversation")!.getBoundingClientRect();
				const editor = node.getBoundingClientRect();
				return Math.max(
					Math.abs(editor.width - Math.min(760, pane.width - 2 * inset)),
					Math.abs((editor.left + editor.right) / 2 - (pane.left + pane.right) / 2),
				);
			}, gutter);
		if (modelName === "Claude Fable 5.2") {
			await mainWindow.evaluate(win => win.setContentSize(1536, 1088));
			await expect.poll(() => columnError(32)).toBeLessThanOrEqual(1);
			const level = page.locator('[data-tour="thinking"]');
			const policy = page.locator('[data-tour="approvals"]');
			const toolbar = box.locator(".omp-composer-toolbar");
			await expect(toolbar.getByTestId("composer-mic")).toBeVisible();
			const attach = toolbar.getByRole("button", { name: vi["input.attach"], exact: true });
			const chooser = page.waitForEvent("filechooser");
			await attach.click();
			await (await chooser).setFiles([]);
			await expect(toolbar.getByRole("menu")).toHaveCount(0);
			await model.click();
			await expect(page.locator("#omp-model-picker")).toBeVisible();
			await expect(level).toHaveAttribute("aria-expanded", "false");
			await page.keyboard.press("Escape");
			await expect(page.locator("#omp-model-picker")).toHaveCount(0);
			await expect(level.getByText(vi["input.thinking.name.medium"], { exact: true })).toBeInViewport();
			await expect(level).toHaveText(vi["input.thinking.name.medium"]);
			await expect(level.locator('[data-filled="true"]')).toHaveCount(2);
			await expect(policy.getByText(vi["input.approval.yolo"], { exact: true })).toBeInViewport();
			await expect(policy).toHaveText(vi["input.approval.yolo"]);
			await expect(policy).toHaveAttribute("data-warning", "true");
			await level.click();
			await expect(model).toHaveAttribute("aria-expanded", "false");
			const slider = page.getByRole("slider", { name: vi["input.thinking.label"], exact: true });
			await slider.press("End");
			await slider.press("Escape");
			await expect(level.getByText(vi["input.thinking.name.high"], { exact: true })).toBeInViewport();
			await expect(level.locator('[data-filled="true"]')).toHaveCount(3);
			await page.locator(".omp-composer-box").screenshot({ path: "test-results/composer-run-indicators-vi.png" });
			await mainWindow.evaluate(win => win.setContentSize(800, 900));
			await expect(level.getByText(vi["input.thinking.name.high"], { exact: true })).toBeInViewport();
			await expect(policy.getByText(vi["input.approval.yolo"], { exact: true })).toBeInViewport();
			await policy.click();
			await page.getByRole("menuitemradio", { name: new RegExp(`^${vi["input.approval.always-ask"]}`) }).click();
			await expect(policy.getByText(vi["input.approval.always-ask"], { exact: true })).toBeInViewport();
			await expect(policy).not.toHaveAttribute("data-warning");
			await page.locator(".omp-composer-box").screenshot({
				path: "test-results/composer-run-indicators-narrow-vi.png",
			});
			const more = toolbar.getByRole("button", { name: vi["input.more.label"], exact: true });
			await more.focus();
			await more.press("Enter");
			const menu = page.getByRole("menu");
			await expect(menu.getByRole("menuitem", { name: vi["input.history.title"] })).toBeVisible();
			await expect(menu.getByRole("menuitem", { name: vi["editor.title"] })).toBeVisible();
			await page.keyboard.press("Escape");
			await expect(more).toBeFocused();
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
		await expect.poll(() => columnError(14)).toBeLessThanOrEqual(1);
		const composer = page.locator(".omp-composer-box textarea");
		await expect(composer).toHaveAttribute("placeholder", vi["input.placeholder.idle"]);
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
			await mainWindow.evaluate(win => win.setContentSize(1536, 1000));
			const firstTab = await page.evaluate(async () => (await window.omp.tabs.list())[0]?.tabId);
			await page.getByRole("button", { name: vi["sidebar.newSession"], exact: true }).click();
			await expect.poll(() => page.evaluate(async () => (await window.omp.tabs.list()).length)).toBe(2);
			await openSessionSwitcher(page);
			await page.locator(`[id="omp-tab-${firstTab}"]`).click({ button: "right" });
			await page.getByRole("menuitem", { name: vi["tabs.menu.splitRight"], exact: true }).click();
			await page.keyboard.press("Escape");
			const toolbars = page.locator(".omp-session-pane .omp-composer-toolbar");
			await expect(toolbars).toHaveCount(2);
			await expect(page.getByRole("separator", { name: vi["split.resize"] })).toHaveAttribute(
				"aria-orientation",
				"vertical",
			);
			const layout = () =>
				toolbars.evaluateAll(nodes =>
					nodes.map(node => {
						const toolbar = node.getBoundingClientRect();
						const attach = node.querySelector('[data-tour="attachments"] button')!.getBoundingClientRect();
						const model = node.querySelector(".omp-composer-model")!.getBoundingClientRect();
						const effort = node.querySelector('[data-tour="thinking"]')!.getBoundingClientRect();
						const send = node.querySelector(".omp-send-button")!.getBoundingClientRect();
						return {
							width: toolbar.width,
							attachmentOffset: Math.abs(attach.bottom - send.bottom),
							effortOffset: Math.abs(effort.bottom - send.bottom),
							attachmentGap: model.left - attach.right,
							modelGap: Math.abs(model.right - effort.left),
							sendGap: send.left - effort.right,
							edgeOffset: Math.abs(send.right - toolbar.right),
							overflow: node.scrollWidth - node.clientWidth,
						};
					}),
				);
			const expectToolbarLayout = async (maxWidth = Infinity) => {
				await expect
					.poll(async () =>
						(await layout()).map(row => ({
							...row,
							fits:
								row.width < maxWidth &&
								row.attachmentOffset <= 1 &&
								row.effortOffset <= 1 &&
								row.attachmentGap > 0 &&
								row.modelGap <= 1 &&
								row.sendGap > 0 &&
								row.edgeOffset <= 1 &&
								row.overflow <= 1,
						})),
					)
					.toMatchObject([{ fits: true }, { fits: true }]);
			};
			await expectToolbarLayout();
			await page.screenshot({ path: test.info().outputPath("composer-split.png") });
			await mainWindow.evaluate(win => win.setContentSize(1160, 900));
			await expectToolbarLayout(27 * 16);
			for (const pane of await page.locator(".omp-session-pane").all()) {
				await expect(pane.locator('[data-tour="approvals"]')).toBeInViewport();
				await expect(pane.locator('[data-tour="thinking"]')).toBeInViewport();
			}
			await page.screenshot({ path: test.info().outputPath("composer-split-narrow.png") });

			const activePane = page.locator('.omp-session-pane[data-active="true"]');
			const activeLevel = activePane.locator('[data-tour="thinking"]');
			const otherLevel = page.locator('.omp-session-pane[data-active="false"] [data-tour="thinking"]');
			await expect(activeLevel).toHaveText(vi["input.thinking.name.high"]);
			await expect(otherLevel).toHaveText(vi["input.thinking.name.medium"]);
			const newSession = page.getByRole("button", { name: vi["sidebar.newSession"], exact: true });
			await newSession.focus();
			await page.keyboard.press("Tab");
			await expect(newSession).not.toBeFocused();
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

			const planMode = activePane.getByRole("button", { name: vi["input.plan.title"], exact: true, pressed: true });
			await activeComposer.press("Shift+Tab");
			await expect(planMode).toBeVisible();
			await expect(activeComposer).toHaveValue("/no-such-wisa-command");
			await activeComposer.press("Shift+Tab");
			await expect(planMode).toHaveCount(0);
		}
		expect(errors).toEqual([]);
	} finally {
		const child = app.process();
		if (child.exitCode === null) {
			const exited = once(child, "exit", { signal: AbortSignal.timeout(15_000) });
			await Promise.all([exited, app.evaluate(({ app }) => app.exit(0)).catch(() => undefined)]);
		}
		await fs.rm(profile, { recursive: true, force: true });
	}
}

for (const modelName of ["Claude Fable 5.2", "WISA Custom Provider Experimental Preview Claude Sonnet 5.5"]) {
	test(`overview and compact composer preserve content with ${modelName}`, async () => {
		await checkComposerOverviewLayout(modelName);
	});
}
