import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { expect, test } from "@playwright/test";
import { type Browser, chromium } from "playwright";
import { vi } from "../src/renderer/locales/vi";
import { appProfilePaths } from "../src/shared/profile-paths";

// Agentation only exists in development. Exercise the dev renderer with a fixture
// sidecar directly; the binary startup/protected-paste probe has its own smoke.
test("feedback owns typing and keyboard navigation above Settings", async () => {
	const profile = await mkdtemp(join(tmpdir(), "wisa-settings-feedback-"));
	const data = appProfilePaths(profile, false).userData;
	const project = join(profile, "project");
	await Promise.all([mkdir(data, { recursive: true }), mkdir(project)]);
	await writeFile(
		join(data, "prefs.json"),
		JSON.stringify({
			language: "vi",
			firstRunComplete: true,
			theme: "dark",
			themeName: "dark",
			"onboarding.tutorialCompleted.v1": true,
		}),
	);
	const env = { ...process.env };
	for (const key of Object.keys(env)) {
		if (/^(OMP_|PI_|WISA_)/.test(key) || key === "ELECTRON_RUN_AS_NODE") delete env[key];
	}
	Object.assign(env, {
		WISA_PROFILE_ROOT: profile,
		OMP_SIDECAR: "source",
		OMP_SIDECAR_CLI: resolve("e2e/sidecar-fixture.ts"),
		OMP_BUNDLED_OMP: resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
	});
	const dev = spawn(
		"bun",
		["scripts/dev-server.ts", "--clearScreen=false", "--", "--remote-debugging-port=0", project],
		{ env },
	);
	const exited = once(dev, "close");
	let output = "";
	for (const stream of [dev.stdout, dev.stderr])
		stream.on("data", chunk => {
			output += chunk;
		});
	let client: Browser | undefined;
	try {
		const endpoint = () => {
			if (dev.exitCode !== null) throw new Error(`Dev server exited: ${dev.exitCode}\n${output}`);
			return output.match(/DevTools listening on (ws:\/\/\S+)/)?.[1];
		};
		await expect.poll(endpoint, { timeout: 30_000 }).toBeDefined();
		const url = endpoint();
		if (!url) throw new Error("Missing Electron endpoint");
		client = await chromium.connectOverCDP(url);
		const context = client.contexts()[0];
		const page = context.pages()[0] ?? (await context.waitForEvent("page"));
		await expect(page).toHaveURL(/^http:\/\/localhost:\d+\//);
		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.getByRole("button", { name: vi["titlebar.settings"], exact: true }).click();
		const settings = page.getByRole("dialog", { name: vi["settings.title"], exact: true });
		const search = settings.getByRole("textbox", { name: vi["settings.searchPlaceholder"], exact: true });
		await expect(search).toBeFocused();
		for (const modifier of ["Control", "Meta"]) {
			await page.keyboard.press(`${modifier}+Shift+f`);
			const feedback = page.getByRole("button", { name: "Exit", exact: true });
			await expect(feedback).toBeVisible();
			await settings
				.getByRole("heading", modifier === "Control" ? { level: 1 } : { level: 3 })
				.first()
				.click();
			const annotation = page.getByPlaceholder("What should change?", { exact: true });
			await expect(annotation).toBeFocused();
			const note = `Feedback stays in its editor (${modifier}).`;
			await page.keyboard.type(note);
			await expect(annotation).toHaveValue(note);
			await expect(search).toHaveValue("");
			await page.keyboard.press("Tab");
			await expect(search).not.toBeFocused();
			await annotation.focus();
			await annotation.press("Enter");
			await expect(annotation).toHaveCount(0);
			await expect(settings).toBeVisible();
			await expect(search).toHaveValue("");
			await expect
				.poll(() => page.evaluate(() => localStorage.getItem(`feedback-annotations-${location.pathname}`)))
				.toContain(note);
			await page
				.getByRole("button", { name: /^Edit annotation/ })
				.last()
				.click();
			const editor = page.getByPlaceholder("Edit your feedback...", { exact: true });
			await expect(editor).toBeFocused();
			await page.keyboard.type("Cancel without closing Settings.");
			await editor.press("Escape");
			await expect(page.locator("[data-annotation-card][data-annotation-popup]")).toHaveCount(0);
			await expect
				.poll(() => page.evaluate(() => localStorage.getItem(`feedback-annotations-${location.pathname}`)))
				.not.toContain("Cancel without closing Settings.");
			await expect(settings).toBeVisible();
			await feedback.click();
			await search.focus();
		}
		await search.press("Escape");
		await expect(settings).toHaveCount(0);
		await page.evaluate(() => window.omp.app.quit());
		await exited;
	} finally {
		await client?.close();
		if (dev.exitCode === null && dev.signalCode === null) {
			if (process.platform === "win32" && dev.pid) {
				await promisify(execFile)("taskkill", ["/PID", String(dev.pid), "/T", "/F"]);
			} else dev.kill("SIGTERM");
			await exited;
		}
		await test.info().attach("dev output", { body: output, contentType: "text/plain" });
		await rm(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
	}
});
