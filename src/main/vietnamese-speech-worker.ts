import { createRequire } from "node:module";
import { join } from "node:path";

export interface VietnameseSpeechRequest {
	engineDir: string;
	voiceDir: string;
	text: string;
}

export type VietnameseSpeechReply = { audio: Uint8Array<ArrayBuffer> } | { error: string };

interface SherpaTts {
	createOfflineTts(config: {
		model: { vits: { model: string; tokens: string; dataDir: string }; numThreads: number };
	}): object;
	offlineTtsGenerate(
		handle: object,
		input: { text: string; sid: number; speed: number; enableExternalBuffer: boolean },
	): {
		samples: Float32Array;
		sampleRate: number;
	};
}

function encodeWav(samples: Float32Array, rate: number): Buffer<ArrayBuffer> {
	const size = samples.length * 2;
	const wav = Buffer.allocUnsafe(44 + size);
	wav.write("RIFF", 0);
	wav.writeUInt32LE(36 + size, 4);
	wav.write("WAVEfmt ", 8);
	wav.writeUInt32LE(16, 16); // PCM format block size
	wav.writeUInt16LE(1, 20); // integer PCM
	wav.writeUInt16LE(1, 22); // mono
	wav.writeUInt32LE(rate, 24);
	wav.writeUInt32LE(rate * 2, 28);
	wav.writeUInt16LE(2, 32);
	wav.writeUInt16LE(16, 34);
	wav.write("data", 36);
	wav.writeUInt32LE(size, 40);
	for (let i = 0; i < samples.length; i++) {
		wav.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(samples[i] * 32768))), 44 + i * 2);
	}
	return wav;
}

const load = createRequire(import.meta.url);
const port = process.parentPort;
port.once("message", ({ data }: { data: VietnameseSpeechRequest }) => {
	try {
		const { engineDir, voiceDir, text } = data;
		const sherpa = load(join(engineDir, "sherpa-onnx.node")) as SherpaTts;
		const tts = sherpa.createOfflineTts({
			model: {
				vits: {
					model: join(voiceDir, "vi_VN-vais1000-medium.onnx"),
					tokens: join(voiceDir, "tokens.txt"),
					dataDir: join(voiceDir, "espeak-ng-data"),
				},
				numThreads: 2,
			},
		});
		const { samples, sampleRate } = sherpa.offlineTtsGenerate(tts, {
			text,
			sid: 0,
			speed: 1,
			enableExternalBuffer: false, // Electron forbids native external ArrayBuffers.
		});
		if (!samples.length) throw new Error("Vietnamese speech produced no audio.");
		port.postMessage({ audio: encodeWav(samples, sampleRate) } satisfies VietnameseSpeechReply);
	} catch (error) {
		port.postMessage({
			error: error instanceof Error ? error.message : String(error),
		} satisfies VietnameseSpeechReply);
	}
});
