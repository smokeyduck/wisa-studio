import { once } from "node:events";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron } from "playwright";
import { appProfilePaths } from "../src/shared/profile-paths";
import type { RpcActiveToolsResult, RpcCommand, RpcSessionState } from "../src/shared/rpc-types";
import { openSessionSwitcher } from "./session-switcher";

const model = "split-proof";
const handoff = "Reviewed the workspace; check report.md next.";

const prompts = {
	writer: "Leave a handoff for the reviewer.",
	reviewer: "Read the handoff from the writer.",
};

const planRequest = "Write and propose the release proof plan.";
const planPath = "local://release-proof-plan.md";
const planMarkdown = "# Release proof\n\n- Verify the preserved plan.\n";

test("split layout stays usable and agents exchange a handoff through Core", async () => {
	test.setTimeout(90_000);
	const profile = await mkdtemp(join(tmpdir(), "wisa-split-proof-"));
	const project = join(profile, "project");
	const { agentDir: agent, userData } = appProfilePaths(profile, false);
	const failures: string[] = [];
	const turns: string[] = [];
	let app: ElectronApplication | undefined;
	const writerStarted = Promise.withResolvers<void>();
	const releaseWriter = Promise.withResolvers<void>();
	const releaseProposal = Promise.withResolvers<void>();
	const server = createServer(async (req, res) => {
		if (req.method !== "POST" || req.url !== "/v1/chat/completions") {
			res.writeHead(404).end();
			return;
		}
		try {
			let raw = "";
			for await (const chunk of req) raw += chunk;
			const request = JSON.parse(raw) as {
				messages: { role: string; content: unknown }[];
				tools?: { function?: { name?: string } }[];
			};
			const lastUser = request.messages.findLastIndex(message => message.role === "user");
			const user = JSON.stringify(request.messages[lastUser]?.content) ?? "";
			const output = request.messages.slice(lastUser + 1).filter(message => message.role === "tool");
			let tool: { name: string; args: object } | undefined;
			let text: string | undefined;
			if (user.includes(planRequest)) {
				if (output.length === 0) {
					tool = { name: "write", args: { path: planPath, content: planMarkdown } };
				} else {
					expect(output).toHaveLength(1);
					await releaseProposal.promise;
					tool = request.tools?.some(entry => entry.function?.name === "propose")
						? { name: "propose", args: { title: "release-proof" } }
						: { name: "bash", args: { command: "propose release-proof" } };
				}
			} else {
				const role = user.includes(prompts.writer) ? "writer" : "reviewer";
				expect(user).toContain(prompts[role]);
				turns.push(`${role}:${output.length}`);
				if (output.length === 0) {
					if (role === "writer") {
						writerStarted.resolve();
						await releaseWriter.promise;
					}
					expect(request.tools?.some(entry => entry.function?.name === "workspace_peer")).toBe(true);
					tool = { name: "workspace_peer", args: { action: role === "writer" ? "status" : "receive" } };
				} else if (role === "writer" && output.length === 1) {
					expect(JSON.stringify(output[0]?.content)).toContain("Reviewer proof");
					tool = { name: "workspace_peer", args: { action: "send", message: handoff } };
				} else {
					expect(output).toHaveLength(role === "writer" ? 2 : 1);
					expect(JSON.stringify(output.at(-1)?.content)).toContain(
						role === "writer" ? "no turn was started" : handoff,
					);
					text = `${role} proof complete`;
				}
			}
			const id = `peer_${lastUser}_${output.length}`;
			const delta = tool
				? {
						role: "assistant",
						tool_calls: [
							{
								index: 0,
								id,
								type: "function",
								function: { name: tool.name, arguments: JSON.stringify(tool.args) },
							},
						],
					}
				: { role: "assistant", content: text };
			res.writeHead(200, { "Content-Type": "text/event-stream" });
			for (const [item, finish] of [
				[delta, null],
				[{}, tool ? "tool_calls" : "stop"],
			]) {
				res.write(
					`data: ${JSON.stringify({ id, object: "chat.completion.chunk", created: 1, model, choices: [{ index: 0, delta: item, finish_reason: finish }] })}\n\n`,
				);
			}
			res.end("data: [DONE]\n\n");
		} catch (error) {
			failures.push(String(error));
			res.writeHead(400).end(String(error));
		}
	});
	try {
		server.listen(0, "127.0.0.1");
		await once(server, "listening");
		const address = server.address();
		if (!address || typeof address === "string") throw new Error("Fixture server did not bind a port");
		await Promise.all([mkdir(project), mkdir(agent, { recursive: true }), mkdir(userData, { recursive: true })]);
		await Promise.all([
			writeFile(
				join(userData, "prefs.json"),
				JSON.stringify({ language: "en", firstRunComplete: true, proxyDirect: true }),
			),
			writeFile(join(agent, "config.yml"), "stt:\n  enabled: false\nmodels:\n  offline: true\n"),
			writeFile(
				join(agent, "models.yml"),
				`providers:\n  proof:\n    baseUrl: http://127.0.0.1:${address.port}/v1\n    api: openai-completions\n    apiKey: proof-local-only\n    models:\n      - id: ${model}\n        contextWindow: 65536\n        maxTokens: 4096\n`,
			),
		]);
		const env: Record<string, string> = { WISA_PROFILE_ROOT: profile };
		for (const key of [
			"PATH",
			"SystemRoot",
			"WINDIR",
			"COMSPEC",
			"PATHEXT",
			"DISPLAY",
			"XAUTHORITY",
			"LANG",
			"TEMP",
			"TMP",
		]) {
			const value = process.env[key];
			if (value !== undefined) env[key] = value;
		}
		app = await electron.launch({ args: [resolve("."), project], env });
		const page = await app.firstWindow();
		const tabs = () => page.evaluate(() => window.omp.tabs.list());
		const command = (tabId: string, rpc: RpcCommand) =>
			page.evaluate(({ tabId, rpc }) => window.omp.rpc.commandForTab(tabId, rpc), { tabId, rpc });
		const setupTab = async (tabId: string, name: string) => {
			await expect
				.poll(async () => {
					const { data } = await command(tabId, { type: "get_active_tools" });
					return (data as RpcActiveToolsResult | undefined)?.tools.map(tool => tool.name);
				})
				.toContain("workspace_peer");
			expect((await command(tabId, { type: "set_session_name", name })).success).toBe(true);
			expect((await command(tabId, { type: "set_model", modelId: model, provider: "proof" })).success).toBe(true);
			const { data } = await command(tabId, { type: "get_state" });
			const state = data as RpcSessionState;
			expect(state.cwd).toBe(project);
			return state.sessionId;
		};
		await expect.poll(async () => (await tabs()).find(tab => tab.status === "ready")?.cwd).toBe(project);
		const writer = (await tabs())[0]!.tabId;
		const writerSession = await setupTab(writer, "Writer proof");
		const onboarding = page.getByRole("dialog", { name: "Welcome to WISA", exact: true });
		if (await onboarding.isVisible()) await onboarding.getByRole("button", { name: "Close", exact: true }).click();
		const tutorial = page.getByRole("dialog", { name: "Getting started with WISA", exact: true });
		if (await tutorial.isVisible()) {
			await tutorial.getByRole("button", { name: "Skip tutorial", exact: true }).click();
			await expect(tutorial).toBeHidden();
		}
		await page.getByRole("button", { name: /^Commands\b/ }).click();
		const search = page.getByRole("dialog", { name: "Search commands" }).getByRole("textbox");
		await search.fill("new-tab");
		await search.press("Enter");
		await expect.poll(async () => (await tabs()).length).toBe(2);
		const reviewer = (await tabs()).find(tab => tab.tabId !== writer)!.tabId;
		expect(await setupTab(reviewer, "Reviewer proof")).not.toBe(writerSession);
		await openSessionSwitcher(page);
		await page.locator(`[id="omp-tab-${writer}"]`).click({ button: "right" });
		await page.getByRole("menuitem", { name: "Split right", exact: true }).click();
		await expect(page.locator(".omp-session-pane")).toHaveCount(2);
		await openSessionSwitcher(page);
		await page.locator("[data-session-switcher-trigger]").click();
		await expect(page.getByRole("button", { name: "Open WISA Browser", exact: true })).toHaveCount(0);
		await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.setContentSize(800, 920));
		await expect(page.getByRole("separator", { name: "Resize session panes" })).toHaveAttribute(
			"aria-orientation",
			"horizontal",
		);
		const writerPane = page.getByRole("region", { name: "Session: Writer proof", exact: true });
		const reviewerPane = page.getByRole("region", { name: "Session: Reviewer proof", exact: true });
		const planOptions = { name: "Plan mode: agent drafts a plan before acting", exact: true, pressed: true };
		const writerPlan = writerPane.getByRole("button", planOptions);
		const reviewerPlan = reviewerPane.getByRole("button", planOptions);
		const review = writerPane.getByRole("button", { name: "Right sidebar", exact: true });
		const inspector = writerPane.locator(".omp-inspector");
		const conversation = writerPane.locator(".omp-session-conversation");
		const width = await conversation.evaluate(node => node.getBoundingClientRect().width);
		await review.click();
		await expect(inspector.getByRole("button", { name: "Terminal", exact: true })).toBeEnabled();
		await expect(inspector.getByRole("button", { name: "Agents", exact: true })).toHaveCount(0);
		await expect(reviewerPane.locator(".omp-inspector")).toHaveCount(0);
		expect(await conversation.evaluate(node => node.getBoundingClientRect().width)).toBe(width);
		await page.screenshot({ path: test.info().outputPath("split-review.png"), animations: "disabled" });
		await inspector.locator("header").getByRole("button", { name: "Close", exact: true }).click();
		const composer = writerPane.locator("textarea").first();
		await composer.press("Shift+Tab");
		await expect
			.poll(async () => {
				const { data } = await command(writer, { type: "get_state" });
				return (data as RpcSessionState | undefined)?.planModeEnabled;
			})
			.toBe(true);
		await expect(writerPlan).toHaveText("Plan");
		await expect(reviewerPlan).toHaveCount(0);
		await expect(inspector).toHaveCount(0);
		await composer.press("Shift+Tab");
		await expect
			.poll(async () => {
				const { data } = await command(writer, { type: "get_state" });
				return (data as RpcSessionState | undefined)?.planModeEnabled;
			})
			.toBe(false);

		const writerTurn = command(writer, { type: "prompt", message: prompts.writer });
		await writerStarted.promise;
		await composer.press("Shift+Tab");
		await expect(writerPlan).toHaveText("Plan");
		await expect(reviewerPlan).toHaveCount(0);
		await expect(inspector).toHaveCount(0);
		await composer.press("Shift+Tab");
		await expect(writerPlan).toHaveCount(0);
		releaseWriter.resolve();
		expect((await writerTurn).success).toBe(true);
		await expect(page.getByText("writer proof complete", { exact: true })).toBeVisible();
		expect(failures).toEqual([]);
		expect(turns).toEqual(["writer:0", "writer:1", "writer:2"]);
		expect((await command(reviewer, { type: "prompt", message: prompts.reviewer })).success).toBe(true);
		await expect(page.getByText("reviewer proof complete", { exact: true })).toBeVisible();
		expect(failures).toEqual([]);
		expect(turns).toEqual(["writer:0", "writer:1", "writer:2", "reviewer:0", "reviewer:1"]);
		await expect.poll(async () => (await tabs()).map(tab => tab.status)).toEqual(["ready", "ready"]);

		await composer.press("Shift+Tab");
		await expect(writerPlan).toHaveText("Plan");
		expect((await command(writer, { type: "prompt", message: planRequest })).success).toBe(true);
		const readPlan = (tabId: string) =>
			page.evaluate(
				({ tabId, path, sessionId }) => window.omp.fs.readPlan({ tabId, path, sessionId, findDraft: false }),
				{
					tabId,
					path: planPath,
					sessionId: writerSession,
				},
			);
		await expect.poll(() => readPlan(writer)).toMatchObject({ ok: true, path: planPath, content: planMarkdown });
		expect(await readPlan(reviewer)).toMatchObject({ ok: false, content: null });
		await expect(inspector.getByRole("heading", { name: "Release proof", exact: true })).toBeVisible();
		await expect(inspector.getByRole("button", { name: "Refresh plan" })).toBeEnabled();

		const saved = join(project, "saved-plan.md");
		await app.evaluate(({ dialog }, filePath) => {
			dialog.showSaveDialog = async () => ({ canceled: false, filePath });
		}, saved);
		releaseProposal.resolve();
		await inspector.getByRole("button", { name: /^Save plan\b/ }).click();
		await expect.poll(() => readFile(saved, "utf8").catch(() => null)).toBe(planMarkdown);
		await expect
			.poll(async () => {
				const response = await command(writer, { type: "get_state" });
				const state = response.success ? (response.data as RpcSessionState) : undefined;
				return Boolean(state?.sessionId && state.sessionId !== writerSession && !state.planModeEnabled);
			})
			.toBe(true);
		expect(failures).toEqual([]);
	} finally {
		releaseWriter.resolve();
		releaseProposal.resolve();
		try {
			if (app) {
				await Promise.all([app.waitForEvent("close", { timeout: 10_000 }), app.evaluate(({ app }) => app.exit(0))]);
			}
		} finally {
			server.closeAllConnections();
			await new Promise<void>(resolveClose => server.close(() => resolveClose()));
			await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
		}
	}
});
