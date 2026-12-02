import { accessSync, constants, statSync } from "node:fs";
import { join } from "node:path";

/** Filename of the bundled omp sidecar on this platform. */
export function bundledOmpFilename(): string {
	return process.platform === "win32" ? "omp.exe" : "omp";
}

export function isUsableBundledOmp(candidate: string): boolean {
	try {
		const info = statSync(candidate);
		if (!info.isFile() || info.size === 0) return false;
		accessSync(candidate, process.platform === "win32" ? constants.R_OK : constants.X_OK);
		return true;
	} catch {
		return false;
	}
}

/** Resolve a bundled sidecar path, accepting a Windows .exe suffix when needed. */
export function resolveOmpCandidate(...parts: string[]): string | null {
	const candidate = join(...parts);
	if (isUsableBundledOmp(candidate)) return candidate;
	if (process.platform === "win32" && !candidate.toLowerCase().endsWith(".exe")) {
		const withExe = `${candidate}.exe`;
		if (isUsableBundledOmp(withExe)) return withExe;
	}
	return null;
}

/** Packaged WISA runs only its shipped sidecar; dev overrides must support profile isolation. */
export function resolveBundledOmp(
	packaged: boolean,
	resourcesPath: string | undefined,
	appPath: string,
): string | null {
	const name = bundledOmpFilename();
	if (packaged) return resourcesPath ? resolveOmpCandidate(resourcesPath, name) : null;
	const override = process.env.OMP_BUNDLED_OMP;
	if (override && isUsableBundledOmp(override)) return override;
	if (resourcesPath) {
		const bundled = resolveOmpCandidate(resourcesPath, name);
		if (bundled) return bundled;
	}
	for (const start of [appPath, process.cwd()]) {
		let dir = start;
		for (let i = 0; i < 8; i++) {
			const direct = resolveOmpCandidate(dir, "resources", name);
			if (direct) return direct;
			const nested = resolveOmpCandidate(dir, "packages", "gui", "resources", name);
			if (nested) return nested;
			const parent = join(dir, "..");
			if (parent === dir) break;
			dir = parent;
		}
	}
	return null;
}
