// Seal native-proven packages and publish both supported platforms in one release run.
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

export function validateRun(candidate, workflowSha) {
	assert.equal(candidate.repository?.full_name, repository);
	assert.equal(candidate.head_repository?.full_name, repository);
	assert.equal(candidate.path, ".github/workflows/release.yml");
	assert.equal(candidate.head_branch, "main");
	assert.equal(candidate.head_sha, sha(workflowSha));
	assert.equal(candidate.event, "workflow_dispatch", "Untrusted release event");
	assert.ok(candidate.status === "in_progress" || (candidate.status === "completed" && candidate.conclusion === "success"), "Unproven release run");
}
function expectedNames(platform, version) {
	assert.match(version, /^\d+\.\d+\.\d+$/);
	const prefix = `wisa-studio-${version}`;
	if (platform === "windows") return [`${prefix}-setup.exe`, `${prefix}-setup.exe.blockmap`, `${prefix}-portable.exe`, "latest.yml"];
	assert.equal(platform, "macos-arm64", "Unsupported release platform");
	return [`${prefix}-arm64.dmg`, `${prefix}-arm64.zip`, "latest-mac.yml"];
}
function checkNames(names, platform, version) {
	const required = expectedNames(platform, version);
	assert.ok(required.every(name => names.includes(name)), "Missing candidate installer or feed");
	assert.ok(names.every(name => required.includes(name)), "Unexpected candidate file");
	assert.equal(new Set(names).size, names.length, "Duplicate candidate file");
}
function feedName(platform) {
	return platform === "windows" ? "latest.yml" : "latest-mac.yml";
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
	const suffix = platform === "windows" ? "-setup.exe" : "-arm64.dmg";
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
	const manifest = { schema: 2, repository, guiSha: sha(guiSha), coreSha: sha(coreSha), platform, version, proof, feed, files };
	await fs.writeFile(path.join(directory, "candidate.json"), `${JSON.stringify(manifest, null, 2)}\n`, { flag: "wx" });
	return manifest;
}
export async function verifyCandidate(directory, expected) {
	const manifest = JSON.parse(await fs.readFile(path.join(directory, "candidate.json"), "utf8"));
	assert.equal(manifest.schema, 2);
	assert.equal(manifest.repository, repository);
	for (const key of ["guiSha", "coreSha", "platform", "version"]) assert.equal(manifest[key], expected[key], `Candidate ${key} mismatch`);
	assert.equal(manifest.proof.runId, expected.runId, "Candidate came from a different run");
	assert.equal(manifest.proof.event, "workflow_dispatch", "Untrusted candidate event");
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
	await verifyFeed(directory, manifest.feed, manifest.platform, manifest.version, names);
	return manifest;
}
function artifactList(runId) {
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

export function releaseNotes(changelog, version, coreSha) {
	const heading = `## [${version}]`;
	const lines = changelog.split(/\r?\n/);
	const start = lines.findIndex(line => line === heading || line.startsWith(`${heading} - `));
	assert.ok(start >= 0, "Missing versioned changelog section");
	let end = start + 1;
	while (end < lines.length && !lines[end].startsWith("## [")) end++;
	const notes = lines.slice(start + 1, end).join("\n").trim();
	assert.ok(notes, "Empty release notes");
	return `${notes}\n\nCore source: smokeyduck/oh-my-pi@${sha(coreSha)}\n`;
}
export function verifyReleaseAssets(assets, files, complete = true) {
	assert.equal(new Set(assets.map(asset => asset.name)).size, assets.length, "Duplicate release assets");
	for (const asset of assets) {
		const file = files.find(file => file.name === asset.name);
		assert.ok(file, `Unexpected release asset: ${asset.name}`);
		assert.equal(asset.size, file.size, "Release asset size mismatch");
		assert.equal(asset.digest, `sha256:${file.sha256}`, "Release asset digest mismatch");
	}
	if (complete) assert.equal(assets.length, files.length, "Missing release assets");
}
export function validateReleaseVersion(version, releases, allowPublished = false) {
	for (const release of releases) {
		if (release.draft || release.prerelease || !/^v\d+\.\d+\.\d+$/.test(release.tag_name)) continue;
		const old = release.tag_name.slice(1).split(".").map(Number);
		const next = version.split(".").map(Number);
		const differing = old.findIndex((part, index) => part !== next[index]);
		assert.ok(differing < 0 ? allowPublished : old[differing] < next[differing], "Version is already published or superseded");
	}
}
async function publishRelease(tag) {
	assert.equal(process.env.CI, "true", "Publish only from the release workflow");
	const workflowSha = sha(process.env.GITHUB_SHA);
	const guiSha = run("git", ["rev-parse", "HEAD"]).trim();
	const runId = process.env.GITHUB_RUN_ID;
	assert.match(runId, /^\d+$/);
	const { version } = JSON.parse(await fs.readFile("package.json", "utf8"));
	assert.equal(tag, `v${version}`, "Tag differs from packaged version");
	const pin = JSON.parse(await fs.readFile("sidecar-source.json", "utf8"));
	assert.equal(pin.repo, "smokeyduck/oh-my-pi");
	const coreSha = sha(pin.commit);
	validateRun(api(`repos/${repository}/actions/runs/${runId}`), workflowSha);
	assert.equal(api(`repos/${repository}/commits/${tag}`).sha, guiSha, "Release tag moved");
	const artifacts = selectArtifacts(artifactList(runId), ["windows-release-candidate", "macos-release-candidate-arm64"], workflowSha, Number(runId));
	const notes = releaseNotes(await fs.readFile("CHANGELOG.md", "utf8"), version, coreSha);
	const temporary = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-release-"));
	try {
		const results = await Promise.allSettled(artifacts.map(async (artifact, index) => {
			const directory = path.join(temporary, artifact.name);
			await downloadArtifact(artifact, directory, temporary);
			const manifest = await verifyCandidate(directory, { guiSha, coreSha, platform: index === 0 ? "windows" : "macos-arm64", version, runId });
			return { directory, manifest };
		}));
		const verified = results.map(result => {
			if (result.status === "rejected") throw result.reason;
			return result.value;
		});
		const files = verified.flatMap(({ directory, manifest }) => manifest.files.map(file => ({ ...file, path: path.join(directory, file.name) })));
		const releases = JSON.parse(run("gh", ["api", "--paginate", "--slurp", `repos/${repository}/releases?per_page=100`])).flat();
		validateReleaseVersion(version, releases, true);
		let release = releases.find(item => item.tag_name === tag);
		if (!release) {
			const notesFile = path.join(temporary, "notes.md");
			await fs.writeFile(notesFile, notes);
			run("gh", ["release", "create", tag, "--repo", repository, "--verify-tag", "--draft", "--title", tag, "--notes-file", notesFile]);
			release = api(`repos/${repository}/releases/tags/${tag}`);
		}
		assert.equal(release.prerelease, false);
		verifyReleaseAssets(release.assets, files, !release.draft);
		if (!release.draft) return;
		const missing = files.filter(file => !release.assets.some(asset => asset.name === file.name));
		for (const file of files) console.log(`${file.sha256}  ${file.name}`);
		if (missing.length) run("gh", ["release", "upload", tag, ...missing.map(file => file.path), "--repo", repository], { stdio: "inherit" });
		verifyReleaseAssets(api(`repos/${repository}/releases/${release.id}`).assets, files);
		const notesFile = path.join(temporary, "notes.md");
		await fs.writeFile(notesFile, notes);
		run("gh", ["release", "edit", tag, "--repo", repository, "--draft=false", "--latest", "--notes-file", notesFile], { stdio: "inherit" });
		const published = api(`repos/${repository}/releases/${release.id}`);
		assert.equal(published.draft, false);
		verifyReleaseAssets(published.assets, files);
	} finally {
		await fs.rm(temporary, { recursive: true, force: true });
	}
}
export function validateReleaseSource(tag, version, pin, event, branch) {
	assert.equal(event, "workflow_dispatch", "Release must use the coordinating workflow");
	assert.equal(branch, "main", "Run the release workflow on main to share build caches");
	assert.match(tag, /^v\d+\.\d+\.\d+$/);
	assert.equal(tag, `v${version}`, "Tag differs from package version");
	assert.equal(pin.repo, "smokeyduck/oh-my-pi");
	return sha(pin.commit);
}
async function preflight(tag, directory) {
	const { version } = JSON.parse(await fs.readFile(path.join(directory, "package.json"), "utf8"));
	const pin = JSON.parse(await fs.readFile(path.join(directory, "sidecar-source.json"), "utf8"));
	const coreSha = validateReleaseSource(tag, version, pin, process.env.GITHUB_EVENT_NAME, process.env.GITHUB_REF_NAME);
	releaseNotes(await fs.readFile(path.join(directory, "CHANGELOG.md"), "utf8"), version, coreSha);
	const guiSha = run("git", ["-C", directory, "rev-parse", "HEAD"]).trim();
	assert.equal(api(`repos/${repository}/commits/${tag}`).sha, guiSha, "Release tag moved");
	const comparison = api(`repos/${repository}/compare/${guiSha}...main`);
	assert.equal(comparison.merge_base_commit.sha, guiSha, "Release tag must belong to main");
	const releases = JSON.parse(run("gh", ["api", "--paginate", "--slurp", `repos/${repository}/releases?per_page=100`])).flat();
	validateReleaseVersion(version, releases);
	console.log(`Release ${tag}: GUI ${guiSha}, Core ${coreSha}`);
	await fs.appendFile(process.env.GITHUB_OUTPUT, `gui_sha=${guiSha}\n`);
}
async function main() {
	assert.equal(process.env.GUI_REPO ?? repository, repository);
	const { values, positionals } = parseArgs({ allowPositionals: true, options: Object.fromEntries(["gui-sha", "core-sha", "tag", "directory", "platform"].map(name => [name, { type: "string" }])) });
	const [command] = positionals;
	if (command === "seal") {
		assert.equal(process.env.CI, "true", "Seal only after CI native runtime gates");
		assert.match(process.env.GITHUB_RUN_ID, /^\d+$/);
		await sealCandidate(values.directory, values.platform, values["gui-sha"], values["core-sha"], {
			runId: process.env.GITHUB_RUN_ID, event: process.env.GITHUB_EVENT_NAME,
			branch: process.env.GITHUB_REF_NAME, nativeRuntime: true,
		});
	} else if (command === "preflight") {
		await preflight(values.tag, values.directory);
	} else {
		assert.equal(command, "publish");
		await publishRelease(values.tag);
	}
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	await main();
}
