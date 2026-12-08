import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron } from "playwright";
import { vi } from "../src/renderer/locales/vi";
import { DEFAULT_CATALOGS } from "../src/shared/agent-pack-catalogs";
import { appProfilePaths } from "../src/shared/profile-paths";
import type { RpcCommand, RpcSessionState } from "../src/shared/rpc-types";

const threshold = "compaction.thresholdPercent";
const asyncCompaction = "compaction.asyncEnabled";
const bundledOmp =
	process.env.OMP_BUNDLED_OMP ?? resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp");

test("Studio shows Core's threshold and keeps /shake elide after removing the duplicate command", async () => {
	const profile = await realpath(await mkdtemp(join(tmpdir(), "wisa-context-strategy-")));
	const { agentDir, userData } = appProfilePaths(profile, false);
	const project = join(profile, "project");
	const sessionPath = join(agentDir, "sessions", "workspace", "context-proof.jsonl");
	const sessionId = randomUUID();
	const timestamp = new Date().toISOString();
	const model = "context-proof";
	const old = "old output marker ".repeat(500);
	const recent = "recent working detail ".repeat(1600);
	const requests: string[] = [];
	const server = createServer(async (req, res) => {
		if (req.method !== "POST" || req.url !== "/v1/chat/completions") {
			res.writeHead(404).end();
			return;
		}
		let raw = "";
		for await (const chunk of req) raw += chunk;
		requests.push(raw);
		const frame = (delta: object, finish_reason: string | null) =>
			`data: ${JSON.stringify({
				id: "context-proof",
				object: "chat.completion.chunk",
				created: 1,
				model,
				choices: [{ index: 0, delta, finish_reason }],
			})}\n\n`;
		res.writeHead(200, { "Content-Type": "text/event-stream" });
		res.end(`${frame({ role: "assistant", content: "Context checked" }, null)}${frame({}, "stop")}data: [DONE]\n\n`);
	});
	let app: ElectronApplication | undefined;
	try {
		await once(server.listen(0, "127.0.0.1"), "listening");
		const address = server.address();
		if (!address || typeof address === "string") throw new Error("Local provider has no port");
		await Promise.all([
			mkdir(dirname(sessionPath), { recursive: true }),
			mkdir(userData, { recursive: true }),
			mkdir(project),
		]);
		const records = [
			{ type: "session", version: 3, id: sessionId, timestamp, cwd: project },
			...[`Keep this decision.\n\n\`\`\`text\n${old}\n\`\`\``, recent].map((text, index) => ({
				type: "message",
				id: `aabbccd${index}`,
				parentId: index === 0 ? null : "aabbccd0",
				timestamp,
				message: { role: "user", attribution: "user", timestamp: Date.now(), content: [{ type: "text", text }] },
			})),
		];
		await Promise.all([
			writeFile(sessionPath, `${records.map(record => JSON.stringify(record)).join("\n")}\n`),
			writeFile(
				join(userData, "prefs.json"),
				JSON.stringify({
					language: "vi",
					firstRunComplete: true,
					pluginCatalogsOffered: DEFAULT_CATALOGS.map(({ source }) => source),
					onboarding: { tutorialCompleted: { v1: true } },
					proxyDirect: true,
					tabLayouts: [{ version: 1, tabs: [{ cwd: project, sessionPath, kind: "agent" }], activeIndex: 0 }],
				}),
			),
			writeFile(
				join(agentDir, "config.yml"),
				"models:\n  offline: true\nstt:\n  enabled: false\ncompaction:\n  thresholdPercent: 20\n",
			),
			writeFile(
				join(agentDir, "models.yml"),
				`providers:\n  proof:\n    baseUrl: http://127.0.0.1:${address.port}/v1\n    api: openai-completions\n    apiKey: local-only\n    models:\n      - id: ${model}\n        contextWindow: 200000\n        maxTokens: 4096\n`,
			),
		]);
		const env: Record<string, string> = {};
		for (const [key, value] of Object.entries(process.env)) {
			if (value !== undefined && !/^(?:OMP_|PI_|WISA_|ELECTRON_)/i.test(key)) env[key] = value;
		}
		env.WISA_PROFILE_ROOT = profile;
		env.OMP_BUNDLED_OMP = bundledOmp;
		// The isolated Core daemon outlives Electron briefly; let it release the profile database promptly.
		env.OMP_DAEMON_IDLE_EXIT_GRACE_MS = "3000";
		env.OMP_DAEMON_RESUME_LEASE_GRACE_MS = "1000";
		app = await electron.launch({ args: [resolve("out/main/index.js")], env, timeout: 15_000 });
		const page = await app.firstWindow();
		await (await app.browserWindow(page)).evaluate(window => window.setContentSize(1280, 976));
		const activeTab = () => page.evaluate(async () => (await window.omp.tabs.list()).find(tab => tab.active));
		await expect.poll(async () => (await activeTab())?.status).toBe("ready");
		const { tabId } = (await activeTab())!;
		const rpc = (command: RpcCommand) =>
			page.evaluate(({ tabId, command }) => window.omp.rpc.commandForTab(tabId, command), { tabId, command });
		expect(await rpc({ type: "set_model", provider: "proof", modelId: model })).toMatchObject({
			success: true,
		});
		const state = await rpc({ type: "get_state" });
		expect(state.success).toBe(true);
		expect((state.data as RpcSessionState).sessionId).toBe(sessionId);
		expect(await rpc({ type: "get_settings", paths: [threshold] })).toMatchObject({
			data: { values: { [threshold]: 20 } },
		});

		const trigger = page.getByRole("button", { name: vi["contextStrategy.title"], exact: true });
		await expect(trigger).toContainText("40.0k");
		await trigger.click();
		const dialog = page.getByRole("dialog", { name: vi["contextStrategy.title"], exact: true });
		const presets = dialog.getByRole("radiogroup", { name: vi["contextStrategy.compactAt"], exact: true });
		const auto = vi["contextStrategy.thresholdAuto"];
		await expect(presets.getByRole("radio")).toHaveText([auto, "20%", "40%", "60%", "80%"]);
		await expect(presets.getByRole("radio", { name: "20%", checked: true })).toBeVisible();
		await presets.getByRole("radio", { name: auto, exact: true }).click();
		await expect(presets.getByRole("radio", { name: auto, checked: true })).toBeVisible();
		await expect(trigger).toContainText("170.0k");
		expect(await rpc({ type: "get_settings", paths: [threshold] })).toMatchObject({
			data: { values: { [threshold]: -1 } },
		});
		await presets.getByRole("radio", { name: "40%", exact: true }).click();
		await expect(presets.getByRole("radio", { name: "40%", checked: true })).toBeVisible();
		await expect(trigger).toContainText("80.0k");
		expect(await rpc({ type: "get_settings", paths: [threshold] })).toMatchObject({
			data: { values: { [threshold]: 40 } },
		});
		await expect(dialog.getByText(vi["contextStrategy.allSettings"])).toBeVisible();
		await page.keyboard.press("Escape");

		const openPalette = async () => {
			await page.getByRole("button", { name: vi["titlebar.commands"], exact: true }).click();
			return page.getByRole("dialog", { name: vi["palette.searchLabel"], exact: true });
		};
		const palette = await openPalette();
		await palette.getByRole("textbox").fill("garbage");
		await expect(palette.getByText(vi["palette.noMatch"], { exact: true })).toBeVisible();
		await page.keyboard.press("Escape");

		const runShake = async (accept: boolean) => {
			const commands = await openPalette();
			await commands.getByRole("textbox").fill("shake");
			await commands.locator('[data-command-name="shake"]').click();
			const confirmation = page.waitForEvent("dialog").then(async alert => {
				expect(alert.type()).toBe("confirm");
				if (accept) await alert.accept();
				else await alert.dismiss();
			});
			await Promise.all([confirmation, commands.locator('[data-command-name="shake elide"]').click()]);
		};
		await runShake(false);
		expect(await readFile(sessionPath, "utf8")).toContain(old);
		await runShake(true);
		const cleanupToast = page.locator('[aria-live="polite"]').getByText(vi["cmd.shake"], { exact: true });
		await expect(cleanupToast).toBeVisible();
		const rewritten = await readFile(sessionPath, "utf8");
		expect(rewritten).not.toContain(old);
		expect(rewritten).toContain("Keep this decision.");
		expect(rewritten).toContain(recent);
		expect(requests).toEqual([]);

		const followup = "Check which details are still in context";
		const composer = page.locator(".omp-composer-box textarea");
		await composer.fill(followup);
		await composer.press("Enter");
		await expect(page.locator(".omp-assistant-turn").getByText("Context checked", { exact: true })).toBeVisible();
		const sent = requests.find(request => request.includes(followup));
		expect(sent).toBeDefined();
		expect(sent).not.toContain("old output marker");
		expect(sent).not.toContain("/shake");
		expect(sent).toContain("Keep this decision.");
		expect(sent).toContain(recent.trim());
		expect(await rpc({ type: "get_settings", paths: [threshold] })).toMatchObject({
			data: { values: { [threshold]: 40 } },
		});
	} finally {
		if (app) {
			const exited = once(app.process(), "exit");
			await app.evaluate(({ app }) => app.exit(0));
			await exited;
		}
		if (server.listening) {
			const closed = once(server, "close");
			server.close();
			server.closeAllConnections();
			await closed;
		}
		await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 150 });
	}
});

test("Studio exposes Core background preparation without changing the compaction threshold", async () => {
	const profile = await realpath(await mkdtemp(join(tmpdir(), "wisa-background-compaction-")));
	const { userData } = appProfilePaths(profile, false);
	const project = join(profile, "project");
	let app: ElectronApplication | undefined;
	try {
		await Promise.all([mkdir(userData, { recursive: true }), mkdir(project)]);
		await writeFile(join(userData, "prefs.json"), JSON.stringify({ language: "vi", firstRunComplete: true }));
		const env = {
			...process.env,
			WISA_PROFILE_ROOT: profile,
			OMP_SIDECAR: "source",
			OMP_SIDECAR_CLI: resolve("e2e/sidecar-fixture.ts"),
			OMP_BUNDLED_OMP: bundledOmp,
		};
		for (const key of ["ELECTRON_RUN_AS_NODE", "ELECTRON_RENDERER_URL"]) Reflect.deleteProperty(env, key);
		app = await electron.launch({ args: [resolve("out/main/index.js"), project], env });
		const page = await app.firstWindow();
		await expect.poll(async () => (await page.evaluate(() => window.omp.rpc.getState())).success).toBe(true);
		expect(
			await page.evaluate(async path => {
				const state = await window.omp.rpc.getState();
				return window.omp.rpc.command({
					type: "set_session_compaction",
					sessionId: (state.data as RpcSessionState).sessionId,
					values: { [path]: 40 },
				});
			}, threshold),
		).toMatchObject({ success: true });
		const strategy = page.getByRole("button", { name: vi["contextStrategy.title"], exact: true });
		await strategy.click();
		await expect(strategy).toContainText("51.2k");
		await page.keyboard.press("Escape");
		const usageTrigger = page.locator(".omp-context-usage-trigger");
		await usageTrigger.click();
		const usage = page.locator("#omp-context-usage-popover");
		await expect(usage).toContainText(vi["contextUsage.backgroundOn"]);
		await expect(usage).not.toContainText("/garbage");
		await usage.getByRole("button", { name: vi["contextUsage.backgroundSettings"] }).click();
		const settings = page.getByRole("dialog", { name: vi["settings.title"], exact: true });
		await settings.getByRole("button", { name: /compaction\.asyncEnabled/ }).click();
		const toggle = settings.locator(`[id="setting-${asyncCompaction}"]`).getByRole("switch");
		await expect(toggle).toBeChecked();
		await toggle.click();
		await expect(toggle).not.toBeChecked();
		await expect
			.poll(() => page.evaluate(paths => window.omp.rpc.getSettings(paths), [asyncCompaction, threshold]))
			.toMatchObject({ data: { values: { [asyncCompaction]: false, [threshold]: 40 } } });
		await page.keyboard.press("Escape");
		await usageTrigger.click();
		await expect(usage).toContainText(vi["contextUsage.backgroundOff"]);
	} finally {
		if (app?.process().exitCode === null) {
			const exited = once(app.process(), "exit", { signal: AbortSignal.timeout(15_000) });
			await app.evaluate(({ app }) => app.exit(0));
			await exited;
		}
		await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
	}
});

test("Studio translates the fixed-context compaction warning in toasts and history", async () => {
	const profile = await realpath(await mkdtemp(join(tmpdir(), "wisa-compaction-warning-")));
	const { userData } = appProfilePaths(profile, false);
	const project = join(profile, "project");
	let app: ElectronApplication | undefined;
	try {
		await Promise.all([mkdir(userData, { recursive: true }), mkdir(project)]);
		await writeFile(join(userData, "prefs.json"), JSON.stringify({ language: "vi", firstRunComplete: true }));
		const env = {
			...process.env,
			WISA_PROFILE_ROOT: profile,
			OMP_SIDECAR: "source",
			OMP_SIDECAR_CLI: resolve("e2e/sidecar-fixture.ts"),
			OMP_BUNDLED_OMP: bundledOmp,
		};
		for (const key of ["ELECTRON_RUN_AS_NODE", "ELECTRON_RENDERER_URL"]) Reflect.deleteProperty(env, key);
		app = await electron.launch({ args: [resolve("out/main/index.js"), project], env });
		const page = await app.firstWindow();
		await expect.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status).toBe("ready");
		const emit = (message: string) =>
			page.evaluate(value => window.omp.rpc.setSetting("fixture.compactionWarning", value), message);
		const raw =
			"Compaction cannot create headroom — pausing automatic maintenance. " +
			"The system prompt and always-sent tool schemas alone exceed the recovery band; " +
			"reduce fixed context or adjust compaction.modelThresholds.";
		expect(await emit(raw)).toMatchObject({ success: true });
		const toast = page
			.locator('[aria-live="polite"] [role="status"]')
			.filter({ hasText: "Đã tạm dừng nén tự động." });
		await expect(toast.getByText("Nén ngữ cảnh", { exact: true })).toBeVisible();
		await expect(toast).toContainText("compaction.modelThresholds");
		const history = page.locator('.omp-context-turn [role="status"]');
		await expect(history.filter({ hasText: "Đã tạm dừng nén tự động." })).toContainText("compaction.modelThresholds");
		await expect(page.getByText(raw, { exact: true })).toHaveCount(0);

		const unknown = "Unrecognized Core compaction warning";
		expect(await emit(unknown)).toMatchObject({ success: true });
		await expect(page.locator('[aria-live="polite"]').getByText(unknown, { exact: true })).toBeVisible();
		await expect(history.filter({ hasText: unknown })).toBeVisible();
	} finally {
		if (app) {
			const exited = once(app.process(), "exit", { signal: AbortSignal.timeout(15_000) });
			await app.evaluate(({ app }) => app.exit(0));
			await exited;
		}
		await rm(profile, { recursive: true, force: true });
	}
});
