import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, rm, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { discoverNeoEndpoints } from "../src/main/browser-preferences";
import { provisionNeoBrowser } from "../src/main/browser-provision";

if (
	process.env.GITHUB_ACTIONS !== "true" ||
	process.env.RUNNER_ENVIRONMENT !== "github-hosted" ||
	!process.env.RUNNER_TEMP
) {
	throw new Error("BrowserOS release proof may only install BrowserOS on a disposable GitHub-hosted runner.");
}
const packages = process.argv.slice(2).map(file => resolve(file));
if (!packages.length || !(await Promise.all(packages.map(file => stat(file)))).every(file => file.isFile())) {
	throw new Error("Pass one or more packaged Wisa executables for native BrowserOS proof.");
}

const work = await mkdtemp(join(process.env.RUNNER_TEMP, "wisa-browseros-"));
const { platform, arch } = process;
const windows = platform === "win32";
try {
	// Linux installs the vendor DEB in CI so Chromium uses the vendor's AppArmor profile.
	const installed = platform === "linux" ? "/usr/bin/browserclaw" : await installVendor();
	const binary = platform === "darwin" ? join(installed, "Contents", "MacOS", "BrowserOS neo") : installed;
	const playwright = createRequire(import.meta.url).resolve("@playwright/test/cli");
	for (const [index, executable] of packages.entries()) {
		await proveBrowser(binary, executable, playwright, join(work, `browser-${index}`));
	}
} finally {
	await removeProofRoot(work);
}

async function installVendor(): Promise<string> {
	// SHA-256s from the vendor's browserclaw/v0.52.0 release. Do not query live release metadata in CI.
	const version = "0.52.1.1";
	const target = `${platform}/${arch}`;
	const assets = {
		"darwin/arm64": [
			"macos",
			"arm64.dmg",
			168338673,
			"f7c00eac4291717da874a55e5cb0fe839e3432452b94932a6b087c450b9e4375",
		],
		"darwin/x64": ["macos", "x64.dmg", 184324442, "c94010ec82fff8a071e6915ebb561f55da5ab5e7311b5ae5dbca2cd5ed0a97c3"],
		"win32/x64": [
			"win",
			"x64_installer.exe",
			140804064,
			"f9a8493dd8cbcf11b349ff41e434f5d67c301d99613ccc221f418385e361f2cd",
		],
	} as const;
	if (!Object.hasOwn(assets, target)) throw new Error(`No pinned BrowserOS neo installer for ${target}`);
	const [folder, suffix, bytes, sha256] = assets[target as keyof typeof assets];
	const name = `BrowserOS_neo_v${version}_${suffix}`;
	return provisionNeoBrowser(work, AbortSignal.timeout(300_000), false, {
		version,
		name,
		path: `${version}/${folder}/${name}`,
		bytes,
		sha256,
	});
}

async function proveBrowser(binary: string, executable: string, playwright: string, work: string): Promise<void> {
	const home = join(work, "home");
	const runtime = join(home, ".browserclaw");
	const appData = join(home, "appData");
	await mkdir(appData, { recursive: true });
	// Windows normally has no HOME. Exercise the vendor's default runtime path,
	// not a test-only BROWSERCLAW_DIR that hides production discovery failures.
	const discoveryEnv = windows ? { LOCALAPPDATA: appData } : { BROWSERCLAW_DIR: runtime };
	const vendorProfile = windows ? join(appData, "BrowserClaw", "User Data") : join(work, "profile");
	const env = Object.fromEntries(
		Object.entries(process.env).filter(([key]) =>
			/^(PATH|SYSTEMROOT|WINDIR|COMSPEC|PATHEXT|TEMP|TMP|TMPDIR|DISPLAY|XAUTHORITY|DBUS_SESSION_BUS_ADDRESS|LANG|LC_ALL|RUNNER_TRACKING_ID)$/i.test(
				key,
			),
		),
	);
	const browser = spawn(
		binary,
		[
			`--user-data-dir=${vendorProfile}`,
			"--no-first-run",
			"--no-default-browser-check",
			// Keep the real MCP server bundled with the verified vendor installer for the entire test.
			"--disable-browseros-server-updater",
			// The isolated macOS runner has no interactive keychain for Chromium's cookie store.
			...(process.platform === "darwin" ? ["--use-mock-keychain"] : []),
		],
		{
			detached: !windows,
			stdio: "inherit",
			windowsHide: true,
			env: {
				...env,
				USERPROFILE: home,
				CFFIXED_USER_HOME: home,
				APPDATA: appData,
				LOCALAPPDATA: appData,
				...(windows ? {} : { HOME: home, BROWSERCLAW_DIR: runtime }),
			},
		},
	);
	const exited = once(browser, "exit");
	const started = new AbortController();
	let proofError: unknown;
	try {
		const deadline = AbortSignal.any([started.signal, AbortSignal.timeout(60_000)]);
		const endpoint = await Promise.race([
			(async () => {
				while (!deadline.aborted) {
					const [address] = await discoverNeoEndpoints(platform, discoveryEnv, home);
					if (address) return address;
					await delay(250, undefined, { ref: false });
				}
				throw new Error("Native BrowserOS neo did not publish its MCP endpoint.");
			})(),
			exited.then(([code, signal]) => {
				throw new Error(`BrowserOS neo exited before publishing its MCP endpoint (${code ?? signal}).`);
			}),
		]);
		console.log(`Verifying BrowserOS neo through ${executable}`);
		const proofEnv = { ...process.env };
		if (windows) {
			for (const key of Object.keys(proofEnv)) {
				if (/^(HOME|USERPROFILE|LOCALAPPDATA|BROWSERCLAW_DIR)$/i.test(key)) delete proofEnv[key];
			}
			proofEnv.USERPROFILE = home;
		}
		const proof = Bun.spawn(["node", playwright, "test", "e2e/browser-use.e2e.ts"], {
			stdio: ["ignore", "inherit", "inherit"],
			env: { ...proofEnv, ...discoveryEnv, OMP_GUI_TEST_APP: executable, WISA_BROWSEROS_MCP_URL: endpoint },
		});
		if ((await proof.exited) !== 0) throw new Error(`Native BrowserOS proof failed for ${executable}`);
	} catch (error) {
		proofError = error;
		throw error;
	} finally {
		started.abort();
		await stopBrowser(browser, exited).catch(error => {
			throw proofError ? new AggregateError([proofError, error], "BrowserOS proof and cleanup failed") : error;
		});
	}
}

async function removeProofRoot(directory: string): Promise<void> {
	if (!windows) return rm(directory, { recursive: true, force: true });
	// Node retries transient EPERM while Windows releases handles from the terminated browser tree.
	const cleanup = Bun.spawn(
		[
			"node",
			"-e",
			'require("node:fs").rmSync(process.argv[1], { recursive: true, force: true, maxRetries: 10, retryDelay: 250 })',
			directory,
		],
		{ stdio: ["ignore", "inherit", "inherit"] },
	);
	if ((await cleanup.exited) !== 0) throw new Error(`Could not remove the BrowserOS proof profile at ${directory}`);
}

async function stopBrowser(browser: ChildProcess, exited: Promise<unknown>): Promise<void> {
	if (!browser.pid || browser.exitCode !== null || browser.signalCode !== null) return;
	if (windows) {
		const stopped = Bun.spawn(["taskkill", "/PID", String(browser.pid), "/T", "/F"], {
			stdio: ["ignore", "ignore", "inherit"],
		});
		if ((await stopped.exited) !== 0 && browser.exitCode === null) {
			throw new Error("Could not stop the owned BrowserOS process tree.");
		}
	} else {
		stopGroup(browser.pid, "SIGTERM");
	}
	const waitForExit = () => Promise.race([exited.then(() => true), delay(5_000, false, { ref: false })]);
	if (await waitForExit()) return;
	if (!windows) stopGroup(browser.pid, "SIGKILL");
	if (!(await waitForExit())) throw new Error("The owned BrowserOS process did not exit.");
}

function stopGroup(pid: number, signal: NodeJS.Signals): void {
	try {
		process.kill(-pid, signal);
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error;
	}
}
