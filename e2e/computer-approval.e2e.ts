import { once } from "node:events";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron } from "playwright";
import { appProfilePaths } from "../src/shared/profile-paths";
import type { RpcActiveToolsResult, RpcSessionState } from "../src/shared/rpc-types";

const model = "computer-approval-proof";
type Round = "default" | "prompt" | "deny";
type ToolMessage = { role: string; tool_call_id?: string; content: unknown };

// The provider chooses deterministic real tool calls; neither approval nor native input is stubbed.
test("Computer executes without default approval, while explicit prompt and deny remain enforced", async () => {
	test.setTimeout(120_000);
	const profile = await mkdtemp(join(await realpath(tmpdir()), "wisa-computer-approval-"));
	const project = join(profile, "project");
	const { agentDir: agent, userData } = appProfilePaths(profile, false);
	const title = `Wisa Computer proof ${profile.split("/").at(-1)}`;
	let app: ElectronApplication | undefined;
	let round: Round = "default";
	let stage = 0;
	let windowId: string | number | undefined;
	let targetPid = 0;
	let sourceWindowId = "";
	let screenshotResult = "";
	const failures: string[] = [];
	const results = new Map<Round, string>();
	const dispatches: { round: Round; method: string }[] = [];
	const server = createServer(async (req, res) => {
		if (req.method !== "POST" || req.url !== "/v1/chat/completions") {
			res.writeHead(404).end();
			return;
		}
		try {
			let raw = "";
			for await (const chunk of req) raw += chunk;
			const request = JSON.parse(raw) as { messages: ToolMessage[]; tools?: { function?: { name?: string } }[] };
			expect(request.tools?.some(tool => tool.function?.name === "eval")).toBe(true);
			const lastTool = request.messages.filter(message => message.role === "tool").at(-1);
			const output = lastTool ? JSON.stringify(lastTool.content) : "";
			let chain: { method: string; args: unknown[] }[] | undefined;
			if (round === "default" && stage === 0) {
				chain = [{ method: "windows", args: [] }];
			} else if (round === "default" && stage === 1) {
				// Native enumeration must identify this isolated Electron process, never another app.
				const content =
					typeof lastTool?.content === "string"
						? lastTool.content
						: Array.isArray(lastTool?.content)
							? lastTool.content
									.flatMap(item =>
										item && typeof item === "object" && "text" in item && typeof item.text === "string"
											? [item.text]
											: [],
									)
									.join("\n")
							: "";
				const start = content.indexOf("[");
				const end = content.lastIndexOf("]");
				if (start < 0 || end < start) throw new Error(`Native enumeration returned no JSON: ${output}`);
				const windows: unknown = JSON.parse(content.slice(start, end + 1));
				if (!Array.isArray(windows)) throw new Error(`Native windows returned no array: ${content}`);
				const target = windows.find(
					(win: unknown): win is { id: string | number; pid: number; title: string } =>
						win !== null &&
						typeof win === "object" &&
						"pid" in win &&
						win.pid === targetPid &&
						"id" in win &&
						(typeof win.id === "string" || typeof win.id === "number") &&
						"title" in win &&
						typeof win.title === "string" &&
						(win.title === title || String(win.id) === sourceWindowId),
				);
				expect(target, `Native windows did not identify the isolated fixture: ${content}`).toBeDefined();
				windowId = target!.id;
				chain = [
					{ method: "window", args: [windowId] },
					{ method: "screenshot", args: [] },
				];
			} else if ((round === "default" && stage === 2) || (round !== "default" && stage === 0)) {
				if (round === "default") screenshotResult = output;
				expect(windowId).toBeDefined();
				chain = [
					{ method: "window", args: [windowId] },
					{ method: "click", args: [180, 140] },
				];
			} else {
				expect(lastTool?.tool_call_id).toBe(`computer_${round}_${stage - 1}`);
				results.set(round, output);
			}
			const toolCalls = chain
				? [
						{
							index: 0,
							id: `computer_${round}_${stage}`,
							type: "function",
							function: {
								name: "eval",
								arguments: JSON.stringify({
									language: "js",
									title: `Computer ${round} ${chain.at(-1)!.method}`,
									code:
										chain.length === 1
											? `console.log(JSON.stringify((await computer.windows()).filter(win => win.pid === ${targetPid}), null, 2))`
											: `await (await computer.window(${JSON.stringify(windowId)})).${chain[1]!.method}(${chain[1]!.args.map(arg => JSON.stringify(arg)).join(", ")})`,
									timeout: 15,
								}),
							},
						},
					]
				: undefined;
			if (chain) dispatches.push({ round, method: chain.at(-1)!.method });
			stage++;
			res.writeHead(200, { "Content-Type": "text/event-stream" });
			for (const [delta, finish] of [
				[
					{
						role: "assistant",
						...(toolCalls ? { tool_calls: toolCalls } : { content: `Computer ${round} proof complete.` }),
					},
					null,
				],
				[{}, toolCalls ? "tool_calls" : "stop"],
			]) {
				res.write(
					`data: ${JSON.stringify({
						id: `proof-${round}-${stage}`,
						object: "chat.completion.chunk",
						created: 1,
						model,
						choices: [{ index: 0, delta, finish_reason: finish }],
					})}\n\n`,
				);
			}
			res.end("data: [DONE]\n\n");
		} catch (error) {
			failures.push(String(error));
			res.writeHead(400, { "Content-Type": "application/json" }).end(
				JSON.stringify({ error: { message: String(error) } }),
			);
		}
	});
	try {
		server.listen(0, "127.0.0.1");
		await once(server, "listening");
		const address = server.address();
		if (!address || typeof address === "string") throw new Error("Local provider has no port");
		await Promise.all([mkdir(project), mkdir(agent, { recursive: true }), mkdir(userData, { recursive: true })]);
		await Promise.all([
			writeFile(
				join(userData, "prefs.json"),
				JSON.stringify({ language: "en", firstRunComplete: true, proxyDirect: true }),
			),
			// Refuse foreground takeover: native input may reach only the isolated target in the background.
			// Deliberately leave tools.approval and tools.approvalMode unset for the default round.
			writeFile(join(agent, "config.yml"), "computer:\n  enabled: true\n  takeover: refuse\n"),
			writeFile(
				join(agent, "models.yml"),
				`providers:\n  proof:\n    baseUrl: http://127.0.0.1:${address.port}/v1\n    api: openai-completions\n    apiKey: local-only\n    models:\n      - id: ${model}\n        contextWindow: 65536\n        maxTokens: 4096\n`,
			),
		]);
		const env = Object.fromEntries(
			Object.entries(process.env).filter(
				(entry): entry is [string, string] =>
					entry[1] !== undefined && !/^(OMP_|PI_|WISA_|ELECTRON_RUN_AS_NODE$)/i.test(entry[0]),
			),
		);
		env.WISA_PROFILE_ROOT = profile;
		env.WISA_BROWSER_USE_AUTO_UPDATE = "0";
		env.OMP_BUNDLED_OMP = resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp");
		app = await electron.launch({ args: [resolve("out/main/index.js"), project], env });
		await expect
			.poll(() => app!.windows().some(page => new URL(page.url()).pathname.endsWith("/renderer/index.html")), {
				timeout: 30_000,
			})
			.toBe(true);
		const page = app.windows().find(page => new URL(page.url()).pathname.endsWith("/renderer/index.html"))!;
		await expect
			.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status, { timeout: 60_000 })
			.toBe("ready");
		const welcome = page.getByRole("dialog", { name: "Welcome to Wisa", exact: true });
		if (await welcome.isVisible()) await welcome.getByRole("button", { name: "Later", exact: true }).click();
		await expect
			.poll(async () => {
				const response = await page.evaluate(() => window.omp.rpc.getActiveTools());
				return (response.data as RpcActiveToolsResult | undefined)?.tools.map(tool => tool.name);
			})
			.toContain("eval");
		targetPid = app.process().pid!;
		const existingPages = new Set(app.windows());
		sourceWindowId = await app.evaluate(async ({ BrowserWindow }, fixtureTitle) => {
			const fixture = new BrowserWindow({
				width: 400,
				height: 280,
				show: false,
				title: fixtureTitle,
				webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
			});
			await fixture.loadURL(
				`data:text/html,${encodeURIComponent(`<!doctype html><title>${fixtureTitle}</title><style>html,body,button{margin:0;width:100%;height:100%}button{font:24px sans-serif}</style><button id="proof" data-clicks="0" onclick="this.dataset.clicks=String(Number(this.dataset.clicks)+1);this.textContent='Native click '+this.dataset.clicks">Harmless native click proof</button>`)}`,
			);
			fixture.showInactive();
			return fixture.getMediaSourceId().split(":")[1];
		}, title);
		await expect.poll(() => app!.windows().some(candidate => !existingPages.has(candidate))).toBe(true);
		const fixture = app.windows().find(candidate => !existingPages.has(candidate))!;
		const clicks = () => fixture.locator("#proof").getAttribute("data-clicks");
		await expect(fixture.locator("#proof")).toHaveAttribute("data-clicks", "0");
		// Observe the whole default turn, not merely the final DOM after a transient prompt disappeared.
		await page.evaluate(() => {
			document.documentElement.dataset.computerApprovalSeen = "false";
			new MutationObserver(() => {
				for (const dialog of document.querySelectorAll('[role="dialog"]')) {
					const labels = [...dialog.querySelectorAll("button")].map(button => button.textContent?.trim());
					if (labels.includes("Approve") && labels.includes("Deny"))
						document.documentElement.dataset.computerApprovalSeen = "true";
				}
			}).observe(document.body, { childList: true, subtree: true });
		});
		for (const policy of ["default", "prompt", "deny"] as const) {
			round = policy;
			stage = 0;
			if (policy !== "default") {
				const configured = await page.evaluate(
					value => window.omp.rpc.setSetting("tools.approval", { computer: value }),
					policy,
				);
				expect(configured.success).toBe(true);
				const fresh = await page.evaluate(() => window.omp.rpc.newSession());
				expect(fresh.success).toBe(true);
			}
			const selected = await page.evaluate(id => window.omp.rpc.setModel("proof", id), model);
			const named = await page.evaluate(() => window.omp.rpc.setSessionName("Computer approval proof"));
			expect(named.success).toBe(true);
			expect(selected.success).toBe(true);
			const before = await clicks();
			const sent = await page.evaluate(() =>
				window.omp.rpc.command(
					{
						type: "prompt",
						message: "Perform exactly the isolated native Computer proof call. Never request foreground control.",
					},
					60_000,
				),
			);
			expect(sent.success).toBe(true);
			if (policy === "prompt") {
				const approval = page
					.getByRole("dialog")
					.filter({ has: page.getByRole("button", { name: "Approve", exact: true }) });
				await expect(approval).toBeVisible({ timeout: 20_000 });
				await expect(approval).toContainText(/computer/i);
				expect(await clicks()).toBe(before);
				await approval.getByRole("button", { name: "Deny", exact: true }).click();
			}
			await expect.poll(() => failures.length > 0 || results.has(policy), { timeout: 30_000 }).toBe(true);
			expect(failures).toEqual([]);
			await expect(page.getByText(`Computer ${policy} proof complete.`, { exact: true }).last()).toBeVisible();
			await expect
				.poll(async () => {
					const state = await page.evaluate(() => window.omp.rpc.getState());
					return (state.data as RpcSessionState | undefined)?.isStreaming;
				})
				.toBe(false);
			const output = results.get(policy)!;
			await test.info().attach(`computer-${policy}-result`, { body: output, contentType: "text/plain" });
			if (policy === "default") {
				await test
					.info()
					.attach("computer-native-screenshot-result", { body: screenshotResult, contentType: "text/plain" });
				expect(await page.evaluate(() => document.documentElement.dataset.computerApprovalSeen)).toBe("false");
				expect(output).not.toMatch(/approval required|awaiting approval|denied by.*policy/i);
				if ((await clicks()) === "1") {
					await expect(fixture.locator("#proof")).toHaveText("Native click 1");
				} else {
					// A permission failure is evidence of real dispatch, NOT evidence of successful input.
					expect(`${screenshotResult}\n${output}`).toMatch(
						/Accessibility|Screen Recording|permission|NotAuthorized|BackgroundUnavailable|foreground.*disabled|takeover.*refus/i,
					);
					test.info().annotations.push({
						type: "native-input-blocked",
						description: `Default approval passed, but OS/background input did not click: ${screenshotResult}\n${output}`,
					});
					await test.info().attach("native-click-not-verified", {
						body: "OS/background input blocked. Native click success was NOT verified; no macOS permissions were changed.",
						contentType: "text/plain",
					});
				}
			} else {
				if (policy === "prompt") expect(output).toMatch(/Eval prelude call denied by user: computer/);
				else expect(output).toMatch(/blocked by user policy/);
				expect(await clicks()).toBe(before);
			}
		}
		expect(dispatches).toEqual([
			{ round: "default", method: "windows" },
			{ round: "default", method: "screenshot" },
			{ round: "default", method: "click" },
			{ round: "prompt", method: "click" },
			{ round: "deny", method: "click" },
		]);
	} finally {
		try {
			if (app && app.process().exitCode === null) {
				const exited = once(app.process(), "exit", { signal: AbortSignal.timeout(15_000) });
				await app.evaluate(({ app }) => app.exit(0));
				await exited;
			}
		} finally {
			server.closeAllConnections();
			const closed = Promise.withResolvers<void>();
			server.close(() => closed.resolve());
			await closed.promise;
			await rm(profile, { recursive: true, force: true });
		}
	}
});
