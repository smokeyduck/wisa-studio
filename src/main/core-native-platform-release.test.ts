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
const pluginCompileTimeout = 90_000;
const pluginProbeTimeout = pluginCompileTimeout + pluginRpcTimeout + 15_000;

async function runRustRegression(
	pkg: "omp-shell" | "omp-natives" | "omp-vcs" | "omp-builtins" | "omp-edit" | "omp-iso",
	title: string,
	runIgnored = false,
): Promise<void> {
	// Run the exact harness emitted by the workflow, without a second Cargo build.
	const harnessKey = {
		"omp-shell": "WISA_CORE_SHELL_TEST",
		"omp-natives": "WISA_CORE_DESKTOP_TEST",
		"omp-vcs": "WISA_CORE_VCS_TEST",
		"omp-builtins": "WISA_CORE_BUILTINS_TEST",
		"omp-edit": "WISA_CORE_EDIT_TEST",
		"omp-iso": "WISA_CORE_ISO_TEST",
	}[pkg];
	const harness = harnessKey ? process.env[harnessKey] : undefined;
	const executable = harness ?? "cargo";
	const args = harness
		? [title, "--exact", "--nocapture"]
		: ["test", "--locked", "--profile", "ci", "-p", pkg, "--lib", title, "--", "--exact", "--nocapture"];
	if (runIgnored) args.push("--ignored");
	const isolatedX11 =
		title === "desktop::linux::x11::mpx::tests::a_client_catching_up_late_finds_no_slave_on_an_unannounced_master";
	const { stdout } = await exec(
		isolatedX11 ? "bash" : executable,
		isolatedX11 ? [join(process.cwd(), "scripts/run-core-x11-regression.sh"), executable, ...args] : args,
		{
			cwd: coreReleaseRoot,
			env: { ...process.env, CARGO_TERM_COLOR: "never" },
			timeout: cargoTimeout,
			killSignal: "SIGKILL",
		},
	).catch((error: Error & { stdout?: string; stderr?: string }) => {
		throw new Error(`${error.message}\nstdout:\n${error.stdout ?? ""}\nstderr:\n${error.stderr ?? ""}`, {
			cause: error,
		});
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
const file = streams.list().find(stream => stream.kind === "file");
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
import { copyFile, mkdir, readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { readJsonl } from "./packages/utils/src/stream.ts";
import { COMPILED_EXTERNAL_DEPENDENCIES } from "./packages/coding-agent/scripts/compile-binary.ts";
import { createJsonParsePlugin } from "./packages/coding-agent/scripts/json-parse-plugin.ts";
import { createLegacyPiVirtualModulePlugin } from "./packages/coding-agent/scripts/legacy-pi-virtual-module.ts";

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
// Bundle before enabling mitigation: the source checkout's workspace junctions
// are untrusted too. Only the isolated plugin junction should be traversed at startup.
// Dynamic import is intentional: static CLI imports would run before the OS guard.
const entrypoint = join(home, "guarded-cli.ts");
await Bun.write(entrypoint, ${JSON.stringify(redirectionGuard)} + "\nconst { runCli } = await import(" +
  JSON.stringify(resolve("packages/coding-agent/src/cli.ts")) + ");\nawait runCli(process.argv.slice(2));\n");
const bundle = join(home, "bundle");
const nativeDir = join(bundle, "native");
await mkdir(nativeDir, { recursive: true });
const addon = "pi_natives." + process.platform + "-" + process.arch + ".node";
await copyFile(resolve("packages/natives/native", addon), join(nativeDir, addon));
// Real compilation needs a wall-clock deadline; fake timers cannot bound Bun.build.
const compileDeadline = setTimeout(() => {
  console.error("Guarded Core fixture compilation exceeded ${pluginCompileTimeout} ms");
  process.exit(1);
}, ${pluginCompileTimeout});
try {
  const output = await Bun.build({ entrypoints: [entrypoint], root: process.cwd(), outdir: bundle,
    target: "bun", format: "esm", splitting: true,
    naming: { entry: "[name].js", chunk: "chunks/[name]-[hash].[ext]" },
    external: [...COMPILED_EXTERNAL_DEPENDENCIES],
    plugins: [createJsonParsePlugin(), await createLegacyPiVirtualModulePlugin()] });
  if (!output.success) throw new Error("Guarded Core bundle failed: " + output.logs.join("\n"));
} finally {
  clearTimeout(compileDeadline);
}
const child = Bun.spawn([process.execPath, "--no-env-file", join(bundle, "guarded-cli.js"),
  "--mode", "rpc-ui", "--no-auto-resume"], {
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
		"rejects binary patches with the wrong result size before writing",
		() => runRustRegression("omp-natives", "hpatch::tests::rejects_a_result_of_another_size_before_writing"),
		cargoTimeout + 2_000,
	);

	it.skipIf(!windows)(
		"refuses out-of-range background scrolls before input",
		() =>
			runRustRegression(
				"omp-natives",
				"desktop::win32::input::tests::background_scroll_keeps_the_posted_wheel_range",
			),
		cargoTimeout + 2_000,
	);

	it(
		"keeps pipeline taps lossless and counts their bytes",
		() => runRustRegression("omp-shell", "shell::tests::session::pipe_tap_forwards_every_byte_and_counts_them"),
		cargoTimeout + 2_000,
	);

	it.skipIf(!windows)(
		"preserves user-intervened refusal when a held input releases after admission deadline",
		() =>
			runRustRegression(
				"omp-natives",
				"desktop::win32::activity::tests::admission_waits_for_quiet_bounded_by_the_deadline",
			),
		cargoTimeout + 2_000,
	);

	it.skipIf(!macos)(
		"posts the complete iPhone Mirroring scroll distance in bounded chunks",
		() =>
			runRustRegression(
				"omp-natives",
				"desktop::macos::input::tests::report_scroll_aims_once_then_posts_the_requested_distance_in_paced_chunks",
			),
		cargoTimeout + 2_000,
	);

	for (const [title, runIgnored] of [
		["oversized_second_axis_refuses_the_whole_scroll_plan", false],
		["wpf_provider_failure_before_send_leaves_the_scroll_to_the_fallback", false],
		["wpf_scroll_deadline_and_offset_readback", false],
		["set_value_writes_a_wpf_slider_as_a_number_and_a_combo_box_as_its_item", true],
		["press_acts_on_a_wpf_window_behind_another_and_leaves_it_there", true],
	] as const) {
		it.skipIf(!windows)(
			`preserves Windows WPF scroll contract: ${title}`,
			() => runRustRegression("omp-natives", `desktop::win32::ax::tests::${title}`, runIgnored),
			cargoTimeout + 2_000,
		);
	}

	for (const title of [
		"display_count_is_unknown_until_the_first_capture",
		"display_validation_never_trusts_cached_portal_geometry",
		"window_crop_scales_logical_bounds_to_buffer_pixels",
	]) {
		it.skipIf(process.platform !== "linux")(
			`preserves Wayland capture contract: ${title}`,
			() => runRustRegression("omp-natives", `desktop::linux::wayland::tests::${title}`),
			cargoTimeout + 2_000,
		);
	}

	for (const title of [
		"a_thumbless_web_slider_that_ignored_the_drag_takes_the_value_a_press_at_the_release_sets",
		"a_thumbless_slider_still_at_the_mirror_of_the_release_is_not_passed_off_as_moved",
	]) {
		it.skipIf(!macos)(
			`confirms macOS slider drag delivery: ${title}`,
			() => runRustRegression("omp-natives", `desktop::macos::input::tests::${title}`),
			cargoTimeout + 2_000,
		);
	}

	it.skipIf(!unix)(
		"retains all bounded streaming output under backpressure",
		() =>
			runRustRegression(
				"omp-shell",
				"shell::tests::session::streaming_output_backpressures_on_bounded_channel_without_loss",
			),
		cargoTimeout + 2_000,
	);
	it.skipIf(!unix)(
		"releases a cancelled job's FIFO before the next reader",
		() =>
			runRustRegression("omp-shell", "shell::tests::session::killed_job_releases_its_fifo_before_the_next_command"),
		cargoTimeout + 2_000,
	);
	it.skipIf(!unix)(
		"ignores read deadlines for regular files",
		() =>
			runRustRegression("omp-shell", "testkit::suites::read_timeout::read_timeout_has_no_effect_on_regular_files"),
		cargoTimeout + 2_000,
	);
	for (const title of [
		"a_still_screen_is_captured_from_the_last_frame_the_stream_sent",
		"the_stream_closes_once_it_has_been_idle_for_the_idle_time",
		"validation_replaces_the_kept_stream_when_the_layout_changed",
		"validation_keeps_the_kept_stream_when_the_layout_is_unchanged",
	]) {
		it.skipIf(process.platform !== "linux")(
			`preserves kept Wayland shares: ${title}`,
			() => runRustRegression("omp-natives", `desktop::linux::wayland::capture::share::tests::${title}`),
			cargoTimeout + 2_000,
		);
	}
	it.skipIf(!macos)(
		"reports the application displaced by a background open",
		() =>
			runRustRegression(
				"omp-natives",
				"desktop::applications::platform::tests::a_background_open_notes_the_app_it_came_in_front_of",
			),
		cargoTimeout + 2_000,
	);
	it.skipIf(!unix)(
		"keeps setsid forked commands alive across cancellation and teardown",
		() =>
			runRustRegression("omp-shell", "suites::tools::setsid_fork_returns_at_once_and_survives_cancel_and_teardown"),
		cargoTimeout + 2_000,
	);

	for (const title of [
		"stage_files_waits_for_another_process_to_release_the_index_lock",
		"commit_hooks_path_expands_home",
		"worktree_prune_keeps_locked_and_unsure_entries",
	]) {
		it.skipIf(title === "commit_hooks_path_expands_home" && !unix)(
			`preserves Git mutation contract: ${title}`,
			() => runRustRegression("omp-vcs", `git::mutate::tests::${title}`),
			cargoTimeout + 2_000,
		);
	}
	it.skipIf(!unix)(
		"replaces a destination directory symlink with mv -h",
		() =>
			runRustRegression("omp-builtins", "mv::tests::bsd_h_replaces_a_link_to_a_directory_instead_of_moving_into_it"),
		cargoTimeout + 2_000,
	);
	for (const title of [
		"a_back_reference_names_a_group_closed_in_its_own_alternative",
		"an_ere_back_reference_names_a_group_closed_in_its_own_alternative",
	]) {
		it(
			`rejects cross-branch regex backreferences: ${title}`,
			() => runRustRegression("omp-builtins", `bre::tests::${title}`),
			cargoTimeout + 2_000,
		);
	}
	for (const [pkg, title, host] of [
		["omp-shell", "sys::spawn::unix::warm::tests::a_served_job_keeps_the_agents_pythonunbuffered_to_itself", "unix"],
		["omp-shell", "sys::spawn::unix::warm::tests::a_relative_interpreter_keeps_its_virtual_environment", "unix"],
		["omp-vcs", "git::read::tests::checked_out_matches_only_what_heads_latest_move_wrote", "all"],
		["omp-vcs", "git::patch::tests::selective_commit_publishes_on_a_reftable_repository", "all"],
		["omp-builtins", "proc_match::tests::the_full_subject_names_a_process_without_a_command_line", "all"],
		["omp-builtins", "proc_match::tests::the_guard_counts_neither_a_zombie_nor_an_unread_command_line", "all"],
		["omp-shell", "shell::tests::builtins::utility_builtins_keep_non_utf8_operand_bytes", "linux"],
	] as const) {
		it.skipIf((host === "unix" && !unix) || (host === "linux" && process.platform !== "linux"))(
			`preserves native tool contract: ${title}`,
			() => runRustRegression(pkg, title),
			cargoTimeout + 2_000,
		);
	}
	it(
		"measures cursor save and restore escapes as zero width",
		() => runRustRegression("omp-natives", "text::tests::test_cursor_save_restore_are_zero_width"),
		cargoTimeout + 2_000,
	);
	it(
		"releases settled native edit buffers after close",
		() => runRustRegression("omp-natives", "edit::tests::preview_pass_releases_buffers_after_close"),
		cargoTimeout + 2_000,
	);
	it.skipIf(!macos)(
		"delivers keys to the current frontmost application's key window",
		() =>
			runRustRegression(
				"omp-natives",
				"desktop::macos::input::tests::the_frontmost_applications_key_window_is_where_its_keys_go",
			),
		cargoTimeout + 2_000,
	);
	it.skipIf(process.platform !== "linux")(
		"selects file holders across overlay device boundaries",
		() =>
			runRustRegression(
				"omp-builtins",
				"lsof::tests::unix::file_operand_off_its_directorys_device_lists_only_its_holder",
			),
		cargoTimeout + 2_000,
	);
	it.skipIf(!unix)(
		"reports a receiver stopped during rsync handshake as signalled",
		() =>
			runRustRegression(
				"omp-builtins",
				"rsync::session::tests::a_local_half_stopped_in_its_handshake_exits_as_signalled",
			),
		cargoTimeout + 2_000,
	);
	it(
		"keeps bracket context for oversized edit sources without parsing",
		() => runRustRegression("omp-edit", "diff_string::tests::oversized_source_keeps_bracket_context_without_parsing"),
		cargoTimeout + 2_000,
	);
	it.skipIf(!unix)(
		"isolates every warm-spare invocation as a fresh interpreter",
		() =>
			runRustRegression(
				"omp-shell",
				"sys::spawn::unix::warm::tests::a_spare_runs_every_kind_of_program_as_a_fresh_interpreter",
			),
		cargoTimeout + 2_000,
	);
	it.skipIf(!windows)(
		"removes directories carrying the Windows read-only attribute",
		() => runRustRegression("omp-builtins", "rm::tests::removes_directories_with_the_read_only_attribute"),
		cargoTimeout + 2_000,
	);
	it.skipIf(!unix)(
		"exports both Bash function spellings exactly once into nested shells",
		async () => {
			const title = "exported_function_reaches_children_once_in_nested_shell";
			const harness = process.env.WISA_CORE_OBASH_TEST;
			const { stdout } = await exec(
				harness ?? "cargo",
				harness
					? [title, "--exact", "--nocapture"]
					: [
							"test",
							"--locked",
							"--profile",
							"ci",
							"-p",
							"omp-shell",
							"--test",
							"obash",
							title,
							"--",
							"--exact",
							"--nocapture",
						],
				{ cwd: coreReleaseRoot, timeout: cargoTimeout, env: { ...process.env, CARGO_TERM_COLOR: "never" } },
			);
			expect(stdout.split(/\r?\n/)).toContain(`test ${title} ... ok`);
		},
		cargoTimeout + 2_000,
	);
	for (const [target, title] of [
		["hashline_patcher", "evicted_tag_from_this_session_is_refused_as_stale"],
		["hashline_patcher", "oldest_remembered_tag_is_stale_when_the_reply_issues_a_new_tag"],
		["hashline_patcher", "evicted_tag_that_another_file_holds_is_refused_as_other_file_tag"],
		["hashline_parse", "mismatch_messages_distinguish_stale_and_unrecognized_hashes"],
	] as const) {
		it(
			`preserves hashline integration contract: ${title}`,
			async () => {
				const harness =
					process.env[
						target === "hashline_patcher" ? "WISA_CORE_HASHLINE_PATCHER_TEST" : "WISA_CORE_HASHLINE_PARSE_TEST"
					];
				const { stdout } = await exec(
					harness ?? "cargo",
					harness
						? [title, "--exact"]
						: ["test", "--locked", "--profile", "ci", "-p", "omp-edit", "--test", target, title, "--", "--exact"],
					{ cwd: coreReleaseRoot, timeout: cargoTimeout, env: { ...process.env, CARGO_TERM_COLOR: "never" } },
				);
				expect(stdout.split(/\r?\n/)).toContain(`test ${title} ... ok`);
			},
			cargoTimeout + 2_000,
		);
	}
	it.skipIf(process.platform !== "linux")(
		"keeps late X11 clients off unannounced virtual masters",
		() =>
			runRustRegression(
				"omp-natives",
				"desktop::linux::x11::mpx::tests::a_client_catching_up_late_finds_no_slave_on_an_unannounced_master",
				true,
			),
		cargoTimeout + 2_000,
	);
	it.skipIf(!macos)(
		"reveals a symlink as the link in its own Finder folder",
		() =>
			runRustRegression(
				"omp-natives",
				"desktop::applications::platform::tests::a_revealed_symlink_is_selected_as_the_link_in_its_own_folder",
			),
		cargoTimeout + 2_000,
	);
	it.skipIf(!unix)(
		"reports the actual mkdir EEXIST diagnostic",
		() => runRustRegression("omp-builtins", "mkdir::tests::eexist_from_mkdir_is_file_exists"),
		cargoTimeout + 2_000,
	);
	for (const title of [
		"line_numbers_and_ranges_survive_a_ring_wrap",
		"reads_a_redirected_file_from_disk_and_again_once_it_is_rewritten",
		"drops_old_finished_streams_but_keeps_tapping_new_ones",
	]) {
		it(
			`preserves native job output streams: ${title}`,
			() => runRustRegression("omp-shell", `taps::tests::${title}`),
			cargoTimeout + 2_000,
		);
	}
	it.skipIf(!unix)(
		"ignores mtime-only changes while applying a non-Git symlink patch",
		() => runRustRegression("omp-iso", "diff::tests::added_symlink_patch_applies_as_symlink"),
		cargoTimeout + 2_000,
	);
	for (const title of [
		"a_thread_list_gone_from_proc_finds_the_children_by_their_parent",
		"a_thread_that_left_before_its_children_were_read_loses_no_child",
	]) {
		it.skipIf(process.platform !== "linux")(
			`retains process descendants after vanished threads: ${title}`,
			() => runRustRegression("omp-shell", `proctree::tests::${title}`),
			cargoTimeout + 2_000,
		);
	}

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
