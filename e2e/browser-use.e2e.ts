import { execFile } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { expect, test } from "@playwright/test";
import { _electron as electron } from "playwright";
import type { RpcActiveToolsResult, RpcSessionState } from "../src/shared/rpc-types";

const model = "browser-proof";
const button = "Confirm Browser Use";
const clicked = "Browser action completed";
const answer = "Verified the local Browser Use action.";

test("Browser Use preserves its private profile across sessions, Agent tabs and app restarts", async () => {
	test.setTimeout(140_000);
	// Resolve aliases in the runner's temporary root before launching Studio.
	const profile = await mkdtemp(join(await realpath(tmpdir()), "wisa-browser-proof-"));
	const project = join(profile, "project");
	const executablePath = process.env.OMP_GUI_TEST_APP;
	const name = executablePath ? "wisa-studio" : "wisa-studio-dev";
	const agent = join(profile, `.${name}`, "agent");
	const userData = join(profile, "appData", name);
	const browser = process.env.WISA_BROWSER_USE_BROWSER ?? "chromium";
	const failures: string[] = [];
	let calls = 0;
	let round = 0;
	const receivedCookies = new Map<number, string>();
	let app: Awaited<ReturnType<typeof electron.launch>> | undefined;
	const mainPage = () =>
		app?.windows().find(page => !page.isClosed() && new URL(page.url()).pathname.endsWith("/renderer/index.html"));
	let address: string;
	let title: string;
	const server = createServer(async (req, res) => {
		if (req.url?.startsWith("/page?round=")) {
			const visitRound = Number(new URL(req.url, "http://localhost").searchParams.get("round"));
			receivedCookies.set(visitRound, req.headers.cookie ?? "");
			res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(`<!doctype html>
				<title>${title}</title><p id="saved"></p>
				<script>document.getElementById('saved').textContent = localStorage.getItem('proof') || 'Fresh profile';</script>
				<button onclick="localStorage.setItem('proof','Saved local state'); document.cookie='wisa_session=kept; path=/'; document.cookie='wisa_persist=kept; Max-Age=3600; path=/'; this.replaceWith(document.createTextNode('${clicked}'))">${button}</button>`);
			return;
		}
		if (req.method !== "POST" || req.url !== "/v1/chat/completions") {
			res.writeHead(404).end();
			return;
		}
		try {
			let raw = "";
			for await (const chunk of req) raw += chunk;
			const request = JSON.parse(raw) as {
				messages: { role: string; content: unknown }[];
				tools?: { function?: { name?: string; description?: string } }[];
			};
			const turn = ((++calls - 1) % 3) + 1;
			const toolOutput = JSON.stringify(request.messages.filter(message => message.role === "tool"));
			let args: object | undefined;
			if (turn === 1) {
				args = { action: "navigate", url: `${address}/page?round=${round}` };
			} else if (turn === 2) {
				expect(toolOutput).toContain(title);
				expect(toolOutput).toContain(round === 0 ? "Fresh profile" : "Saved local state");
				if (process.platform === "win32") {
					// Headless Chromium returns AX and screenshots too, but has no native top-level window.
					await expect
						.poll(
							async () => {
								const { stdout } = await promisify(execFile)(
									"powershell.exe",
									[
										"-NoProfile",
										"-NonInteractive",
										"-Command",
										"Get-Process -Name chrome -ErrorAction SilentlyContinue | Where-Object MainWindowHandle | ForEach-Object MainWindowTitle",
									],
									{ windowsHide: true, timeout: 5_000 },
								);
								return stdout;
							},
							{ timeout: 8_000 },
						)
						.toContain(title);
				}
				const element = /\[(\d+)\] button/.exec(toolOutput)?.[1];
				expect(toolOutput).toContain(button);
				expect(element).toBeDefined();
				args = { action: "click", element: Number(element) };
			} else {
				expect(turn).toBe(3);
				expect(toolOutput).toContain(clicked);
			}
			const toolCalls = args
				? [
						{
							index: 0,
							id: `call_browser_${turn}`,
							type: "function",
							function: { name: "browser_use", arguments: JSON.stringify(args) },
						},
					]
				: undefined;
			res.writeHead(200, { "Content-Type": "text/event-stream" });
			for (const [delta, finish] of [
				[{ role: "assistant", ...(toolCalls ? { tool_calls: toolCalls } : { content: answer }) }, null],
				[{}, toolCalls ? "tool_calls" : "stop"],
			]) {
				const chunk = {
					id: `chatcmpl-browser-${turn}`,
					object: "chat.completion.chunk",
					created: 1,
					model,
					choices: [{ index: 0, delta, finish_reason: finish }],
				};
				res.write(`data: ${JSON.stringify(chunk)}\n\n`);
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
		const port = server.address();
		if (!port || typeof port === "string") throw new Error("Local fixture has no TCP port");
		address = `http://127.0.0.1:${port.port}`;
		title = `Local Browser Use proof ${port.port}`;
		await Promise.all([mkdir(project), mkdir(agent, { recursive: true }), mkdir(userData, { recursive: true })]);
		const canonicalProject = await realpath(project);
		await Promise.all([
			writeFile(
				join(userData, "prefs.json"),
				JSON.stringify({ language: "en", firstRunComplete: true, proxyDirect: true }),
			),
			writeFile(join(agent, "config.yml"), "browser:\n  enabled: true\n"),
			writeFile(
				join(agent, "models.yml"),
				`providers:\n  proof:\n    baseUrl: ${address}/v1\n    api: openai-completions\n    apiKey: proof-local-only\n    models:\n      - id: ${model}\n        contextWindow: 65536\n        maxTokens: 4096\n`,
			),
		]);
		// Exercise the package's bundled Browser Use, not a release fetched during the test.
		const env = Object.fromEntries(
			Object.entries(process.env).filter(
				(entry): entry is [string, string] =>
					entry[1] !== undefined && !/^(OMP_|PI_|WISA_|ELECTRON_RUN_AS_NODE$)/i.test(entry[0]),
			),
		);
		env.WISA_PROFILE_ROOT = profile;
		env.WISA_BROWSER_USE_AUTO_UPDATE = "0";
		env.WISA_BROWSER_USE_BROWSER = browser;
		const launch = () =>
			electron.launch({
				...(executablePath ? { executablePath } : {}),
				args: executablePath ? [project] : [resolve("."), project],
				env,
			});
		app = await launch();
		const output: string[] = [];
		app.process().stdout?.on("data", chunk => output.push(String(chunk)));
		app.process().stderr?.on("data", chunk => output.push(String(chunk)));
		await expect
			.poll(() => mainPage() !== undefined, { timeout: 30_000 })
			.toBe(true)
			.catch(error => {
				throw new Error(`Wisa did not open its main window:\n${output.join("")}`, { cause: error });
			});
		const initialPage = mainPage();
		if (!initialPage) throw new Error("Wisa main window closed before the Browser Use proof");
		let page = initialPage;
		await page.waitForFunction(() => window.omp?.rpc != null);
		await expect
			.poll(
				async () => {
					const response = await page.evaluate(() => window.omp.rpc.getState());
					const cwd = (response.data as RpcSessionState | undefined)?.cwd;
					// Core can return the same directory through an alias, e.g. /var on macOS.
					return response.success && cwd ? await realpath(cwd) : undefined;
				},
				{ timeout: 60_000 },
			)
			.toBe(canonicalProject);
		await expect
			.poll(async () => {
				const response = await page.evaluate(() => window.omp.rpc.getActiveTools());
				return (response.data as RpcActiveToolsResult | undefined)?.tools.map(tool => tool.name);
			})
			.toContain("browser_use");
		const browserSetting = await page.evaluate(() => window.omp.rpc.getSettings(["browser.enabled"]));
		expect(browserSetting.success).toBe(true);
		expect(browserSetting.data).toMatchObject({ values: { "browser.enabled": false } });
		await expect(page.getByRole("button", { name: "Open WISA Browser", exact: true })).toHaveCount(0);
		expect(await page.evaluate(() => "browser" in window.omp)).toBe(false);
		for (round = 0; round < 4; round++) {
			if (round === 1) {
				const fresh = await page.evaluate(() => window.omp.rpc.newSession());
				if (!fresh.success) throw new Error(fresh.error);
			} else if (round === 2) {
				const spawned = await page.evaluate(cwd => window.omp.tabs.spawn({ cwd }), project);
				if (!spawned?.tabId) throw new Error("Second Agent tab was not created");
				expect(await page.evaluate(id => window.omp.tabs.setActive(id), spawned.tabId)).toBe(true);
			} else if (round === 3) {
				await Promise.all([
					once(app.process(), "exit", { signal: AbortSignal.timeout(15_000) }),
					page.evaluate(() => window.omp.app.quit()).catch(() => {}),
				]);
				const browserProfile = join(
					userData,
					"browser-use",
					browser === "chrome" ? "chrome-profile" : "profile",
					"Default",
				);
				expect((await readFile(join(browserProfile, "History"))).includes(Buffer.from(address))).toBe(true);
				app = await launch();
				await expect.poll(() => mainPage() !== undefined, { timeout: 30_000 }).toBe(true);
				const reopened = mainPage();
				if (!reopened) throw new Error("Wisa did not reopen its main window");
				page = reopened;
				await page.waitForFunction(() => window.omp?.rpc != null);
			}
			await expect
				.poll(async () => {
					const response = await page.evaluate(() => window.omp.rpc.getActiveTools());
					return (response.data as RpcActiveToolsResult | undefined)?.tools.map(tool => tool.name);
				})
				.toContain("browser_use");
			const named = await page.evaluate(() => window.omp.rpc.setSessionName("Browser Use proof"));
			if (!named.success) throw new Error(named.error);
			const selected = await page.evaluate(id => window.omp.rpc.setModel("proof", id), model);
			if (!selected.success) throw new Error(selected.error);
			const sent = await page.evaluate(
				url =>
					window.omp.rpc.command(
						{
							type: "prompt",
							message: `Open ${url}/page and click its button.`,
						},
						60_000,
					),
				address,
			);
			if (!sent.success) throw new Error(`${sent.error}; model requests: ${calls}; ${failures.join("; ")}`);
			await expect.poll(() => failures.length > 0 || calls >= (round + 1) * 3, { timeout: 60_000 }).toBe(true);
			expect(failures).toEqual([]);
			expect(calls).toBe((round + 1) * 3);
			await expect(page.getByText(answer, { exact: true }).last()).toBeVisible();
			if (round > 0) {
				expect(receivedCookies.get(round)).toContain("wisa_persist=kept");
				expect(receivedCookies.get(round)).toContain("wisa_session=kept");
			}
		}
		await page.screenshot({ path: "test-results/browser-use-profile.png" });
	} finally {
		try {
			const page = mainPage();
			if (app && page) {
				// Quit through Studio so its sidecar and Chromium shut down first.
				await Promise.all([
					once(app.process(), "exit", { signal: AbortSignal.timeout(15_000) }),
					page.evaluate(() => window.omp.app.quit()).catch(() => {}),
				]);
			} else {
				await app?.close();
			}
		} finally {
			server.closeAllConnections();
			await new Promise<void>(resolveClose => server.close(() => resolveClose()));
			await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
		}
	}
});
