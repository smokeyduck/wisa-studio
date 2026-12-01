import {
	cpSync,
	existsSync,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	renameSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { dirname, isAbsolute, join, relative, sep } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { appProfilePaths } from "../shared/profile-paths";

const ELECTRON_TRANSIENT: Record<string, true> = {
	Cache: true,
	"Code Cache": true,
	GPUCache: true,
	Crashpad: true,
	temp: true,
	"conversation-index.db": true,
	"conversation-index.db-wal": true,
	"conversation-index.db-shm": true,
};
// Git's administrative entries and workspace paths must keep pointing at the original directories.
const AGENT_EXCLUDED: Record<string, true> = { tmp: true, run: true, wt: true, work: true, desktop: true };
const XDG_EXCLUDED = new Set([join("xdg", "data", "omp", "wt"), join("xdg", "state", "omp", "run")]);

/** Only old Wisa namespaces qualify; the Core CLI profile is never a migration source. */
export function legacyWisaProfile(appData: string, home: string, name: string) {
	const root = join(home, name);
	return { root, userData: join(appData, name.slice(1)), agentDir: join(root, "agent") };
}

type LegacyProfile = ReturnType<typeof legacyWisaProfile>;

function directoryExists(path: string): boolean {
	try {
		if (!lstatSync(path).isDirectory()) throw new Error(`Expected a real profile directory: ${path}`);
		return true;
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
		throw error;
	}
}

function record(value: unknown): Record<string, unknown> | undefined {
	return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;
}

function stagedFile(staging: string, file: string): boolean {
	// A copied link (including a parent directory) must not let rewrites touch the source.
	const parts = relative(staging, file).split(sep);
	const name = parts.pop()!;
	let path = staging;
	for (const part of parts) {
		path = join(path, part);
		if (!lstatSync(path, { throwIfNoEntry: false })?.isDirectory()) return false;
	}
	return lstatSync(join(path, name), { throwIfNoEntry: false })?.isFile() ?? false;
}

function readRecord(staging: string, file: string): Record<string, unknown> | undefined {
	if (!stagedFile(staging, file)) return undefined;
	try {
		return record(JSON.parse(readFileSync(file, "utf8")));
	} catch (error) {
		if (error instanceof SyntaxError) return undefined;
		throw error;
	}
}

function relocatedPath(oldRoot: string, newRoot: string, staging: string, value: unknown): unknown {
	if (typeof value !== "string" || !isAbsolute(value)) return value;
	const suffix = relative(oldRoot, value);
	if (suffix === ".." || suffix.startsWith(`..${sep}`) || isAbsolute(suffix)) return value;
	return existsSync(join(staging, suffix)) ? join(newRoot, suffix) : value;
}

function relocateSessionPreferences(staging: string, file: string, relocatePath: (value: unknown) => unknown): void {
	const prefs = readRecord(staging, file);
	if (!prefs) return;
	let changed = false;
	const relocate = (value: unknown): unknown => {
		const path = relocatePath(value);
		changed ||= path !== value;
		return path;
	};
	for (const key of ["tabLayouts", "tabLayout"]) {
		const value = prefs[key];
		for (const layout of Array.isArray(value) ? value : [value]) {
			const tabs = record(layout)?.tabs;
			if (!Array.isArray(tabs)) continue;
			for (const tab of tabs) {
				const entry = record(tab);
				if (entry && "sessionPath" in entry) entry.sessionPath = relocate(entry.sessionPath);
			}
		}
	}
	const sidebar = record(prefs.sidebar);
	if (sidebar) {
		for (const key of ["pinnedSessions", "archivedSessions"]) {
			const paths = sidebar[key];
			if (Array.isArray(paths)) sidebar[key] = paths.map(relocate);
		}
		const lastUsed = record(sidebar.sessionLastUsed);
		if (lastUsed)
			sidebar.sessionLastUsed = Object.fromEntries(
				Object.entries(lastUsed).map(([key, value]) => [relocate(key), value]),
			);
	}
	if (changed) writeFileSync(file, JSON.stringify(prefs, null, "\t"));
}

function relocateSchedulerSessions(staging: string, file: string, relocate: (value: unknown) => unknown): void {
	if (!stagedFile(staging, file)) return;
	for (const suffix of ["-wal", "-shm"]) {
		const sibling = lstatSync(`${file}${suffix}`, { throwIfNoEntry: false });
		if (sibling && !sibling.isFile()) return;
	}
	const db = new DatabaseSync(file);
	try {
		try {
			if (db.prepare("SELECT value FROM meta WHERE key = 'schema'").get()?.value !== "1") return;
		} catch {
			// Preserve unsupported or unreadable ledgers; the scheduler reports them independently.
			return;
		}
		db.exec("BEGIN");
		for (const [table, key] of [
			["tasks", "$.origin.sessionPath"],
			["runs", "$.sessionPath"],
		] as const) {
			const rows = db
				.prepare(`SELECT id, json_extract(data, ?) AS path FROM ${table} WHERE json_valid(data)`)
				.all(key);
			const update = db.prepare(`UPDATE ${table} SET data = json_set(data, ?, ?) WHERE id = ?`);
			for (const row of rows) {
				const path = relocate(row.path);
				if (typeof path === "string" && path !== row.path) update.run(key, path, row.id);
			}
		}
		db.exec("COMMIT");
	} finally {
		db.close();
	}
}

/** Only the absolute path fields in the pinned Core's registries; preserve identifiers and external sources. */
function relocatePluginRegistries(staging: string, legacy: LegacyProfile, paths: ReturnType<typeof appProfilePaths>) {
	const relocate = (value: unknown) => {
		const desktop = relocatedPath(legacy.userData, paths.userData, join(staging, "desktop"), value);
		return desktop !== value ? desktop : relocatedPath(legacy.root, paths.root, staging, value);
	};
	const update = (row: Record<string, unknown> | undefined, keys: string[]): boolean => {
		if (!row) return false;
		let changed = false;
		for (const key of keys) {
			const value = relocate(row[key]);
			if (value === row[key]) continue;
			row[key] = value;
			changed = true;
		}
		return changed;
	};
	for (const config of [staging, join(staging, "xdg", "data", "omp")]) {
		const marketplacesFile = join(config, "marketplaces.json");
		const marketplaces = readRecord(staging, marketplacesFile);
		let changed = false;
		if (Array.isArray(marketplaces?.marketplaces)) {
			for (const value of marketplaces.marketplaces) {
				const row = record(value);
				const keys = row?.sourceType === "local" ? ["sourceUri", "catalogPath"] : ["catalogPath"];
				changed = update(row, keys) || changed;
			}
			if (changed) writeFileSync(marketplacesFile, JSON.stringify(marketplaces, null, "\t"));
		}
		const installedFile = join(config, "plugins", "installed_plugins.json");
		const installed = readRecord(staging, installedFile);
		const plugins = record(installed?.plugins);
		changed = false;
		if (plugins) {
			for (const entries of Object.values(plugins)) {
				if (!Array.isArray(entries)) continue;
				for (const entry of entries) changed = update(record(entry), ["installPath"]) || changed;
			}
			if (changed) writeFileSync(installedFile, JSON.stringify(installed, null, "\t"));
		}
	}
}

function publishProfile(staging: string, destination: string): boolean {
	let timer: Int32Array | undefined;
	for (let retry = 0; ; retry++) {
		if (directoryExists(destination)) return false;
		try {
			renameSync(staging, destination);
			return true;
		} catch (error) {
			if (directoryExists(destination)) return false;
			const code = (error as NodeJS.ErrnoException).code;
			if (
				process.platform !== "win32" ||
				retry === 4 ||
				(code !== "EACCES" && code !== "EPERM" && code !== "EBUSY")
			) {
				throw error;
			}
			// Windows can briefly deny a directory rename while another process holds a copied file.
			timer ??= new Int32Array(new SharedArrayBuffer(4));
			Atomics.wait(timer, 0, 0, 100 * (retry + 1));
		}
	}
}

function discardStaging(staging: string): void {
	try {
		rmSync(staging, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
	} catch (error) {
		// Staging is never the active profile. A cleanup failure must not hide the migration error.
		console.warn("Could not remove the temporary Wisa profile", staging, error);
	}
}

/** Publish the upgraded profile as one directory. The old copy stays available for rollback and absolute external links. */
export function migrateLegacyProfile(
	paths: ReturnType<typeof appProfilePaths>,
	legacy: LegacyProfile,
	lockDesktop: (desktop: string) => () => void,
): void {
	if (directoryExists(paths.root)) return;
	const hasDesktop = directoryExists(legacy.userData);
	const hasAgentRoot = directoryExists(legacy.root);
	if (hasAgentRoot) directoryExists(legacy.agentDir);
	if (!hasDesktop && !hasAgentRoot) return;
	const unlock = hasDesktop ? lockDesktop(legacy.userData) : undefined;
	try {
		// Another upgraded instance may have published the profile before we acquired the old lock.
		if (directoryExists(paths.root)) return;
		const parent = dirname(paths.root);
		mkdirSync(parent, { recursive: true, mode: 0o700 });
		const staging = mkdtempSync(join(parent, ".upgrade-"));
		try {
			const desktop = join(staging, "desktop");
			if (hasAgentRoot) {
				cpSync(legacy.root, staging, {
					recursive: true,
					verbatimSymlinks: true,
					filter: source => {
						const path = relative(legacy.root, source);
						return !Object.hasOwn(AGENT_EXCLUDED, path.split(sep, 1)[0]) && !XDG_EXCLUDED.has(path);
					},
				});
			}
			if (hasDesktop) {
				cpSync(legacy.userData, desktop, {
					recursive: true,
					verbatimSymlinks: true,
					filter: source => {
						const entry = relative(legacy.userData, source).split(sep, 1)[0];
						return !entry.startsWith("Singleton") && !Object.hasOwn(ELECTRON_TRANSIENT, entry);
					},
				});
				const oldSessions = join(legacy.agentDir, "sessions");
				const newSessions = join(paths.agentDir, "sessions");
				const stagedSessions = join(staging, "agent", "sessions");
				const relocate = (value: unknown) => relocatedPath(oldSessions, newSessions, stagedSessions, value);
				relocateSessionPreferences(staging, join(desktop, "prefs.json"), relocate);
				relocateSchedulerSessions(staging, join(desktop, "scheduler.db"), relocate);
			}
			relocatePluginRegistries(staging, legacy, paths);
			// A successful rename transfers ownership; never delete its old pathname afterward.
			if (publishProfile(staging, paths.root)) return;
		} catch (error) {
			discardStaging(staging);
			throw error;
		}
		discardStaging(staging);
	} finally {
		unlock?.();
	}
}
