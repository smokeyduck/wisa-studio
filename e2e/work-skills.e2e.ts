import { once } from "node:events";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron } from "playwright";
import { stringify } from "yaml";
import { DEFAULT_CATALOGS } from "../src/shared/agent-pack-catalogs";
import { CODE_MANAGED_SKILLS_DIR, WORK_MANAGED_SKILLS_DIR } from "../src/shared/managed-skills";
import { appProfilePaths } from "../src/shared/profile-paths";
import type { RpcSessionState, RpcSkillDetail, RpcSkillsResult } from "../src/shared/rpc-types";
import { openSessionSwitcher } from "./session-switcher";

const model = "work-skill-proof";
const requestText = "Record this reusable meeting rule.";
const workSkill = {
	action: "create",
	name: "meeting-notes",
	description: "Draft meeting notes with named owners.",
	body: "# Work: write down the owner of each action item.",
};

test("Work auto-learn stays out of Code and survives a new session and app restart", async () => {
	const profile = await mkdtemp(join(await realpath(tmpdir()), "wisa-work-skills-"));
	const executablePath = process.env.OMP_GUI_TEST_APP;
	const { agentDir, userData } = appProfilePaths(profile, Boolean(executablePath));
	const project = join(profile, "project");
	const work = join(dirname(agentDir), "work");
	let app: ElectronApplication | undefined;
	const server = createServer(async (req, res) => {
		if (req.method !== "POST" || req.url !== "/v1/chat/completions") {
			res.writeHead(404).end();
			return;
		}
		let raw = "";
		for await (const chunk of req) raw += chunk;
		const { messages } = JSON.parse(raw) as { messages: { role: string; content: unknown }[] };
		const last = messages.at(-1);
		const useLearn = last?.role === "user" && JSON.stringify(last.content).includes(requestText);
		const toolCalls = [
			{
				index: 0,
				id: "call_work_learn",
				type: "function",
				function: {
					name: "learn",
					arguments: JSON.stringify({ memory: "Meeting actions need explicit owners.", skill: workSkill }),
				},
			},
		];
		const frame = (delta: object, finish_reason: string | null) =>
			`data: ${JSON.stringify({
				id: "work-skills-proof",
				object: "chat.completion.chunk",
				created: 1,
				model,
				choices: [{ index: 0, delta, finish_reason }],
			})}\n\n`;
		res.writeHead(200, { "Content-Type": "text/event-stream" });
		res.end(
			`${frame(useLearn ? { role: "assistant", tool_calls: toolCalls } : { role: "assistant", content: "Notes checked." }, null)}${frame({}, useLearn ? "tool_calls" : "stop")}data: [DONE]\n\n`,
		);
	});
	try {
		await once(server.listen(0, "127.0.0.1"), "listening");
		const address = server.address();
		if (!address || typeof address === "string") throw new Error("Local provider has no port");
		const seed = async (dir: string, name: string, provenance?: string) => {
			const entry = join(dir, name);
			await mkdir(entry, { recursive: true });
			await writeFile(
				join(entry, "SKILL.md"),
				`---\n${stringify({
					name,
					description: `Fixture ${name}`,
					...(provenance && {
						"x-omp-provenance": { generator: "learn", updated: "2026-01-01T00:00:00Z", projects: [provenance] },
					}),
				})}---\n\n# ${name}\n`,
			);
		};
		await Promise.all([
			mkdir(userData, { recursive: true }),
			mkdir(project),
			mkdir(work, { recursive: true }),
			seed(join(agentDir, CODE_MANAGED_SKILLS_DIR), "legacy-work", work),
			seed(join(agentDir, CODE_MANAGED_SKILLS_DIR), workSkill.name, project),
			seed(join(agentDir, "skills"), "shared-authored"),
		]);
		await Promise.all([
			writeFile(
				join(userData, "prefs.json"),
				JSON.stringify({
					language: "en",
					firstRunComplete: true,
					proxyDirect: true,
					pluginCatalogsOffered: DEFAULT_CATALOGS.map(({ source }) => source),
					onboarding: { tutorialCompleted: { v1: true } },
				}),
			),
			writeFile(
				join(agentDir, "config.yml"),
				"memory:\n  backend: local\nautolearn:\n  enabled: true\ntools:\n  approvalMode: yolo\n",
			),
			writeFile(
				join(agentDir, "models.yml"),
				`providers:\n  proof:\n    baseUrl: http://127.0.0.1:${address.port}/v1\n    api: openai-completions\n    apiKey: proof-local-only\n    models:\n      - id: ${model}\n        contextWindow: 65536\n        maxTokens: 4096\n`,
			),
		]);
		const env = Object.fromEntries(
			Object.entries(process.env).filter(
				(entry): entry is [string, string] =>
					entry[1] !== undefined && !/^(OMP_|PI_|WISA_|ELECTRON_RUN_AS_NODE$)/i.test(entry[0]),
			),
		);
		env.WISA_PROFILE_ROOT = profile;
		env.OMP_DAEMON_IDLE_EXIT_GRACE_MS = "1000";
		env.OMP_DAEMON_RESUME_LEASE_GRACE_MS = "1000";
		if (process.env.OMP_BUNDLED_OMP) env.OMP_BUNDLED_OMP = process.env.OMP_BUNDLED_OMP;
		const launch = async () => {
			app = await electron.launch({
				...(executablePath ? { executablePath } : {}),
				args: executablePath ? [project] : [resolve("."), project],
				env,
			});
			const page = await app.firstWindow();
			await page.waitForFunction(() => window.omp?.rpc != null);
			return page;
		};
		let page = await launch();
		const waitForCwd = async (folder: string) => {
			const expected = await realpath(folder);
			await expect
				.poll(async () => {
					const reply = await page.evaluate(() => window.omp.rpc.getState());
					const cwd = (reply.data as RpcSessionState | undefined)?.cwd;
					return reply.success && cwd ? realpath(cwd) : null;
				})
				.toBe(expected);
		};
		const list = async () => {
			const reply = await page.evaluate(() => window.omp.rpc.getSkills());
			if (!reply.success) throw new Error(reply.error);
			return (reply.data as RpcSkillsResult).skills;
		};
		const tabButton = (id: string) =>
			page.getByRole("tab").and(page.locator(`[id=${JSON.stringify(`omp-tab-${id}`)}]`));
		const openWork = async () => {
			const tab = await page.evaluate(() => window.omp.tabs.spawn({ defaultWorkspace: true }));
			if (!tab?.tabId) throw new Error("Work tab was not created");
			await openSessionSwitcher(page);
			await tabButton(tab.tabId).click();
			await page.locator("[data-session-switcher-trigger]").click();
			await waitForCwd(work);
			return tab.tabId;
		};
		const distinctSkills = async () =>
			(await list()).filter(skill => ["legacy-work", "shared-authored", workSkill.name].includes(skill.name));
		const detail = () => page.evaluate(name => window.omp.rpc.getSkillDetail(name), workSkill.name);
		const quit = async () => {
			if (!app) return;
			await Promise.all([
				once(app.process(), "exit", { signal: AbortSignal.timeout(15_000) }),
				page.evaluate(() => window.omp.app.quit()).catch(() => {}),
			]);
			app = undefined;
		};
		await waitForCwd(project);
		const codeTabId = await page.evaluate(async () => (await window.omp.tabs.list()).find(tab => tab.active)?.tabId);
		if (!codeTabId) throw new Error("Code tab was not selected");
		expect((await distinctSkills()).map(skill => skill.name).sort()).toEqual([workSkill.name, "shared-authored"]);

		const workTabId = await openWork();
		expect((await distinctSkills()).map(skill => skill.name).sort()).toEqual(["legacy-work", "shared-authored"]);
		expect((await page.evaluate(() => window.omp.rpc.setSessionName("Work skills proof"))).success).toBe(true);
		const modelResult = await page.evaluate(modelId => window.omp.rpc.setModel("proof", modelId), model);
		if (!modelResult.success) throw new Error(modelResult.error);
		const prompted = await page.evaluate(text => window.omp.rpc.prompt(text), requestText);
		if (!prompted.success) throw new Error(prompted.error);
		await expect(page.getByText("Notes checked.", { exact: true })).toBeVisible();
		await expect
			.poll(async () => (await page.evaluate(() => window.omp.rpc.getState())).data)
			.toMatchObject({ isStreaming: false });
		expect(await readFile(join(agentDir, WORK_MANAGED_SKILLS_DIR, workSkill.name, "SKILL.md"), "utf8")).toContain(
			workSkill.body,
		);

		const showSkills = async () => {
			const index = page.locator("#sidebar-tool-index-trigger");
			await index.click();
			await page
				.locator("#sidebar-tool-index")
				.getByRole("button", { name: /^Memory(?: \d+)?$/ })
				.click();
			const memory = page.locator('[data-tour="memory"]');
			await expect(memory).toBeVisible();
			await memory.getByRole("tab").and(memory.locator('[data-tab-id="skills"]')).click({ timeout: 5_000 });
		};
		await showSkills();
		await expect(page.getByText(workSkill.description, { exact: true })).toBeVisible();
		await expect(page.getByText("Fixture legacy-work", { exact: true })).toBeVisible();
		await page.getByRole("dialog", { name: /^Memory/ }).getByRole("button", { name: "Close", exact: true }).click();
		await page.keyboard.press("Escape");
		await openSessionSwitcher(page);
		await expect(tabButton(workTabId)).toBeVisible();
		await page.locator("[data-session-switcher-trigger]").click();
		expect((await page.evaluate(() => window.omp.rpc.newSession())).success).toBe(true);
		expect((await detail()).data as RpcSkillDetail).toMatchObject({ body: workSkill.body });
		expect((await page.evaluate(name => window.omp.rpc.setSkillEnabled(name, false), workSkill.name)).success).toBe(
			true,
		);
		expect((await detail()).data as RpcSkillDetail).toMatchObject({ enabled: false });

		await openSessionSwitcher(page);
		await tabButton(codeTabId).click();
		await page.locator("[data-session-switcher-trigger]").click();
		await waitForCwd(project);
		expect((await detail()).data as RpcSkillDetail).toMatchObject({ enabled: true, body: `# ${workSkill.name}` });
		await showSkills();
		await expect(page.getByText(`Fixture ${workSkill.name}`, { exact: true })).toBeVisible();
		await expect(page.getByText(workSkill.description, { exact: true })).toHaveCount(0);
		await quit();
		page = await launch();
		await waitForCwd(project);
		expect((await detail()).data as RpcSkillDetail).toMatchObject({ enabled: true, body: `# ${workSkill.name}` });
		await openWork();
		expect((await detail()).data as RpcSkillDetail).toMatchObject({ enabled: false, body: workSkill.body });
		await quit();
	} finally {
		if (app) {
			const child = app.process();
			if (child.exitCode === null && child.signalCode === null) {
				const exited = once(child, "exit", { signal: AbortSignal.timeout(15_000) });
				child.kill();
				await exited;
			}
		}
		server.closeAllConnections();
		await new Promise<void>(resolveClosed => server.close(() => resolveClosed()));
		await rm(profile, { recursive: true, force: true, maxRetries: 25, retryDelay: 150 });
	}
});
