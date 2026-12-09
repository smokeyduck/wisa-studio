import { once } from "node:events";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron } from "playwright";
import { appProfilePaths } from "../src/shared/profile-paths";
import { openSessionSwitcher } from "./session-switcher";

const model = "skill-draft-proof";
const proposal =
	"````skill\n---\nname: verify-release-notes\ndescription: Use when checking release notes before publishing.\n---\n## Verify\n\nMatch each note to a user-visible change.\n````";
const history = [
	["Discuss an unrelated topic", "OUTSIDE before mark"],
	["SELECTED check the release notes", "SELECTED check naming with @private-notes.txt as a literal example"],
	["Move on to another topic", "OUTSIDE after end"],
] as const;

test("mark a transcript range, draft it privately, and save only the reviewed skill", async () => {
	const profile = await mkdtemp(join(await realpath(tmpdir()), "wisa-skill-range-"));
	const project = join(profile, "project");
	const { agentDir, userData } = appProfilePaths(profile, false);
	const skillFile = join(agentDir, "managed-skills", "verify-release-notes", "SKILL.md");
	const requests: string[] = [];
	const server = createServer(async (req, res) => {
		if (req.method !== "POST" || req.url !== "/v1/chat/completions") {
			res.writeHead(404).end();
			return;
		}
		let raw = "";
		for await (const chunk of req) raw += chunk;
		requests.push(raw);
		const { messages } = JSON.parse(raw) as { messages: { role: string; content: unknown }[] };
		const content = JSON.stringify(messages.findLast(message => message.role === "user")?.content) ?? "";
		const reply = content.includes("Selected conversation (JSON):")
			? proposal
			: (history.find(([prompt]) => content.includes(prompt))?.[1] ?? "Unrelated request");
		const chunk = (delta: object, finish_reason: string | null) =>
			`data: ${JSON.stringify({ id: "skill-draft", object: "chat.completion.chunk", created: 1, model, choices: [{ index: 0, delta, finish_reason }] })}\n\n`;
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
			writeFile(join(project, "private-notes.txt"), "PRIVATE file cannot leave this workspace"),
			writeFile(
				join(agentDir, "models.yml"),
				`providers:\n  proof:\n    baseUrl: http://127.0.0.1:${address.port}/v1\n    api: openai-completions\n    apiKey: local-only\n    models:\n      - id: ${model}\n        contextWindow: 65536\n        maxTokens: 4096\n`,
			),
		]);
		const env: Record<string, string> = {
			WISA_PROFILE_ROOT: profile,
			OMP_BUNDLED_OMP: resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
			PI_NO_TITLE: "1",
		};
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
		app = await electron.launch({ args: [resolve("out/main/index.js"), project], env });
		const page = await app.firstWindow();
		await page.setViewportSize({ width: 1280, height: 960 });
		await page.emulateMedia({ reducedMotion: "reduce" });
		const composer = page.locator(".omp-composer-box textarea");
		const tabs = () => page.evaluate(() => window.omp.tabs.list());
		await expect.poll(async () => (await tabs()).find(tab => tab.active)?.status).toBe("ready");
		const source = (await tabs()).find(tab => tab.active)!;
		const setModel = () => page.evaluate(model => window.omp.rpc.setModel("proof", model), model);
		expect(await setModel()).toMatchObject({ success: true });
		for (const [prompt, reply] of history) {
			await composer.fill(prompt);
			await composer.press("Enter");
			await expect(page.locator(".omp-transcript-content").getByText(reply, { exact: true })).toBeVisible();
			await expect.poll(async () => (await tabs()).find(tab => tab.active)?.status).toBe("ready");
		}
		const requestCount = requests.length;
		await composer.fill("Unsent work in the original tab");
		const row = (text: string) => page.locator(".omp-transcript-row").filter({ hasText: text });
		const start = row("SELECTED check the release notes");
		const markStart = async () => {
			await start.hover();
			await start.getByRole("button", { name: "Mark from here" }).click();
		};
		const endName = "End here and draft a skill";
		await markStart();
		await expect(row("OUTSIDE before mark").getByRole("button", { name: endName })).toHaveCount(0);
		await page.getByRole("button", { name: "Clear start mark" }).click();
		await expect(page.getByRole("button", { name: endName })).toHaveCount(0);
		await markStart();
		const end = row("SELECTED check naming");
		await end.hover();
		await end.getByRole("button", { name: endName }).click();
		await expect(composer).toHaveValue(/Selected conversation \(JSON\):/);
		const target = (await tabs()).find(tab => tab.active)!;
		expect(target.tabId).not.toBe(source.tabId);
		expect(target.kind).toBe("chat");
		const draft = await composer.inputValue();
		expect(draft).toContain("SELECTED check the release notes");
		expect(draft).toContain("SELECTED check naming");
		expect(draft).not.toMatch(/OUTSIDE|Unsent work|@private-notes\.txt/);
		expect(requests).toHaveLength(requestCount);
		await expect.poll(async () => (await tabs()).find(tab => tab.tabId === target.tabId)?.status).toBe("ready");
		expect(await setModel()).toMatchObject({ success: true });
		await composer.fill(`${draft}\n\nPrefer a short checklist.`);
		await composer.press("Enter");
		const review = page.getByRole("button", { name: "Review skill draft", exact: true });
		await expect(review).toBeVisible();
		expect(requests).toHaveLength(requestCount + 1);
		expect(requests.at(-1)).toContain("Prefer a short checklist.");
		expect(requests.at(-1)).not.toMatch(/PRIVATE file|OUTSIDE|Unsent work/);
		await expect(readFile(skillFile)).rejects.toMatchObject({ code: "ENOENT" });
		await review.click();
		const dialog = page.getByRole("dialog", { name: "Review skill draft", exact: true });
		await expect(dialog.getByRole("textbox", { name: "Name", exact: true })).toHaveValue("verify-release-notes");
		await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
		await expect(dialog).toHaveCount(0);
		await expect(readFile(skillFile)).rejects.toMatchObject({ code: "ENOENT" });
		await review.click();
		const body = "## Verify\n\nCompare the notes with the release diff; flag missing items.";
		await dialog.getByRole("textbox", { name: "Instructions (Markdown)" }).fill(body);
		await dialog.getByRole("button", { name: "Save", exact: true }).click();
		await expect(dialog).toHaveCount(0);
		await expect(readFile(skillFile, "utf8")).resolves.toContain(body);
		await expect(page.getByText("Managed skill created", { exact: true })).toBeVisible();
		await openSessionSwitcher(page);
		await page.locator(`[role="tab"][id="omp-tab-${source.tabId}"]`).click();
		await page.locator("[data-session-switcher-trigger]").click();
		await expect(composer).toHaveValue("Unsent work in the original tab");
	} finally {
		await app?.evaluate(({ app }) => app.exit(0));
		if (server.listening) {
			const closed = once(server, "close");
			server.close();
			server.closeAllConnections();
			await closed;
		}
		await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
	}
});
