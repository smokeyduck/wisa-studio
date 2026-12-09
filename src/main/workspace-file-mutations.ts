import { promises as fs, type Stats } from "node:fs";
import path from "node:path";
import type { IpcFsMutatePayload, IpcFsMutateResult } from "../shared/ipc-types";
import { isSessionOutputPath } from "../shared/session-output";
import { resolveWithin } from "./workspace-paths";

type TrashFile = (file: string) => Promise<void>;

function validBasename(name: unknown): name is string {
	if (typeof name !== "string" || !name || name === "." || name === ".." || /[\\/:\x00-\x1f]/.test(name)) {
		return false;
	}
	return (
		process.platform !== "win32" ||
		(!/[<>"|?*]|[. ]$/.test(name) &&
			!/^(?:con|conin\$|conout\$|prn|aux|nul|(?:com|lpt)[1-9\u00b9\u00b2\u00b3]) *(?:\.|$)/i.test(name))
	);
}

function hasCode(error: unknown, code: string): boolean {
	return error instanceof Error && "code" in error && error.code === code;
}

function isWithin(root: string, file: string): boolean {
	const relative = path.relative(root, file);
	return !path.isAbsolute(relative) && relative.split(path.sep, 1)[0] !== "..";
}

async function realProtectedRoot(root: string): Promise<string> {
	try {
		return await fs.realpath(root);
	} catch (error) {
		if (hasCode(error, "ENOENT") || hasCode(error, "ENOTDIR")) return path.resolve(root);
		throw error;
	}
}

function sameFile(a: Stats, b: Stats): boolean {
	return a.dev === b.dev && a.ino === b.ino;
}

/** Node's rename replaces its destination. Exclusively link the file before removing its old name. */
async function renameWithoutReplacing(source: string, destination: string, original: Stats): Promise<void> {
	await fs.link(source, destination);
	try {
		const [current, linked] = await Promise.all([fs.lstat(source), fs.lstat(destination)]);
		if (!current.isFile() || !sameFile(original, current) || !sameFile(original, linked)) {
			throw new Error("File changed during rename");
		}
		await fs.unlink(source);
	} catch (error) {
		// Remove only our new link; never touch a concurrent replacement.
		const linked = await fs.lstat(destination).catch(() => null);
		if (linked && sameFile(original, linked)) await fs.unlink(destination);
		throw error;
	}
}

export async function mutateWorkspaceFile(
	cwd: string,
	{ action, path: relative, name }: IpcFsMutatePayload,
	trash: TrashFile,
	protectedRoots: readonly string[],
): Promise<IpcFsMutateResult> {
	const fail = (error: string): IpcFsMutateResult => ({ ok: false, error });
	if (action !== "create" && action !== "rename" && action !== "trash") return fail("Invalid file action");
	if (typeof relative !== "string") return fail("Invalid workspace path");
	if (isSessionOutputPath(relative)) return fail("Session outputs are read-only");
	const prefix = process.platform === "win32" ? relative.replaceAll("\\", "/") : relative;
	if (prefix ? prefix.split("/").some(part => !validBasename(part)) : action !== "create") {
		return fail("Invalid workspace path");
	}
	const newName = action === "trash" ? "" : name;
	if (typeof newName !== "string" || (action !== "trash" && !validBasename(newName))) return fail("Invalid file name");

	try {
		const [root, protectedReal] = await Promise.all([
			fs.realpath(cwd),
			Promise.all(protectedRoots.map(realProtectedRoot)),
		]);
		const parent = action === "create" ? prefix : path.posix.dirname(prefix);
		const requestedParent = resolveWithin(root, parent);
		if (!requestedParent) return fail("Path escapes the workspace");
		const realParent = await fs.realpath(requestedParent);
		if (!isWithin(root, realParent)) return fail("Path escapes the workspace");
		if (protectedReal.some(directory => isWithin(directory, realParent))) {
			return fail("Session outputs are read-only");
		}
		if (path.relative(requestedParent, realParent) !== "") return fail("Cannot modify files through a symlink");

		if (action === "create") {
			const file = path.join(realParent, newName);
			if (protectedReal.some(directory => isWithin(directory, file))) return fail("Session outputs are read-only");
			const handle = await fs.open(file, "wx");
			await handle.close();
			return { ok: true, path: path.posix.join(parent, newName) };
		}

		const source = path.join(realParent, path.posix.basename(prefix));
		const original = await fs.lstat(source);
		if (!original.isFile()) return fail("Not a regular file");
		if (protectedReal.some(directory => isWithin(directory, source))) return fail("Session outputs are read-only");
		if (action === "trash") {
			await trash(source);
			return { ok: true, path: prefix };
		}

		const destination = path.join(realParent, newName);
		if (protectedReal.some(directory => isWithin(directory, destination)))
			return fail("Session outputs are read-only");
		if (source !== destination) await renameWithoutReplacing(source, destination, original);
		return { ok: true, path: path.posix.join(parent, newName) };
	} catch (error) {
		if (hasCode(error, "EEXIST")) return fail("A file or folder with that name already exists");
		return fail(error instanceof Error ? error.message : String(error));
	}
}
