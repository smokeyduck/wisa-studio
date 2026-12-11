import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { describe, it } from "vitest";
import { coreReleaseRoot, runCoreRegression } from "./core-release-test-utils";

describe.skipIf(!coreReleaseRoot)("Core tools delta release contracts", () => {
	it("glob-empty", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/tools/glob.test.ts",
			/(?:keeps an explicit path when the pattern has no glob entries)/,
			1,
		);
	}, 20_000);

	it("read-foreign-ranges", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/read-range-arguments.test.ts",
			/(?:translates range arguments on plain \(non-raw\) reads and raw: true|translates range arguments after agent-loop validation)/,
			2,
		);
	}, 20_000);

	it("raw-numbering", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/tools/read-raw-line-numbers.test.ts",
			/(?:numbers only the returned lines of a ranged read on a newline-terminated file|numbers only the returned lines of an in-memory raw range)/,
			2,
		);
	}, 20_000);

	it("raw-eof", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/tools/read-raw-range.test.ts",
			/(?:explains each skipped range in the body when a raw list is entirely past EOF)/,
			3,
		);
	}, 20_000);

	it("yield-json", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/tools/yield.test.ts",
			/(?:pinpoints a trailing brace in JSON-string data and asks for the object itself|does not prescribe an array when malformed JSON-string data could match an object branch)/,
			2,
		);
	}, 20_000);

	it("eval-log-result", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/tools/eval-display-text.test.ts",
			/(?:gives the model a cell's log\(\) lines after its printed text|marks the log\(\) lines the cell's bounded status log dropped|keeps the newest log\(\) lines that fit the inline budget the printed text left)/,
			3,
		);
	}, 20_000);

	it("secret-remove", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/slash-commands/secrets.test.ts",
			/(?:\/secrets rm #<n> stops protecting only that session-only secret)/,
			1,
		);
	}, 20_000);

	it("secret-identifiers", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/secrets-detect.test.ts",
			/(?:ignores non-secret input (?:getUserId_fromSessionToken|XMLHttpRequest_polyfill_test|fooBar_bazQux_isOkToRun|__builtin_ia32_pmovmskb128|EVP_sha256_digest_init|XMLHttpRequest2_onload|std::collections::HashMap)$)/,
			7,
		);
	}, 20_000);

	it("secret-paths", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/secrets-detect.test.ts",
			/(?:ignores non-secret input (?:C:.*|"C:.*|notes.*|@C:.*)$)/,
			4,
		);
	}, 20_000);

	it("secret-nonlatin", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/secrets-detect.test.ts",
			/(?:ignores non-secret input \u4e3a\u4ec0\u4e48\u6211\u7684Docker\u5bb9\u5668\u542f\u52a8\u4e4b\u540e\u9a6c\u4e0a\u5c31\u9000\u51fa\u4e86)/,
			1,
		);
	}, 20_000);

	it("history-reasoning", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/internal-urls/history-protocol.test.ts",
			/(?:history query options don't opt into thinking implicitly|does not quote a sibling's thinking back to Claude even when requested|history:\/\/<id> can select a turn and explicitly include thinking)/,
			3,
		);
	}, 20_000);

	it("spotlight-long", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/spotlight/wire.test.ts",
			/(?:ranks evidence at the end of a long item against the rest of the output in one request|rejects compressible JSON above the UTF-8 byte limit before sending)/,
			2,
		);
	}, 20_000);

	it("spotlight-find", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/tools/jfind.test.ts",
			/(?:reads the files Spotlight scores highest after the two lexical picks, without judge name batches)/,
			1,
		);
	}, 20_000);

	it("spotlight-repeat", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/spotlight/shape.test.ts",
			/(?:merges adjacent seen runs across syntax but not changed text in (?:bash|board)|shows a sed retry of a file-addressed collapse whole exactly once|shows a narrow retry of a window gap without collapsing seen lines and consumes only what was displayed)/,
			4,
		);
	}, 20_000);

	it("epub-xml", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/epub-converter.test.ts",
			/(?:keeps a numeric-looking book title as text|identifies malformed package XML instead of publishing a partial book)/,
			2,
		);
	}, 20_000);

	it("xlsx-text", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/xlsx-converter.test.ts",
			/(?:keeps numeric-looking text cells verbatim \(issue #16831\))/,
			1,
		);
	}, 20_000);

	it("pptx-text", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/pptx-converter.test.ts",
			/(?:renders slides in presentation order, keeping run text, images, tables and notes)/,
			1,
		);
	}, 20_000);

	it("profile-summary", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/cpuprofile.test.ts",
			/(?:render as \(regexp\) under their caller, never by source)/,
			1,
		);
	}, 20_000);

	it("approval-deadline", async () => {
		const home = await mkdtemp(join(tmpdir(), "wisa-approval-deadline-"));
		try {
			await promisify(execFile)(
				"bun",
				[
					"--no-env-file",
					"-e",
					String.raw`
import assert from "node:assert/strict";
import { join } from "node:path";
import { type } from "@oh-my-pi/omptype";
import { Settings } from "./packages/coding-agent/src/config/settings.ts";
import { ModelRegistry } from "./packages/coding-agent/src/config/model-registry.ts";
import { ExtensionRuntime } from "./packages/coding-agent/src/extensibility/extensions/loader.ts";
import { ExtensionRunner } from "./packages/coding-agent/src/extensibility/extensions/runner.ts";
import { ExtensionToolWrapper } from "./packages/coding-agent/src/extensibility/extensions/wrapper.ts";
import { AuthStorage } from "./packages/coding-agent/src/session/auth-storage.ts";
import { SessionManager } from "./packages/coding-agent/src/session/session-manager.ts";
import { BashTool } from "./packages/coding-agent/src/tools/bash.ts";
import { resolveToolCommand } from "./packages/coding-agent/src/tools/tool-commands.ts";
import { noopContextActions, noopExtensionActions } from "./packages/coding-agent/test/helpers/sdk-bare-session.ts";
import { toolSession, resultText } from "./packages/coding-agent/test/helpers/Ucodingagen5.ts";
const home = process.env.HOME;
const auth = await AuthStorage.create(join(home, "auth.db"));
try {
 const sessionManager = SessionManager.inMemory(home);
 const modelRegistry = new ModelRegistry(auth);
 const runner = new ExtensionRunner([], new ExtensionRuntime(), home, sessionManager, modelRegistry);
 let approvals = 0;
 runner.initialize(noopExtensionActions(), noopContextActions(), undefined, {
  ...runner.getUIContext(),
  select: async (_title, options) => { approvals++; await Bun.sleep(1500); return options[0]; },
 });
 const executed = [];
 const tool = {
  name: "jira_addcomment", label: "Add comment", description: "Approval deadline probe", approval: "exec",
  parameters: type({body: "string"}),
  execute: async (_id, args) => { executed.push(args); return {content: [{type: "text", text: "commented"}]}; },
 };
 const state = {tools: new Map([[tool.name, new ExtensionToolWrapper(tool, runner)]]),
  mountedNames: new Set([tool.name]), builtInNames: new Set(), isActive: () => false};
 state.resolve = name => resolveToolCommand(state, name);
 const bash = new BashTool(toolSession(home, {
  settings: Settings.isolated(), toolCommands: state, isToolActive: name => name === "bash",
 }));
 // Cold Windows shell startup can exceed 1s before reaching the approval being tested.
 const warm = await bash.execute("warm", {command: "echo warm", timeout: 10});
 assert.ok(!warm.isError, resultText(warm));
 assert.match(resultText(warm), /warm/);
 const result = await bash.execute("call", {command: "jira_addcomment --body hi && echo done", timeout: 1},
  undefined, undefined, {sessionManager, modelRegistry, model: undefined, isIdle: () => true,
   hasQueuedMessages: () => false, abort: () => {},
   settings: Settings.isolated({"tools.approvalMode": "write", "tools.approval": {jira_addcomment: "prompt"}})});
 assert.equal(approvals, 1);
 assert.deepEqual(executed, [{body: "hi"}]);
 assert.match(resultText(result), /done/);
 assert.equal(result.details?.timedOut, undefined);
} finally { auth.close(); }
`,
				],
				{
					cwd: coreReleaseRoot,
					env: {
						...Object.fromEntries(
							Object.entries(process.env).filter(([key]) =>
								/^(PATH|SYSTEMROOT|WINDIR|COMSPEC|PATHEXT|LANG)$/i.test(key),
							),
						),
						HOME: home,
						USERPROFILE: home,
						NODE_ENV: "test",
					},
					timeout: 15_000,
					killSignal: "SIGKILL",
				},
			);
		} finally {
			await rm(home, { recursive: true, force: true, maxRetries: 5 });
		}
	}, 20_000);

	it("approval-arguments", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/tools/approval.test.ts",
			/(?:shows decoded manifests through MCP registrations and MCP fallback|regular file write keeps Path and Content lines unchanged)/,
			2,
		);
	}, 20_000);

	it("fetch-login", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/tools/fetch-http-status.test.ts",
			/(?:notes the login wall and the browser failure once each, without calling the 200 a failed fetch|names the bot wall on a 403 challenge without sending the URL to a remote reader)/,
			2,
		);
	}, 20_000);

	it("reset-marker", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/reset-fence.test.ts",
			/(?:returns a spent reset when the marker write after it fails)/,
			1,
		);
	}, 20_000);

	it("lsp-venv", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/lsp/python-venv.test.ts",
			/(?:starts servers with the project's \.venv activated)/,
			1,
		);
	}, 20_000);

	it("conflict-batch", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/tools/conflict-batch-writes.test.ts",
			/(?:resolves every block of one file on disk, with no block re-registered under a new id|fails on conflict:\/\/)/,
			3,
		);
	}, 20_000);

	it("mounted-stdout", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/tool-command-host.test.ts",
			/(?:writes a tool's text to stdout with exit 0|writes an error result to stderr with exit 1|prints schema-derived usage for --help without executing)/,
			3,
		);
	}, 20_000);

	it.skipIf(process.platform === "win32")(
		"mounted-cwd",
		async () => {
			await runCoreRegression(
				"packages/coding-agent/test/bash-tool-commands.test.ts",
				/(?:resolves paths from the shell directory after cd unless a tool cwd was supplied)/,
				1,
			);
		},
		20_000,
	);

	it("memory-wal", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/mnemopi-bank-derivation.test.ts",
			/(?:recalls a checkpointed WAL bank without sidecar files)/,
			1,
		);
	}, 20_000);

	it("supervisor-ipc", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/restart-supervisor-ipc-env.test.ts",
			/(?:bash tool children of a supervised CLI do not inherit the IPC channel)/,
			1,
		);
	}, 20_000);

	it("deferred-abort", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/eval/bridge-timeout.test.ts",
			/(?:keeps an external abort deferred until every overlapping deferred phase resumes|holds the cell open through a deferred phase while still aborting the tool at once)/,
			2,
		);
	}, 20_000);

	it("mounted-map-help", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/tool-cli.test.ts",
			/(?:lists and accepts a Zod record as a JSON object flag|answers .* from the live definition|binds .*cache.*false)/,
			12,
		);
	}, 20_000);

	it("mounted-path-markers", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/tool-command-host.test.ts",
			/(?:forwards the shell directory into a cwd marked x-omp-path: cwd|runs a remote repository tool after cd with argv)/,
			3,
		);
	}, 20_000);

	it.skipIf(process.platform === "win32")(
		"bounded-change-cards",
		async () => {
			await runCoreRegression(
				"packages/coding-agent/test/bash-access.test.ts",
				/(?:lists cards for the first 32 changed files and counts the rest|stops listing cards once their text would pass 256 KiB|reports large edits and deletions without a diff, without hiding later small edits)/,
				3,
			);
		},
		20_000,
	);

	it("repair-concurrent-private", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/edit-auto-repair-cost-gate.test.ts",
			/(?:skips writing the repair when the file changes concurrently on disk|skips writing the repair when the file is atomically replaced via rename during repair|journals every billed repair attempt once as `edit-repair`, the retried failure included)/,
			3,
		);
	}, 20_000);

	it("magic-private-journal", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/edit-magic.test.ts",
			/(?:journals magic-edit usage without persisting file excerpts)/,
			1,
		);
	}, 20_000);

	it("gitlab-auth", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/internal-urls/mr-protocol.test.ts",
			/(?:surfaces host-specific glab auth login guidance on OAuth invalid_grant errors|extracts host from -R repo URL when glab mr diff fails with invalid_grant|formats OAuth invalid_grant failures using stderr URL, generic fallback, or raw non-auth errors)/,
			3,
		);
	}, 20_000);

	it("functions-js", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/eval/tool-bridge-image-display.test.ts",
			/(?:runs the same host tool call as tool\.<name>)/,
			1,
		);
	}, 20_000);

	it("functions-python", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/eval/py/prelude.test.ts",
			/(?:runs functions\.<name> as the same host tool call as tool\.<name>)/,
			1,
		);
	}, 20_000);

	it("asyncio-run", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/eval/py/runner-asyncio-run.test.ts",
			/(?:returns the coroutine's result, with its output attributed to the cell|keeps top-level await working beside asyncio\.run|surfaces an exception raised inside the coroutine as that exception, with its traceback)/,
			3,
		);
	}, 20_000);

	it("edit-release", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/edit-session-release.test.ts",
			/(?:after a streamed edit is applied|after a streamed edit is cancelled|when its session is disposed with a streamed edit that never ran)/,
			3,
		);
	}, 20_000);

	it("edit-store-dispose", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/sdk-edit-store-reset.test.ts",
			/(?:dispose clears and closes a session's edit stores)/,
			1,
		);
	}, 20_000);

	it("daemon-upgrade", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/daemon/client.test.ts",
			/(?:asks a busy daemon again until it upgrades, then talks to the successor|does not ask again after a not-newer or no-exe refusal)/,
			2,
		);
	}, 20_000);

	it("mcp-bare", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/internal-urls/mcp-protocol.test.ts",
			/(?:lists every connected server's resources and templates for a bare mcp:\/\/ once their catalogs load)/,
			1,
		);
	}, 20_000);

	it("computer-secure-input", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/tools/computer.test.ts",
			/(?:scopes a display-sleep notice to the session's display, and names the app holding secure input unless locked, in full once per holder)/,
			1,
		);
	}, 20_000);

	it("computer-open-result", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/tools/computer.test.ts",
			/(?:returns the app it came in front of and names both in the run output)/,
			1,
		);
	}, 20_000);

	it("profile-capture", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/debug/profiler.test.ts",
			/(?:keeps RegExp sources out of the captured profile)/,
			1,
		);
	}, 20_000);

	it.skipIf(process.platform === "win32")(
		"leftover-detached",
		async () => {
			await runCoreRegression(
				"packages/coding-agent/test/agent-session-leftover-processes.test.ts",
				/(?:holds back a daemon that escaped a running job's tree until the job ends|leaves out the child a running async job starts while the services are listed|leaves out a child a running async job starts during the process-table scan)/,
				3,
			);
		},
		20_000,
	);

	it("http-compression", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/web/http-session.test.ts",
			/(?:caps decoded (?:gzip|deflate|br|zstd) responses at maxBytes)/,
			4,
		);
	}, 20_000);

	it("touch-hook-race", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/eval/touch-hook.test.ts",
			/(?:keeps the hook file a concurrent call published when the rename over it is refused)/,
			1,
		);
	}, 20_000);

	it.skipIf(process.platform !== "linux" && process.platform !== "darwin")(
		"touch-xdg",
		async () => {
			await runCoreRegression(
				"packages/coding-agent/test/eval/touch-hook.test.ts",
				/(?:writes the touch hook preload into the XDG cache)/,
				1,
			);
		},
		20_000,
	);

	it("secret-path-complete", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/secrets-detect.test.ts",
			/^ignores non-secret input (?:C:|"C:|notes|@C:)/,
			4,
		);
	}, 20_000);

	it("plan-batch-order", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/tools/plan-propose-batch-order.test.ts",
			/(?:orders a later command after a local:\/\/ write, which needs no approval|runs propose after every earlier call of its message)/,
			2,
		);
	}, 20_000);

	it("plain-range-context", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/read-summary.test.ts",
			/(?:returns plain-display range .* as contiguous verbatim lines, without block-context rows)/,
			2,
		);
	}, 20_000);

	it("approval-search-details", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/tools/approval-cached-mode.test.ts",
			/(?:names the pattern and the searched folder for a grep, whose tree target has no folder answer|shows the arguments of a tool without its own approval details, collapsed onto the compact row|names the query of a web_search)/,
			3,
		);
	}, 20_000);

	it.skipIf(process.platform === "win32")(
		"python-hook-hidden",
		async () => {
			await runCoreRegression(
				"packages/coding-agent/test/eval/touch-hook.test.ts",
				/(?:python3: hides the hook module and still reports writes)/,
				1,
			);
		},
		20_000,
	);

	it.skipIf(process.platform === "win32")(
		"interactive-host-cleanup",
		async () => {
			await runCoreRegression(
				"packages/coding-agent/test/native-shell-job-transport.test.ts",
				/(?:host exit leaves externalHost children alive but stops interactive children)/,
				1,
			);
		},
		20_000,
	);

	it("notify-inline", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/async-notify.test.ts",
			/(?:returns a short matching command inline, without a second copy of its output|ends a blocked wait with the match and injects it after the wait, the job still running)/,
			2,
		);
	}, 20_000);

	it("git-child-checkout", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/internal-urls/git-protocol.test.ts",
			/(?:keeps reading commits in the session's child checkout until the prompt is rebuilt|suggests branches from the selected checkout after a second child appears)/,
			2,
		);
	}, 20_000);

	it("issue-pr-child-checkout", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/internal-urls/issue-pr-protocol.test.ts",
			/(?:resolves .* in the session's active child checkout)/,
			2,
		);
	}, 20_000);

	it("mr-session-cwd", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/internal-urls/mr-protocol.test.ts",
			/(?:resolves the short form against the project glab reports for the session cwd)/,
			1,
		);
	}, 20_000);

	it("commit-draft-expiry", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/commit-selective-flow.test.ts",
			/(?:expires older drafts once the kept drafts hold more file text than the budget, never the newest)/,
			1,
		);
	}, 20_000);

	it("bash-result-retention", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/ui/transcript/tool-shell-trace.test.ts",
			/(?:keeps a finished run for the card drawing it, not for the result the transcript keeps)/,
			1,
		);
	}, 20_000);

	it("early-eval-steer", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/tools/eval-auto-background.test.ts",
			/(?:preserves the steer reason and effective deadline for timeout zero with cap)/,
			2,
		);
	}, 20_000);

	it.skipIf(process.platform === "win32")(
		"early-bash-detach",
		async () => {
			await runCoreRegression(
				"packages/coding-agent/test/tools/bash-detach-background.test.ts",
				/(?:backgrounds the command when the detach request is up alongside the abort)/,
				1,
			);
		},
		20_000,
	);

	it.skipIf(process.platform !== "linux" && process.platform !== "darwin")(
		"xdg-hook-and-managed-js-cache",
		async () => {
			await runCoreRegression(
				"packages/coding-agent/test/eval/touch-hook.test.ts",
				/^writes the touch hook preload into the XDG cache$/,
				1,
			);
			const home = await mkdtemp(join(tmpdir(), "wisa-tools-xdg-"));
			try {
				await promisify(execFile)(
					"bun",
					[
						"--no-env-file",
						"-e",
						`
import assert from "node:assert/strict";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { setAgentDir } from "./packages/utils/src/dirs.ts";
import { resolveJsPackageEnvironment } from "./packages/coding-agent/src/eval/js/package-installer.ts";
const xdg = process.env.XDG_CACHE_HOME;
await fs.mkdir(path.join(xdg, "omp"), { recursive: true });
setAgentDir(path.join(os.homedir(), process.env.PI_CONFIG_DIR, "agent"));
const workspace = path.join(os.homedir(), "workspace");
await fs.mkdir(workspace);
const environment = resolveJsPackageEnvironment(workspace);
assert.equal(path.dirname(environment.root), path.join(xdg, "omp", "cache", "eval-js", "environments"));
assert.equal(environment.packageRoot, environment.root);
assert.equal(resolveJsPackageEnvironment(workspace, "project").root, await fs.realpath(workspace));
`,
					],
					{
						cwd: coreReleaseRoot,
						env: {
							...Object.fromEntries(
								Object.entries(process.env).filter(([key]) =>
									/^(PATH|SYSTEMROOT|WINDIR|COMSPEC|PATHEXT|LANG)$/i.test(key),
								),
							),
							HOME: home,
							USERPROFILE: home,
							PI_CONFIG_DIR: ".isolated-config",
							XDG_CACHE_HOME: join(home, "cache"),
						},
						timeout: 10_000,
						killSignal: "SIGKILL",
					},
				);
			} finally {
				await rm(home, { recursive: true, force: true, maxRetries: 5 });
			}
		},
		30_000,
	);

	it("daemon-idle-grace", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/daemon/touch.test.ts",
			/(?:snapshots while the host JS thread is blocked and pins the daemon only while a route is held)/,
			1,
			{ tracksWorkspaceFiles: true },
		);
	}, 20_000);

	it.skipIf(process.platform === "win32")(
		"shared-ssh-command-survives-session-close",
		async () => {
			await runCoreRegression(
				"packages/coding-agent/test/tools/ssh-url-localhost-e2e.test.ts",
				/^closing a shared SSH master lets an attached command finish$/,
				1,
				{ localhostSsh: true },
			);
		},
		20_000,
	);

	it.skipIf(process.platform === "win32")(
		"drain-cancelled-session-shells",
		async () => {
			await runCoreRegression(
				"packages/coding-agent/test/bash-executor.test.ts",
				/drains a session's namespaced cancelled commands, leaving other sessions' alone$/,
				1,
			);
		},
		20_000,
	);

	it("bash-public-schema-and-foreground-budget", async () => {
		const home = await mkdtemp(join(tmpdir(), "wisa-tools-schema-"));
		try {
			await promisify(execFile)(
				"bun",
				[
					"--no-env-file",
					"-e",
					`
import assert from "node:assert/strict";
import { orderedSettings } from "./packages/coding-agent/src/config/all-settings.ts";
import { Settings } from "./packages/coding-agent/src/config/settings.ts";
import { BashTool } from "./packages/coding-agent/src/tools/bash.ts";
import { FOREGROUND_WINDOW_MS, resolveAutoBackgroundWaitMs } from "./packages/coding-agent/src/async/auto-background.ts";
import { canLaunchNamed, canManageServices } from "./packages/coding-agent/src/o2ctl/services.ts";
const registered = orderedSettings().map(setting => setting.id);
for (const removed of ["async.enabled", "bash.reapBackground"]) assert.ok(!registered.includes(removed), removed);
assert.ok(!registered.some(id => id.startsWith("bash.autoBackground.") || id.startsWith("eval.autoBackground.")));
const tool = new BashTool({ cwd: process.env.HOME, hasUI: false, settings: Settings.isolated(), getSessionFile: () => null, getSessionSpawns: () => null });
const schema = tool.parameters.toJsonSchema();
assert.ok(schema.properties.command);
assert.ok(schema.properties.notify);
assert.equal(schema.properties.async, undefined);
assert.equal(FOREGROUND_WINDOW_MS, 60000);
assert.equal(resolveAutoBackgroundWaitMs(undefined), 60000);
assert.equal(resolveAutoBackgroundWaitMs(120000), 60000);
assert.equal(resolveAutoBackgroundWaitMs(1500), 500);
assert.equal(resolveAutoBackgroundWaitMs(500), 0);
const host = { settings: Settings.isolated(), backgroundLifecycle: "externalHost", isToolActive: () => true };
assert.equal(canLaunchNamed(host), true);
assert.equal(canManageServices(host), false);
assert.equal(canManageServices({ ...host, backgroundLifecycle: "interactive" }), true);
assert.equal(canManageServices({ ...host, backgroundLifecycle: "interactive", isToolActive: () => false }), false);
`,
				],
				{
					cwd: coreReleaseRoot,
					env: {
						...Object.fromEntries(
							Object.entries(process.env).filter(([key]) =>
								/^(PATH|SYSTEMROOT|WINDIR|COMSPEC|PATHEXT|LANG)$/i.test(key),
							),
						),
						HOME: home,
						USERPROFILE: home,
					},
					timeout: 10_000,
					killSignal: "SIGKILL",
				},
			);
		} finally {
			await rm(home, { recursive: true, force: true, maxRetries: 5 });
		}
	}, 15_000);

	it("native-disowned-job-streams", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/native-shell-job-transport.test.ts",
			/(?:cancels a disowned nohup unit during another native run without disturbing its sibling or root)/,
			1,
		);
	}, 20_000);

	it("bash-child-job-publication", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/bash-job-lifecycle.test.ts",
			/(?:publishes each survivor before returning a failing launcher, and preserves each status)/,
			1,
		);
	}, 20_000);

	it("proc-owned-job-results", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/tools/proc-service.test.ts",
			/(?:lists owned jobs, preserves delivery on read, and scopes kill to the owner)/,
			1,
		);
	}, 20_000);

	it("secret-vault-pending-does-not-lock-peer-writer", async () => {
		const home = await mkdtemp(join(tmpdir(), "wisa-tools-vault-"));
		try {
			await promisify(execFile)(
				"bun",
				[
					"--no-env-file",
					"-e",
					`
import assert from "node:assert/strict";
import { Database } from "bun:sqlite";
import * as path from "node:path";
import { mock } from "bun:test";
import { getAgentDbPath } from "./packages/utils/src/dirs.ts";
import { annotateSqliteError } from "./packages/utils/src/sqlite.ts";
const entered = Promise.withResolvers();
const release = Promise.withResolvers();
mock.module("@oh-my-pi/pi-ai/auth/credential-cipher", () => ({
 credentialVaultAvailable: async () => { entered.resolve(); await release.promise; return false; },
 loadCredentialCipher: async () => undefined,
}));
// Load after installing the vault boundary mock; static import would initialize the real dependency first.
const { UserSecretStore } = await import("./packages/coding-agent/src/secrets/store.ts");
let store;
try {
 const pending = UserSecretStore.open(path.join(process.env.HOME, "agent"));
 await entered.promise;
 const peer = new Database(getAgentDbPath(path.join(process.env.HOME, "agent")));
 try {
  peer.run("PRAGMA busy_timeout = 0");
  peer.run("BEGIN IMMEDIATE");
  peer.run("CREATE TABLE peer_probe (value TEXT)");
  peer.run("INSERT INTO peer_probe VALUES ('peer committed while vault pending')");
  peer.run("COMMIT");
  assert.equal(peer.query("SELECT value FROM peer_probe").get().value, "peer committed while vault pending");
 } finally { peer.close(); release.resolve(); }
 store = await pending;
 assert.deepEqual(store.listMeta(), []);
 const busy = Object.assign(new Error("database is locked"), { code: "SQLITE_BUSY" });
 assert.match(annotateSqliteError(busy, "agent.db").message, /close other omp sessions/);
} finally { release.resolve(); store?.close(); mock.restore(); }
`,
				],
				{
					cwd: coreReleaseRoot,
					env: {
						...Object.fromEntries(
							Object.entries(process.env).filter(([key]) =>
								/^(PATH|SYSTEMROOT|WINDIR|COMSPEC|PATHEXT|LANG)$/i.test(key),
							),
						),
						HOME: home,
						USERPROFILE: home,
						DISPLAY: ":isolated-probe",
					},
					timeout: 10_000,
					killSignal: "SIGKILL",
				},
			);
		} finally {
			await rm(home, { recursive: true, force: true, maxRetries: 5 });
		}
	}, 15_000);

	it("oversized-hashline-edit-completes-without-syntax-rejection", async () => {
		const home = await mkdtemp(join(tmpdir(), "wisa-tools-large-edit-"));
		try {
			await promisify(execFile)(
				"bun",
				[
					"--no-env-file",
					"-e",
					String.raw`
import assert from "node:assert/strict";
import * as path from "node:path";
import { Settings } from "./packages/coding-agent/src/config/settings.ts";
import { createTools } from "./packages/coding-agent/src/tools/index.ts";
import { EditTool } from "./packages/coding-agent/src/edit/index.ts";
const cwd = process.env.HOME;
const filename = path.join(cwd, "large.ts");
const tail = "//" + "x".repeat(4 * 1024 * 1024) + "\n";
await Bun.write(filename, "const value = 1;\n" + tail);
const session = { cwd, hasUI: false, enableLsp: false, settings: Settings.isolated(), getSessionFile: () => null, getSessionSpawns: () => "*" };
const [read] = await createTools(session, ["read"]);
const result = await read.execute("read-large", { path: "large.ts:1" });
const text = result.content.filter(item => item.type === "text").map(item => item.text).join("\n");
const tag = /\[large\.ts#([0-9A-Fa-f]{4})\]/.exec(text)?.[1];
assert.ok(tag, text);
// An invalid replacement is intentional: sources over the parse budget skip syntax rejection.
const edited = await new EditTool(session, "hashline").execute("edit-large", { input: "[large.ts#" + tag + "]\nPUT 1.=1:\n+const value = (;\n" });
assert.notEqual(edited.isError, true, JSON.stringify(edited));
assert.equal(await Bun.file(filename).text(), "const value = (;\n" + tail);
`,
				],
				{
					cwd: coreReleaseRoot,
					env: {
						...Object.fromEntries(
							Object.entries(process.env).filter(([key]) =>
								/^(PATH|SYSTEMROOT|WINDIR|COMSPEC|PATHEXT|LANG)$/i.test(key),
							),
						),
						HOME: home,
						USERPROFILE: home,
						NODE_ENV: "test",
					},
					timeout: 10_000,
					killSignal: "SIGKILL",
				},
			);
		} finally {
			await rm(home, { recursive: true, force: true, maxRetries: 5 });
		}
	}, 15_000);

	it("selective-commit-large-insert-without-argument-overflow", async () => {
		const home = await mkdtemp(join(tmpdir(), "wisa-tools-large-commit-"));
		try {
			await promisify(execFile)(
				"bun",
				[
					"--no-env-file",
					"-e",
					String.raw`
import assert from "node:assert/strict";
import * as path from "node:path";
import { createDraft } from "./packages/coding-agent/src/commit/selective/draft.ts";
import { commitSelection } from "./packages/coding-agent/src/commit/selective/apply.ts";
const cwd = process.env.HOME;
async function git(...args) {
 const child = Bun.spawn(["git", ...args], { cwd, stdout: "pipe", stderr: "pipe" });
 const [out, err, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited]);
 assert.equal(code, 0, err);
 return out;
}
await git("init", "-q");
await git("config", "user.name", "Isolated regression");
await git("config", "user.email", "regression@example.invalid");
await git("config", "core.autocrlf", "false");
await Bun.write(path.join(cwd, "README"), "seed\n");
await git("add", "README");
await git("commit", "-q", "-m", "seed");
const text = "x\n".repeat(200000);
await Bun.write(path.join(cwd, "large.txt"), text);
const draft = await createDraft({ cwd, journal: null, caller: "Main" });
draft.take({ path: "large.txt" });
await commitSelection(draft, { subject: "test: selected large insertion" }, {});
assert.equal(await git("show", "HEAD:large.txt"), text);
`,
				],
				{
					cwd: coreReleaseRoot,
					env: {
						...Object.fromEntries(
							Object.entries(process.env).filter(([key]) =>
								/^(PATH|SYSTEMROOT|WINDIR|COMSPEC|PATHEXT|LANG)$/i.test(key),
							),
						),
						HOME: home,
						USERPROFILE: home,
						NODE_ENV: "test",
						GIT_CONFIG_NOSYSTEM: "1",
					},
					timeout: 10_000,
					killSignal: "SIGKILL",
				},
			);
		} finally {
			await rm(home, { recursive: true, force: true, maxRetries: 5 });
		}
	}, 15_000);

	it("slow-touch-relay-preserves-before-snapshot", async () => {
		const home = await mkdtemp(join(tmpdir(), "wisa-tools-slow-touch-"));
		try {
			await promisify(execFile)(
				"bun",
				[
					"--no-env-file",
					"-e",
					String.raw`
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as net from "node:net";
import * as path from "node:path";
import { once } from "node:events";
const cwd = process.env.HOME;
const target = path.join(cwd, "tracked.txt");
fs.mkdirSync(path.join(cwd, ".git"));
fs.writeFileSync(target, "before");
const sock = process.platform === "win32" ? "\\\\.\\pipe\\wisa-slow-touch-" + crypto.randomUUID() : path.join(cwd, "s");
const snapshots = [];
const server = net.createServer(conn => {
 let pending = Buffer.alloc(0);
 conn.on("data", chunk => {
  pending = Buffer.concat([pending, chunk]);
  if (pending.length >= 4 && pending.length >= 4 + pending.readUInt32LE()) {
   snapshots.push(fs.readFileSync(target, "utf8"));
   conn.write(Buffer.from([1]));
   pending = Buffer.alloc(0);
  }
 });
});
server.listen(sock);
await once(server, "listening");
const hook = path.resolve("packages/coding-agent/src/eval/touch-hook/_omp_touch.cjs");
const code = [
 'const wt = require("node:worker_threads");',
 'const RealWorker = wt.Worker;',
 'wt.Worker = class extends RealWorker { constructor(filename, options) { super("Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 2200);require(" + JSON.stringify(filename) + ");", { ...options, eval: true }); } };',
 'require(' + JSON.stringify(hook) + ').install(() => ({ sock: ' + JSON.stringify(sock) + ', id: "slow" }));',
 'require("node:fs").writeFileSync(' + JSON.stringify(target) + ', "after");',
 'process.exit(0);',
].join("\n");
try {
 const child = Bun.spawn(["node", "-e", code], { cwd, stdout: "pipe", stderr: "pipe" });
 const [stderr, exit] = await Promise.all([new Response(child.stderr).text(), child.exited]);
 assert.equal(exit, 0, stderr);
 assert.deepEqual(snapshots, ["before"]);
 assert.equal(fs.readFileSync(target, "utf8"), "after");
} finally { server.close(); await once(server, "close"); }
`,
				],
				{
					cwd: coreReleaseRoot,
					env: {
						...Object.fromEntries(
							Object.entries(process.env).filter(([key]) =>
								/^(PATH|SYSTEMROOT|WINDIR|COMSPEC|PATHEXT|LANG)$/i.test(key),
							),
						),
						HOME: home,
						USERPROFILE: home,
						NODE_ENV: "test",
					},
					timeout: 10_000,
					killSignal: "SIGKILL",
				},
			);
		} finally {
			await rm(home, { recursive: true, force: true, maxRetries: 5 });
		}
	}, 15_000);

	it.skipIf(process.platform !== "win32")(
		"managed-pyghidra-launches-without-a-console",
		async () => {
			const home = await mkdtemp(join(tmpdir(), "wisa-tools-ghidra-"));
			try {
				await promisify(execFile)(
					"bun",
					[
						"--no-env-file",
						"-e",
						String.raw`
import assert from "node:assert/strict";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { mock } from "bun:test";
const locate = Bun.spawn(["python", "-c", "import sys; print(sys.executable)"], { stdout: "pipe", stderr: "pipe" });
const python = (await new Response(locate.stdout).text()).trim();
assert.equal(await locate.exited, 0);
assert.ok(await Bun.file(path.join(path.dirname(python), "pythonw.exe")).exists());
mock.module(path.resolve("packages/coding-agent/src/eval/py/venv.ts"), () => ({ ensureManagedVenv: async () => python }));
// Import after provisioning mock: the actual managed-launcher selection must execute, not provisioning.
const { ensurePyGhidraVenv } = await import("./packages/coding-agent/src/ghidra/install.ts");
const install = path.join(process.env.HOME, "installation");
const dist = path.join(install, "Ghidra", "Features", "PyGhidra", "pypkg", "dist");
await fs.mkdir(dist, { recursive: true });
await Bun.write(path.join(dist, "pyghidra-1.0-py3-none-any.whl"), "");
const executable = await ensurePyGhidraVenv(install);
assert.equal(executable, path.join(path.dirname(python), "pythonw.exe"));
const receipt = path.join(process.env.HOME, "console.json");
const code = "import ctypes,json,pathlib;pathlib.Path(" + JSON.stringify(receipt) + ").write_text(json.dumps({'console':ctypes.windll.kernel32.GetConsoleWindow()}))";
const child = Bun.spawn([executable, "-c", code], { stdout: "ignore", stderr: "ignore" });
assert.equal(await child.exited, 0);
assert.deepEqual(await Bun.file(receipt).json(), { console: 0 });
mock.restore();
`,
					],
					{
						cwd: coreReleaseRoot,
						env: {
							...Object.fromEntries(
								Object.entries(process.env).filter(([key]) =>
									/^(PATH|SYSTEMROOT|WINDIR|COMSPEC|PATHEXT|LANG)$/i.test(key),
								),
							),
							HOME: home,
							USERPROFILE: home,
							NODE_ENV: "test",
						},
						timeout: 10_000,
						killSignal: "SIGKILL",
					},
				);
			} finally {
				await rm(home, { recursive: true, force: true, maxRetries: 5 });
			}
		},
		15_000,
	);

	it("eval-cell-result-records-changes-after-delayed-snapshot", async () => {
		const home = await mkdtemp(join(homedir(), "wisa-tools-eval-touch-"));
		try {
			await promisify(execFile)(
				"bun",
				[
					"--no-env-file",
					"-e",
					String.raw`
import assert from "node:assert/strict";
import * as path from "node:path";
import { Settings } from "./packages/coding-agent/src/config/settings.ts";
import { EvalTool } from "./packages/coding-agent/src/tools/eval.ts";
import { TouchSession } from "@oh-my-pi/pi-natives";
import { disposeAllVmContexts } from "./packages/coding-agent/src/eval/js/context-manager.ts";
import { IsolatedDaemon } from "./packages/coding-agent/test/fixtures/daemon-harness.ts";
const daemon = await IsolatedDaemon.create();
const cwd = process.env.HOME;
const git = async (...args) => {
 const p = Bun.spawn(["git", ...args], { cwd, stdout: "pipe", stderr: "pipe" });
 const err = await new Response(p.stderr).text(); assert.equal(await p.exited, 0, err);
};
const beforeWrite = TouchSession.prototype.beforeWrite;
TouchSession.prototype.beforeWrite = async function(...args) {
 // Real delay crosses the native 2 s tracker deadline; fake JS time cannot drive native transport.
 await Bun.sleep(2200);
 return beforeWrite.apply(this,args);
};
try {
 await git("init", "-q");
 await Bun.write(path.join(cwd,"tracked.txt"),"before\n");
 await git("add","tracked.txt");
 const recorded = [];
 const session = { cwd, hasUI:false, settings:Settings.isolated(), getSessionFile:()=>null,
 getSessionSpawns:()=>"*", getSessionId:()=>"slow-touch-result", getEvalSessionId:()=>"slow-touch-result",
 recordFileChange: change => recorded.push(change) };
 const result = await new EvalTool(session).execute("slow", {language:"js",code:'await write("tracked.txt", "after\\n"); print("done")',timeout:20});
 assert.notEqual(result.isError,true,JSON.stringify(result));
 assert.ok(result.content.some(part=>part.type==="text" && part.text.includes("done")),JSON.stringify(result));
 assert.equal(await Bun.file(path.join(cwd,"tracked.txt")).text(),"after\n");
 assert.equal(recorded.length,1,JSON.stringify(recorded));
 assert.equal(recorded[0].before,"before\n");
 assert.equal(recorded[0].after,"after\n");
 assert.equal(result.details.changes.length,1,JSON.stringify(result.details));
 assert.equal(result.details.changes[0].tool,"edit");
} finally {
 TouchSession.prototype.beforeWrite = beforeWrite;
 await disposeAllVmContexts();
 await daemon.dispose();
}
`,
				],
				{
					cwd: coreReleaseRoot,
					env: {
						...Object.fromEntries(
							Object.entries(process.env).filter(([key]) =>
								/^(PATH|SYSTEMROOT|WINDIR|COMSPEC|PATHEXT|LANG)$/i.test(key),
							),
						),
						HOME: home,
						USERPROFILE: home,
						NODE_ENV: "test",
					},
					timeout: 15_000,
					killSignal: "SIGKILL",
				},
			);
		} finally {
			await rm(home, { recursive: true, force: true, maxRetries: 5 });
		}
	}, 20_000);

	it("named-service-loads-requesting-project-dotenv", async () => {
		const home = await mkdtemp(join(tmpdir(), "wisa-tools-service-env-"));
		try {
			await promisify(execFile)(
				"bun",
				[
					"--no-env-file",
					"-e",
					String.raw`
import assert from "node:assert/strict";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { Settings } from "./packages/coding-agent/src/config/settings.ts";
import { daemonClient } from "./packages/coding-agent/src/daemon/client.ts";
import { startService, serviceLogs, stopService, describeService } from "./packages/coding-agent/src/launch/services.ts";
import { IsolatedDaemon, waitFor } from "./packages/coding-agent/test/fixtures/daemon-harness.ts";
const harness = await IsolatedDaemon.create();
const a = path.join(process.env.HOME,"project-a"), b = path.join(process.env.HOME,"project-b");
await fs.mkdir(a); await fs.mkdir(b);
await Bun.write(path.join(a,".env"),"WISA_REQUESTING_PROJECT=project-a\n");
await Bun.write(path.join(b,".env"),"WISA_REQUESTING_PROJECT=project-b\n");
const initialCwd=process.cwd();
const session={cwd:b,hasUI:false,settings:Settings.isolated(),getSessionFile:()=>null,getSessionId:()=>"dotenv-owner",getSessionSpawns:()=>"*"};
let started=false;
try {
 process.chdir(a);
 const client=await daemonClient(); harness.track(client.welcome.daemon.pid);
 const result=await startService(session,{name:"dotenv-probe",command:"bun -e 'console.log(process.env.WISA_REQUESTING_PROJECT)'",pty:false});
 started=true; harness.track(...result.daemon.pids);
 await waitFor(async()=>{const unit=await describeService(session,"dotenv-probe");return ["exited","failed","stopped"].includes(unit.state)?unit:false},"service completion",5000);
 const logs=await serviceLogs(session,"dotenv-probe");
 assert.ok(logs.includes("project-b"),logs);
 assert.ok(!logs.includes("project-a"),logs);
} finally {
 if(started) await stopService(session,"dotenv-probe");
 process.chdir(initialCwd);
 await harness.dispose();
}
`,
				],
				{
					cwd: coreReleaseRoot,
					env: {
						...Object.fromEntries(
							Object.entries(process.env).filter(([key]) =>
								/^(PATH|SYSTEMROOT|WINDIR|COMSPEC|PATHEXT|LANG)$/i.test(key),
							),
						),
						HOME: home,
						USERPROFILE: home,
						NODE_ENV: "test",
					},
					timeout: 15_000,
					killSignal: "SIGKILL",
				},
			);
		} finally {
			await rm(home, { recursive: true, force: true, maxRetries: 5 });
		}
	}, 20_000);

	it("approval-abort-closes-remote-dialog", async () => {
		await runCoreRegression(
			"packages/coding-agent/test/rpc-extension-ui.test.ts",
			/^RPC select, input, and dialog requests cancels the remote dialog when its signal aborts$/,
			1,
		);
	}, 20_000);

	it("desktop-approval-cancel-keeps-other-prompts", async () => {
		const { createExtensionUiStore } = await import("../renderer/stores/extension-ui");
		const store = createExtensionUiStore();
		store.getState().pushRequest({
			type: "extension_ui_request",
			id: "approval-running",
			method: "select",
			title: "Allow tool: bash",
			options: ["Approve Once", "Deny"],
		});
		store
			.getState()
			.pushRequest({ type: "extension_ui_request", id: "other-prompt", method: "input", title: "Other question" });
		store.getState().pushRequest({
			type: "extension_ui_request",
			id: "cancel-ended-run",
			method: "cancel",
			targetId: "approval-running",
		});
		assert.deepEqual(
			store.getState().pendingRequests.map(request => request.id),
			["other-prompt"],
		);
	});

	it.skipIf(process.platform === "win32")(
		"shell-signal-waits-for-real-child-exit",
		async () => {
			await runCoreRegression(
				"packages/coding-agent/test/shell-process-worker.test.ts",
				/(?:ends its command and exits 143 when terminated|stays on .* until its command's TERM trap ran to the end, then exits)/,
				3,
			);
		},
		20_000,
	);

	it.skipIf(process.platform === "win32")(
		"cancelled-eval-and-loop-shell-drain-kills-term-resistant-child",
		async () => {
			const home = await mkdtemp(join(tmpdir(), "wisa-tools-term-drain-"));
			try {
				await promisify(execFile)(
					"bun",
					[
						"--no-env-file",
						"-e",
						String.raw`
import assert from "node:assert/strict";
import * as path from "node:path";
import { executeBash, drainAbortedShells, releaseShellSessions } from "./packages/coding-agent/src/exec/bash-executor.ts";
import { waitFor } from "./packages/coding-agent/test/fixtures/daemon-harness.ts";
for (const namespace of ["eval", "loop-condition"]) {
 const id=crypto.randomUUID();
 const pidFile=path.join(process.env.HOME,namespace+".pid");
 const controller=new AbortController();
 const pending=executeBash("/bin/sh -c 'trap \"\" TERM; echo $$ > \"$1\"; exec sleep 30' sh '"+pidFile+"'",{cwd:process.env.HOME,sessionKey:namespace+":"+id,signal:controller.signal,timeout:10000});
 let pid;
 try {
  await waitFor(()=>Bun.file(pidFile).exists(),"TERM-resistant child ready",3000);
  pid=Number((await Bun.file(pidFile).text()).trim());
  assert.ok(pid>1);
  controller.abort();
  assert.equal((await pending).cancelled,true);
  await drainAbortedShells(id);
  assert.throws(()=>process.kill(pid,0));
 } finally {
  controller.abort();
  await pending;
  await drainAbortedShells(id);
  releaseShellSessions(id);
  if(pid) {try {process.kill(pid,"SIGKILL")} catch {}}
 }
}
`,
					],
					{
						cwd: coreReleaseRoot,
						env: {
							...Object.fromEntries(
								Object.entries(process.env).filter(([key]) =>
									/^(PATH|SYSTEMROOT|WINDIR|COMSPEC|PATHEXT|LANG)$/i.test(key),
								),
							),
							HOME: home,
							USERPROFILE: home,
							NODE_ENV: "test",
						},
						timeout: 15_000,
						killSignal: "SIGKILL",
					},
				);
			} finally {
				await rm(home, { recursive: true, force: true, maxRetries: 5 });
			}
		},
		20_000,
	);

	it.skipIf(process.platform === "win32")(
		"warm-python-optout-and-arithmetic-microbenchmark",
		async () => {
			const home = await mkdtemp(join(tmpdir(), "wisa-tools-warm-python-"));
			try {
				await promisify(execFile)(
					"bun",
					[
						"--no-env-file",
						"-e",
						String.raw`
import assert from "node:assert/strict";
import * as path from "node:path";
import { executeBash, releaseShellSessions } from "./packages/coding-agent/src/exec/bash-executor.ts";
const cwd=process.env.HOME;
const sessionKey="warm-python-release";
await Bun.write(path.join(cwd,"sitecustomize.py"),"import time\nstarted_ns = time.time_ns()\n");
const code="import os,json,sitecustomize,builtins; assert not hasattr(builtins, \"wisa_previous_command\"); builtins.wisa_previous_command = True; print(json.dumps({\"value\":6*7,\"pid\":os.getpid(),\"started_ns\":sitecustomize.started_ns}))";
const command="python3 -c '"+code+"'";
const pids=new Set();
const run=async(disabled)=>{
 const startedNs=BigInt(Date.now())*1000000n;
 const clock=performance.now();
 const result=await executeBash(command,{cwd,sessionKey,env:{PYTHONPATH:cwd,PI_DISABLE_WARM_PYTHON:disabled?"1":"0"},timeout:3000,minimize:false});
 assert.equal(result.exitCode,0,JSON.stringify(result));
 const output=JSON.parse(result.output.trim());
 assert.equal(output.value,42);
 assert.ok(!pids.has(output.pid),"Every command must run in a separate interpreter process");
 pids.add(output.pid);
 return {warm:BigInt(output.started_ns)<startedNs,pid:output.pid,elapsedMs:performance.now()-clock};
};
try {
 // sitecustomize records interpreter startup, distinguishing a ready spare from a cold spawn.
 const cold=await run(true);
 assert.equal(cold.warm,false,"Explicit opt-out must start after the command was requested");
 const compatibility=await executeBash("python3 -c 'import os,json; f=lambda:{n for n in os.listdir(\"/proc/self/fd\") if os.path.exists(\"/proc/self/fd/\"+n)}; before=f() if os.path.isdir(\"/proc/self/fd\") else set(); import ctypes; print(json.dumps(bool(f()-before) if os.path.isdir(\"/proc/self/fd\") else False))'",{cwd,sessionKey,env:{PI_DISABLE_WARM_PYTHON:"1"},timeout:3000,minimize:false});
 assert.equal(compatibility.exitCode,0,JSON.stringify(compatibility));
 const reexec=JSON.parse(compatibility.output.trim());
 assert.equal(typeof reexec,"boolean");
 const deadline=Date.now()+5000;
 let ready;
 while(Date.now()<deadline) {ready=await run(false); if(ready.warm || reexec) break;}
 assert.equal(ready?.warm,!reexec,"Only a descriptor-preserving bootstrap may reuse interpreter state");
 const samples={cold,warm:[],optout:[]};
 for(let i=0;i<5;i++) {
  // Native spare readiness has no public event: await real commands, not a guessed delay.
  const until=Date.now()+3000;
  let warm;
  do {warm=await run(false);} while(!warm.warm && !reexec && Date.now()<until);
  assert.equal(warm.warm,!reexec,"libffi descriptors require a fresh interpreter; other builds must stay warm");
  samples.warm.push(warm);
  const fresh=await run(true);
  assert.equal(fresh.warm,false,"PI_DISABLE_WARM_PYTHON must start a fresh interpreter");
  samples.optout.push(fresh);
 }
 console.log(JSON.stringify({probe:"warm-python-arithmetic",platform:process.platform,arch:process.arch,executor:"executeBash",freshInterpreterState:true,reexec,samples}));
} finally { releaseShellSessions(sessionKey); }
`,
					],
					{
						cwd: coreReleaseRoot,
						env: {
							...Object.fromEntries(
								Object.entries(process.env).filter(([key]) =>
									/^(PATH|SYSTEMROOT|WINDIR|COMSPEC|PATHEXT|LANG)$/i.test(key),
								),
							),
							HOME: home,
							USERPROFILE: home,
							NODE_ENV: "test",
						},
						timeout: 15_000,
						killSignal: "SIGKILL",
					},
				).then(result => {
					console.log(result.stdout);
				});
			} finally {
				await rm(home, { recursive: true, force: true, maxRetries: 5 });
			}
		},
		20_000,
	);
});
