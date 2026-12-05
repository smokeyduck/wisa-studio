import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { createWriteStream, existsSync } from "node:fs";
import { mkdir, mkdtemp, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as NodeReadableStream } from "node:stream/web";
import { promisify } from "node:util";
import { app, utilityProcess } from "electron";
import type { VietnameseSpeechReply, VietnameseSpeechRequest } from "./vietnamese-speech-worker";

const run = promisify(execFile);
// Sherpa 2.x removed the built-in eSpeak frontend required by this Piper voice.
const ENGINE_VERSION = "1.12.40";
const ENGINE_INTEGRITY: Readonly<Record<string, string>> = {
	"darwin-arm64": "n5JGcN5+M7rY4ELP/R1iTex87qylpUdhDGCLDeICJ4IQ0HnvvvA0Lg4mtWEFoYqxNKTNehfY775GTDBXQITUXQ==",
	"darwin-x64": "ks+A+ecmgpy3BiVmVkSW4S7W7ce4XSjE3/ueIUtiMzuGr4Tv/+Jzae4EPTWME66CmEw2iDPSIkHci9A7ogNU+w==",
	"linux-x64": "f8zAj0sdPrci7vvlD2ZJJyYAoLEw1eX7k+1z1ikR5C5AKNAq8m8pVegzA1440+N/mcqfktw/saL16I5K/WJH5Q==",
	"linux-arm64": "qVfwS5JNfsglk3fbfHSlVba+lAykVUtPc80mVgbHNDeGfh35XmVdWOLUUMbJLc6bJo9tdi+pJQliCEcrEQnxjA==",
	"win-x64": "lJocASv7uMilLHNUH00dcDXmHMDdvWV7rAar9VIpE2tbHCirsTBm38r2kaUErBVohVhGJrlHIiUkuz9M5+qdTg==",
};
const VOICE = "vits-piper-vi_VN-vais1000-medium-int8";
const VOICE_SHA256 = "60e8b82a27cfb9bfa527f5789f0879d02ec73a7397659973b937c823c326d5dd";
const INSTALL_TIMEOUT_MS = 15 * 60_000;
const SYNTHESIS_TIMEOUT_MS = 120_000;

let preparing: Promise<Omit<VietnameseSpeechRequest, "text">> | undefined;

/** Only a complete, checksum-verified archive can become a reusable installation. */
async function install(
	root: string,
	name: string,
	url: string,
	archiveName: string,
	integrity: { sha512: string } | { sha256: string },
): Promise<string> {
	const target = join(root, name);
	if (existsSync(target)) return target;
	await mkdir(root, { recursive: true });
	const staging = await mkdtemp(join(root, ".install-"));
	try {
		const signal = AbortSignal.timeout(INSTALL_TIMEOUT_MS);
		const response = await fetch(url, { signal });
		if (!response.ok || !response.body) throw new Error(`${archiveName}: HTTP ${response.status}`);
		const hash = createHash("sha512" in integrity ? "sha512" : "sha256");
		const archive = join(staging, archiveName);
		const digest = new Transform({
			transform(chunk: Buffer, _encoding, done) {
				hash.update(chunk);
				done(null, chunk);
			},
		});
		// Node fetch already returns a Web Stream; the DOM declarations omit Node's extra methods.
		const source = Readable.fromWeb(response.body as unknown as NodeReadableStream);
		await pipeline(source, digest, createWriteStream(archive), { signal });
		const verified =
			"sha512" in integrity ? hash.digest("base64") === integrity.sha512 : hash.digest("hex") === integrity.sha256;
		if (!verified) throw new Error(`${archiveName}: checksum mismatch`);
		const payload = join(staging, "payload");
		await mkdir(payload);
		await run(
			process.platform === "win32" ? "tar.exe" : "tar",
			["-xf", archive, "-C", payload, "--strip-components=1"],
			{ signal, windowsHide: true },
		);
		await rename(payload, target);
		return target;
	} finally {
		await rm(staging, { recursive: true, force: true });
	}
}

async function prepare() {
	const target = `${process.platform === "win32" ? "win" : process.platform}-${process.arch}`;
	const sha512 = ENGINE_INTEGRITY[target];
	if (!sha512) throw new Error("Offline Vietnamese speech is unavailable on this device.");
	const root = join(app.getPath("userData"), "speech");
	const pkg = `sherpa-onnx-${target}`;
	const engine = `${pkg}-${ENGINE_VERSION}`;
	const engineDir = await install(root, engine, `https://registry.npmjs.org/${pkg}/-/${engine}.tgz`, `${engine}.tgz`, {
		sha512,
	});
	const voiceArchive = `${VOICE}.tar.bz2`;
	const voiceDir = await install(
		root,
		VOICE,
		`https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/${voiceArchive}`,
		voiceArchive,
		{ sha256: VOICE_SHA256 },
	);
	return { engineDir, voiceDir };
}

export async function synthesizeVietnameseSpeech(text: string, caller: AbortSignal): Promise<Uint8Array<ArrayBuffer>> {
	caller.throwIfAborted();
	preparing ??= prepare().finally(() => {
		preparing = undefined;
	});
	const paths = await preparing;
	const signal = AbortSignal.any([caller, AbortSignal.timeout(SYNTHESIS_TIMEOUT_MS)]);
	signal.throwIfAborted();
	// Isolate native inference so cancellation or a native failure can't stall Studio.
	// The downloaded, checksum-pinned addon isn't signed by Wisa's macOS identity.
	const child = utilityProcess.fork(join(import.meta.dirname, "vietnamese-speech-worker.js"), [], {
		allowLoadingUnsignedLibraries: true,
		serviceName: "Vietnamese Speech",
		stdio: "ignore",
	});
	const { promise, resolve, reject } = Promise.withResolvers<Uint8Array<ArrayBuffer>>();
	const abort = () => reject(signal.reason);
	signal.addEventListener("abort", abort, { once: true });
	child.once("exit", code => reject(new Error(`Vietnamese speech process exited (${code})`)));
	child.once("message", (reply: VietnameseSpeechReply) => {
		if ("error" in reply) reject(new Error(reply.error));
		else resolve(reply.audio);
	});
	try {
		child.postMessage({ ...paths, text } satisfies VietnameseSpeechRequest);
		return await promise;
	} finally {
		signal.removeEventListener("abort", abort);
		child.kill();
	}
}
