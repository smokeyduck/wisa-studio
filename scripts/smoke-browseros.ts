import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, rm, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { BrowserDriver } from "../src/main/browser-driver";
import { discoverNeoEndpoint } from "../src/main/browser-preferences";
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
const windows = process.platform === "win32";
try {
	// Linux installs the vendor DEB in CI so Chromium uses the vendor's AppArmor profile.
	const installed =
		process.platform === "linux"
			? "/usr/bin/browserclaw"
			: await provisionNeoBrowser(work, AbortSignal.timeout(300_000));
	const binary = process.platform === "darwin" ? join(installed, "Contents", "MacOS", "BrowserOS neo") : installed;
	const home = join(work, "home");
	const runtime = join(home, ".browserclaw");
	const appData = join(home, "appData");
	await mkdir(appData, { recursive: true });
	process.env.BROWSERCLAW_DIR = runtime;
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
			`--user-data-dir=${join(work, "profile")}`,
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
				HOME: home,
				USERPROFILE: home,
				CFFIXED_USER_HOME: home,
				APPDATA: appData,
				LOCALAPPDATA: appData,
				BROWSERCLAW_DIR: runtime,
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
				let lastError: unknown = "runtime.json was not published";
				while (!deadline.aborted) {
					const address = await discoverNeoEndpoint();
					if (address) {
						try {
							const driver = await BrowserDriver.connect(
								address,
								AbortSignal.any([deadline, AbortSignal.timeout(2_000)]),
								() => {},
							);
							console.log(`BrowserOS neo MCP ${driver.version} is ready (${process.platform}/${process.arch})`);
							await driver.close();
							return address;
						} catch (error) {
							lastError = error;
						}
					}
					await delay(250, undefined, { ref: false });
				}
				throw new Error("Native BrowserOS neo did not publish a ready MCP endpoint", { cause: lastError });
			})(),
			exited.then(([code, signal]) => {
				throw new Error(`BrowserOS neo exited before MCP was ready (${code ?? signal}).`);
			}),
		]);
		const playwright = createRequire(import.meta.url).resolve("@playwright/test/cli");
		for (const executable of packages) {
			console.log(`Verifying BrowserOS neo through ${executable}`);
			const proof = Bun.spawn(["node", playwright, "test", "e2e/browser-use.e2e.ts"], {
				stdio: ["ignore", "inherit", "inherit"],
				env: { ...process.env, OMP_GUI_TEST_APP: executable, WISA_BROWSEROS_MCP_URL: endpoint },
			});
			if ((await proof.exited) !== 0) throw new Error(`Native BrowserOS proof failed for ${executable}`);
		}
	} catch (error) {
		proofError = error;
		throw error;
	} finally {
		started.abort();
		await stopBrowser(browser, exited).catch(error => {
			throw proofError ? new AggregateError([proofError, error], "BrowserOS proof and cleanup failed") : error;
		});
	}
} finally {
	await rm(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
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
