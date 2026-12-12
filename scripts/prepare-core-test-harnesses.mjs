import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import { fileURLToPath } from "node:url";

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
function main() {
	const output = process.env.GITHUB_ENV;
	if (!output) throw new Error("Set GITHUB_ENV to record the Core test harness paths");
	// Resolve all selected packages together so Cargo unifies dependency features.
	// Integration tests also build the non-test obash binary they execute.
	const result = spawnSync("cargo", [
		"test", "--locked", "--profile", "ci", "--no-run", "--message-format=json-render-diagnostics",
		...Array.from(new Set(harnesses.map(([crate]) => crate))).flatMap(crate => ["-p", crate]),
		"--lib", ...harnesses.filter(([, , target]) => target).flatMap(([, , target]) => ["--test", target]),
	], { encoding: "utf8", maxBuffer: 32 * 1024 * 1024, stdio: ["ignore", "pipe", "inherit"] });
	if (result.error) throw result.error;
	if (result.status !== 0) throw new Error(`Cargo could not build Core test harnesses (${result.signal ?? result.status})`);
	const artifacts = result.stdout.split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line))
		.filter(message => message.reason === "compiler-artifact" && message.executable);
	const entries = harnesses.map(([crate, key, target]) => {
		const name = target ?? (crate === "omp-natives" ? "pi_natives" : crate.replaceAll("-", "_"));
		return [key, artifacts.filter(message => message.profile.test && message.target.name === name
			&& message.target.kind.includes(target ? "test" : crate === "omp-natives" ? "cdylib" : "lib"))];
	});
	entries.push(["CARGO_BIN_EXE_obash", artifacts.filter(message => !message.profile.test
		&& message.target.name === "obash" && message.target.kind.includes("bin"))]);
	const lines = entries.map(([key, matches]) => {
		const executable = matches[0]?.executable;
		if (matches.length !== 1 || !isAbsolute(executable) || /[\r\n]/.test(executable)) {
			throw new Error(`Expected exactly one executable for ${key}`);
		}
		return `${key}=${executable}\n`;
	});
	appendFileSync(output, lines.join(""));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
