import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron } from "playwright";
import { appProfilePaths } from "../src/shared/profile-paths";

test("preserves unknown tokens and provider credits in the conversation after reload", async () => {
	const profile = await mkdtemp(join(tmpdir(), "wisa-usage-"));
	const desktop = appProfilePaths(profile, false).userData;
	const project = join(profile, "project");
	await Promise.all([mkdir(desktop, { recursive: true }), mkdir(project)]);
	await writeFile(
		join(desktop, "prefs.json"),
		JSON.stringify({
			language: "en",
			firstRunComplete: true,
			displayPreferences: { showTokenUsage: true },
		}),
	);
	const env = Object.fromEntries(
		Object.entries(process.env).filter(
			(entry): entry is [string, string] =>
				entry[1] !== undefined && !/^(OMP_|PI_|WISA_|ELECTRON_RUN_AS_NODE$)/i.test(entry[0]),
		),
	);
	Object.assign(env, {
		WISA_PROFILE_ROOT: profile,
		OMP_SIDECAR: "source",
		OMP_SIDECAR_CLI: resolve("e2e/sidecar-fixture.ts"),
		OMP_BUNDLED_OMP: resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
		OMP_GUI_TEST_USAGE: "1",
	});
	const app = await electron.launch({ args: [resolve("."), project], env });
	try {
		await expect.poll(() => app.windows().some(page => page.url().includes("/out/renderer/index.html"))).toBe(true);
		const page = app.windows().find(page => page.url().includes("/out/renderer/index.html"))!;
		const errors: string[] = [];
		page.on("pageerror", error => errors.push(error.message));
		await page.setViewportSize({ width: 1280, height: 976 });
		for (const reload of [false, true]) {
			if (reload) await page.reload();
			await expect(page.getByText("Credit-only reply", { exact: true })).toBeVisible();
			const transcript = page.locator(".omp-transcript-scroll");
			await expect(transcript.getByText("Credits: 1.25", { exact: true })).toBeVisible();
			await expect(transcript.locator('[title="— uncached input tokens"]')).toHaveCount(2);
			await expect(transcript.locator('[title="— output tokens"]')).toHaveCount(2);
			await expect(transcript.getByText("AIU: —", { exact: true })).toBeVisible();
			await expect(transcript.getByText("AIU: 0", { exact: true })).toHaveCount(0);
			await expect(transcript.getByText("Credits: 0", { exact: true })).toBeVisible();
			await expect(transcript.getByText("ACU: 0", { exact: true })).toBeVisible();
			await expect(transcript.locator('[title="Request cost"], [title="Output throughput"]')).toHaveCount(0);
		}
		await page.screenshot({ path: "test-results/provider-usage.png" });
		expect(errors).toEqual([]);
	} finally {
		await app.evaluate(({ app }) => app.exit(0));
		await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
	}
});
