// CI-only proof of the packaged GUI's own sidecar, preload IPC, and settings persistence.
// Usage: node scripts/smoke-packaged-gui.mjs <packaged executable> [--upgrade-profile]
import assert from "node:assert/strict";
import { execFile, spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { createInterface as readline } from "node:readline";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { chromium, _electron as electron } from "playwright";

const upgrade = process.argv[3] === "--upgrade-profile";
if (process.env.CI !== "true" || process.argv.length !== (upgrade ? 4 : 3)) {
	console.error("FAIL packaged GUI proof requires CI, one packaged executable and optionally --upgrade-profile");
	process.exit(1);
}

const executablePath = path.resolve(process.argv[2]);
const portable = process.platform === "win32" && /-portable\.exe$/i.test(executablePath);
const root = await fs.mkdtemp(path.join(os.tmpdir(), "wisa GUI proof Tiếng Việt-"));
const userData = path.join(root, ".wisa", "studio", "desktop");
const project = path.join(root, "project");
const temporary = path.join(root, "tmp");
await fs.mkdir(project);
await fs.mkdir(temporary);

const legacyPrefs = path.join(root, "appData", "wisa-studio", "prefs.json");
const agentFile = path.join("sessions", "upgrade", "saved.jsonl");
const legacySession = path.join(root, ".wisa-studio", "agent", agentFile);
const pluginCache = path.join("plugins", "cache", "plugins", "cloudflare__cloudflare__1.0.4");
const pluginLink = path.join("plugins", "node_modules", "cloudflare");
const legacyPluginCache = path.join(root, ".wisa-studio", pluginCache);
const legacyPluginLink = path.join(root, ".wisa-studio", pluginLink);
const stalePluginLink = path.join("plugins", "node_modules", "@local", "missing");
const legacyStalePluginLink = path.join(root, ".wisa-studio", stalePluginLink);
const missingPluginCache = path.join(root, ".wisa-studio", "plugins", "cache", "missing");
const pluginManifest = JSON.stringify({ name: "cloudflare", version: "1.0.4" });
const prefs = JSON.stringify({ language: "en", firstRunComplete: true });
const transcript = `${JSON.stringify({
	type: "session",
	version: 3,
	id: "upgrade",
	timestamp: "2026-12-01T00:00:00.000Z",
	cwd: project,
})}\n`;

// Never inherit credentials, profile overrides, Node injection flags, or ELECTRON_RUN_AS_NODE.
const env = {};
for (const name of ["PATH", "SystemRoot", "WINDIR", "COMSPEC", "PATHEXT", "DISPLAY", "XAUTHORITY", "LANG"]) {
	if (process.env[name] !== undefined) env[name] = process.env[name];
}
Object.assign(env, {
	CI: "true",
	HOME: root,
	USERPROFILE: root,
	APPDATA: path.join(root, "appData"),
	LOCALAPPDATA: path.join(root, "localAppData"),
	XDG_CONFIG_HOME: path.join(root, "config"),
	XDG_CACHE_HOME: path.join(root, "cache"),
	XDG_DATA_HOME: path.join(root, "data"),
	TMPDIR: temporary,
	TMP: temporary,
	TEMP: temporary,
	WISA_PROFILE_ROOT: root,
});
// CI runners may not allow FUSE mounts. The AppImage itself still starts
// and extracts the shipped payload, rather than exercising linux-unpacked.
if (process.platform === "linux" && executablePath.endsWith(".AppImage")) {
	env.APPIMAGE_EXTRACT_AND_RUN = "1";
}

async function bounded(operation, milliseconds) {
	const deadline = Promise.withResolvers();
	const timer = setTimeout(() => deadline.reject(new Error("operation timed out")), milliseconds);
	try {
		return await Promise.race([operation, deadline.promise]);
	} finally {
		clearTimeout(timer);
	}
}

function processRunning(pid) {
	try {
		process.kill(pid, 0);
		return true;
	} catch (error) {
		if (error.code !== "ESRCH") throw error;
		return false;
	}
}

async function waitForProcessExit(pid) {
	const deadline = Date.now() + 15_000;
	while (processRunning(pid)) {
		if (Date.now() >= deadline) throw new Error("Electron process still running");
		await delay(100);
	}
}

let gui;
let wrapper;
let wrapperExit;
let portableBrowser;
let portablePage;
let rendererFailed = false;
let cleanupFailed = false;
let stage = "launch";
let passed = false;
// The portable wrapper owns its extracted app. Kill only that tree if the probe cannot quit it normally.
function stopWrapper() {
	if (wrapper?.pid && wrapper.exitCode === null) {
		spawnSync("taskkill.exe", ["/pid", String(wrapper.pid), "/t", "/f"], { timeout: 5000, stdio: "ignore" });
	}
}

// The portable wrapper extracts Electron and the browser connector before each launch.
// Keep the extraction budget separate from the sidecar and settings RPC deadlines.
const portableLaunchTimeout = 300_000;
// NSIS removes its extracted files only after Electron exits.
const portableShutdownTimeout = 75_000;
const watchdog = setTimeout(() => {
	console.error("FAIL packaged GUI proof exceeded its deadline");
	stopWrapper();
	process.exit(1);
}, portable ? 2 * (portableLaunchTimeout + portableShutdownTimeout) + 240_000 : 240_000);

async function waitForMainPage(pages) {
	const deadline = Date.now() + 60_000;
	while (Date.now() < deadline) {
		const page = pages().find(
			page => !page.isClosed() && new URL(page.url()).pathname.endsWith("/renderer/index.html"),
		);
		if (page) {
			await page.waitForLoadState("domcontentloaded", { timeout: 60_000 });
			return page;
		}
		await delay(250);
	}
	throw new Error("main-window-timeout");
}

async function closeGui() {
	if (wrapper) {
		try {
			await bounded(
				Promise.all([wrapperExit, portablePage?.evaluate(() => window.omp.app.quit()).catch(() => {})]),
				portableShutdownTimeout,
			);
		} catch {
			cleanupFailed = true;
			stopWrapper();
			throw new Error("portable shutdown failed");
		} finally {
			await portableBrowser?.close();
			wrapper = undefined;
			portableBrowser = undefined;
			portablePage = undefined;
		}
		return;
	}
	const owned = gui;
	gui = undefined;
	if (!owned) return;
	const quitEvents = [];
	const child = owned.process();
	const output = readline(child.stderr);
	output.on("line", line => {
		const event = /^WISA_QUIT_PROOF (before-quit|before-quit-prevented|window-close|window-closed|window-all-closed|will-quit|will-quit-prevented|quit|process-exit|uncaught)$/.exec(line)?.[1];
		if (event) quitEvents.push(event);
	});
	let appPid;
	try {
		appPid = await bounded(
			owned.evaluate(({ app, BrowserWindow }) => {
				const record = event => process.stderr.write(`WISA_QUIT_PROOF ${event}\n`);
				app.on("before-quit", event => record(event.defaultPrevented ? "before-quit-prevented" : "before-quit"));
				app.on("will-quit", event => record(event.defaultPrevented ? "will-quit-prevented" : "will-quit"));
				app.on("window-all-closed", () => record("window-all-closed"));
				app.on("quit", () => record("quit"));
				for (const window of BrowserWindow.getAllWindows()) {
					window.on("close", () => record("window-close"));
					window.on("closed", () => record("window-closed"));
				}
				process.once("exit", () => record("process-exit"));
				process.on("uncaughtExceptionMonitor", () => record("uncaught"));
				return process.pid;
			}),
			5_000,
		);
		// Initiate normal Electron quit through Playwright, but use OS liveness
		// for completion: Playwright can keep waiting on a closed Windows app.
		const exited =
			child.exitCode === null && child.signalCode === null
				? once(child, "exit")
				: Promise.resolve([child.exitCode, child.signalCode]);
		const closing = owned.close();
		const stopped = Promise.all([exited, waitForProcessExit(appPid)]);
		const [[code, signal]] = await bounded(Promise.race([stopped, closing.then(() => stopped)]), 15_000);
		assert.equal(code, 0);
		assert.equal(signal, null);
		for (const stream of child.stdio) stream?.destroy();
	} catch {
		cleanupFailed = true;
		console.error(`Packaged GUI quit events: ${quitEvents.join(", ") || "none"}`);
		if (appPid) {
			console.error(`Packaged GUI quit processes: electron alive=${processRunning(appPid)}, launcher exit=${child.exitCode}, signal=${child.signalCode}`);
		}
		throw new Error("GUI shutdown failed");
	} finally {
		output.close();
	}
}

async function launchPortable(watchRenderer) {
	// Playwright's Electron launcher waits for debugger endpoints on the launched
	// process's stderr. NSIS launches a child GUI; use Chromium's port file instead.
	const portFile = path.join(userData, "DevToolsActivePort");
	await fs.rm(portFile, { force: true });
	wrapper = spawn(executablePath, ["--remote-debugging-port=0"], { cwd: project, env, stdio: "ignore" });
	wrapperExit = new Promise((resolve, reject) => {
		wrapper.once("error", reject);
		wrapper.once("exit", code => (code === 0 ? resolve() : reject(new Error("portable-exit-failed"))));
	});
	let exited = false;
	const markExited = () => {
		exited = true;
	};
	void wrapperExit.then(markExited, markExited);
	const deadline = Date.now() + portableLaunchTimeout;
	while (Date.now() < deadline) {
		if (exited) {
			await wrapperExit;
			throw new Error("portable-early-exit");
		}
		const text = await fs.readFile(portFile, "utf8").catch(error => {
			if (error.code !== "ENOENT") throw error;
			return "";
		});
		const endpoint = /^(\d+)\r?\n(\/devtools\/browser\/[\w-]+)/.exec(text);
		if (endpoint) {
			portableBrowser = await chromium.connectOverCDP(`ws://127.0.0.1:${endpoint[1]}${endpoint[2]}`, {
				timeout: Math.max(1, deadline - Date.now()),
			});
			const [context] = portableBrowser.contexts();
			context.on("page", watchRenderer);
			for (const page of context.pages()) watchRenderer(page);
			portablePage = await waitForMainPage(() => context.pages());
			return portablePage;
		}
		await delay(250);
	}
	throw new Error("portable-debug-port-timeout");
}

async function launchElectron() {
	const diagnostics = process.env.WISA_GUI_PROOF_DIAGNOSTICS;
	const execute = promisify(execFile);
	let sampling;
	const timer =
		process.platform === "darwin" && diagnostics
			? setTimeout(() => {
				sampling = (async () => {
					await fs.mkdir(diagnostics, { recursive: true });
					const { stdout } = await execute("/bin/ps", ["-ww", "-axo", "pid=,ppid=,comm="], { timeout: 5000 });
					for (const line of stdout.split("\n")) {
						const match = /^\s*(\d+)\s+(\d+)\s+(.+)$/.exec(line);
						if (!match || Number(match[2]) !== process.pid || match[3] !== executablePath) continue;
						await execute(
							"/usr/bin/sample",
							[match[1], "3", "1", "-file", path.join(diagnostics, `startup-stack-${process.pid}-${match[1]}.txt`)],
							{ timeout: 10_000 },
						);
					}
				})().catch(async error => {
					await fs.writeFile(
						path.join(diagnostics, `sampling-error-${process.pid}.txt`),
						String(error.code ?? error.name),
					).catch(() => {});
				});
			}, 30_000)
			: undefined;
	try {
		return await electron.launch({ executablePath, cwd: project, env, timeout: 60_000 });
	} finally {
		clearTimeout(timer);
		await sampling;
	}
}

async function launchGui() {
	rendererFailed = false;
	const watchRenderer = page =>
		page.on("crash", () => {
			rendererFailed = true;
		});
	let page;
	stage = portable ? "launch portable wrapper" : "launch Electron debugger connection";
	if (portable) {
		page = await launchPortable(watchRenderer);
	} else {
		gui = await launchElectron();
		gui.on("window", watchRenderer);
		for (const page of gui.windows()) watchRenderer(page);
		stage = "verify packaged profile isolation";
		assert.equal(
			await gui.evaluate(({ app }, expected) => app.isPackaged && app.getPath("userData") === expected, userData),
			true,
		);
		stage = "wait for main renderer";
		page = await waitForMainPage(() => gui.windows());
	}
	stage = "own sidecar READY";
	const readyDeadline = Date.now() + 90_000;
	while (
		!(await bounded(
			page.evaluate(async () => {
				if (!window.omp?.tabs) return false;
				const tabs = await window.omp.tabs.list();
				if (!tabs.some(tab => tab.active === true && tab.status === "ready")) return false;
				// READY can precede a usable active-tab route during startup and restore.
				return (await window.omp.rpc.getState()).success;
			}),
			15_000,
		))
	) {
		if (Date.now() > readyDeadline) throw new Error("own-sidecar-ready-timeout");
		await delay(250);
	}
	return page;
}

async function readSetting(page) {
	return await bounded(
		page.evaluate(async () => {
			const response = await window.omp.rpc.getSettings(["colorBlindMode"]);
			if (!response.success) {
				const code =
					response.code === "rpc_delivery_unknown"
						? "settings-delivery-unknown"
						: response.error === "Sidecar not connected"
							? "settings-not-connected"
							: "settings-response-failed";
				throw new Error(code);
			}
			if (typeof response.data?.values?.colorBlindMode !== "boolean") {
				throw new Error("settings-boolean-missing");
			}
			return response.data.values.colorBlindMode;
		}),
		15_000,
	);
}

async function verifyWindowsTerminal(page) {
	const options = { exact: true };
	const wait = { timeout: 15_000 };
	const welcome = page.getByRole("dialog", { name: "Welcome to WISA", ...options });
	const sidebar = page.getByRole("button", { name: "Right sidebar", ...options });
	const inspector = page.locator(".omp-inspector");
	const terminalTab = inspector.getByRole("button", { name: "Terminal", ...options });
	stage = "installed Windows GUI Terminal empty state and shell discovery";
	await welcome.getByRole("button", { name: "Close", ...options }).click(wait);
	await sidebar.click(wait);
	await terminalTab.click(wait);
	await inspector.getByText("No terminal open", options).waitFor(wait);
	const picker = inspector.getByRole("combobox", { name: "Default shell", ...options });
	await picker.waitFor(wait);
	assert.equal(await picker.inputValue(wait), "");
	assert.equal(await picker.locator('option[value=""]').textContent(wait), "System default");
	await picker.selectOption({ label: "Command Prompt (cmd)" }, wait);

	stage = "installed Windows GUI start native cmd";
	await inspector.getByRole("button", { name: "New shell", ...options }).click(wait);
	const viewport = inspector.locator(".omp-terminal-viewport");
	await viewport.locator(".xterm-screen").waitFor(wait);
	const terminalId = await bounded(
		page.evaluate(async () => {
			const response = await window.omp.rpc.command({ type: "terminal_list" });
			return response.success
				? response.data.terminals.find(shell => shell.kind === "shell" && shell.running && /^cmd\.exe$/i.test(shell.title))
						?.terminalId
				: undefined;
		}),
		15_000,
	);
	assert(terminalId);

	stage = "installed Windows GUI close and reopen the sidebar without ending cmd";
	await inspector.locator("header").getByRole("button", { name: "Close", ...options }).click(wait);
	await inspector.waitFor({ ...wait, state: "hidden" });
	await sidebar.click(wait);
	await terminalTab.click(wait);
	await viewport.locator(".xterm-screen").waitFor(wait);

	stage = "installed Windows GUI send input and read native cmd output";
	await viewport.click(wait);
	await page.keyboard.type("for %p in (OK) do @echo WISA_NATIVE_CMD_%p");
	await page.keyboard.press("Enter");
	await page.waitForFunction(
		async id => {
			const response = await window.omp.rpc.command({ type: "terminal_snapshot", terminalId: id });
			return response.success && response.data.data.includes("WISA_NATIVE_CMD_OK");
		},
		terminalId,
		{ ...wait, polling: 200 },
	);
	await inspector.getByRole("button", { name: "Close terminal", ...options }).click(wait);
	await picker.waitFor(wait);
	console.log("PASS installed Windows GUI: discovered, opened, retained and used native cmd in Terminal");
}

async function verifyRenderer(page) {
	// Check the current renderer after settling, not a PID that happened to exist during boot.
	await delay(10_000);
	assert.equal(rendererFailed, false);
	assert.equal(page.isClosed(), false);
	if (gui) {
		assert.equal(
			await bounded(
				gui.evaluate(({ BrowserWindow }) => {
					const windows = BrowserWindow.getAllWindows();
					return (
						windows.length > 0 &&
						windows.every(
							window =>
								!window.isDestroyed() &&
								!window.webContents.isDestroyed() &&
								!window.webContents.isCrashed() &&
								window.webContents.getOSProcessId() > 0,
						)
					);
				}),
				10_000,
			),
			true,
		);
	}
	assert.equal(
		await bounded(
			page.evaluate(() => document.readyState === "complete"),
			10_000,
		),
		true,
	);
}

try {
	if (upgrade) {
		stage = "seed legacy profile";
		await fs.mkdir(path.dirname(legacyPrefs), { recursive: true });
		await fs.mkdir(path.dirname(legacySession), { recursive: true });
		await fs.writeFile(legacyPrefs, prefs);
		await fs.writeFile(legacySession, transcript);
		await fs.chmod(legacySession, 0o444);
		const type = process.platform === "win32" ? "junction" : "dir";
		await fs.mkdir(legacyPluginCache, { recursive: true });
		await fs.writeFile(path.join(legacyPluginCache, "package.json"), pluginManifest);
		await fs.mkdir(path.dirname(legacyStalePluginLink), { recursive: true });
		await fs.symlink(legacyPluginCache, legacyPluginLink, type);
		await fs.symlink(missingPluginCache, legacyStalePluginLink, type);
	}
	let page = await launchGui();
	stage = "packaged notices match release source";
	const licenses = fileURLToPath(new URL("../../../licenses/", page.url()));
	for (const name of ["LICENSE", "NOTICE", "LICENSE-SCOPE.md", "LICENSE-POLYFORM-STRICT"]) {
		const expected = await fs.readFile(path.resolve(import.meta.dirname, "..", name));
		const shipped = await fs.readFile(path.join(licenses, name));
		assert.ok(shipped.equals(expected), `Packaged ${name} differs from release source`);
	}
	console.log("PASS packaged notices: LICENSE, NOTICE, LICENSE-SCOPE.md, LICENSE-POLYFORM-STRICT");
	if (upgrade) {
		stage = "legacy profile copied without changing originals";
		assert.equal(await fs.readFile(path.join(userData, "..", "agent", agentFile), "utf8"), transcript);
		assert.equal(await fs.readFile(legacySession, "utf8"), transcript);
		assert.equal(await fs.readFile(legacyPrefs, "utf8"), prefs);
		assert.equal(JSON.parse(await fs.readFile(path.join(userData, "prefs.json"), "utf8")).language, "en");
		stage = "legacy plugin links kept without changing originals";
		const migrated = path.join(userData, "..", pluginLink);
		assert((await fs.lstat(migrated)).isSymbolicLink());
		assert.equal(await fs.realpath(migrated), await fs.realpath(path.join(userData, "..", pluginCache)));
		assert.equal(await fs.readFile(path.join(migrated, "package.json"), "utf8"), pluginManifest);
		assert.equal(await fs.realpath(legacyPluginLink), await fs.realpath(legacyPluginCache));
		const staleLink = path.join(userData, "..", stalePluginLink);
		assert.equal(await fs.readlink(staleLink), await fs.readlink(legacyStalePluginLink));
		console.log("PASS packaged GUI: upgraded legacy Wisa desktop and agent data without changing the originals");
	}
	// The Windows installer is the release gate for native Terminal; its shipped app is byte-identical to win-unpacked.
	if (upgrade && process.platform === "win32") await verifyWindowsTerminal(page);
	stage = "getSettings through preload IPC";
	const toggled = !(await readSetting(page));
	stage = "setSetting and readback through preload IPC";
	assert.equal(
		await bounded(
			page.evaluate(async value => {
				const response = await window.omp.rpc.setSetting("colorBlindMode", value);
				return response.success;
			}, toggled),
			15_000,
		),
		true,
	);
	assert.equal(await readSetting(page), toggled);
	stage = "renderer stability after settings mutation";
	await verifyRenderer(page);
	stage = "first GUI shutdown";
	await closeGui();
	stage = "GUI restart";
	page = await launchGui();
	stage = "settings persistence after GUI restart";
	assert.equal(await readSetting(page), toggled);
	stage = "renderer stability after restart";
	await verifyRenderer(page);
	passed = true;
} catch (error) {
	// Never print raw Playwright messages: they can include process output and arguments.
	const message = error instanceof Error ? error.message : "";
	const code =
		[
			"portable-early-exit",
			"portable-exit-failed",
			"portable-debug-port-timeout",
			"main-window-timeout",
			"settings-delivery-unknown",
			"settings-not-connected",
			"settings-response-failed",
			"settings-boolean-missing",
			"own-sidecar-ready-timeout",
			"GUI shutdown failed",
			"portable shutdown failed",
			"operation timed out",
		].find(value => message.includes(value)) ??
		(error instanceof Error && ["TypeError", "AssertionError", "TimeoutError"].includes(error.name)
			? error.name
			: "unclassified");
	console.error(`FAIL packaged GUI proof: ${stage}; code=${code}`);
	// Opt-in CI diagnostics only: this probe launches with an isolated, credential-free environment.
	const diagnostics = process.env.WISA_GUI_PROOF_DIAGNOSTICS;
	if (diagnostics) {
		await fs.mkdir(diagnostics, { recursive: true });
		await fs.writeFile(
			path.join(diagnostics, `failure-${process.pid}.json`),
			JSON.stringify({ stage, code, error: error instanceof Error ? error.stack?.slice(-65_536) : message }),
		);
	}
} finally {
	try {
		await closeGui();
	} catch (error) {
		cleanupFailed = true;
		const reason = error.message === "portable shutdown failed" ? error.message : "GUI shutdown failed";
		console.error(`FAIL packaged GUI proof: ${reason}`);
	}
	if (!cleanupFailed) {
		try {
			// Windows may still be releasing child process handles after Electron exits.
			await fs.rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 250 });
		} catch (error) {
			cleanupFailed = true;
			console.error(`FAIL packaged GUI proof: remove isolated profile; code=${error.code ?? "unclassified"}`);
		}
	}
	clearTimeout(watchdog);
}

if (cleanupFailed) process.exit(1);
if (passed)
	console.log("PASS packaged GUI: own sidecar READY, settings IPC round-trip and restart persistence, live renderer");
process.exitCode = passed ? 0 : 1;
