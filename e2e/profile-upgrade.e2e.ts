import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron } from "playwright";
import { appProfilePaths } from "../src/shared/profile-paths";

test("a legacy Wisa tab resumes its copied transcript from the canonical dev profile", async () => {
	const profile = await realpath(await mkdtemp(join(tmpdir(), "wisa-profile-upgrade-")));
	const project = join(profile, "project");
	const legacyUserData = join(profile, "appData", "wisa-studio-dev");
	const legacyPrefs = join(legacyUserData, "prefs.json");
	const sessionSuffix = join("sessions", "project", "upgrade-session.jsonl");
	const legacyRoot = join(profile, ".wisa-studio-dev");
	const legacySession = join(legacyRoot, "agent", sessionSuffix);
	const { root, agentDir, userData } = appProfilePaths(profile, false);
	const cacheSuffix = join("plugins", "cache", "local-pack");
	const linkSuffix = join("plugins", "node_modules", "local-pack");
	const legacyCache = join(legacyRoot, cacheSuffix);
	const legacyLink = join(legacyRoot, linkSuffix);
	const canonicalSession = join(agentDir, sessionSuffix);
	const transcript = `${JSON.stringify({
		type: "session",
		version: 3,
		id: "upgrade-session",
		timestamp: "2026-11-30T08:00:00.000Z",
		cwd: project,
	})}\n`;
	const prefs = JSON.stringify({
		language: "en",
		firstRunComplete: true,
		tabLayouts: [
			{
				version: 1,
				activeIndex: 0,
				tabs: [{ kind: "agent", cwd: project, sessionPath: legacySession, title: "Upgrade session" }],
			},
		],
	});
	let app: ElectronApplication | undefined;
	try {
		await Promise.all([
			mkdir(project),
			mkdir(legacyUserData, { recursive: true }),
			mkdir(dirname(legacySession), { recursive: true }),
			mkdir(legacyCache, { recursive: true }),
			mkdir(dirname(legacyLink), { recursive: true }),
		]);
		await Promise.all([writeFile(legacyPrefs, prefs), writeFile(legacySession, transcript)]);
		await writeFile(join(legacyCache, "README.md"), "local pack");
		await symlink(legacyCache, legacyLink, process.platform === "win32" ? "junction" : "dir");
		const env = {
			...process.env,
			WISA_PROFILE_ROOT: profile,
			OMP_SIDECAR: "source",
			OMP_SIDECAR_CLI: resolve("e2e/sidecar-fixture.ts"),
		};
		Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
		app = await electron.launch({ args: [resolve("out/main/index.js")], env });
		const page = await app.firstWindow();
		await page.waitForFunction(() => window.omp?.rpc != null);
		await expect.poll(() => page.evaluate(async () => (await window.omp.sidecar.getStatus()).status)).toBe("ready");
		await expect
			.poll(() => page.evaluate(() => window.omp.tabs.list()))
			.toMatchObject([{ active: true, cwd: project, sessionPath: canonicalSession }]);
		// The fixture reports the path it actually received via --session.
		await expect
			.poll(() => page.evaluate(() => window.omp.rpc.getState()))
			.toMatchObject({
				success: true,
				data: { sessionFile: canonicalSession },
			});
		expect(await app.evaluate(({ app }) => app.getPath("userData"))).toBe(userData);
		expect(await readFile(canonicalSession, "utf8")).toBe(transcript);
		expect(await readFile(legacySession, "utf8")).toBe(transcript);
		expect(await readFile(legacyPrefs, "utf8")).toBe(prefs);
		expect(await realpath(join(root, linkSuffix))).toBe(await realpath(join(root, cacheSuffix)));
		expect(await realpath(legacyLink)).toBe(await realpath(legacyCache));
	} finally {
		if (app) await app.evaluate(({ app }) => app.exit(0));
		await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
	}
});
