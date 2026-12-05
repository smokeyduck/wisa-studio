import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import { promisify } from "node:util";
import { beforeAll, describe, expect, it } from "vitest";
import corePin from "../../sidecar-source.json";
import { coreReleaseRoot, runCoreRegression } from "./core-release-test-utils";

const agent = "packages/coding-agent/test";
const utils = "packages/utils/test";
const natives = "packages/natives/test";
const timeout = 20_000;
const windows = process.platform === "win32";
const exec = promisify(execFile);
const env = Object.fromEntries(
	Object.entries(process.env).filter(([key]) => /^(PATH|SYSTEMROOT|WINDIR|COMSPEC|PATHEXT|LANG)$/i.test(key)),
);

function regression(summary: string, file: string, title: RegExp, passed = 1): void {
	it(summary, () => runCoreRegression(file, title, passed), timeout);
}

async function probe(script: string): Promise<unknown> {
	const home = await mkdtemp(join(tmpdir(), "wisa-core-platform-"));
	try {
		const { stdout } = await exec("bun", ["--no-env-file", "-e", script], {
			cwd: coreReleaseRoot,
			env: { ...env, HOME: home, USERPROFILE: home, NO_COLOR: "1" },
			timeout: 8_000,
			killSignal: "SIGKILL",
		});
		return JSON.parse(stdout);
	} finally {
		await rm(home, { recursive: true, force: true });
	}
}

const gitFixture = `
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { mkdir, realpath } from "node:fs/promises";
const home = await realpath(process.env.HOME);
function git(cwd, ...args) {
  const result = spawnSync("git", ["-C", cwd, ...args], { encoding: "utf8" });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr);
  return result.stdout;
}
async function repo(name) {
  const cwd = join(home, name);
  await mkdir(cwd);
  git(cwd, "init", "-q");
  git(cwd, "config", "user.name", "Fixture");
  git(cwd, "config", "user.email", "fixture@example.invalid");
  git(cwd, "config", "core.autocrlf", "false");
  return cwd;
}
`;

// Core regressions here exercise the same tools and runtimes the desktop RPC sidecar uses.
describe.skipIf(!coreReleaseRoot)("pinned Core platform and tool behavior", () => {
	beforeAll(async () => {
		if (!coreReleaseRoot || !isAbsolute(coreReleaseRoot)) throw new Error("WISA_CORE_ROOT must be absolute");
		const { stdout } = await exec("git", ["-C", coreReleaseRoot, "rev-parse", "HEAD"], { env, timeout: 5_000 });
		const pin = process.env.WISA_RELEASE_CORE_SHA ?? corePin.commit;
		if (stdout.trim() !== pin) throw new Error(`Core regressions require ${pin}, found ${stdout.trim()}`);
	});

	regression(
		"returns string IDs in the computer window listing and resolves a numeric selector",
		`${agent}/tools/computer.test.ts`,
		/caps the listing after filtering, finds a window behind the cap by id or app, and bounds ambiguity$/,
	);

	it("keeps independently staged content when a selective rename is ambiguous", async () => {
		const results = await probe(
			gitFixture +
				String.raw`
import { vcsGitDiscover } from "./packages/natives/native/index.js";
const results = [];
for (const mode of ["unique", "two-sources", "two-destinations"]) {
  const cwd = await repo(mode);
  await Bun.write(join(cwd, "old.txt"), "staged original\n");
  const sources = ["old.txt"];
  if (mode === "two-sources") {
    await Bun.write(join(cwd, "another.txt"), "staged original\n");
    sources.push("another.txt");
  }
  git(cwd, "add", ...sources);
  git(cwd, "commit", "-qm", "seed");
  git(cwd, "mv", "old.txt", "new.txt");
  if (mode === "two-sources") git(cwd, "rm", "another.txt");
  if (mode === "two-destinations") {
    await Bun.write(join(cwd, "second.txt"), "staged original\n");
    git(cwd, "add", "second.txt");
  }
  const native = vcsGitDiscover(cwd);
  const expectedHead = await native.headSha();
  const indexPath = join(cwd, ".git", "selection.index");
  await native.readTree("HEAD", indexPath);
  await Bun.write(join(cwd, "new.txt"), "selected content\n");
  const patch = git(cwd, "diff", "--no-ext-diff", "HEAD", "--", ...sources, "new.txt");
  await native.applyPatch(patch, { cached: true, indexPath });
  const { indexNotes } = await native.commitReconciled("selected", { indexPath, expectedHead, noVerify: true }, patch);
  results.push({
    indexNotes,
    committed: git(cwd, "show", "HEAD:new.txt"),
    staged: git(cwd, "show", ":new.txt"),
  });
}
console.log(JSON.stringify(results));`,
		);
		expect(results).toEqual([
			{ indexNotes: [], committed: "selected content\n", staged: "selected content\n" },
			{
				indexNotes: expect.arrayContaining([expect.stringMatching(/^new\.txt:/)]),
				committed: "selected content\n",
				staged: "staged original\n",
			},
			{
				indexNotes: expect.arrayContaining([expect.stringMatching(/^new\.txt:/)]),
				committed: "selected content\n",
				staged: "staged original\n",
			},
		]);
	});

	regression(
		"uses Parallel's GA search endpoint",
		`${agent}/tools/web-search-parallel.test.ts`,
		/uses a stored API key instead of anonymous MCP and maps public sources$/,
	);
	regression(
		"uses the new anonymous Parallel MCP host",
		`${agent}/tools/web-search-parallel.test.ts`,
		/can join the auto chain and posts only search inputs, not session metadata$/,
	);
	regression(
		"uses Parallel's GA extract endpoint to read URLs",
		`${agent}/tools/fetch-kagi-toggle.test.ts`,
		/prefers Parallel output over local HTML when configured$/,
	);

	it("tracks discarded edits and new commits, not changes exactly from Git moving HEAD", async () => {
		const result = await probe(
			gitFixture +
				String.raw`
import { TouchSession } from "./packages/natives/native/index.js";
const cwd = await repo("touch");
const file = join(cwd, "notes.txt");
const write = text => Bun.write(file, text + "\n");
const commit = async (text, label) => {
  await write(text);
  git(cwd, "add", "notes.txt");
  git(cwd, "commit", "-qm", label);
};
await commit("first", "seed");
await commit("second", "revision");
async function record(edit) {
  const tracker = await TouchSession.snapshot(file);
  await edit();
  return (await tracker.close()).map(change => [change.before.toString(), change.after.toString()]);
}
const move = await record(() => git(cwd, "switch", "-q", "--detach", "HEAD~1"));
await write("uncommitted");
const discard = await record(() => git(cwd, "restore", "notes.txt"));
const committed = await record(() => commit("third", "agent edit"));
console.log(JSON.stringify({ move, discard, committed }));`,
		);
		expect(result).toEqual({
			move: [],
			discard: [["uncommitted\n", "first\n"]],
			committed: [["first\n", "third\n"]],
		});
	});

	it("matches spaces and literal braces and explains an empty result after splitting a path", async () => {
		const result = await probe(String.raw`
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { Settings } from "./packages/coding-agent/src/config/settings.ts";
import { GlobTool } from "./packages/coding-agent/src/tools/glob.ts";
const cwd = process.env.HOME;
await mkdir(join(cwd, "folder with spaces"));
for (const name of ["folder with spaces/note.txt", "file{tag}.md", "filetag.md"]) await Bun.write(join(cwd, name), "fixture\n");
const tool = new GlobTool({ cwd, hasUI: false, getSessionFile: () => null, settings: Settings.isolated() });
const run = path => tool.execute("fixture", { path });
const [spaces, braces, empty] = await Promise.all([run("folder with spaces/*.txt"), run("**/*{tag}.md"), run("*.missing *.absent")]);
console.log(JSON.stringify({ spaces: spaces.details.files, braces: braces.details.files, empty: empty.details.files, notice: empty.content[0].text }));`);
		expect(result).toEqual({
			spaces: ["folder with spaces/note.txt"],
			braces: ["file{tag}.md"],
			empty: [],
			notice: expect.stringMatching(/split into 2 entries: `\*\.missing`, `\*\.absent`/),
		});
	});

	it.skipIf(windows)(
		"uses destination ignore rules for ShellFilesystem tracked edits",
		() =>
			runCoreRegression(
				`${agent}/commit-selective-shell.test.ts`,
				/uses the destination worktree's ignore rules for writes from the main checkout$/,
				1,
				{ tracksWorkspaceFiles: true },
			),
		timeout,
	);
	it(
		"reports only eligible eval edits in its result and journal",
		() =>
			runCoreRegression(
				`${agent}/eval/file-changes.test.ts`,
				/journals eligible repo text and skips loose datasets, credentials, artifacts and oversized rewrites$/,
				1,
				{ tracksWorkspaceFiles: true },
			),
		timeout,
	);
	it(
		"honors relocated private state when tracking workspace edits",
		() =>
			runCoreRegression(
				`${agent}/file-change-privacy.test.ts`,
				/reports project \.omp edits inside relocated worktrees without journaling sibling credentials or either session's artifacts$/,
				1,
				{ tracksWorkspaceFiles: true },
			),
		timeout,
	);

	regression(
		"installs missing runtime packages and rechecks under the install lock",
		`${utils}/runtime-install.test.ts`,
		/two concurrent callers install exactly once$|probes every listed package before trusting a partial install$/,
		2,
	);
	regression(
		"lets fastembed opt in to ORT's CUDA download rather than downloading by default",
		"packages/mnemopi/test/fastembed-runtime.test.ts",
		/skips the CUDA download unless the user asks for it$/,
	);
	it.skipIf(windows)(
		"keeps an old mapped addon until its process exits",
		() =>
			runCoreRegression(
				`${natives}/windows-staging.test.ts`,
				/keeps an older addon until the process mapping it exits$/,
				1,
				{ isolatesLinuxProcessTable: true },
			),
		timeout,
	);

	it.skipIf(windows)("uses PATH's timeout only when the built-in is disabled", async () => {
		const result = await probe(String.raw`
import { chmod } from "node:fs/promises";
import { join } from "node:path";
import { executeShell } from "./packages/natives/native/index.js";
const cwd = process.env.HOME;
const executable = join(cwd, "timeout");
await Bun.write(executable, "#!/bin/sh\nprintf '%s\\n' external-timeout\n");
await chmod(executable, 0o755);
async function run(disabled) {
  let text = "";
  const sessionEnv = { PATH: cwd, ...(disabled ? { PI_DISABLE_TIMEOUT_BUILTIN: "1" } : {}) };
  const { exitCode } = await executeShell({ command: "timeout 2 /bin/echo builtin-operand", cwd, sessionEnv, timeoutMs: 3_000 }, (error, chunk) => {
    if (error) throw error;
    text += chunk;
  });
  return { exitCode, text: text.trim() };
}
console.log(JSON.stringify([await run(false), await run(true)]));`);
		expect(result).toEqual([
			{ exitCode: 0, text: "builtin-operand" },
			{ exitCode: 0, text: "external-timeout" },
		]);
	});

	regression(
		"classifies transport failures as retryable, but not Cursor's ALPN failure",
		"packages/ai/test/error-id.test.ts",
		/classifies relayed transport code .* as transient, not an operation timeout$|classifies statusless stream-drop families as transient \+ retryable on both paths:|does not retry a TLS handshake that completed without negotiating HTTP\/2$/,
		18,
	);
	regression(
		"rejects oversized JSON without awaiting source cancellation",
		`${utils}/bounded-json.test.ts`,
		/reports (streamed|declared) JSON overflow without waiting for cancellation$/,
		2,
	);
	regression(
		"keeps no duplicate quarantine copy on a held-file failure and repairs history later",
		`${agent}/history-storage-sqlite-compat.test.ts`,
		/keeps recall working when a damaged store cannot be moved aside, and repairs it on a later write$/,
	);
	regression(
		"includes the reset minutes when placing a Devin model in cooldown",
		"packages/ai/test/devin-model-rate-limit.test.ts",
		/blocks only the refused model and keeps the login's other models usable$/,
	);

	it("uses the full hours-and-minutes retry hint in HTTP retry decisions", async () => {
		const result = await probe(`
import { extractRetryHint, fetchWithRetry } from "./packages/utils/src/fetch-retry.ts";
const body = "Your limit will reset in 9 hours 45 minutes";
let requests = 0;
const response = await fetchWithRetry("https://example.invalid", {
  maxAttempts: 2,
  maxDelayMs: 9.5 * 60 * 60_000,
  signal: AbortSignal.timeout(500),
  fetch: async () => { requests++; return new Response(body, { status: 429 }); },
});
console.log(JSON.stringify({ hint: extractRetryHint(response, body), status: response.status, requests }));`);
		expect(result).toEqual({ hint: (9 * 60 + 45) * 60_000, status: 429, requests: 1 });
	});
});
