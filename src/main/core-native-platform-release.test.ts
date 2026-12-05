import { execFile } from "node:child_process";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import { promisify } from "node:util";
import { beforeAll, describe, expect, it } from "vitest";
import corePin from "../../sidecar-source.json";
import { coreReleaseRoot, runCoreRegression, stopFixtureDaemon } from "./core-release-test-utils";

const exec = promisify(execFile);
const windows = process.platform === "win32";
const macos = process.platform === "darwin";
const unix = macos || process.platform === "linux";
const env = Object.fromEntries(
	Object.entries(process.env).filter(([key]) => /^(PATH|SYSTEMROOT|WINDIR|COMSPEC|PATHEXT|LANG)$/i.test(key)),
);
const cargoTimeout = 120_000;
const probeTimeout = 30_000;
const pluginRpcTimeout = 30_000;
const pluginProbeTimeout = 45_000;

async function runRustRegression(pkg: string, title: string): Promise<void> {
	// Run the exact harness emitted by the workflow, without a second Cargo build.
	const harness = process.env[pkg === "omp-shell" ? "WISA_CORE_SHELL_TEST" : "WISA_CORE_DESKTOP_TEST"];
	const executable = harness ?? "cargo";
	const args = harness
		? [title, "--exact"]
		: ["test", "--locked", "--profile", "ci", "-p", pkg, "--lib", title, "--", "--exact"];
	const { stdout } = await exec(executable, args, {
		cwd: coreReleaseRoot,
		env: { ...process.env, CARGO_TERM_COLOR: "never" },
		timeout: cargoTimeout,
		killSignal: "SIGKILL",
	});
	expect(stdout.split(/\r?\n/)).toContain(`test ${title} ... ok`);
}

async function probe(script: string, timeout = probeTimeout): Promise<unknown> {
	if (!coreReleaseRoot) throw new Error("WISA_CORE_ROOT is required for Core regressions");
	const home = await mkdtemp(join(tmpdir(), "wisa-core-native-"));
	const fixtureEnv = {
		...env,
		HOME: home,
		USERPROFILE: home,
		APPDATA: join(home, "appData"),
		LOCALAPPDATA: join(home, "localAppData"),
		TMPDIR: home,
		TMP: home,
		TEMP: home,
		NO_COLOR: "1",
		OMP_DAEMON_DIR: join(home, "d"),
	};
	try {
		const { stdout } = await exec("bun", ["--no-env-file", "-e", script], {
			cwd: coreReleaseRoot,
			env: fixtureEnv,
			timeout: timeout - 2_000,
			killSignal: "SIGKILL",
		});
		return JSON.parse(stdout);
	} finally {
		try {
			await stopFixtureDaemon(coreReleaseRoot, fixtureEnv);
		} finally {
			await rm(home, { recursive: true, force: true, maxRetries: 5 });
		}
	}
}

const macosApplicationName = String.raw`
import { mkdir, realpath, watch } from "node:fs/promises";
import { basename, join } from "node:path";
import { createDesktopSession } from "./packages/natives/native/desktop.js";
const home = await realpath(process.env.HOME);
const name = "Wisa app name " + basename(home);
const id = "test.wisa.app-name." + basename(home);
const path = join(home, "Applications", "probe.app");
const contents = join(path, "Contents");
const executable = join(contents, "MacOS", "probe");
const marker = join(home, "app-started");
await mkdir(join(contents, "MacOS"), { recursive: true });
await Bun.write(join(contents, "Info.plist"), '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<plist version="1.0"><dict><key>CFBundleIdentifier</key><string>' + id + '</string>' +
  '<key>CFBundleDisplayName</key><string>\u200E' + name + '</string>' +
  '<key>CFBundlePackageType</key><string>APPL</string><key>CFBundleExecutable</key><string>probe</string>' +
  '<key>LSUIElement</key><true/></dict></plist>');
const source = '#import <AppKit/AppKit.h>\n#include <stdio.h>\n#include <unistd.h>\n' +
  'int main(void) { @autoreleasepool { [NSApplication sharedApplication];' +
  '[NSApp setActivationPolicy:NSApplicationActivationPolicyProhibited];' +
  'dispatch_async(dispatch_get_main_queue(), ^{ const char *pending = ' + JSON.stringify(marker + ".tmp") + ';' +
  'FILE *f = fopen(pending, "w"); if (!f) _exit(1); fputs("started", f); fclose(f);' +
  'if (rename(pending, ' + JSON.stringify(marker) + ') != 0) _exit(1);' +
  'dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 3 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{ [NSApp terminate:nil]; });' +
  '}); [NSApp run]; } return 0; }';
const build = Bun.spawnSync(["/usr/bin/clang", "-x", "objective-c", "-", "-framework", "AppKit", "-o", executable],
  { stdin: Buffer.from(source) });
if (build.exitCode !== 0) throw new Error(build.stderr.toString());
const desktop = createDesktopSession({});
const abort = new AbortController();
try {
  const listed = (await desktop.listApplications({ query: id })).find(app => app.id === id);
  const file = Bun.file(marker);
  const ready = (async () => {
    const signal = AbortSignal.any([AbortSignal.timeout(8000), abort.signal]);
    for await (const _ of watch(home, { signal })) if (await file.exists()) return;
  })();
  void ready.catch(() => {});
  const opened = await desktop.openApplication(name, { activate: false });
  await ready;
  console.log(JSON.stringify({ listed: listed?.name, opened: opened.id, path: opened.path,
    expected: { listed: "\u200E" + name, opened: id, path }, marker: await file.text() }));
} finally {
  abort.abort();
  await desktop.close();
}
`;

const forkBeforeExec = `
#include <errno.h>
#include <sys/wait.h>
#include <unistd.h>

static int release_fd;

int fork_before_exec(void) {
  int fds[2];
  if (pipe(fds) == -1) return -1;
  pid_t child = fork();
  if (child == 0) {
    close(fds[1]);
    char byte;
    ssize_t n;
    do { n = read(fds[0], &byte, 1); } while (n == -1 && errno == EINTR);
    close(fds[0]);
    if (n != 0) _exit(126);
    execl("/usr/bin/true", "true", (char *)0);
    _exit(127);
  }
  close(fds[0]);
  if (child == -1) close(fds[1]);
  else release_fd = fds[1];
  return child;
}

int finish_exec(int child) {
  close(release_fd);
  int status;
  pid_t result;
  do { result = waitpid(child, &status, 0); } while (result == -1 && errno == EINTR);
  return result == child && WIFEXITED(status) ? WEXITSTATUS(status) : -1;
}
`;

const unixFileLock = `
import { dlopen, FFIType, suffix } from "bun:ffi";
import { join } from "node:path";
import { FileLock } from "./packages/natives/native/index.js";
const fixture = join(process.env.HOME, "fork." + suffix);
const build = Bun.spawnSync(["cc", "-shared", "-fPIC", "-x", "c", "-", "-o", fixture],
  { stdin: Buffer.from(${JSON.stringify(forkBeforeExec)}) });
if (build.exitCode !== 0) throw new Error(build.stderr.toString());
const { symbols, close } = dlopen(fixture, {
  fork_before_exec: { args: [], returns: FFIType.i32 },
  finish_exec: { args: [FFIType.i32], returns: FFIType.i32 },
});
const path = join(process.env.HOME, "native-release.lock");
const lock = FileLock.tryAcquire(path);
if (!lock.acquired) throw new Error("Did not acquire the first native lock");
const child = symbols.fork_before_exec();
if (child <= 0) throw new Error("Could not fork the lock-inheriting child");
try {
  const heldBeforeRelease = FileLock.isHeld(path);
  lock.release();
  const heldAfterRelease = FileLock.isHeld(path);
  const successor = FileLock.tryAcquire(path);
  const reacquiredBeforeExec = successor.acquired;
  successor.release();
  console.log(JSON.stringify({ heldBeforeRelease, heldAfterRelease, reacquiredBeforeExec }));
} finally {
  const status = symbols.finish_exec(child);
  close();
  if (status !== 0) throw new Error("Lock fixture child's exec failed: " + status);
}
`;

const windowsShellPaths = String.raw`
import { copyFile, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Shell } from "./packages/natives/native/index.js";
const cwd = join(process.env.HOME, "work");
await mkdir(join(cwd, "jdk", "bin"), { recursive: true });
await copyFile(join(process.env.SystemRoot ?? process.env.SYSTEMROOT, "System32", "whoami.exe"),
  join(cwd, "jdk", "bin", "java.exe"));
await writeFile(join(cwd, "script.sh"), "#!/usr/bin/env sh\nprintf 'shebang\\n'\n");
await writeFile(join(process.env.TEMP, "wisa-temp-marker"), "fixture\n");
const shell = new Shell();
let output = "";
const { exitCode } = await shell.run({ cwd, timeoutMs: 10_000, command: [
  'set -e',
  'export JAVA_HOME=./jdk',
  'test -x "$JAVA_HOME/bin/java"',
  'ls "$JAVA_HOME/bin/java" >/dev/null',
  'stat "$JAVA_HOME/bin/java" >/dev/null',
  '"$JAVA_HOME/bin/java" >/dev/null',
  'printf "java\\n"',
  'test -x /bin/sh',
  'test -f /etc/profile',
  '/usr/bin/env echo git-env',
  './script.sh',
  'cd /usr/bin',
  'test -x env',
  'cd /tmp',
  'test -f wisa-temp-marker',
  'test -f /tmp/wisa-temp-marker',
  'ls /tmp/wisa-temp-marker >/dev/null',
  'printf "host-temp\\n"',
].join('\n') }, (error, chunk) => { if (error) throw error; output += chunk; });
if (exitCode !== 0) throw new Error(output);
console.log(JSON.stringify(output.trim().split(/\r?\n/)));
`;

const windowsRedirectLabel = `
import { mkdir, realpath } from "node:fs/promises";
import { join } from "node:path";
import { PipeStreams, Shell } from "./packages/natives/native/index.js";
const cwd = join(await realpath(process.env.HOME), "work");
await mkdir(join(cwd, "logs"), { recursive: true });
const streams = new PipeStreams();
const { exitCode } = await new Shell().run({ cwd, command: 'printf release-note >logs/out.log', streams });
const file = streams.list().find(stream => stream.file);
console.log(JSON.stringify({ exitCode, label: file?.consumer, expected: join(cwd, "logs", "out.log"),
  data: file && streams.read(file.id)?.data.toString(), open: file?.open }));
`;

const redirectionGuard = `
import { dlopen, FFIType, ptr } from "bun:ffi";
const kernel = dlopen("kernel32.dll", {
  SetProcessMitigationPolicy: { args: [FFIType.i32, FFIType.ptr, FFIType.u64], returns: FFIType.i32 },
  GetLastError: { args: [], returns: FFIType.u32 },
});
// PROCESS_MITIGATION_REDIRECTION_TRUST_POLICY.EnforceRedirectionTrust, for this child only.
const policy = new Uint32Array([1]);
if (!kernel.symbols.SetProcessMitigationPolicy(16, ptr(policy), 4n)) {
  throw new Error("Enabling ProcessRedirectionTrustPolicy failed: " + kernel.symbols.GetLastError());
}
kernel.close();
const error = await Bun.file(process.env.WISA_TEST_DENIED_MANIFEST).json().then(
  () => undefined, error => error,
);
if (error?.code !== "EUNKNOWN") {
  throw new Error("Expected the OS to deny traversing the test junction with EUNKNOWN, got " + error);
}
`;

const windowsPluginStartup = String.raw`
import { dlopen, FFIType, ptr } from "bun:ffi";
import { symlinkSync } from "node:fs";
import { mkdir, readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { readJsonl } from "./packages/utils/src/stream.ts";

function createUntrustedJunction(target, link) {
  // RedirectionGuard follows junctions created by administrators; restrict
  // this thread only while it creates the fixture, even on an elevated runner.
  const { i32, u32, u64, ptr: pointer } = FFIType;
  const kernel = dlopen("kernel32.dll", {
    GetCurrentProcess: { args: [], returns: u64 },
    GetLastError: { args: [], returns: u32 },
    CloseHandle: { args: [u64], returns: i32 },
  });
  const security = dlopen("advapi32.dll", {
    OpenProcessToken: { args: [u64, u32, pointer], returns: i32 },
    CreateRestrictedToken: { args: [u64, u32, u32, pointer, u32, pointer, u32, pointer, pointer], returns: i32 },
    ImpersonateLoggedOnUser: { args: [u64], returns: i32 },
    RevertToSelf: { args: [], returns: i32 },
  });
  const token = new BigUint64Array(1);
  const restricted = new BigUint64Array(1);
  const checked = (result, operation) => {
    if (!result) throw new Error(operation + " failed: " + kernel.symbols.GetLastError());
  };
  try {
    checked(security.symbols.OpenProcessToken(kernel.symbols.GetCurrentProcess(), 0xA, ptr(token)), "OpenProcessToken");
    checked(security.symbols.CreateRestrictedToken(token[0], 4, 0, null, 0, null, 0, null, ptr(restricted)),
      "CreateRestrictedToken(LUA_TOKEN)");
    checked(security.symbols.ImpersonateLoggedOnUser(restricted[0]), "ImpersonateLoggedOnUser");
    try {
      symlinkSync(target, link, "junction");
    } finally {
      checked(security.symbols.RevertToSelf(), "RevertToSelf");
    }
  } finally {
    if (restricted[0]) kernel.symbols.CloseHandle(restricted[0]);
    if (token[0]) kernel.symbols.CloseHandle(token[0]);
    security.close();
    kernel.close();
  }
}

const home = process.env.HOME;
const profile = join(home, ".wisa", "studio");
const agent = join(profile, "agent");
const plugins = join(profile, "plugins");
const modules = join(plugins, "node_modules");
const cwd = join(home, "workspace");
const target = join(home, "linked-pack");
const healthy = "wisa-readable-pack";
const denied = "wisa-denied-pack";
await mkdir(join(modules, healthy), { recursive: true });
await mkdir(cwd);
await mkdir(target);
createUntrustedJunction(target, join(modules, denied));
for (const [name, dir] of [[denied, target], [healthy, join(modules, healthy)]]) {
  await Bun.write(join(dir, "package.json"), JSON.stringify({ name, version: "1.0.0", omp: { extensions: ["command.ts"] } }));
  await Bun.write(join(dir, "command.ts"), "export default pi => pi.registerCommand(" + JSON.stringify(name) +
    ", { description: 'Release fixture', handler: async () => {} });");
}
await Bun.write(join(plugins, "package.json"), JSON.stringify({ dependencies: { [denied]: "1.0.0", [healthy]: "1.0.0" } }));
const manifest = join(modules, denied, "package.json");
if ((await Bun.file(manifest).json()).name !== denied) throw new Error("Fixture junction is not normally readable");
const preload = join(home, "guard.ts");
await Bun.write(preload, ${JSON.stringify(redirectionGuard)});
const child = Bun.spawn([process.execPath, "--no-env-file", "--preload", preload,
  resolve("packages/coding-agent/src/cli.ts"), "--mode", "rpc-ui", "--no-auto-resume"], {
  cwd,
  stdin: "pipe", stdout: "pipe", stderr: "pipe",
  env: { ...process.env, WISA_TEST_DENIED_MANIFEST: manifest, PI_CONFIG_DIR: ".wisa/studio",
    PI_PROJECT_CONFIG_DIR: ".wisa", PI_CODING_AGENT_DIR: agent, PI_CONFIG_SOURCES: "native",
    PI_NO_PTY: "1", PI_NOTIFICATIONS: "off", PI_DEBUG_STARTUP: "1", OMP_LOG_LEVEL: "warn", WISA_STUDIO_DEFAULTS: "1" },
});
const stderr = new Response(child.stderr).text();
const deadline = AbortSignal.timeout(${pluginRpcTimeout});
let ready = false;
let exitBeforeCleanup;
let answer;
try {
  for await (const frame of readJsonl(child.stdout, deadline)) {
    if (frame.type === "ready") {
      ready = true;
      child.stdin.write('{"id":"pack-commands","type":"get_available_commands"}\n');
      await child.stdin.flush();
    } else if (frame.type === "response" && frame.id === "pack-commands") {
      answer = frame;
      break;
    }
  }
} finally {
  exitBeforeCleanup = child.exitCode;
  if (exitBeforeCleanup === null) child.kill();
  await child.exited;
}
if (!answer?.success) {
  const outcome = deadline.aborted ? "timed out" : "did not serve commands";
  throw new Error("Core RPC " + outcome + " (ready=" + ready + ", exit=" + exitBeforeCleanup + "):\n" +
    (answer?.error ? answer.error + "\n" : "") + (await stderr));
}
const logs = join(profile, "logs");
const entries = [];
for (const log of await readdir(logs)) {
  const text = await Bun.file(join(logs, log)).text();
  entries.push(...text.trim().split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line)));
}
console.log(JSON.stringify({ commands: answer.data.commands.map(command => command.name),
  warnings: entries.filter(entry => entry.level === "warn" && entry.message === "plugins: skipping unreadable plugin") }));
`;

describe.skipIf(!coreReleaseRoot)("native platform behavior of the pinned Core", () => {
	beforeAll(async () => {
		if (!coreReleaseRoot || !isAbsolute(coreReleaseRoot)) throw new Error("WISA_CORE_ROOT must be absolute");
		const { stdout } = await exec("git", ["-C", coreReleaseRoot, "rev-parse", "HEAD"], { env, timeout: 5_000 });
		expect(stdout.trim()).toBe(process.env.WISA_RELEASE_CORE_SHA ?? corePin.commit);
		const addon = join(
			coreReleaseRoot,
			"packages",
			"natives",
			"native",
			`pi_natives.${process.platform}-${process.arch}.node`,
		);
		expect((await stat(addon)).size).toBeGreaterThan(0);
	});

	it(
		"discards partial stdin commands and here-docs at the Bash input limit",
		() => {
			return runRustRegression(
				"omp-shell",
				"testkit::suites::input_limit::overlong_stdin_discards_pending_script_commands_but_eof_does_not",
			);
		},
		cargoTimeout + 2_000,
	);

	it.skipIf(!macos)(
		"does not expose text in the macOS Screen Sharing modifier refusal",
		() => {
			return runRustRegression(
				"omp-natives",
				"desktop::macos::input::tests::remote_takeover_presses_modifier_keys_and_background_refuses_without_quoting",
			);
		},
		cargoTimeout + 2_000,
	);

	it.skipIf(!macos)(
		"opens a macOS fixture app by its unmarked display name",
		async () => {
			const { expected, marker, ...opened } = (await probe(macosApplicationName)) as {
				expected: { listed: string; opened: string; path: string };
				marker: string;
			};
			expect(opened).toEqual(expected);
			expect(marker).toBe("started");
		},
		probeTimeout,
	);

	it.skipIf(!unix)(
		"releases the Unix file lock before an inheriting child execs",
		async () => {
			expect(await probe(unixFileLock)).toEqual({
				heldBeforeRelease: true,
				heldAfterRelease: false,
				reacquiredBeforeExec: true,
			});
		},
		probeTimeout,
	);

	it.skipIf(!windows)(
		"explains Windows input refusal when the target integrity token is unreadable",
		() => {
			return runRustRegression(
				"omp-natives",
				"desktop::win32::window::tests::refuses_input_when_target_integrity_token_is_unreadable",
			);
		},
		cargoTimeout + 2_000,
	);

	it.skipIf(!windows)(
		"uses Git Bash paths and executable suffixes in the Windows Bash tool",
		async () => {
			expect(await probe(windowsShellPaths)).toEqual(["java", "git-env", "shebang", "host-temp"]);
		},
		probeTimeout,
	);

	it.skipIf(!windows)(
		"labels a redirected file using Windows path separators",
		async () => {
			const result = (await probe(windowsRedirectLabel)) as { label?: string; expected: string };
			expect(result).toEqual({
				exitCode: 0,
				label: result.expected,
				expected: result.expected,
				data: "release-note",
				open: false,
			});
		},
		probeTimeout,
	);

	it.skipIf(!windows)(
		"warns and starts RPC despite a junction refused by Windows",
		async () => {
			const { commands, warnings } = (await probe(windowsPluginStartup, pluginProbeTimeout)) as {
				commands: string[];
				warnings: unknown[];
			};
			expect(commands).toContain("wisa-readable-pack");
			expect(commands).not.toContain("wisa-denied-pack");
			expect(warnings).toContainEqual(expect.objectContaining({ name: "wisa-denied-pack", code: "EUNKNOWN" }));
			expect(warnings).not.toContainEqual(expect.objectContaining({ name: "wisa-readable-pack" }));
		},
		pluginProbeTimeout + 17_000,
	);

	it.skipIf(!windows)(
		"does not launch Store aliases even when they are the only Windows Python candidates",
		() => {
			return runCoreRegression(
				"packages/coding-agent/test/core/python-kernel-env.test.ts",
				/excludes Microsoft Store aliases without hiding installed Pythons|reports no interpreter when only Microsoft Store aliases are present/,
				2,
			);
		},
		20_000,
	);
});
