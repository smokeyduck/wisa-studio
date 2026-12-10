import { once } from "node:events";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron } from "playwright";
import { discoverNeoEndpoints } from "../src/main/browser-preferences";
import { en } from "../src/renderer/locales/en";
import { appProfilePaths } from "../src/shared/profile-paths";
import type { RpcActiveToolsResult, RpcCommand, RpcSessionState } from "../src/shared/rpc-types";
import { openSessionSwitcher } from "./session-switcher";

const model = "browseros-native-proof";
type NativeTool = { name: string; inputSchema: Record<string, unknown> };
type Visit = { round: number; stored: string | null; cookies: string; title: string };
type ProofMode = "browse" | "read" | "blocked" | "invalid-pause" | "pause";

// Core wraps MCP results in tool text; inspect JSON envelopes, never invent a
// native tool name, element selector, page id or legacy browser_use action.
function objects(value: unknown): Record<string, unknown>[] {
	if (typeof value === "string") {
		try {
			return objects(JSON.parse(value));
		} catch {
			return [];
		}
	}
	if (Array.isArray(value)) return value.flatMap(objects);
	if (!value || typeof value !== "object") return [];
	const record = value as Record<string, unknown>;
	return [record, ...Object.values(record).flatMap(objects)];
}

function nativeListing(value: unknown): string {
	if (typeof value === "string" && value.startsWith("Your tabs:")) return value;
	for (const entry of objects(value)) {
		if (typeof entry.text === "string" && entry.text.startsWith("Your tabs:")) return entry.text;
	}
	return "";
}

function listedPage(listing: string, section: string, url: string): number | undefined {
	const block = listing.split("\n\n").find(text => text.startsWith(`${section}:\n`));
	for (const line of block?.split("\n") ?? []) {
		const match = /^\[(\d+)\] (\S+)/.exec(line);
		if (match?.[2] === url) return Number(match[1]);
	}
}

function openPage(tools: NativeTool[], url: string) {
	for (const tool of tools) {
		const schema = tool.inputSchema;
		const properties = schema.properties as Record<string, Record<string, unknown>> | undefined;
		const urlType = properties?.url?.type;
		if (urlType !== "string" && !(Array.isArray(urlType) && urlType.includes("string"))) continue;
		const required = (schema.required ?? []) as string[];
		if (
			tool.name === "tabs" &&
			Array.isArray(properties?.action?.enum) &&
			properties.action.enum.includes("new") &&
			required.every(key => key === "url" || key === "action")
		) {
			return { action: "call", tool: tool.name, arguments: { action: "new", url } };
		}
	}
	throw new Error(
		`Native endpoint has no supported vendor new-page schema: ${tools.map(tool => tool.name).join(", ")}`,
	);
}

test("Work and Code use native BrowserOS through real Core across sessions and restart", async () => {
	const endpoint = process.env.WISA_BROWSEROS_MCP_URL;
	if (process.env.OMP_GUI_TEST_APP && !endpoint)
		throw new Error("Packaged release proof requires a running BrowserOS neo and its WISA_BROWSEROS_MCP_URL.");
	test.skip(
		!endpoint,
		"Native BrowserOS not configured: set WISA_BROWSEROS_MCP_URL to the URL copied from its MCP page; no native proof was run.",
	);
	if (!endpoint) return;
	const url = new URL(endpoint);
	expect(url.protocol).toBe("http:");
	expect(["127.0.0.1", "localhost", "[::1]"]).toContain(url.hostname);
	expect(url.pathname).toBe("/mcp");
	expect(url.port).not.toBe("");
	expect(url.username + url.password + url.search + url.hash).toBe("");
	test.setTimeout(160_000);
	const client = new Client({ name: "wisa-native-browser-proof", version: "1.0.0" });
	const profile = await mkdtemp(join(await realpath(tmpdir()), "wisa-browseros-proof-"));
	const project = join(profile, "project");
	const externalFile = join(profile, "outside-work.txt");
	const fileContent = "Wisa read this note outside the Work folder.";
	const executablePath = process.env.OMP_GUI_TEST_APP;
	const { agentDir: agent, userData } = appProfilePaths(profile, Boolean(executablePath));
	const failures: string[] = [];
	const visits = new Map<number, Visit>();
	const receivedCookies = new Map<number, string>();
	let app: ElectronApplication | undefined;
	const mainPage = () =>
		app?.windows().find(page => !page.isClosed() && new URL(page.url()).pathname.endsWith("/renderer/index.html"));
	let address = "";
	let round = 0;
	let step = 0;
	let mode: ProofMode = "browse";
	let answer = "";
	let promptText = "";
	const expectedTools: NativeTool[] = [];
	const readVendorTools = async () => {
		await client.connect(new StreamableHTTPClientTransport(url));
		expect(client.getServerVersion()?.name).toBe("browseros-neo");
		let cursor: string | undefined;
		do {
			const listed = await client.listTools({ cursor });
			expectedTools.push(...listed.tools);
			cursor = listed.nextCursor;
		} while (cursor);
		expect(expectedTools.length).toBeGreaterThan(0);
	};
	let nativeTools: NativeTool[] = [];
	let blockedRequests = 0;
	const parallel = new Map<string, { index: number; listing?: string }>();
	const parallelRequests = new Set<number>();
	const parallelOpened = new Set<number>();
	const releaseFirstPage = Promise.withResolvers<void>();
	const server = createServer(async (req, res) => {
		const parallelPage = /^\/parallel\/([01])$/.exec(req.url ?? "");
		if (parallelPage) {
			const index = Number(parallelPage[1]);
			parallelRequests.add(index);
			if (index === 0) await releaseFirstPage.promise;
			res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(
				`<title>Parallel Agent ${index}</title><h1>Parallel Agent ${index}</h1>`,
			);
			return;
		}
		if (req.url?.startsWith("/blocked?")) {
			blockedRequests++;
			res.writeHead(200).end("This page must never be opened while paused.");
			return;
		}
		if (req.url?.startsWith("/page?round=")) {
			const visitRound = Number(new URL(req.url, "http://localhost").searchParams.get("round"));
			receivedCookies.set(visitRound, req.headers.cookie ?? "");
			res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(`<!doctype html>
				<title>Native BrowserOS proof ${visitRound}</title><h1>Native BrowserOS local fixture</h1>
				<script>
				const stored = localStorage.getItem('wisa-native-proof');
				localStorage.setItem('wisa-native-proof', 'saved');
				document.cookie = 'wisa_native_${new URL(address).port}_persist=kept; Max-Age=3600; path=/';
				document.cookie = 'wisa_native_${new URL(address).port}_session=kept; path=/';
				fetch('/report', {method:'POST', body:JSON.stringify({round:${visitRound}, stored, cookies:document.cookie, title:document.title})});
				</script>`);
			return;
		}
		if (req.method === "POST" && req.url === "/report") {
			let raw = "";
			for await (const chunk of req) raw += chunk;
			const visit = JSON.parse(raw) as Visit;
			visits.set(visit.round, visit);
			res.writeHead(204).end();
			return;
		}
		if (req.method !== "POST" || req.url !== "/v1/chat/completions") {
			res.writeHead(404).end();
			return;
		}
		try {
			let raw = "";
			for await (const chunk of req) raw += chunk;
			const request = JSON.parse(raw) as { messages: { role: string; content: unknown }[]; tools?: unknown[] };
			// Only drive tools on the explicit test turn, never on Core's auxiliary model requests.
			const userIndex = request.messages.findLastIndex(message => message.role === "user");
			const user = JSON.stringify(request.messages[userIndex]?.content);
			const concurrent = [...parallel].find(([message]) => user?.includes(message))?.[1];
			if (!request.tools?.length || (!concurrent && (!promptText || !user?.includes(promptText)))) {
				res.writeHead(200, { "Content-Type": "text/event-stream" });
				res.end(
					`data: ${JSON.stringify({ id: "native-title", object: "chat.completion.chunk", created: 1, model, choices: [{ index: 0, delta: { role: "assistant", content: "Native BrowserOS proof" }, finish_reason: "stop" }] })}\n\ndata: [DONE]\n\n`,
				);
				return;
			}
			const toolResults = request.messages.slice(userIndex + 1).filter(message => message.role === "tool");
			const lastTool = toolResults.at(-1);
			const nextStep = toolResults.length + 1;
			step = Math.max(step, nextStep);
			const output = JSON.stringify(lastTool?.content);
			let args: object | undefined;
			const reply = concurrent ? `Parallel Agent ${concurrent.index} done.` : answer;
			if (mode === "read" && !concurrent) {
				if (nextStep === 1) {
					const system = request.messages.filter(message => message.role === "system");
					expect(JSON.stringify(system)).toContain("absolute paths, including outside this folder");
					args = { path: externalFile };
				} else {
					expect(nextStep).toBe(2);
					expect(output).toContain(fileContent);
				}
			} else if (concurrent) {
				if (nextStep === 1) args = openPage(nativeTools, `${address}/parallel/${concurrent.index}`);
				else if (nextStep === 2) {
					expect(objects(lastTool?.content).some(value => value.isError === true)).toBe(false);
					parallelOpened.add(concurrent.index);
					// A page request proves overlap, not that BrowserOS has finished assigning its tab.
					await expect
						.poll(() => parallelOpened.size, {
							timeout: 10_000,
							message: "Both native open calls must finish before listing",
						})
						.toBe(2);
					args = { action: "call", tool: "tabs", arguments: { action: "list" } };
				} else {
					expect(nextStep).toBe(3);
					concurrent.listing = nativeListing(lastTool?.content);
				}
			} else if (mode === "browse") {
				if (nextStep === 1) args = { action: "tools" };
				else if (nextStep === 2) {
					const names = objects(lastTool?.content).find(value => Array.isArray(value.tools))?.tools;
					if (!names) throw new Error(`Agent could not list native BrowserOS tools: ${output?.slice(0, 750)}`);
					// Do not warm MCP with a test client before the Agent's first real request.
					if (!expectedTools.length) await readVendorTools();
					expect(names).toEqual(expectedTools.map(tool => tool.name));
					args = { action: "tools", tool: "tabs" };
				} else if (nextStep === 3) {
					nativeTools = objects(lastTool?.content).filter(
						(value): value is NativeTool =>
							typeof value.name === "string" &&
							typeof value.inputSchema === "object" &&
							value.inputSchema !== null,
					);
					if (!nativeTools.length) {
						throw new Error(`No native tool schemas in the Agent response: ${output?.slice(0, 650)}`);
					}
					expect(nativeTools[0]?.inputSchema).toEqual(
						expectedTools.find(tool => tool.name === "tabs")?.inputSchema,
					);
					args = openPage(nativeTools, `${address}/page?round=${round}`);
				} else {
					expect(nextStep).toBe(4);
					expect(objects(lastTool?.content).some(value => value.isError === true)).toBe(false);
					await expect.poll(() => visits.has(round), { timeout: 15_000 }).toBe(true);
				}
			} else if (mode === "pause") {
				if (nextStep === 1) args = { action: "pause", reason: "security_check" };
				else if (nextStep === 2) {
					expect(output).toContain("BrowserOS reconnected");
					args = { action: "tools" };
				} else {
					expect(nextStep).toBe(3);
					const names = objects(lastTool?.content).find(value => Array.isArray(value.tools))?.tools;
					expect(names).toEqual(expectedTools.map(tool => tool.name));
				}
			} else if (nextStep === 1) {
				if (mode === "invalid-pause") args = { action: "pause" };
				else args = openPage(nativeTools, `${address}/blocked?round=${round}`);
			} else {
				expect(nextStep).toBe(2);
				if (mode === "invalid-pause") expect(output).toContain("specific human handoff reason");
				else expect(output).toMatch(/paus/i);
			}
			const toolCalls = args
				? [
						{
							index: 0,
							id: concurrent
								? `parallel_${concurrent.index}_${nextStep}`
								: `native_${mode}_${round}_${nextStep}`,
							type: "function",
							function: {
								name: !concurrent && mode === "read" ? "read" : "browser_use",
								arguments: JSON.stringify(args),
							},
						},
					]
				: undefined;
			res.writeHead(200, { "Content-Type": "text/event-stream" });
			for (const [delta, finish] of [
				[{ role: "assistant", ...(toolCalls ? { tool_calls: toolCalls } : { content: reply }) }, null],
				[{}, toolCalls ? "tool_calls" : "stop"],
			]) {
				res.write(
					`data: ${JSON.stringify({ id: concurrent ? `parallel-${concurrent.index}-${nextStep}` : `native-${mode}-${round}-${nextStep}`, object: "chat.completion.chunk", created: 1, model, choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`,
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
		// Read the publication without warming the vendor MCP before the Agent's first request.
		expect(await discoverNeoEndpoints()).toContain(url.href);
		server.listen(0, "127.0.0.1");
		await once(server, "listening");
		const port = server.address();
		if (!port || typeof port === "string") throw new Error("Local fixture has no TCP port");
		address = `http://127.0.0.1:${port.port}`;
		await Promise.all([mkdir(project), mkdir(agent, { recursive: true }), mkdir(userData, { recursive: true })]);
		const canonicalProject = await realpath(project);
		await Promise.all([
			writeFile(externalFile, fileContent),
			writeFile(
				join(userData, "prefs.json"),
				JSON.stringify({
					language: "en",
					firstRunComplete: true,
					proxyDirect: true,
					onboarding: { tutorialCompleted: { v1: true } },
				}),
			),
			writeFile(join(agent, "config.yml"), "browser:\n  enabled: true\n"),
			writeFile(
				join(agent, "models.yml"),
				`providers:\n  proof:\n    baseUrl: ${address}/v1\n    api: openai-completions\n    apiKey: proof-local-only\n    models:\n      - id: ${model}\n        contextWindow: 65536\n        maxTokens: 4096\n`,
			),
		]);
		const env = Object.fromEntries(
			Object.entries(process.env).filter(
				(entry): entry is [string, string] =>
					entry[1] !== undefined && !/^(OMP_|PI_|WISA_|ELECTRON_RUN_AS_NODE$)/i.test(entry[0]),
			),
		);
		env.WISA_PROFILE_ROOT = profile;
		const launch = () =>
			electron.launch({
				...(executablePath ? { executablePath } : {}),
				args: executablePath ? [project] : [resolve("."), project],
				env,
			});
		const quit = async () => {
			const page = mainPage();
			if (!app || !page) return;
			const launched = app.process();
			const tabs = await page.evaluate(() => window.omp.tabs.list());
			for (const tab of tabs) {
				if (tab.status === "asleep") {
					expect(tab.compacting).toBeFalsy();
					expect(tab.backgroundCompacting).toBeFalsy();
					continue;
				}
				await expect(async () => {
					const response = await page.evaluate(
						id => window.omp.rpc.commandForTab(id, { type: "get_state" }),
						tab.tabId,
					);
					if (!response.success) throw new Error(`Idle state for tab ${tab.tabId}: ${response.error}`);
					expect(response.data).toMatchObject({ isStreaming: false });
					const state = response.data as RpcSessionState;
					expect(state.isCompacting, `Compaction for tab ${tab.tabId}`).toBeFalsy();
					expect(state.hasPendingAsyncWork, `Async work for tab ${tab.tabId}`).toBeFalsy();
				}).toPass({ timeout: 10_000 });
			}
			await Promise.all([once(launched, "exit", { signal: AbortSignal.timeout(15_000) }), app.close()]);
			expect(launched.exitCode).toBe(0);
			app = undefined;
		};
		app = await launch();
		for (round = 0; round < 4; round++) {
			await expect.poll(() => mainPage() !== undefined, { timeout: 30_000 }).toBe(true);
			const page = mainPage();
			if (!page) throw new Error("Wisa main window closed during native MCP proof");
			await page.waitForFunction(() => window.omp?.rpc != null);
			let expectedCwd = canonicalProject;
			if (round === 0) {
				const spawned = await page.evaluate(() => window.omp.tabs.spawn({ defaultWorkspace: true }));
				if (!spawned?.tabId || !spawned.cwd) throw new Error("Work tab was not created");
				expectedCwd = await realpath(spawned.cwd);
				await openSessionSwitcher(page);
				await page
					.getByRole("tab")
					.and(page.locator(`[id=${JSON.stringify(`omp-tab-${spawned.tabId}`)}]`))
					.click();
				await page.locator("[data-session-switcher-trigger]").click();
			}
			await expect
				.poll(
					async () => {
						const response = await page.evaluate(() => window.omp.rpc.getState());
						const cwd = (response.data as RpcSessionState | undefined)?.cwd;
						return response.success && cwd ? await realpath(cwd) : undefined;
					},
					{ timeout: 60_000 },
				)
				.toBe(expectedCwd);
			if (round === 1) expect((await page.evaluate(() => window.omp.rpc.newSession())).success).toBe(true);
			if (round === 2) {
				const spawned = await page.evaluate(cwd => window.omp.tabs.spawn({ cwd }), project);
				if (!spawned?.tabId) throw new Error("Second Agent tab was not created");
				const newTab = page
					.getByRole("tab")
					.and(page.locator(`[id=${JSON.stringify(`omp-tab-${spawned.tabId}`)}]`));
				await openSessionSwitcher(page);
				await newTab.click();
				await expect(newTab).toHaveAttribute("aria-selected", "true");
				await page.locator("[data-session-switcher-trigger]").click();
			}
			await expect
				.poll(async () => {
					const response = await page.evaluate(() => window.omp.rpc.getActiveTools());
					return (response.data as RpcActiveToolsResult | undefined)?.tools.map(tool => tool.name);
				})
				.toContain("browser_use");
			if (round === 1 || round === 2) {
				const resumed = await page.evaluate(() => window.omp.browser.command({ action: "resume" }));
				expect(resumed.status).not.toBe("paused");
			}
			expect((await page.evaluate(id => window.omp.rpc.setModel("proof", id), model)).success).toBe(true);
			const prompt = async (nextMode: ProofMode) => {
				mode = nextMode;
				step = 0;
				answer = `Native proof ${mode} ${round} complete.`;
				promptText = `Run the local native BrowserOS ${mode} proof, round ${round}.`;
				const sent = await page.evaluate(
					message => window.omp.rpc.command({ type: "prompt", message }, 60_000),
					promptText,
				);
				if (!sent.success) throw new Error(`${sent.error}; ${failures.join("; ")}`);
				if (mode === "pause") {
					const resume = page.getByRole("button", { name: en["browser.resume"], exact: true });
					await expect(resume).toBeVisible();
					expect(step).toBe(1);
					const { data } = await page.evaluate(() => window.omp.rpc.command({ type: "get_state" }));
					expect((data as RpcSessionState).isStreaming).toBe(true);
					await resume.click();
				}
				const expectedStep = mode === "browse" ? 4 : mode === "pause" ? 3 : 2;
				await expect
					.poll(() => failures.length > 0 || step >= expectedStep, {
						timeout: 55_000,
						message: `Native BrowserOS ${mode}, round ${round}: Agent did not reach step ${expectedStep}`,
					})
					.toBe(true);
				expect(failures).toEqual([]);
				await expect(page.getByText(answer, { exact: true }).last()).toBeVisible();
			};
			if (round === 0) await prompt("read");
			await prompt("browse");
			const connected = await page.evaluate(() => window.omp.browser.getState());
			expect(connected.status).toBe("connected");
			expect(connected.endpoint).toBe(endpoint);
			expect(visits.get(round)?.title).toBe(`Native BrowserOS proof ${round}`);
			expect(visits.get(round)?.cookies).toContain(`wisa_native_${port.port}_persist=kept`);
			if (round === 0) expect(visits.get(round)?.stored).toBeNull();
			else {
				expect(visits.get(round)?.stored).toBe("saved");
				expect(receivedCookies.get(round)).toContain(`wisa_native_${port.port}_persist=kept`);
				expect(receivedCookies.get(round)).toContain(`wisa_native_${port.port}_session=kept`);
			}
			// Human command is distinct from the Agent's pause-only capability.
			expect((await page.evaluate(() => window.omp.browser.command({ action: "pause" }))).status).toBe("paused");
			await prompt("blocked");
			expect((await page.evaluate(() => window.omp.browser.getState())).status).toBe("paused");
			expect(blockedRequests).toBe(0);
			if (round === 0) {
				expect((await page.evaluate(() => window.omp.browser.command({ action: "resume" }))).status).toBe(
					"connected",
				);
				await prompt("invalid-pause");
				expect((await page.evaluate(() => window.omp.browser.getState())).status).toBe("connected");
				await prompt("pause");
				expect((await page.evaluate(() => window.omp.browser.getState())).status).toBe("connected");
				const codeTab = await page.evaluate(cwd => window.omp.tabs.spawn({ cwd }), project);
				if (!codeTab?.tabId) throw new Error("Code tab was not created after the Work proof");
				await openSessionSwitcher(page);
				await page
					.getByRole("tab")
					.and(page.locator(`[id=${JSON.stringify(`omp-tab-${codeTab.tabId}`)}]`))
					.click();
				await page.locator("[data-session-switcher-trigger]").click();
			}
			if (round === 2) {
				await quit();
				// Closing Wisa must leave external BrowserOS and its MCP endpoint alive.
				expect((await client.listTools()).tools.length).toBeGreaterThan(0);
				app = await launch();
			}
		}
		const page = mainPage();
		if (!page) throw new Error("Wisa main window closed before the parallel Agent proof");
		await page.evaluate(() => window.omp.browser.command({ action: "resume" }));
		const promptAgent = async (index: number) => {
			const spawned = await page.evaluate(cwd => window.omp.tabs.spawn({ cwd }), project);
			if (!spawned?.tabId) throw new Error(`Agent ${index} tab was not created`);
			const { tabId } = spawned;
			const command = (rpc: RpcCommand) =>
				page.evaluate(({ tabId, rpc }) => window.omp.rpc.commandForTab(tabId, rpc), { tabId, rpc });
			await expect.poll(async () => (await command({ type: "get_state" })).success).toBe(true);
			expect((await command({ type: "set_session_name", name: `Parallel Agent ${index}` })).success).toBe(true);
			expect((await command({ type: "set_model", provider: "proof", modelId: model })).success).toBe(true);
			const message = `Run native concurrent local Agent proof ${index}.`;
			parallel.set(message, { index });
			expect((await command({ type: "prompt", message })).success).toBe(true);
			return command;
		};
		const firstCommand = await promptAgent(0);
		await expect
			.poll(() => parallelRequests.has(0), { message: "First Agent did not start loading its page" })
			.toBe(true);
		const secondCommand = await promptAgent(1);
		try {
			await expect
				.poll(() => parallelRequests.has(1) || failures.length > 0, {
					message: "Second Agent waited for the first Agent's blocked navigation",
				})
				.toBe(true);
			expect(failures).toEqual([]);
			expect(parallelRequests.has(1)).toBe(true);
		} finally {
			releaseFirstPage.resolve();
		}
		await expect
			.poll(() => [...parallel.values()].every(proof => proof.listing !== undefined) || failures.length > 0)
			.toBe(true);
		expect(failures).toEqual([]);
		const [first, second] = parallel.values();
		if (!first?.listing || !second?.listing) throw new Error("Missing native listings from parallel Agents");
		const firstUrl = `${address}/parallel/0`;
		const secondUrl = `${address}/parallel/1`;
		const firstPage = listedPage(first.listing, "Your tabs", firstUrl);
		const secondPage = listedPage(second.listing, "Your tabs", secondUrl);
		expect(firstPage).toEqual(expect.any(Number));
		expect(secondPage).toEqual(expect.any(Number));
		expect(firstPage).not.toBe(secondPage);
		expect(listedPage(first.listing, "Other agents' tabs", secondUrl), first.listing).toBe(secondPage);
		expect(listedPage(second.listing, "Other agents' tabs", firstUrl), second.listing).toBe(firstPage);
		expect(listedPage(first.listing, "Your tabs", secondUrl), first.listing).toBeUndefined();
		expect(listedPage(second.listing, "Your tabs", firstUrl), second.listing).toBeUndefined();
		await Promise.all(
			[firstCommand, secondCommand].map(command =>
				expect
					.poll(async () => {
						const state = await command({ type: "get_state" });
						const data = state.data as RpcSessionState | undefined;
						return (
							state.success && data?.isStreaming === false && !data.isCompacting && !data.hasPendingAsyncWork
						);
					})
					.toBe(true),
			),
		);
		await quit();
		expect((await client.listTools()).tools.length).toBeGreaterThan(0);
	} finally {
		releaseFirstPage.resolve();
		// Terminate only this disposable Wisa instance; never external BrowserOS.
		if (app) {
			await app
				.evaluate(({ app }) => app.exit(0))
				.catch(error => {
					if (!String(error).includes("Target page, context or browser has been closed")) throw error;
				});
			await app.close();
		}
		await client.close();
		server.closeAllConnections();
		const closed = Promise.withResolvers<void>();
		server.close(() => closed.resolve());
		await closed.promise;
		await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
	}
});
