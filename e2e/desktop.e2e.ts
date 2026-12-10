import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron, type Page } from "playwright";
import { en } from "../src/renderer/locales/en";
import { appProfilePaths } from "../src/shared/profile-paths";
import { openSessionSwitcher } from "./session-switcher";

let app: ElectronApplication;
let page: Page;
let profile: string;
let record: string;
const errors: string[] = [];
const legacyBrowserData = JSON.stringify({ tabs: { urls: ["https://example.com/"], active: 0 } });

async function command(text: string) {
	const composer = page.locator("textarea").first();
	await composer.fill(text);
	await page.getByRole("button", { name: "Send (Enter)", exact: true }).click();
}
async function recorded(type: string) {
	const text = await fs.readFile(record, "utf8").catch(() => "");
	return text
		.split("\n")
		.filter(Boolean)
		.map(line => JSON.parse(line))
		.filter(command => command.type === type);
}

test.beforeAll(async () => {
	profile = await fs.mkdtemp(path.join(os.tmpdir(), "omp-gui-audit-"));
	const project = path.join(profile, "project");
	const userData = appProfilePaths(profile, false).userData;
	await Promise.all([fs.mkdir(project), fs.mkdir(userData, { recursive: true })]);
	record = path.join(profile, "rpc.jsonl");
	await fs.writeFile(path.join(userData, "prefs.json"), JSON.stringify({ language: "en", firstRunComplete: true }));
	await fs.writeFile(path.join(userData, "browser-workspace.json"), legacyBrowserData);
	const fixture = path.resolve("e2e/sidecar-fixture.ts");
	const env = {
		...process.env,
		WISA_PROFILE_ROOT: profile,
		OMP_SIDECAR: "source",
		OMP_SIDECAR_CLI: fixture,
		OMP_BUNDLED_OMP: path.resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
		OMP_GUI_TEST_RECORD: record,
	};
	Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
	app = await electron.launch({
		args: [path.resolve("out/main/index.js"), project],
		env,
	});
	page = await app.firstWindow();
	page.on("pageerror", error => errors.push(error.message));
	await page.waitForFunction(() => window.omp?.rpc != null);
	await expect.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status).toBe("ready");
	await expect
		.poll(() => page.evaluate(() => window.omp.rpc.getState()))
		.toMatchObject({
			success: true,
			data: { cwd: project },
		});
	await page.screenshot({ path: "test-results/desktop-start.png", scale: "css", animations: "disabled" });
});

test.afterAll(async () => {
	// Test teardown bypasses the production quit confirmation.
	if (app) await app.evaluate(({ app }) => app.exit(0));
	if (record) await fs.copyFile(record, "test-results/desktop-rpc.jsonl").catch(() => {});
	if (profile) await fs.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});

test("conversation search opens its database on demand and keeps concurrent results in scope", async () => {
	const { userData, agentDir } = appProfilePaths(profile, false);
	const database = path.join(userData, "conversation-index.db");
	await expect(fs.stat(database)).rejects.toMatchObject({ code: "ENOENT" });
	const project = path.join(profile, "project");
	const directory = path.join(agentDir, "sessions", "search-fixture");
	await fs.mkdir(directory, { recursive: true });
	const sessionPath = path.join(directory, "search.jsonl");
	const timestamp = new Date().toISOString();
	const header = { type: "session", version: 3, id: "search-fixture", cwd: project, timestamp };
	const message = { type: "message", id: "u1", timestamp, message: { role: "user", content: "sample quartz" } };
	await fs.writeFile(sessionPath, `${JSON.stringify(header)}\n${JSON.stringify(message)}\n`);
	try {
		await expect
			.poll(() =>
				page.evaluate(
					({ project, other }) =>
						Promise.all([
							window.omp.sessions.searchConversations("sample quartz", project),
							window.omp.sessions.searchConversations("sample quartz", other),
							window.omp.sessions.searchConversations("absent phrase"),
						]),
					{ project, other: path.join(profile, "other") },
				),
			)
			.toMatchObject([
				{ results: [{ path: sessionPath }], indexed: 1 },
				{ results: [], indexed: 1 },
				{ results: [], indexed: 1 },
			]);
		await expect(fs.stat(database)).resolves.toBeDefined();
	} finally {
		await fs.rm(sessionPath, { force: true });
	}
});

test("missing-model setup opens the picker and stale startup warnings stay hidden after selection and reload", async () => {
	try {
		await page.evaluate(() => window.omp.rpc.setSetting("fixture.missingModel", true));
		await expect(page.getByText("Choose a model to get started", { exact: true })).toBeVisible();
		await expect(page.getByText("Configuration warning", { exact: true })).toHaveCount(0);
		await expect(page.getByText(/No default model selected/)).toHaveCount(0);
		await page.screenshot({ path: "test-results/model-setup.png", scale: "css", animations: "disabled" });
		await page.getByRole("button", { name: "Choose model", exact: true }).click();
		await page.getByRole("option").filter({ hasText: "Local fixture" }).click();
		await expect(page.getByText("Choose a model to get started", { exact: true })).toHaveCount(0);
		await expect(page.getByText("Configuration warning", { exact: true })).toHaveCount(0);
		await page.reload();
		await expect(page.locator("[data-model-picker-trigger]").filter({ hasText: "Local fixture" })).toBeVisible();
		await expect(page.getByText("Choose a model to get started", { exact: true })).toHaveCount(0);
		await expect(page.getByText(/No default model selected/)).toHaveCount(0);
		await page.screenshot({ path: "test-results/model-selected.png", scale: "css", animations: "disabled" });
	} finally {
		await page.evaluate(() => window.omp.rpc.setSetting("fixture.missingModel", false));
	}
});

test("the desktop does not start or expose an embedded agent browser", async () => {
	await expect(page.getByRole("button", { name: "Open WISA Browser", exact: true })).toHaveCount(0);
	expect(await page.evaluate(() => "browser" in window.omp)).toBe(false);
	expect(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(1);
	expect(await recorded("browser_host_start")).toHaveLength(0);
	const { userData } = appProfilePaths(profile, false);
	expect(await fs.readFile(path.join(userData, "browser-workspace.json"), "utf8")).toBe(legacyBrowserData);
});

test("delegation opens a read-only chat and later reuse keeps the original row", async () => {
	const scroll = page.locator(".omp-transcript-scroll");
	const cards = scroll.locator('[data-transcript-kind="subagent"] button[aria-haspopup="dialog"]');
	await command("fixture delegate");
	await expect(scroll.getByText("I'll delegate the first review.", { exact: true })).toBeVisible();
	await expect(scroll.getByText("Delegation complete.", { exact: true })).toBeVisible();
	await expect(cards).toHaveCount(1);
	await expect(cards.first()).toContainText("Review the local fixture");
	await expect(cards.first()).toContainText("Agent #1");
	await expect(cards.first()).toContainText("Sent a message");
	await scroll.hover();
	await page.mouse.wheel(0, -120);
	await expect(page.getByRole("button", { name: "Jump to latest", exact: true })).toHaveCount(0);

	await command("fixture reuse");
	await expect(scroll.getByText("I'll ask the same agent for another pass.", { exact: true })).toBeVisible();
	const last = scroll.getByText("Follow-up complete.", { exact: true });
	await expect(last).toBeInViewport();
	await expect(cards).toHaveCount(2);
	await expect(cards.first()).toContainText("Sent a message");
	await expect(cards.first()).not.toContainText("Reused");
	await expect(cards.last()).toContainText("Reused");
	await expect(cards.last()).toContainText("Sent a message");
	const lastBox = await last.boundingBox();
	const scrollBox = await scroll.boundingBox();
	if (!lastBox || !scrollBox) throw new Error("Missing transcript geometry");
	expect(scrollBox.y + scrollBox.height - lastBox.y - lastBox.height).toBeGreaterThanOrEqual(16);
	await page.screenshot({ path: "test-results/subagent-transcript.png", scale: "css", animations: "disabled" });

	await cards.last().click();
	const dialog = page.getByRole("dialog", { name: "Review the local fixture", exact: true });
	await expect(dialog.getByText("Review complete.", { exact: true })).toBeVisible();
	await dialog.getByRole("tab", { name: "Conversation", exact: true }).click();
	await expect(dialog.getByText("Review the local fixture.", { exact: true })).toBeVisible();
	await expect(dialog.getByText("The first review is complete.", { exact: true })).toBeVisible();
	await expect(dialog.getByText("Private fixture reasoning.", { exact: true })).toHaveCount(0);
	await expect(dialog.getByRole("button", { name: "Branch from here" })).toHaveCount(0);
	const bubble = await dialog.locator(".omp-user-bubble").boundingBox();
	const reply = await dialog.locator(".omp-assistant-turn .markdown-body").boundingBox();
	if (!bubble || !reply) throw new Error("Missing dialog message geometry");
	expect(bubble.x).toBeGreaterThan(reply.x);
	await dialog.screenshot({ path: "test-results/subagent-conversation.png", animations: "disabled" });
	await dialog.getByRole("button", { name: "Close" }).click();
	await expect(dialog).toHaveCount(0);
});

test("Jev model routing belongs to the delegated transcript card, not the composer", async () => {
	const scroll = page.locator(".omp-transcript-scroll");
	const cards = scroll.locator('[data-transcript-kind="subagent"] button[aria-haspopup="dialog"]');
	const routed = cards.filter({ hasText: "Fixture routed review" });
	const pinned = cards.filter({ hasText: "Fixture pinned review" });
	const kept = cards.filter({ hasText: "Fixture default review" });
	const composer = page.locator(".omp-composer-box");
	const choosing = "Choosing a model…";
	const selected = "Jev selected: Fixture review model";
	const routingNotice = /Choosing a model…|Jev selected:|Automatic routing selected:|Kept the default model route/;
	await command("fixture delegate with routing");
	try {
		await expect(routed.getByText(choosing, { exact: true })).toBeVisible();
		await expect(kept.getByText(choosing, { exact: true })).toBeVisible();
		await expect(pinned.getByText("- fixture/pinned-model", { exact: true })).toBeVisible();
		await expect(pinned.getByText(routingNotice)).toHaveCount(0);
		await expect(composer).toBeVisible();
		await expect(composer.getByText(routingNotice)).toHaveCount(0);
	} finally {
		await page.evaluate(() => window.omp.rpc.setSetting("fixture.settleRouting", true));
	}
	await expect(scroll.getByText("Routing reviews complete.", { exact: true })).toBeVisible();
	await expect(routed.getByText(selected, { exact: true })).toBeVisible();
	await expect(routed.getByText("- fixture/retry-model", { exact: true })).toBeVisible();
	await expect(kept.getByText("Kept the default model route", { exact: true })).toBeVisible();
	await expect(scroll.getByText(choosing, { exact: true })).toHaveCount(0);
	await expect(pinned).toBeVisible();
	await expect(pinned.getByText(routingNotice)).toHaveCount(0);
	await expect(composer.getByText(routingNotice)).toHaveCount(0);
});

test("shows the Handoff summary once without replaying the legacy command row", async () => {
	await command("fixture handoff output");
	for (let load = 0; load < 2; load++) {
		if (load > 0) await page.reload();
		await expect(page.getByText(/^Handed off/)).toHaveCount(1);
		await expect(page.getByText(/^Compaction complete\./)).toHaveCount(0);
	}
});

test("the Jobs panel receives focus and Escape closes it", async () => {
	await command("/jobs");
	const panel = page.getByRole("dialog", { name: en["jobs.title"], exact: true });
	await expect(panel).toBeVisible();
	await expect.poll(() => panel.evaluate(node => node.contains(document.activeElement))).toBe(true);
	await page.keyboard.press("Escape");
	await expect(panel).toHaveCount(0);
});

test("a finished turn with no reply is explicit and never resends the prompt", async () => {
	const before = (await recorded("prompt")).length;
	await command("fixture no reply");
	const notice = page.getByText("The model stopped without writing a final reply.", { exact: true });
	await expect(notice).toBeVisible();
	await expect(page.getByRole("button", { name: "Abort", exact: true })).toHaveCount(0);
	await command("fixture normal reply");
	await expect(page.getByText("Local fixture reply", { exact: true })).toBeVisible();
	await expect(notice).toHaveCount(0);
	expect((await recorded("prompt")).slice(before).map(entry => entry.message)).toEqual([
		"fixture no reply",
		"fixture normal reply",
	]);
});

test("a todo continuation keeps both replies and the saved reminder visible without reloading", async () => {
	await command("fixture todo continuation");
	await expect(page.getByText("I verified the buttons in Electron.", { exact: true })).toBeVisible();
	await expect(page.getByText("I fixed the two buttons.", { exact: true })).toBeVisible();
	await expect(page.getByText("Reminder 1/3", { exact: true })).toBeVisible();
});

test("opening sharing performs local preview only, upload needs a button click", async () => {
	await command("/share");
	const modal = page.getByRole("dialog");
	await expect(modal.getByRole("button", { name: "Upload and create link" })).toBeVisible();
	expect(await recorded("share_session")).toHaveLength(0);
	await modal.getByRole("button", { name: "Upload and create link" }).click();
	await expect(modal).toContainText("http://127.0.0.1/shared#local");
	expect(await recorded("share_session")).toHaveLength(1);
	await page.keyboard.press("Escape");
});

test("a running task keeps both send and stop reachable", async () => {
	await command("fixture running");
	await expect(page.getByRole("button", { name: "Abort", exact: true })).toBeVisible();
	const composer = page.locator("textarea").first();
	await composer.fill("queued instruction");
	await page.getByRole("button", { name: "Send (Enter)", exact: true }).click();
	await expect.poll(async () => (await recorded("steer")).length + (await recorded("follow_up")).length).toBe(1);
	await page.getByRole("button", { name: "Abort", exact: true }).click();
	await expect(composer).toHaveValue("");
});

test("composer keeps shortcuts in the send tooltip without adding an inline row", async () => {
	const box = page.locator(".omp-composer-box");
	const composer = box.locator("textarea");
	const send = box.getByRole("button", { name: "Send (Enter)", exact: true });
	await expect(send).toHaveAttribute("title", "Send (Enter) · New line (Shift + Enter)");
	await expect(box).not.toContainText("New line (Shift + Enter)");
	const modifier = process.platform === "darwin" ? "Meta" : "Control";
	const label = process.platform === "darwin" ? "Command + Enter" : "Ctrl + Enter";
	const before = (await recorded("follow_up")).length;
	await command("fixture running");
	const stop = page.getByRole("button", { name: "Abort", exact: true });
	try {
		await composer.fill("queue this after the current answer");
		await expect(send).toHaveAttribute("title", `Steer now (Enter) - Follow up after this turn (${label})`);
		await expect(box).not.toContainText("Follow up after this turn");
		await composer.press(`${modifier}+Enter`);
		await expect.poll(async () => (await recorded("follow_up")).length).toBe(before + 1);
	} finally {
		await stop.click();
	}
});

test("file drag keeps its drop target across descendants and attaches the local file", async () => {
	const filename = "drop-fixture.txt";
	const file = path.join(profile, filename);
	await fs.writeFile(file, "Local attachment fixture");
	const pane = page.locator(".omp-session-conversation");
	const transcript = pane.locator(".omp-transcript-scroll");
	const composer = pane.locator(".omp-composer-box textarea");
	const dropCard = pane.locator(".omp-file-drop-card");
	const attachment = pane.getByRole("button", { name: `Remove ${filename}`, exact: true });
	await page.evaluate(() => {
		const input = document.createElement("input");
		input.type = "file";
		input.id = "drag-test-file";
		input.hidden = true;
		document.body.appendChild(input);
	});
	const fixtureInput = page.locator("#drag-test-file");
	const text = await page.evaluateHandle(() => {
		const data = new DataTransfer();
		data.setData("text/plain", "ordinary drag");
		return data;
	});
	await fixtureInput.setInputFiles(file);
	const data = await fixtureInput.evaluateHandle((input: HTMLInputElement) => {
		const file = input.files?.[0];
		if (!file) throw new Error("Missing drag fixture");
		const transfer = new DataTransfer();
		transfer.items.add(file);
		return transfer;
	});
	try {
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await transcript.dispatchEvent("dragenter", { dataTransfer: text });
		await expect(dropCard).toHaveCount(0);
		await transcript.dispatchEvent("dragenter", { dataTransfer: data });
		await expect(dropCard).toHaveText("Drop files to attach");
		await expect(dropCard).not.toHaveCSS("transform", "none");
		await composer.dispatchEvent("dragenter", { dataTransfer: data });
		await transcript.dispatchEvent("dragleave", { dataTransfer: data });
		await expect(dropCard).toBeVisible();
		await composer.dispatchEvent("dragleave", { dataTransfer: data });
		await expect(dropCard).toHaveCount(0);
		await expect(attachment).toHaveCount(0);

		await page.emulateMedia({ reducedMotion: "reduce" });
		await transcript.dispatchEvent("dragenter", { dataTransfer: data });
		await expect(dropCard).toBeVisible();
		await expect(dropCard).toHaveCSS("transform", "none");
		await transcript.dispatchEvent("dragover", { dataTransfer: data });
		await transcript.dispatchEvent("drop", { dataTransfer: data });
		await expect(dropCard).toHaveCount(0);
		await expect(attachment).toBeVisible();
		await expect(composer).toBeFocused();
		await attachment.click();
	} finally {
		await Promise.all([data.dispose(), text.dispose(), fixtureInput.evaluate(node => node.remove())]);
		await page.emulateMedia({ reducedMotion: null });
		await fs.rm(file, { force: true });
	}
});

test("long approval remains complete and Enter is neutral", async () => {
	await command("fixture approval");
	const modal = page.getByRole("dialog");
	await expect(modal.locator("pre")).toContainText("critical final argument");
	await expect.poll(() => page.evaluate(() => document.activeElement?.textContent)).not.toBe("Approve");
	await page.keyboard.press("Escape");
	await expect(modal).toHaveCount(0);
	expect(errors).toEqual([]);
	const steersBefore = (await recorded("steer")).length;
	await command("fixture approval");
	const guidance = modal.getByLabel("Add guidance instead");
	await guidance.fill("Keep this draft after approval");
	await guidance.press("ArrowDown");
	await expect(modal.locator('[aria-live="polite"]')).toHaveText("Approve");
	await guidance.press("End");
	await guidance.pressSequentially(" edited");
	await expect(guidance).toHaveValue("Keep this draft after approval edited");
	await expect.poll(() => recorded("steer").then(items => items.length)).toBe(steersBefore);
	// Keep the production safety arm; send Enter exactly once.
	await page.waitForTimeout(510);
	await guidance.press("Enter");
	await expect(modal).toHaveCount(0);
	const composer = page.locator(".omp-composer-box textarea");
	await expect(composer).toHaveValue("Keep this draft after approval edited");
	expect((await recorded("steer")).length).toBe(steersBefore);
	await composer.fill("");
	await command("fixture approval");
	await guidance.fill("Use the safer alternative");
	await guidance.press("ArrowDown");
	await guidance.press("ArrowUp");
	await guidance.press("Enter");
	await expect(modal).toHaveCount(0);
	await expect
		.poll(() => recorded("steer").then(items => items.slice(steersBefore)))
		.toEqual([expect.objectContaining({ message: "Use the safer alternative" })]);
	await expect(composer).toHaveValue("");
	expect(errors).toEqual([]);
});

test("computer subcommand completion edits the draft without changing settings", async () => {
	const composer = page.locator(".omp-composer-box textarea");
	const choices = page.locator("button[data-menu-active]");
	const option = (name: string) => choices.filter({ has: page.getByText(name, { exact: true }) });
	const promptsBefore = (await recorded("prompt")).length;
	const writesBefore = (await recorded("set_setting")).length;
	const statusReads = async () =>
		(await recorded("get_settings")).filter(entry => entry.paths?.includes("computer.enabled")).length;
	const readsBefore = await statusReads();
	try {
		await composer.fill("");
		await composer.pressSequentially("/computer");
		for (const name of ["on", "off", "status"]) await expect(option(name)).toBeVisible();
		await composer.press("ArrowDown");
		await composer.press("Enter");
		await expect(composer).toHaveValue("/computer off ");

		await composer.fill("/computer ");
		for (const name of ["on", "off", "status"]) await expect(option(name)).toBeVisible();
		await composer.fill("/computer of");
		await expect(choices).toHaveCount(1);
		await option("off").click();
		await expect(composer).toHaveValue("/computer off ");
		expect(await statusReads()).toBe(readsBefore);

		await composer.fill("/computer sta");
		await expect(option("status")).toBeVisible();
		await composer.fill("/computer status");
		await expect(choices).toHaveCount(0);
		await composer.press("Enter");
		await expect.poll(statusReads).toBe(readsBefore + 1);
		await expect(composer).toHaveValue("");
		expect(await recorded("prompt")).toHaveLength(promptsBefore);
		expect(await recorded("set_setting")).toHaveLength(writesBefore);

		await composer.fill("/settings");
		await expect(option("/settings")).toBeVisible();
		await composer.fill("/settings ");
		await expect(choices).toHaveCount(0);
	} finally {
		await composer.fill("");
	}
});

test("Computer approval names the target and action and offers only a one-time decision", async () => {
	await command("fixture computer approval");
	const modal = page.getByRole("dialog");
	await expect(modal).toContainText("Target: Code — Editor (42)");
	await expect(modal).toContainText('Action: window("42").click(1, 2)');
	await expect(modal.getByRole("button", { name: "Approve", exact: true })).toBeVisible();
	await expect(modal.getByRole("button", { name: "Approve for this session" })).toHaveCount(0);
	await modal.getByRole("button", { name: "Deny", exact: true }).click();
	await expect(modal).toHaveCount(0);
});

test("settings expose direct navigation, translated search and independent display preferences", async () => {
	await page.getByRole("button", { name: "Settings", exact: true }).click();
	const settings = page.getByRole("dialog");
	const nav = settings.getByRole("navigation");
	await expect(nav.locator("[aria-expanded]")).toHaveCount(0);
	await expect(nav.getByRole("button", { name: "Security Center", exact: true })).toHaveCount(0);
	await expect(page.getByRole("complementary").getByRole("button", { name: /^Security Center/ })).toHaveCount(0);
	await nav.getByRole("button", { name: "General", exact: true }).click();
	await expect(settings).toContainText("Choose GUI theme");
	await page.screenshot({ path: "test-results/01-settings.png", scale: "css", animations: "disabled" });
	const search = settings.getByPlaceholder("Search settings…");
	await search.fill("压缩");
	await expect(settings).toContainText("Auto compaction");
	await search.fill("paste.largeMenuThreshold");
	await expect(settings).toContainText("paste");
	await page.keyboard.press("Escape");
	await expect(settings).toHaveCount(0);
});

test("voice and side question require an explicit start", async () => {
	const voiceBefore = (await recorded("live_start")).length;
	await command("/live");
	let modal = page.getByRole("dialog");
	await expect(modal).toBeVisible();
	expect(await recorded("live_start")).toHaveLength(voiceBefore);
	await page.screenshot({ path: "test-results/02-voice.png", scale: "css", animations: "disabled" });
	await page.keyboard.press("Escape");
	const before = (await recorded("btw")).length;
	await command("/btw explain the current approach");
	modal = page.getByRole("dialog");
	await expect(modal).toBeVisible();
	expect(await recorded("btw")).toHaveLength(before);
	await page.keyboard.press("Escape");
});

test("the right sidebar stays open until its close button is activated", async () => {
	const open = page.getByRole("button", { name: en["titlebar.togglePanel"], exact: true });
	const inspector = page.locator(".omp-inspector");
	const close = inspector.locator("header").getByRole("button", { name: en["common.close"], exact: true });
	const terminal = inspector.getByRole("button", { name: en["panel.tabs.terminal"], exact: true });
	const composer = page.locator(".omp-composer-box textarea");
	const jobs = page.getByRole("dialog", { name: en["jobs.title"], exact: true });
	await open.click();
	try {
		await terminal.click();
		await expect(inspector.getByText(en["terminal.emptyTitle"], { exact: true })).toBeVisible();
		await composer.click({ position: { x: 8, y: 8 } });
		await expect(composer).toBeFocused();
		await expect(terminal).toHaveAttribute("aria-pressed", "true");
		await open.click();
		await expect(open).toHaveAttribute("aria-expanded", "true");
		await page.keyboard.press("ControlOrMeta+j");
		await expect(open).toHaveAttribute("aria-expanded", "true");
		await terminal.press("Escape");
		await expect(terminal).toHaveAttribute("aria-pressed", "true");
		await command("/jobs");
		await expect(jobs).toBeVisible();
		await page.keyboard.press("ControlOrMeta+j");
		await expect(jobs).toHaveCount(0);
		await expect(terminal).toHaveAttribute("aria-pressed", "true");
		await close.click();
		await expect(inspector).toHaveCount(0);
		await page.keyboard.press("ControlOrMeta+j");
		await expect(terminal).toHaveAttribute("aria-pressed", "true");
		await close.press("Enter");
		await expect(inspector).toHaveCount(0);
	} finally {
		if (await jobs.isVisible()) await page.keyboard.press("Escape");
		if ((await open.getAttribute("aria-expanded")) === "true") await close.click();
	}
});

test("side questions show read-only tool progress and keep actions with the answer", async () => {
	const title = (key: keyof typeof en) => ({ name: en[key], exact: true });
	await page.getByRole("button", title("titlebar.togglePanel")).click();
	const inspector = page.locator(".omp-inspector");
	try {
		await inspector.getByRole("button", title("panel.tabs.btw")).click();
		const input = inspector.getByRole("textbox", title("btw.title"));
		const history = inspector.getByRole("button", title("btw.history"));
		await expect(history).toBeVisible();
		const [outer, button] = await Promise.all([inspector.boundingBox(), history.boundingBox()]);
		if (!outer || !button) throw new Error("The side question panel and History must be in view");
		const rightInset = outer.x + outer.width - button.x - button.width;
		expect(rightInset).toBeGreaterThanOrEqual(0);
		expect(rightInset).toBeLessThan(16);

		await input.fill("Find the workspace reference");
		await input.press("Enter");
		const search = inspector.locator('[data-btw-tool="web_search"]');
		const read = inspector.locator('[data-btw-tool="read_workspace_file"]');
		await expect(search).toBeVisible();
		await expect(search).toHaveAttribute("data-btw-status", "running");
		await expect(search).toContainText(en["btw.activityWebSearch"]);
		await expect(inspector.getByText(en["btw.thinking"], { exact: true })).toHaveCount(0);
		await expect(inspector.getByRole("button", title("btw.cancel"))).toBeVisible();
		await page.evaluate(() => window.omp.rpc.setSetting("fixture.btwStep", "read"));
		await expect(search).toHaveAttribute("data-btw-status", "complete");
		await expect(read).toHaveAttribute("data-btw-status", "running");
		await expect(read).toContainText(en["btw.activityReadFile"]);
		await page.screenshot({ path: "test-results/btw-tools.png", scale: "css", animations: "disabled" });

		const sentBefore = (await recorded("btw_inject")).length;
		await page.evaluate(() => window.omp.rpc.setSetting("fixture.btwStep", "complete"));
		const answer = inspector.locator("[data-btw-answer]");
		await expect(answer.getByText("The project reference is fig-827.", { exact: true })).toBeVisible();
		await expect(inspector.locator("[data-btw-activity]")).toHaveCount(0);
		await expect(answer.getByRole("button", title("btw.copy"))).toBeVisible();
		await expect(answer.getByRole("button", title("btw.branch"))).toBeEnabled();
		const send = answer.getByRole("button", title("btw.injectSendQuestion"));
		await expect(send).toBeVisible();
		await page.screenshot({ path: "test-results/btw-answer.png", scale: "css", animations: "disabled" });
		expect(await recorded("btw_inject")).toHaveLength(sentBefore);
		await send.click();
		await expect(answer.getByText(en["btw.injectSent"], { exact: true })).toBeVisible();
		await expect(send).toHaveCount(0);
		expect((await recorded("btw_inject")).slice(sentBefore)).toMatchObject([{ recordId: "btw-1" }]);
	} finally {
		await inspector.locator("header").getByRole("button", title("common.close")).click();
	}
});

test("Escape cancels a settings edit without saving its abandoned value", async () => {
	await page.getByRole("button", { name: "Settings", exact: true }).click();
	const settings = page.getByRole("dialog");
	await settings.getByPlaceholder("Search settings…").fill("compaction.reserveTokens");
	await settings.getByRole("button", { name: "Reserve tokens compaction.reserveTokens", exact: true }).click();
	const input = settings.locator('input[type="number"]').first();
	await expect(input).toHaveValue("8192");
	const before = (await recorded("set_setting")).length;
	await input.fill("12345");
	await input.press("Escape");
	await expect(settings).toHaveCount(0);
	expect((await recorded("set_setting")).length).toBe(before);
	const response = await page.evaluate(() => window.omp.rpc.getSettings(["compaction.reserveTokens"]));
	expect(response.data).toMatchObject({ values: { "compaction.reserveTokens": 8192 } });
});

test("math survives history reload and scrolls inside its column in both themes", async () => {
	await command("fixture math");
	const markdown = page.locator(".markdown-body").filter({ has: page.locator(".katex-display") });
	await expect(markdown.locator(".katex-display")).toHaveCount(4);
	await expect(markdown).toContainText("只有统计口径相同时");
	await page.reload();
	await expect(markdown.locator(".katex-display")).toHaveCount(4);
	await expect(markdown.locator(".katex-html").filter({ hasText: "显存有效带宽" })).toHaveCount(1);
	await expect(markdown.locator("h1, h2, .katex-error")).toHaveCount(0);
	const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
	for (const theme of ["WISA Dark", "WISA Light"]) {
		await command("/theme");
		const picker = page.getByRole("dialog");
		await picker.getByPlaceholder("Search themes…").fill(theme);
		await picker.locator("button[aria-pressed]").filter({ hasText: theme }).click();
		await expect(picker).toHaveCount(0);
		await page.setViewportSize({ width: 900, height: 1050 });
		await markdown.scrollIntoViewIfNeeded();
		await page.evaluate(() => document.fonts.ready);
		expect(await page.evaluate(() => document.fonts.check("16px KaTeX_Main"))).toBe(true);
		const layout = await markdown.evaluate(element => {
			const displays = Array.from(element.querySelectorAll<HTMLElement>(".katex-display"));
			return {
				columnFits: element.scrollWidth <= element.clientWidth + 1,
				formulasFit: displays.every(node => node.getBoundingClientRect().width <= element.clientWidth + 1),
				canScroll: displays.some(node => node.scrollWidth > node.clientWidth),
				startsVisible: displays.every(node => {
					const formula = node.querySelector(".katex-html");
					return formula && formula.getBoundingClientRect().left >= node.getBoundingClientRect().left - 1;
				}),
			};
		});
		expect(layout).toEqual({ columnFits: true, formulasFit: true, canScroll: true, startsVisible: true });
		expect(
			await markdown
				.locator(".katex-display")
				.last()
				.evaluate(node => {
					node.scrollLeft = node.scrollWidth;
					const moved = node.scrollLeft > 0;
					node.scrollLeft = 0;
					return moved;
				}),
		).toBe(true);
		await page.screenshot({ path: `test-results/math-${theme}.png`, scale: "css", animations: "disabled" });
	}
	await page.setViewportSize(viewport);
	expect(errors).toEqual([]);
});

test("quoting keeps the draft caret, preserves formula source and excludes the live turn", async () => {
	await command("fixture math");
	const markdown = page
		.locator(".markdown-body")
		.filter({ has: page.locator(".katex-display") })
		.last();
	const paragraph = markdown.locator("p").first();
	const input = page.locator("textarea").first();
	await input.fill("Before. After.");
	await input.evaluate(element => (element as HTMLTextAreaElement).setSelectionRange(7, 7));
	await paragraph.scrollIntoViewIfNeeded();
	await paragraph.click();
	await paragraph.evaluate(element => {
		const range = document.createRange();
		range.selectNodeContents(element);
		document.getSelection()?.removeAllRanges();
		document.getSelection()?.addRange(range);
	});
	const quote = page.getByRole("button", { name: "Quote", exact: true });
	await expect(quote).toBeInViewport();
	await page.screenshot({ path: "test-results/quote-selection.png", scale: "css", animations: "disabled" });
	await quote.click();
	const expected = "Before.\n\n> 只有统计口径相同时，才有：\n\nAfter.";
	await expect(input).toHaveValue(expected);
	expect(await input.evaluate(element => (element as HTMLTextAreaElement).selectionStart)).toBe(
		expected.indexOf("After."),
	);
	await input.fill("");
	const formula = markdown.locator(".katex-display").first();
	const tex = await formula.locator('annotation[encoding="application/x-tex"]').textContent();
	await formula.scrollIntoViewIfNeeded();
	await formula.click();
	await formula.evaluate(element => {
		const range = document.createRange();
		range.selectNode(element);
		document.getSelection()?.removeAllRanges();
		document.getSelection()?.addRange(range);
	});
	await expect(quote).toBeVisible();
	await quote.click();
	await expect(input).toHaveValue(`> $$${tex?.trim()}$$\n\n`);
	await command("fixture stream");
	const live = page.locator(".omp-streaming-turn .markdown-body").last();
	await expect(live).toContainText("Stream chunk");
	await live.evaluate(element => {
		const range = document.createRange();
		range.selectNodeContents(element);
		document.getSelection()?.removeAllRanges();
		document.getSelection()?.addRange(range);
	});
	await expect(quote).toHaveCount(0);
	await page.getByRole("button", { name: "Abort", exact: true }).click();
	expect(errors).toEqual([]);
});

test("adjacent background updates and reasoning share one activity summary with visible failures", async () => {
	await command("fixture background cards");
	const notices = page.locator("details").filter({ hasText: "Background log update" });
	const standalone = notices.filter({ hasText: "bg_62" });
	await expect(standalone).toBeVisible();
	const activity = page.getByRole("button", { name: /^Tasks:.*Background events:/ });
	const answer = page.getByText("The desktop build passed; review the audit failure.", { exact: true });
	await expect(answer).toBeVisible();
	await expect(activity).toHaveAccessibleName(/^Tasks: Worked(?: for .+?)? · 1 failed · Background events: 3$/);
	await expect(activity).toHaveCount(1);
	await expect(page.getByText("The desktop build is running.")).toHaveCount(0);
	await page.screenshot({
		path: "test-results/background-activity-summary.png",
		scale: "css",
		animations: "disabled",
	});
	await activity.click();
	await expect(page.getByText("The desktop build is running.")).toBeVisible();
	const group = page.locator(".omp-execution-group").filter({ has: activity });
	const nested = group.locator("details").filter({ hasText: "bg_63" }).filter({ hasText: "Background log update" });
	const result = group.locator("details").filter({ hasText: "Background job completed" });
	const thoughts = group.locator(".omp-thinking-block").filter({ hasText: "Thought" });
	await expect(thoughts).toHaveCount(2);
	const thought = thoughts.first();
	for (const card of [standalone, nested, result, thought]) {
		await expect(card).toBeVisible();
		await expect(card).toHaveCSS("border-top-style", "solid");
		await expect(card).toHaveCSS("border-left-width", "1px");
		await expect(card).toHaveCSS("border-top-left-radius", "8px");
	}
	await expect(result).toContainText("bg_63 - [bash] - 15.8s");
	await expect(page.getByText("Desktop build passed.", { exact: false })).toHaveCount(0);
	await result.locator("summary").click();
	await expect(result).toContainText("Desktop build passed.");
	await thought.getByRole("button", { name: "Show reasoning" }).click();
	await expect(thought.getByText("Review the background build output.")).toBeVisible();
	await page.screenshot({ path: "test-results/background-activity-cards.png", scale: "css", animations: "disabled" });
	await activity.click();
	await expect(nested).toHaveCount(0);
	await expect(answer).toBeVisible();
});

test("all named themes apply with readable primary text and no stale scheme tokens", async () => {
	test.setTimeout(90_000);
	const labels = [
		"WISA Dark",
		"Slate",
		"Deep Sea",
		"Espresso",
		"Ember",
		"WISA Light",
		"Ivory",
		"Sand",
		"Rose Quartz",
		"Glacier",
		"Sage",
	];
	const colors: Record<string, string> = {};
	const contrastValues: Record<string, { body: number; send: number }> = {};
	for (const label of labels) {
		await command("/theme");
		const picker = page.getByRole("dialog");
		await picker.getByPlaceholder("Search themes…").fill(label);
		const option = picker.locator("button[aria-pressed]").filter({ has: page.getByText(label, { exact: true }) });
		await option.click();
		await expect(picker).toHaveCount(0);
		colors[label] = await page.evaluate(() =>
			getComputedStyle(document.documentElement).getPropertyValue("--omp-bg-primary"),
		);
		await page.locator("textarea").first().fill("Theme contrast sample");
		const send = page.getByRole("button", { name: "Send (Enter)", exact: true });
		await expect(send).toBeEnabled();
		await send.click({ trial: true, timeout: 1000 });
		await send.evaluate(async button => {
			await Promise.all(button.getAnimations().map(animation => animation.finished.catch(() => {})));
		});
		contrastValues[label] = await send.evaluate(button => {
			const luminance = (color: string) => {
				const match = color.match(/^rgb\(([\d.]+), ([\d.]+), ([\d.]+)\)$/);
				if (!match) throw new Error(`Expected an opaque computed RGB color, received ${color}`);
				const [r, g, b] = match.slice(1).map(value => {
					const channel = Number(value) / 255;
					return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
				});
				return 0.2126 * r + 0.7152 * g + 0.0722 * b;
			};
			const ratio = (element: Element) => {
				const style = getComputedStyle(element);
				const light = [luminance(style.color), luminance(style.backgroundColor)].sort((a, b) => a - b);
				return (light[1] + 0.05) / (light[0] + 0.05);
			};
			return { body: ratio(document.body), send: ratio(button) };
		});
		expect(contrastValues[label].body, `${label} body text`).toBeGreaterThanOrEqual(4.5);
		expect(contrastValues[label].send, `${label} send icon`).toBeGreaterThanOrEqual(4.5);
		await page.screenshot({
			path: `test-results/theme-${label.replaceAll(" ", "-")}.png`,
			scale: "css",
			animations: "disabled",
		});
	}
	expect(new Set(Object.values(colors)).size).toBeGreaterThan(8);
	await fs.writeFile("test-results/theme-values.json", JSON.stringify(colors, null, 2));
	await fs.writeFile("test-results/theme-contrast.json", JSON.stringify(contrastValues, null, 2));
});

test("uncertain delivery preserves the draft and blocks duplicate sending until reviewed", async () => {
	const before = (await recorded("prompt")).length;
	await command("fixture uncertain");
	const input = page.locator("textarea").first();
	await expect(input).toHaveValue("fixture uncertain");
	await expect(page.getByRole("button", { name: "Send (Enter)", exact: true })).toBeDisabled();
	await input.press("Enter");
	expect(await recorded("prompt")).toHaveLength(before + 1);
	await page.getByRole("button", { name: "I checked; allow sending", exact: true }).click();
	await expect(page.getByRole("button", { name: "Send (Enter)", exact: true })).toBeEnabled();
	await input.fill("");
});

test("collaboration permission events immediately gate the originating composer and restore editing", async () => {
	const input = page.locator("textarea").first();
	await input.fill("retained collaboration draft");
	await page.evaluate(() => window.omp.rpc.bash("fixture:readonly"));
	await expect(input).not.toBeEditable();
	await expect(page.getByRole("button", { name: "Send (Enter)", exact: true })).toBeDisabled();
	await expect(input).toHaveValue("retained collaboration draft");
	await page.evaluate(() => window.omp.rpc.bash("fixture:writable"));
	await expect(input).toBeEditable();
	await expect(input).toHaveValue("retained collaboration draft");
	await input.fill("");
	expect(errors).toEqual([]);
});

test("tool directory keeps compact labels above a decorative watermark", async () => {
	await page.locator("#sidebar-tool-index-trigger").click();
	const directory = page.locator("#sidebar-tool-index");
	const button = directory.getByRole("button", { name: "Security Center", exact: true });
	const logo = button.locator(".omp-tool-tile-logo");
	await expect(logo).toHaveAttribute("aria-hidden", "true");
	await expect(logo).toHaveCSS("position", "absolute");
	await expect(logo).toHaveCSS("filter", "blur(1.8px)");
	const distance = await button.evaluate(node => {
		const bounds = node.getBoundingClientRect();
		const label = node.querySelector(".omp-tool-tile-label")!.getBoundingClientRect();
		return Math.max(label.left - bounds.left, label.top - bounds.top);
	});
	expect(distance).toBeLessThan(16);
	await page.screenshot({ path: test.info().outputPath("tool-directory-watermarks.png") });
	await page.keyboard.press("Escape");
	await expect(directory).toHaveCount(0);
});

test("security distinguishes unavailable, disabled, unscanned, running, failed and completed scans", async () => {
	test.setTimeout(90_000);
	const states = {
		disabled: "Security disabled",
		unscanned: "This project has not been scanned",
		unavailable: "Scan status unavailable",
		running: "Scan in progress",
		failed: "The selected scan failed",
		incomplete: "The selected scan did not complete",
		clear: "No findings in this scan",
		findings: "Untrusted path reaches file access",
	};
	for (const [state, expected] of Object.entries(states)) {
		await page.evaluate(value => window.omp.rpc.bash("fixture:security:" + value), state);
		const index = page.locator("#sidebar-tool-index-trigger");
		await index.click();
		await page.locator("#sidebar-tool-index").getByRole("button", { name: "Security Center", exact: true }).click();
		const security = page.getByRole("dialog", { name: "Security Center", exact: true });
		await expect(security).toContainText(expected);
		if (state !== "clear") await expect(security).not.toContainText("No findings in this scan");
		await security.getByRole("button", { name: "Close", exact: true }).click();
		await expect(security).toHaveCount(0);
		await page.keyboard.press("Escape");
		await expect(index).toBeFocused();
	}
});

test("repeated modal and task lifecycles release sidecars and document listeners", async () => {
	test.setTimeout(360_000);
	await page.emulateMedia({ reducedMotion: "reduce" });
	const cdp = await page.context().newCDPSession(page);
	const listeners = async () => {
		const { result } = await cdp.send("Runtime.evaluate", { expression: "document" });
		return (await cdp.send("DOMDebugger.getEventListeners", { objectId: result.objectId! })).listeners.length;
	};
	const switcher = page.locator(".omp-open-sessions");
	const tabs = switcher.getByRole("tab");
	const before = await listeners();
	for (let index = 0; index < 100; index++) {
		await command("/jobs");
		const jobs = page.getByRole("dialog", { name: en["jobs.title"], exact: true });
		await expect(jobs).toBeVisible();
		await page.keyboard.press("Escape");
		await expect(jobs).toHaveCount(0);
		await page.keyboard.press("Meta+t");
		await openSessionSwitcher(page);
		await expect(tabs).toHaveCount(2);
		const added = tabs.last();
		await expect(added.getByRole("img", { name: "Ready", exact: true })).toBeVisible();
		await added.getByRole("button", { name: en["tabs.close"], exact: true }).click();
		await expect(tabs).toHaveCount(1);
		await page.keyboard.press("Escape");
		await expect(switcher).toHaveCount(0);
	}
	const after = await listeners();
	expect(after).toBeLessThanOrEqual(before);
	expect(await page.evaluate(() => window.omp.tabs.list())).toHaveLength(1);
	await fs.writeFile(
		"test-results/lifecycle.json",
		JSON.stringify(
			{
				modalCycles: 100,
				taskCycles: 100,
				documentListenersBefore: before,
				documentListenersAfter: after,
				tabsAfter: 1,
			},
			null,
			2,
		),
	);
	await cdp.detach();
	expect(errors).toEqual([]);
});

test("narrow windows and 200 percent zoom keep settings and primary actions reachable", async () => {
	test.setTimeout(90_000);
	for (const [width, height, zoom] of [
		[1280, 800, 1],
		[1000, 700, 1],
		[1280, 900, 2],
	]) {
		await app.evaluate(
			({ BrowserWindow }, dimensions) => {
				const win = BrowserWindow.getAllWindows()[0];
				win.setSize(dimensions.width, dimensions.height);
				win.webContents.setZoomFactor(dimensions.zoom);
			},
			{ width, height, zoom },
		);
		await page.getByRole("button", { name: "Settings", exact: true }).click();
		const modal = page.getByRole("dialog");
		await modal.getByRole("button", { name: "General", exact: true }).click();
		const toggle = modal.getByRole("switch", { name: "Compact conversation spacing", exact: true });
		await toggle.scrollIntoViewIfNeeded();
		await toggle.click();
		const captured = await app.evaluate(async ({ BrowserWindow }) =>
			(await BrowserWindow.getAllWindows()[0].capturePage()).toPNG().toString("base64"),
		);
		await fs.writeFile(`test-results/layout-${width}-${zoom}.png`, Buffer.from(captured, "base64"));
		await page.keyboard.press("Escape");
		await expect(page.getByRole("dialog")).toHaveCount(0);
		const input = page.locator("textarea").first();
		await input.fill("layout draft");
		await expect(input).toBeEditable();
		await expect(page.getByRole("button", { name: "Send (Enter)", exact: true })).toBeInViewport();
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
		await input.fill("");
	}
	await app.evaluate(({ BrowserWindow }) => {
		const win = BrowserWindow.getAllWindows()[0];
		win.webContents.setZoomFactor(1);
		win.setSize(1400, 900);
	});
});

test("model benchmark, collaboration, tools and debug open without external mutations", async () => {
	for (const name of ["benchmark", "collab", "tools", "debug", "import"]) {
		await command(`/${name}`);
		const surface = page.getByRole("dialog");
		await expect(surface).toBeVisible();
		await expect.poll(() => surface.evaluate(node => node.contains(document.activeElement))).toBe(true);
		await page.screenshot({ path: `test-results/03-${name}.png`, scale: "css", animations: "disabled" });
		await page.keyboard.press("Escape");
		await expect(surface).toHaveCount(0);
	}
	expect(await recorded("collab_join")).toHaveLength(0);
	expect(errors).toEqual([]);
});

test("settings search opens advanced controls and old refreshes cannot undo a saved edit", async () => {
	await page.getByRole("button", { name: "Settings", exact: true }).click();
	const settings = page.getByRole("dialog");
	const search = settings.getByPlaceholder("Search settings…");
	await search.fill("proxyUrl");
	await settings.getByRole("button", { name: /^HTTP proxy/ }).click();
	await expect(page.locator("#setting-gui-proxy input")).toBeEditable();
	await search.fill("launchProfiles");
	await settings.getByRole("button", { name: /^Launch profile/ }).click();
	await expect(settings.getByPlaceholder("Leave empty to use the default system prompt")).toBeEditable();
	await search.fill("compaction.reserveTokens");
	await settings.getByRole("button", { name: "Reserve tokens compaction.reserveTokens", exact: true }).click();
	const input = settings.locator('input[type="number"]').first();
	await expect(input).toHaveValue("8192");
	await page.evaluate(() => window.omp.rpc.prompt("fixture hold settings"));
	const before = (await recorded("get_settings")).length;
	// Main forwards every tab-scoped event wrapped in the tab's envelope, so the
	// simulated config_update has to wear the same wire shape.
	const activeTabId = await page.evaluate(() =>
		window.omp.tabs.list().then(tabs => tabs.find(tab => tab.active === true)?.tabId ?? ""),
	);
	expect(activeTabId).toBeTruthy();
	await app.evaluate(
		({ BrowserWindow }, tabId) =>
			BrowserWindow.getAllWindows()[0].webContents.send("config:update", { tabId, payload: {} }),
		activeTabId,
	);
	await expect.poll(async () => (await recorded("get_settings")).length).toBeGreaterThan(before);
	await input.fill("12345");
	await input.press("Enter");
	await expect
		.poll(async () => await page.evaluate(() => window.omp.rpc.getSettings(["compaction.reserveTokens"])))
		.toMatchObject({ success: true, data: { values: { "compaction.reserveTokens": 12345 } } });
	await page.evaluate(() => window.omp.rpc.prompt("fixture release settings"));
	await page.evaluate(() => window.omp.rpc.getState());
	await expect(input).toHaveValue("12345");
	await input.fill("8192");
	await input.press("Enter");
	await page.keyboard.press("Escape");
});

test("a failing ipc handler cannot take the other handlers on its channel down with it", async () => {
	// One subscriber throwing during an emit used to abort the rest, so an
	// unrelated feature (a settings refresh, a transcript batch) silently stopped
	// receiving its own events.
	type Boom = { hits: number; stop?: () => void };
	const scratch = () => page.evaluate(() => (globalThis as unknown as { __boom?: Boom }).__boom);
	await page.evaluate(() => {
		const boom: Boom = { hits: 0 };
		(globalThis as unknown as { __boom: Boom }).__boom = boom;
		const throwing = window.omp.events.onConfigUpdate(() => {
			throw new Error("simulated handler failure");
		});
		const counting = window.omp.events.onConfigUpdate(() => {
			boom.hits += 1;
		});
		boom.stop = () => {
			throwing();
			counting();
		};
	});
	const activeTabId = await page.evaluate(() =>
		window.omp.tabs.list().then(tabs => tabs.find(tab => tab.active === true)?.tabId ?? ""),
	);
	expect(activeTabId).toBeTruthy();
	await app.evaluate(
		({ BrowserWindow }, tabId) =>
			BrowserWindow.getAllWindows()[0].webContents.send("config:update", { tabId, payload: {} }),
		activeTabId,
	);
	await expect.poll(async () => (await scratch())?.hits).toBe(1);
	await page.evaluate(() => (globalThis as unknown as { __boom?: Boom }).__boom?.stop?.());
});

test("workspace navigation cannot replace the trusted desktop with an untrusted document", async () => {
	const documentPath = path.join(profile, "untrusted.html");
	await fs.writeFile(documentPath, "<!doctype html><title>Untrusted document</title><h1>Untrusted document</h1>");
	const trustedUrl = page.url();
	await app.evaluate(({ BrowserWindow }) => {
		BrowserWindow.getAllWindows()[0].webContents.once("will-navigate", event => {
			Reflect.set(globalThis, "auditNavigationPrevented", event.defaultPrevented);
		});
	});
	await page.evaluate(url => {
		const link = document.createElement("a");
		link.href = url;
		link.textContent = "Untrusted document";
		document.body.append(link);
		link.click();
		link.remove();
	}, pathToFileURL(documentPath).href);
	await expect.poll(() => app.evaluate(() => Reflect.get(globalThis, "auditNavigationPrevented"))).toBe(true);
	// Read the live document directly: Playwright's locator waits for a native
	// navigation which Electron has already cancelled outside the browser stack.
	expect(await page.evaluate(() => document.querySelector("textarea")?.disabled)).toBe(false);
	expect(page.url()).toBe(trustedUrl);
	await page.reload();
	await expect(page.locator("textarea").first()).toBeEditable();
});

test("launch profile updates preserve concurrent fields and workspaces through the real preferences store", async () => {
	const result = await page.evaluate(async () => {
		const status = await window.omp.sidecar.getStatus();
		const cwd = status.cwd;
		const other = `${cwd}/other.workspace`;
		await Promise.all([
			window.omp.prefs.updateLaunchProfile(cwd, { noRules: true }),
			window.omp.prefs.updateLaunchProfile(cwd, { noLsp: true }),
			window.omp.prefs.updateLaunchProfile(other, { config: " isolated.yml " }),
		]);
		const saved = (await window.omp.prefs.get("launchProfiles")) as Record<string, unknown>;
		await window.omp.prefs.updateLaunchProfile(cwd, { noRules: false, noLsp: false });
		const cleared = (await window.omp.prefs.get("launchProfiles")) as Record<string, unknown>;
		return { saved: saved[cwd], other: saved[other], cleared: cleared[cwd], preserved: cleared[other] };
	});
	expect(result).toEqual({
		saved: { noRules: true, noLsp: true },
		other: { config: "isolated.yml" },
		cleared: undefined,
		preserved: { config: "isolated.yml" },
	});
});

test("failed preference writes retain edits and never allow a premature restart", async () => {
	await app.evaluate(({ ipcMain }) => {
		const pending = Promise.withResolvers<void>();
		Reflect.set(globalThis, "auditProxySave", pending);
		const launch = Promise.withResolvers<void>();
		Reflect.set(globalThis, "auditLaunchSave", launch);
		Reflect.set(globalThis, "auditRestarts", []);
		ipcMain.removeHandler("prefs:set");
		ipcMain.handle("prefs:set", async (_event, payload: { key: string }) => {
			if (payload.key === "codeLineNumbers" || payload.key === "themeName")
				throw new Error("audit appearance write refused");
			if (payload.key === "proxyUrl") {
				Reflect.set(globalThis, "auditProxyRequested", true);
				await pending.promise;
				throw new Error("audit disk write refused");
			}
		});
		ipcMain.removeHandler("prefs:update-launch-profile");
		ipcMain.handle("prefs:update-launch-profile", async () => {
			Reflect.set(globalThis, "auditLaunchRequested", true);
			await launch.promise;
			throw new Error("audit launch write refused");
		});
		ipcMain.removeHandler("sidecar:restart");
		ipcMain.handle("sidecar:restart", (_event, payload) => {
			Reflect.get(globalThis, "auditRestarts").push(payload);
		});
	});
	await page.getByRole("button", { name: "Settings", exact: true }).click();
	const settings = page.getByRole("dialog");
	await settings
		.locator(".settings-nav-item")
		.filter({ hasText: /^Advanced$/ })
		.click();
	const proxy = page.locator("#setting-gui-proxy input");
	await proxy.fill("http://127.0.0.1:7899");
	await proxy.press("Enter");
	await expect.poll(() => app.evaluate(() => Reflect.get(globalThis, "auditProxyRequested"))).toBe(true);
	await page.evaluate(() => window.omp.prefs.get("proxyUrl"));
	expect(await app.evaluate(() => Reflect.get(globalThis, "auditRestarts"))).toEqual([]);
	await app.evaluate(() => Reflect.get(globalThis, "auditProxySave").resolve());
	await expect(page.getByRole("alert")).toContainText("audit disk write refused");
	await expect(proxy).toHaveValue("http://127.0.0.1:7899");
	expect(await app.evaluate(() => Reflect.get(globalThis, "auditRestarts"))).toEqual([]);
	const prompt = settings.getByPlaceholder("Leave empty to use the default system prompt");
	await prompt.fill("Preserve this unsaved instruction.");
	await prompt.press("Tab");
	await expect.poll(() => app.evaluate(() => Reflect.get(globalThis, "auditLaunchRequested"))).toBe(true);
	const restart = settings.getByRole("button", { name: "Restart now", exact: true });
	await expect(restart).toBeDisabled();
	await app.evaluate(() => Reflect.get(globalThis, "auditLaunchSave").resolve());
	await expect(page.getByRole("alert").filter({ hasText: "audit launch write refused" })).toBeVisible();
	await expect(prompt).toHaveValue("Preserve this unsaved instruction.");
	await expect(prompt).toBeEditable();
	await expect(restart).toBeDisabled();
	expect(await app.evaluate(() => Reflect.get(globalThis, "auditRestarts"))).toEqual([]);
	await settings.getByPlaceholder("Search settings…").fill("codeLineNumbers");
	await settings.getByRole("button", { name: /^Line numbers/ }).click();
	const lineNumbers = page.locator('#setting-gui-lineNumbers [role="switch"]');
	const checked = await lineNumbers.getAttribute("aria-checked");
	await lineNumbers.click();
	await expect(page.getByRole("alert").filter({ hasText: "audit appearance write refused" })).toBeVisible();
	await expect(lineNumbers).toHaveAttribute("aria-checked", checked ?? "false");
	await page.keyboard.press("Escape");
	await page.getByRole("button", { name: "Choose theme", exact: true }).click();
	const picker = page.getByRole("dialog");
	await picker.getByPlaceholder("Search themes…").fill("WISA Light");
	await picker.locator("button[aria-pressed]").filter({ hasText: "WISA Light" }).click();
	await expect(picker).toHaveCount(0);
	await expect(page.getByRole("alert").filter({ hasText: "audit appearance write refused" })).toBeVisible();
	expect(errors).toEqual([]);
});
