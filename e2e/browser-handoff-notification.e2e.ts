import { once } from "node:events";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import type { Notification as DesktopNotification } from "electron";
import { _electron as electron } from "playwright";
import { en } from "../src/renderer/locales/en";
import { appProfilePaths } from "../src/shared/profile-paths";
import type { RpcActiveToolsResult } from "../src/shared/rpc-types";
import { openSessionSwitcher } from "./session-switcher";

test("a BrowserOS handoff notifies once, reveals its Agent, and waits for explicit resume", async () => {
	const title = "BrowserOS needs your help";
	const model = "handoff-fixture";
	const answer = "Finished the same turn after BrowserOS resumed.";
	const message = "Wait for me to sign in to the test browser.";
	const modelRequests: { ended: boolean; content: unknown }[] = [];
	const profile = await mkdtemp(join(await realpath(tmpdir()), "wisa-browser-handoff-"));
	const project = join(profile, "project");
	const publication = join(profile, "browserclaw");
	const { agentDir, userData } = appProfilePaths(profile, false);
	const server = createServer(async (req, res) => {
		if (req.method !== "POST" || (req.url !== "/mcp" && req.url !== "/v1/chat/completions")) {
			res.writeHead(404).end();
			return;
		}
		const chunks: Buffer[] = [];
		for await (const chunk of req) chunks.push(Buffer.from(chunk));
		const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
		if (req.url === "/mcp") {
			if (body.id == null) {
				res.writeHead(202).end();
				return;
			}
			const result =
				body.method === "initialize"
					? {
							protocolVersion: body.params.protocolVersion,
							serverInfo: { name: "browseros-neo", version: "fixture" },
							capabilities: { tools: {} },
						}
					: { tools: [] };
			res.writeHead(200, { "Content-Type": "application/json" }).end(
				JSON.stringify({ jsonrpc: "2.0", id: body.id, result }),
			);
			return;
		}
		const messages = body.messages as { role: string; content: unknown }[];
		const last = messages.at(-1);
		const isTestTurn = JSON.stringify(messages.findLast(entry => entry.role === "user")?.content)?.includes(message);
		const ended = last?.role === "tool";
		if (isTestTurn) modelRequests.push({ ended, content: last?.content });
		const delta = !isTestTurn
			? { content: "Browser handoff proof" }
			: ended
				? { content: answer }
				: {
						tool_calls: [
							{
								index: 0,
								id: `pause-${modelRequests.length}`,
								type: "function",
								function: {
									name: "browser_use",
									arguments: JSON.stringify({ action: "pause", reason: "sign_in" }),
								},
							},
						],
					};
		res.writeHead(200, { "Content-Type": "text/event-stream" });
		for (const [content, finish] of [
			[{ role: "assistant", ...delta }, null],
			[{}, !isTestTurn || ended ? "stop" : "tool_calls"],
		]) {
			res.write(
				`data: ${JSON.stringify({ id: `request-${modelRequests.length}`, object: "chat.completion.chunk", created: 1, model, choices: [{ index: 0, delta: content, finish_reason: finish }] })}\n\n`,
			);
		}
		res.end("data: [DONE]\n\n");
	});
	try {
		server.listen(0, "127.0.0.1");
		await once(server, "listening");
		const address = server.address();
		if (!address || typeof address === "string") throw new Error("Missing fixture address");
		const root = `http://127.0.0.1:${address.port}`;
		await Promise.all([project, publication, agentDir, userData].map(dir => mkdir(dir, { recursive: true })));
		await Promise.all([
			writeFile(join(publication, "runtime.json"), JSON.stringify({ url: root })),
			writeFile(
				join(userData, "prefs.json"),
				JSON.stringify({
					language: "en",
					firstRunComplete: true,
					proxyDirect: true,
					notificationsWhenFocused: true,
					notificationSound: false,
					onboarding: { tutorialCompleted: { v1: true } },
				}),
			),
			writeFile(join(agentDir, "config.yml"), "browser:\n  enabled: true\n"),
			writeFile(
				join(agentDir, "models.yml"),
				`providers:\n  proof:\n    baseUrl: ${root}/v1\n    api: openai-completions\n    apiKey: local\n    models:\n      - id: ${model}\n        contextWindow: 32768\n        maxTokens: 4096\n`,
			),
		]);
		const env = Object.fromEntries(
			Object.entries(process.env).filter(
				(entry): entry is [string, string] =>
					entry[1] !== undefined && !/^(OMP_|PI_|WISA_|ELECTRON_RUN_AS_NODE$)/i.test(entry[0]),
			),
		);
		const app = await electron.launch({
			args: [resolve("."), project],
			env: { ...env, WISA_PROFILE_ROOT: profile, BROWSERCLAW_DIR: publication },
		});
		try {
			// Verify the native Notification contract without relying on OS banners or Focus Assist in CI.
			await app.evaluate(({ Notification }) => {
				const handoffs: DesktopNotification[] = [];
				Reflect.set(Notification, "fixtureHandoffs", handoffs);
				Notification.isSupported = () => true;
				Notification.prototype.show = function (this: DesktopNotification) {
					handoffs.push(this);
				};
				Notification.prototype.close = function (this: DesktopNotification) {
					Reflect.set(this, "fixtureClosed", true);
				};
			});
			const notices = () =>
				app.evaluate(({ Notification }) =>
					(Reflect.get(Notification, "fixtureHandoffs") as DesktopNotification[])
						.filter(item => item.title === "BrowserOS needs your help")
						.map(item => ({
							body: item.body,
							silent: item.silent,
							closed: Reflect.get(item, "fixtureClosed") === true,
						})),
				);
			const mainPage = () =>
				app
					.windows()
					.find(page => !page.isClosed() && new URL(page.url()).pathname.endsWith("/renderer/index.html"));
			await expect.poll(() => mainPage() !== undefined, { timeout: 30_000 }).toBe(true);
			const page = mainPage();
			if (!page) throw new Error("Studio main renderer did not open");
			await page.waitForFunction(() => window.omp?.rpc != null);
			await expect
				.poll(() =>
					page.evaluate(async () => {
						const { data } = await window.omp.rpc.getActiveTools();
						return (data as RpcActiveToolsResult | undefined)?.tools.map(tool => tool.name);
					}),
				)
				.toContain("browser_use");
			const active = await page.evaluate(async () => (await window.omp.tabs.list()).find(tab => tab.active));
			if (!active) throw new Error("No active Agent");
			const original = page.locator(`[id="omp-tab-${active.tabId}"]`);
			expect((await page.evaluate(() => window.omp.rpc.setSessionName("Handoff origin"))).success).toBe(true);
			expect((await page.evaluate(id => window.omp.rpc.setModel("proof", id), model)).success).toBe(true);
			await page.evaluate(() => window.omp.browser.command({ action: "pause" }));
			expect(await notices()).toEqual([]);
			await page.evaluate(() => window.omp.browser.command({ action: "resume" }));
			const send = () => page.evaluate(text => window.omp.rpc.prompt(text), message);
			expect((await send()).success).toBe(true);
			const resume = page.getByRole("button", { name: en["browser.resume"], exact: true });
			await expect(resume).toBeVisible();
			const shown = {
				body: "Finish the requested step in BrowserOS neo, then click Resume Agent in WISA.",
				silent: true,
				closed: false,
			};
			await expect.poll(notices).toEqual([shown]);
			const other = await page.evaluate(cwd => window.omp.tabs.spawn({ cwd }), project);
			if (!other) throw new Error("Could not open a second Agent tab");
			const otherTab = page.locator(`[id="omp-tab-${other.tabId}"]`);
			await openSessionSwitcher(page);
			await otherTab.click();
			await expect(otherTab).toHaveAttribute("aria-selected", "true");
			await app.evaluate(({ Notification }, label) => {
				const handoff = (Reflect.get(Notification, "fixtureHandoffs") as DesktopNotification[]).find(
					item => item.title === label,
				);
				handoff?.emit("click");
			}, title);
			await openSessionSwitcher(page);
			await expect(original).toHaveAttribute("aria-selected", "true");
			await page.locator("[data-session-switcher-trigger]").click();
			await expect(resume).toBeVisible();
			expect(modelRequests.map(request => request.ended)).toEqual([false]);
			await resume.click();
			await expect(page.getByText(answer, { exact: true }).last()).toBeVisible();
			expect(JSON.stringify(modelRequests.at(-1)?.content)).toContain(
				"The user clicked Resume Agent and BrowserOS reconnected",
			);
			await expect.poll(notices).toEqual([{ ...shown, closed: true }]);
			await page.evaluate(() => window.omp.prefs.set("notifications", false));
			expect((await send()).success).toBe(true);
			await expect(resume).toBeVisible();
			await resume.click();
			await expect.poll(() => modelRequests.map(request => request.ended)).toEqual([false, true, false, true]);
			expect(await notices()).toEqual([{ ...shown, closed: true }]);
		} finally {
			await Promise.all([
				once(app.process(), "exit", { signal: AbortSignal.timeout(10_000) }),
				app.evaluate(({ app }) => app.exit(0)),
			]);
		}
	} finally {
		server.closeAllConnections();
		await new Promise<void>(resolve => server.close(() => resolve()));
		await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
	}
});
