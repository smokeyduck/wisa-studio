import { createHash } from "node:crypto";
import * as fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
	releaseNotes,
	sealCandidate,
	validateReleaseSource,
	validateReleaseVersion,
	validateRun,
	verifyCandidate,
	verifyReleaseAssets,
} from "./release-candidate.mjs";

const guiSha = "a".repeat(40);
const coreSha = "b".repeat(40);
const { version } = JSON.parse(await fs.readFile(new URL("../package.json", import.meta.url), "utf8"));
const proof = { runId: "123", event: "workflow_dispatch", branch: "main", nativeRuntime: true };
const roots: string[] = [];

async function fixture(platform: string) {
	const directory = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-candidate-test-"));
	roots.push(directory);
	const prefix = `wisa-studio-${version}`;
	const installers =
		platform === "windows"
			? [`${prefix}-setup.exe`, `${prefix}-portable.exe`]
			: [`${prefix}-${platform.slice(6)}.zip`, `${prefix}-${platform.slice(6)}.dmg`];
	const files = [];
	for (const name of installers) {
		const content = Buffer.from(`payload ${name}`);
		await fs.writeFile(path.join(directory, name), content);
		files.push({ url: name, size: content.length, sha512: createHash("sha512").update(content).digest("base64") });
	}
	if (platform === "windows") await fs.writeFile(path.join(directory, `${prefix}-setup.exe.blockmap`), "blockmap");
	const feedName = platform === "windows" ? "latest.yml" : "latest-mac.yml";
	const feed = {
		version,
		files: platform === "windows" ? files.slice(0, 1) : files,
		path: files[0].url,
		sha512: files[0].sha512,
	};
	await fs.writeFile(path.join(directory, feedName), JSON.stringify(feed));
	return { directory, installers, feed, feedName, expected: { guiSha, coreSha, platform, version, runId: "123" } };
}

afterEach(async () => {
	await Promise.all(roots.splice(0).map(root => fs.rm(root, { recursive: true, force: true })));
});

describe("immutable release candidates", () => {
	it.each(["windows", "macos-arm64"])(
		"verifies all shipped %s assets and rejects changed installer bytes",
		async platform => {
			const candidate = await fixture(platform);
			await sealCandidate(candidate.directory, platform, guiSha, coreSha, proof);
			const manifest = await verifyCandidate(candidate.directory, candidate.expected);
			expect(manifest.files.map((file: { name: string }) => file.name)).toEqual(
				expect.arrayContaining(candidate.installers),
			);
			const installer = path.join(candidate.directory, candidate.installers[0]);
			const bytes = await fs.readFile(installer);
			bytes[0] ^= 1;
			await fs.writeFile(installer, bytes);
			await expect(verifyCandidate(candidate.directory, candidate.expected)).rejects.toThrow(
				"Candidate SHA-256 mismatch",
			);
		},
	);

	it.each(["guiSha", "coreSha", "version", "runId"])("never promotes a candidate with different %s", async field => {
		const candidate = await fixture("windows");
		await sealCandidate(candidate.directory, "windows", guiSha, coreSha, proof);
		await expect(
			verifyCandidate(candidate.directory, { ...candidate.expected, [field]: "different" }),
		).rejects.toThrow();
	});

	it.each(["size", "sha512", "path", "url"])("rejects broken updater %s before sealing", async field => {
		const candidate = await fixture("windows");
		if (field === "path") candidate.feed.path = "absent.exe";
		else if (field === "url") candidate.feed.files[0].url = "../outside.exe";
		else if (field === "size") candidate.feed.files[0].size += 1;
		else candidate.feed.files[0].sha512 = "wrong";
		await fs.writeFile(path.join(candidate.directory, candidate.feedName), JSON.stringify(candidate.feed));
		await expect(sealCandidate(candidate.directory, "windows", guiSha, coreSha, proof)).rejects.toThrow();
		await expect(fs.stat(path.join(candidate.directory, "candidate.json"))).rejects.toThrow();
	});

	it("requires the portable installer even though the updater only references NSIS", async () => {
		const candidate = await fixture("windows");
		await fs.rm(path.join(candidate.directory, candidate.installers[1]));
		await expect(sealCandidate(candidate.directory, "windows", guiSha, coreSha, proof)).rejects.toThrow(
			"Missing candidate installer",
		);
	});

	it("rejects symlink substitutions and unexpected files after sealing", async () => {
		const candidate = await fixture("windows");
		await sealCandidate(candidate.directory, "windows", guiSha, coreSha, proof);
		const target = path.join(candidate.directory, candidate.installers[0]);
		const outside = `${candidate.directory}-external`;
		roots.push(outside);
		await fs.rename(target, outside);
		await fs.symlink(outside, target);
		await expect(verifyCandidate(candidate.directory, candidate.expected)).rejects.toThrow("symlink");
		await fs.writeFile(path.join(candidate.directory, "extra.exe"), "unexpected");
		await expect(verifyCandidate(candidate.directory, candidate.expected)).rejects.toThrow();
	});

	it.each(["linux", "macos-x64", "windows-arm64"])("rejects retired or unsupported %s candidates", async platform => {
		const candidate = await fixture(platform);
		await expect(sealCandidate(candidate.directory, platform, guiSha, coreSha, proof)).rejects.toThrow(
			"Unsupported release platform",
		);
	});

	const run = {
		repository: { full_name: "smokeyduck/wisa-studio" },
		head_repository: { full_name: "smokeyduck/wisa-studio" },
		path: ".github/workflows/release.yml",
		head_branch: "main",
		head_sha: guiSha,
		event: "workflow_dispatch",
		status: "completed",
		conclusion: "success",
	};
	it.each([
		{ event: "pull_request" },
		{ head_branch: "untrusted" },
		{ head_sha: coreSha },
		{ conclusion: "failure" },
		{ status: "queued" },
		{ path: ".github/workflows/other.yml" },
		{ head_repository: { full_name: "attacker/fork" } },
	])("rejects unrelated or unproven workflow provenance: %j", override => {
		expect(() => validateRun({ ...run, ...override }, guiSha)).toThrow();
	});
	it("accepts finalization in the current main workflow", () => {
		expect(() => validateRun({ ...run, status: "in_progress", conclusion: null }, guiSha)).not.toThrow();
	});
	it.each(["event", "branch", "nativeRuntime"])("rejects a candidate with invalid proof %s", async field => {
		const candidate = await fixture("windows");
		await sealCandidate(candidate.directory, "windows", guiSha, coreSha, { ...proof, [field]: "invalid" });
		await expect(verifyCandidate(candidate.directory, candidate.expected)).rejects.toThrow();
	});
	it("resumes a partial draft only when existing bytes match", () => {
		const files = [{ name: "latest.yml", size: 42, sha256: "a".repeat(64) }];
		const assets = [{ name: "latest.yml", size: 42, digest: `sha256:${files[0].sha256}` }];
		expect(() => verifyReleaseAssets([], files, false)).not.toThrow();
		expect(() => verifyReleaseAssets(assets, files)).not.toThrow();
		expect(() => verifyReleaseAssets([], files)).toThrow("Missing");
		expect(() => verifyReleaseAssets([{ ...assets[0], digest: "wrong" }], files, false)).toThrow("digest");
		expect(() => verifyReleaseAssets([{ ...assets[0], size: 43 }], files)).toThrow("size");
		expect(() => verifyReleaseAssets([{ ...assets[0], name: "foreign.exe" }], files)).toThrow("Unexpected");
		expect(() => verifyReleaseAssets([...assets, ...assets], files)).toThrow("Duplicate");
	});
	it("extracts only the requested version notes and records the Core pin", () => {
		const changelog = "## [Unreleased]\n\nFuture\n\n## [1.2.3] - 2026-12-12\n\nShipped\n\n## [1.2.2]\n\nOld\n";
		expect(releaseNotes(changelog, "1.2.3", coreSha)).toBe(
			`Shipped\n\nCore source: smokeyduck/oh-my-pi@${coreSha}\n`,
		);
		expect(() => releaseNotes(changelog, "1.2.4", coreSha)).toThrow("Missing");
		expect(() => releaseNotes("## [1.2.3]\n\n", "1.2.3", coreSha)).toThrow("Empty");
	});
	it.each([
		["v1.2.3", "1.2.4", "workflow_dispatch", "main"],
		["v1.2.3", "1.2.3", "push", "main"],
		["v1.2.3", "1.2.3", "workflow_dispatch", "v1.2.3"],
		["v1.2.3\n", "1.2.3", "workflow_dispatch", "main"],
	])("rejects invalid release source %j", (tag, value, event, branch) => {
		expect(() =>
			validateReleaseSource(tag, value, { repo: "smokeyduck/oh-my-pi", commit: coreSha }, event, branch),
		).toThrow();
	});
	it("requires a pinned fork and the matching version before starting builds", () => {
		expect(
			validateReleaseSource(
				"v1.2.3",
				"1.2.3",
				{ repo: "smokeyduck/oh-my-pi", commit: coreSha },
				"workflow_dispatch",
				"main",
			),
		).toBe(coreSha);
		expect(() =>
			validateReleaseSource(
				"v1.2.3",
				"1.2.3",
				{ repo: "untrusted/fork", commit: coreSha },
				"workflow_dispatch",
				"main",
			),
		).toThrow();
		expect(() =>
			validateReleaseSource(
				"v1.2.3",
				"1.2.3",
				{ repo: "smokeyduck/oh-my-pi", commit: "main" },
				"workflow_dispatch",
				"main",
			),
		).toThrow();
	});
	it("prevents an older or already published version from consuming native runners", () => {
		const stable = [{ tag_name: "v1.10.0", draft: false, prerelease: false }];
		expect(() => validateReleaseVersion("1.9.9", stable)).toThrow("superseded");
		expect(() => validateReleaseVersion("1.10.0", stable)).toThrow("published");
		expect(() => validateReleaseVersion("1.10.1", stable)).not.toThrow();
		expect(() => validateReleaseVersion("2.0.0", stable)).not.toThrow();
		expect(() => validateReleaseVersion("1.10.0", stable, true)).not.toThrow();
		expect(() => validateReleaseVersion("1.9.9", stable, true)).toThrow();
		expect(() => validateReleaseVersion("1.0.0", [{ ...stable[0], draft: true }])).not.toThrow();
	});
});
