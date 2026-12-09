import { once } from "node:events";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron } from "playwright";
import { en } from "../src/renderer/locales/en";
import { appProfilePaths } from "../src/shared/profile-paths";
import { openSessionSwitcher } from "./session-switcher";

// Geometry is checked in Electron: DOM-only tests cannot prove chat is not covered.
test("right sidebar docks in a wide single chat and overlays narrow or split panes", async () => {
	const profile = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "wisa-inspector-layout-")));
	const userData = appProfilePaths(profile, false).userData;
	const project = path.join(profile, "project");
	const loadingSession = path.join(project, "reopened-session.jsonl");
	await fs.mkdir(userData, { recursive: true });
	await fs.mkdir(project);
	await fs.writeFile(path.join(project, "inspector-project.txt"), "Active project files\n");
	await fs.writeFile(
		path.join(userData, "prefs.json"),
		JSON.stringify({ language: "en", firstRunComplete: true, onboarding: { tutorialCompleted: { v1: true } } }),
	);
	await fs.writeFile(
		loadingSession,
		`${JSON.stringify({ type: "session", version: 3, id: "reopened", timestamp: new Date().toISOString(), cwd: project })}\n`,
	);
	const env = {
		...process.env,
		WISA_PROFILE_ROOT: profile,
		OMP_SIDECAR: "source",
		OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
		OMP_GUI_TEST_HOLD_SESSION: loadingSession,
		OMP_BUNDLED_OMP: path.resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
	};
	Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
	const app = await electron.launch({ args: [".", project], env });
	try {
		await expect
			.poll(
				() =>
					app
						.windows()
						.some(page => !page.isClosed() && new URL(page.url()).pathname.endsWith("/renderer/index.html")),
				{ timeout: 30_000 },
			)
			.toBe(true);
		const page = app
			.windows()
			.find(page => !page.isClosed() && new URL(page.url()).pathname.endsWith("/renderer/index.html"));
		if (!page) throw new Error("Studio main renderer did not open");
		const mainWindow = await app.browserWindow(page);
		const errors: string[] = [];
		page.on("pageerror", error => errors.push(error.message));
		await page.waitForFunction(() => window.omp?.rpc != null);
		await expect.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status).toBe("ready");
		await mainWindow.evaluate(window => window.setContentSize(1280, 900));
		const firstTab = (await page.evaluate(() => window.omp.tabs.list()))[0].tabId;
		const review = page
			.locator(".omp-titlebar")
			.getByRole("button", { name: en["titlebar.togglePanel"], exact: true });
		await review.click();
		const initialInspector = page.locator('.omp-session-pane[data-active="true"] .omp-inspector');
		await expect(initialInspector.getByRole("button", { name: "Files", exact: true })).toHaveAttribute(
			"aria-pressed",
			"true",
		);
		await expect(initialInspector.locator('[data-tree-id="file:inspector-project.txt"]')).toBeVisible();
		await initialInspector.locator("header").getByRole("button", { name: en["common.close"], exact: true }).click();
		await page.evaluate(async () => {
			await window.omp.prefs.set("defaultPanelTab", "diff");
			await window.omp.prefs.set("lastPanelTab", null);
		});
		await page.reload();
		await page.getByRole("button", { name: "Right sidebar", exact: true }).click();
		await expect(initialInspector.getByRole("button", { name: "Changes", exact: true })).toHaveAttribute(
			"aria-pressed",
			"true",
		);
		await initialInspector.locator("header").getByRole("button", { name: en["common.close"], exact: true }).click();
		await page.evaluate(async () => {
			await window.omp.prefs.set("defaultPanelTab", "files");
			await window.omp.prefs.set("lastPanelTab", null);
		});
		await page.reload();
		const agent = await page.evaluate(cwd => window.omp.tabs.spawn({ cwd, kind: "agent" }), project);
		if (!agent?.tabId) throw new Error("Could not open the Agent fixture tab");
		await openSessionSwitcher(page);
		await page.locator(`[id="omp-tab-${agent.tabId}"]`).click();
		await page.keyboard.press("Escape");
		await expect.poll(async () => (await page.evaluate(() => window.omp.tabs.list())).length).toBe(2);
		const pane = page.locator('.omp-session-pane[data-active="true"]');
		const conversation = pane.locator(".omp-session-conversation");
		const inspector = pane.locator(".omp-inspector");
		const continueTodos = async () => {
			await expect
				.poll(() => page.evaluate(async () => (await window.omp.tabs.list()).find(tab => tab.active)?.status))
				.toBe("ready");
			const response = await page.evaluate(() => window.omp.rpc.prompt("fixture todo continuation"));
			if (!response.success) throw new Error(response.error);
		};
		await continueTodos();
		const todo = pane.locator("[data-todo-ribbon]");
		await expect(todo).toBeVisible();
		const expectTodoBounds = async () => {
			await expect(conversation.locator("[data-todo-ribbon]")).toHaveCount(1);
			const trigger = todo.locator(":scope > button");
			// An overlay inspector deliberately covers the right side of the conversation.
			await trigger.hover({ position: { x: 10, y: 12 } });
			await trigger.focus();
			await expect(trigger).toHaveAttribute("aria-expanded", "false");
			await trigger.press("Enter");
			await expect(trigger).toHaveAttribute("aria-expanded", "true");
			await expect
				.poll(() =>
					todo.evaluate(node => {
						const chat = node.closest(".omp-session-conversation")?.getBoundingClientRect();
						if (!chat) return false;
						return [node, node.querySelector(":scope > div")].every(element => {
							if (!element) return false;
							const bounds = element.getBoundingClientRect();
							return bounds.left >= chat.left - 1 && bounds.right <= chat.right + 1;
						});
					}),
				)
				.toBe(true);
			await trigger.press("Escape");
			await expect(trigger).toHaveAttribute("aria-expanded", "false");
		};
		const geometry = () =>
			pane.evaluate(node => {
				const chat = node.querySelector(".omp-session-conversation")?.getBoundingClientRect();
				const panel = node.querySelector(".omp-inspector")?.getBoundingClientRect();
				return {
					chatWidth: chat?.width ?? 0,
					chatRight: chat?.right ?? 0,
					panelLeft: panel?.left ?? 0,
					panelWidth: panel?.width ?? 0,
				};
			});
		const closedWidth = await conversation.evaluate(node => node.getBoundingClientRect().width);
		await mainWindow.evaluate(window => window.setContentSize(1280, 976));
		await page.getByRole("button", { name: "Right sidebar", exact: true }).click();
		await expect(inspector).toBeVisible();
		await expect(inspector.getByRole("button", { name: "Files", exact: true })).toHaveAttribute(
			"aria-pressed",
			"true",
		);
		await expect(inspector.locator('[data-tree-id="file:inspector-project.txt"]')).toBeVisible();
		await expect(inspector).toHaveAttribute("data-layout", "docked");
		await expect
			.poll(async () => {
				const bounds = await geometry();
				return (
					bounds.chatWidth >= 560 && bounds.chatWidth < closedWidth && bounds.chatRight <= bounds.panelLeft + 1
				);
			})
			.toBe(true);
		await expectTodoBounds();
		await page.screenshot({ path: "test-results/inspector-docked.png", animations: "disabled" });
		const divider = inspector.getByRole("separator");
		await divider.focus();
		await divider.press("Home");
		await expect(divider).toHaveAttribute("aria-valuenow", "360");
		const inspectorTabs = inspector.locator(":scope > header button[aria-pressed]");
		const expectSingleTabRow = async () => {
			await expect(inspectorTabs).toHaveCount(6);
			const tabs = inspector.locator(":scope > header .omp-segmented");
			const close = inspector.locator(":scope > header").getByRole("button", {
				name: en["common.close"],
				exact: true,
			});
			await expect(close).toBeInViewport({ ratio: 1 });
			const selected = tabs.getByRole("button", { pressed: true });
			const label = selected.locator("span");
			await expect(tabs.locator("button span")).toHaveCount(1);
			await expect(label).toHaveText((await selected.getAttribute("aria-label")) ?? "");
			await expect(label).toBeInViewport({ ratio: 1 });
			expect(
				await label.evaluate(node => {
					const range = document.createRange();
					range.selectNodeContents(node);
					const text = range.getClientRects();
					return text.length === 1 && text[0].width <= node.clientWidth + 1;
				}),
			).toBe(true);
			await expect
				.poll(() =>
					tabs.evaluate(node => {
						const style = getComputedStyle(node);
						const track = node.getBoundingClientRect();
						const buttons = [...node.querySelectorAll("button")].map(button => button.getBoundingClientRect());
						const close = node.nextElementSibling?.getBoundingClientRect();
						if (!close) return false;
						return (
							node.scrollWidth <= node.clientWidth &&
							Math.abs(buttons[0].left - track.left - parseFloat(style.paddingLeft)) <= 1 &&
							Math.abs(track.right - buttons[buttons.length - 1].right - parseFloat(style.paddingRight)) <= 1 &&
							buttons.every(button => Math.abs(button.top - close.top) <= 1) &&
							track.right <= close.left
						);
					}),
				)
				.toBe(true);
		};
		await expectSingleTabRow();
		const dockedBounds = await inspector.boundingBox();
		for (const button of await inspectorTabs.all()) {
			await button.click();
			await expect(button).toHaveAttribute("aria-pressed", "true");
			expect(await inspector.boundingBox()).toEqual(dockedBounds);
			await expectSingleTabRow();
		}
		await inspector.getByRole("button", { name: "Files", exact: true }).click();
		await divider.focus();
		await divider.press("ArrowLeft");
		const savedWidth = await divider.getAttribute("aria-valuenow");
		await expect.poll(() => page.evaluate(() => window.omp.prefs.get("gui.panelWidth"))).toBe(Number(savedWidth));
		await mainWindow.evaluate(window => window.setContentSize(800, 900));
		await expect
			.poll(async () => {
				const bounds = await geometry();
				return bounds.chatWidth > 0 && bounds.chatRight > bounds.panelLeft + 100;
			})
			.toBe(true);
		expect(await page.evaluate(() => window.omp.prefs.get("gui.panelWidth"))).toBe(Number(savedWidth));
		await expect(inspector).toHaveAttribute("data-layout", "overlay");
		await expect(inspector).toHaveCSS("backdrop-filter", "none");
		await expect(inspector).toHaveCSS("background-color", /^rgb\(\d+, \d+, \d+\)$/);
		await expectSingleTabRow();
		const narrowComposer = conversation.locator(".omp-composer-box textarea");
		await narrowComposer.click({ position: { x: 8, y: 8 } });
		await expect(narrowComposer).toBeFocused();
		await expect(inspector.getByRole("button", { name: "Files", exact: true })).toHaveAttribute(
			"aria-pressed",
			"true",
		);
		await expectTodoBounds();
		await page.screenshot({ path: "test-results/inspector-narrow.png", animations: "disabled" });
		await inspector.locator("header").getByRole("button", { name: en["common.close"], exact: true }).click();
		await expect(inspector).toHaveCount(0);
		await page.getByRole("button", { name: "Right sidebar", exact: true }).click();
		await mainWindow.evaluate(window => window.setContentSize(1280, 900));
		await expect
			.poll(async () => {
				const bounds = await geometry();
				return bounds.chatRight <= bounds.panelLeft + 1 && Math.abs(bounds.panelWidth - Number(savedWidth)) <= 1;
			})
			.toBe(true);
		await inspector.locator("header").getByRole("button", { name: en["common.close"], exact: true }).click();
		await expect.poll(() => conversation.evaluate(node => node.getBoundingClientRect().width)).toBe(closedWidth);
		await openSessionSwitcher(page);
		await page.locator(`[id="omp-tab-${firstTab}"]`).click({ button: "right" });
		await page.getByRole("menuitem", { name: "Split below", exact: true }).click();
		await page.keyboard.press("Escape");
		await expect(page.locator(".omp-session-pane")).toHaveCount(2);
		await expect(review).toHaveCount(0);
		await expect(page.locator("[data-pane-review]")).toHaveCount(2);
		await pane.getByRole("button", { name: "Right sidebar", exact: true }).click();
		await expect(inspector).toBeVisible();
		await expect(inspector.getByRole("button", { name: "Files", exact: true })).toHaveAttribute(
			"aria-pressed",
			"true",
		);
		await expect(inspector.locator('[data-tree-id="file:inspector-project.txt"]')).toBeVisible();
		await expect
			.poll(async () => {
				const bounds = await geometry();
				return bounds.chatWidth >= 920 && bounds.chatRight > bounds.panelLeft + 100;
			})
			.toBe(true);
		await expect(page.locator('.omp-session-pane[data-active="false"] .omp-inspector')).toHaveCount(0);
		await inspector.getByRole("button", { name: "Overview", exact: true }).click();
		await expect(inspector.locator(".omp-overview-scroll")).toBeVisible();
		await expect(inspector).toHaveAttribute("data-layout", "overlay");
		await expectSingleTabRow();
		await expect(page.locator('.omp-session-pane[data-active="false"] [data-todo-ribbon]')).toHaveCount(1);
		await expect(todo).toHaveCount(0);
		await continueTodos();
		await expect(todo).toBeVisible();
		await expectTodoBounds();
		const platform = await page.locator("html").getAttribute("data-platform");
		for (const value of ["darwin", "win32", "linux"]) {
			await page.locator("html").evaluate((node, value) => node.setAttribute("data-platform", value), value);
			await expect(inspector).toHaveCSS("background-color", /^rgb\(\d+, \d+, \d+\)$/);
			await expect(inspector).toHaveCSS("background-image", "none");
			await expect(inspector).toHaveCSS("backdrop-filter", "none");
		}
		await page.locator("html").evaluate((node, value) => {
			if (value === null) node.removeAttribute("data-platform");
			else node.setAttribute("data-platform", value);
		}, platform);
		await page.screenshot({ path: "test-results/inspector-split.png", animations: "disabled" });
		await inspector.locator("header").getByRole("button", { name: en["common.close"], exact: true }).click();
		await expect(inspector).toHaveCount(0);
		await mainWindow.evaluate(window => window.setContentSize(1536, 1088));
		await page.evaluate(() => document.documentElement.style.setProperty("--gui-font-size", "20px"));
		await openSessionSwitcher(page);
		const selectedPairTab = page.locator('[data-tab-pair] [role="tab"][aria-selected="true"]');
		await expect(selectedPairTab.locator("[data-tab-workspace]:not(.sr-only)")).toHaveText("project");
		await expect
			.poll(() =>
				selectedPairTab.evaluate(node => {
					const frame = node.getBoundingClientRect();
					const title = node.querySelector("[data-tab-title]")!.getBoundingClientRect();
					const workspace = node.querySelector("[data-tab-workspace]")!.getBoundingClientRect();
					return (
						title.top >= frame.top + 2 && workspace.top >= title.bottom && workspace.bottom <= frame.bottom - 2
					);
				}),
			)
			.toBe(true);
		await page.locator(".omp-tab-scroller").screenshot({
			path: "test-results/workspace-split-tabs.png",
			animations: "disabled",
		});
		const reopening = await page.evaluate(({ cwd, sessionPath }) => window.omp.tabs.spawn({ cwd, sessionPath }), {
			cwd: project,
			sessionPath: loadingSession,
		});
		if (!reopening?.tabId) throw new Error("Could not open the loading fixture tab");
		await openSessionSwitcher(page);
		await page.locator(`[id="omp-tab-${reopening.tabId}"]`).click();
		await page.keyboard.press("Escape");
		const transcript = conversation.locator(".omp-transcript-scroll");
		await expect(transcript).toHaveAttribute("aria-busy", "true");
		await expect(transcript.getByRole("status")).toHaveCount(0);
		await expect(conversation.locator(".omp-composer-box")).toBeVisible();
		await fs.writeFile(`${loadingSession}.ready`, "");
		await expect(transcript).toHaveAttribute("aria-busy", "false");
		expect(errors).toEqual([]);
	} finally {
		const exited = once(app.process(), "exit");
		await app.evaluate(({ app }) => app.exit(0));
		await exited;
		await fs.rm(profile, { recursive: true, force: true });
	}
});
