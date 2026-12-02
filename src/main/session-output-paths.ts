import { promises as fs } from "node:fs";
import path from "node:path";
import type { IpcResolvedPath } from "../shared/ipc-types";
import { agentTempDir } from "./agent-paths";
import { readSessionHeaderId } from "./session-file-header";
import { resolveWithin } from "./workspace-paths";

function temporaryLocalRoot(id: string): string | null {
	const safe = id.replace(/[^a-zA-Z0-9_.-]/g, "_");
	return safe && safe !== "." && safe !== ".." ? path.join(agentTempDir(), "omp-local", safe) : null;
}

async function realSessionDirectory(directory: string): Promise<string | null> {
	const parent = await fs.realpath(path.dirname(directory));
	const resolved = await fs.realpath(directory);
	return path.relative(path.join(parent, path.basename(directory)), resolved) === "" ? resolved : null;
}

/** Core 19 uses the same temporary root for unsaved sessions and long Windows paths. */
async function sessionLocalRoot(
	sessionFile: string | null,
	sessionId: string | null,
	platform: NodeJS.Platform,
): Promise<string | null> {
	if (sessionFile?.endsWith(".jsonl")) {
		const root = sessionFile.slice(0, -".jsonl".length);
		const local = path.resolve(root, "local");
		if (platform !== "win32" || local.length < 180) {
			const realRoot = await realSessionDirectory(root);
			return realRoot ? realSessionDirectory(path.join(realRoot, "local")) : null;
		}
		sessionId ??= await readSessionHeaderId(sessionFile);
	}
	const local = sessionId ? temporaryLocalRoot(sessionId) : null;
	if (!local) return null;
	const realParent = await realSessionDirectory(path.dirname(local));
	return realParent ? realSessionDirectory(path.join(realParent, path.basename(local))) : null;
}

function localRelativePath(target: string): string | null {
	const relative = decodeURIComponent(target.slice("local://".length));
	return relative &&
		!/[\\\x00-\x1f\x7f:?#]/.test(relative) &&
		!relative.split("/").some(part => !part || part === "." || part === "..")
		? relative
		: null;
}

async function existingFileWithin(root: string, relative: string): Promise<string | null> {
	const candidate = resolveWithin(root, relative);
	if (!candidate) return null;
	try {
		const resolved = await fs.realpath(candidate);
		if (resolved !== root && resolveWithin(root, resolved) && (await fs.stat(resolved)).isFile()) return resolved;
	} catch (error) {
		if (!missing(error)) throw error;
	}
	return null;
}

function missing(error: unknown): boolean {
	return error instanceof Error && "code" in error && (error.code === "ENOENT" || error.code === "ENOTDIR");
}

/** Read-only lookup in the calling tab's session; never accepts a renderer-supplied root. */
export async function resolveSessionOutputPath(
	target: string,
	sessionFile: string | null,
	platform: NodeJS.Platform = process.platform,
): Promise<IpcResolvedPath | null> {
	if (!sessionFile?.endsWith(".jsonl")) return null;
	try {
		const legacy = /^artifact:\/\/(\d+)$/i.exec(target);
		let file: string | null;
		if (legacy) {
			const root = await realSessionDirectory(sessionFile.slice(0, -".jsonl".length));
			if (!root) return null;
			const files = (await fs.readdir(root)).filter(name => name.startsWith(`${legacy[1]}.`));
			file = files.length === 1 ? await existingFileWithin(root, files[0]) : null;
		} else {
			if (!/^local:\/\//i.test(target)) return null;
			const relative = localRelativePath(target);
			const root = relative ? await sessionLocalRoot(sessionFile, null, platform) : null;
			file = root && relative ? await existingFileWithin(root, relative) : null;
		}
		return file ? { absolutePath: file, kind: "file" } : null;
	} catch {
		return null;
	}
}

/** Read the plan from this tab's actual Core session, without adding a turn to its transcript. */
export async function readSessionPlan(
	target: string,
	{ cwd, sessionFile, sessionId }: { cwd: string; sessionFile: string | null; sessionId: string },
	findDraft: boolean,
	platform: NodeJS.Platform = process.platform,
): Promise<{ path: string; content: string } | null> {
	try {
		if (/^local:\/\//i.test(target)) {
			const relative = localRelativePath(target);
			if (!relative) throw new Error("Invalid session plan path");
			const root = await sessionLocalRoot(sessionFile, sessionId, platform);
			if (!root) return null;
			const exact = await existingFileWithin(root, relative);
			if (exact) return { path: target, content: await fs.readFile(exact, "utf8") };
			if (!findDraft) return null;

			// Core starts with local://PLAN.md; agents may choose a titled draft instead.
			let newest: { name: string; file: string; mtime: number } | undefined;
			for (const entry of await fs.readdir(root, { withFileTypes: true })) {
				if (!entry.isFile() || !/plan\.md$/i.test(entry.name)) continue;
				const file = path.join(root, entry.name);
				try {
					const stat = await fs.lstat(file);
					if (stat.isFile() && (!newest || stat.mtimeMs > newest.mtime)) {
						newest = { name: entry.name, file, mtime: stat.mtimeMs };
					}
				} catch (error) {
					if (!missing(error)) throw error;
				}
			}
			return newest
				? { path: `local://${encodeURIComponent(newest.name)}`, content: await fs.readFile(newest.file, "utf8") }
				: null;
		}

		const candidate = resolveWithin(cwd, target);
		if (!candidate) throw new Error("Plan path escapes the workspace");
		const file = await existingFileWithin(await fs.realpath(cwd), path.relative(cwd, candidate));
		return file ? { path: file, content: await fs.readFile(file, "utf8") } : null;
	} catch (error) {
		if (missing(error)) return null;
		throw error;
	}
}
