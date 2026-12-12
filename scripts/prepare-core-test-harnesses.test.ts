import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const script = fileURLToPath(new URL("./prepare-core-test-harnesses.mjs", import.meta.url));

it("prepares runnable library/integration harnesses and obash atomically, including a warm rebuild", async () => {
	const root = await mkdtemp(path.join(os.tmpdir(), "wisa-harness-test-"));
	try {
		const packages = ["shell", "natives", "vcs", "builtins", "edit", "iso"];
		await writeFile(
			path.join(root, "Cargo.toml"),
			`[workspace]\nmembers = [${packages.map(name => `"${name}"`).join(",")} ]\nresolver = "3"\n[profile.ci]\ninherits = "dev"\n`,
		);
		for (const name of packages) {
			await mkdir(path.join(root, name, "src"), { recursive: true });
			await writeFile(
				path.join(root, name, "Cargo.toml"),
				`[package]\nname = "omp-${name}"\nversion = "0.1.0"\nedition = "2024"\n${name === "natives" ? '[lib]\nname = "pi_natives"\ncrate-type = ["cdylib"]\n' : ""}`,
			);
			await writeFile(path.join(root, name, "src/lib.rs"), "#[test]\nfn proof() { assert_eq!(2 + 2, 4); }\n");
		}
		await mkdir(path.join(root, "shell/src/bin"));
		await writeFile(path.join(root, "shell/src/bin/obash.rs"), 'fn main() { println!("native-obash"); }\n');
		for (const [name, targets] of [
			["shell", ["obash"]],
			["edit", ["hashline_patcher", "hashline_parse"]],
		] as const) {
			await mkdir(path.join(root, name, "tests"));
			for (const target of targets) {
				await writeFile(
					path.join(root, name, "tests", `${target}.rs`),
					target === "obash"
						? '#[test]\nfn proof() { assert!(std::path::Path::new(env!("CARGO_BIN_EXE_obash")).is_file()); }\n'
						: "#[test]\nfn proof() { assert_eq!(2 + 2, 4); }\n",
				);
			}
		}
		const lock = spawnSync("cargo", ["generate-lockfile", "--offline"], {
			cwd: root,
			encoding: "utf8",
			timeout: 10000,
		});
		expect(lock.status, lock.stderr).toBe(0);
		const output = path.join(root, "environment");
		const run = () =>
			spawnSync(process.execPath, [script], {
				cwd: root,
				env: { ...process.env, GITHUB_ENV: output, CARGO_TARGET_DIR: path.join(root, "target") },
				encoding: "utf8",
				timeout: 30000,
			});
		const cold = run();
		expect(cold.status, cold.stderr).toBe(0);
		const env = await readFile(output, "utf8");
		const entries = Object.fromEntries(
			env
				.trim()
				.split("\n")
				.map(line => {
					const equals = line.indexOf("=");
					return [line.slice(0, equals), line.slice(equals + 1)];
				}),
		);
		expect(Object.keys(entries).sort()).toEqual([
			"CARGO_BIN_EXE_obash",
			"WISA_CORE_BUILTINS_TEST",
			"WISA_CORE_DESKTOP_TEST",
			"WISA_CORE_EDIT_TEST",
			"WISA_CORE_HASHLINE_PARSE_TEST",
			"WISA_CORE_HASHLINE_PATCHER_TEST",
			"WISA_CORE_ISO_TEST",
			"WISA_CORE_OBASH_TEST",
			"WISA_CORE_SHELL_TEST",
			"WISA_CORE_VCS_TEST",
		]);
		for (const [key, executable] of Object.entries(entries)) {
			const proof = spawnSync(executable, [], { encoding: "utf8", timeout: 5000 });
			expect(proof.status, proof.stderr).toBe(0);
			expect(proof.stdout).toContain(key === "CARGO_BIN_EXE_obash" ? "native-obash" : "1 passed");
		}
		await writeFile(output, "");
		const warm = run();
		expect(warm.status, warm.stderr).toBe(0);
		expect(await readFile(output, "utf8")).toBe(env);
		await unlink(path.join(root, "edit/tests/hashline_parse.rs"));
		await writeFile(output, "existing=value\n");
		const failed = run();
		expect(failed.status).not.toBe(0);
		expect(await readFile(output, "utf8")).toBe("existing=value\n");
	} finally {
		await rm(root, { recursive: true, force: true });
	}
}, 60000);
