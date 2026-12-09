import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron, type Page } from "playwright";
import { DEFAULT_CATALOGS } from "../src/shared/agent-pack-catalogs";
import { appProfilePaths } from "../src/shared/profile-paths";
import { openSessionSwitcher } from "./session-switcher";

const tabs = (page: Page) => page.evaluate(() => window.omp.tabs.list());
const chip = (page: Page, tabId: string) => page.locator(`[id="omp-tab-${tabId}"]`);
const transcriptText = (page: Page, text: string) =>
	page.locator(".omp-session-conversation").getByText(text, { exact: true });
const mainPages = (app: ElectronApplication) =>
	app.windows().filter(page => !page.isClosed() && page.url().endsWith("/renderer/index.html"));

async function windowWithSession(app: ElectronApplication, sessionPath: string): Promise<Page> {
	let match: Page | undefined;
	await expect
		.poll(async () => {
			for (const page of mainPages(app)) {
				if ((await tabs(page)).some(tab => tab.sessionPath === sessionPath)) {
					match = page;
					break;
				}
			}
			return match !== undefined;
		})
		.toBe(true);
	return match!;
}

async function stop(app: ElectronApplication, force = false): Promise<void> {
	const child = app.process();
	const exited = once(child, "exit");
	if (force) {
		expect(child.kill("SIGKILL")).toBe(true);
		const result = await exited;
		if (process.platform === "win32") expect(result).not.toEqual([0, null]);
		else expect(result).toEqual([null, "SIGKILL"]);
	} else {
		await app.evaluate(({ app }) => {
			setTimeout(() => app.quit(), 0);
		});
		expect(await exited).toEqual([0, null]);
	}
}

test("reopens the same session tabs after quit and force kill, even when reopened from another folder", async () => {
	const profile = await realpath(await mkdtemp(join(tmpdir(), "wisa-tab-restore-")));
	const { agentDir, userData } = appProfilePaths(profile, false);
	const sessions = join(agentDir, "sessions", "tab-restore");
	const project = join(profile, "project");
	const otherProject = join(profile, "other");
	const explicitProject = join(profile, "opened-from-folder");
	const env = { ...process.env, WISA_PROFILE_ROOT: profile };
	for (const key of [
		"ELECTRON_RUN_AS_NODE",
		"ELECTRON_RENDERER_URL",
		"OMP_SIDECAR",
		"OMP_SIDECAR_CLI",
		"OMP_BUNDLED_OMP",
	]) {
		Reflect.deleteProperty(env, key);
	}
	const launch = (cwd?: string) =>
		electron.launch({ args: [resolve("out/main/index.js"), ...(cwd ? [cwd] : [])], env, timeout: 12_000 });
	const seed = async (name: string, cwd: string) => {
		const sessionPath = join(sessions, `${name}.jsonl`);
		const timestamp = new Date().toISOString();
		const text = `Preserved conversation for ${name}.`;
		const records = [
			{ type: "session", version: 3, id: randomUUID(), timestamp, cwd },
			{
				type: "message",
				id: "11223344",
				parentId: null,
				timestamp,
				message: { role: "user", content: [{ type: "text", text }], timestamp: Date.now() },
			},
		];
		await writeFile(sessionPath, `${records.map(record => JSON.stringify(record)).join("\n")}\n`);
		return { sessionPath, cwd, text };
	};
	let app: ElectronApplication | undefined;
	try {
		await Promise.all([
			mkdir(userData, { recursive: true }),
			mkdir(sessions, { recursive: true }),
			mkdir(project),
			mkdir(otherProject),
			mkdir(explicitProject),
		]);
		await Promise.all([
			writeFile(
				join(userData, "prefs.json"),
				JSON.stringify({
					language: "en",
					onboarding: { tutorialCompleted: { v1: true } },
					// Keep real-Core recovery independent of background GitHub catalog downloads.
					pluginCatalogsOffered: DEFAULT_CATALOGS.map(({ source }) => source),
				}),
			),
			writeFile(join(agentDir, "config.yml"), "stt:\n  enabled: false\nmodels:\n  offline: true\n"),
		]);
		const [first, second, parked, secondary] = await Promise.all([
			seed("Writer", project),
			seed("Reviewer", project),
			seed("Research", project),
			seed("Parallel window", otherProject),
		]);
		app = await launch(project);
		let page = await app.firstWindow();
		await page.waitForFunction(() => window.omp?.tabs != null);
		const [blank] = await tabs(page);
		const open = async ({ sessionPath, cwd }: typeof first) => {
			const result = await page.evaluate(args => window.omp.tabs.spawn(args), { sessionPath, cwd });
			if (!result?.tabId) throw new Error(`Failed to open ${sessionPath}`);
			return result.tabId;
		};
		const writer = await open(first);
		const reviewer = await open(second);
		const research = await open(parked);
		await page.evaluate(
			async ({ writer, reviewer, research, blank }) => {
				await window.omp.tabs.setView(
					writer,
					[reviewer, writer],
					[{ firstTabId: reviewer, secondTabId: writer, axis: "rows", ratio: 0.45 }],
				);
				await window.omp.tabs.close(blank);
				await window.omp.tabs.setOrder([research, reviewer, writer]);
			},
			{ writer, reviewer, research, blank: blank!.tabId },
		);
		expect(await page.evaluate(args => window.omp.sessions.openInNewWindow(args), secondary)).toBe(true);
		await expect(transcriptText(await windowWithSession(app, secondary.sessionPath), secondary.text)).toBeVisible();
		await stop(app);

		app = await launch();
		page = await windowWithSession(app, first.sessionPath);
		await expect.poll(() => mainPages(app!).length).toBe(2);
		const restored = await tabs(page);
		expect(restored.map(tab => tab.sessionPath)).toEqual([parked.sessionPath, second.sessionPath, first.sessionPath]);
		expect(restored[0]).toMatchObject({ status: "asleep" });
		expect(restored[2]).toMatchObject({ active: true, group: { axis: "rows", ratio: 0.45 } });
		await expect(transcriptText(page, first.text)).toBeVisible();
		await expect(transcriptText(page, second.text)).toBeVisible();
		await expect(transcriptText(await windowWithSession(app, secondary.sessionPath), secondary.text)).toBeVisible();
		// This offline profile has no model provider. Dismiss setup before opening the session switcher.
		await page.getByRole("dialog", { name: "Welcome to WISA" }).getByRole("button", { name: "Later" }).click();

		const parkedChip = chip(page, restored[0]!.tabId);
		await openSessionSwitcher(page);
		await parkedChip.click();
		await expect(transcriptText(page, parked.text)).toBeVisible();
		await parkedChip.getByRole("button", { name: "Close tab", exact: true }).click();
		await expect(parkedChip).toHaveCount(0);
		await chip(page, restored[2]!.tabId).click();
		await page.locator("[data-session-switcher-trigger]").click();
		const divider = page.locator(".omp-split-divider");
		await expect(divider).toHaveAttribute("aria-valuenow", "45");
		await divider.press("ArrowDown");
		await expect(divider).toHaveAttribute("aria-valuenow", "50");
		await stop(app, true);

		app = await launch(explicitProject);
		page = await windowWithSession(app, first.sessionPath);
		await expect.poll(() => mainPages(app!).length).toBe(3);
		const surviving = await tabs(page);
		expect(surviving.map(tab => tab.sessionPath)).toEqual([second.sessionPath, first.sessionPath]);
		expect(surviving[1]).toMatchObject({ active: true, group: { axis: "rows" } });
		expect(surviving[1]?.group?.ratio).toBeCloseTo(0.5);
		await expect(transcriptText(page, first.text)).toBeVisible();
		await expect(transcriptText(page, second.text)).toBeVisible();
		await expect(transcriptText(await windowWithSession(app, secondary.sessionPath), secondary.text)).toBeVisible();
		const allTabs = (await Promise.all(mainPages(app).map(tabs))).flat();
		expect(allTabs.some(tab => tab.active && tab.cwd === explicitProject)).toBe(true);
	} catch (error) {
		if (app) {
			const inventory = await Promise.allSettled(mainPages(app).map(tabs));
			await test
				.info()
				.attach("tabs", { body: JSON.stringify(inventory, null, 2), contentType: "application/json" });
		}
		const runtimeLog = await readFile(join(userData, "logs", "gui-runtime.jsonl")).catch(() => undefined);
		if (runtimeLog) await test.info().attach("runtime log", { body: runtimeLog, contentType: "text/plain" });
		throw error;
	} finally {
		if (app && app.process().exitCode === null && app.process().signalCode === null) {
			await app.evaluate(({ app }) => app.exit(0)).catch(() => {});
		}
		await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
	}
});
