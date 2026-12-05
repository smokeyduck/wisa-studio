import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron } from "playwright";
import { appProfilePaths } from "../src/shared/profile-paths";

const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

test("restored Core RichText resolves citations and copies authored atoms", async () => {
	const profile = await mkdtemp(join(tmpdir(), "wisa-transcript-atoms-"));
	const project = join(profile, "project");
	const executablePath = process.env.OMP_GUI_TEST_APP;
	const { agentDir, userData } = appProfilePaths(profile, Boolean(executablePath));
	const sessionPath = join(agentDir, "sessions", "workspace", "richtext.jsonl");
	const timestamp = new Date().toISOString();
	const now = Date.now();
	const ignoredPath = join(project, "not-a-citation-source.png");
	const records = [
		{ type: "session", version: 3, id: randomUUID(), timestamp, cwd: project },
		{
			type: "message",
			id: "aabbccdd",
			parentId: null,
			timestamp,
			message: {
				role: "user",
				attribution: "user",
				timestamp: now,
				content: [
					{ type: "text", text: "Review attached data" },
					{ type: "image", mimeType: "image/png", data: PNG },
				],
				richText: [
					"Review ",
					{ type: "image", n: 1, ref: 8, link: ignoredPath },
					" and ",
					{ type: "paste", n: 1, ref: 6, wrapped: true, content: "Attached data" },
				],
			},
		},
		{
			type: "message",
			id: "aabbccde",
			parentId: "aabbccdd",
			timestamp,
			message: {
				role: "assistant",
				timestamp: now + 1,
				content: [{ type: "text", text: "Evidence: $$IMG8$$ and `$$ATT6$$`. Missing: $$IMG1$$." }],
				api: "openai-completions",
				provider: "test",
				model: "test",
				usage: {
					input: 0,
					output: 0,
					cacheRead: 0,
					cacheWrite: 0,
					totalTokens: 0,
					cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
				},
				stopReason: "stop",
			},
		},
	];
	let app: ElectronApplication | undefined;
	try {
		await Promise.all([
			mkdir(project),
			mkdir(userData, { recursive: true }),
			mkdir(dirname(sessionPath), { recursive: true }),
		]);
		await writeFile(sessionPath, `${records.map(value => JSON.stringify(value)).join("\n")}\n`);
		await writeFile(
			join(userData, "prefs.json"),
			JSON.stringify({
				language: "en",
				firstRunComplete: true,
				onboarding: { tutorialCompleted: { v1: true } },
				tabLayouts: [{ version: 1, tabs: [{ cwd: project, sessionPath, kind: "agent" }], activeIndex: 0 }],
			}),
		);
		const env = { ...process.env, WISA_PROFILE_ROOT: profile };
		Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
		Reflect.deleteProperty(env, "OMP_SIDECAR");
		Reflect.deleteProperty(env, "OMP_SIDECAR_CLI");
		app = await electron.launch({ executablePath, args: executablePath ? [] : [resolve("out/main/index.js")], env });
		const page = await app.firstWindow();
		await page
			.getByRole("dialog", { name: "Welcome to Wisa", exact: true })
			.getByRole("button", { name: "Later" })
			.click();
		const reply = page.locator(".omp-assistant-turn .markdown-body");
		const image = reply.locator('[data-transcript-chip="image"]');
		const paste = reply.locator('code [data-transcript-chip="paste"]');
		await expect(image).toHaveText("#8");
		await expect(paste).toHaveText("#6");
		await expect(reply).toContainText("$$IMG1$$");
		await image.hover();
		await expect
			.poll(() =>
				page
					.getByRole("tooltip")
					.locator("img")
					.evaluate(node => (node instanceof HTMLImageElement ? node.naturalWidth : 0)),
			)
			.toBe(1);
		await page.mouse.move(0, 0);
		await paste.focus();
		await expect(page.getByRole("tooltip").getByText("Attached data")).toBeVisible();
		await page.keyboard.press("Escape");
		await expect(page.getByRole("tooltip")).toHaveCount(0);

		// Exercise Chromium ClipboardItem without writing over the workstation clipboard.
		await page.evaluate(() => {
			navigator.clipboard.write = async ([item]) => {
				if (!item) return;
				const html = await (await item.getType("text/html")).text();
				document.body.setAttribute("data-copied-richtext", html);
			};
		});
		await page.locator(".omp-user-turn").getByRole("button", { name: "Copy message text" }).press("Enter");
		await expect(page.locator("body")).toHaveAttribute(
			"data-copied-richtext",
			/data-omp-atom=".*image.*<span.+paste/,
		);
		const clipboardHtml = await page.locator("body").getAttribute("data-copied-richtext");
		expect(clipboardHtml).toContain(`data:image/png;base64,${PNG}`);
		expect(clipboardHtml).not.toContain("not-a-citation-source.png");

		const composer = page.locator(".omp-composer-box textarea");
		await composer.fill("/secrets add");
		await composer.press("Enter");
		const name = page.locator("input").and(page.getByLabel("Name for the secret", { exact: true }));
		await name.fill("release-verification");
		await name.press("Enter");
		const value = page.locator("input").and(page.getByLabel("Secret value", { exact: true }));
		await expect(value).toHaveAttribute("type", "password");
		await value.fill("not-a-real-key-9xN8tR6kP4");
		await value.press("Enter");
		await expect(value).toHaveCount(0);
		await expect(page.getByText("Saved @s:release-verification", { exact: true })).toBeVisible();
		await composer.fill("Use @s:release-ver");
		await expect(page.getByRole("button", { name: "@s:release-verification", exact: true })).toBeVisible();
		await composer.press("Enter");
		await expect(composer).toHaveValue("Use @s:release-verification ");
		await expect(page.locator(".omp-user-turn")).not.toContainText("not-a-real-key-9xN8tR6kP4");
	} finally {
		if (app && app.process().exitCode === null) {
			const exited = once(app.process(), "exit");
			await app.evaluate(({ app }) => app.exit(0));
			await exited;
		}
		await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
	}
});
