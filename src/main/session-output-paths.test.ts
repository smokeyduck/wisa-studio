import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { agentConfigDir, agentDir, agentTempDir, configureAgentProfile } from "./agent-paths";
import { readSessionPlan, resolveSessionOutputPath } from "./session-output-paths";

let dir: string;
let session: string;
const originalAgentDir = agentDir();
const originalConfigDir = agentConfigDir();
beforeEach(async () => {
	dir = await fs.mkdtemp(path.join(os.tmpdir(), "omp-output-test-"));
	session = path.join(dir, "active.jsonl");
	configureAgentProfile(path.join(dir, "profile", "agent"));
	await fs.mkdir(path.join(dir, "active/local/nested"), { recursive: true });
	await fs.writeFile(path.join(dir, "active/local/0.log"), "current");
	await fs.writeFile(path.join(dir, "active/local/nested/A B.md"), "plan");
	await fs.writeFile(path.join(dir, "active/42.bash.log"), "historical");
});
afterEach(async () => {
	configureAgentProfile(originalAgentDir, originalConfigDir);
	await fs.rm(dir, { recursive: true, force: true });
});

describe("session output references", () => {
	it("resolves current spills, nested encoded names and historical artifacts", async () => {
		for (const [uri, relative] of [
			["local://0.log", "local/0.log"],
			["local://nested/A%20B.md", "local/nested/A B.md"],
			["artifact://42", "42.bash.log"],
		]) {
			expect(await resolveSessionOutputPath(uri, session)).toEqual({
				absolutePath: await fs.realpath(path.join(dir, "active", relative)),
				kind: "file",
			});
		}
	});
	it("matches Core's shortened Windows root using the owning session header", async () => {
		const longDirectory = path.join(dir, "a".repeat(170));
		await fs.mkdir(longDirectory);
		const longSession = path.join(longDirectory, "session.jsonl");
		const id = "short-root-session";
		const local = path.join(agentTempDir(), "omp-local", id);
		await fs.mkdir(local, { recursive: true });
		await fs.writeFile(longSession, `${JSON.stringify({ type: "session", id })}\n`);
		await fs.writeFile(path.join(local, "0.log"), "output");
		const plan = { path: "local://launch-plan.md", content: "# Windows launch plan" };
		await fs.writeFile(path.join(local, "launch-plan.md"), plan.content);
		expect(await resolveSessionOutputPath("local://0.log", longSession, "win32")).toEqual({
			absolutePath: await fs.realpath(path.join(local, "0.log")),
			kind: "file",
		});
		const scope = { cwd: dir, sessionId: id, sessionFile: longSession };
		expect(await readSessionPlan("local://PLAN.md", scope, true, "win32")).toEqual(plan);
		expect(await readSessionPlan("local://PLAN.md", scope, false, "win32")).toBeNull();
		expect(await readSessionPlan(plan.path, scope, false, "win32")).toEqual(plan);
	});

	it("requires the owning session and never falls back to another session", async () => {
		expect(await resolveSessionOutputPath("local://0.log", null)).toBeNull();
		expect(await resolveSessionOutputPath("local://0.log", path.join(dir, "other.jsonl"))).toBeNull();
		expect(await resolveSessionOutputPath("artifact://0", session)).toBeNull();
	});
	it.each([
		"local://../42.bash.log",
		"local://%2e%2e/42.bash.log",
		"local://nested/%2Fetc/passwd",
		"local://nested%5c..%5c0.log",
		"local:///0.log",
		"local://0.log?x",
		"local://0.log#x",
		"local://%00",
		"local://%invalid",
		"artifact://42/../0",
		"artifact://42.bash.log",
		"local://nested",
	])("rejects unsafe or non-file reference %s", async uri => {
		expect(await resolveSessionOutputPath(uri, session)).toBeNull();
	});
	it("rejects symlinks outside the local root, legacy links and redirected session roots", async () => {
		await fs.symlink(path.join(dir, "active/42.bash.log"), path.join(dir, "active/local/escape.log"));
		expect(await resolveSessionOutputPath("local://escape.log", session)).toBeNull();
		await fs.writeFile(path.join(dir, "secret.log"), "secret");
		await fs.symlink(path.join(dir, "secret.log"), path.join(dir, "active/99.bash.log"));
		expect(await resolveSessionOutputPath("artifact://99", session)).toBeNull();
		await fs.symlink(
			path.join(dir, "active"),
			path.join(dir, "redirect"),
			process.platform === "win32" ? "junction" : "dir",
		);
		expect(await resolveSessionOutputPath("local://0.log", path.join(dir, "redirect.jsonl"))).toBeNull();
	});
});

describe("session plans", () => {
	it("reads a draft from an unsaved session without consulting other sessions", async () => {
		const local = path.join(agentTempDir(), "omp-local", "unsaved");
		await fs.mkdir(local, { recursive: true });
		await fs.writeFile(path.join(local, "PLAN.md"), "# Unsaved plan");
		const scope = { cwd: dir, sessionId: "unsaved", sessionFile: null };
		expect(await readSessionPlan("local://PLAN.md", scope, false)).toEqual({
			path: "local://PLAN.md",
			content: "# Unsaved plan",
		});
		expect(await readSessionPlan("local://PLAN.md", { ...scope, sessionId: "another" }, true)).toBeNull();
	});

	it("does not follow plan links outside the session or project", async () => {
		const outside = path.join(dir, "active", "42.bash.log");
		const cwd = path.join(dir, "project");
		await fs.mkdir(cwd);
		await fs.symlink(outside, path.join(cwd, "linked-plan.md"));
		await fs.symlink(outside, path.join(dir, "active", "local", "linked-plan.md"));
		const scope = { cwd, sessionId: "active", sessionFile: session };
		expect(await readSessionPlan("linked-plan.md", scope, false)).toBeNull();
		expect(await readSessionPlan("local://linked-plan.md", scope, true)).toBeNull();
		await expect(readSessionPlan("local://%2e%2e/42.bash.log", scope, false)).rejects.toThrow(
			"Invalid session plan path",
		);
	});
});
