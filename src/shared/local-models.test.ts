import { describe, expect, it } from "vitest";
import { type LocalModelSystem, type LocalModelVariant, localModelFit } from "./local-models";

const model: LocalModelVariant = { id: "qwen3:4b", bytes: 2.5e9 };
const gib = 2 ** 30;
const device: LocalModelSystem = {
	fastResponseModelIds: [],
	graphics: { kind: "unified" },
	freeDiskBytes: 10e9,
	installedModels: [],
	memoryBytes: 16 * gib,
	runtimeInstalled: false,
	setupDiskBytes: 0.9e9,
	supported: true,
};

describe("local model suitability", () => {
	it("includes first-use disk space but does not require redownloading cached files", () => {
		const lowDisk = { ...device, freeDiskBytes: 2.6e9 };
		expect(localModelFit(model, lowDisk)).toBe("unavailable");
		expect(localModelFit(model, { ...lowDisk, runtimeInstalled: true })).toBe("smooth");
		expect(
			localModelFit(model, { ...device, runtimeInstalled: true, installedModels: [model], freeDiskBytes: 10e6 }),
		).toBe("smooth");
	});

	it("reserves a single memory pool for macOS and doesn't count it again as VRAM", () => {
		expect(localModelFit(model, { ...device, memoryBytes: 9 * gib })).toBe("normal");
		expect(localModelFit({ id: "model:large", bytes: 9 * gib }, { ...device, runtimeInstalled: true })).toBe("weak");
		expect(localModelFit(model, { ...device, memoryBytes: 8 * gib })).toBe("unavailable");
		expect(localModelFit(model, { ...device, supported: false })).toBe("unavailable");
	});

	it("uses dedicated VRAM before requiring enough host RAM for the entire model", () => {
		const pc = {
			...device,
			freeDiskBytes: 100e9,
			memoryBytes: 6 * gib,
			graphics: { kind: "dedicated", bytes: 8 * gib },
		} as const;
		expect(localModelFit(model, pc)).toBe("smooth");
		expect(localModelFit(model, { ...pc, graphics: { ...pc.graphics, bytes: 6 * gib } })).toBe("normal");
		expect(localModelFit(model, { ...pc, graphics: { ...pc.graphics, bytes: 4 * gib } })).toBe("weak");
		expect(localModelFit(model, { ...pc, memoryBytes: 3 * gib })).toBe("unavailable");
		expect(localModelFit({ id: "qwen4:35b", bytes: 36e9 }, { ...pc, memoryBytes: 16 * gib })).toBe("unavailable");
		const multiple = { ...pc, graphics: { ...pc.graphics, totalBytes: 16 * gib } };
		expect(localModelFit({ id: "model:split", bytes: 11e9 }, multiple)).toBe("weak");
	});

	it("separates a CPU fallback from unreadable VRAM", () => {
		const noProbe = { ...device, graphics: { kind: "unknown" } } as const;
		expect(localModelFit(model, noProbe)).toBe("weak");
		expect(localModelFit(model, { ...noProbe, memoryBytes: 6 * gib })).toBe("unknown");
		expect(localModelFit(model, { ...noProbe, memoryBytes: 6 * gib, graphics: { kind: "cpu" } })).toBe("unavailable");
	});
});
