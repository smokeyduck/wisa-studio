/**
 * Contracts for the Work workspace. Its whole value is that it is NOT a
 * project, and the agent can only know that if the folder says so: the seed
 * file is what keeps a Work session from hunting for a repo and a test suite
 * that were never meant to exist there. A user's own edits must survive.
 */
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { configureAgentProfile } from "./agent-paths";
import { ensureDefaultWorkspace } from "./default-workspace";

const tempDirs: string[] = [];

async function tempAgentDir(): Promise<string> {
	const dir = await fs.mkdtemp(path.join(os.tmpdir(), "omp-work-"));
	tempDirs.push(dir);
	configureAgentProfile(path.join(dir, "agent"));
	return dir;
}

afterEach(() => {
	vi.unstubAllEnvs();
});

afterAll(async () => {
	await Promise.all(tempDirs.splice(0).map(dir => fs.rm(dir, { recursive: true, force: true })));
});

describe("ensureDefaultWorkspace", () => {
	it("creates the workspace beside the agent dir and seeds AGENTS.md", async () => {
		const dir = await tempAgentDir();
		const cwd = ensureDefaultWorkspace();
		expect(cwd).toBe(path.join(dir, "work"));
		const seeded = await fs.readFile(path.join(cwd, "AGENTS.md"), "utf8");
		// Work's starting folder neither limits reads nor substitutes search for browser control.
		expect(seeded).toContain("not a repository or a file-access boundary");
		expect(seeded).toContain("choose the project folder before starting");
		expect(seeded).toContain("absolute paths, including outside this folder");
		expect(seeded).toContain('`browser_use` and start with `{ "action": "tools" }`');
	});

	it("never overwrites an AGENTS.md the user wrote", async () => {
		const dir = await tempAgentDir();
		const cwd = path.join(dir, "work");
		await fs.mkdir(cwd, { recursive: true });
		await fs.writeFile(path.join(cwd, "AGENTS.md"), "my own rules\n");
		expect(ensureDefaultWorkspace()).toBe(cwd);
		expect(await fs.readFile(path.join(cwd, "AGENTS.md"), "utf8")).toBe("my own rules\n");
	});

	it("refreshes the stock instructions from an existing Work profile", async () => {
		const dir = await tempAgentDir();
		const cwd = path.join(dir, "work");
		await fs.mkdir(cwd, { recursive: true });
		const agentsMd = path.join(cwd, "AGENTS.md");
		await fs.writeFile(
			agentsMd,
			`# Work workspace

This folder is WISA STUDIO's own workspace for Work sessions, not a project.

- There is no repository here and nothing to clone: do not look for git history,
  a build, tests or a lint setup, and do not try to create them.
- Do the task itself - drafting, planning, research, writing, analysis. If file
  writing is available and necessary, keep the results here; otherwise answer
  in the conversation.
- A request that needs a codebase (reading, changing or running someone's
  project) belongs in a Code session with that project's folder open. Say so
  instead of working around it.

Files you create here persist; the folder is yours.
`,
		);
		ensureDefaultWorkspace();
		expect(await fs.readFile(agentsMd, "utf8")).toContain("not a repository or a file-access boundary");
	});

	it("is idempotent", async () => {
		await tempAgentDir();
		const first = ensureDefaultWorkspace();
		const seeded = await fs.readFile(path.join(first, "AGENTS.md"), "utf8");
		expect(ensureDefaultWorkspace()).toBe(first);
		expect(await fs.readFile(path.join(first, "AGENTS.md"), "utf8")).toBe(seeded);
	});
});
