import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { chmod, mkdir, mkdtemp, readFile, realpath, rm, stat, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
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
	{ tracksWorkspaceFiles = false, timeoutMs = timeout, preload = "", localhostSsh = false } = {},
): Promise<void> {
	if (!coreReleaseRoot) throw new Error("WISA_CORE_ROOT is required for Core regressions");
	if (title.flags) throw new Error("Bun test-name patterns do not accept RegExp flags");
	verified ??= verifyCore(coreReleaseRoot);
	await verified;

	// Tracking fixtures create Git workspaces below HOME. Core intentionally excludes system temp.
	const homeRoot = tracksWorkspaceFiles ? await realpath(homedir()) : tmpdir();
	const home = await mkdtemp(join(homeRoot, ".wisa-core-regression-"));
	const daemonDir = join(home, "d");
	const env: NodeJS.ProcessEnv = {
		...systemEnv(),
		HOME: home,
		USERPROFILE: home,
		NO_COLOR: "1",
		OMP_DAEMON_DIR: daemonDir,
		// Core otherwise shares test leases across Bun processes, including fixed UUID fixtures.
		PI_TEST_SESSION_OWNERS_DIR: join(home, "owners"),
	};
	try {
		if (localhostSsh) {
			// OpenSSH reads the passwd home, not HOME. Force the fixture config on
			// every Core subprocess without touching the user's ~/.ssh.
			const bin = join(home, "bin");
			await mkdir(bin);
			const wrapper = join(bin, "ssh");
			await writeFile(wrapper, '#!/bin/sh\nexec /usr/bin/ssh -F "$WISA_CORE_SSH_CONFIG" "$@"\n');
			await chmod(wrapper, 0o700);
			Object.assign(env, {
				PATH: `${bin}:${env.PATH ?? ""}`,
			});
		}
		const args = ["--no-env-file", "test", `./${file}`, "-t", title.source];
		if (preload) {
			const setup = join(home, "setup.ts");
			await writeFile(setup, preload);
			args.splice(2, 0, "--preload", setup);
		}
		const { stdout, stderr } = await exec(
			localhostSsh ? "bash" : "bun",
			localhostSsh
				? [fileURLToPath(new URL("../../scripts/with-localhost-ssh.sh", import.meta.url)), "bun", ...args]
				: args,
			{
				cwd: coreReleaseRoot,
				env,
				timeout: timeoutMs,
				killSignal: "SIGKILL",
			},
		);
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

export async function runWindowsCredentialRegression(): Promise<void> {
	const home = await mkdtemp(join(tmpdir(), "wisa-native-credentials-"));
	const env = Object.fromEntries(
		Object.entries(process.env).filter(
			([key]) => !/^(OMP_|PI_|WISA_|ELECTRON_RUN_AS_NODE$|NODE_OPTIONS$|BUN_OPTIONS$)/i.test(key),
		),
	);
	Object.assign(env, {
		HOME: home,
		USERPROFILE: home,
		PI_CODING_AGENT_DIR: join(home, "agent"),
		OMP_DAEMON_DIR: join(home, "daemon"),
		PI_TEST_SESSION_OWNERS_DIR: join(home, "owners"),
		XDG_CONFIG_HOME: join(home, "config"),
		XDG_DATA_HOME: join(home, "data"),
		XDG_CACHE_HOME: join(home, "cache"),
		CI: "true",
		NO_COLOR: "1",
	});
	try {
		if (!coreReleaseRoot) throw new Error("WISA_CORE_ROOT is required for Core regressions");
		verified ??= verifyCore(coreReleaseRoot);
		await verified;
		// Reuse every upstream RPC step/assertion, but launch the pinned native consumer.
		// The source fixture drops Windows system variables and starts a second source runtime.
		const source = await readFile(
			join(coreReleaseRoot!, "packages/coding-agent/test/rpc-set-api-key.test.ts"),
			"utf8",
		);
		const executable = fileURLToPath(new URL("../../resources/omp.exe", import.meta.url));
		const fixture = source
			.replace(
				'"@oh-my-pi/pi-utils"',
				JSON.stringify(join(coreReleaseRoot!, "packages/utils/src/index.ts").replaceAll("\\", "/")),
			)
			.replace(
				/process\.execPath,\s*path\.join\(import\.meta\.dir, "\.\.", "src", "cli\.ts"\),/,
				`${JSON.stringify(executable)},`,
			)
			.replace("PATH: Bun.env.PATH,", "...process.env, PATH: Bun.env.PATH,")
			.replace('HOME: temp.join("home"),', 'HOME: temp.join("home"), USERPROFILE: temp.join("home"),')
			// Keep the test's 30s bound; do not kill its RPC child midway through the assertions.
			.replace("timeout: 20_000,", "");
		const testPath = join(home, "rpc-native.test.ts");
		await writeFile(testPath, fixture);
		const { stdout, stderr } = await exec("bun", ["--no-env-file", "test", testPath], {
			cwd: coreReleaseRoot,
			env,
			timeout: 35_000,
			killSignal: "SIGKILL",
		});
		assert.match(`${stdout}\n${stderr}`, /^\s*1 pass\s*$/m);
	} finally {
		try {
			await stopFixtureDaemon(coreReleaseRoot!, env);
		} finally {
			await rm(home, { recursive: true, force: true, maxRetries: 5 });
		}
	}
}
