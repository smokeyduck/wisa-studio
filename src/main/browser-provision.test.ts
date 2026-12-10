import { createHash } from "node:crypto";
import { mkdir, mkdtemp, open, readdir, readFile, readlink, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { neoBrowserExecutables, provisionNeoBrowser } from "./browser-provision";

// Never let a fixture depend on what's installed on the test host.
vi.mock(import("node:fs"), async importOriginal => {
	const fs = await importOriginal();
	return {
		...fs,
		existsSync(path: Parameters<typeof fs.existsSync>[0]) {
			if (typeof path === "string" && (path.startsWith("/Applications/") || path === "/usr/bin/browserclaw")) {
				return false;
			}
			return fs.existsSync(path);
		},
	};
});

vi.mock("node:child_process", () => ({
	spawn: () => {
		throw new Error("Provisioning tests must not run an installer or mount a disk.");
	},
}));

const RELEASES = "https://api.github.com/repos/browseros-ai/BrowserOS/releases?per_page=100&page=1";
const CDN = "https://cdn.browseros.com/releases/browserclaw/";
const BASELINE = "0.52.1.1";
const LINUX_X64 = `BrowserOS_neo_v${BASELINE}_x64.AppImage`;

function asset(name: string, content = "verified BrowserOS data") {
	return {
		name,
		size: Buffer.byteLength(content),
		digest: `sha256:${createHash("sha256").update(content).digest("hex")}`,
	};
}

function release(assets: ReturnType<typeof asset>[], tag = "browserclaw/v0.52.0", prerelease = false) {
	return { tag_name: tag, draft: false, prerelease, assets };
}

function fixtureHost(platform: NodeJS.Platform, arch: string) {
	vi.stubGlobal(
		"process",
		Object.create(process, {
			platform: { value: platform },
			arch: { value: arch },
			env: { value: { HOME: "/wisa-browser-fixture-home" } },
		}),
	);
}

describe("BrowserOS neo detection", () => {
	it("recognizes the official macOS Neo bundle, not the legacy app or an empty bundle", () => {
		const home = "test-home";
		const bundle = join(home, "Applications", "BrowserOS neo.app");
		const legacy = join("/Applications", "BrowserOS.app", "Contents", "MacOS", "BrowserOS");
		const executable = join(bundle, "Contents", "MacOS", "BrowserOS neo");
		expect(
			neoBrowserExecutables("data", "darwin", { HOME: home }, path => path === bundle || path === legacy),
		).toEqual([]);
		expect(neoBrowserExecutables("data", "darwin", { HOME: home }, path => path === executable)).toEqual([bundle]);
	});

	it("uses the separate BrowserClaw Windows product directory and real executable name", () => {
		const env = { LOCALAPPDATA: String.raw`C:\Users\Test\AppData\Local`, ProgramW6432: String.raw`C:\Program Files` };
		const user = String.raw`C:\Users\Test\AppData\Local\BrowserClaw\Application\chrome.exe`;
		const system = String.raw`C:\Program Files\BrowserClaw\Application\chrome.exe`;
		expect(
			neoBrowserExecutables(
				"data",
				"win32",
				{ ...env, ProgramFiles: env.ProgramW6432 },
				path => path === user || path === system,
			),
		).toEqual([user, system]);
		expect(neoBrowserExecutables("data", "win32", env, path => path === system)).toEqual([system]);
		expect(neoBrowserExecutables("data", "win32", env, path => /BrowserOS|Google/.test(String(path)))).toEqual([]);
	});

	it("prefers Wisa's AppImage in managed mode without discarding the native system package", () => {
		const appImage = join("data", "browser", "vendor", "BrowserOS neo.AppImage");
		const system = "/usr/bin/browserclaw";
		const exists = (path: unknown) => path === system || path === appImage;
		expect(neoBrowserExecutables("data", "linux", {}, exists)).toEqual([system, appImage]);
		expect(neoBrowserExecutables("data", "linux", {}, exists, true)).toEqual([appImage, system]);
		expect(neoBrowserExecutables("data", "linux", {}, path => path === system, true)).toEqual([system]);
	});
});

describe("BrowserOS neo provisioner", () => {
	let data: string;
	let vendor: string;
	const fetcher = vi.fn<typeof fetch>();

	beforeEach(async () => {
		data = await mkdtemp(join(tmpdir(), "wisa-browser-provision-"));
		vendor = join(data, "browser", "vendor");
		fetcher.mockReset();
		vi.stubGlobal("fetch", fetcher);
	});

	afterEach(async () => {
		vi.unstubAllGlobals();
		await rm(data, { recursive: true, force: true });
	});

	it("never downloads an AppImage on an update-only call without a managed installation", async () => {
		fixtureHost("linux", "x64");
		await expect(provisionNeoBrowser(data, new AbortController().signal, true)).rejects.toThrow("no managed");
		expect(fetcher).not.toHaveBeenCalled();
	});

	it.each([
		["darwin", "arm64", "macos/BrowserOS_neo_v0.52.1.1_arm64.dmg"],
		["darwin", "x64", "macos/BrowserOS_neo_v0.52.1.1_x64.dmg"],
		["win32", "x64", "win/BrowserOS_neo_v0.52.1.1_x64_installer.exe"],
		["linux", "x64", "linux/BrowserOS_neo_v0.52.1.1_x64.AppImage"],
		["linux", "arm64", "linux/BrowserOS_neo_v0.52.1.1_arm64.AppImage"],
	] as const)(
		"selects the stable %s/%s artifact, rejects HTTP errors, and cleans staging",
		async (platform, arch, artifact) => {
			fixtureHost(platform, arch);
			const name = artifact.split("/")[1];
			const next = name.replace(BASELINE, "0.53.0");
			fetcher.mockResolvedValueOnce(
				Response.json([
					release([asset(next)], "ext-browserclaw/v0.53.0"),
					release([asset(next)], "browserclaw/v0.53.0", true),
					release([asset(name.replace(BASELINE, "0.52.1")), asset(name)]),
				]),
			);
			fetcher.mockResolvedValueOnce(new Response(null, { status: 503 }));
			await expect(provisionNeoBrowser(data, new AbortController().signal)).rejects.toThrow("HTTP 503");
			expect(fetcher).toHaveBeenCalledTimes(2);
			expect(fetcher).toHaveBeenNthCalledWith(1, RELEASES, {
				redirect: "error",
				signal: expect.any(AbortSignal),
			});
			expect(fetcher).toHaveBeenNthCalledWith(2, `${CDN}${BASELINE}/${artifact}`, {
				redirect: "error",
				signal: expect.any(AbortSignal),
			});
			expect(await readdir(vendor)).toEqual([]);
		},
	);

	it("uses the pinned vendor bytes without consulting live release metadata", async () => {
		fixtureHost("darwin", "arm64");
		const name = `BrowserOS_neo_v${BASELINE}_arm64.dmg`;
		const path = `${BASELINE}/macos/${name}`;
		fetcher.mockResolvedValueOnce(new Response("incorrect bytes"));
		await expect(
			provisionNeoBrowser(data, new AbortController().signal, false, {
				version: BASELINE,
				name,
				path,
				bytes: "incorrect bytes".length,
				sha256: createHash("sha256").update("verified bytes").digest("hex"),
			}),
		).rejects.toThrow("could not be verified");
		expect(fetcher).toHaveBeenCalledExactlyOnceWith(`${CDN}${path}`, {
			redirect: "error",
			signal: expect.any(AbortSignal),
		});
		expect(await readdir(vendor)).toEqual([]);
	});

	it("rejects unsupported architecture without downloading", async () => {
		fixtureHost("win32", "arm64");
		await expect(provisionNeoBrowser(data, new AbortController().signal)).rejects.toThrow("win32/arm64");
		expect(fetcher).not.toHaveBeenCalled();
	});

	it.skipIf(process.platform === "win32")(
		"does not download the payload again when the installed AppImage is current",
		async () => {
			fixtureHost("linux", "x64");
			const appImage = join(vendor, "BrowserOS neo.AppImage");
			await mkdir(dirname(appImage), { recursive: true });
			await writeFile(appImage, "existing fixture", { mode: 0o700 });
			fetcher.mockResolvedValueOnce(Response.json([release([asset(LINUX_X64)])]));
			await expect(provisionNeoBrowser(data, new AbortController().signal)).resolves.toBe(appImage);
			expect(fetcher).toHaveBeenCalledOnce();
			expect(await readFile(appImage, "utf8")).toBe("existing fixture");
		},
	);

	it.runIf(process.platform === "win32")(
		"does not treat a Windows file mode as an executable Linux AppImage",
		async () => {
			fixtureHost("linux", "x64");
			const appImage = join(vendor, "BrowserOS neo.AppImage");
			await mkdir(vendor, { recursive: true });
			await writeFile(appImage, "existing fixture", { mode: 0o700 });
			await expect(provisionNeoBrowser(data, new AbortController().signal)).rejects.toThrow("unrecognized entry");
			expect(fetcher).not.toHaveBeenCalled();
			expect(await readFile(appImage, "utf8")).toBe("existing fixture");
		},
	);

	it.skipIf(process.platform === "win32")(
		"replaces a legacy AppImage only after verifying the newer asset and prevents downgrades",
		async () => {
			fixtureHost("linux", "x64");
			const appImage = join(vendor, "BrowserOS neo.AppImage");
			const name = "BrowserOS_neo_v0.52.1.10_x64.AppImage";
			const next = asset(name, "new app");
			const metadata = [release([asset(LINUX_X64), next])];
			await mkdir(vendor, { recursive: true });
			await writeFile(appImage, "old app", { mode: 0o700 });
			const running = await open(appImage, "r");
			try {
				fetcher.mockResolvedValueOnce(Response.json(metadata)).mockResolvedValueOnce(new Response("bad app"));
				await expect(provisionNeoBrowser(data, new AbortController().signal)).rejects.toThrow(
					"could not be verified",
				);
				expect(await readFile(appImage, "utf8")).toBe("old app");
				expect(await readdir(vendor)).toEqual(["BrowserOS neo.AppImage"]);

				fetcher.mockResolvedValueOnce(Response.json(metadata)).mockResolvedValueOnce(new Response("new app"));
				await expect(provisionNeoBrowser(data, new AbortController().signal)).resolves.toBe(appImage);
				expect(await readlink(appImage)).toBe(name);
				expect(await readFile(appImage, "utf8")).toBe("new app");
				expect(await running.readFile("utf8")).toBe("old app");

				fetcher.mockClear().mockResolvedValueOnce(Response.json([release([asset(LINUX_X64)])]));
				await expect(provisionNeoBrowser(data, new AbortController().signal)).resolves.toBe(appImage);
				expect(fetcher).toHaveBeenCalledOnce();
				expect(await readFile(appImage, "utf8")).toBe("new app");
			} finally {
				await running.close();
			}
		},
	);

	it("rejects missing vendor digests before making an executable available", async () => {
		fixtureHost("linux", "x64");
		fetcher.mockResolvedValueOnce(Response.json([release([{ ...asset(LINUX_X64), digest: "" }])]));
		await expect(provisionNeoBrowser(data, new AbortController().signal)).rejects.toThrow(
			"no verified asset metadata",
		);
		expect(fetcher).toHaveBeenCalledOnce();
		expect(neoBrowserExecutables(data)).toEqual([]);
	});

	it("rejects a conflicting declared size before reading the body", async () => {
		fixtureHost("linux", "x64");
		const body = new Response(new Uint8Array([1]), { headers: { "content-length": "1" } });
		fetcher.mockResolvedValueOnce(Response.json([release([asset(LINUX_X64)])])).mockResolvedValueOnce(body);
		await expect(provisionNeoBrowser(data, new AbortController().signal)).rejects.toThrow("size does not match");
		expect(body.bodyUsed).toBe(false);
		expect(await readdir(vendor)).toEqual([]);
	});

	it("rejects and removes a short payload despite a correct declared size", async () => {
		fixtureHost("linux", "x64");
		fetcher.mockResolvedValueOnce(Response.json([release([asset(LINUX_X64, "ok")])]));
		fetcher.mockResolvedValueOnce(new Response(new Uint8Array([1]), { headers: { "content-length": "2" } }));
		await expect(provisionNeoBrowser(data, new AbortController().signal)).rejects.toThrow("could not be verified");
		expect(await readdir(vendor)).toEqual([]);
	});

	it("cancels a stalled transfer and removes its partial file", async () => {
		fixtureHost("linux", "x64");
		const { promise, resolve } = Promise.withResolvers<void>();
		const cancel = vi.fn();
		fetcher.mockResolvedValueOnce(Response.json([release([asset(LINUX_X64)])]));
		fetcher.mockResolvedValue(
			new Response(
				new ReadableStream<Uint8Array>({
					start(controller) {
						controller.enqueue(new Uint8Array([1, 2]));
					},
					pull() {
						resolve();
					},
					cancel,
				}),
			),
		);
		const abort = new AbortController();
		const installation = provisionNeoBrowser(data, abort.signal);
		await promise;
		abort.abort(new Error("Cancelled fixture transfer"));
		await expect(installation).rejects.toThrow("Cancelled fixture transfer");
		expect(cancel).toHaveBeenCalledOnce();
		expect(await readdir(vendor)).toEqual([]);
	});
});
