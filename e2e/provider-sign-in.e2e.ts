import { once } from "node:events";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron } from "playwright";
import { en } from "../src/renderer/locales/en";
import { IPC_COMMANDS } from "../src/shared/ipc-types";
import { appProfilePaths } from "../src/shared/profile-paths";

const model = "provider-sign-in-proof";
const prompt = "Use the saved provider credential.";
const reply = "The updated provider credential reached the model.";

test("provider sign-in stays usable in Electron and a saved key reaches a model through Core", async () => {
	const profile = await mkdtemp(join(tmpdir(), "wisa-provider-sign-in-"));
	const project = join(profile, "project");
	const { agentDir, userData } = appProfilePaths(profile, false);
	const chatRequests = new Set<string | undefined>();
	const server = createServer(async (req, res) => {
		if (req.method !== "POST" || req.url !== "/v1/chat/completions") {
			res.writeHead(404).end();
			return;
		}
		let raw = "";
		for await (const chunk of req) raw += chunk;
		const body = JSON.parse(raw) as { model: string; messages: { role: string; content: unknown }[] };
		if (
			body.model === model &&
			body.messages.some(message => message.role === "user" && JSON.stringify(message.content)?.includes(prompt))
		) {
			chatRequests.add(req.headers.authorization);
		}
		if (req.headers.authorization !== "Bearer updated-local-test-key") {
			res.writeHead(401, { "Content-Type": "application/json" }).end('{"error":{"message":"Invalid test key"}}');
			return;
		}
		const chunk = (delta: object, finish_reason: string | null) =>
			`data: ${JSON.stringify({ id: "test", object: "chat.completion.chunk", created: 1, model, choices: [{ index: 0, delta, finish_reason }] })}\n\n`;
		res.writeHead(200, { "Content-Type": "text/event-stream" });
		res.write(chunk({ role: "assistant", content: reply }, null));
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
				`providers:\n  local:\n    baseUrl: http://127.0.0.1:${address.port}/v1\n    api: openai-completions\n    auth: none\n    models:\n      - id: local-ready\n  openrouter:\n    baseUrl: http://127.0.0.1:${address.port}/v1\n    api: openai-completions\n    auth: oauth\n    models:\n      - id: ${model}\n        contextWindow: 65536\n        maxTokens: 4096\n`,
			),
		]);
		const env = Object.fromEntries(
			Object.entries(process.env).filter(([key]) =>
				/^(PATH|SystemRoot|WINDIR|COMSPEC|PATHEXT|DISPLAY|XAUTHORITY|LANG|TEMP|TMP)$/i.test(key),
			),
		);
		app = await electron.launch({
			args: [resolve("out/main/index.js"), project],
			env: {
				...env,
				WISA_PROFILE_ROOT: profile,
				OMP_BUNDLED_OMP: resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
				WISA_BROWSER_USE_AUTO_UPDATE: "0",
			},
		});
		const page = await app.firstWindow();
		await (await app.browserWindow(page)).evaluate(window => window.setContentSize(1536, 1088));
		// Intercept OS browser and clipboard calls, leaving the production renderer and clipboard IPC in place.
		// Authorization starts on real Core; the error below goes through its actual loopback listener.
		await app.evaluate(({ clipboard, ipcMain }, channel) => {
			clipboard.writeText = text => {
				Reflect.set(globalThis, "copiedProviderLink", text);
			};
			let attempts = 0;
			ipcMain.removeHandler(channel);
			ipcMain.handle(channel, (_event, target: string) => {
				if (++attempts === 1) throw new Error("No default browser association");
				Reflect.set(globalThis, "providerAuthorizationTarget", target);
			});
		}, IPC_COMMANDS.SYSTEM_OPEN_EXTERNAL);
		await expect.poll(() => page.evaluate(async () => (await window.omp.sidecar.getStatus()).status)).toBe("ready");
		const openProviders = async () => {
			await page.getByRole("button", { name: /^Commands\b/ }).click();
			const search = page.getByRole("dialog", { name: "Search commands" }).getByRole("textbox");
			await search.fill("providers");
			await search.press("Enter");
			await expect(page.getByRole("heading", { name: en["providers.title"], exact: true })).toBeVisible();
		};
		await openProviders();
		const row = (name: string | RegExp) =>
			page.locator("[data-tour=providers] .omp-list-row").filter({ hasText: name });
		const codex = row("ChatGPT Plus/Pro (Codex Subscription)");
		const browser = page.getByRole("dialog", { name: en["extDialog.openUrl.title"], exact: true });
		const open = browser.getByRole("button", { name: en["extDialog.openUrl.open"], exact: true });
		await codex.getByRole("button", { name: en["providers.login"], exact: true }).click();
		await open.click();
		await expect(browser.getByRole("alert")).toHaveText(en["extDialog.openUrl.failed"]);
		await expect(browser.getByText(en["extDialog.openUrl.waiting"], { exact: true })).toHaveCount(0);
		await browser.getByRole("button", { name: en["links.copyLink"], exact: true }).click();
		await expect(page.getByText(en["links.copiedLink"], { exact: true })).toBeVisible();
		await open.click();
		await expect(browser.getByText(en["extDialog.openUrl.waiting"], { exact: true })).toBeVisible();
		const target = new URL(
			await app.evaluate(() => Reflect.get(globalThis, "providerAuthorizationTarget") as string),
		);
		const isLoopback = ["localhost", "127.0.0.1"].includes(target.hostname);
		const authorization = isLoopback
			? new URL((await fetch(target, { redirect: "manual" })).headers.get("location") ?? "")
			: target;
		expect(authorization.hostname).toBe("auth.openai.com");
		expect(
			await app.evaluate(
				(_electron, url) => Reflect.get(globalThis, "copiedProviderLink") === url,
				authorization.href,
			),
		).toBe(true);
		const callback = new URL(authorization.searchParams.get("redirect_uri") ?? "");
		expect(["localhost", "127.0.0.1"]).toContain(callback.hostname);
		callback.searchParams.set("state", authorization.searchParams.get("state") ?? "");
		callback.searchParams.set("error", "server_error");
		callback.searchParams.set("error_description", "Test account cannot authorize this application");
		expect((await fetch(callback)).status).toBe(500);
		await expect(browser).toBeHidden();
		await expect(codex.getByRole("alert")).toContainText("Test account cannot authorize this application");
		await expect(codex.getByRole("button", { name: en["providers.login"], exact: true })).toBeEnabled();

		const anthropic = row(/Anthropic \(Claude Pro\/Max\)/);
		await anthropic.getByRole("button", { name: en["providers.login"], exact: true }).click();
		await expect(browser).toBeVisible();
		await open.click();
		await expect(browser.getByText(en["extDialog.openUrl.waiting"], { exact: true })).toBeVisible();
		// The page may be dismissed while the browser step is open. Trigger the page action
		// without stealing focus from the modal; the sign-in must still be answerable.
		await page
			.getByRole("button", { name: en["settings.backToChat"], exact: true, includeHidden: true })
			.evaluate(node => (node as HTMLElement).click());
		await expect(page.getByRole("heading", { name: en["providers.title"], exact: true })).toBeHidden();
		await expect(browser).toBeVisible();
		await browser.getByRole("button", { name: en["common.cancel"], exact: true }).click();
		await expect(browser).toBeHidden();

		await openProviders();
		const openrouter = row(/^OpenRouter/);
		for (const key of ["old-local-test-key", "updated-local-test-key"]) {
			await openrouter.getByRole("button", { name: en["providers.apiKey.use"], exact: true }).click();
			const keyDialog = page.getByRole("dialog", { name: "OpenRouter API key", exact: true });
			await keyDialog.getByLabel(en["providers.apiKey.label"], { exact: true }).fill(key);
			await keyDialog.getByRole("button", { name: en["providers.apiKey.save"], exact: true }).click();
			await expect(keyDialog).toBeHidden();
			await expect(openrouter).toHaveAttribute("data-ready", "true");
		}
		await page.getByRole("button", { name: en["settings.backToChat"], exact: true }).click();
		const selected = await page.evaluate(id => window.omp.rpc.setModel("openrouter", id), model);
		expect(selected).toMatchObject({ success: true });
		const composer = page.locator(".omp-composer-box textarea");
		await composer.fill(prompt);
		await composer.press("Enter");
		await expect(page.getByText(reply, { exact: true })).toBeVisible();
		// Adding a key does not remove the existing account. Core may try it before the new one.
		expect(chatRequests.has("Bearer updated-local-test-key")).toBe(true);
	} finally {
		if (app && app.process().exitCode === null) {
			const exited = once(app.process(), "exit");
			await app.evaluate(({ app }) => app.exit(0));
			await exited;
		}
		server.close();
		await rm(profile, { recursive: true, force: true });
	}
});
