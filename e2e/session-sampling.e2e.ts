import { once } from "node:events";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron } from "playwright";
import { appProfilePaths } from "../src/shared/profile-paths";

const model = "session-sampling-proof";
const reasoningModel = "gpt-5-session-sampling-proof";

test("Core handles desktop model selection, sampling and scheduled session identity", async () => {
	const profile = await mkdtemp(join(tmpdir(), "wisa-session-sampling-"));
	const project = join(profile, "project");
	const executablePath = process.env.OMP_GUI_TEST_APP;
	const { agentDir, userData } = appProfilePaths(profile, Boolean(executablePath));
	const turns = new Map<string, { temperature?: number }>();
	const overridePrompt = "Check the override";
	const resetPrompt = "Check the reset";
	const emptyPrompt = "Check missing output";
	const scheduledPrompt = "Check the scheduled conversation";
	const server = createServer(async (req, res) => {
		if (req.method !== "POST" || req.url !== "/v1/chat/completions") {
			res.writeHead(404).end();
			return;
		}
		let raw = "";
		for await (const chunk of req) raw += chunk;
		const request = JSON.parse(raw) as {
			temperature?: number;
			messages: { role: string; content: unknown }[];
			tools?: unknown[];
		};
		const prompts = [overridePrompt, resetPrompt, emptyPrompt, scheduledPrompt];
		let turn: string | undefined;
		for (let i = request.tools?.length ? request.messages.length - 1 : -1; i >= 0 && !turn; i--) {
			const message = request.messages[i];
			if (message?.role !== "user") continue;
			const text = typeof message.content === "string" ? message.content : JSON.stringify(message.content);
			turn = prompts.find(prompt => text?.includes(prompt));
		}
		if (turn && !turns.has(turn)) turns.set(turn, request);
		const reply =
			turn === overridePrompt ? "Override checked" : turn === resetPrompt ? "Reset checked" : "Background response";
		const chunk = (delta: object, finish_reason: string | null) =>
			`data: ${JSON.stringify({
				id: "sampling-proof",
				object: "chat.completion.chunk",
				created: 1,
				model,
				choices: [{ index: 0, delta, finish_reason }],
			})}\n\n`;
		res.writeHead(200, { "Content-Type": "text/event-stream" });
		res.write(chunk(turn === emptyPrompt ? { role: "assistant" } : { role: "assistant", content: reply }, null));
		res.write(chunk({}, "stop"));
		res.end("data: [DONE]\n\n");
	});
	let app: ElectronApplication | undefined;
	try {
		await once(server.listen(0, "127.0.0.1"), "listening");
		const address = server.address();
		if (!address || typeof address === "string") throw new Error("Local provider has no port");
		await Promise.all([mkdir(project), mkdir(agentDir, { recursive: true }), mkdir(userData, { recursive: true })]);
		await Promise.all([
			writeFile(
				join(userData, "prefs.json"),
				JSON.stringify({
					language: "en",
					firstRunComplete: true,
					proxyDirect: true,
					onboarding: { tutorialCompleted: { v1: true } },
				}),
			),
			writeFile(join(agentDir, "config.yml"), "models:\n  offline: true\n"),
			writeFile(
				join(agentDir, "models.yml"),
				`providers:
  proof:
    baseUrl: http://127.0.0.1:${address.port}/v1
    api: openai-completions
    apiKey: local-only
    models:
      - id: ${model}
        contextWindow: 65536
        maxTokens: 4096
      - id: ${reasoningModel}
        reasoning: true
        contextWindow: 65536
        maxTokens: 4096
`,
			),
		]);
		const env = Object.fromEntries(
			Object.entries(process.env).filter(([key]) =>
				/^(PATH|SystemRoot|WINDIR|COMSPEC|PATHEXT|DISPLAY|XAUTHORITY|LANG|TEMP|TMP|OMP_BUNDLED_OMP)$/i.test(key),
			),
		);
		app = await electron.launch({
			executablePath,
			args: executablePath ? [project] : [resolve("out/main/index.js"), project],
			env: { ...env, WISA_PROFILE_ROOT: profile },
		});
		const page = await app.firstWindow();
		const composer = page.locator(".omp-composer-box textarea");
		await expect.poll(() => page.evaluate(async () => (await window.omp.sidecar.getStatus()).status)).toBe("ready");
		expect(await page.evaluate(id => window.omp.rpc.setModel("proof", id), model)).toMatchObject({ success: true });
		const submit = async (text: string) => {
			await composer.fill(text);
			await page.getByRole("button", { name: "Send (Enter)", exact: true }).click();
		};
		const picker = page.locator("#omp-model-picker");
		for (const command of ["/model", "/switch"]) {
			await submit(command);
			const search = picker.getByRole("textbox", { name: "Search models" });
			await expect(search).toHaveValue("");
			await search.fill("previous search");
			await page.keyboard.press("Escape");
			await expect(picker).not.toBeVisible();
		}
		const state = () => page.evaluate(async () => (await window.omp.rpc.getState()).data);
		const fast = { model: { id: reasoningModel }, thinkingLevel: "low", fastModeActive: true };
		await submit(`/model proof/${reasoningModel}:low:fast`);
		await expect(page.getByText(`Model set to proof/${reasoningModel}.`, { exact: true })).toBeVisible();
		await expect.poll(state).toMatchObject(fast);
		await submit(`/switch proof/${model}:high:fast`);
		await expect(page.getByText(`proof/${model} cannot run at the "fast" speed.`, { exact: true })).toBeVisible();
		expect(await state()).toMatchObject(fast);
		await submit(`/model proof/${model}:not-a-tier`);
		await expect(page.getByText(`Unknown model: proof/${model}:not-a-tier.`, { exact: false })).toBeVisible();
		expect(await state()).toMatchObject(fast);
		await submit(`/switch proof/${reasoningModel}:std:high`);
		await expect(page.getByText(`Session-only model: proof/${reasoningModel}.`, { exact: true })).toBeVisible();
		await expect
			.poll(state)
			.toMatchObject({ model: { id: reasoningModel }, thinkingLevel: "high", fastModeActive: false });
		await submit(`/switch proof/${model}`);
		await expect(page.getByText(`Session-only model: proof/${model}.`, { exact: true })).toBeVisible();
		await expect.poll(state).toMatchObject({ model: { id: model } });
		expect(turns.size).toBe(0);
		await submit("/compact");
		await expect(page.getByText("Nothing to compact (session too small)", { exact: true })).toBeVisible();
		await expect(composer).toHaveValue("");
		await submit("/sampling temperature 0");
		await expect(page.getByText("temperature: 0", { exact: true })).toBeVisible();
		await submit(overridePrompt);
		await expect(page.locator(".omp-transcript-scroll").getByText("Override checked", { exact: true })).toBeVisible();
		expect(turns.get(overridePrompt)?.temperature).toBe(0);
		await submit("/sampling temperature default");
		await expect(page.getByText("temperature: provider default", { exact: true })).toBeVisible();
		await submit(resetPrompt);
		await expect(page.locator(".omp-transcript-scroll").getByText("Reset checked", { exact: true })).toBeVisible();
		expect(turns.has(resetPrompt)).toBe(true);
		expect(turns.get(resetPrompt)).not.toHaveProperty("temperature");
		await submit(emptyPrompt);
		await expect(page.getByRole("alert").filter({ hasText: /Retry failed:.*empty stop/ })).toBeVisible();

		const runId = await page.evaluate(
			async ({ cwd, prompt, selector }) => {
				const scheduler = window.omp.scheduler;
				const saved = await scheduler.create({
					title: "Session identity proof",
					prompt,
					cwd,
					schedule: { kind: "once", at: Date.now() + 3600_000 },
					model: selector,
					tools: "read_only",
					depth: { kind: "check" },
					timeoutMs: 60_000,
					verify: null,
					notify: "on_failure",
					origin: { createdBy: "user", sessionPath: null },
					startPaused: false,
				});
				if (!saved.ok) throw new Error(`Cannot schedule proof: ${saved.problems.join(", ")}`);
				const run = await scheduler.runNow(saved.task.id);
				if (!run) throw new Error("No scheduled run was created");
				return run.id;
			},
			{ cwd: project, prompt: scheduledPrompt, selector: `proof/${model}` },
		);
		const run = () => page.evaluate(id => window.omp.scheduler.getRun(id), runId);
		await expect
			.poll(run, { timeout: 25_000 })
			.toMatchObject({ state: "succeeded", report: { summary: "Background response" } });
		const saved = await run();
		if (!saved?.sessionPath) throw new Error("The completed scheduled run has no conversation");
		const transcript = await readFile(saved.sessionPath, "utf8");
		const [, header] = transcript.split("\n", 2);
		expect(JSON.parse(header)).toMatchObject({ type: "session", id: runId });
		expect(transcript).toContain(scheduledPrompt);
		expect(turns.has(scheduledPrompt)).toBe(true);
		await expect(page.locator(".omp-transcript-scroll")).not.toContainText(scheduledPrompt);
	} finally {
		if (app && app.process().exitCode === null) {
			const exited = once(app.process(), "exit");
			await app.evaluate(({ app }) => app.exit(0));
			await exited;
		}
		server.close();
		await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
	}
});
