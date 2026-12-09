import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { createWriteStream, existsSync } from "node:fs";
import { chmod, lstat, mkdir, mkdtemp, readlink, rename, rm, stat, symlink } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, join, win32 } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";

const CDN = "https://cdn.browseros.com/releases/browserclaw/";
const RELEASES = "https://api.github.com/repos/browseros-ai/BrowserOS/releases";
const BASELINE = "0.52.1.1"; // Also the version of the old, unversioned Linux AppImage.
const VERSION = /^\d{1,5}\.\d{1,5}\.\d{1,5}(?:\.\d{1,5})?$/;
const INSTALL_HELP = "https://docs.browseros.com/neo/install";
const MAC_APP = "BrowserOS neo.app";
const LINUX_MANAGED_APP = "BrowserOS neo.AppImage";
const LINUX_DEB_LAUNCHER = "/usr/bin/browserclaw";
const MAC_SIGNATURE = [
	'anchor apple generic and identifier "com.browseros.BrowserClaw"',
	'certificate leaf[subject.OU] = "8YMKWU47S5"',
	"certificate leaf[field.1.2.840.113635.100.6.1.13] exists", // Developer ID Application
].join(" and ");

interface ReleaseAsset {
	version: string;
	name: string;
	path: string;
	bytes: number;
	sha256: string;
}

function compareVersions(a: string, b: string): number {
	const left = a.split(".");
	const right = b.split(".");
	for (let i = 0; i < 4; i++) {
		const delta = Number(left[i] ?? 0) - Number(right[i] ?? 0);
		if (delta) return delta;
	}
	return 0;
}

function assetSuffixes(platform: NodeJS.Platform, arch: string): string[] {
	if (arch !== "arm64" && arch !== "x64") return [];
	if (platform === "linux") return [`_${arch}.AppImage`];
	if (platform === "darwin") return [`_${arch}.dmg`, "_universal.dmg"];
	if (platform === "win32" && arch === "x64") return ["_x64_installer.exe"];
	return [];
}

async function latestAsset(platform: NodeJS.Platform, arch: string, signal: AbortSignal): Promise<ReleaseAsset> {
	const suffixes = assetSuffixes(platform, arch);
	if (!suffixes.length)
		throw new Error(`BrowserOS neo has no supported installer for ${platform}/${arch}. See ${INSTALL_HELP}.`);
	const folder = platform === "darwin" ? "macos" : platform === "win32" ? "win" : "linux";
	const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(20_000)]);
	// The vendor publishes extension releases in the same repository and adds
	// BrowserOS patch assets to the original release tag. Compare asset versions, not tags.
	for (let page = 1; page <= 3; page++) {
		const response = await fetch(`${RELEASES}?per_page=100&page=${page}`, {
			redirect: "error",
			signal: requestSignal,
		});
		if (!response.ok) throw new Error(`BrowserOS neo release check failed (HTTP ${response.status}).`);
		const releases: unknown = await response.json();
		if (!Array.isArray(releases)) throw new Error("BrowserOS neo release metadata is invalid.");
		let best: { version: string; name: string; size: unknown; digest: unknown; preference: number } | undefined;
		for (const release of releases) {
			if (
				release?.draft !== false ||
				release.prerelease !== false ||
				typeof release.tag_name !== "string" ||
				!release.tag_name.startsWith("browserclaw/v") ||
				!VERSION.test(release.tag_name.slice("browserclaw/v".length)) ||
				!Array.isArray(release.assets)
			)
				continue;
			for (const asset of release.assets) {
				const name: unknown = asset?.name;
				if (typeof name !== "string" || !name.startsWith("BrowserOS_neo_v")) continue;
				const preference = suffixes.findIndex(suffix => name.endsWith(suffix));
				if (preference < 0) continue;
				const version = name.slice("BrowserOS_neo_v".length, -suffixes[preference].length);
				if (!VERSION.test(version) || compareVersions(version, BASELINE) < 0) continue;
				const order = best ? compareVersions(version, best.version) : 1;
				if (order > 0 || (order === 0 && best && preference < best.preference)) {
					best = { version, name, size: asset.size, digest: asset.digest, preference };
				}
			}
		}
		if (best) {
			const { version, name, size, digest } = best;
			if (
				typeof size !== "number" ||
				!Number.isSafeInteger(size) ||
				size <= 0 ||
				typeof digest !== "string" ||
				!/^sha256:[a-f0-9]{64}$/.test(digest)
			) {
				throw new Error(`BrowserOS neo release ${version} has no verified asset metadata.`);
			}
			return { version, name, path: `${version}/${folder}/${name}`, bytes: size, sha256: digest.slice(7) };
		}
		if (releases.length < 100) break;
	}
	throw new Error(`No supported stable BrowserOS neo release found for ${platform}/${arch}.`);
}

function vendorDir(data: string): string {
	return join(data, "browser", "vendor");
}

export function neoBrowserExecutables(
	data: string,
	platform = process.platform,
	env = process.env,
	exists = existsSync,
	preferManaged = false,
): string[] {
	switch (platform) {
		case "darwin": {
			const candidates = ["/Applications", join(env.HOME || homedir(), "Applications")].map(directory =>
				join(directory, MAC_APP),
			);
			return [...new Set(candidates)].filter(bundle => exists(join(bundle, "Contents", "MacOS", "BrowserOS neo")));
		}
		case "win32": {
			const candidates = [env.LOCALAPPDATA, env.ProgramW6432, env.ProgramFiles, env["ProgramFiles(x86)"]].flatMap(
				directory => (directory ? [win32.join(directory, "BrowserClaw", "Application", "chrome.exe")] : []),
			);
			return [...new Map(candidates.map(file => [file.toLowerCase(), file])).values()].filter(exists);
		}
		case "linux": {
			const appImage = join(vendorDir(data), LINUX_MANAGED_APP);
			return (preferManaged ? [appImage, LINUX_DEB_LAUNCHER] : [LINUX_DEB_LAUNCHER, appImage]).filter(exists);
		}
		default:
			return [];
	}
}

function detectNeoBrowser(data: string): string | undefined {
	return neoBrowserExecutables(data)[0];
}

async function download(asset: ReleaseAsset, target: string, signal: AbortSignal): Promise<void> {
	const transfer = new AbortController();
	const transferSignal = AbortSignal.any([signal, transfer.signal, AbortSignal.timeout(20 * 60_000)]);
	try {
		const response = await fetch(`${CDN}${asset.path}`, { redirect: "error", signal: transferSignal });
		if (response.status !== 200 || !response.body) {
			throw new Error(`BrowserOS neo download failed (HTTP ${response.status}).`);
		}
		const length = response.headers.get("content-length");
		if (length !== null && length !== String(asset.bytes)) {
			throw new Error("BrowserOS neo download size does not match the vendor release.");
		}

		const source = Readable.fromWeb(response.body as unknown as Parameters<typeof Readable.fromWeb>[0]);
		const sha256 = createHash("sha256");
		let bytes = 0;
		await pipeline(
			source,
			new Transform({
				transform(chunk: Buffer, _encoding, callback) {
					bytes += chunk.byteLength;
					if (bytes > asset.bytes) {
						callback(new Error("BrowserOS neo download exceeds the vendor release size."));
						return;
					}
					sha256.update(chunk);
					callback(null, chunk);
				},
			}),
			createWriteStream(target, { flags: "wx", mode: 0o600 }),
			{ signal: transferSignal },
		);
		if (bytes !== asset.bytes || sha256.digest("hex") !== asset.sha256) {
			throw new Error("BrowserOS neo download could not be verified against the vendor release.");
		}
	} finally {
		transfer.abort();
	}
}

function run(
	command: string,
	args: string[],
	options: { cwd?: string; env?: NodeJS.ProcessEnv; signal?: AbortSignal } = {},
): Promise<void> {
	const { promise, resolve, reject } = Promise.withResolvers<void>();
	const child = spawn(command, args, { ...options, stdio: "ignore", windowsHide: true });
	let failure: Error | undefined;
	child.once("error", error => {
		failure = error;
	});
	child.once("close", (code, signal) => {
		if (failure) reject(failure);
		else if (code === 0) resolve();
		else reject(new Error(`${basename(command)} failed (${signal ?? `exit ${code}`}).`));
	});
	return promise;
}

async function installMacApp(data: string, payload: string, work: string, signal: AbortSignal): Promise<string> {
	const mount = join(work, "disk");
	await mkdir(mount);
	try {
		signal.throwIfAborted();
		// Let attachment finish even on cancellation so the private mount can be detached reliably.
		await run("/usr/bin/hdiutil", [
			"attach",
			"-readonly",
			"-nobrowse",
			"-private",
			"-noautoopen",
			"-mountpoint",
			mount,
			payload,
		]);
		signal.throwIfAborted();

		const home = homedir();
		const apps = join(home, "Applications");
		const staging = await mkdtemp(join(home, ".wisa-browseros-"));
		try {
			const bundle = join(staging, MAC_APP);
			await run("/usr/bin/ditto", [join(mount, MAC_APP), bundle], { signal });
			await run("/usr/bin/codesign", ["--verify", "--deep", "--strict", `-R=${MAC_SIGNATURE}`, bundle], { signal });
			const installed = detectNeoBrowser(data);
			if (installed) return installed;
			signal.throwIfAborted();
			await mkdir(apps, { recursive: true });
			if ((await stat(apps)).dev !== (await stat(staging)).dev) {
				throw new Error(`${apps} is on a different filesystem; cannot publish BrowserOS neo atomically.`);
			}
			// Passing the parent, not the target bundle, prevents mv from nesting the app in an existing directory.
			await run("/bin/mv", ["-n", bundle, apps], { signal });
			const executable = detectNeoBrowser(data);
			if (!executable) {
				throw new Error(`Could not publish BrowserOS neo in ${apps}; an existing entry was not replaced.`);
			}
			return executable;
		} finally {
			await rm(staging, { recursive: true, force: true });
		}
	} finally {
		if ((await stat(mount)).dev !== (await stat(work)).dev) await run("/usr/bin/hdiutil", ["detach", mount]);
	}
}

async function installWindowsApp(data: string, payload: string, work: string, signal: AbortSignal): Promise<string> {
	// In the vendor's setup_main.cc, --silent suppresses only progress UI and the
	// post-install launch. Chromium defaults to user-level and does not show or
	// accept an EULA unless separately invoked as an EULA task.
	const env = Object.fromEntries(
		Object.entries(process.env).filter(([key]) => key.toLowerCase() !== "googleupdateismachine"),
	);
	signal.throwIfAborted();
	// Let the vendor bootstrapper wait for setup.exe and clean up its files.
	await run(payload, ["--silent"], { cwd: work, env });
	signal.throwIfAborted();
	const executable = detectNeoBrowser(data);
	if (!executable) {
		throw new Error("The vendor installer did not leave a BrowserOS neo executable in its normal install location.");
	}
	return executable;
}

async function linuxInstall(executable: string, arch: string): Promise<{ version: string; file?: string } | undefined> {
	const entry = await lstat(executable).catch((error: NodeJS.ErrnoException) => {
		if (error.code === "ENOENT") return undefined;
		throw error;
	});
	if (!entry) return undefined;
	if (entry.isFile() && (entry.mode & 0o100) !== 0) return { version: BASELINE };
	if (entry.isSymbolicLink()) {
		const file = await readlink(executable);
		const suffix = `_${arch}.AppImage`;
		if (file.startsWith("BrowserOS_neo_v") && file.endsWith(suffix)) {
			const version = file.slice("BrowserOS_neo_v".length, -suffix.length);
			if (VERSION.test(version) && existsSync(executable)) return { version, file };
			// A missing verified payload can be restored by the next automatic check.
			if (VERSION.test(version)) return undefined;
		}
	}
	throw new Error("An unrecognized entry occupies WISA's BrowserOS neo AppImage path.");
}

export async function provisionNeoBrowser(
	data: string,
	signal: AbortSignal,
	updateOnly = false,
	pinnedAsset?: ReleaseAsset,
): Promise<string> {
	signal.throwIfAborted();
	const { platform, arch } = process;
	const linux = platform === "linux";
	if (!linux) {
		const installed = detectNeoBrowser(data);
		if (installed) return installed;
	}
	const vendor = vendorDir(data);
	const executable = join(vendor, LINUX_MANAGED_APP);
	try {
		const previous = linux ? await linuxInstall(executable, arch) : undefined;
		if (updateOnly && !previous) throw new Error("There is no managed BrowserOS neo AppImage to update.");
		const asset = pinnedAsset ?? (await latestAsset(platform, arch, signal));
		if (previous && compareVersions(asset.version, previous.version) <= 0) return executable;
		await mkdir(vendor, { recursive: true });
		const work = await mkdtemp(join(vendor, "download-"));
		try {
			const payload = join(work, asset.name);
			await download(asset, payload, signal);
			signal.throwIfAborted();
			if (!linux) {
				const existing = detectNeoBrowser(data);
				if (existing) return existing;
				return platform === "darwin"
					? await installMacApp(data, payload, work, signal)
					: await installWindowsApp(data, payload, work, signal);
			}

			await chmod(payload, 0o700);
			const current = await linuxInstall(executable, arch);
			if (current && compareVersions(asset.version, current.version) <= 0) return executable;
			const published = join(vendor, asset.name);
			const pointer = join(work, LINUX_MANAGED_APP);
			await symlink(asset.name, pointer);
			signal.throwIfAborted();
			// Change only the executable resolved by a future launch. The old inode
			// remains available to a running browser; its profile is outside this directory.
			await rename(payload, published);
			await rename(pointer, executable);
			if (current?.file) await rm(join(vendor, current.file), { force: true });
			return executable;
		} finally {
			const mount = join(work, "disk");
			const disk = await stat(mount).catch((error: NodeJS.ErrnoException) => {
				if (error.code !== "ENOENT") throw error;
				return null;
			});
			// Never recursively remove a path containing a disk that could not be detached.
			if (!disk || disk.dev === (await stat(work)).dev) {
				await rm(work, { recursive: true, force: true });
			}
		}
	} catch (error) {
		signal.throwIfAborted();
		const detail = error instanceof Error ? error.message : String(error);
		throw new Error(`Could not prepare BrowserOS neo: ${detail}`, { cause: error });
	}
}
