// Build once on main, promote only the exact native-proven bytes to a draft.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import * as fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const repository = "smokeyduck/wisa-studio";
const platforms = {
	"windows-release-candidate": ["windows"],
	"linux-release-candidate": ["linux"],
	"macos-release-candidate-arm64": ["macos-arm64"],
	"macos-release-candidate-x64": ["macos-x64"],
};
const workflows = {
	"release-windows.yml": ["windows-release-candidate"],
	"release-linux.yml": ["linux-release-candidate"],
	"release-macos.yml": ["macos-release-candidate-arm64", "macos-release-candidate-x64"],
};
const require = createRequire(import.meta.url);

function run(command, args, options = {}) {
	const result = spawnSync(command, args, { encoding: "utf8", maxBuffer: 16 * 1024 * 1024, ...options });
	if (result.error) throw result.error;
	assert.equal(result.status, 0, `${command} failed: ${result.stderr ?? ""}`);
	return result.stdout;
}
async function runAsync(command, args, stdio) {
	await new Promise((resolve, reject) => {
		const child = spawn(command, args, { stdio });
		child.once("error", reject);
		child.once("close", code => code === 0 ? resolve() : reject(new Error(`${command} exited ${code}`)));
	});
}
function api(endpoint) {
	return JSON.parse(run("gh", ["api", endpoint]));
}
function sha(value) {
	assert.match(value, /^[a-f0-9]{40}$/);
	return value;
}
async function hash(file, algorithm, encoding = "hex") {
	const digest = createHash(algorithm);
	for await (const chunk of createReadStream(file)) digest.update(chunk);
	return digest.digest(encoding);
}

export function validateRun(candidate, workflow, guiSha) {
	assert.ok(workflows[workflow], "Unknown release workflow");
	assert.equal(candidate.repository?.full_name, repository);
	assert.equal(candidate.head_repository?.full_name, repository);
	assert.equal(candidate.path, `.github/workflows/${workflow}`);
	assert.equal(candidate.head_branch, "main");
	assert.equal(candidate.head_sha, sha(guiSha));
	assert.equal(candidate.event, "push");
	assert.equal(candidate.status, "completed");
	assert.equal(candidate.conclusion, "success");
}

function expectedNames(platform, version) {
	assert.match(version, /^\d+\.\d+\.\d+$/);
	const prefix = `wisa-studio-${version}`;
	if (platform === "windows") return [`${prefix}-setup.exe`, `${prefix}-setup.exe.blockmap`, `${prefix}-portable.exe`, "latest.yml"];
	if (platform === "linux") return [`${prefix}.AppImage`, `wisa-studio_${version}_amd64.deb`, "latest-linux.yml"];
	assert.match(platform, /^macos-(arm64|x64)$/);
	const arch = platform.slice(6);
	return [`${prefix}-${arch}.dmg`, `${prefix}-${arch}.zip`, "latest-mac.yml"];
}
function checkNames(names, platform, version) {
	// AppImage blockmaps are optional in electron-builder; all installers and feeds are mandatory.
	const required = expectedNames(platform, version);
	const allowed = platform === "linux" ? [...required, `wisa-studio-${version}.AppImage.blockmap`] : required;
	assert.ok(required.every(name => names.includes(name)), "Missing candidate installer or feed");
	assert.ok(names.every(name => allowed.includes(name)), "Unexpected candidate file");
	assert.equal(new Set(names).size, names.length, "Duplicate candidate file");
}
function feedName(platform) {
	return platform === "windows" ? "latest.yml" : platform === "linux" ? "latest-linux.yml" : "latest-mac.yml";
}
async function verifyFeed(directory, feed, platform, version, names) {
	assert.equal(feed.version, version, "Updater version differs from candidate");
	assert.ok(Array.isArray(feed.files) && feed.files.length > 0, "Missing updater files");
	const urls = feed.files.map(file => file.url);
	assert.equal(new Set(urls).size, urls.length, "Duplicate updater entry");
	for (const file of feed.files) {
		assert.ok(names.includes(file.url), "Updater references an absent or unsafe asset");
		const asset = path.join(directory, file.url);
		assert.equal((await fs.stat(asset)).size, file.size, "Updater size mismatch");
		assert.equal(await hash(asset, "sha512", "base64"), file.sha512, "Updater SHA-512 mismatch");
	}
	const suffix = platform === "windows" ? "-setup.exe" : platform === "linux" ? ".AppImage" : `-${platform.slice(6)}.dmg`;
	assert.ok(urls.some(url => url.endsWith(suffix)), "Updater has no primary installer");
	assert.ok(urls.includes(feed.path), "Legacy updater path is absent");
	assert.equal(feed.sha512, feed.files.find(file => file.url === feed.path).sha512, "Legacy updater digest differs");
}

export async function sealCandidate(directory, platform, guiSha, coreSha, proof) {
	const { version } = JSON.parse(await fs.readFile("package.json", "utf8"));
	const names = await fs.readdir(directory);
	checkNames(names, platform, version);
	const files = [];
	for (const name of names.sort()) {
		const file = path.join(directory, name);
		const stat = await fs.lstat(file);
		assert.ok(stat.isFile() && stat.size > 0, "Candidate must contain nonempty regular files");
		files.push({ name, size: stat.size, sha256: await hash(file, "sha256") });
	}
	const feed = require("js-yaml").load(await fs.readFile(path.join(directory, feedName(platform)), "utf8"));
	await verifyFeed(directory, feed, platform, version, names);
	const manifest = { schema: 1, repository, guiSha: sha(guiSha), coreSha: sha(coreSha), platform, version, proof, feed, files };
	await fs.writeFile(path.join(directory, "candidate.json"), `${JSON.stringify(manifest, null, 2)}\n`, { flag: "wx" });
	return manifest;
}

export async function verifyCandidate(directory, expected) {
	const manifest = JSON.parse(await fs.readFile(path.join(directory, "candidate.json"), "utf8"));
	assert.equal(manifest.schema, 1);
	assert.equal(manifest.repository, repository);
	for (const key of ["guiSha", "coreSha", "platform", "version"]) assert.equal(manifest[key], expected[key], `Candidate ${key} mismatch`);
	assert.equal(manifest.proof.runId, expected.runId, "Candidate came from a different run");
	assert.equal(manifest.proof.event, "push");
	assert.equal(manifest.proof.branch, "main");
	assert.equal(manifest.proof.nativeRuntime, true);
	const names = manifest.files.map(file => file.name);
	checkNames(names, manifest.platform, manifest.version);
	assert.deepEqual((await fs.readdir(directory)).sort(), [...names, "candidate.json"].sort());
	for (const file of manifest.files) {
		const target = path.join(directory, file.name);
		const stat = await fs.lstat(target);
		assert.ok(stat.isFile(), "Candidate contains a symlink or directory");
		assert.equal(stat.size, file.size, "Candidate size mismatch");
		assert.equal(await hash(target, "sha256"), file.sha256, "Candidate SHA-256 mismatch");
	}
	// Parsed feed is bound to the raw feed's SHA-256 by the authenticated artifact.
	await verifyFeed(directory, manifest.feed, manifest.platform, manifest.version, names);
	return manifest;
}

export function mergeMacFeeds(manifests) {
	assert.deepEqual(manifests.map(item => item.platform).sort(), ["macos-arm64", "macos-x64"]);
	const [first, second] = manifests;
	for (const key of ["version", "guiSha", "coreSha"]) assert.equal(first[key], second[key]);
	return { ...second.feed, files: [...second.feed.files, ...first.feed.files] };
}

function artifactList(runId) {
	// Only a handful of artifacts exist per platform run; paginate to avoid silently hiding a candidate.
	return JSON.parse(run("gh", ["api", "--paginate", "--slurp", `repos/${repository}/actions/runs/${runId}/artifacts?per_page=100`])).flatMap(page => page.artifacts);
}
function selectArtifacts(artifacts, names, guiSha, runId) {
	return names.map(name => {
		const matches = artifacts.filter(item => item.name === name && !item.expired);
		assert.equal(matches.length, 1, `Missing or ambiguous artifact ${name}`);
		const artifact = matches[0];
		assert.match(artifact.digest, /^sha256:[a-f0-9]{64}$/, "Artifact has no authenticated archive digest");
		assert.equal(artifact.workflow_run?.id, runId);
		assert.equal(artifact.workflow_run?.head_sha, guiSha);
		return artifact;
	});
}
async function findCandidate(workflow, guiSha, names) {
	const pages = JSON.parse(run("gh", ["api", "--paginate", "--slurp", `repos/${repository}/actions/workflows/${workflow}/runs?head_sha=${sha(guiSha)}&event=push&status=success&branch=main&per_page=100`]));
	for (const candidate of pages.flatMap(page => page.workflow_runs)) {
		validateRun(candidate, workflow, guiSha);
		const artifacts = artifactList(candidate.id);
		// Missing/expired artifacts are a cold-build miss, not permission to reuse other source.
		if (!names.every(name => artifacts.some(item => item.name === name && !item.expired))) continue;
		selectArtifacts(artifacts, names, guiSha, candidate.id);
		return String(candidate.id);
	}
	return "";
}
async function downloadArtifact(artifact, directory, temporary) {
	const archive = path.join(temporary, `${artifact.id}.zip`);
	const output = await fs.open(archive, "wx");
	try {
		await runAsync("gh", ["api", `repos/${repository}/actions/artifacts/${artifact.id}/zip`], ["ignore", output.fd, "inherit"]);
	} finally {
		await output.close();
	}
	assert.equal(`sha256:${await hash(archive, "sha256")}`, artifact.digest, "GitHub artifact archive digest mismatch");
	const entries = run("unzip", ["-Z1", archive]).trim().split("\n");
	assert.ok(entries.every(name => /^[A-Za-z0-9._-]+$/.test(name) && name !== "." && name !== ".."), "Unsafe artifact archive path");
	assert.equal(new Set(entries).size, entries.length, "Duplicate artifact archive path");
	await fs.mkdir(directory);
	await runAsync("unzip", ["-q", archive, "-d", directory], ["ignore", "ignore", "inherit"]);
	await fs.rm(archive);
}
async function publishCandidate(options, names) {
	const guiSha = sha(options["gui-sha"]);
	const coreSha = sha(options["core-sha"]);
	const runId = Number(options["run-id"]);
	assert.ok(Number.isSafeInteger(runId) && runId > 0);
	const candidate = api(`repos/${repository}/actions/runs/${runId}`);
	validateRun(candidate, options.workflow, guiSha);
	const version = JSON.parse(await fs.readFile("package.json", "utf8")).version;
	assert.equal(options.tag, `v${version}`, "Tag differs from packaged version");
	assert.equal(api(`repos/${repository}/commits/${options.tag}`).sha, guiSha, "Release tag moved or points at different source");
	const releases = JSON.parse(run("gh", ["api", "--paginate", "--slurp", `repos/${repository}/releases?per_page=100`])).flat();
	const release = releases.find(item => item.tag_name === options.tag);
	assert.ok(release?.draft && !release.prerelease, "Candidate promotion requires an existing stable draft");
	const artifacts = selectArtifacts(artifactList(runId), names, guiSha, runId);
	const temporary = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-promote-"));
	try {
		// Platform downloads/hash checks are independent; do not serialize both macOS archives.
		const results = await Promise.allSettled(artifacts.map(async artifact => {
			const directory = path.join(temporary, artifact.name);
			await downloadArtifact(artifact, directory, temporary);
			const manifest = await verifyCandidate(directory, { guiSha, coreSha, platform: platforms[artifact.name][0], version, runId: String(runId) });
			return { directory, manifest };
		}));
		// Let every download exit before removing the shared temporary directory on failure.
		const verified = results.map(result => {
			if (result.status === "rejected") throw result.reason;
			return result.value;
		});
		const files = verified.flatMap(({ directory, manifest }) => manifest.files.filter(file => !file.name.startsWith("latest-") || !options.workflow.includes("macos")).map(file => path.join(directory, file.name)));
		if (options.workflow === "release-macos.yml") {
			const merged = path.join(temporary, "latest-mac.yml");
			await fs.writeFile(merged, `${JSON.stringify(mergeMacFeeds(verified.map(item => item.manifest)), null, 2)}\n`);
			files.push(merged);
		}
		assert.ok(files.every(file => !release.assets.some(asset => asset.name === path.basename(file))), "Draft already contains candidate assets; refusing overwrite");
		for (const file of files) console.log(`${await hash(file, "sha256")}  ${path.basename(file)}`);
		run("gh", ["release", "upload", options.tag, ...files, "--repo", repository], { stdio: "inherit" });
	} finally {
		await fs.rm(temporary, { recursive: true, force: true });
	}
}

async function main() {
	assert.equal(process.env.GUI_REPO ?? repository, repository);
	const { values, positionals } = parseArgs({ allowPositionals: true, options: Object.fromEntries(["workflow", "gui-sha", "core-sha", "artifacts", "run-id", "tag", "directory", "platform"].map(name => [name, { type: "string" }])) });
	const [command] = positionals;
	if (command === "seal") {
		assert.equal(process.env.CI, "true", "Seal only after CI native runtime gates");
		assert.match(process.env.GITHUB_RUN_ID, /^\d+$/);
		await sealCandidate(values.directory, values.platform, values["gui-sha"], values["core-sha"], {
			runId: process.env.GITHUB_RUN_ID, event: process.env.GITHUB_EVENT_NAME,
			branch: process.env.GITHUB_REF_NAME, nativeRuntime: true,
		});
		return;
	}
	assert.ok(workflows[values.workflow], "Unknown workflow");
	const names = values.artifacts?.split(",");
	assert.deepEqual(names, workflows[values.workflow], "Incomplete platform artifact set");
	if (command === "find") {
		const runId = await findCandidate(values.workflow, values["gui-sha"], names);
		assert.ok(process.env.GITHUB_OUTPUT);
		await fs.appendFile(process.env.GITHUB_OUTPUT, `run_id=${runId}\n`);
		console.log(runId ? `Exact-SHA candidate: ${runId}` : "No proven candidate; full native build required");
	} else {
		assert.equal(command, "publish");
		await publishCandidate(values, names);
	}
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	await main();
}
