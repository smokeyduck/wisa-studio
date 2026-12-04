import { once } from "node:events";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron } from "playwright";
import { IPC_EVENTS } from "../src/shared/ipc-types";
import { appProfilePaths } from "../src/shared/profile-paths";

const LAST_SESSION = 159;

test("long Model and Resume Session lists keep the active option mounted and select the intended item", async () => {
	const profile = await fs.mkdtemp(path.join(await fs.realpath(os.tmpdir()), "wisa-long-pickers-"));
	const { agentDir, userData } = appProfilePaths(profile, false);
	const project = path.join(profile, "project");
	const sessionDir = path.join(agentDir, "sessions", "project");
	const record = path.join(profile, "rpc.jsonl");
	await Promise.all([fs.mkdir(userData, { recursive: true }), fs.mkdir(sessionDir, { recursive: true }), fs.mkdir(project)]);
	await fs.writeFile(
		path.join(userData, "prefs.json"),
		JSON.stringify({ language: "en", fontSize: 21, firstRunComplete: true, onboarding: { tutorialCompleted: { v1: true } } }),
	);
	await Promise.all(
		Array.from({ length: LAST_SESSION + 1 }, async (_, index) => {
			const id = `picker-${String(index).padStart(3, "0")}`;
			const date = new Date(Date.UTC(2024, 0, 1, 0, 0, index));
			const file = path.join(sessionDir, `${id}.jsonl`);
			await fs.writeFile(
				file,
				[
					JSON.stringify({ updatedAt: date.toISOString() }),
					JSON.stringify({ type: "session", version: 3, id, cwd: project, title: `Session ${id}`, timestamp: date }),
					JSON.stringify({ type: "message", message: { role: "user", content: "Pick a saved session" } }),
					"",
				].join("\n"),
			);
			await fs.utimes(file, date, date);
		}),
	);
	const env: Record<string, string> = {
		WISA_PROFILE_ROOT: profile,
		OMP_SIDECAR: "source",
		OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
		OMP_BUNDLED_OMP: path.resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
		OMP_GUI_TEST_RECORD: record,
	};
	for (const [key, value] of Object.entries(process.env)) {
		if (value !== undefined && !/^(?:OMP_|PI_|WISA_|ELECTRON_RUN_AS_NODE$)/i.test(key)) env[key] = value;
	}
	const app = await electron.launch({ args: [path.resolve("out/main/index.js"), project], env });
	try {
		const page = await app.firstWindow();
		const win = await app.browserWindow(page);
		await win.evaluate(window => window.setContentSize(1280, 900));
		await page.emulateMedia({ reducedMotion: "reduce" });
		await expect.poll(() => page.evaluate(() => window.omp.rpc.getState())).toMatchObject({ success: true });
		const commands = async () => (await fs.readFile(record, "utf8")).trim().split("\n").map(line => JSON.parse(line));

		await page.locator("[data-model-picker-trigger]:visible").click();
		const modelPicker = page.locator("#omp-model-picker");
		const modelSearch = modelPicker.getByRole("textbox");
		await expect(modelPicker.getByRole("option", { name: /Local fixture/ })).toBeVisible();
		await expect(modelSearch).toBeFocused();
		const tabId = await page.evaluate(async () => (await window.omp.tabs.list()).find(tab => tab.active)?.tabId);
		expect(tabId).toBeTruthy();
		const models = Array.from({ length: 320 }, (_, index) => {
			const family = index < 240 ? "gpt" : "claude";
			const n = String(index).padStart(3, "0");
			return {
				id: `${family}-picker-${n}`,
				provider: "fixture",
				name: `${family} sample ${n}`,
				...(index % 2 === 0 ? { description: "Fixture model description" } : {}),
			};
		});
		await win.evaluate(
			(window, { channel, tabId, models }) => {
				window.webContents.send(channel, {
					tabId,
					payload: { type: "model_catalog_update", generation: 2, models, providers: [], discoveryStates: [] },
				});
			},
			{ channel: IPC_EVENTS.MODEL_CATALOG_UPDATE, tabId, models },
		);
		const modelList = modelPicker.getByRole("listbox");
		const firstModel = modelList.getByRole("option", { name: /^gpt sample 000/ });
		const lastModel = modelList.getByRole("option", { name: /^claude sample 319/ });
		await expect(firstModel).toBeInViewport();
		expect(await modelList.getByRole("option").count()).toBeLessThan(40);
		await expect(modelSearch).toBeFocused();
		await modelSearch.press("End");
		await expect(lastModel).toBeInViewport();
		await expect(modelSearch).toHaveAttribute("aria-activedescendant", (await lastModel.getAttribute("id"))!);
		await modelList.evaluate(list => {
			list.scrollTop = 0;
		});
		await expect(firstModel).toBeInViewport();
		await expect(lastModel).toBeAttached();
		await modelSearch.press("Home");
		await expect(modelSearch).toHaveAttribute("aria-activedescendant", (await firstModel.getAttribute("id"))!);
		await modelSearch.press("Tab");
		const firstGroup = modelList.getByRole("button", { name: /^OpenAI / });
		const lastGroup = modelList.getByRole("button", { name: /^Anthropic / });
		await expect(firstGroup).toBeFocused();
		await firstGroup.press("End");
		await expect(lastGroup).toBeFocused();
		await expect(lastGroup).toBeInViewport();
		await lastGroup.press("Space");
		await expect(lastGroup).toHaveAttribute("aria-expanded", "false");
		await expect(lastModel).toHaveCount(0);
		await modelSearch.fill("claude sample 319");
		await expect(lastModel).toBeInViewport();
		await lastModel.click();
		await expect(modelPicker).toHaveCount(0);
		await expect.poll(commands).toContainEqual(
			expect.objectContaining({ type: "set_model", provider: "fixture", modelId: "claude-picker-319" }),
		);

		await page.locator("[data-command-center-entry]").click();
		const palette = page.getByRole("dialog");
		await palette.getByRole("textbox").fill("Resume Session");
		await palette.locator('button[data-command-name="resume"]').click();
		const sessions = page.getByRole("dialog", { name: "Search sessions" });
		const sessionSearch = sessions.getByRole("textbox");
		const sessionList = sessions.getByRole("listbox");
		const firstSession = sessionList.getByRole("option", { name: /^Session picker-159/ });
		const lastSession = sessionList.getByRole("option", { name: /^Session picker-000/ });
		await expect(firstSession).toBeInViewport();
		expect(await sessionList.getByRole("option").count()).toBeLessThan(40);
		await expect(sessionSearch).toBeFocused();
		await sessionSearch.press("End");
		await expect(lastSession).toBeInViewport();
		await expect(sessionSearch).toHaveAttribute("aria-activedescendant", (await lastSession.getAttribute("id"))!);
		await sessionSearch.press("Home");
		await expect(firstSession).toBeInViewport();
		await sessionSearch.press("End");
		await sessionSearch.press("Enter");
		// The fixture rejects switch_session; the renderer still has to send exactly the intended path.
		await expect.poll(commands).toContainEqual(
			expect.objectContaining({ type: "switch_session", sessionPath: path.join(sessionDir, "picker-000.jsonl") }),
		);
	} finally {
		const closed = once(app.process(), "exit");
		await app.evaluate(({ app }) => app.exit(0));
		await closed;
		await fs.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
	}
});
