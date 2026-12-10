import { once } from "node:events";
import * as fs from "node:fs/promises";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron } from "playwright";
import { DEFAULT_CATALOGS } from "../src/shared/agent-pack-catalogs";
import { appProfilePaths } from "../src/shared/profile-paths";
import type { RpcSessionState } from "../src/shared/rpc-types";

test("the pinned Core accepts plain clipboard text and protects credentials in the composer", async () => {
	const profile = await fs.mkdtemp(path.join(tmpdir(), "wisa-clipboard-"));
	const workspace = path.join(profile, "project");
	const { userData, agentDir } = appProfilePaths(profile, false);
	const env = Object.fromEntries(
		Object.entries(process.env).filter(
			(entry): entry is [string, string] =>
				entry[1] !== undefined && !/^(OMP_|PI_|WISA_|ELECTRON_RUN_AS_NODE$)/i.test(entry[0]),
		),
	);
	env.WISA_PROFILE_ROOT = profile;
	env.OMP_BUNDLED_OMP = path.resolve(
		process.env.OMP_BUNDLED_OMP ?? (process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
	);
	let app: Awaited<ReturnType<typeof electron.launch>> | undefined;
	try {
		await Promise.all([
			fs.mkdir(userData, { recursive: true }),
			fs.mkdir(agentDir, { recursive: true }),
			fs.mkdir(workspace),
		]);
		await fs.writeFile(
			path.join(userData, "prefs.json"),
			JSON.stringify({
				language: "vi",
				firstRunComplete: true,
				onboarding: { tutorialCompleted: { v1: true } },
				pluginCatalogsOffered: DEFAULT_CATALOGS.map(entry => entry.source),
			}),
		);
		await fs.writeFile(
			path.join(agentDir, "models.yml"),
			"providers:\n  clipboard-proof:\n    api: openai-completions\n    baseUrl: http://127.0.0.1:1/v1\n    apiKey: clipboard-local-only\n    models:\n      - id: clipboard-proof\n        contextWindow: 65536\n        maxTokens: 4096\n",
		);
		await fs.writeFile(
			path.join(agentDir, "config.yml"),
			"modelRoles:\n  default: clipboard-proof/clipboard-proof\n",
		);
		app = await electron.launch({ args: [path.resolve("."), workspace], env });
		const page = await app.firstWindow();
		const rendererErrors: string[] = [];
		page.on("pageerror", error => rendererErrors.push(error.message));
		await expect
			.poll(
				async () => {
					const state = await page.evaluate(() => window.omp.rpc.getState());
					if (!state.success) return null;
					return fs.realpath((state.data as RpcSessionState).cwd);
				},
				{ timeout: 20_000 },
			)
			.toBe(await fs.realpath(workspace));
		const composer = page.locator(".omp-composer-box textarea");
		await expect(composer).toBeEditable();
		const paste = async (text: string) => {
			await composer.focus();
			await composer.evaluate((node, value) => {
				const clipboard = new DataTransfer();
				clipboard.setData("text/plain", value);
				node.dispatchEvent(
					new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: clipboard }),
				);
			}, text);
		};
		const prompt = "Tìm hiểu xem dự án này có gì đặc biệt";
		await paste(prompt);
		await expect(composer).toHaveValue(prompt);
		await composer.fill("");
		await paste("TEST_API_TOKEN=Qxz7vp31Ct0Ur1gdHzFj24");
		const secretChoice = page.locator("[data-inline-question]");
		const protect = secretChoice.getByRole("button", { name: /Protect for this session/ });
		await expect(protect).toBeVisible();
		await expect(secretChoice).not.toContainText("Qxz7vp31Ct0Ur1gdHzFj24");
		// The user may read the choices longer than the normal eight-second RPC deadline.
		await page.waitForTimeout(9_000);
		await protect.press("Escape");
		expect(rendererErrors).toEqual([]);
		await expect(composer).toHaveValue(/^TEST_API_TOKEN=\$\$SECRET1_[^$]+\$\$/);
		await composer.fill("");
		const literal = "TEST_API_TOKEN=Tr9Lp6Qx4Wm7Yk3Vn8Cs1Za5";
		await paste(literal);
		await secretChoice.getByRole("button", { name: /Not a secret/ }).click();
		await expect(composer).toHaveValue(literal);
		await composer.fill("");
		await paste("TEST_API_TOKEN=Gw3Pk8Xz2Mv9Rc5Qn7Ys4Ta6");
		await secretChoice.getByRole("button", { name: /Save as named secret/ }).click();
		await secretChoice.locator("input").fill("release-smoke-key");
		await secretChoice.locator("form").evaluate(form => (form as HTMLFormElement).requestSubmit());
		await expect(composer).toHaveValue(/^TEST_API_TOKEN=\$\$RELEASESMOKEKEY_[^$]+\$\$/);
		const mentions = await page.evaluate(async () => {
			const state = await window.omp.rpc.getState();
			if (!state.success) throw new Error("The clipboard smoke session is unavailable");
			return window.omp.rpc.command({
				type: "get_secret_mentions",
				sessionId: (state.data as RpcSessionState).sessionId,
			});
		});
		expect(mentions.success).toBe(true);
		if (mentions.success) expect((mentions.data as { ids: string[] }).ids).toContain("release-smoke-key");
	} finally {
		if (app && app.process().exitCode === null) {
			const exited = once(app.process(), "exit", { signal: AbortSignal.timeout(10_000) });
			await Promise.all([
				exited,
				app
					.windows()[0]
					?.evaluate(() => window.omp.app.quit())
					.catch(() => undefined),
			]);
		}
		await fs.rm(profile, { recursive: true, force: true, maxRetries: 5 });
	}
});
