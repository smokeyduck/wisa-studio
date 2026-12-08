import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream, statSync } from "node:fs";
import { mkdir, mkdtemp, rename, rm } from "node:fs/promises";
import { get } from "node:http";
import { createServer } from "node:net";
import { release } from "node:os";
import { dirname, join, resolve } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as NodeReadableStream } from "node:stream/web";
import { setTimeout as delay } from "node:timers/promises";
import { createZstdDecompress } from "node:zlib";
import { LOCAL_MODEL_CONTEXT_WINDOW, LOCAL_MODEL_KEEP_ALIVE_SECONDS, type LocalModelGpu } from "../shared/local-models";
import { localModelGpuEnv, parseOllamaGpu } from "./local-model-hardware";

const VERSION = "0.40.21";
const HOST = "127.0.0.1";
const RELEASE = `https://github.com/ollama/ollama/releases/download/v${VERSION}/`;
const INSTALL_TIMEOUT = 40 * 60_000;
const START_TIMEOUT = 60_000;

interface Asset {
	file: string;
	bytes: number;
	setupDiskBytes: number;
	sha256: string;
	executable: string;
}

// Sizes from the release API; hashes from the upstream sha256sum.txt.
// Disk budgets include the compressed file and the extraction at the same time.
// The gzip trailer and ZIP directory give the Darwin and Windows expansion sizes;
// the streamed Linux zstd frames omit the size, so allow 8 GB conservatively.
// Use the vanilla packages (no supplemental ROCm, MLX or JetPack downloads).
const MAC: Asset = {
	file: "ollama-darwin.tgz",
	bytes: 191_122_583,
	setupDiskBytes: 900_000_000,
	sha256: "f6eb3742fafa6ed9bfe337ddcb8047a4fc369bb75f4eb4097761624e19c012ac",
	executable: "ollama",
};
const ASSETS: Readonly<Record<string, Asset>> = {
	"darwin-arm64": MAC,
	"darwin-x64": MAC,
	"linux-x64": {
		file: "ollama-linux-amd64.tar.zst",
		bytes: 1_678_084_821,
		setupDiskBytes: 8_000_000_000,
		sha256: "cd138f8e33433ad7d5c227859e7dc04f6333e69fb1ad1729da5d972602064d7b",
		executable: "bin/ollama",
	},
	"linux-arm64": {
		file: "ollama-linux-arm64.tar.zst",
		bytes: 1_736_527_046,
		setupDiskBytes: 8_000_000_000,
		sha256: "3c1ea88ea926ff2996ded5d2062a4fca3cccde198b2b3997603b10d121a8be67",
		executable: "bin/ollama",
	},
	"win32-x64": {
		file: "ollama-windows-amd64.zip",
		bytes: 1_742_541_101,
		setupDiskBytes: 4_250_000_000,
		sha256: "fa72024c5efea1161a595d09838e045f2a100feb8ab0c01f4d5b3c9d92c64130",
		executable: "ollama.exe",
	},
	"win32-arm64": {
		file: "ollama-windows-arm64.zip",
		bytes: 463_099_856,
		setupDiskBytes: 1_150_000_000,
		sha256: "6cd6e85c7a18a6d18bd16e0396bb920c8edadbdeda35b8cb021b8c4eb05a5d66",
		executable: "ollama.exe",
	},
};

export type LocalModelRuntimeProgress = (
	phase: "runtime" | "extracting" | "starting",
	total?: number,
	completed?: number,
) => void;

export interface LocalModelRuntime {
	readonly supported: boolean;
	readonly origin: string;
	/** Peak disk budget for a fresh install, not including any models. */
	readonly setupDiskBytes: number;
	installed(): boolean;
	appliedGpu(): string | undefined;
	discoverGpus(signal: AbortSignal): Promise<LocalModelGpu[]>;
	start(onProgress?: LocalModelRuntimeProgress, signal?: AbortSignal): Promise<string>;
	dispose(): void;
}

function windowsTool(tool: string): string {
	return join(process.env.SystemRoot || "C:\\Windows", "System32", tool);
}

async function download(asset: Asset, target: string, signal: AbortSignal, progress: LocalModelRuntimeProgress) {
	progress("runtime", asset.bytes, 0);
	const reply = await fetch(RELEASE + asset.file, { redirect: "manual", signal });
	const location = reply.headers.get("location");
	await reply.body?.cancel();
	if (reply.status !== 302 || !location) throw new Error(`Ollama release download failed (HTTP ${reply.status}).`);
	const url = new URL(location);
	if (url.origin !== "https://release-assets.githubusercontent.com" || url.username || url.password) {
		throw new Error("Ollama download redirected outside GitHub release storage.");
	}

	const response = await fetch(url, { redirect: "error", signal });
	const length = response.headers.get("content-length");
	if (response.status !== 200 || !response.body || (length !== null && length !== String(asset.bytes))) {
		await response.body?.cancel();
		throw new Error(`Ollama release download failed (unexpected HTTP status or size: ${response.status}).`);
	}

	let received = 0;
	let nextUpdate = performance.now() + 200;
	const hash = createHash("sha256");
	const digest = new Transform({
		transform(chunk: Buffer, _encoding, done) {
			received += chunk.byteLength;
			if (received > asset.bytes) return done(new Error("Ollama archive exceeds the pinned size."));
			hash.update(chunk);
			const now = performance.now();
			if (now >= nextUpdate && received < asset.bytes) {
				nextUpdate = now + 200;
				progress("runtime", asset.bytes, received);
			}
			done(null, chunk);
		},
	});
	await pipeline(
		Readable.fromWeb(response.body as unknown as NodeReadableStream),
		digest,
		createWriteStream(target, { flags: "wx", mode: 0o600 }),
		{ signal },
	);
	if (received !== asset.bytes || hash.digest("hex") !== asset.sha256) {
		throw new Error("Ollama archive does not match the pinned release checksum.");
	}
	progress("runtime", asset.bytes, received);
}

async function extract(archive: string, payload: string, signal: AbortSignal) {
	// Windows and macOS ship bsdtar (ZIP and gzip); Linux gets a plain tar stream
	// from Electron's Node zlib, so this does not require a system zstd package.
	const zstd = archive.endsWith(".tar.zst") ? createZstdDecompress() : undefined;
	const tar = spawn(
		process.platform === "win32" ? windowsTool("tar.exe") : "/usr/bin/tar",
		["-xf", zstd ? "-" : archive, "-C", payload],
		{ signal, stdio: [zstd ? "pipe" : "ignore", "ignore", "ignore"], windowsHide: true },
	);
	const { promise: exited, resolve, reject } = Promise.withResolvers<void>();
	let failure: Error | undefined;
	tar.once("error", error => {
		failure = error;
	});
	tar.once("close", (code, signal) => {
		if (failure) reject(failure);
		else if (code === 0) resolve();
		else reject(new Error(`Ollama archive extraction failed (${signal ?? `exit ${code}`}).`));
	});
	if (zstd && tar.stdin) {
		// Wait for tar itself to close before cleanup, even when a pipe fails.
		const results = await Promise.allSettled([
			exited,
			pipeline(createReadStream(archive), zstd, tar.stdin, { signal }),
		]);
		for (const result of results) if (result.status === "rejected") throw result.reason;
	} else {
		await exited;
	}
}

async function install(asset: Asset, target: string, lifetime: AbortSignal, progress: LocalModelRuntimeProgress) {
	const signal = AbortSignal.any([lifetime, AbortSignal.timeout(INSTALL_TIMEOUT)]);
	// The app owns this profile exclusively; a fixed staging name lets the next
	// attempt discard even a multi-GB partial download left by a hard quit.
	const staging = join(dirname(target), ".install");
	await rm(staging, { recursive: true, force: true });
	signal.throwIfAborted();
	await mkdir(staging, { recursive: true, mode: 0o700 });
	try {
		const archive = join(staging, asset.file);
		const payload = join(staging, "payload");
		await download(asset, archive, signal, progress);
		progress("extracting");
		await mkdir(payload, { mode: 0o700 });
		await extract(archive, payload, signal);
		signal.throwIfAborted();
		if (!statSync(join(payload, asset.executable), { throwIfNoEntry: false })?.isFile()) {
			throw new Error("Ollama archive is missing its executable.");
		}
		await rename(payload, target);
	} finally {
		await rm(staging, { recursive: true, force: true });
	}
}

function checkPort(port: number): Promise<number> {
	const { promise, resolve, reject } = Promise.withResolvers<number>();
	const socket = createServer();
	socket.once("error", (error: NodeJS.ErrnoException) => {
		reject(error.code === "EADDRINUSE" ? new Error(`Wisa's local Ollama port ${port} is already in use.`) : error);
	});
	socket.listen(port, HOST, () => {
		const bound = socket.address();
		socket.close(error => {
			if (error) reject(error);
			else resolve(typeof bound === "object" && bound ? bound.port : port);
		});
	});
	return promise;
}

function ready(origin: string, signal: AbortSignal): Promise<boolean> {
	// Bypass proxies and redirects, and do not trust an unbounded response from a loopback port.
	const { promise, resolve } = Promise.withResolvers<boolean>();
	const request = get(
		`${origin}/api/version`,
		{ agent: false, signal: AbortSignal.any([signal, AbortSignal.timeout(1000)]) },
		response => {
			let json = "";
			response.setEncoding("utf8");
			response.on("data", (chunk: string) => {
				json += chunk;
				if (json.length > 1024) response.destroy();
			});
			response.once("close", () => resolve(false));
			response.once("error", () => resolve(false));
			response.once("end", () => {
				try {
					resolve(response.statusCode === 200 && JSON.parse(json)?.version === VERSION);
				} catch {
					resolve(false);
				}
			});
		},
	);
	request.once("error", () => resolve(false));
	return promise;
}

function stop(child: ChildProcess) {
	const pid = child.pid;
	if (pid === undefined || child.exitCode !== null || child.signalCode !== null) return;
	if (process.platform === "win32") {
		// Windows Node signals do not propagate to Ollama's model runners.
		const result = spawnSync(windowsTool("taskkill.exe"), ["/PID", String(pid), "/T", "/F"], {
			stdio: "ignore",
			windowsHide: true,
			timeout: 5000,
		});
		if (result.status !== 0) child.kill();
	} else {
		try {
			process.kill(-pid, "SIGTERM");
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error;
		}
	}
}

type GpuChoice = LocalModelGpu | "auto" | "cpu";

async function launchOllama(
	executable: string,
	root: string,
	address: string,
	gpuEnv: NodeJS.ProcessEnv,
	lifetimeSignal: AbortSignal,
) {
	const home = join(root, "home");
	const models = join(root, "models");
	await Promise.all([mkdir(home, { recursive: true, mode: 0o700 }), mkdir(models, { recursive: true, mode: 0o700 })]);
	lifetimeSignal.throwIfAborted();
	const env = { ...process.env };
	for (const key of Object.keys(env)) {
		const upper = key.toUpperCase();
		if (
			upper.startsWith("OLLAMA_") ||
			upper === "HOME" ||
			upper === "USERPROFILE" ||
			(process.platform !== "darwin" &&
				[
					"CUDA_VISIBLE_DEVICES",
					"HIP_VISIBLE_DEVICES",
					"ROCR_VISIBLE_DEVICES",
					"GPU_DEVICE_ORDINAL",
					"GGML_VK_VISIBLE_DEVICES",
				].includes(upper))
		)
			delete env[key];
	}
	const server = spawn(executable, ["serve"], {
		cwd: dirname(executable),
		detached: process.platform !== "win32",
		env: {
			...env,
			...gpuEnv,
			HOME: home,
			USERPROFILE: home,
			OLLAMA_HOST: address,
			OLLAMA_MODELS: models,
			OLLAMA_NO_CLOUD: "1",
			OLLAMA_CONTEXT_LENGTH: String(LOCAL_MODEL_CONTEXT_WINDOW),
			OLLAMA_KEEP_ALIVE: String(LOCAL_MODEL_KEEP_ALIVE_SECONDS),
		},
		stdio: ["ignore", "ignore", "pipe"],
		windowsHide: true,
	});
	const ended = new AbortController();
	server.once("error", error => ended.abort(new Error("Could not launch Ollama.", { cause: error })));
	server.once("exit", (code, signal) => ended.abort(new Error(`Ollama stopped (${signal ?? `exit ${code}`}).`)));
	// The daemon logs hardware discovery before it starts serving requests.
	const expected = `Listening on ${address} (version ${VERSION})`;
	const gpus: LocalModelGpu[] = [];
	let tail = "";
	let listening = false;
	const readStderr = (chunk: string) => {
		const lines = (tail + chunk).split("\n");
		tail = lines.pop()!.slice(-8192);
		for (const line of lines) {
			if (line.includes(expected)) listening = true;
			else if (process.platform !== "darwin") {
				const gpu = parseOllamaGpu(line);
				if (gpu) gpus.push(gpu);
			}
		}
	};
	server.stderr.setEncoding("utf8");
	server.stderr.on("data", readStderr);
	const signal = AbortSignal.any([lifetimeSignal, ended.signal, AbortSignal.timeout(START_TIMEOUT)]);
	try {
		while (true) {
			signal.throwIfAborted();
			if (listening && (await ready(`http://${address}`, signal))) {
				signal.throwIfAborted();
				return { server, gpus };
			}
			await delay(200, undefined, { signal });
		}
	} catch (error) {
		stop(server);
		throw signal.reason ?? error;
	} finally {
		server.stderr.off("data", readStderr);
		server.stderr.resume();
	}
}

export function createLocalModelRuntime(dataPath: string, gpuChoice: () => GpuChoice): LocalModelRuntime {
	const platform = `${process.platform}-${process.arch}`;
	// Upstream builds both slices of the universal CLI for macOS 14+.
	const asset = process.platform === "darwin" && Number.parseInt(release(), 10) < 23 ? undefined : ASSETS[platform];
	const root = resolve(dataPath);
	// Stable for Core's saved provider; independent of other Wisa profiles and Ollama's own 11434.
	const port = 16384 + (createHash("sha256").update(root).digest().readUInt16BE() & 0x3fff);
	const address = `${HOST}:${port}`;
	const origin = `http://${address}`;
	const target = join(root, "runtime", `${VERSION}-${platform}`);
	const executable = asset && join(target, asset.executable);
	const lifetime = new AbortController();
	const listeners = new Set<LocalModelRuntimeProgress>();
	let lastProgress: Parameters<LocalModelRuntimeProgress> | undefined;
	let starting: { controller: AbortController; ready: Promise<string> } | undefined;
	let consumers = 0;
	let child: ChildProcess | undefined;
	let appliedGpu: string | undefined;
	const report: LocalModelRuntimeProgress = (...progress) => {
		lastProgress = progress;
		for (const listener of listeners) listener(...progress);
	};
	const installed = () => Boolean(executable && statSync(executable, { throwIfNoEntry: false })?.isFile());

	async function start(lifetimeSignal: AbortSignal) {
		if (!asset || !executable) throw new Error("Ollama has no managed runtime for this system.");
		const gpu = gpuChoice();
		appliedGpu = typeof gpu === "string" ? gpu : gpu.id;
		await checkPort(port);
		lifetimeSignal.throwIfAborted();
		if (!installed()) {
			await install(asset, target, lifetimeSignal, report);
			await checkPort(port);
		}

		report("starting");
		const { server, gpus } = await launchOllama(
			executable,
			root,
			address,
			localModelGpuEnv(process.platform, gpu),
			lifetimeSignal,
		);
		const device = gpus.length === 1 ? gpus[0] : undefined;
		const matched =
			gpu === "auto" ||
			(gpu === "cpu"
				? gpus.length === 0
				: device?.backend === gpu.backend &&
					(gpu.pciId && device.pciId
						? device.pciId === gpu.pciId
						: device.id === gpu.id && device.name === gpu.name));
		if (!matched || lifetimeSignal.aborted) {
			stop(server);
			lifetimeSignal.throwIfAborted();
			throw new Error("Ollama did not activate the selected device. Select another GPU or use Automatic.");
		}
		child = server;
		server.once("exit", () => {
			if (child === server) {
				child = undefined;
				appliedGpu = undefined;
			}
		});
		return origin;
	}

	return {
		supported: asset !== undefined,
		origin,
		setupDiskBytes: asset?.setupDiskBytes ?? 0,
		installed,
		appliedGpu: () => appliedGpu,
		async discoverGpus(signal) {
			if (!executable || !installed() || process.platform === "darwin") return [];
			const staging = await mkdtemp(join(root, "gpu-probe-"));
			try {
				const address = `${HOST}:${await checkPort(0)}`;
				const { server, gpus } = await launchOllama(
					executable,
					staging,
					address,
					{ OLLAMA_IGPU_ENABLE: "1" },
					signal,
				);
				stop(server);
				return gpus;
			} finally {
				await rm(staging, { recursive: true, force: true });
			}
		},
		async start(onProgress, signal = lifetime.signal) {
			lifetime.signal.throwIfAborted();
			signal.throwIfAborted();
			if (starting?.controller.signal.aborted) {
				await starting.ready.catch(() => {});
				signal.throwIfAborted();
			}
			if (!starting && child) return origin;
			if (!starting) {
				const controller = new AbortController();
				const ready = start(AbortSignal.any([controller.signal, lifetime.signal])).finally(() => {
					starting = undefined;
					lastProgress = undefined;
				});
				starting = { controller, ready };
			}
			const run = starting;
			const { promise: cancelled, reject } = Promise.withResolvers<never>();
			const abort = () => reject(signal.reason);
			consumers++;
			signal.addEventListener("abort", abort, { once: true });
			if (onProgress) {
				listeners.add(onProgress);
				if (lastProgress) onProgress(...lastProgress);
			}
			try {
				return await Promise.race([run.ready, cancelled]);
			} finally {
				if (onProgress) listeners.delete(onProgress);
				signal.removeEventListener("abort", abort);
				if (--consumers === 0 && starting === run) run.controller.abort();
			}
		},
		dispose() {
			lifetime.abort();
			if (child) {
				const server = child;
				child = undefined;
				stop(server);
			}
		},
	};
}
