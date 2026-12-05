import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, realpath, rm, stat } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import { promisify } from "node:util";
import corePin from "../../sidecar-source.json";

export const coreReleaseRoot = process.env.WISA_CORE_ROOT;
const exec = promisify(execFile);
const timeout = 15_000;
let verified: Promise<void> | undefined;

function systemEnv(): NodeJS.ProcessEnv {
	return Object.fromEntries(
		Object.entries(process.env).filter(([key]) => /^(PATH|SYSTEMROOT|WINDIR|COMSPEC|PATHEXT|LANG)$/i.test(key)),
	);
}

async function verifyCore(root: string): Promise<void> {
	if (!isAbsolute(root)) throw new Error("WISA_CORE_ROOT must be absolute");
	const pin = process.env.WISA_RELEASE_CORE_SHA ?? corePin.commit;
	const { stdout } = await exec("git", ["-C", root, "rev-parse", "HEAD"], { env: systemEnv(), timeout });
	if (stdout.trim() !== pin) throw new Error(`Core regressions require ${pin}, found ${stdout.trim()}`);
	// A source workspace loads this addon from the package, not PI_NATIVES_DIR (the user cache).
	const addon = join(root, "packages", "natives", "native", `pi_natives.${process.platform}-${process.arch}.node`);
	if (!(await stat(addon)).size) throw new Error(`Source-built Core addon is empty: ${addon}`);
}

export async function stopFixtureDaemon(root: string, env: NodeJS.ProcessEnv): Promise<void> {
	if (!env.OMP_DAEMON_DIR || !existsSync(env.OMP_DAEMON_DIR)) return;
	// The daemon outlives the test subprocess. Windows will not unlink its open SQLite database.
	await exec(
		"bun",
		[
			"--no-env-file",
			"-e",
			`
import { existsSync } from "node:fs";
import { FileLock } from "./packages/natives/native/index.js";
import { probeDaemon } from "./packages/coding-agent/src/daemon/client.ts";
import { daemonLaunchClaimPath, daemonLockPath } from "./packages/coding-agent/src/daemon/paths.ts";
import { isPidAlive } from "./packages/utils/src/index.ts";
const lock = daemonLockPath();
const readyDeadline = performance.now() + 5000;
let client = await probeDaemon();
// A detached daemon may still be starting when the test subprocess exits.
if (existsSync(daemonLaunchClaimPath()) || FileLock.isHeld(lock)) {
	while (!client && performance.now() < readyDeadline) {
		await Bun.sleep(25);
		client = await probeDaemon();
	}
}
// POSIX signal 0 can still find a reparented zombie; the daemon lock guards its resources.
// Windows also needs the process to exit before its fixture files can be removed.
const pid = process.platform === "win32" ? client?.welcome.daemon.pid : undefined;
if (client) {
	try { await client.request({ op: "shutdown" }, AbortSignal.timeout(2000)); }
	finally { client.close(); }
}
const deadline = performance.now() + 5000;
while ((pid !== undefined && isPidAlive(pid)) || FileLock.isHeld(lock)) {
	if (performance.now() >= deadline) throw new Error("Fixture daemon did not exit after shutdown");
	await Bun.sleep(25);
}`,
		],
		{ cwd: root, env, timeout: 15_000, killSignal: "SIGKILL" },
	);
}

/** Execute focused Bun regressions in the verified Core checkout, without the host's profile or credentials. */
export async function runCoreRegression(
	file: string,
	title: RegExp,
	minimumPassed = 1,
	{ tracksWorkspaceFiles = false, timeoutMs = timeout } = {},
): Promise<void> {
	if (!coreReleaseRoot) throw new Error("WISA_CORE_ROOT is required for Core regressions");
	if (title.flags) throw new Error("Bun test-name patterns do not accept RegExp flags");
	verified ??= verifyCore(coreReleaseRoot);
	await verified;

	// Tracking fixtures create Git workspaces below HOME. Core intentionally excludes system temp.
	const homeRoot = tracksWorkspaceFiles ? await realpath(homedir()) : tmpdir();
	const home = await mkdtemp(join(homeRoot, ".wisa-core-regression-"));
	const daemonDir = join(home, "d");
	const env = {
		...systemEnv(),
		HOME: home,
		USERPROFILE: home,
		NO_COLOR: "1",
		OMP_DAEMON_DIR: daemonDir,
		// Core otherwise shares test leases across Bun processes, including fixed UUID fixtures.
		PI_TEST_SESSION_OWNERS_DIR: join(home, "owners"),
	};
	try {
		const { stdout, stderr } = await exec("bun", ["--no-env-file", "test", `./${file}`, "-t", title.source], {
			cwd: coreReleaseRoot,
			env,
			timeout: timeoutMs,
			killSignal: "SIGKILL",
		});
		const output = `${stdout}\n${stderr}`;
		const passed = Number(output.match(/^\s*(\d+) pass\s*$/m)?.[1] ?? 0);
		const required = Math.max(1, minimumPassed);
		if (passed < required) {
			throw new Error(`${file} ${title}: expected at least ${required} passing tests, got ${passed}\n${output}`);
		}
	} finally {
		try {
			await stopFixtureDaemon(coreReleaseRoot, env);
		} finally {
			await rm(home, { recursive: true, force: true, maxRetries: 5 });
		}
	}
}
