import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron } from "playwright";
import { DEFAULT_CATALOGS } from "../src/shared/agent-pack-catalogs";
import { appProfilePaths } from "../src/shared/profile-paths";

const bundled =
	process.env.OMP_BUNDLED_OMP ?? resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp");

test("opens a journal above the RPC ceiling at its latest message and reads older history on demand", async () => {
	const profile = await mkdtemp(join(await realpath(tmpdir()), "wisa-transcript-window-"));
	const { agentDir, userData } = appProfilePaths(profile, false);
	const project = join(profile, "project");
	const sessionId = randomUUID();
	const sessionPath = join(agentDir, "sessions", "fixture", `${sessionId}.jsonl`);
	const timestamp = new Date().toISOString();
	const id = (index: number) => (0x10000000 + index).toString(16);
	const record = (index: number, message: object) =>
		`${JSON.stringify({ type: "message", id: id(index), parentId: index === 0 ? null : id(index - 1), timestamp, message: { ...message, timestamp: Date.now() } })}\n`;
	let app: ElectronApplication | undefined;
	try {
		await Promise.all([
			mkdir(project),
			mkdir(userData, { recursive: true }),
			mkdir(dirname(sessionPath), { recursive: true }),
		]);
		await writeFile(
			sessionPath,
			`${JSON.stringify({ type: "session", version: 3, id: sessionId, timestamp, cwd: project })}\n`,
		);
		const payload = "output ".repeat(96 * 1024);
		for (let index = 0; index < 100; index++) {
			await writeFile(
				sessionPath,
				record(index, {
					role: "toolResult",
					toolCallId: `tool-${index}`,
					toolName: "read",
					isError: false,
					content: [{ type: "text", text: payload }],
				}),
				{ flag: "a" },
			);
		}
		await writeFile(
			sessionPath,
			[
				record(100, { role: "user", content: "Earlier request, already saved." }),
				record(101, { role: "custom", customType: "fixture", display: false, content: payload }),
				record(102, { role: "custom", customType: "fixture", display: false, content: payload }),
				record(103, { role: "user", content: "Latest request, already saved." }),
			].join(""),
			{ flag: "a" },
		);
		await Promise.all([
			writeFile(join(agentDir, "config.yml"), "models:\n  offline: true\nstt:\n  enabled: false\n"),
			writeFile(
				join(agentDir, "models.yml"),
				"providers:\n  proof:\n    baseUrl: http://127.0.0.1:1/v1\n    api: openai-completions\n    apiKey: local-only\n    models:\n      - id: transcript-proof\n        contextWindow: 200000\n        maxTokens: 4096\n",
			),
			writeFile(
				join(userData, "prefs.json"),
				JSON.stringify({
					language: "en",
					firstRunComplete: true,
					pluginCatalogsOffered: DEFAULT_CATALOGS.map(({ source }) => source),
					onboarding: { tutorialCompleted: { v1: true } },
					tabLayouts: [{ version: 1, tabs: [{ cwd: project, sessionPath, kind: "agent" }], activeIndex: 0 }],
				}),
			),
		]);
		const env = Object.fromEntries(
			Object.entries(process.env).filter(([key]) => !/^(?:OMP_|PI_|WISA_|ELECTRON_)/i.test(key)),
		);
		const started = performance.now();
		app = await electron.launch({
			args: [resolve("out/main/index.js")],
			env: {
				...env,
				WISA_PROFILE_ROOT: profile,
				OMP_BUNDLED_OMP: bundled,
				OMP_DAEMON_IDLE_EXIT_GRACE_MS: "1000",
				OMP_DAEMON_RESUME_LEASE_GRACE_MS: "1000",
			},
		});
		const page = await app.firstWindow();
		const latest = page.getByText("Latest request, already saved.", { exact: true });
		const earlier = page.getByText("Earlier request, already saved.", { exact: true });
		const load = page.getByRole("button", { name: "Load earlier messages" });
		await expect(latest).toBeVisible({ timeout: 15_000 });
		await test.info().attach("session-open-timing", {
			body: JSON.stringify({ launchToLatestMessageMs: Math.round(performance.now() - started) }),
			contentType: "application/json",
		});
		await expect(earlier).toHaveCount(0);
		const composer = page.locator(".omp-composer-box textarea");
		await composer.fill("Draft after reopening a large session");
		await expect(composer).toHaveValue("Draft after reopening a large session");
		await load.click();
		await expect(load).toBeEnabled();
		await load.click();
		await expect(earlier).toBeVisible();
		await expect(latest).toHaveCount(1);
		await expect
			.poll(async () => (await page.evaluate(() => window.omp.rpc.getState())).data)
			.toMatchObject({ sessionId });
	} finally {
		if (app?.process().exitCode === null) {
			const exited = once(app.process(), "exit", { signal: AbortSignal.timeout(15_000) });
			await app.evaluate(({ app }) => app.exit(0));
			await exited;
		}
		await rm(profile, { recursive: true, force: true, maxRetries: 25, retryDelay: 150 });
	}
});
