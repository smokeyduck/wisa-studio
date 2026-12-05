import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { isAbsolute } from "node:path";

const output = process.env.GITHUB_ENV;
if (!output) throw new Error("Set GITHUB_ENV to record the Core test harness paths");

const harnesses = [["omp-shell", "WISA_CORE_SHELL_TEST"]];
if (process.platform !== "linux") harnesses.push(["omp-natives", "WISA_CORE_DESKTOP_TEST"]);
for (const [crate, key] of harnesses) {
	const result = spawnSync(
		"cargo",
		[
			"test",
			"--locked",
			"--profile",
			"ci",
			"-p",
			crate,
			"--lib",
			"--no-run",
			"--message-format=json-render-diagnostics",
		],
		{ encoding: "utf8", maxBuffer: 32 * 1024 * 1024, stdio: ["ignore", "pipe", "inherit"] },
	);
	if (result.error) throw result.error;
	if (result.status !== 0) throw new Error(`Cargo could not build ${crate} tests (${result.signal ?? result.status})`);
	const executables = [];
	for (const line of result.stdout.split(/\r?\n/)) {
		if (!line) continue;
		const message = JSON.parse(line);
		if (message.reason === "compiler-artifact" && message.profile.test && message.executable) {
			executables.push(message.executable);
		}
	}
	const [executable] = executables;
	if (executables.length !== 1 || !isAbsolute(executable) || /[\r\n]/.test(executable)) {
		throw new Error(`Expected exactly one ${crate} library test executable`);
	}
	appendFileSync(output, `${key}=${executable}\n`);
}
