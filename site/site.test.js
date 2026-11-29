import { describe, expect, test } from "bun:test";
import { resolveRelease } from "./site.js";

const root = "https://github.com/smokeyduck/wisa-studio/releases";
const filenames = [
	"wisa-studio-1.1.10-arm64.dmg",
	"wisa-studio-1.1.10-x64.dmg",
	"wisa-studio-1.1.10-setup.exe",
	"wisa-studio-1.1.10-portable.exe",
	"wisa-studio-1.1.10.AppImage",
	"wisa-studio_1.1.10_amd64.deb",
];
const asset = (name) => ({
	name,
	state: "uploaded",
	size: 1024,
	browser_download_url: `${root}/download/v1.1.10/${name}`,
});
const published = () => ({
	tag_name: "v1.1.10",
	html_url: `${root}/tag/v1.1.10`,
	draft: false,
	prerelease: false,
	published_at: "2026-11-29T12:00:00Z",
	assets: filenames.map(asset),
});

describe("website release consumer", () => {
	test("resolves all six exact package names, including Debian amd64", () => {
		const result = resolveRelease(published());
		expect(result.tag).toBe("v1.1.10");
		expect(result.assets).toEqual({
			arm64: `${root}/download/v1.1.10/${filenames[0]}`,
			x64: `${root}/download/v1.1.10/${filenames[1]}`,
			win: `${root}/download/v1.1.10/${filenames[2]}`,
			portable: `${root}/download/v1.1.10/${filenames[3]}`,
			linux: `${root}/download/v1.1.10/${filenames[4]}`,
			deb: `${root}/download/v1.1.10/${filenames[5]}`,
		});
	});

	test("does not substitute other versions, architectures, or setup suffix matches", () => {
		const release = published();
		release.assets = [
			asset("wisa-studio-1.1.9-arm64.dmg"),
			asset("wisa-studio-1.1.10-arm64-setup.exe"),
			asset("unrelated-setup.exe"),
			asset("wisa-studio_1.1.10_x64.deb"),
		];
		expect(resolveRelease(release).assets).toEqual({});
	});

	test("rejects artifact URLs outside the exact official release path", () => {
		for (const url of [
			`https://github.com.evil.invalid/smokeyduck/wisa-studio/releases/download/v1.1.10/${filenames[0]}`,
			`https://github.com/other/wisa-studio/releases/download/v1.1.10/${filenames[0]}`,
			`${root}/download/v1.1.9/${filenames[0]}`,
			`${root}/download/v1.1.10/${filenames[0]}?redirect=elsewhere`,
			`http://github.com/smokeyduck/wisa-studio/releases/download/v1.1.10/${filenames[0]}`,
		]) {
			const release = published();
			release.assets = [{ ...asset(filenames[0]), browser_download_url: url }];
			expect(resolveRelease(release).assets).toEqual({});
		}
	});

	test("missing, empty, or incomplete packages remain absent instead of guessed", () => {
		const release = published();
		release.assets = [
			asset(filenames[0]),
			{ ...asset(filenames[1]), size: 0 },
			{ ...asset(filenames[2]), state: "new" },
		];
		expect(Object.keys(resolveRelease(release).assets)).toEqual(["arm64"]);
	});

	test("rejects unpublished, prerelease, invalid metadata and foreign release pages", () => {
		for (const patch of [
			{ draft: true },
			{ prerelease: true },
			{ published_at: null },
			{ published_at: "invalid" },
			{ tag_name: "v1.1.10-rc.1" },
			{ html_url: "https://github.com/other/project/releases/tag/v1.1.10" },
			{ assets: null },
		]) {
			expect(() => resolveRelease({ ...published(), ...patch })).toThrow();
		}
	});

	test("accepts a stable unprefixed tag without inventing a v in artifact URLs", () => {
		const release = published();
		release.tag_name = "1.1.10";
		release.html_url = `${root}/tag/1.1.10`;
		release.assets = [{ ...asset(filenames[0]), browser_download_url: `${root}/download/1.1.10/${filenames[0]}` }];
		expect(resolveRelease(release).assets.arm64).toBe(`${root}/download/1.1.10/${filenames[0]}`);
	});
});
