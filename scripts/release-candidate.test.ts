import { createHash } from "node:crypto";
import * as fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { mergeMacFeeds, sealCandidate, validateRun, verifyCandidate } from "./release-candidate.mjs";

const guiSha = "a".repeat(40);
const coreSha = "b".repeat(40);
const proof = { runId: "123", event: "push", branch: "main", nativeRuntime: true };
const roots: string[] = [];
const { version } = JSON.parse(await fs.readFile(new URL("../package.json", import.meta.url), "utf8"));

async function fixture(platform: string) {
	const directory = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-candidate-test-"));
	roots.push(directory);
	const prefix = `wisa-studio-${version}`;
	const installers =
		platform === "windows"
			? [`${prefix}-setup.exe`, `${prefix}-portable.exe`]
			: platform === "linux"
				? [`${prefix}.AppImage`, `wisa-studio_${version}_amd64.deb`]
				: [`${prefix}-${platform.slice(6)}.zip`, `${prefix}-${platform.slice(6)}.dmg`];
	const files = [];
	for (const name of installers) {
		const content = Buffer.from(`payload ${name}`);
		await fs.writeFile(path.join(directory, name), content);
		files.push({ url: name, size: content.length, sha512: createHash("sha512").update(content).digest("base64") });
	}
	if (platform === "windows") await fs.writeFile(path.join(directory, `${prefix}-setup.exe.blockmap`), "blockmap");
	const feedName =
		platform === "windows" ? "latest.yml" : platform === "linux" ? "latest-linux.yml" : "latest-mac.yml";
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
	it.each(["windows", "linux", "macos-arm64", "macos-x64"])(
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
		const candidate = await fixture("linux");
		await sealCandidate(candidate.directory, "linux", guiSha, coreSha, proof);
		await expect(
			verifyCandidate(candidate.directory, { ...candidate.expected, [field]: "different" }),
		).rejects.toThrow();
	});

	it.each(["size", "sha512", "path", "url"])("rejects broken updater %s before sealing", async field => {
		const candidate = await fixture("linux");
		if (field === "path") candidate.feed.path = "absent.AppImage";
		else if (field === "url") candidate.feed.files[0].url = "../outside.AppImage";
		else if (field === "size") candidate.feed.files[0].size += 1;
		else candidate.feed.files[0].sha512 = "wrong";
		await fs.writeFile(path.join(candidate.directory, candidate.feedName), JSON.stringify(candidate.feed));
		await expect(sealCandidate(candidate.directory, "linux", guiSha, coreSha, proof)).rejects.toThrow();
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
		const candidate = await fixture("linux");
		await sealCandidate(candidate.directory, "linux", guiSha, coreSha, proof);
		const target = path.join(candidate.directory, candidate.installers[0]);
		const outside = `${candidate.directory}-external`;
		roots.push(outside);
		await fs.rename(target, outside);
		await fs.symlink(outside, target);
		await expect(verifyCandidate(candidate.directory, candidate.expected)).rejects.toThrow("symlink");
		await fs.writeFile(path.join(candidate.directory, "extra.exe"), "unexpected");
		await expect(verifyCandidate(candidate.directory, candidate.expected)).rejects.toThrow();
	});

	it("merges both native macOS feeds without dropping Intel legacy metadata", async () => {
		const arm = await fixture("macos-arm64");
		const intel = await fixture("macos-x64");
		const manifests = await Promise.all(
			[arm, intel].map(candidate =>
				sealCandidate(candidate.directory, candidate.expected.platform, guiSha, coreSha, proof),
			),
		);
		const merged = mergeMacFeeds(manifests);
		expect(merged.files.map((file: { url: string }) => file.url).sort()).toEqual(
			[...arm.installers, ...intel.installers].sort(),
		);
		expect(merged.path).toBe(intel.feed.path);
		expect(merged.sha512).toBe(intel.feed.sha512);
		expect(() => mergeMacFeeds([manifests[0], manifests[0]])).toThrow();
	});

	const run = {
		repository: { full_name: "smokeyduck/wisa-studio" },
		head_repository: { full_name: "smokeyduck/wisa-studio" },
		path: ".github/workflows/release-linux.yml",
		head_branch: "main",
		head_sha: guiSha,
		event: "push",
		status: "completed",
		conclusion: "success",
	};
	it.each([
		{ event: "pull_request" },
		{ head_branch: "untrusted" },
		{ head_sha: coreSha },
		{ conclusion: "failure" },
		{ status: "in_progress" },
		{ path: ".github/workflows/other.yml" },
		{ head_repository: { full_name: "attacker/fork" } },
	])("rejects unrelated or unproven workflow provenance: %j", override => {
		expect(() => validateRun({ ...run, ...override }, "release-linux.yml", guiSha)).toThrow();
	});
});
