import { once } from "node:events";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron } from "playwright";
import { appProfilePaths } from "../src/shared/profile-paths";

test("MCP settings distinguish a server skipped on this operating system from a connection error", async () => {
	const profile = await mkdtemp(join(tmpdir(), "wisa-mcp-platform-"));
	const project = join(profile, "project");
	const executablePath = process.env.OMP_GUI_TEST_APP;
	const { agentDir, userData } = appProfilePaths(profile, Boolean(executablePath));
	const platform = process.platform === "win32" ? "linux" : "win32";
	let app: ElectronApplication | undefined;
	try {
		await Promise.all([mkdir(project), mkdir(agentDir, { recursive: true }), mkdir(userData, { recursive: true })]);
		await Promise.all([
			writeFile(join(agentDir, "config.yml"), "models:\n  offline: true\n"),
			writeFile(
				join(agentDir, "mcp.json"),
				JSON.stringify({ mcpServers: { "other-os": { command: "not-installed-here", platforms: [platform] } } }),
			),
			writeFile(
				join(userData, "prefs.json"),
				JSON.stringify({
					language: "en",
					firstRunComplete: true,
					proxyDirect: true,
					onboarding: { tutorialCompleted: { v1: true } },
				}),
			),
		]);
		const env = Object.fromEntries(
			Object.entries(process.env).filter(([key]) =>
				/^(PATH|SystemRoot|WINDIR|COMSPEC|PATHEXT|DISPLAY|XAUTHORITY|LANG|TEMP|TMP|OMP_BUNDLED_OMP)$/i.test(key),
			),
		);
		app = await electron.launch({
			executablePath,
			args: executablePath ? [project] : [resolve("out/main/index.js"), project],
			env: { ...env, WISA_PROFILE_ROOT: profile },
		});
		const page = await app.firstWindow();
		await expect
			.poll(() => page.evaluate(() => window.omp.sidecar.getStatus()), { timeout: 25_000 })
			.toMatchObject({
				status: "ready",
			});
		await page
			.getByRole("dialog", { name: "Welcome to WISA", exact: true })
			.getByRole("button", { name: "Close", exact: true })
			.click();
		await page.getByRole("button", { name: "Right sidebar", exact: true }).click();
		const inspector = page.locator(".omp-inspector");
		await inspector.getByRole("button", { name: "Overview", exact: true }).click();
		await expect(inspector.locator("li").filter({ hasText: "other-os" })).toContainText("Other platforms");
		await inspector.getByRole("button", { name: "Manage MCP", exact: true }).click();
		const servers = page.getByRole("region", { name: "Configured servers", exact: true });
		await expect(servers.getByText("other-os", { exact: true })).toBeVisible();
		await expect(servers.getByText("Other platforms", { exact: true })).toBeVisible();
		await expect(
			servers.getByText(`configured for ${platform}, not ${process.platform}`, { exact: true }),
		).toBeVisible();
	} finally {
		if (app && app.process().exitCode === null) {
			const exited = once(app.process(), "exit");
			await app.evaluate(({ app }) => app.exit(0));
			await exited;
		}
		await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
	}
});
