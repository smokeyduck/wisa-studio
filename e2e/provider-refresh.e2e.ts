import { once } from "node:events";
import * as fs from "node:fs/promises";
import { createServer } from "node:http";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron } from "playwright";
import { appProfilePaths } from "../src/shared/profile-paths";
import type { AvailableModelsResult, ModelRolesResult, RpcActiveToolsResult } from "../src/shared/rpc-types";

async function stopApp(app: ElectronApplication): Promise<void> {
	if (app.process().exitCode !== null) return;
	const exited = once(app.process(), "exit");
	await app.evaluate(({ app }) => app.exit(0));
	await exited;
}

const legacyAskWisaImageIds = ["gpt-image-2.6", "gpt-image-2.6-flare", "gpt-image-2.6-sunburst"];

// Real renderer and Core; only the loopback discovery provider is queried over HTTP.
test("refreshes a cached provider at launch and exposes image, video and speech only for their tools", async () => {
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
	await fs.writeFile(
		path.join(agentDir, "config.yml"),
		"modelRoleStorage: project\ngenerate_image:\n  enabled: true\ngenerate_video:\n  enabled: true\nspeechgen:\n  enabled: true\n",
	);
	let chatId = "old-chat";
	let requests = 0;
	const filler = Array.from({ length: 24 }, (_, index) => ({ id: `filler-${index}` }));
	const server = createServer((request, response) => {
		if (request.method !== "GET" || request.url !== "/v1/models") {
			response.writeHead(404).end();
			return;
		}
		requests++;
		const data = [
			{ id: chatId, display_name: "Studio Test Chat" },
			{ id: "new-image", output_modalities: ["image"] },
			{ id: "new-voice", output_modalities: ["speech"] },
			...filler,
		];
		response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ data }));
	});
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	const address = server.address();
	if (!address || typeof address === "string") throw new Error("Missing HTTP server address");
	const file = path.join(agentDir, "models.yml");
	const config = `providers:
  local-catalog:
    api: openai-completions
    baseUrl: http://127.0.0.1:${address.port}/v1
    auth: none
    discovery:
      type: openai-models-list
    models:
      - id: new-video
        api: openrouter-video
      - id: profile-video
        api: openrouter-video
  cac:
    baseUrl: https://api.askwisa.com/v1
    auth: none
    models:
      - id: cac-chat-check
        api: openai-completions
${legacyAskWisaImageIds.map(id => `      - id: ${id}\n        api: openai-completions`).join("\n")}
`;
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
	const launch = () => electron.launch({ args: [".", project], env });
	let app = await launch();
	const rendererErrors: string[] = [];
	try {
		const mainWindow = (page: { url: () => string }) => page.url().endsWith("/out/renderer/index.html");
		await expect.poll(() => app.windows().some(mainWindow)).toBe(true);
		const first = app.windows().find(mainWindow)!;
		await expect.poll(() => requests).toBeGreaterThan(0);
		// Wait for Core to commit the old catalog to disk before testing the warm launch.
		await expect
			.poll(() =>
				first.evaluate(async () => {
					const result = await window.omp.rpc.getAvailableModels(false, "local-catalog");
					return result.success ? (result.data as AvailableModelsResult) : result.error;
				}),
			)
			.toMatchObject({ models: expect.arrayContaining([expect.objectContaining({ id: "old-chat" })]) });
		await stopApp(app);
		const warmBaseline = requests;
		chatId = "warm-chat";
		app = await launch();
		app.on("window", page => page.on("pageerror", error => rendererErrors.push(error.message)));
		await expect.poll(() => app.windows().some(mainWindow)).toBe(true);
		const page = app.windows().find(mainWindow)!;
		page.setDefaultTimeout(8_000);
		await page.setViewportSize({ width: 1536, height: 1088 });
		await expect.poll(() => requests).toBe(warmBaseline + 1);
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
		await expect(modelId("warm-chat")).toBeVisible();
		await expect(modelId("old-chat")).toHaveCount(0);
		expect(requests).toBe(warmBaseline + 1);
		const before = await fs.readFile(file, "utf8");
		chatId = "new-chat";
		await editor.getByRole("button", { name: "Refresh provider models", exact: true }).click();
		await expect(modelId("new-chat")).toBeVisible();
		await expect(modelId("new-image")).toBeVisible();
		await expect(modelId("warm-chat")).toHaveCount(0);
		for (const [id, label] of [
			["new-image", "Image generation"],
			["new-video", "Video generation"],
			["new-voice", "Speech synthesis"],
		]) {
			await expect(modelId(id).locator("..").getByText(label, { exact: true })).toBeVisible();
		}
		await page.setViewportSize({ width: 880, height: 480 });
		const modelScroll = editor.locator("[data-provider-form-scroll]");
		const actions = ["Delete", "Cancel", "Save provider"].map(name =>
			editor.getByRole("button", { name, exact: true }),
		);
		await expect
			.poll(() =>
				modelScroll.evaluate(node => {
					node.scrollTop = node.scrollHeight;
					return node.scrollTop;
				}),
			)
			.toBeGreaterThan(0);
		const bodyBox = (await modelScroll.boundingBox())!;
		for (const action of actions) {
			await action.click({ trial: true });
			const box = (await action.boundingBox())!;
			expect(box.y).toBeGreaterThanOrEqual(bodyBox.y + bodyBox.height);
			expect(box.y + box.height).toBeLessThan(480);
		}
		await page.setViewportSize({ width: 1536, height: 1088 });
		const video = modelId("new-video").locator("../..");
		await video.getByRole("button", { name: "Expand model details" }).click();
		await expect(video.getByRole("button", { name: "Copy full model ID" })).toHaveAttribute(
			"title",
			"local-catalog/new-video",
		);
		await expect(video.getByText(/ask the agent in chat to make an MP4/)).toBeVisible();
		await page.screenshot({ path: test.info().outputPath("provider-refresh.png") });
		await actions[1].click();
		await providers.getByRole("button", { name: "Close", exact: true }).click();
		await page.locator("[data-model-picker-trigger]:visible").click();
		const picker = page.locator("#omp-model-picker");
		const addModels = picker.getByRole("button", { name: /^Add models or providers/ });
		const modelRoles = picker.getByRole("button", { name: "Model Roles", exact: true });
		for (const width of [1536, 320]) {
			await page.setViewportSize({ width, height: 1088 });
			await expect(addModels).toBeVisible();
			await expect(modelRoles).toBeVisible();
			const [add, roles] = await Promise.all([addModels.boundingBox(), modelRoles.boundingBox()]);
			expect(add!.width).toBeCloseTo(roles!.width, 0);
			expect(add!.y).toBeCloseTo(roles!.y, 0);
			expect(add!.x + add!.width).toBeLessThan(roles!.x);
			expect(roles!.x + roles!.width).toBeLessThanOrEqual(width);
		}
		await page.setViewportSize({ width: 1536, height: 1088 });
		const query = picker.getByRole("textbox");
		await query.fill("new-chat");
		const chatModel = picker.getByRole("option", { name: /Studio Test Chat/ });
		await expect(chatModel).toBeVisible();
		await expect(chatModel).not.toContainText("new-chat");
		await query.fill("cac-chat-check");
		await expect(picker.getByRole("option", { name: "Cac Chat Check cac", exact: true })).toBeVisible();
		for (const id of ["new-image", "new-video", "new-voice", ...legacyAskWisaImageIds]) {
			await query.fill(id);
			await expect(picker.getByRole("option")).toHaveCount(0);
		}
		await modelRoles.click();
		const mode = page.getByRole("group", { name: "Model assignment mode" });
		const automatic = mode.getByRole("button", { name: "Automatic", exact: true });
		await expect(automatic).toHaveAttribute("aria-pressed", "true");
		const videoRole = page.locator(".omp-list-row").filter({ hasText: "Video generation" });
		await expect(videoRole).toContainText("Automatic");
		const manual = mode.getByRole("button", { name: "Manual", exact: true });
		await manual.click();
		await expect(page.getByText("Saves to this project", { exact: true })).toBeVisible();
		await expect(page.getByRole("button", { name: "Model for Image generation" })).toBeVisible();
		const videoTrigger = page.getByRole("button", { name: "Model for Video generation", exact: true });
		await expect(videoTrigger).toHaveText("Automatic");
		expect(
			await page.evaluate(() => window.omp.rpc.setModelRole("video", "local-catalog/profile-video")),
		).toMatchObject({
			success: true,
		});
		await page.getByRole("button", { name: "Refresh", exact: true }).click();
		await expect(videoTrigger).toHaveAttribute("title", "local-catalog/profile-video");
		await expect(videoTrigger).toContainText("Profile");
		await videoTrigger.click();
		const defaults = page.getByRole("option", { name: "Use profile defaults", exact: true });
		await expect(defaults).toHaveAttribute("aria-selected", "true");
		await page
			.getByRole("listbox")
			.getByRole("option", { name: /local-catalog\/new-video/ })
			.click();
		await expect(videoTrigger).toContainText("Project");
		await expect(videoTrigger).toHaveAttribute("title", "local-catalog/new-video");
		const profileConfig = path.join(agentDir, "config.yml");
		const projectConfig = path.join(project, ".wisa", "config.yml");
		expect(await fs.readFile(projectConfig, "utf8")).toContain("video: local-catalog/new-video");
		const profileSettings = await fs.readFile(profileConfig, "utf8");
		await automatic.click();
		await expect(videoRole).toContainText("Project");
		await manual.click();
		await videoTrigger.click();
		await defaults.click();
		await expect(videoTrigger).toHaveAttribute("title", "local-catalog/profile-video");
		await expect(videoTrigger).toContainText("Profile");
		expect(await fs.readFile(projectConfig, "utf8")).not.toContain("local-catalog/new-video");
		expect(await fs.readFile(profileConfig, "utf8")).toBe(profileSettings);
		const roleModels = await page.evaluate(async () => {
			const result = await window.omp.rpc.getModelRoles();
			if (!result.success) throw new Error(result.error);
			const roles = (result.data as ModelRolesResult).roles;
			return [
				["image", "local-catalog"],
				["video", "local-catalog"],
				["speech", "local-catalog"],
				["image", "cac"],
			].map(([role, provider]) => ({
				role,
				provider,
				models: roles
					.find(candidate => candidate.id === role)
					?.candidates.filter(model => model.provider === provider)
					.map(model => model.id)
					.sort(),
			}));
		});
		expect(roleModels).toEqual([
			{ role: "image", provider: "local-catalog", models: ["new-image"] },
			{ role: "video", provider: "local-catalog", models: ["new-video", "profile-video"] },
			{ role: "speech", provider: "local-catalog", models: ["new-voice"] },
			{ role: "image", provider: "cac", models: legacyAskWisaImageIds },
		]);
		const tools = await page.evaluate(async () => {
			const result = await window.omp.rpc.getActiveTools();
			if (!result.success) throw new Error(result.error);
			return (result.data as RpcActiveToolsResult).tools.map(tool => tool.name);
		});
		expect(tools).toEqual(expect.arrayContaining(["generate_image", "generate_video", "tts"]));
		expect(requests).toBe(warmBaseline + 2);
		expect(await fs.readFile(file, "utf8")).toBe(before);
		expect(rendererErrors).toEqual([]);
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
		await stopApp(app);
		server.closeAllConnections();
		await new Promise<void>(resolve => server.close(() => resolve()));
		await fs.rm(profile, { recursive: true, force: true });
	}
});
