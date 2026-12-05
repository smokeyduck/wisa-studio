import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { copyFile, mkdir, mkdtemp, readdir, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import { createInterface } from "node:readline";
import { promisify } from "node:util";
import { beforeAll, describe, expect, it } from "vitest";
import corePin from "../../sidecar-source.json";
import { coreReleaseRoot, runCoreRegression } from "./core-release-test-utils";

const exec = promisify(execFile);
const coding = "packages/coding-agent";
const tests = `${coding}/test`;
const env = Object.fromEntries(
	Object.entries(process.env).filter(([key]) => /^(PATH|SYSTEMROOT|WINDIR|COMSPEC|PATHEXT|LANG)$/i.test(key)),
);
const timeout = 20_000;
let core: string;

function source(path: string): string {
	return JSON.stringify(join(core, path));
}

async function isolated<T>(run: (dir: string, fixtureEnv: NodeJS.ProcessEnv) => Promise<T>): Promise<T> {
	// Keep the daemon's Unix-domain socket below the macOS path-length limit.
	const dir = await mkdtemp(join(await realpath(tmpdir()), "wp-"));
	try {
		await mkdir(join(dir, "agent"));
		return await run(dir, {
			...env,
			HOME: dir,
			USERPROFILE: dir,
			TMPDIR: dir,
			TEMP: dir,
			TMP: dir,
			PI_CODING_AGENT_DIR: join(dir, "agent"),
			OMP_DAEMON_DIR: join(dir, "d"),
			PI_CONFIG_SOURCES: "native",
			PI_TEST_RUNTIME: "1",
			CI: "true",
			NO_COLOR: "1",
			FIXTURE_DIR: dir,
		});
	} finally {
		await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
	}
}

async function runFixture(script: string): Promise<string> {
	return isolated(async (dir, fixtureEnv) => {
		const entry = join(dir, "fixture.ts");
		await writeFile(entry, script);
		try {
			return (await exec("bun", ["--no-env-file", entry], { cwd: dir, env: fixtureEnv, timeout: 15_000 })).stdout;
		} catch (error) {
			const stderr = error && typeof error === "object" && "stderr" in error ? error.stderr : undefined;
			throw new Error(typeof stderr === "string" && stderr ? stderr : String(error), { cause: error });
		}
	});
}

async function runTrackingRegression(file: string, title: RegExp, count: number, binary?: string): Promise<void> {
	// Core never journals writes below system temp, even in a Git repository.
	const home = await mkdtemp(join(await realpath(homedir()), ".wisa-tracking-"));
	try {
		await isolated(async (_dir, fixtureEnv) => {
			const { stdout, stderr } = await exec(
				"bun",
				["--no-env-file", "test", `./${tests}/${file}`, "-t", title.source],
				{
					cwd: core,
					env: { ...fixtureEnv, HOME: home, USERPROFILE: home, PI_TEST_OVNFS: binary },
					timeout: binary ? 40_000 : 15_000,
					killSignal: "SIGKILL",
				},
			);
			const output = `${stdout}\n${stderr}`;
			expect(output, output).toMatch(new RegExp(`^\\s*${count} pass\\s*$`, "m"));
		});
	} finally {
		await rm(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
	}
}

// Dispatch the real daemon on its normal selector. Only the model process and
// the duration of its 15-minute reaper are substituted; leases, IPC and PIDs are real.
function daemonFixture(testBody: string): string {
	return `
import assert from "node:assert/strict";
import { appendFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { declareWorkerHostEntry } from ${source("packages/utils/src/worker-host.ts")};
import { DAEMON_WORKER_ARG, DAEMON_RESUME_ENV, DAEMON_PROTOCOL_VERSION } from ${source(`${coding}/src/daemon/protocol.ts`)};
import { MNEMOPI_EMBED_WORKER_ARG } from ${source(`${coding}/src/mnemopi/embed-protocol.ts`)};
const dir = process.env.FIXTURE_DIR;
const starts = join(dir, "daemon-starts");
const marker = (...parts) => appendFileSync(join(dir, parts[0]), parts.slice(1).join(" ") + "\\n");
const entries = async name => {
	try { return (await readFile(join(dir, name), "utf8")).trim().split("\\n").filter(Boolean); }
	catch (error) { if (error.code !== "ENOENT") throw error; return []; }
};
const selector = process.argv[2];
declareWorkerHostEntry();
// Worker selectors load their own graph: the embedding fixture must start without the daemon or model runtime.
if (selector === MNEMOPI_EMBED_WORKER_ARG) {
	for await (const line of createInterface({ input: process.stdin })) {
		const req = JSON.parse(line);
		if (req.type !== "init") throw new Error("expected init");
		const fresh = (await entries("worker-init")).length > 0;
		marker("worker-init", process.pid);
		if (fresh) console.log(JSON.stringify({ type: "ready", id: req.id }));
	}
} else if (selector === DAEMON_WORKER_ARG) {
	const resumed = process.env[DAEMON_RESUME_ENV] !== undefined;
	appendFileSync(starts, process.pid + " " + resumed + "\\n");
	if (resumed) {
		const { waitFor } = await import(${source(`${tests}/fixtures/daemon-harness.ts`)});
		await waitFor(async () => (await entries("resume-daemon")).length > 0, "clients dialing the socket gap", 3500);
	}
	const { startDaemonFromEnvironment } = await import(${source(`${coding}/src/daemon/server.ts`)});
	const { INFER_EMBED_INIT_TIMEOUT_MS } = await import(${source(`${coding}/src/daemon/modules/infer.ts`)});
	const timer = globalThis.setTimeout;
	// The native child is reaped by the actual daemon timer; keep the production wait out of the fixture.
	globalThis.setTimeout = (fn, ms, ...args) => timer(fn, ms === INFER_EMBED_INIT_TIMEOUT_MS ? 2200 : ms, ...args);
	await startDaemonFromEnvironment();
	// The fixture host dispatch is complete once the real daemon has finished shutdown.
	process.exit(0);
} else {
	const { daemonClient, closeDaemonClient, probeDaemon, registerOnBoard } = await import(${source(`${coding}/src/daemon/client.ts`)});
	const { waitFor, isAlive } = await import(${source(`${tests}/fixtures/daemon-harness.ts`)});
	const wait = (probe, title) => waitFor(probe, title, 4500);
	const local = (...argv) => Bun.spawn([process.execPath, Bun.main, ...argv], {
		stdin: "ignore", stdout: "ignore", stderr: "inherit",
	});
	const cleanup = async () => {
		await closeDaemonClient();
		const probe = await probeDaemon();
		try { await probe?.request({ op: "shutdown" }, AbortSignal.timeout(500)); }
		catch {} finally { probe?.close(); }
		for (const record of await entries("daemon-starts")) {
			const pid = Number(record.split(" ")[0]);
			await waitFor(() => !isAlive(pid), "daemon " + pid + " exit", 700).catch(() => {
				if (isAlive(pid)) process.kill(pid, "SIGKILL");
			});
		}
	};
	${testBody}
}
`;
}

describe.skipIf(!coreReleaseRoot)("pinned Core process lifecycles (isolated, offline)", () => {
	beforeAll(async () => {
		if (!coreReleaseRoot || !isAbsolute(coreReleaseRoot)) throw new Error("WISA_CORE_ROOT must be absolute");
		core = await realpath(coreReleaseRoot);
		const { stdout } = await exec("git", ["-C", core, "rev-parse", "HEAD"], { env });
		expect(stdout.trim()).toBe(process.env.WISA_RELEASE_CORE_SHA ?? corePin.commit);
	}, timeout);

	it(
		"drops a live embedding lease on timeout and reaps the orphaned init before a retry uses a fresh PID",
		async () => {
			await runFixture(
				daemonFixture(`
const model = "fast-bge-base-en-v1.5";
const cache = join(dir, "embed-cache");
const { MnemopiEmbedClient, mnemopiEmbedUnitKey } = await import(${source(`${coding}/src/mnemopi/embed-client.ts`)});
const daemon = local(DAEMON_WORKER_ARG);
const embed = new MnemopiEmbedClient();
try {
	const probe = await wait(probeDaemon, "daemon startup");
	assert.equal(probe.welcome.daemon.pid, daemon.pid);
	const unit = { kind: "infer", scope: { kind: "global" }, key: mnemopiEmbedUnitKey(model, cache) };
	const describe = async () => (await probe.request({ op: "describe", unit })).unit;
	try {
		const first = embed.load(model, cache, 1200);
		const row = await wait(async () => (await entries("worker-init"))[0], "first child receiving init");
		const firstPid = Number(row);
		const attached = await describe();
		assert.deepEqual(attached.pids, [firstPid]);
		assert.equal(attached.leases, 1);
		assert.equal(await first, "mnemopi embed worker did not finish init within 1200ms");
		const released = await wait(async () => {
			const current = await describe();
			return current.leases === 0 && current;
		}, "daemon releasing the live lease");
		assert.deepEqual(released.pids, [firstPid]);
		assert.ok(isAlive(firstPid), "release must be observed before the daemon reaps the worker");
		await wait(() => !isAlive(firstPid), "daemon reaping the worker after its unanswered init");
		assert.equal(await embed.load(model, cache, 1200), undefined);
		const children = (await entries("worker-init")).map(Number);
		assert.equal(children.length, 2);
		assert.notEqual(children[1], firstPid);
		assert.deepEqual((await describe()).pids, [children[1]]);
	} finally { probe.close(); }
} finally {
	await embed.terminate();
	await cleanup();
	await daemon.exited;
}
`),
			);
		},
		timeout,
	);

	it.skipIf(process.platform === "win32")(
		"reconnects three attached clients without a competing daemon during re-exec or extra launches after exit",
		async () => {
			await runFixture(
				daemonFixture(`
const { IpcConnection } = await import(${source("packages/natives/native/index.js")});
if (selector === "client") {
	const client = await daemonClient();
	const index = process.argv[3];
	const sleep = Bun.sleep;
	const spawn = Bun.spawn;
	// Observe the real client's retry after an unsuccessful IPC dial, not a substitute connection.
	Bun.sleep = (ms) => {
		if (ms === 50 && new Error().stack?.includes("#establish")) marker("dial-gap", index);
		return sleep(ms);
	};
	Bun.spawn = (argv, options) => {
		const child = spawn(argv, options);
		if (argv.includes(DAEMON_WORKER_ARG)) marker("client-launches", child.pid);
		return child;
	};
	const scope = { kind: "global" };
	const board = registerOnBoard({ kind: "external", scope, key: "session-" + index, label: "test session", pid: process.pid });
	const unwatch = client.onUnit(() => {});
	let reconnects = 0;
	const off = client.onReconnect(() => {
		void client.request({ op: "ping" }).then(({ pid }) => marker("client-" + index, pid, ++reconnects));
	});
	try {
		marker("client-" + index, client.welcome.daemon.pid, 0);
		await waitFor(async () => (await entries("done")).length > 0, "main ending attached clients", 12_000);
	} finally { unwatch(); off(); board.dispose(); await closeDaemonClient(); }
} else {
	const { daemonEndpoint, daemonTokenPath } = await import(${source(`${coding}/src/daemon/paths.ts`)});
	const daemon = local(DAEMON_WORKER_ARG);
	daemon.unref();
	const clients = [];
	let wire;
	let stage = "startup";
	try {
		const first = await wait(probeDaemon, "starting original daemon");
		const started = first.welcome.daemon.startedAt;
		assert.equal(first.welcome.daemon.pid, daemon.pid);
		for (let i = 0; i < 3; i++) clients.push(local("client", String(i)));
		const keys = async control => (await control.request({ op: "list" })).units
			.map(unit => unit.key).filter(key => key.startsWith("session-")).sort();
		await wait(async () => (await keys(first)).length === 3, "all three live sessions listed in the original daemon");
		stage = "opening upgrade control";
		wire = await IpcConnection.connect(daemonEndpoint(), { framing: "lines", timeoutMs: 1500 });
		const frames = [];
		first.close();
		wire.start(line => frames.push(JSON.parse(line)), () => {});
		wire.send(JSON.stringify({ v: DAEMON_PROTOCOL_VERSION, token: (await readFile(daemonTokenPath(), "utf8")).trim(),
			client: { pid: process.pid, build: "999.0.0+1", exe: [process.execPath, Bun.main] } }));
		await wait(() => frames[0]?.daemon, "upgrade controller welcome");
		wire.send(JSON.stringify({ id: "upgrade", op: "upgrade" }));
		stage = "upgrading";
		assert.deepEqual((await wait(() => frames[1], "upgrade accepted")).result, { reexec: true });
		const attached = async (control, round) => {
			const pid = control.welcome.daemon.pid;
			await Promise.all(clients.map((_, i) => wait(async () => (await entries("client-" + i)).includes(pid + " " + round),
				"attached client " + i + " recovered in round " + round)));
			await wait(async () => (await keys(control)).length === 3, "all three sessions re-registered after reconnect");
		};
		await wait(async () => (await entries("daemon-starts")).includes(daemon.pid + " true"), "successor entered the same PID");
		await wait(async () => new Set(await entries("dial-gap")).size === 3, "three real dial failures in the re-exec gap");
		marker("resume-daemon", "resume");
		const upgraded = await wait(probeDaemon, "probing re-executed daemon");
		try {
			assert.equal(upgraded.welcome.daemon.pid, daemon.pid);
			assert.notEqual(upgraded.welcome.daemon.startedAt, started);
			await attached(upgraded, 1);
			assert.deepEqual(await entries("daemon-starts"), [daemon.pid + " false", daemon.pid + " true"]);
			assert.deepEqual(await entries("client-launches"), []);
			stage = "replacing after exit";
			await upgraded.request({ op: "shutdown" });
		} finally { upgraded.close(); }
		// An exec'd child that has already exited can still be unreaped by the Bun parent.
		await wait(() => {
			const result = Bun.spawnSync(["ps", "-p", String(daemon.pid), "-o", "stat="], { stderr: "inherit" });
			if (result.exitCode === 1) return true;
			assert.equal(result.exitCode, 0);
			return result.stdout.toString().trim().startsWith("Z");
		}, "original daemon PID exit after shutdown");
		const replacement = await wait(probeDaemon, "probing replacement after exit");
		try {
			const pid = replacement.welcome.daemon.pid;
			assert.notEqual(pid, daemon.pid);
			await attached(replacement, 2);
			assert.deepEqual(await entries("daemon-starts"), [daemon.pid + " false", daemon.pid + " true", pid + " false"]);
			assert.deepEqual(await entries("client-launches"), [String(pid)]);
		} finally { replacement.close(); }
		marker("done", "done");
		assert.deepEqual(await Promise.all(clients.map(child => child.exited)), [0, 0, 0]);
	} catch (error) {
		throw new Error(stage + " (daemon entries: " + (await entries("daemon-starts")).join(", ") + "): " + String(error), { cause: error });
	} finally {
		wire?.destroy();
		for (const child of clients) if (child.exitCode === null) child.kill("SIGKILL");
		await Promise.all(clients.map(child => child.exited));
		await cleanup();
	}
}
`),
			);
		},
		timeout,
	);

	it(
		"exits rpc-ui with code 1 and removes its real spool when the stdout client stops reading",
		async () => {
			await isolated(async (dir, fixtureEnv) => {
				const preload = join(dir, "short-rpc-deadline.ts");
				const failure = "RPC output delivery made no progress for 30000ms";
				await writeFile(
					preload,
					`import { registerLogSink } from ${source("packages/utils/src/logger.ts")};
registerLogSink(({ level, message, context }) => {
  if (level === "error" && message === "RPC output delivery failed") process.stderr.write(String(context?.error) + "\\n");
});
const timer = globalThis.setTimeout;
// The test is about EOF under real pipe backpressure, not the length of the production deadline.
globalThis.setTimeout = (fn, ms, ...args) => {
  const closeTimer = ms === 30_000 && new Error().stack?.includes("rpc-output.ts");
  return timer(fn, closeTimer ? 200 : ms, ...args);
};`,
				);
				const child = spawn(
					"bun",
					[
						"--no-env-file",
						"--preload",
						preload,
						join(core, coding, "src/cli.ts"),
						"--mode",
						"rpc-ui",
						"--offline",
						"--no-session",
						"--no-extensions",
						"--no-skills",
					],
					{
						cwd: dir,
						env: { ...fixtureEnv, PI_DEBUG_STARTUP: process.platform === "win32" ? "1" : undefined },
						stdio: ["pipe", "pipe", "pipe"],
					},
				);
				const exit = once(child, "exit") as Promise<[number | null, NodeJS.Signals | null]>;
				const closed = once(child, "close");
				const reader = createInterface({ input: child.stdout });
				let stderr = "";
				child.stderr.on("data", chunk => {
					stderr += chunk.toString();
				});
				let healthy = false;
				reader.on("line", line => {
					const frame: unknown = JSON.parse(line);
					if (!frame || typeof frame !== "object" || !("type" in frame)) return;
					if (frame.type === "ready") child.stdin.write('{"type":"get_state","id":"healthy"}\n');
					if ("id" in frame && frame.id === "healthy" && "success" in frame && frame.success === true) {
						healthy = true;
						reader.close();
						child.stdout.pause();
					}
				});
				const spools = async () => (await readdir(dir)).filter(name => name.startsWith("omp-rpc-output-"));
				try {
					await expect.poll(() => healthy, { timeout: process.platform === "win32" ? 20_000 : 7000 }).toBe(true);
					// Less than 2 MiB: enough for pipe backpressure, nowhere near the production disk cap.
					const id = "x".repeat(192 * 1024);
					for (let i = 0; i < 8; i++)
						child.stdin.write(`${JSON.stringify({ type: "get_state", id: `${i}${id}` })}\n`);
					await expect.poll(async () => (await spools()).length, { timeout: 5000 }).toBeGreaterThan(0);
					child.stdin.end();
					await expect.poll(() => child.exitCode, { timeout: 5000 }).toBe(1);
					expect(await exit).toEqual([1, null]);
					await expect.poll(() => stderr).toContain(failure);
					expect(await spools()).toEqual([]);
				} catch (error) {
					throw new Error(`${String(error)}\nrpc-ui stderr:\n${stderr}`, { cause: error });
				} finally {
					reader.close();
					child.kill("SIGKILL");
					child.stdin.destroy();
					child.stdout.destroy();
					await closed;
				}
			});
		},
		process.platform === "win32" ? 35_000 : timeout,
	);

	it(
		"checks native tracking capability and enforces external Bash write capture on Linux",
		async () => {
			const stdout = await runFixture(`
import { hasSeccompTracking } from ${source("packages/natives/native/index.js")};
console.log(hasSeccompTracking());
`);
			expect(stdout.trim(), "the release's Linux host needs native seccomp user-notification support").toBe(
				String(process.platform === "linux"),
			);
			if (process.platform !== "win32") {
				const title =
					process.platform === "linux"
						? /attributes what a command's builtins and redirections wrote|uses the destination worktree's ignore rules|skips files Git leaves exactly as HEAD records them/
						: /attributes what a command's builtins and redirections wrote|uses the destination worktree's ignore rules/;
				await runTrackingRegression("commit-selective-shell.test.ts", title, process.platform === "linux" ? 3 : 2);
			}
		},
		timeout,
	);

	it(
		"journals eligible Eval text without including private, temporary or oversized files",
		() =>
			runTrackingRegression(
				"eval/file-changes.test.ts",
				/journals eligible repo text and skips loose datasets, credentials, artifacts and oversized rewrites$/,
				1,
			),
		timeout,
	);

	it(
		"keeps the optional fastembed CPU install policy and opts into CUDA only on request",
		async () => {
			await runCoreRegression(
				"packages/mnemopi/test/fastembed-runtime.test.ts",
				/installs an exact FastEmbed version with transitive ORT and arm64 tokenizer bindings|skips the CUDA download unless the user asks for it/,
				2,
			);
		},
		timeout,
	);

	it.skipIf(process.platform === "win32")(
		"warns on a failed on-demand install and retries a partial runtime with no CUDA download",
		async () => {
			await isolated(async (dir, fixtureEnv) => {
				const mnemopi = join(core, "packages/mnemopi");
				const runtimeSource = "src/core/fastembed-runtime.ts";
				// Relocate the unchanged module so its optional peer cannot resolve from the Core dev workspace.
				await mkdir(join(dir, "src/core"), { recursive: true });
				await mkdir(join(dir, "node_modules/@oh-my-pi"), { recursive: true });
				await Promise.all([
					copyFile(join(mnemopi, runtimeSource), join(dir, runtimeSource)),
					copyFile(join(mnemopi, "package.json"), join(dir, "package.json")),
					symlink(join(core, "packages/utils"), join(dir, "node_modules/@oh-my-pi/pi-utils"), "dir"),
				]);
				const entry = join(dir, "install.ts");
				await writeFile(
					entry,
					`import assert from "node:assert/strict";
import { readFileSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { getFastembedRuntimeDir, logger } from "@oh-my-pi/pi-utils";
import { loadFastembed, fastembedRuntimeInstallPlan } from "./${runtimeSource}";
const dir = import.meta.dir;
const fast = join(dir, "peer-fastembed");
const ort = join(dir, "peer-ort");
await Bun.write(join(fast, "package.json"), JSON.stringify({name: "fastembed", version: "1.0.0", main: "index.cjs"}));
await Bun.write(join(fast, "index.cjs"), 'module.exports = require("onnxruntime-node");');
await Bun.write(join(ort, "package.json"), JSON.stringify({name: "onnxruntime-node", version: "1.0.0", main: "index.cjs",
	scripts: {postinstall: "bun postinstall.cjs"}}));
await Bun.write(join(ort, "index.cjs"), 'module.exports = { backend: "local-cpu-fixture" };');
await Bun.write(join(ort, "postinstall.cjs"),
	'if (process.env.ONNXRUNTIME_NODE_INSTALL_CUDA !== "skip") { console.error("fixture: CUDA EP HTTP 404"); process.exit(23); }');
const runtime = join(getFastembedRuntimeDir(), fastembedRuntimeInstallPlan().versionKey);
const manifestPath = join(runtime, "package.json");
const ortManifest = join(runtime, "node_modules", "onnxruntime-node", "package.json");
const fastManifest = join(runtime, "node_modules", "fastembed", "package.json");
const calls = [];
const logs = [];
const off = logger.registerLogSink(record => logs.push(record));
const spawn = Bun.spawn;
// Keep the real installer subprocess, but give it tiny offline packages instead of the native registry tarballs.
Bun.spawn = (argv, options) => {
	if (argv[1] !== "install" || argv[3] !== runtime) throw new Error("unexpected subprocess: " + argv);
	const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
	assert.ok(manifest.dependencies.fastembed);
	assert.deepEqual(manifest.trustedDependencies, ["onnxruntime-node"]);
	calls.push(options.env.ONNXRUNTIME_NODE_INSTALL_CUDA);
	delete manifest.overrides;
	manifest.dependencies = {fastembed: "file:" + fast, "onnxruntime-node": "file:" + ort};
	writeFileSync(manifestPath, JSON.stringify(manifest));
	const child = spawn(argv, options);
	void child.exited.then(code => {
		// A failed lifecycle hook can leave the first package extracted but the second missing.
		if (code !== 0) rmSync(join(runtime, "node_modules", "onnxruntime-node"), { recursive: true, force: true });
	});
	return child;
};
try {
	process.env.ONNXRUNTIME_NODE_INSTALL_CUDA = "12";
	await assert.rejects(loadFastembed(), /fixture: CUDA EP HTTP 404/);
	assert.ok(await Bun.file(fastManifest).exists());
	assert.equal(await Bun.file(ortManifest).exists(), false);
	assert.ok(logs.some(record => record.level === "warn" && /fastembed runtime install failed/.test(record.message)));
	delete process.env.ONNXRUNTIME_NODE_INSTALL_CUDA;
	assert.deepEqual(await loadFastembed(), { backend: "local-cpu-fixture" });
	assert.ok(await Bun.file(ortManifest).exists());
	assert.deepEqual(calls, ["12", "skip"]);
} finally { off(); Bun.spawn = spawn; }
`,
				);
				try {
					await exec("bun", ["--no-env-file", entry], { cwd: dir, env: fixtureEnv, timeout: 15_000 });
				} catch (error) {
					const stderr = error && typeof error === "object" && "stderr" in error ? error.stderr : undefined;
					throw new Error(typeof stderr === "string" && stderr ? stderr : String(error), { cause: error });
				}
			});
		},
		timeout,
	);

	it("journals changes from a real ovnfs mount", async context => {
		const binary = process.env.PI_TEST_OVNFS;
		if (!binary) {
			if (process.env.GITHUB_ACTIONS === "true" && process.platform === "linux") {
				throw new Error("The Linux release runner must provide a verified PI_TEST_OVNFS binary");
			}
			return context.skip("Set PI_TEST_OVNFS to an absolute path and enable local mounts to run this proof");
		}
		if (!isAbsolute(binary)) throw new Error("PI_TEST_OVNFS must be absolute");
		await runTrackingRegression("eval/ovnfs-touch.integration.test.ts", /journals sh\(\) apply/, 1, binary);
	}, 45_000);
});
