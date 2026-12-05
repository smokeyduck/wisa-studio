// Inspect Core as Git data. Never import or execute upstream code to inventory a release.
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const guiRoot = fileURLToPath(new URL("../", import.meta.url));
const guiRepo = "smokeyduck/wisa-studio";
const coreRepo = "smokeyduck/oh-my-pi";
const reviewName = "core-release-review.json";
const shaPattern = /^[0-9a-f]{40}$/;
const agent = "packages/coding-agent/src/";
const rpcTypes = `${agent}modes/rpc/rpc-types.ts`;
const events = `${agent}session/agent-session-events.ts`;
const toolNames = `${agent}tools/builtin-names.ts`;

function capture(command, args, cwd) {
	return execFileSync(command, args, { cwd, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
}

function requireSha(sha, label) {
	if (typeof sha !== "string" || !shaPattern.test(sha)) throw new Error(`Invalid ${label} Core SHA`);
	return sha;
}

function pin(value, label) {
	if (value?.repo !== coreRepo) throw new Error(`${label} pin must reference ${coreRepo}`);
	return requireSha(value.commit, label);
}

function gh(endpoint) {
	return JSON.parse(capture("gh", ["api", "--method", "GET", endpoint], guiRoot));
}

function publishedBaseline() {
	const release = gh(`repos/${guiRepo}/releases/latest`);
	const tag = release.tag_name;
	if (!/^v\d+\.\d+\.\d+$/.test(tag) || release.draft !== false || release.prerelease !== false || !release.published_at) {
		throw new Error("Cannot identify the current public stable Wisa release");
	}
	const { sha } = gh(`repos/${guiRepo}/commits/${tag}`);
	if (typeof sha !== "string" || !shaPattern.test(sha)) throw new Error(`Cannot resolve the GUI commit for ${tag}`);
	const { content, encoding } = gh(`repos/${guiRepo}/contents/sidecar-source.json?ref=${sha}`);
	if (encoding !== "base64" || !content) throw new Error(`Cannot read the published Core pin for ${tag}`);
	return { tag, guiSha: sha, coreSha: pin(JSON.parse(Buffer.from(content, "base64").toString("utf8")), tag) };
}

function git(root, args) {
	return capture("git", args, root);
}

function area(file) {
	if (/(^|\/)changelog\.md$/i.test(file)) return "release-notes";
	if (file.startsWith(`${agent}modes/rpc/`) || file === events) return "rpc-and-events";
	if (file.startsWith(`${agent}slash-commands/`)) return "slash-commands";
	if (file.startsWith(agent) && /(?:^|[/-])settings(?:-(?:defs|schema|ui))?\.ts$/.test(file)) return "settings";
	if (file.startsWith(`${agent}tools/`) || file.startsWith(`${agent}extensibility/`)) return "tools-and-extensions";
	if (file.startsWith(`${agent}session/`) || file.startsWith("packages/agent/")) return "session-and-agent";
	if (/^packages\/(?:ai|catalog)\//.test(file)) return "models-and-providers";
	return "other-core-changes";
}

function cue(file, group, line) {
	if (group === "release-notes") return /^[-*] \S/.test(line);
	if (file === rpcTypes || file === events) return /\b(?:type|command):\s*["']|^export (?:interface|type) /.test(line);
	if (group === "slash-commands") return /\b(?:name|aliases|textModeExecutable):/.test(line);
	if (group === "settings") return /\b(?:id|tuiOnly):/.test(line);
	if (file === toolNames) return /^\s*["'][\w-]+["'],?\s*$|^\s*export const (?:BUILTIN|HIDDEN)_TOOL_NAMES/.test(line);
	return false;
}

function id(group, ...parts) {
	return `${group}:${createHash("sha256").update(JSON.stringify(parts)).digest("hex").slice(0, 20)}`;
}

export function inspectCoreDelta(root, base, target, guiContract = "") {
	requireSha(base, "baseline");
	requireSha(target, "candidate");
	if (base === target) return [];
	const guiNames = new Set([...guiContract.matchAll(/\b(?:type|command):\s*["']([\w-]+)["']/g)].map(match => match[1]));
	const common = ["diff", "--no-ext-diff", "--no-textconv", "--no-renames", base, target];
	const files = git(root, [...common, "--name-only", "-z", "--"]).split("\0").filter(Boolean);
	const groups = new Map();
	const highlighted = [];
	for (const file of files) {
		const group = area(file);
		let paths = groups.get(group);
		if (!paths) groups.set(group, (paths = []));
		paths.push(file);
		if (group === "release-notes" || file === rpcTypes || file === events || file === toolNames ||
			group === "slash-commands" || group === "settings") highlighted.push(file);
	}
	const items = [...groups].map(([group, paths]) => ({
		id: `area:${group}`,
		kind: "area",
		area: group,
		paths,
	}));
	for (const file of highlighted) {
		const group = area(file);
		const patch = git(root, [...common, "--unified=0", "--", `:(literal)${file}`]);
		const changed = new Map();
		let inHunk = false;
		for (const row of patch.split("\n")) {
			if (row.startsWith("@@ ")) inHunk = true;
			if (!inHunk || (row[0] !== "+" && row[0] !== "-")) continue;
			const line = row.slice(1).trim();
			if (!cue(file, group, line)) continue;
			changed.set(line, (changed.get(line) ?? 0) + (row[0] === "+" ? 1 : -1));
		}
		for (const [line, net] of changed) {
			if (!net) continue;
			const change = net > 0 ? "added" : "removed";
			const rpcName = (file === rpcTypes || file === events) && line.match(/\b(?:type|command):\s*["']([\w-]+)["']/)?.[1];
			const guiDeclaration = rpcName ? (guiNames.has(rpcName) ? "declared" : "not-declared") : undefined;
			items.push({ id: id(group, file, change, line), kind: "signal", area: group, paths: [file], change, line, guiDeclaration });
		}
	}
	return items;
}

const proofPath = /^src\/(?:[\w.-]+\/)*[\w.-]+\.test\.tsx?$/;
const sourcePath = /^src\/(?:[\w.-]+\/)*[\w.-]+\.tsx?$/;
const validPath = (file, pattern) => typeof file === "string" && pattern.test(file) &&
	!file.split("/").some(part => part === "." || part === "..");

export function reviewDelta(items, review, base, target, isFile) {
	const errors = [];
	const proofs = new Set();
	if (!items.length) return { errors, proofs: [] };
	const decisions = review?.decisions;
	if (review?.base !== base || review?.target !== target || !decisions || typeof decisions !== "object" || Array.isArray(decisions)) {
		return { errors: [`${reviewName} must contain decisions for exactly ${base} → ${target}`], proofs: [] };
	}
	const remaining = new Set(Object.keys(decisions));
	for (const item of items) {
		remaining.delete(item.id);
		const decision = Object.hasOwn(decisions, item.id) ? decisions[item.id] : undefined;
		if (!decision || typeof decision.reason !== "string" || !decision.reason.trim()) {
			errors.push(`${item.id}: missing decision and rationale`);
			continue;
		}
		if (decision.status === "outside-desktop") continue;
		if (!["desktop", "generic", "core"].includes(decision.status)) {
			errors.push(`${item.id}: unresolved status`);
			continue;
		}
		if (decision.status === "desktop" && (!Array.isArray(decision.source) || !decision.source.length ||
			decision.source.some(file => !validPath(file, sourcePath) || proofPath.test(file) || !isFile(file)))) {
			errors.push(`${item.id}: desktop support needs existing application source paths`);
		}
		if (!Array.isArray(decision.tests) || !decision.tests.length ||
			decision.tests.some(file => !validPath(file, proofPath) || !isFile(file))) {
			errors.push(`${item.id}: support needs existing focused Vitest files under src/`);
			continue;
		}
		for (const file of decision.tests) proofs.add(file);
	}
	for (const extra of remaining) errors.push(`Unknown decision: ${JSON.stringify(extra)}`);
	return { errors, proofs: [...proofs].sort() };
}

function readReview() {
	try {
		return JSON.parse(readFileSync(path.join(guiRoot, reviewName), "utf8"));
	} catch (error) {
		if (error.code !== "ENOENT") throw error;
	}
}

function isGuiFile(file) {
	return statSync(path.join(guiRoot, file), { throwIfNoEntry: false })?.isFile() ?? false;
}

function runProofs(tests, root, target) {
	if (!tests.length) return;
	const env = { ...process.env, WISA_CORE_ROOT: root, WISA_RELEASE_CORE_SHA: target };
	delete env.GH_TOKEN;
	delete env.GITHUB_TOKEN;
	const platform = "src/main/core-platform-release.test.ts";
	if (process.platform === "linux" && tests.includes(platform)) {
		// Mount a private /proc for the mapped-addon proof before Bun or Vitest start.
		// Run all test code at the caller's UID/GID, never as root.
		const uid = process.getuid();
		const gid = process.getgid();
		if (uid === 0 || gid === 0) throw new Error("Run Core compatibility proofs as a non-root user");
		const result = spawnSync("/usr/bin/sudo", [
			"-n", "/usr/bin/unshare", "--pid", "--fork", "--mount-proc", "--kill-child", "--",
			"/usr/bin/setpriv", "--reuid", String(uid), "--regid", String(gid), "--init-groups", "--no-new-privs", "--",
			"/usr/bin/env", "-i", `PATH=${env.PATH}`, `HOME=${env.HOME}`, `WISA_CORE_ROOT=${root}`, `WISA_RELEASE_CORE_SHA=${target}`,
			"/usr/bin/timeout", "--signal=KILL", "120s", "bun", "x", "vitest", "run", platform,
		], { cwd: guiRoot, env, stdio: "inherit" });
		assertProofResult(result);
		tests = tests.filter(file => file !== platform);
	}
	if (tests.length) {
		// On macOS and Windows native jobs, parallel cold Bun source launches can starve
		// Core's subprocess fixtures before their fixed protocol deadlines.
		const workers = process.platform === "linux" ? [] : ["--maxWorkers=1"];
		assertProofResult(spawnSync("bun", ["x", "vitest", "run", ...workers, ...tests], { cwd: guiRoot, env, stdio: "inherit" }));
	}
}

function assertProofResult(result) {
	if (result.error) throw result.error;
	if (result.status !== 0) throw new Error(`Core compatibility tests failed (${result.signal ?? result.status})`);
}

function main() {
	const { values } = parseArgs({ options: { report: { type: "boolean" }, prove: { type: "boolean" } } });
	if (values.report && values.prove) throw new Error("Use --report or --prove, not both");
	const guiPin = pin(JSON.parse(readFileSync(path.join(guiRoot, "sidecar-source.json"), "utf8")), "Wisa");
	const target = requireSha(process.env.WISA_RELEASE_CORE_SHA ?? guiPin, "candidate");
	const baseline = publishedBaseline();
	const base = baseline.coreSha;
	const root = path.resolve(process.env.WISA_CORE_ROOT ?? path.join(guiRoot, "../.."));
	if (base !== target) {
		git(root, ["cat-file", "-e", `${target}^{commit}`]);
		if (spawnSync("git", ["cat-file", "-e", `${base}^{commit}`], { cwd: root, stdio: "ignore" }).status !== 0) {
			git(root, ["fetch", "--quiet", "--no-tags", "--no-write-fetch-head", "--depth=1", `https://github.com/${coreRepo}.git`, base]);
		}
		git(root, ["cat-file", "-e", `${base}^{commit}`]);
	}
	const guiContract = base === target ? "" : readFileSync(path.join(guiRoot, "src/shared/rpc-types.ts"), "utf8");
	const items = inspectCoreDelta(root, base, target, guiContract);
	const { errors, proofs } = reviewDelta(items, items.length ? readReview() : null, base, target, isGuiFile);
	const report = { baseline, target, items, errors, proofs };
	console.log(JSON.stringify(report, null, 2));
	if (values.report) return;
	if (errors.length) throw new Error("Unresolved Core compatibility changes. Implement missing GUI support and rerun check:core-release.");
	if (values.prove && proofs.length) {
		if (git(root, ["rev-parse", "HEAD"]).trim() !== target) {
			throw new Error(`Compatibility proofs require a Core checkout at ${target}`);
		}
		runProofs(proofs, root, target);
	} else if (!values.prove && process.env.GITHUB_OUTPUT) {
		appendFileSync(process.env.GITHUB_OUTPUT, `proofs_needed=${proofs.length > 0}\n`);
	}
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	try {
		main();
	} catch (error) {
		console.error(`Core release gate: ${error.message}`);
		process.exitCode = 1;
	}
}
