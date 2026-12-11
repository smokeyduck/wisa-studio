import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { isAbsolute } from "node:path";

const output = process.env.GITHUB_ENV;
if (!output) throw new Error("Set GITHUB_ENV to record the Core test harness paths");

const harnesses = [
	["omp-shell", "WISA_CORE_SHELL_TEST"],
	["omp-natives", "WISA_CORE_DESKTOP_TEST"],
	["omp-vcs", "WISA_CORE_VCS_TEST"],
	["omp-builtins", "WISA_CORE_BUILTINS_TEST"],
	["omp-edit", "WISA_CORE_EDIT_TEST"],
	["omp-iso", "WISA_CORE_ISO_TEST"],
	["omp-shell", "WISA_CORE_OBASH_TEST", "obash"],
	["omp-edit", "WISA_CORE_HASHLINE_PATCHER_TEST", "hashline_patcher"],
	["omp-edit", "WISA_CORE_HASHLINE_PARSE_TEST", "hashline_parse"],
];
for (const [crate, key, target] of harnesses) {
	const result = spawnSync(
		"cargo",
		[
			"test",
			"--locked",
			"--profile",
			"ci",
			"-p",
			crate,
			...(target ? ["--test", target] : ["--lib"]),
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
		throw new Error(`Expected exactly one ${crate} ${target ?? "library"} test executable`);
	}
	appendFileSync(output, `${key}=${executable}\n`);
}

// Cargo normally injects this runtime path when launching integration tests.
// A directly executed libtest harness needs the matching non-test binary too.
const obash = spawnSync("cargo", [
	"build", "--locked", "--profile", "ci", "-p", "omp-shell", "--bin", "obash", "--message-format=json-render-diagnostics",
], { encoding: "utf8", maxBuffer: 32 * 1024 * 1024, stdio: ["ignore", "pipe", "inherit"] });
if (obash.error) throw obash.error;
if (obash.status !== 0) throw new Error(`Cargo could not build obash (${obash.signal ?? obash.status})`);
const binaries = obash.stdout.split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line))
	.filter((message) => message.reason === "compiler-artifact" && message.target.name === "obash"
		&& message.target.kind.includes("bin") && message.executable)
	.map((message) => message.executable);
if (binaries.length !== 1 || !isAbsolute(binaries[0]) || /[\r\n]/.test(binaries[0])) {
	throw new Error("Expected exactly one obash binary executable");
}
appendFileSync(output, `CARGO_BIN_EXE_obash=${binaries[0]}\n`);
