import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";
import { coreReleaseRoot, runCoreRegression, stopFixtureDaemon } from "./core-release-test-utils";

const coding = "packages/coding-agent/test/";

async function runRpcTreeRegression(selector: RegExp): Promise<void> {
	const home = await mkdtemp(join(tmpdir(), "wisa-rpc-tree-"));
	const env = Object.fromEntries(
		Object.entries(process.env).filter(
			([key]) => !/^(OMP_|PI_|WISA_|ELECTRON_RUN_AS_NODE$|NODE_OPTIONS$|BUN_OPTIONS$)/i.test(key),
		),
	);
	Object.assign(env, {
		HOME: home,
		USERPROFILE: home,
		NO_COLOR: "1",
		OMP_DAEMON_DIR: join(home, "daemon"),
		PI_TEST_SESSION_OWNERS_DIR: join(home, "owners"),
		XDG_CONFIG_HOME: join(home, "config"),
		XDG_DATA_HOME: join(home, "data"),
		XDG_CACHE_HOME: join(home, "cache"),
	});
	try {
		const root = coreReleaseRoot!.replaceAll("\\", "/");
		const source = await readFile(join(root, coding, "rpc-fork.test.ts"), "utf8");
		// Keep the upstream cases and real RPC fixture; avoid the all-features barrel import
		// in a fresh source runtime, and preserve Windows' normal process environment.
		const fixture = source
			.replace(
				'from "@oh-my-pi/pi-coding-agent"',
				`from "${root}/packages/coding-agent/src/session/session-loader.ts"`,
			)
			.replace(/"@oh-my-pi\/pi-agent-core"/g, JSON.stringify(`${root}/packages/agent/src/index.ts`))
			.replace(/"@oh-my-pi\/pi-coding-agent\/([^"]+)"/g, (_match, module) =>
				JSON.stringify(`${root}/packages/coding-agent/src/${module}.ts`),
			)
			.replace('"@oh-my-pi/pi-utils"', JSON.stringify(`${root}/packages/utils/src/index.ts`))
			.replace('"./helpers/rejection"', JSON.stringify(`${root}/${coding}helpers/rejection.ts`))
			.replace(
				'path.join(import.meta.dir, "fixtures", "fork-rpc-agent.ts")',
				JSON.stringify(`${root}/${coding}fixtures/fork-rpc-agent.ts`),
			);
		expect(fixture).not.toContain('from "@oh-my-pi/pi-coding-agent"');
		const testPath = join(home, "rpc-tree.test.ts");
		await writeFile(testPath, fixture);
		const { stdout, stderr } = await promisify(execFile)(
			"bun",
			["--no-env-file", "test", testPath, "-t", selector.source],
			{
				cwd: coreReleaseRoot,
				env,
				timeout: 15_000,
				killSignal: "SIGKILL",
			},
		);
		expect(`${stdout}\n${stderr}`).toMatch(/^\s*1 pass\s*$/m);
	} finally {
		try {
			await stopFixtureDaemon(coreReleaseRoot!, env);
		} finally {
			await rm(home, { recursive: true, force: true, maxRetries: 5 });
		}
	}
}

describe.skipIf(!coreReleaseRoot)("extension agent wait consumer", () => {
	it("waits for an extension-owned agent and returns its actual result", async () => {
		const home = await mkdtemp(join(tmpdir(), "wisa-extension-wait-"));
		const script = `
			import { createAgentSession } from "./packages/coding-agent/src/sdk.ts";
			import { ModelRegistry } from "./packages/coding-agent/src/config/model-registry.ts";
			import { Settings } from "./packages/coding-agent/src/config/settings.ts";
			import { SessionManager } from "./packages/coding-agent/src/session/session-manager.ts";
			import { AgentRegistry } from "./packages/coding-agent/src/registry/agent-registry.ts";
			import { WaitTool } from "./packages/coding-agent/src/tools/wait.ts";
			import { createInMemoryAuthStorage } from "./packages/coding-agent/test/helpers/agent-session-setup.ts";
			import { bareSessionOptions } from "./packages/coding-agent/test/helpers/sdk-bare-session.ts";
			const root = process.env.WISA_FIXTURE_ROOT;
			const auth = createInMemoryAuthStorage();
			let ctx;
			const settings = Settings.isolated({ "git.childRepoDiscovery": false, "launch.enabled": false });
			const { session } = await createAgentSession({ ...bareSessionOptions(), cwd: root, agentDir: root, authStorage: auth, modelRegistry: new ModelRegistry(auth), settings, sessionManager: SessionManager.create(root, root), extensions: [pi => pi.on("before_agent_start", (_event, context) => { ctx = context; })], rules: [], toolNames: ["read"], workspaceTree: { rootPath: root, rendered: "", truncated: false, totalLines: 0, agentsMdFiles: [] } });
			try {
				await session.extensionRunner.emitBeforeAgentStart("hi", undefined, []);
				const gate = Promise.withResolvers();
				const { id } = await ctx.startAgent({ name: "ExternalReviewer", task: "Review externally" }, () => gate.promise);
				const ref = AgentRegistry.global().get(id);
				if (ref.session !== null || ref.status !== "running") throw new Error("Not an external running agent");
				let settled = false;
				const waiting = new WaitTool({ cwd: root, settings, agentRegistry: AgentRegistry.global(), asyncJobManager: session.asyncJobManager, getAgentId: () => "Main" }).execute("external-wait", {}).then(result => { settled = true; return result; });
			const tick = Promise.withResolvers(); setImmediate(tick.resolve); await tick.promise;
				if (settled) throw new Error("Wait returned before the extension completed");
				gate.resolve("External review passed");
				const result = await waiting;
				if (!result.details.jobs.some(job => job.status === "completed" && job.resultText.includes("External review passed"))) throw new Error("Wait lost external result: " + JSON.stringify(result));
				console.log("external-agent-wait-completed");
			} finally { await session.dispose(); auth.close(); }
		`;
		try {
			const { stdout } = await promisify(execFile)("bun", ["--no-env-file", "-e", script], {
				cwd: coreReleaseRoot,
				env: { ...process.env, WISA_FIXTURE_ROOT: home },
				timeout: 15_000,
			});
			expect(stdout).toContain("external-agent-wait-completed");
		} finally {
			await rm(home, { recursive: true, force: true, maxRetries: 5 });
		}
	}, 20_000);
});

describe.skipIf(!coreReleaseRoot)("typed empty-final wake receipt", () => {
	it("completes a typed wake with no yield or final prose instead of offering retry", async () => {
		const script = `
			import { fakeSession, taskAgent } from "./packages/coding-agent/test/helpers/ucodingagen9.ts";
			import { attachIrcWakeTurnMonitor } from "./packages/coding-agent/src/task/executor.ts";
			import { AgentRegistry } from "./packages/coding-agent/src/registry/agent-registry.ts";
			import { AsyncJobManager } from "./packages/coding-agent/src/async/job-manager.ts";
			import { SessionObserverRegistry } from "./packages/coding-agent/src/task/session-observer-registry.ts";
			import { EventBus } from "./packages/coding-agent/src/utils/event-bus.ts";
			import { WaitTool } from "./packages/coding-agent/src/tools/wait.ts";
			import { Settings } from "./packages/coding-agent/src/config/settings.ts";
			const jobs = new AsyncJobManager({});
			let observer;
			const fake = fakeSession({ extra: { asyncJobManager: jobs, setIrcWakeTurnObserver: fn => { observer = fn; }, trackIrcReply: () => {}, getAsyncJobSnapshot: () => ({ running: [], recent: [] }) } });
			const bus = new EventBus();
			const roster = new SessionObserverRegistry(); roster.subscribeToEventBus(bus, bus);
			AgentRegistry.global().register({ id: "typed-child", displayName: "typed-child", kind: "sub", parentId: "Main", session: fake.session, status: "idle" });
			attachIrcWakeTurnMonitor(fake.session, { id: "typed-child", agent: taskAgent, eventBus: bus });
			const finish = observer([{ role: "user", content: "continue", attribution: "user", timestamp: Date.now() }]);
			if (!finish) throw new Error("Typed prompt was not observed");
			const waiting = new WaitTool({ cwd: process.cwd(), settings: Settings.isolated({ "launch.enabled": false }), agentRegistry: AgentRegistry.global(), asyncJobManager: jobs, getAgentId: () => "Main" }).execute("typed-wait", {});
			await finish(undefined);
			const result = await waiting;
			if ((result.details?.jobs ?? []).some(job => job.status === "failed") || roster.getSession("typed-child")?.status !== "completed") throw new Error("Empty typed wake incorrectly failed");
			roster.dispose(); await jobs.waitForAll();
			console.log("typed-empty-final-completed");
		`;
		const { stdout } = await promisify(execFile)("bun", ["--no-env-file", "-e", script], {
			cwd: coreReleaseRoot,
			timeout: 15_000,
		});
		expect(stdout).toContain("typed-empty-final-completed");
	}, 20_000);
});

describe.skipIf(!coreReleaseRoot)("candidate model snapcompact fit boundary", () => {
	it(
		"rejects the text-reading retry candidate when its rebuilt archive does not fit",
		() =>
			runCoreRegression(
				`${coding}context-fits-model.test.ts`,
				/counts the snapcompact archive behind a remote compaction as the text a reader of text in place of frames gets/,
				1,
			),
		20_000,
	);
});

describe.skipIf(!coreReleaseRoot)("rewind notice landing", () => {
	it(
		"keeps a completion notice as the selected leaf without turning it into a draft",
		() =>
			runCoreRegression(
				`${coding}agent-session-tree-landing.test.ts`,
				/keeps a picked notice on the branch without drafting its text/,
				1,
			),
		20_000,
	);
});

describe.skipIf(!coreReleaseRoot)("repository lookup startup deadline", () => {
	it("starts the SDK despite a stuck lookup without repeating that lookup on rebuild", async () => {
		const home = await mkdtemp(join(tmpdir(), "wisa-repo-deadline-"));
		const script = `
			import { mock } from "bun:test";
			let calls = 0;
			const repoModule = await import("./packages/coding-agent/src/utils/active-repo-context.ts");
			mock.module("./packages/coding-agent/src/utils/active-repo-context.ts", () => ({ ...repoModule, resolveActiveRepoContext: () => { calls++; return new Promise(() => {}); } }));
			// Load SDK after mock registration to exercise its module-bound lookup seam in an isolated subprocess.
			const { createAgentSession } = await import("./packages/coding-agent/src/sdk.ts");
			const { Settings } = await import("./packages/coding-agent/src/config/settings.ts");
			const { ModelRegistry } = await import("./packages/coding-agent/src/config/model-registry.ts");
			const { SessionManager } = await import("./packages/coding-agent/src/session/session-manager.ts");
			const { getBundledModel } = await import("./packages/catalog/src/models.ts");
			const { createInMemoryAuthStorage } = await import("./packages/coding-agent/test/helpers/agent-session-setup.ts");
			const { bareSessionOptions } = await import("./packages/coding-agent/test/helpers/sdk-bare-session.ts");
			const auth = createInMemoryAuthStorage();
			const root = process.env.WISA_FIXTURE_ROOT;
			const started = performance.now();
			const { session } = await createAgentSession({ ...bareSessionOptions(), cwd: root, agentDir: root, modelRegistry: new ModelRegistry(auth), sessionManager: SessionManager.inMemory(root), settings: Settings.isolated({ "git.childRepoDiscovery": true }), model: getBundledModel("openai", "gpt-4o-mini"), rules: [], workspaceTree: { rootPath: root, rendered: "", truncated: false, totalLines: 0, agentsMdFiles: [] } });
			const elapsed = performance.now() - started;
			if (calls !== 1 || elapsed < 4900 || elapsed > 8000) throw new Error("Deadline mismatch: " + JSON.stringify({ calls, elapsed }));
			const rebuild = performance.now();
			await session.reloadSkills();
			if (calls !== 1 || performance.now() - rebuild > 1000) throw new Error("Rebuild repeated a stuck lookup");
			await session.dispose(); auth.close();
			console.log("repo-deadline-ms=" + elapsed);
		`;
		try {
			const { stdout } = await promisify(execFile)("bun", ["--no-env-file", "-e", script], {
				cwd: coreReleaseRoot,
				env: { ...process.env, WISA_FIXTURE_ROOT: home },
				timeout: 15_000,
			});
			expect(stdout).toContain("repo-deadline-ms=");
		} finally {
			await rm(home, { recursive: true, force: true, maxRetries: 5 });
		}
	}, 20_000);
});

describe.skipIf(!coreReleaseRoot)("bounded Windows history reopen", () => {
	it("reopens a scaled long journal and retains its tail within two seconds", async () => {
		const home = await mkdtemp(join(tmpdir(), "wisa-history-reopen-"));
		const script = `
			import { writeFile } from "node:fs/promises";
			import { join } from "node:path";
			import { SessionManager } from "./packages/coding-agent/src/session/session-manager.ts";
			const root = process.env.WISA_FIXTURE_ROOT;
			const file = join(root, "journal.jsonl");
			const stamp = new Date().toISOString();
			const entries = [{ type: "session", version: 3, id: "scaled-reopen", timestamp: stamp, cwd: root }];
			for (let index = 0; index < 6000; index++) entries.push({ type: "message", id: "entry-" + index, parentId: index ? "entry-" + (index - 1) : null, timestamp: stamp, message: { role: "user", content: [{ type: "text", text: index === 5999 ? "tail-marker" : "history-" + "x".repeat(2048) }], timestamp: index } });
			await writeFile(file, entries.map(entry => JSON.stringify(entry)).join("\\n") + "\\n");
			const started = performance.now();
			const session = await SessionManager.open(file, root);
			const branch = session.getBranch();
			const elapsed = performance.now() - started;
			if (branch.length !== 6000 || !JSON.stringify(branch.at(-1)).includes("tail-marker")) throw new Error("Reopened history lost its tail");
			if (elapsed > 2000) throw new Error("Reopen exceeded 2000ms: " + elapsed);
			session.releaseRetainedEntries();
			console.log("history-reopen-ms=" + elapsed);
		`;
		try {
			const { stdout } = await promisify(execFile)("bun", ["--no-env-file", "-e", script], {
				cwd: coreReleaseRoot,
				env: { ...process.env, WISA_FIXTURE_ROOT: home },
				timeout: 15_000,
			});
			expect(stdout).toContain("history-reopen-ms=");
		} finally {
			await rm(home, { recursive: true, force: true, maxRetries: 5 });
		}
	}, 20_000);
});

describe.skipIf(!coreReleaseRoot)("memory storage stays off the main thread", () => {
	it(
		"keeps scoped Mnemopi SQLite flows in its store worker",
		() =>
			runCoreRegression(
				`${coding}mnemopi-loop-phase-coverage.test.ts`,
				/runs no SQLite on the main thread across scoped session memory flows/,
				1,
			),
		20_000,
	);
});

describe.skipIf(!coreReleaseRoot)("scratch-directory repository discovery budget", () => {
	it("skips child-repository adoption in a large scratch directory within a bounded time", async () => {
		const home = await mkdtemp(join(tmpdir(), "wisa-scratch-discovery-"));
		const script = `
			import { mkdir, writeFile } from "node:fs/promises";
			import { join } from "node:path";
			import { resolveActiveRepoContext, resolveActiveRepoContextSync } from "./packages/coding-agent/src/utils/active-repo-context.ts";
			const root = process.env.WISA_FIXTURE_ROOT;
			await Promise.all(Array.from({ length: 4097 }, (_, index) => writeFile(join(root, "entry-" + index), "")));
			await mkdir(join(root, "only-repository", ".git"), { recursive: true });
			await writeFile(join(root, "only-repository", ".git", "HEAD"), "ref: refs/heads/main\\n");
			const started = performance.now();
			const asyncResult = await resolveActiveRepoContext(root);
			const syncResult = resolveActiveRepoContextSync(root);
			const elapsed = performance.now() - started;
			if (asyncResult !== null || syncResult !== null) throw new Error("Scratch directory adopted a child repository");
			if (elapsed > 1500) throw new Error("Scratch discovery exceeded 1500ms: " + elapsed);
			console.log("scratch-discovery-ms=" + elapsed);
		`;
		try {
			const { stdout } = await promisify(execFile)("bun", ["--no-env-file", "-e", script], {
				cwd: coreReleaseRoot,
				env: { ...process.env, WISA_FIXTURE_ROOT: home },
				timeout: 15_000,
			});
			expect(stdout).toContain("scratch-discovery-ms=");
		} finally {
			await rm(home, { recursive: true, force: true, maxRetries: 5 });
		}
	}, 20_000);
});

describe.skipIf(!coreReleaseRoot)("background quota retry beside speculative handoff", () => {
	it(
		"falls back after Codex quota without waiting for an in-flight handoff",
		() =>
			runCoreRegression(
				`${coding}agent-session-retry-fallback.test.ts`,
				/retries a Codex quota failure on a background result without waiting for speculative handoff/,
				1,
			),
		20_000,
	);
});

describe.skipIf(!coreReleaseRoot)("prewalk planning tool lifetime", () => {
	it(
		"temporarily offers todo for planning even when disabled until new session",
		() =>
			runCoreRegression(
				`${coding}sdk-tool-activation.test.ts`,
				/adds todo for a prewalk's plan nudge while todo.enabled is off, and \/new drops it/,
				1,
			),
		20_000,
	);
});

describe.skipIf(!coreReleaseRoot)("terminal yield respects earlier writes", () => {
	it(
		"finishes the real write before delivering the terminal yield",
		() =>
			runCoreRegression(
				`${coding}tools/yield-batch-order.test.ts`,
				/settles the write .*only the first terminal yield is delivered/,
				2,
			),
		20_000,
	);
});

describe.skipIf(!coreReleaseRoot)("workflow notice public rendering API", () => {
	it("never recommends an unavailable todo tool", async () => {
		const script = `
			import { renderWorkflowNotice } from "./packages/coding-agent/src/modes/magic-keywords.ts";
			const notice = renderWorkflowNotice({ tools: ["task", "eval"], scoutAvailable: false, evalTools: true, py: true, js: false, freshAgents: false, perCallModel: false });
			if (!notice.includes("workpool")) throw new Error("Workflow notice missing");
			if (/\\btodo\\b/i.test(notice)) throw new Error("Recommends unavailable todo: " + notice);
			console.log("workflow-without-todo");
		`;
		const { stdout } = await promisify(execFile)("bun", ["--no-env-file", "-e", script], {
			cwd: coreReleaseRoot,
			timeout: 10_000,
		});
		expect(stdout).toContain("workflow-without-todo");
	}, 15_000);
});

describe.skipIf(!coreReleaseRoot)("active snapcompact reader rescue pricing", () => {
	it(
		"rebuilds the active text-reading archive with text-priced recovery headroom",
		() =>
			runCoreRegression(
				`${coding}agent-session-snapcompact-frame-dead-end.test.ts`,
				/rebuilds a reader of the archive's text at the text each frame holds/,
				1,
			),
		20_000,
	);
});

describe.skipIf(!coreReleaseRoot)("tangent assignment and publication", () => {
	it(
		"does not seed an assignment that cannot be completed and publishes the actual report",
		() =>
			runCoreRegression(
				`${coding}modes/controllers/tan-command-controller.test.ts`,
				/seeds no uncloseable assignment todo when the tan lacks the todo tool|publishes its final report as the output agent:\/\/ serves/,
				2,
			),
		20_000,
	);
});

describe.skipIf(!coreReleaseRoot)("kept-alive parent steering publication", () => {
	it(
		"publishes fresh parent-owned results after an autonomous continuation",
		() =>
			runCoreRegression(
				`${coding}task/focused-subagent-manual-yield.test.ts`,
				/publishes a consumed parent injection during queued steering|publishes a consumed parent injection during async completion/,
				2,
			),
		20_000,
	);
});

describe.skipIf(!coreReleaseRoot)("worker progress timeout lifecycle", () => {
	it(
		"survives a late main-thread job-list response",
		() =>
			runCoreRegression(
				`${coding}thread/wait-sync-timeout.test.ts`,
				/keeps the worker and finishes the wait when main answers a progress tick's job read late/,
				1,
			),
		20_000,
	);
});

describe.skipIf(!coreReleaseRoot)("RPC tree identity and model effort ceilings", () => {
	it.each([
		/navigate_tree moves the leaf within the same session file/,
		/navigate_tree with summarize lands a branch summary at the target/,
	])("navigates without changing session identity: %s", selector => runRpcTreeRegression(selector), 20_000);
	it(
		"applies per-model effort ceilings without raising the global ceiling",
		() =>
			runCoreRegression(
				`${coding}task/executor-pass-through.test.ts`,
				/task.maxEffortByModel lowers the effort ceiling only for matching models/,
				1,
			),
		20_000,
	);
	it(
		"roundtrips tool output Unicode separators through JSON mode",
		() =>
			runCoreRegression(
				`${coding}print-mode-json-line-breakers.test.ts`,
				/keeps a tool result with U\+0085\/U\+2028\/U\+2029 on one line that round-trips/,
				1,
			),
		20_000,
	);
});

describe.skipIf(!coreReleaseRoot)("discarded streamed task ownership", () => {
	it(
		"kills an eager child when the finalized task call no longer matches",
		() =>
			runCoreRegression(
				`${coding}task/speculative-launch.test.ts`,
				/kills the agent it started instead of leaving it resumable/,
				1,
			),
		20_000,
	);
	it(
		"prices text-reading snapcompact archives by their retained text",
		() =>
			runCoreRegression(
				`${coding}agent-session-snapcompact-trigger-room.test.ts`,
				/divides the room by the text a frame holds for a reader of the archive's text/,
				1,
			),
		20_000,
	);
});

describe.skipIf(!coreReleaseRoot)("real session persistence API", () => {
	it("recreates the full active transcript after external deletion on the next save", async () => {
		const home = await mkdtemp(join(tmpdir(), "wisa-deleted-transcript-"));
		const env = {
			...process.env,
			HOME: home,
			USERPROFILE: home,
			PI_CODING_AGENT_DIR: join(home, "agent"),
			OMP_DAEMON_DIR: join(home, "daemon"),
		};
		const script = `
			import { SessionManager } from "./packages/coding-agent/src/session/session-manager.ts";
			import { makeAssistantMessage } from "./packages/coding-agent/test/session-manager/helpers.ts";
			import { unlink } from "node:fs/promises";
			import { join } from "node:path";
			const manager = SessionManager.create(process.env.HOME, join(process.env.HOME, "sessions"));
			try {
				manager.appendMessage({ role: "user", content: "original prompt", timestamp: 1 });
				manager.appendMessage(makeAssistantMessage());
				await manager.flush();
				const file = manager.getSessionFile();
				const before = (await Bun.file(file).text()).trim().split("\\n").map(JSON.parse);
				await unlink(file);
				manager.appendMessage({ role: "user", content: "after external deletion", timestamp: 2 });
				manager.appendMessage(makeAssistantMessage());
				await manager.flush();
				const after = (await Bun.file(file).text()).trim().split("\\n").map(JSON.parse);
				for (const entry of before.filter(entry => entry.type === "message")) {
					if (!after.some(saved => saved.id === entry.id && JSON.stringify(saved.message) === JSON.stringify(entry.message))) throw new Error("Persisted message differs: " + JSON.stringify({ before: entry, after: after.find(saved => saved.id === entry.id), allAfterIds: after.map(saved => ({ type: saved.type, id: saved.id })) }));
				}
				const beforeHeader = before.find(entry => entry.type === "session");
				const afterHeader = after.find(entry => entry.type === "session");
				if (!beforeHeader || !afterHeader || afterHeader.id !== beforeHeader.id) throw new Error("Lost session identity");
				if (!after.some(entry => entry.message?.content === "after external deletion")) throw new Error("Missing new prompt");
				if (after.filter(entry => entry.message?.role === "assistant").length !== 2) throw new Error("Missing assistant history");
				console.log("full-transcript-restored");
			} finally { await manager.close(); }
		`;
		try {
			const { stdout } = await promisify(execFile)("bun", ["--no-env-file", "-e", script], {
				cwd: coreReleaseRoot,
				env,
				timeout: 15_000,
			});
			expect(stdout).toContain("full-transcript-restored");
		} finally {
			await stopFixtureDaemon(coreReleaseRoot!, env);
			await rm(home, { recursive: true, force: true, maxRetries: 5 });
		}
	}, 20_000);
});

describe.skipIf(!coreReleaseRoot)("shared tree and title lifecycle clauses", () => {
	it(
		"preserves sibling ask answers, recorded results and editing branches",
		() =>
			runCoreRegression(
				`${coding}agent-session-tree-ask-reanswer.test.ts`,
				/branches a re-answer as a new sibling and resumes only on request|moves the leaf directly onto|returns a user prompt at the active leaf for editing and keeps the stored branch|summarizes the abandoned branch/,
				7,
			),
		20_000,
	);
	it(
		"does not generate titles for sessions that disabled autoTitle",
		() =>
			runCoreRegression(`${coding}agent-session-title-fork.test.ts`, /leaves sessions without autoTitle unnamed/, 1),
		20_000,
	);
	it(
		"sizes the first Flash snapcompact pass by readable archive text",
		() =>
			runCoreRegression(
				`${coding}agent-session-snapcompact-reader.test.ts`,
				/judges DeepSeek V4.1 Flash's first pass after a resume against the archive text it reads/,
				1,
			),
		20_000,
	);
});

describe.skipIf(!coreReleaseRoot)("native lifecycle release contracts", () => {
	it(
		"task/restore-revive.test.ts: contract 1",
		() =>
			runCoreRegression(
				`${coding}task/restore-revive.test.ts`,
				/completes a revived workpool worker's later batch against that batch's items/,
				1,
			),
		20_000,
	);
	it(
		"task/executor-irc-wake-superseded-yield.test.ts: contract 2",
		() =>
			runCoreRegression(
				`${coding}task/executor-irc-wake-superseded-yield.test.ts`,
				/neither publishes the superseded payload nor reports it as the turn's result/,
				1,
			),
		20_000,
	);
	it(
		"task/executor-result-acceptance.test.ts: contract 3",
		() =>
			runCoreRegression(
				`${coding}task/executor-result-acceptance.test.ts`,
				/reports an IRC-only wake accurately to the parent/,
				2,
			),
		20_000,
	);
	it(
		"task/stuck-subagent-lifecycle-settlement.test.ts: contract 4",
		() =>
			runCoreRegression(
				`${coding}task/stuck-subagent-lifecycle-settlement.test.ts`,
				/settles parked task progress as aborted when aborted while waiting for spawn permit|emits fallback settled lifecycle frame when finalizeRunResult throws/,
				2,
			),
		20_000,
	);
	it(
		"async-job-manager.test.ts: contract 5",
		() =>
			runCoreRegression(
				`${coding}async-job-manager.test.ts`,
				/tells delivery-settle listeners only once the attempt has left the pending deliveries|counts an in-flight \/tan delivery as pending but not as holding its owner's run/,
				2,
			),
		20_000,
	);
	it(
		"task/session-storage.test.ts: contract 6",
		() =>
			runCoreRegression(
				`${coding}task/session-storage.test.ts`,
				/stores SDK task transcripts in the parent backend and revives them without a local transcript/,
				1,
			),
		20_000,
	);
	it(
		"agent-session-prewalk.test.ts: contract 7",
		() =>
			runCoreRegression(
				`${coding}agent-session-prewalk.test.ts`,
				/fires prewalk-continue at most once when read-only\/bash turns alternate with text replies|caps prewalk-continue even when todo calls keep alternating with text replies/,
				2,
				{ timeoutMs: 35_000 },
			),
		40_000,
	);
	it(
		"extension-agents.test.ts: contract 8",
		() =>
			runCoreRegression(
				`${coding}extension-agents.test.ts`,
				/registers a session-less subagent with a transcript on disk and a task job|keeps what the run appends as a transcript every reader serves|takes operator chat through onMessage|cancels a running agent through RPC cancel_subagent|goes idle after a turn and runs the next one|closes an idle agent killed through the lifecycle/,
				6,
				{ timeoutMs: 35_000 },
			),
		40_000,
	);
	it(
		"async-job-id.test.ts: contract 9",
		() =>
			runCoreRegression(
				`${coding}async-job-id.test.ts`,
				/numbers one-word auto slugs from 1 so they never read as a plain word/,
				1,
			),
		20_000,
	);
	it(
		"sdk-job-widgets-headless.test.ts: contract 10",
		() =>
			runCoreRegression(
				`${coding}sdk-job-widgets-headless.test.ts`,
				/sends no widget or caption request without a UI|writes them without a UI when async.widgets is set explicitly/,
				2,
			),
		20_000,
	);
	it(
		"agent-session-fork-at-entry.test.ts: contract 12",
		() =>
			runCoreRegression(
				`${coding}agent-session-fork-at-entry.test.ts`,
				/forks at a notice row, keeping the conversation through it/,
				1,
			),
		20_000,
	);
	it(
		"tools/wait-structured.test.ts: contract 13",
		() =>
			runCoreRegression(
				`${coding}tools/wait-structured.test.ts`,
				/a task waiting on an automatic retry reports the countdown without the provider error|a due retry reports only its successful result|a due retry reports the refusal only after failing/,
				3,
			),
		20_000,
	);
	it(
		"async-job-manager.test.ts: contract 14",
		() =>
			runCoreRegression(
				`${coding}async-job-manager.test.ts`,
				/filters evicted jobs by an explicitly undefined owner/,
				1,
			),
		20_000,
	);
	it(
		"rpc-frame.test.ts: contract 15",
		() =>
			runCoreRegression(
				`${coding}rpc-frame.test.ts`,
				/encodes a message_update sharing its snapshot exactly like stringifyJsonLine, one line that round-trips/,
				1,
			),
		20_000,
	);
	it(
		"rpc-goal.test.ts: contract 16",
		() =>
			runCoreRegression(
				`${coding}rpc-goal.test.ts`,
				/a continuation decided before the session closes is never admitted after it/,
				1,
			),
		20_000,
	);
	it(
		"session/session-delete-purge-order.test.ts: contract 17",
		() =>
			runCoreRegression(
				`${coding}session/session-delete-purge-order.test.ts`,
				/purges history and stats when SQL removal deletes the transcript and then fails on an artifact|purges history and stats when Redis removal deletes file keys and then fails on metadata|keeps history, stats and a live session when .* removal fails before deleting/,
				4,
			),
		20_000,
	);
	it(
		"task/executor-result-acceptance.test.ts: contract 18",
		() =>
			runCoreRegression(
				`${coding}task/executor-result-acceptance.test.ts`,
				/delivers an unanswered tool result as a failure to the parent|relays the failure to the parent when there is no job manager/,
				3,
			),
		20_000,
	);
	it.each([
		[/holds a live effort change to task.maxEffort/, 3],
		[/holds a retry fallback's explicit level to task.maxEffort/, 3],
		[/refuses a revive from the stored session onto a model with no effort at or below/, 1],
	] as const)(
		"effort ceiling: %s",
		(selector, minimum) => runCoreRegression(`${coding}task/effort-hint-revive-ceiling.test.ts`, selector, minimum),
		20_000,
	);
	it.each([/an RPC new_session refused mid-continuation/, /an extension's new session refused mid-continuation/])(
		"continuation refusal: %s",
		selector => runCoreRegression(`${coding}rpc-goal.test.ts`, selector, 1, { timeoutMs: 35_000 }),
		40_000,
	);
	it(
		"session/recap-journal-storage.test.ts: contract 21",
		() =>
			runCoreRegression(
				`${coding}session/recap-journal-storage.test.ts`,
				/journals in that agent dir's history.db|drops a deleted session's recaps from that agent dir's history.db|lists the process agent dir's sessions with the recaps of that dir's journal/,
				5,
				{
					// Close process-level caches alongside the pinned test's existing pre-removal cleanup.
					preload: `import { HistoryStorage } from ${JSON.stringify(`${coreReleaseRoot?.replaceAll("\\", "/")}/packages/coding-agent/src/session/history-storage.ts`)};
import { AgentStorage } from ${JSON.stringify(`${coreReleaseRoot?.replaceAll("\\", "/")}/packages/coding-agent/src/session/agent-storage.ts`)};
import { closeModelCache } from ${JSON.stringify(`${coreReleaseRoot?.replaceAll("\\", "/")}/packages/catalog/src/model-cache.ts`)};
const original = HistoryStorage.close;
HistoryStorage.close = () => {
 original.call(HistoryStorage);
 AgentStorage.close();
 closeModelCache();
};`,
				},
			),
		20_000,
	);
	it(
		"session/async-job-snapshot-completion.test.ts: contract 22",
		() =>
			runCoreRegression(
				`${coding}session/async-job-snapshot-completion.test.ts`,
				/snapshots a running task's completionPercent from its own agent's progress record/,
				1,
			),
		20_000,
	);
	it(
		"task/agent-skill-allowlist.test.ts: contract 23",
		() =>
			runCoreRegression(
				`${coding}task/agent-skill-allowlist.test.ts`,
				/lists only the parent skills the agent's allowlist admits through/,
				2,
			),
		20_000,
	);
	it(
		"rpc-goal.test.ts: contract 24",
		() =>
			runCoreRegression(
				`${coding}rpc-goal.test.ts`,
				/an extension navigation while the continuation run waits on a background job admits no second continuation turn/,
				1,
				{ timeoutMs: 35_000 },
			),
		40_000,
	);
	it(
		"internal-urls/agent-protocol-live.test.ts: contract 25",
		() =>
			runCoreRegression(
				`${coding}internal-urls/agent-protocol-live.test.ts`,
				/reads the main agent without promising an output it never publishes|reads another instance.s main agent without promising an output it never publishes/,
				2,
			),
		20_000,
	);
	it(
		"task/executor-result-acceptance.test.ts: contract 26",
		() =>
			runCoreRegression(
				`${coding}task/executor-result-acceptance.test.ts`,
				/keeps the report a woken agent ended on when its todo-reminder reply only marks todos done/,
				1,
			),
		20_000,
	);
	it(
		"agent-session-new-session-boundary.test.ts: contract 27",
		() =>
			runCoreRegression(
				`${coding}agent-session-new-session-boundary.test.ts`,
				/starts the new session and keeps answering when its memory context reset fails/,
				1,
			),
		20_000,
	);
	it(
		"agent-session-snapcompact-reader.test.ts: contract 28",
		() =>
			runCoreRegression(
				`${coding}agent-session-snapcompact-reader.test.ts`,
				/sends DeepSeek V4.1 Flash the archive's text in place of its frames after/,
				2,
			),
		20_000,
	);
	it(
		"agent-session-snapcompact-reader.test.ts: contract 29",
		() =>
			runCoreRegression(
				`${coding}agent-session-snapcompact-reader.test.ts`,
				/the archive text DeepSeek V4.1 Flash reads after a resume crosses the trigger/,
				2,
			),
		20_000,
	);
	it(
		"session-manager/signature-persistence.test.ts: contract 30",
		() =>
			runCoreRegression(
				`${coding}session-manager/signature-persistence.test.ts`,
				/preserves oversized OpenAI .* across reload/,
				4,
			),
		20_000,
	);
	it(
		"async-job-manager.test.ts: contract 31",
		() =>
			runCoreRegression(
				`${coding}async-job-manager.test.ts`,
				/names who holds the running slots when the job limit refuses a job/,
				1,
			),
		20_000,
	);
	it(
		"vibe/spawn-model-role.test.ts: contract 32",
		() =>
			runCoreRegression(
				`${coding}vibe/spawn-model-role.test.ts`,
				/stores, restores, and retains workers using the parent journal's storage/,
				1,
			),
		20_000,
	);
	it(
		"extension-agents.test.ts: contract 33",
		() =>
			runCoreRegression(
				`${coding}extension-agents.test.ts`,
				/keeps the transcript in the owner's custom storage/,
				1,
			),
		20_000,
	);
	it(
		"agent-session-snapcompact-reader.test.ts: contract 34",
		() =>
			runCoreRegression(
				`${coding}agent-session-snapcompact-reader.test.ts`,
				/re-renders the archive for .*and sends the original frames after a switch back|sends a model that reads another frame shape the archive as text within its window share/,
				4,
			),
		20_000,
	);
});
