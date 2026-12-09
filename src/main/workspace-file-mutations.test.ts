import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import type { IpcFsMutatePayload } from "../shared/ipc-types";
import { mutateWorkspaceFile } from "./workspace-file-mutations";

let temp: string;
let workspace: string;
let trashBin: string;

beforeEach(async () => {
	temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "omp-workspace-mutations-")));
	workspace = path.join(temp, "workspace");
	trashBin = path.join(temp, "trash");
	await Promise.all([fs.mkdir(workspace), fs.mkdir(trashBin)]);
});

afterEach(() => fs.rm(temp, { recursive: true, force: true }));

function mutate(payload: Omit<IpcFsMutatePayload, "tabId">, protectedRoots: readonly string[] = []) {
	return mutateWorkspaceFile(
		workspace,
		{ ...payload, tabId: "workspace-tab" },
		file => fs.rename(file, path.join(trashBin, path.basename(file))),
		protectedRoots,
	);
}

it("creates empty files at the root and in a selected directory", async () => {
	await fs.mkdir(path.join(workspace, "folder"));
	expect(await mutate({ action: "create", path: "", name: ".keep" })).toEqual({ ok: true, path: ".keep" });
	expect(await mutate({ action: "create", path: "folder", name: "new file.txt" })).toEqual({
		ok: true,
		path: "folder/new file.txt",
	});
	expect(await fs.readFile(path.join(workspace, ".keep"), "utf8")).toBe("");
	expect(await fs.readFile(path.join(workspace, "folder", "new file.txt"), "utf8")).toBe("");
});

it("never replaces an existing destination and renames within the original directory", async () => {
	const folder = path.join(workspace, "folder");
	await fs.mkdir(folder);
	const original = path.join(folder, "source.txt");
	const occupied = path.join(folder, "occupied.txt");
	await fs.writeFile(original, "source contents");
	await fs.writeFile(occupied, "keep these contents");

	expect(await mutate({ action: "create", path: "folder", name: "occupied.txt" })).toMatchObject({ ok: false });
	expect(await mutate({ action: "rename", path: "folder/source.txt", name: "occupied.txt" })).toMatchObject({
		ok: false,
	});
	expect(await fs.readFile(occupied, "utf8")).toBe("keep these contents");
	expect(await fs.readFile(original, "utf8")).toBe("source contents");

	expect(await mutate({ action: "rename", path: "folder/source.txt", name: "renamed.txt" })).toEqual({
		ok: true,
		path: "folder/renamed.txt",
	});
	expect(await fs.readFile(path.join(folder, "renamed.txt"), "utf8")).toBe("source contents");
	await expect(fs.stat(original)).rejects.toMatchObject({ code: "ENOENT" });
});

it("allows only one competing rename to claim a new name", async () => {
	await fs.writeFile(path.join(workspace, "one"), "one");
	await fs.writeFile(path.join(workspace, "two"), "two");
	const [first, second] = await Promise.all([
		mutate({ action: "rename", path: "one", name: "destination" }),
		mutate({ action: "rename", path: "two", name: "destination" }),
	]);
	expect(first.ok).not.toBe(second.ok);
	const winner = first.ok ? "one" : "two";
	const loser = first.ok ? "two" : "one";
	expect(await fs.readFile(path.join(workspace, "destination"), "utf8")).toBe(winner);
	expect(await fs.readFile(path.join(workspace, loser), "utf8")).toBe(loser);
	await expect(fs.stat(path.join(workspace, winner))).rejects.toMatchObject({ code: "ENOENT" });
});

it("rejects traversals, absolute paths, and names with path separators", async () => {
	const source = path.join(workspace, "source.txt");
	await fs.writeFile(source, "source contents");
	await fs.writeFile(path.join(temp, "outside.txt"), "outside contents");
	for (const target of ["../outside.txt", path.join(temp, "outside.txt"), "../workspace/source.txt"]) {
		expect(await mutate({ action: "trash", path: target })).toMatchObject({ ok: false });
	}
	for (const name of ["", ".", "..", "../other", "folder/other", "folder\\other", "source.txt:stream"]) {
		expect(await mutate({ action: "rename", path: "source.txt", name })).toMatchObject({ ok: false });
	}
	expect(await fs.readFile(source, "utf8")).toBe("source contents");
	expect(await fs.readFile(path.join(temp, "outside.txt"), "utf8")).toBe("outside contents");
	expect(await fs.readdir(trashBin)).toEqual([]);
});

it("rejects symlinked parents and session outputs by reference or on-disk path", async () => {
	const outside = path.join(temp, "outside");
	const outputs = path.join(workspace, "session-data");
	await Promise.all([fs.mkdir(outside), fs.mkdir(outputs)]);
	await fs.writeFile(path.join(outside, "external.txt"), "outside");
	await fs.writeFile(path.join(outputs, "report.txt"), "session data");
	const linkType = process.platform === "win32" ? "junction" : "dir";
	await fs.symlink(outside, path.join(workspace, "external"), linkType);
	await fs.symlink(outputs, path.join(workspace, "linked-output"), linkType);

	expect(await mutate({ action: "create", path: "external", name: "new.txt" })).toMatchObject({ ok: false });
	expect(await mutate({ action: "trash", path: "external/external.txt" })).toMatchObject({ ok: false });
	for (const target of ["local://report.txt", "artifact://1", "session-data/report.txt", "linked-output/report.txt"]) {
		expect(await mutate({ action: "trash", path: target }, [outputs])).toMatchObject({ ok: false });
	}
	expect(await mutate({ action: "create", path: "session-data", name: "new.txt" }, [outputs])).toMatchObject({
		ok: false,
	});
	expect(await fs.readdir(outside)).toEqual(["external.txt"]);
	expect(await fs.readdir(outputs)).toEqual(["report.txt"]);
	expect(await fs.readdir(trashBin)).toEqual([]);
});

it("moves only regular files to Trash and keeps the file if Trash rejects it", async () => {
	const source = path.join(workspace, "source.txt");
	await fs.writeFile(source, "recoverable");
	await fs.mkdir(path.join(workspace, "folder"));
	expect(await mutate({ action: "trash", path: "folder" })).toMatchObject({ ok: false });
	if (process.platform !== "win32") {
		await fs.symlink(source, path.join(workspace, "link"));
		expect(await mutate({ action: "trash", path: "link" })).toMatchObject({ ok: false });
	}
	expect(
		await mutateWorkspaceFile(
			workspace,
			{ action: "trash", path: "source.txt", tabId: "workspace-tab" },
			async () => {
				throw new Error("Trash unavailable");
			},
			[],
		),
	).toEqual({ ok: false, error: "Trash unavailable" });
	expect(await fs.readFile(source, "utf8")).toBe("recoverable");
	expect(await mutate({ action: "trash", path: "source.txt" })).toEqual({ ok: true, path: "source.txt" });
	await expect(fs.stat(source)).rejects.toMatchObject({ code: "ENOENT" });
	expect(await fs.readFile(path.join(trashBin, "source.txt"), "utf8")).toBe("recoverable");
});
