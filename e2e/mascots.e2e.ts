import { once } from "node:events";
import * as fs from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron, type Locator, type Page } from "playwright";
import { en } from "../src/renderer/locales/en";
import { OFFICE_THEME_FILE_LIMIT } from "../src/shared/office-theme-file";
import { appProfilePaths } from "../src/shared/profile-paths";
import { openSessionSwitcher } from "./session-switcher";

function launchOfficeApp(profile: string, project: string) {
	const env = {
		...process.env,
		WISA_PROFILE_ROOT: profile,
		OMP_SIDECAR: "source",
		OMP_SIDECAR_CLI: resolve("e2e/sidecar-fixture.ts"),
		OMP_GUI_TEST_MODEL_ID: "claude-sonnet-4",
		OMP_GUI_TEST_MODEL_NAME: "Fixture Sonnet",
	};
	Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
	return electron.launch({ args: [resolve("."), "--disable-gpu", "--disable-webgl", project], env });
}

async function openOfficeSettings(page: Page) {
	await page.locator("[data-sidebar-settings]").click();
	await page
		.locator('[data-tour="settings"]')
		.getByRole("button", { name: en["settings.tabs.office"], exact: true })
		.click();
}

async function disposeOfficeApp(profile: string, app?: ElectronApplication) {
	if (app) {
		const exited = once(app.process(), "exit");
		await app.evaluate(({ app }) => app.exit(0));
		await exited;
	}
	await fs.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}

async function expectMascotAboveTab(mascot: Locator) {
	await expect(mascot).toBeInViewport({ ratio: 1 });
	await expect
		.poll(() =>
			mascot.evaluate(node => {
				const rect = node.getBoundingClientRect();
				const frame = node.closest("[data-tab-pair]") ?? node.closest('[role="tab"]')!;
				const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + 2);
				const gap = frame.getBoundingClientRect().top - rect.bottom;
				return gap >= 0 && gap <= 1 && !!hit && node.contains(hit);
			}),
		)
		.toBe(true);
}

test("the offline agent company shares chat, activity and per-session mascots without WebGL", async () => {
	const info = test.info();
	const profile = await fs.mkdtemp(join(tmpdir(), "wisa-mascots-"));
	let app: ElectronApplication | undefined;
	try {
		const project = join(profile, "project");
		const { userData } = appProfilePaths(profile, false);
		await Promise.all([fs.mkdir(project), fs.mkdir(userData, { recursive: true })]);
		const prefsFile = join(userData, "prefs.json");
		await fs.writeFile(
			prefsFile,
			JSON.stringify({
				language: "en",
				firstRunComplete: true,
				onboarding: { tutorialCompleted: { v1: true } },
				theme: "light",
				themeName: "light",
			}),
		);
		app = await launchOfficeApp(profile, project);
		const page = await app.firstWindow();
		const errors: string[] = [];
		page.on("pageerror", error => errors.push(error.message));
		await page.setViewportSize({ width: 1536, height: 1088 });
		expect(await page.evaluate(() => document.createElement("canvas").getContext("webgl2") === null)).toBe(true);
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.route(/^https?:/, route => route.abort());
		const tabBar = page.getByRole("tablist", { name: en["tabs.strip"] });
		const tabs = tabBar.getByRole("tab");
		const first = tabs.first();
		const firstMascot = first.locator(".omp-tab-mascot");
		const firstCharacter = firstMascot.locator(".wisa-mascot-character");
		const settings = page.locator('[data-tour="settings"]');
		const officeSettings = settings.locator("[data-office-settings]");
		const visibility = officeSettings.getByRole("switch", { name: en["mascot.visible"] });
		const designTab = officeSettings.getByRole("tab", { name: en["mascot.design"], exact: true });
		const libraryTab = officeSettings.getByRole("tab", { name: en["mascot.gallery"], exact: true });
		const gallery = officeSettings.getByRole("tabpanel", { name: en["mascot.gallery"] });
		const preview = officeSettings.getByTestId("office-theme-preview").locator(".wisa-room-scene");
		const lighting = officeSettings.getByTestId("office-theme-lighting");
		const apply = officeSettings.getByTestId("office-theme-save");
		const reset = officeSettings.getByTestId("office-theme-reset");
		const openSettings = () => openOfficeSettings(page);
		const closeSettings = async () => {
			await page.keyboard.press("Escape");
			await expect(settings).toHaveCount(0);
		};
		const tabBarHeight = () => tabBar.evaluate(bar => bar.getBoundingClientRect().height);
		await openSessionSwitcher(page);
		await expect(first).toBeVisible();
		await expect(firstMascot).toHaveCount(0);
		await expect(page.locator(".omp-tab-mascot-perch")).toHaveCount(0);
		await openSettings();
		await expect(visibility).toHaveAttribute("aria-checked", "false");
		await expect(preview).toHaveAttribute("data-room-lighting", "night");
		await expect(preview).toHaveAttribute("data-office-columns", "3");
		await visibility.click();
		await expect(visibility).toHaveAttribute("aria-checked", "true");
		await closeSettings();
		await openSessionSwitcher(page);
		await expect(firstCharacter).toHaveCSS("animation-name", "wisa-mascot-rest");
		await expectMascotAboveTab(firstMascot);
		await page.keyboard.press("Escape");
		const command = page.locator("textarea").first();
		await command.fill("fixture running");
		await page.getByRole("button", { name: "Send (Enter)", exact: true }).click();
		await openSessionSwitcher(page);
		await expect(firstCharacter).toHaveCSS("animation-name", "wisa-mascot-work");
		await page.emulateMedia({ reducedMotion: "reduce" });
		await expect(firstCharacter).toHaveCSS("animation-name", "none");
		await page.getByRole("button", { name: "Abort", exact: true }).click();
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await openSessionSwitcher(page);
		await expect(firstCharacter).toHaveCSS("animation-name", "wisa-mascot-rest");
		await page.evaluate(() => window.omp.wallpaper.selectCommunity("indigo-drop"));
		const wallpaper = page.locator("video.omp-wallpaper-media");
		await expect(wallpaper).toHaveJSProperty("paused", false);

		await firstMascot.click();
		const office = page.getByRole("complementary", { name: en["mascot.office"] });
		await expect(office).toHaveCSS("background-color", /^rgb\(/);
		await expect(wallpaper).toHaveJSProperty("paused", true);
		const room = office.locator(".wisa-room-scene");
		const mainDesk = room.getByRole("button", { name: new RegExp(en["mascot.sessionAgent"]) });
		const roster = office.getByRole("region", { name: en["agentHub.title"] });
		const rosterRows = roster.locator(".wisa-office-people > li");
		const sessionAgent = roster.getByRole("button", { name: new RegExp(en["mascot.sessionAgent"]) });
		const floorRoom = (name: string) => room.locator("[data-office-room]").filter({ hasText: name });
		const yard = floorRoom(en["mascot.courtyard"]);
		const review = floorRoom(en["mascot.reviewRoom"]);
		const containsAgent = async (where: typeof yard) => {
			const [area, actor] = await Promise.all([where.boundingBox(), mainDesk.boundingBox()]);
			if (!area || !actor) return false;
			const feetX = actor.x + actor.width / 2;
			const feetY = actor.y + actor.height * 0.92;
			return feetX > area.x && feetX < area.x + area.width && feetY > area.y && feetY < area.y + area.height;
		};
		const chat = page.getByRole("region", { name: en["mascot.chat"] });
		const chatInput = chat.locator(".omp-composer-box textarea");
		const closeChat = chat.getByRole("button", { name: en["mascot.closeChat"], exact: true });
		const expectChatPlacement = async (pane: Locator) => {
			await expect
				.poll(() =>
					pane.evaluate(node => {
						const panel = node.getBoundingClientRect();
						const scene = document.querySelector("#wisa-mascot-office .wisa-room-scene")!.getBoundingClientRect();
						const office = document.querySelector("#wisa-mascot-office")!.getBoundingClientRect();
						return { top: Math.abs(panel.top - scene.top), right: Math.abs(panel.right - office.right) };
					}),
				)
				.toEqual({ top: 0, right: 0 });
		};
		await expect(mainDesk).toHaveAccessibleName(/Fixture Sonnet.*Anthropic/);
		await expect(mainDesk.locator(".wisa-office-nameplate")).toContainText("Fixture Sonnet");
		await expect(sessionAgent).toContainText("Anthropic");
		await expect(rosterRows).toHaveCount(1);
		await expect(floorRoom(en["mascot.mainRoom"])).toBeInViewport();
		await expect(yard).toBeInViewport();
		await expect(review).toBeInViewport();
		await expect.poll(() => containsAgent(yard)).toBe(true);
		await mainDesk.press("Enter");
		await expect(chatInput).toBeFocused();
		await expectChatPlacement(chat);
		await expect(wallpaper).toHaveJSProperty("paused", false);
		await page.evaluate(() => window.omp.wallpaper.clear());
		await expect(wallpaper).toHaveCount(0);
		await page.emulateMedia({ reducedMotion: "reduce" });
		const vibeState = () => page.evaluate(() => window.omp.rpc.command({ type: "get_vibe_mode" }));
		expect(await vibeState()).toMatchObject({ success: true, data: { enabled: true } });
		await chatInput.fill("fixture normal reply");
		await chat.getByRole("button", { name: "Send (Enter)", exact: true }).click();
		await expect(chat.locator(".omp-user-bubble").getByText("fixture normal reply", { exact: true })).toBeVisible();
		await expect(chat.locator("[data-office-reply]").getByText("Local fixture reply", { exact: true })).toBeVisible();
		await page.screenshot({ path: info.outputPath("chat.png") });
		await chat.locator("[data-session-controls-trigger]").click();
		await chat.getByRole("tab", { name: en["modesPanel.tabs.vibe"] }).click();
		const agentTeam = chat.getByRole("switch", { name: en["modesPanel.vibe.toggleLabel"] });
		await expect(agentTeam).toHaveAttribute("aria-checked", "true");
		await agentTeam.click();
		await expect(agentTeam).toHaveAttribute("aria-checked", "false");
		await chat.getByRole("button", { name: en["modesPanel.close"], exact: true }).click();
		await chatInput.fill("Draft from the office");
		await closeChat.click();
		await expect(chat).toHaveCount(0);
		await expect(office.locator("[data-office-chat-trigger]")).toBeFocused();
		await mainDesk.click();
		await expect(chatInput).toHaveValue("Draft from the office");
		expect(await vibeState()).toMatchObject({ success: true, data: { enabled: false } });
		await closeChat.click();

		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.evaluate(() => window.omp.rpc.command({ type: "prompt", message: "fixture delegate with routing" }));
		const activeScout = roster.getByRole("button", { name: /Fixture pinned review/ });
		const pendingScout = roster.getByRole("button", { name: /Fixture routed review/ });
		await expect(rosterRows).toHaveCount(4);
		await expect(sessionAgent).toContainText(en["titlebar.status.working"]);
		await expect(sessionAgent).toContainText("fixture delegate with routing");
		await expect(activeScout).toContainText(en["subagent.status.started"]);
		await expect(pendingScout).toContainText(en["subagent.status.pending"]);
		const summary = office.locator(".wisa-office-summary");
		await expect(summary).toContainText(`2 ${en["agents.activity.working"]}`);
		await expect(summary).toContainText(`2 ${en["agents.activity.waiting"]}`);
		const deskCharacter = mainDesk.locator(".wisa-mascot-character");
		await expect(deskCharacter).toHaveCSS("animation-name", "wisa-office-step");
		const scoutOnFloor = room.getByRole("button", { name: /Fixture pinned review/ });
		await expect(scoutOnFloor.locator(".wisa-office-paper")).toBeVisible();
		await page.emulateMedia({ reducedMotion: "reduce" });
		await expect(deskCharacter).toHaveCSS("animation-name", "none");
		await expect.poll(() => containsAgent(floorRoom(en["mascot.mainRoom"]))).toBe(true);
		await expect(floorRoom("scout")).toBeInViewport();
		await page.screenshot({ path: info.outputPath("workspace.png") });
		await pendingScout.click();
		await expect(pendingScout).toHaveAttribute("aria-pressed", "true");
		const agentChat = page.getByRole("region", {
			name: en["mascot.agentChat"].replace("{name}", "scout"),
			exact: true,
		});
		await expect(agentChat.getByText("The first review is complete.", { exact: true })).toBeVisible();
		await expect(agentChat.getByText("Private fixture reasoning.")).toHaveCount(0);
		await expect(agentChat.locator("textarea").filter({ visible: true })).toHaveCount(0);
		await expectChatPlacement(agentChat);
		await page.keyboard.press("Escape");
		await expect(agentChat).toHaveCount(0);
		await expect(pendingScout).toBeFocused();
		await expect(room.getByRole("button")).toHaveCount(4);
		await expect(room.getByRole("button", { pressed: true })).toHaveAccessibleName(
			new RegExp(en["subagent.status.pending"]),
		);
		await page.screenshot({ path: info.outputPath("robot.png") });
		await scoutOnFloor.click();
		await expect(agentChat.getByText("The first review is complete.", { exact: true })).toBeVisible();
		await agentChat.getByRole("button", { name: en["mascot.closeChat"], exact: true }).click();
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.evaluate(() =>
			window.omp.rpc.command({ type: "set_setting", path: "fixture.settleRouting", value: true }),
		);
		await expect(activeScout).toContainText(en["subagent.status.completed"]);
		await expect(pendingScout).toContainText(en["subagent.status.completed"]);
		await expect(scoutOnFloor.locator(".wisa-office-paper")).toBeVisible();
		await expect(scoutOnFloor.locator(".wisa-mascot-character")).toHaveCSS("animation-name", "wisa-office-step");
		await expect(sessionAgent).toContainText(en["titlebar.status.ready"]);
		await expect(deskCharacter).not.toHaveCSS("animation-name", "wisa-office-step");
		await page.evaluate(() => window.omp.rpc.command({ type: "prompt", message: "fixture question" }));
		await expect(sessionAgent).toContainText(en["tabs.needsReply"]);
		await expect(deskCharacter).toHaveCSS("animation-name", "wisa-office-step");
		await expect.poll(() => containsAgent(review)).toBe(true);
		await expect(deskCharacter).not.toHaveCSS("animation-name", "wisa-office-step");
		await expect(review).toHaveAttribute("data-highlight", "true");
		await page.screenshot({ path: info.outputPath("approval.png") });
		await mainDesk.locator(".wisa-office-paper").click();
		const question = chat.locator(".omp-question-dock");
		await question.getByRole("textbox").fill("staging");
		await question.getByRole("button", { name: en["extDialog.submit"], exact: true }).click();
		await expect(question).toHaveCount(0);
		await closeChat.click();
		await expect(sessionAgent).toContainText(en["titlebar.status.ready"]);
		const team = (value: string) =>
			page.evaluate(
				value => window.omp.rpc.command({ type: "set_setting", path: "fixture.officeTeam", value }),
				value,
			);
		await team("seed");
		await expect(rosterRows).toHaveCount(12);
		await expect(office.locator(".wisa-office-rooms")).toHaveCount(0);
		const board = office.locator(".wisa-office-heading [data-office-task-board]");
		const taskToggle = board.getByRole("button", { name: en["cmd.todo"], exact: true });
		await expect(taskToggle).toContainText("Review the build");
		await mainDesk.click();
		await expect(chatInput).toBeVisible();
		await expect(chat.locator("[data-todo-ribbon]")).toHaveCount(0);
		await taskToggle.hover();
		await expect(taskToggle).toHaveAttribute("aria-expanded", "false");
		await taskToggle.click();
		const todo = page.getByRole("region", { name: en["cmd.todo"], exact: true });
		await expect(todo.getByText("Review the build", { exact: true })).toHaveCount(1);
		const primaryTodos = todo.getByRole("region", { name: en["mascot.sessionAgent"], exact: true });
		await primaryTodos.getByRole("button", { name: /^Status:/ }).click();
		await expect
			.poll(async () => (await page.evaluate(() => window.omp.rpc.getState())).data)
			.toMatchObject({
				todoPhases: [{ name: "Build", tasks: [{ content: "Review the build", status: "completed" }] }],
			});
		const workerTodo = todo.getByRole("listitem").filter({ hasText: "Check the package manifest" });
		await expect(workerTodo).toContainText(en["todoPanel.status.inProgress"]);
		await page.screenshot({ path: info.outputPath("shared-todos.png"), animations: "disabled" });
		await taskToggle.click();
		await closeChat.click();
		await openSessionSwitcher(page);
		await expect(first.locator(".omp-tab-subagent-overflow")).toBeVisible();
		await first.locator(".omp-tab-subagent-overflow").click();
		await expect(rosterRows).toHaveCount(12);
		const builder1 = floorRoom("builder · 1");
		const builder2 = floorRoom("builder · 2");
		const auditor = floorRoom("auditor");
		await expect(builder1).toBeInViewport();
		await expect(builder2).toBeInViewport();
		await expect(auditor).toBeInViewport();
		await roster.getByRole("button", { name: /Team assignment 7/ }).click();
		const builderChat = page.getByRole("region", {
			name: en["mascot.agentChat"].replace("{name}", "builder"),
			exact: true,
		});
		await builderChat.getByRole("button", { name: en["mascot.closeChat"], exact: true }).click();
		await expect(builder2).toHaveAttribute("data-highlight", "true");
		await expect(room.getByRole("button", { name: /Team assignment 8/ })).toBeVisible();
		await expect(room.getByRole("button")).toHaveCount(12);
		await team("reuse");
		await expect(rosterRows).toHaveCount(12);
		await taskToggle.click();
		await expect(workerTodo).toContainText(en["todoPanel.status.completed"]);
		await taskToggle.click();
		const reassigned = roster.getByRole("button", { name: /Recheck the build/ });
		await reassigned.click();
		const reassignedActor = room.getByRole("button", { name: /Recheck the build/ });
		await expect(reassignedActor).toHaveAttribute("aria-pressed", "true");
		await expect(reassignedActor.locator(".wisa-mascot-character")).toHaveCSS("animation-name", "wisa-office-step");
		await expect(room.getByRole("button")).toHaveCount(12);
		await builderChat.getByRole("button", { name: en["mascot.closeChat"], exact: true }).click();
		await office.getByRole("button", { name: en["mascot.customize"] }).click();
		await libraryTab.click();
		await expect(gallery.getByRole("heading", { name: en["mascot.gallery"] })).toBeVisible();
		await expect(gallery.getByRole("button", { name: en["mascot.session"], exact: true })).toHaveAttribute(
			"aria-pressed",
			"true",
		);
		const file = gallery.locator('input[type="file"]');
		await file.setInputFiles({ name: "invalid.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg/>") });
		await expect(gallery.getByRole("alert")).toHaveText(en["mascot.importType"]);
		await expect(gallery.getByRole("button", { name: en["mascot.import"] })).toBeEnabled();
		const png = await fs.readFile("src/renderer/public/wisa-icon-64.png");
		await file.setInputFiles({
			name: "Lynx.png",
			mimeType: "image/png",
			buffer: png,
		});
		const lynx = gallery.getByRole("button", { name: "Lynx", exact: true });
		await lynx.click();
		await expect(lynx).toHaveAttribute("aria-pressed", "true");
		await page.emulateMedia({ reducedMotion: "no-preference" });
		const editAnimation = en["mascot.animation.editItem"].replace("{name}", "Lynx");
		await gallery.getByRole("button", { name: editAnimation }).click();
		const animationDialog = page.getByRole("dialog", { name: editAnimation });
		await expect(animationDialog).toBeVisible();
		const speed = animationDialog.locator('select[name="speed"]');
		await speed.focus();
		await page.keyboard.press("ControlOrMeta+k");
		await expect(speed).toBeFocused();
		await page.keyboard.press("Escape");
		await expect(animationDialog).toHaveCount(0);
		await expect(gallery.getByRole("button", { name: editAnimation })).toBeFocused();
		await gallery.getByRole("button", { name: editAnimation }).click();
		for (const pose of ["idle", "done", "waiting", "working"])
			await animationDialog.locator(`select[name=${pose}]`).selectOption("bounce");
		await speed.selectOption("1.5");
		const animationPreview = animationDialog.locator('.mascot-animation-preview [data-animation="bounce"]');
		await expect(animationPreview).toHaveAttribute("data-pose", "working");
		await expect(animationPreview.locator(".wisa-mascot-character")).not.toHaveCSS("animation-name", "none");
		await page.emulateMedia({ reducedMotion: "reduce" });
		await expect(animationPreview.locator(".wisa-mascot-character")).toHaveCSS("animation-name", "none");
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await animationDialog.getByRole("button", { name: en["common.save"], exact: true }).click();
		await expect(animationDialog).toHaveCount(0);
		await closeSettings();
		await expect(mainDesk.locator(".wisa-mascot")).toHaveAttribute("data-animation", "bounce");
		await openSessionSwitcher(page);
		await expect(firstMascot.locator(".wisa-mascot")).toHaveAttribute("data-animation", "bounce");
		await page.keyboard.press("Escape");
		await office.getByRole("button", { name: en["mascot.customize"] }).click();
		await designTab.click();
		await lighting.selectOption("day");
		await expect(preview).toHaveAttribute("data-room-lighting", "day");
		await apply.click();
		await expect(apply).toBeDisabled();
		const motion = officeSettings.getByRole("switch", { name: en["mascot.motion"] });
		await motion.click();
		await expect(motion).toHaveAttribute("aria-checked", "false");
		await page.screenshot({ path: info.outputPath("office-settings.png") });
		await closeSettings();
		await expect(mainDesk.locator("img")).toHaveJSProperty("naturalWidth", 64);
		await expect(room).toHaveAttribute("data-room-lighting", "day");
		await openSessionSwitcher(page);
		await expect(firstCharacter.locator("img")).toHaveJSProperty("naturalWidth", 64);
		await expect(firstCharacter).toHaveCSS("animation-name", "none");
		await page.keyboard.press("Escape");
		await sessionAgent.click();
		await expect(chat).toBeVisible();
		await expect(sessionAgent.locator("img")).toHaveJSProperty("naturalWidth", 64);
		await closeChat.click();
		await page.screenshot({ path: info.outputPath("day.png") });
		await page.setViewportSize({ width: 900, height: 760 });
		await sessionAgent.click();
		await expectChatPlacement(chat);
		await taskToggle.click();
		await expect
			.poll(() =>
				workerTodo.evaluate(node => {
					const { x, y, width, height } = node.getBoundingClientRect();
					return node.contains(document.elementFromPoint(x + width / 2, y + height / 2));
				}),
			)
			.toBe(true);
		await taskToggle.click();
		await closeChat.click();
		await builder1.scrollIntoViewIfNeeded();
		await expect(builder1).toBeInViewport({ ratio: 0.9 });
		await expect(builder2).toBeInViewport({ ratio: 0.9 });
		await expect(roster).toBeVisible();
		expect(await room.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
		await page.screenshot({ path: info.outputPath("compact.png") });
		await page.setViewportSize({ width: 1536, height: 1088 });
		await office.getByRole("button", { name: en["mascot.closeRoom"] }).press("Escape");
		await expect(office).toHaveCount(0);
		await expect(command).toBeVisible();
		await expect(command).toHaveValue("Draft from the office");
		expect(await vibeState()).toMatchObject({ success: true, data: { enabled: false } });

		const spawned = await page.evaluate(cwd => window.omp.tabs.spawn({ cwd }), project);
		expect(spawned?.tabId).toBeTruthy();
		await openSessionSwitcher(page);
		await expect(tabs).toHaveCount(2);
		const second = tabs.last();
		const secondMascot = second.locator(".omp-tab-mascot");
		await secondMascot.click();
		await expect(second).toHaveAttribute("aria-selected", "true");
		await expect(secondMascot.locator("img")).toHaveCount(0);
		await expect(rosterRows).toHaveCount(1);
		expect(await vibeState()).toMatchObject({ success: true, data: { enabled: false } });
		await expect(room).toHaveAttribute("data-room-lighting", "day");
		await firstMascot.click();
		await expect(rosterRows).toHaveCount(12);
		await office.getByRole("button", { name: en["mascot.closeRoom"] }).press("Enter");
		await expect(office).toHaveCount(0);
		await expect(firstMascot).toBeFocused();
		await second.click({ button: "right" });
		await page.getByRole("menuitem", { name: en["tabs.menu.splitRight"], exact: true }).click();
		await openSessionSwitcher(page);
		const pair = page.locator("[data-tab-pair]");
		await expect(pair.getByRole("tab")).toHaveCount(2);
		await expect(pair.locator(".omp-tab-mascot")).toHaveCount(2);
		await expectMascotAboveTab(firstMascot);
		await expectMascotAboveTab(secondMascot);
		await tabBar.screenshot({ path: info.outputPath("split-tab-mascots.png") });
		await firstMascot.click();
		await mainDesk.click();
		await expect(chatInput.filter({ visible: true })).toHaveCount(1);
		await expect(chatInput.filter({ visible: true })).toHaveValue("Draft from the office");
		expect(await vibeState()).toMatchObject({ success: true, data: { enabled: false } });
		await closeChat.click();
		await office.getByRole("button", { name: en["mascot.closeRoom"] }).click();
		await expect(page.locator(".omp-session-pane:visible .omp-composer-box textarea")).toHaveCount(2);

		const persisted = JSON.parse(await fs.readFile(prefsFile, "utf8"));
		expect(persisted.mascots).toMatchObject({
			visible: true,
			motion: false,
			theme: { lighting: "day" },
			custom: [{ name: "Lynx" }],
		});
		await page.reload();
		await openSessionSwitcher(page);
		await expect(tabs).toHaveCount(2);
		await expect(firstCharacter.locator("img")).toBeVisible();
		const beforeHiding = await tabBarHeight();
		await firstMascot.click();
		await expect(room).toHaveAttribute("data-room-lighting", "day");
		await expect(mainDesk.locator(".wisa-mascot")).toHaveAttribute("data-animation", "bounce");
		await office.getByRole("button", { name: en["mascot.customize"] }).click();
		await designTab.click();
		const columns = officeSettings.getByTestId("office-theme-columns");
		const floorFile = officeSettings.getByTestId("office-theme-import");
		const artwork = officeSettings.getByTestId("office-theme-artwork");
		const previewArtwork = preview.locator(".wisa-office-artwork");
		await floorFile.setInputFiles({ name: "wrong.json", mimeType: "application/json", buffer: Buffer.from("{}") });
		await expect(officeSettings.getByRole("alert")).toHaveText(en["mascot.themeInvalidFile"]);
		await floorFile.setInputFiles({
			name: "large.json",
			mimeType: "application/json",
			buffer: Buffer.alloc(OFFICE_THEME_FILE_LIMIT + 1, 32),
		});
		await expect(officeSettings.getByRole("alert")).toHaveText(en["mascot.themeFileTooLarge"]);
		await columns.selectOption("2");
		await officeSettings
			.getByRole("button", {
				name: en["mascot.themeMoveEarlier"].replace("{name}", en["mascot.courtyard"]),
			})
			.click();
		await expect(officeSettings.getByTestId("office-theme-room-order").getByRole("listitem").first()).toContainText(
			en["mascot.courtyard"],
		);
		await officeSettings.getByTestId("office-theme-color-corridor").fill("#775544");
		await expect(preview).toHaveCSS("--scene-corridor", "#775544");
		await artwork.setInputFiles({ name: "floor.svg.png", mimeType: "image/png", buffer: Buffer.from("<svg/>") });
		await expect(officeSettings.getByRole("alert")).toHaveText(en["mascot.themeInvalidArtwork"]);
		await artwork.setInputFiles({ name: "floor.png", mimeType: "image/png", buffer: png });
		await expect(previewArtwork).toHaveJSProperty("naturalWidth", 64);
		await expect(preview).toHaveAttribute("data-office-columns", "2");
		await expect(room).toHaveAttribute("data-office-columns", "3");
		const exportedFile = join(profile, "shared-office.json");
		await app.evaluate(({ dialog }, filePath) => {
			dialog.showSaveDialog = async () => ({ canceled: false, filePath });
		}, exportedFile);
		const exportButton = officeSettings.getByTestId("office-theme-export");
		await exportButton.click();
		await expect(exportButton).toBeEnabled();
		const saved = JSON.parse(await fs.readFile(exportedFile, "utf8"));
		expect(saved).toEqual({
			kind: "wisa-office-theme",
			version: 1,
			theme: {
				lighting: "day",
				layout: { columns: 2, rooms: ["garden", "coordination", "review"] },
				colors: { corridor: "#775544" },
				artwork: `data:image/png;base64,${png.toString("base64")}`,
			},
		});
		await apply.click();
		await expect(room).toHaveAttribute("data-office-columns", "2");
		await expect(room.locator("[data-office-room]").first()).toContainText(en["mascot.courtyard"]);
		await expect(room.locator(".wisa-office-artwork")).toHaveJSProperty("naturalWidth", 64);
		await reset.click();
		await expect(preview).toHaveAttribute("data-room-lighting", "night");
		await expect(room).toHaveAttribute("data-room-lighting", "day");
		await apply.click();
		await expect(room).toHaveAttribute("data-office-columns", "3");
		await expect(room).toHaveAttribute("data-room-lighting", "night");
		await expect(room.locator(".wisa-office-artwork")).toHaveCount(0);
		await closeSettings();
		await openSessionSwitcher(page);
		await expect(firstCharacter.locator("img")).toBeVisible();
		await page.keyboard.press("Escape");
		await office.getByRole("button", { name: en["mascot.customize"] }).click();
		await designTab.click();
		await floorFile.setInputFiles(exportedFile);
		await expect(previewArtwork).toHaveJSProperty("naturalWidth", 64);
		await expect(preview).toHaveAttribute("data-office-columns", "2");
		await expect(room).toHaveAttribute("data-office-columns", "3");
		await apply.click();
		await expect(room).toHaveAttribute("data-office-columns", "2");
		await expect(room).toHaveAttribute("data-room-lighting", "day");
		await page.setViewportSize({ width: 900, height: 760 });
		await expect(preview).toBeVisible();
		await expect(officeSettings.getByTestId("office-theme-columns")).toBeEnabled();
		expect(await officeSettings.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
		await page.screenshot({ path: info.outputPath("office-settings-compact.png") });
		await page.setViewportSize({ width: 1536, height: 1088 });
		await libraryTab.click();
		await gallery.getByRole("button", { name: "Delete Lynx", exact: true }).click();
		const deletion = page.getByRole("dialog", { name: en["mascot.deleteTitle"] });
		await deletion.getByRole("button", { name: en["common.delete"], exact: true }).click();
		await expect(lynx).toHaveCount(0);
		await expect(deletion).toHaveCount(0);
		await visibility.click();
		await expect(visibility).toHaveAttribute("aria-checked", "false");
		await closeSettings();
		await openSessionSwitcher(page);
		await expect(tabs).toHaveCount(2);
		await expect(firstMascot).toHaveCount(0);
		await expect(office).toHaveCount(0);
		await expect.poll(tabBarHeight).toBeLessThan(beforeHiding);
		await expect(page.locator(".omp-tab-mascot-perch")).toHaveCount(0);
		await page.reload();
		await openSessionSwitcher(page);
		await expect(tabs).toHaveCount(2);
		await expect(page.locator(".omp-tab-mascot-perch")).toHaveCount(0);
		await openSettings();
		await expect(visibility).toHaveAttribute("aria-checked", "false");
		await expect(preview).toHaveAttribute("data-office-columns", "2");
		await expect(previewArtwork).toHaveJSProperty("naturalWidth", 64);
		await visibility.click();
		await expect(visibility).toHaveAttribute("aria-checked", "true");
		await closeSettings();
		await openSessionSwitcher(page);
		await expect(firstMascot).toBeVisible();
		await expect(office).toHaveCount(0);
		expect(errors).toEqual([]);
	} finally {
		await disposeOfficeApp(profile, app);
	}
});

test("wrapped rows leave room for mascots without covering the preceding tabs", async () => {
	const profile = await fs.mkdtemp(join(tmpdir(), "wisa-mascot-rows-"));
	const project = join(profile, "project");
	const { userData } = appProfilePaths(profile, false);
	let app: ElectronApplication | undefined;
	try {
		await Promise.all([fs.mkdir(project), fs.mkdir(userData, { recursive: true })]);
		await fs.writeFile(
			join(userData, "prefs.json"),
			JSON.stringify({
				language: "en",
				firstRunComplete: true,
				tabRows: "multi",
				tabWidth: "wide",
				mascots: { visible: true, motion: false },
			}),
		);
		app = await launchOfficeApp(profile, project);
		const page = await app.firstWindow();
		await page.setViewportSize({ width: 600, height: 760 });
		await openSessionSwitcher(page);
		const strip = page.getByRole("tablist", { name: en["tabs.strip"] });
		const mascots = strip.locator(".omp-tab-mascot");
		await expect(mascots).toHaveCount(1);
		for (let i = 0; i < 2; i++) {
			await page.evaluate(cwd => window.omp.tabs.spawn({ cwd }), project);
		}
		await openSessionSwitcher(page);
		await expect(mascots).toHaveCount(3);
		await expect
			.poll(() =>
				strip.getByRole("tab").evaluateAll(tabs => {
					const frames = tabs.map(tab => tab.getBoundingClientRect());
					const gaps = frames.slice(1).flatMap((frame, i) => {
						if (frame.top === frames[i].top) return [];
						const mascot = tabs[i + 1].querySelector(".omp-tab-mascot")!.getBoundingClientRect();
						return [mascot.top - frames[i].bottom];
					});
					return gaps.length > 0 ? Math.min(...gaps) : -Infinity;
				}),
			)
			.toBeGreaterThanOrEqual(0);
		for (const mascot of await mascots.all()) await expectMascotAboveTab(mascot);
	} finally {
		await disposeOfficeApp(profile, app);
	}
});

test("turning off the Office hides mascots in both windows and survives later edits and reload", async () => {
	const profile = await fs.mkdtemp(join(tmpdir(), "wisa-office-windows-"));
	const project = join(profile, "project");
	const { userData } = appProfilePaths(profile, false);
	let running: ElectronApplication | undefined;
	try {
		await Promise.all([fs.mkdir(project), fs.mkdir(userData, { recursive: true })]);
		await fs.writeFile(
			join(userData, "prefs.json"),
			JSON.stringify({ language: "en", firstRunComplete: true, mascots: { visible: true, motion: true } }),
		);
		const app = await launchOfficeApp(profile, project);
		running = app;
		const page = await app.firstWindow();
		const isMain = (candidate: Page) => new URL(candidate.url()).pathname.endsWith("/renderer/index.html");
		const perches = (window: Page) => window.locator(".omp-tab-mascot-perch");
		const officeSwitch = (window: Page, name: string) =>
			window.locator("[data-office-settings]").getByRole("switch", { name, exact: true });
		await openSessionSwitcher(page);
		await expect(perches(page).first()).toBeVisible();
		await app.evaluate(({ Menu }) => {
			const item = Menu.getApplicationMenu()
				?.items.flatMap(menu => menu.submenu?.items ?? [])
				.find(item => item.label === "New Window");
			if (!item) throw new Error("New window menu item missing");
			Reflect.apply(item.click, item, []);
		});
		await expect.poll(() => app.windows().filter(isMain).length).toBe(2);
		const peer = app.windows().find(candidate => candidate !== page && isMain(candidate))!;
		await openSessionSwitcher(peer);
		await expect(perches(peer).first()).toBeVisible();
		await perches(peer).first().locator(".omp-tab-mascot").click();
		const peerOffice = peer.getByRole("complementary", { name: en["mascot.office"] });
		await expect(peerOffice).toBeVisible();
		await peer.keyboard.press("Escape");

		await openOfficeSettings(page);
		const visibility = officeSwitch(page, en["mascot.visible"]);
		await visibility.click();
		await expect(visibility).toHaveAttribute("aria-checked", "false");
		await page.keyboard.press("Escape");
		for (const window of [page, peer]) {
			await openSessionSwitcher(window);
			await expect(perches(window)).toHaveCount(0);
			await window.keyboard.press("Escape");
		}
		await expect(peerOffice).toHaveCount(0);

		await openOfficeSettings(peer);
		const peerVisibility = officeSwitch(peer, en["mascot.visible"]);
		const peerMotion = officeSwitch(peer, en["mascot.motion"]);
		await expect(peerVisibility).toHaveAttribute("aria-checked", "false");
		await peerMotion.click();
		await openOfficeSettings(page);
		await expect(officeSwitch(page, en["mascot.motion"])).toHaveAttribute("aria-checked", "false");
		for (const window of [page, peer]) {
			await window.keyboard.press("Escape");
			await openSessionSwitcher(window);
			await expect(perches(window)).toHaveCount(0);
			await window.keyboard.press("Escape");
		}

		await peer.reload();
		await openOfficeSettings(peer);
		await expect(peerVisibility).toBeEnabled();
		await expect(peerVisibility).toHaveAttribute("aria-checked", "false");
		await expect(peerMotion).toHaveAttribute("aria-checked", "false");
		await peer.keyboard.press("Escape");
		await openSessionSwitcher(peer);
		await expect(perches(peer)).toHaveCount(0);
	} finally {
		await disposeOfficeApp(profile, running);
	}
});

test("slash customization previews a full draft from both Office settings tabs before saving", async () => {
	const profile = await fs.mkdtemp(join(tmpdir(), "wisa-office-design-"));
	const project = join(profile, "project");
	const { userData } = appProfilePaths(profile, false);
	let app: ElectronApplication | undefined;
	try {
		await Promise.all([fs.mkdir(project), fs.mkdir(userData, { recursive: true })]);
		await fs.writeFile(
			join(userData, "prefs.json"),
			JSON.stringify({ language: "en", firstRunComplete: true, mascots: { visible: true, motion: false } }),
		);
		app = await launchOfficeApp(profile, project);
		const page = await app.firstWindow();
		await page.setViewportSize({ width: 1536, height: 1088 });
		const command = page.locator(".omp-composer-box textarea");
		const settings = page.locator("[data-office-settings]");
		const jsonInput = settings.getByTestId("office-design-json");
		const previewButton = settings.getByTestId("office-theme-open-preview");
		const inline = settings.getByTestId("office-theme-preview");
		const expanded = page.getByTestId("office-theme-preview-expanded");
		const apply = settings.getByTestId("office-theme-save");
		const submit = async (text: string) => {
			await command.fill(text);
			await command.press("Enter");
		};
		await submit("/customize-office");
		await expect(command).toHaveValue("/customize-office ");
		await command.press("Enter");
		await expect(jsonInput).toBeVisible();
		const previewJson = settings.getByTestId("office-design-preview");
		await jsonInput.fill('{"drawing":[{"kind":"image","href":"https://example.invalid"}]}');
		await previewJson.click();
		await expect(settings.getByRole("alert")).toHaveText(en["mascot.designInvalidJson"]);
		await expect(apply).toBeDisabled();
		await page.keyboard.press("Escape");
		await expect(settings).toHaveCount(0);
		const design = {
			lighting: "day",
			layout: { columns: 2, rooms: ["garden", "review", "coordination"] },
			colors: { ground: "#a09869" },
			name: "Atelier",
			roomNames: { garden: "Palm Court" },
			drawing: [
				{ kind: "rect", x: 0, y: 0, width: 1000, height: 1000, fill: "#113344" },
				{ kind: "path", d: "M10 10 L900 40 L400 800 Z", fill: "#faa440" },
			],
		};
		await submit(`/customize-office ${JSON.stringify(design)}`);
		await expect(jsonInput).toHaveValue(/Atelier/);
		await previewJson.click();
		await expect(inline.locator("[data-office-drawing]")).toBeVisible();
		await expect(inline.getByText("Palm Court", { exact: true })).toBeVisible();
		await previewButton.click();
		await expect(
			page.getByRole("dialog", { name: `${en["mascot.themePreview"]} — Atelier`, exact: true }),
		).toBeVisible();
		await expect(expanded.locator("[data-office-drawing] path")).toBeVisible();
		await page.screenshot({ path: test.info().outputPath("office-preview.png") });
		await page.keyboard.press("Escape");
		await expect(expanded).toHaveCount(0);
		await expect(previewButton).toBeFocused();
		await settings.getByRole("tab", { name: en["mascot.gallery"], exact: true }).click();
		await previewButton.click();
		await expect(expanded.getByText("Palm Court", { exact: true })).toBeVisible();
		await page.keyboard.press("Escape");
		const savedBefore = JSON.parse(await fs.readFile(join(userData, "prefs.json"), "utf8"));
		expect(savedBefore.mascots?.theme?.drawing).toBeUndefined();
		await settings.getByRole("tab", { name: en["mascot.design"], exact: true }).click();
		await apply.click();
		await expect(apply).toBeDisabled();
		await expect
			.poll(async () => JSON.parse(await fs.readFile(join(userData, "prefs.json"), "utf8")).mascots?.theme?.drawing)
			.toEqual(design.drawing);
		await page.keyboard.press("Escape");
		await expect(settings).toHaveCount(0);
		await openSessionSwitcher(page);
		await page.locator(".omp-tab-mascot").click();
		const office = page.getByRole("complementary", { name: en["mascot.office"] });
		await expect(office.getByRole("heading", { name: "Atelier" })).toBeVisible();
		await expect(office.getByText("Palm Court", { exact: true })).toBeVisible();
		await expect(office.locator("[data-office-drawing] path")).toBeVisible();
		await office.getByRole("button", { name: en["mascot.closeRoom"] }).click();
		await submit("/customize-office Add a crescent-shaped pond");
		await expect(settings.getByRole("textbox", { name: en["mascot.designDescription"] })).toHaveValue(
			"Add a crescent-shaped pond",
		);
		const response = await page.evaluate(() => window.omp.rpc.command({ type: "get_transcript" }));
		expect(JSON.stringify(response.data)).not.toContain("/customize-office");
	} finally {
		await disposeOfficeApp(profile, app);
	}
});
