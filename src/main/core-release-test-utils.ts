import { execFile } from "node:child_process";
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
	try {
		const env = { ...systemEnv(), HOME: home, USERPROFILE: home, NO_COLOR: "1" };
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
		await rm(home, { recursive: true, force: true });
	}
}
