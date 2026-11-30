import { once } from "node:events";
import * as fs from "node:fs/promises";
import { createServer } from "node:http";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron } from "playwright";
import { appProfilePaths } from "../src/shared/profile-paths";

// Real renderer and Core; provider data and requests stay on loopback.
test("refreshes one provider from the editor and keeps media out of model selection", async () => {
	const profile = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-provider-refresh-"));
	const { agentDir, userData } = appProfilePaths(profile, false);
	const project = path.join(profile, "project");
	await Promise.all([
		fs.mkdir(agentDir, { recursive: true }),
		fs.mkdir(userData, { recursive: true }),
		fs.mkdir(project),
	]);
	await fs.writeFile(
		path.join(userData, "prefs.json"),
		JSON.stringify({
			language: "en",
			firstRunComplete: true,
			onboarding: { tutorialCompleted: { v1: true } },
			networkLookupEnabled: false,
		}),
	);
	let updated = false;
	const server = createServer((request, response) => {
		if (request.method !== "GET" || request.url !== "/v1/models") {
			response.writeHead(404).end();
			return;
		}
		const data = updated
			? [{ id: "new-chat" }, { id: "new-image", output_modalities: ["image"] }]
			: [{ id: "old-chat" }];
		response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ data }));
	});
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	const address = server.address();
	if (!address || typeof address === "string") throw new Error("Missing HTTP server address");
	const file = path.join(agentDir, "models.yml");
	const config = `providers:\n  local-catalog:\n    api: openai-completions\n    baseUrl: http://127.0.0.1:${address.port}/v1\n    auth: none\n    discovery:\n      type: openai-models-list\n`;
	await fs.writeFile(file, config);
	const env = {
		...process.env,
		WISA_PROFILE_ROOT: profile,
		OMP_BUNDLED_OMP:
			process.env.WISA_PROVIDER_TEST_OMP ??
			path.resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
	};
	Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
	Reflect.deleteProperty(env, "OMP_SIDECAR");
	Reflect.deleteProperty(env, "OMP_SIDECAR_CLI");
	const app = await electron.launch({ args: [".", project], env });
	const rendererErrors: string[] = [];
	app.on("window", page => page.on("pageerror", error => rendererErrors.push(error.message)));
	try {
		const mainWindow = (page: { url: () => string }) => page.url().endsWith("/out/renderer/index.html");
		await expect.poll(() => app.windows().some(mainWindow)).toBe(true);
		const page = app.windows().find(mainWindow)!;
		page.setDefaultTimeout(8_000);
		await page.setViewportSize({ width: 1402, height: 993 });
		await expect
			.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status, { timeout: 20_000 })
			.toBe("ready");
		const onboarding = page.getByRole("dialog", { name: "Welcome to Wisa", exact: true });
		if (await onboarding.isVisible()) await onboarding.getByRole("button", { name: "Close", exact: true }).click();
		await page.getByRole("button", { name: /^Commands\b/ }).click();
		const search = page.getByRole("dialog", { name: "Search commands" }).getByRole("textbox");
		await search.fill("provider-config");
		await search.press("Enter");
		const providers = page.getByRole("dialog", { name: "Custom providers", exact: true });
		await providers
			.getByText("local-catalog", { exact: true })
			.locator("../../..")
			.getByRole("button", { name: "Edit", exact: true })
			.click();
		const editor = page.getByRole("dialog", { name: "Edit provider local-catalog", exact: true });
		const modelId = (id: string) => editor.locator(`input[placeholder="gpt-4o"][value="${id}"]`);
		await expect(modelId("old-chat")).toBeVisible();
		const before = await fs.readFile(file, "utf8");
		updated = true;
		await editor.getByRole("button", { name: "Refresh provider models", exact: true }).click();
		await expect(modelId("new-chat")).toBeVisible();
		await expect(modelId("new-image")).toBeVisible();
		await expect(modelId("old-chat")).toHaveCount(0);
		await expect(editor.getByText(/openai-images/)).toBeVisible();
		const chat = await page.evaluate(async () => {
			const response = await window.omp.rpc.getAvailableModels();
			if (!response.success) throw new Error(response.error);
			const data = response.data;
			if (!data || typeof data !== "object" || !("models" in data) || !Array.isArray(data.models)) {
				throw new Error("Expected a model catalog");
			}
			return data.models.flatMap(model =>
				model?.provider === "local-catalog" && typeof model.id === "string" ? [model.id] : [],
			);
		});
		expect(chat).toEqual(["new-chat"]);
		expect(await fs.readFile(file, "utf8")).toBe(before);
		await page.screenshot({ path: test.info().outputPath("provider-refresh.png") });
	} catch (error) {
		const page = app.windows().find(window => window.url().endsWith("/out/renderer/index.html"));
		if (page) {
			await test.info().attach("renderer", {
				body: await page.screenshot(),
				contentType: "image/png",
			});
			await test.info().attach("renderer-state", {
				body: `${rendererErrors.join("\n")}\n${await page.locator("body").ariaSnapshot()}`,
				contentType: "text/plain",
			});
		}
		throw error;
	} finally {
		const exited = once(app.process(), "exit");
		await app.evaluate(({ app }) => app.exit(0));
		await exited;
		server.closeAllConnections();
		await new Promise<void>(resolve => server.close(() => resolve()));
		await fs.rm(profile, { recursive: true, force: true });
	}
});
