import { once } from "node:events";
import * as fs from "node:fs/promises";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron } from "playwright";
import { appProfilePaths } from "../src/shared/profile-paths";
import type { RpcSessionState } from "../src/shared/rpc-types";

test("the pinned Core accepts plain clipboard text and protects credentials in the composer", async () => {
	const profile = await fs.mkdtemp(path.join(tmpdir(), "wisa-clipboard-"));
	const workspace = path.join(profile, "project");
	const { userData } = appProfilePaths(profile, false);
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
		await Promise.all([fs.mkdir(userData, { recursive: true }), fs.mkdir(workspace)]);
		await fs.writeFile(path.join(userData, "prefs.json"), JSON.stringify({ language: "vi", firstRunComplete: true }));
		app = await electron.launch({ args: [path.resolve("."), workspace], env });
		const page = await app.firstWindow();
		await expect
			.poll(async () => {
				const state = await page.evaluate(() => window.omp.rpc.getState());
				if (!state.success) return null;
				return fs.realpath((state.data as RpcSessionState).cwd);
			})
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
		await expect(composer).toHaveValue(/^TEST_API_TOKEN=\$\$SECRET1_[^$]+\$\$/);
	} finally {
		if (app && app.process().exitCode === null) {
			const exited = once(app.process(), "exit", { signal: AbortSignal.timeout(10_000) });
			await Promise.all([exited, app.evaluate(({ app }) => app.exit(0)).catch(() => undefined)]);
		}
		await fs.rm(profile, { recursive: true, force: true, maxRetries: 5 });
	}
});
