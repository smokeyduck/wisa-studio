import type * as childProcess from "node:child_process";
import type * as Fs from "node:fs";
import {
	existsSync,
	lstatSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	readlinkSync,
	realpathSync,
	renameSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
import { appProfilePaths } from "../shared/profile-paths";
import { agentConfigDir, agentDir, configureAgentProfile } from "./agent-paths";
import { BenchmarkRunner } from "./benchmark-runner";
import { agentSpawnEnv, applyAppProfile } from "./dev-profile";
import { listModelsProviders } from "./models-config";
import { SchedulerStore } from "./scheduler/store";
import { SessionIndex } from "./session-index";
import { SidecarManager } from "./sidecar";
import { StatsServerManager } from "./stats-server";

vi.mock("node:child_process", async importOriginal => {
	const actual = await importOriginal<typeof childProcess>();
	// Vitest hoists this factory before static imports are initialized.
	const { basename } = await import("node:path");
	const { promisify } = await import("node:util");
	const bun = process.versions.bun
		? process.execPath
		: actual.execFileSync("bun", ["--no-env-file", "--print", "process.execPath"], { encoding: "utf8" }).trim();
	// Match sidecar.test.ts: adapt fixture launch only, preserving real stdio and child options.
	const withFixture =
		<T extends unknown[], R>(launch: (file: string, args: readonly string[], ...options: T) => R) =>
		(file: string, args: readonly string[], ...options: T): R =>
			basename(file) === "fake-omp.ts" ? launch(bun, [file, ...args], ...options) : launch(file, args, ...options);
	return {
		...actual,
		spawn: withFixture(actual.spawn),
		execFile: Object.assign(withFixture(actual.execFile), {
			[promisify.custom]: withFixture(promisify(actual.execFile)),
		}),
	};
});

const electron = vi.hoisted(() => ({
	paths: {} as Record<string, string>,
	calls: [] as string[],
	packaged: true,
	lockAvailable: true,
}));
vi.mock("node:fs", async importOriginal => {
	const fs = await importOriginal<typeof Fs>();
	return { ...fs, renameSync: vi.fn(fs.renameSync), rmSync: vi.fn(fs.rmSync), symlinkSync: vi.fn(fs.symlinkSync) };
});
vi.mock("electron", () => {
	const app = {
		get isPackaged() {
			return electron.packaged;
		},
		setName: () => electron.calls.push("name"),
		setAppUserModelId: (id: string) => electron.calls.push(id),
		getPath: (name: string) => electron.paths[name],
		setPath: (name: string, value: string) => {
			electron.calls.push(name);
			electron.paths[name] = value;
		},
		setAppLogsPath: (value: string) => {
			electron.calls.push("logs");
			electron.paths.logs = value;
		},
		getVersion: () => "0.0.0",
		requestSingleInstanceLock: () => electron.lockAvailable,
		releaseSingleInstanceLock: () => {},
		commandLine: { removeSwitch: vi.fn(), appendSwitch: vi.fn() },
	};
	const ipcMain = { on: vi.fn() };
	return { app, ipcMain, default: { app, ipcMain } };
});

const previousAgentDir = agentDir();
const previousConfigDir = agentConfigDir();
const temporary: string[] = [];
afterEach(async () => {
	configureAgentProfile(previousAgentDir, previousConfigDir);
	electron.lockAvailable = true;
	vi.mocked(renameSync).mockReset();
	vi.mocked(rmSync).mockReset();
	vi.mocked(symlinkSync).mockReset();
	vi.restoreAllMocks();
	vi.unstubAllEnvs();
	await Promise.all(temporary.splice(0).map(path => rm(path, { recursive: true, force: true, maxRetries: 2 })));
});

function put(file: string, contents: string): void {
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(file, contents);
}
function session(file: string, id: string, cwd: string): void {
	put(
		file,
		`${JSON.stringify({ type: "title", v: 1, title: id })}\n${JSON.stringify({ type: "session", version: 3, id, timestamp: "2026-11-22T00:00:00Z", cwd })}\n`,
	);
}

describe("consumer-visible profile isolation", () => {
	it("preserves WISA settings in each mode without importing old Electron, models or sessions", async () => {
		const home = await mkdtemp(join(tmpdir(), "wisa-profile-"));
		temporary.push(home);
		vi.stubEnv("HOME", home);
		vi.stubEnv("USERPROFILE", home);
		vi.stubEnv("PI_CODING_AGENT_DIR", join(home, ".omp", "agent"));
		put(
			join(home, ".omp", "agent", "models.yml"),
			"providers:\n  old-sentinel:\n    baseUrl: https://old.invalid/v1\n",
		);
		session(join(home, ".omp", "agent", "sessions", "project", "old.jsonl"), "old-sentinel", home);
		put(join(home, "appData", "omp", "prefs.json"), '{"sentinel":"old"}');
		for (const packaged of [true, false]) {
			const profile = appProfilePaths(home, packaged);
			const id = packaged ? "wisa-prod" : "wisa-dev";
			put(join(profile.userData, "prefs.json"), JSON.stringify({ sentinel: id }));
			put(join(profile.agentDir, "models.yml"), `providers:\n  ${id}:\n    baseUrl: https://wisa.invalid/v1\n`);
			session(join(profile.agentDir, "sessions", "project", `${id}.jsonl`), id, home);
			electron.paths = { appData: join(home, "appData") };
			electron.calls = [];
			electron.packaged = packaged;
			applyAppProfile();
			expect(electron.calls.slice(0, 2)).toEqual(["name", packaged ? "org.wisa.studio" : "org.wisa.studio.dev"]);
			expect(electron.paths).toMatchObject({
				userData: profile.userData,
				sessionData: profile.userData,
				logs: join(profile.userData, "logs"),
				crashDumps: join(profile.userData, "Crashpad"),
			});
			expect(JSON.parse(readFileSync(join(profile.userData, "prefs.json"), "utf8"))).toEqual({ sentinel: id });
			expect(listModelsProviders().map(provider => provider.id)).toEqual([id]);
			expect((await new SessionIndex(undefined, profile.userData).list("global")).map(info => info.id)).toEqual([
				id,
			]);
		}
		expect(readFileSync(join(home, "appData", "omp", "prefs.json"), "utf8")).toBe('{"sentinel":"old"}');
	});
	it("copies a previous Wisa profile once and keeps transcript, scheduler and pack links local", async () => {
		const root = await mkdtemp(join(tmpdir(), "wisa-upgrade-"));
		temporary.push(root);
		vi.stubEnv("WISA_PROFILE_ROOT", root);
		electron.packaged = true;
		const profile = appProfilePaths(root, true);
		const legacyRoot = join(root, ".wisa-studio");
		const legacyDesktop = join(root, "appData", "wisa-studio");
		const file = join("sessions", "project", "saved.jsonl");
		const oldSession = join(legacyRoot, "agent", file);
		const newSession = join(profile.agentDir, file);
		session(oldSession, "saved", root);
		const prefs = JSON.stringify({
			sidebar: { pinnedSessions: [oldSession], sessionLastUsed: { [oldSession]: 42 } },
		});
		put(join(legacyDesktop, "prefs.json"), prefs);
		put(join(legacyRoot, "wt", "project", ".git"), "gitdir: external");
		const dbPath = join(legacyDesktop, "scheduler.db");
		const scheduler = new SchedulerStore(dbPath);
		try {
			scheduler.saveTask({
				id: "task",
				revision: 1,
				state: "paused",
				title: "Saved task",
				prompt: "Check the workspace",
				cwd: root,
				schedule: { kind: "cron", expr: "0 9 * * *", tz: "UTC" },
				model: null,
				tools: "read_only",
				depth: { kind: "goal" },
				timeoutMs: 300_000,
				verify: null,
				notify: "on_change",
				origin: { sessionPath: oldSession, createdBy: "agent" },
				createdAt: 1,
				updatedAt: 1,
			});
			scheduler.saveRun({
				id: "run",
				taskId: "task",
				taskRevision: 1,
				trigger: "manual",
				scheduledFor: null,
				createdAt: 1,
				state: "succeeded",
				sessionPath: oldSession,
				blocked: [],
				changedFiles: [],
				verification: { state: "none" },
				review: { state: "none" },
			});
		} finally {
			scheduler.close();
		}
		const catalog = join("plugin-studio", "catalog");
		const oldSource = join(legacyDesktop, catalog);
		const oldCatalog = join(oldSource, "marketplace.json");
		const oldInstall = join(legacyRoot, "plugins", "cache", "brief");
		const registry = join("plugins", "installed_plugins.json");
		put(oldCatalog, "{}");
		put(join(oldInstall, "README.md"), "A local pack");
		put(join(legacyRoot, registry), JSON.stringify({ plugins: { "brief@studio": [{ installPath: oldInstall }] } }));
		put(
			join(legacyRoot, "marketplaces.json"),
			JSON.stringify({
				marketplaces: [{ name: "studio", sourceType: "local", sourceUri: oldSource, catalogPath: oldCatalog }],
			}),
		);
		const linked = join(root, "foreign-plugins");
		const linkedRegistry = JSON.stringify({ plugins: { "brief@studio": [{ installPath: oldInstall }] } });
		put(join(linked, "installed_plugins.json"), linkedRegistry);
		const xdg = join(legacyRoot, "xdg", "data", "omp");
		mkdirSync(xdg, { recursive: true });
		symlinkSync(linked, join(xdg, "plugins"), "junction");

		electron.lockAvailable = false;
		expect(() => applyAppProfile()).toThrow("Close the previous WISA instance");
		expect(existsSync(profile.root)).toBe(false);
		electron.lockAvailable = true;
		applyAppProfile();
		expect(readFileSync(newSession, "utf8")).toBe(readFileSync(oldSession, "utf8"));
		expect(JSON.parse(readFileSync(join(profile.userData, "prefs.json"), "utf8"))).toEqual({
			sidebar: { pinnedSessions: [newSession], sessionLastUsed: { [newSession]: 42 } },
		});
		const newSource = join(profile.userData, catalog);
		expect(JSON.parse(readFileSync(join(profile.root, "marketplaces.json"), "utf8")).marketplaces).toEqual([
			{
				name: "studio",
				sourceType: "local",
				sourceUri: newSource,
				catalogPath: join(newSource, "marketplace.json"),
			},
		]);
		expect(JSON.parse(readFileSync(join(profile.root, registry), "utf8")).plugins["brief@studio"]).toEqual([
			{ installPath: join(profile.root, "plugins", "cache", "brief") },
		]);
		const copied = new SchedulerStore(join(profile.userData, "scheduler.db"));
		try {
			expect(copied.getTask("task")?.origin.sessionPath).toBe(newSession);
			expect(copied.runSessionPaths()).toEqual(new Set([newSession]));
		} finally {
			copied.close();
		}
		expect(readFileSync(join(legacyDesktop, "prefs.json"), "utf8")).toBe(prefs);
		expect(readFileSync(join(linked, "installed_plugins.json"), "utf8")).toBe(linkedRegistry);
		expect(existsSync(join(profile.root, "wt"))).toBe(false);
		expect(existsSync(join(legacyRoot, "wt", "project", ".git"))).toBe(true);
		put(join(profile.userData, "prefs.json"), '{"language":"vi"}');
		applyAppProfile();
		expect(readFileSync(join(profile.userData, "prefs.json"), "utf8")).toBe('{"language":"vi"}');
	});

	const migrationPlatforms = process.platform === "win32" ? ["win32"] : [process.platform, "win32"];
	it.each(migrationPlatforms)("keeps plugin links usable on %s", async platform => {
		const root = await mkdtemp(join(tmpdir(), "wisa-upgrade-junction-"));
		temporary.push(root);
		vi.stubEnv("WISA_PROFILE_ROOT", root);
		electron.packaged = true;
		const legacy = join(root, ".wisa-studio");
		const external = join(root, "external-plugin");
		const desktop = join(root, "appData", "wisa-studio");
		const plugins = join("plugins", "node_modules");
		const cache = join("plugins", "cache", "plugins", "cloudflare__cloudflare__1.0.4");
		const plugin = join(plugins, "cloudflare");
		const alias = join(plugins, "alias");
		const stale = join("xdg", "data", "omp", plugins, "@local", "missing");
		const missingCache = join(legacy, "plugins", "cache", "missing");
		const manifest = '{"name":"cloudflare","version":"1.0.4"}';
		put(join(legacy, cache, "package.json"), manifest);
		put(join(external, "README.md"), "external");
		mkdirSync(join(legacy, plugins), { recursive: true });
		mkdirSync(dirname(join(legacy, stale)), { recursive: true });
		mkdirSync(desktop, { recursive: true });
		const type = process.platform === "win32" ? "junction" : "dir";
		symlinkSync(join(legacy, cache), join(legacy, plugin), type);
		symlinkSync(join(legacy, plugin), join(legacy, alias), type);
		symlinkSync(missingCache, join(legacy, stale), type);
		symlinkSync(
			platform === "win32" ? external : relative(desktop, external),
			join(desktop, "external-plugin"),
			type,
		);

		const originalPlatform = process.platform;
		Object.defineProperty(process, "platform", { value: platform });
		try {
			applyAppProfile();
		} finally {
			Object.defineProperty(process, "platform", { value: originalPlatform });
		}

		const profile = appProfilePaths(root, true);
		const migrated = join(profile.root, plugin);
		expect(lstatSync(migrated).isSymbolicLink()).toBe(true);
		expect(realpathSync(migrated)).toBe(realpathSync(join(profile.root, cache)));
		expect(readFileSync(join(migrated, "package.json"), "utf8")).toBe(manifest);
		expect(realpathSync(join(profile.root, alias))).toBe(realpathSync(migrated));
		expect(lstatSync(join(profile.root, stale)).isSymbolicLink()).toBe(true);
		expect(readlinkSync(join(profile.root, stale))).toBe(readlinkSync(join(legacy, stale)));
		expect(realpathSync(join(legacy, plugin))).toBe(realpathSync(join(legacy, cache)));
		expect(realpathSync(join(profile.userData, "external-plugin"))).toBe(realpathSync(external));
	});
	it("leaves the original profile usable and retries when copying a link fails", async () => {
		const root = await mkdtemp(join(tmpdir(), "wisa-upgrade-link-failure-"));
		temporary.push(root);
		vi.stubEnv("WISA_PROFILE_ROOT", root);
		electron.packaged = true;
		const legacy = join(root, ".wisa-studio");
		const cache = join(legacy, "plugins", "cache", "pack");
		const plugin = join("plugins", "node_modules", "pack");
		const profile = appProfilePaths(root, true);
		put(join(cache, "README.md"), "pack");
		mkdirSync(dirname(join(legacy, plugin)), { recursive: true });
		symlinkSync(cache, join(legacy, plugin), process.platform === "win32" ? "junction" : "dir");
		const denied = Object.assign(new Error("Could not create link"), { code: "EACCES" });
		vi.mocked(symlinkSync).mockImplementationOnce(() => {
			throw denied;
		});
		expect(() => applyAppProfile()).toThrow(denied);
		expect(readdirSync(dirname(profile.root))).toEqual([]);
		expect(readFileSync(join(legacy, plugin, "README.md"), "utf8")).toBe("pack");
		applyAppProfile();
		expect(readFileSync(join(profile.root, plugin, "README.md"), "utf8")).toBe("pack");
	});
	it.skipIf(process.platform === "win32")("leaves linked rollback journals alone", async () => {
		const root = await mkdtemp(join(tmpdir(), "wisa-upgrade-journal-"));
		temporary.push(root);
		vi.stubEnv("WISA_PROFILE_ROOT", root);
		electron.packaged = true;
		const oldSession = join(root, ".wisa-studio", "agent", "sessions", "project", "saved.jsonl");
		session(oldSession, "saved", root);
		const desktop = join(root, "appData", "wisa-studio");
		mkdirSync(desktop, { recursive: true });
		const dbPath = join(desktop, "scheduler.db");
		const db = new DatabaseSync(dbPath);
		try {
			db.exec(`
				CREATE TABLE meta (key, value);
				INSERT INTO meta VALUES ('schema', '1');
				CREATE TABLE tasks (id, data);
				CREATE TABLE runs (id, data);
			`);
			db.prepare("INSERT INTO tasks VALUES (1, ?)").run(JSON.stringify({ origin: { sessionPath: oldSession } }));
		} finally {
			db.close();
		}
		const journal = join(root, "external-journal");
		put(journal, "untouched");
		symlinkSync(journal, `${dbPath}-journal`, "file");
		const profile = applyAppProfile();
		const migrated = join(profile.userData, "scheduler.db");
		expect(readFileSync(migrated)).toEqual(readFileSync(dbPath));
		expect(realpathSync(`${migrated}-journal`)).toBe(realpathSync(journal));
		expect(readFileSync(journal, "utf8")).toBe("untouched");
	});
	it("publishes an old profile after a transient Windows rename denial without cleaning the moved profile", async () => {
		const root = await mkdtemp(join(tmpdir(), "wisa-upgrade-sharing-"));
		temporary.push(root);
		vi.stubEnv("WISA_PROFILE_ROOT", root);
		electron.packaged = true;
		const legacy = join(root, ".wisa-studio", "agent", "models.yml");
		put(legacy, "providers: {}\n");
		const denied = Object.assign(new Error("Directory is temporarily locked"), { code: "EPERM" });
		vi.mocked(renameSync).mockImplementationOnce(() => {
			throw denied;
		});
		vi.mocked(rmSync).mockImplementationOnce(() => {
			throw denied;
		});
		const originalPlatform = process.platform;
		Object.defineProperty(process, "platform", { value: "win32" });
		try {
			const profile = applyAppProfile();
			expect(electron.paths.userData).toBe(profile.userData);
			expect(readFileSync(join(profile.agentDir, "models.yml"), "utf8")).toBe("providers: {}\n");
			expect(readFileSync(legacy, "utf8")).toBe("providers: {}\n");
			expect(rmSync).not.toHaveBeenCalled();
		} finally {
			Object.defineProperty(process, "platform", { value: originalPlatform });
		}
	});
	it("reports a failed upgrade even if the uncommitted staging directory cannot be removed", async () => {
		const root = await mkdtemp(join(tmpdir(), "wisa-upgrade-denied-"));
		temporary.push(root);
		vi.stubEnv("WISA_PROFILE_ROOT", root);
		electron.packaged = true;
		const legacy = join(root, ".wisa-studio", "agent", "models.yml");
		put(legacy, "providers: {}\n");
		const migrationError = Object.assign(new Error("The destination drive is full"), { code: "ENOSPC" });
		vi.mocked(renameSync).mockImplementationOnce(() => {
			throw migrationError;
		});
		vi.mocked(rmSync).mockImplementationOnce(() => {
			throw Object.assign(new Error("Temporary profile is locked"), { code: "EPERM" });
		});
		vi.spyOn(console, "warn").mockImplementation(() => {});
		expect(() => applyAppProfile()).toThrow(migrationError);
		expect(existsSync(appProfilePaths(root, true).root)).toBe(false);
		expect(readFileSync(legacy, "utf8")).toBe("providers: {}\n");
		const profile = applyAppProfile();
		expect(readFileSync(join(profile.agentDir, "models.yml"), "utf8")).toBe("providers: {}\n");
	});
	it.each([true, false])(
		"anchors explicit automation profiles without borrowing OS appData, packaged=%s",
		packaged => {
			const root = join(tmpdir(), `wisa-automation-${process.pid}-${packaged}`);
			temporary.push(root);
			vi.stubEnv("WISA_PROFILE_ROOT", root);
			electron.paths = { appData: "/foreign/appData" };
			electron.packaged = packaged;
			const paths = applyAppProfile();
			const expected = appProfilePaths(root, packaged);
			expect(paths).toEqual(expected);
			const env = agentSpawnEnv({
				HOME: "/foreign/home",
				USERPROFILE: "/foreign/home",
				Home: "/foreign/mixed-home",
				UserProfile: "/foreign/mixed-profile",
			});
			expect(env).not.toHaveProperty("Home");
			expect(env).not.toHaveProperty("UserProfile");
			expect(env).toMatchObject({
				HOME: root,
				USERPROFILE: root,
				PI_CODING_AGENT_DIR: expected.agentDir,
				PI_NATIVES_DIR: join(expected.root, "natives"),
			});
		},
	);

	it("rejects relative automation roots before writing profile paths", () => {
		vi.stubEnv("WISA_PROFILE_ROOT", "../foreign");
		electron.paths = { appData: "/foreign/appData" };
		expect(() => applyAppProfile()).toThrow("WISA_PROFILE_ROOT must be absolute");
		expect(electron.paths).toEqual({ appData: "/foreign/appData" });
	});

	it.each([true, false])(
		"uses the same isolated settings across RPC, stats and benchmarks, packaged=%s",
		async packaged => {
			const home = await mkdtemp(join(tmpdir(), "wisa-child-profile-"));
			vi.stubEnv("USERPROFILE", home);
			temporary.push(home);
			vi.stubEnv("HOME", home);
			const report = join(home, "children.jsonl");
			vi.stubEnv("WISA_FIXTURE_REPORT", report);
			vi.stubEnv("PI_CODING_AGENT_DIR", join(home, ".omp", "agent"));
			vi.stubEnv("PI_SESSION_FILE", join(home, ".omp", "parent.jsonl"));
			vi.stubEnv("OMP_PROFILE", "foreign");
			const profile = appProfilePaths(home, packaged);
			electron.paths = { appData: join(home, "appData") };
			electron.packaged = packaged;
			applyAppProfile();
			put(join(home, ".omp", "agent", "marker"), "old-sentinel");
			put(join(profile.agentDir, "marker"), packaged ? "wisa-prod" : "wisa-dev");
			const binary = join(home, "fake-omp.ts");
			put(
				binary,
				`#!/usr/bin/env bun
import { readFileSync, appendFileSync, watch } from "node:fs";
import { join } from "node:path";
const args = process.argv.slice(2);
appendFileSync(process.env.WISA_FIXTURE_REPORT!, JSON.stringify({ marker: readFileSync(join(process.env.PI_CODING_AGENT_DIR!, "marker"), "utf8"), config: process.env.PI_CONFIG_DIR, project: process.env.PI_PROJECT_CONFIG_DIR, sources: process.env.PI_CONFIG_SOURCES, natives: process.env.PI_NATIVES_DIR, session: process.env.PI_SESSION_FILE, profile: process.env.OMP_PROFILE }) + "\\n");
if (args.includes("--help")) { console.log("--no-open"); process.exit(0); }
if (args.some(arg => arg.startsWith("--mode="))) process.exit(1);
if (args[0] === "bench") { console.log('{"runs":1,"models":[],"failures":0}'); process.exit(0); }
if (args[0] === "stats") console.log("Dashboard available at: http://127.0.0.1:55129");
else console.log(JSON.stringify({ type: "ready", protocolVersion: 1, supportedProtocolVersions: [1] }));
process.stdin.resume();
watch(process.env.HOME!, () => {});
`,
			);
			const rpc = new SidecarManager({
				binaryPath: binary,
				cwd: home,
				shellEnv: async () => ({
					PI_CODING_AGENT_DIR: "/shell/foreign",
					PI_CONFIG_DIR: ".omp",
					PI_SESSION_FILE: "/shell/parent",
				}),
			});
			const stats = new StatsServerManager(binary);
			try {
				rpc.start();
				stats.start();
				await expect.poll(() => rpc.status, { timeout: 5000 }).toBe("ready");
				await expect.poll(() => stats.port, { timeout: 5000 }).toBe(55129);
				expect(
					(
						await new BenchmarkRunner().run(
							binary,
							home,
							{ models: ["local/model"], profile: "chat", runs: 1, parallel: 1 },
							process.env,
						)
					).success,
				).toBe(true);
				const children = readFileSync(report, "utf8")
					.trim()
					.split("\n")
					.map(line => JSON.parse(line));
				expect(children).toHaveLength(3);
				for (const child of children)
					expect(child).toEqual({
						marker: packaged ? "wisa-prod" : "wisa-dev",
						config: profile.configDir,
						project: ".wisa",
						sources: "native",
						natives: join(profile.agentDir, "..", "natives"),
					});
			} finally {
				rpc.dispose();
				stats.kill();
			}
		},
	);
});
