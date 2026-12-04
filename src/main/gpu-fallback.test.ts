import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyGpuFallbackIfNeeded, handleGpuProcessGone, isGpuProcessCrash } from "./gpu-fallback";

const app = vi.hoisted(() => ({
	commandLine: { hasSwitch: vi.fn<(name: string) => boolean>() },
	disableHardwareAcceleration: vi.fn(),
	exit: vi.fn(),
	getPath: vi.fn<() => string>(),
	getVersion: vi.fn<() => string>(),
	relaunch: vi.fn(),
}));
vi.mock("electron", () => ({ app }));
vi.mock("./runtime-log", () => ({ writeRuntimeLog: vi.fn() }));

const crash = { type: "GPU", reason: "crashed", exitCode: 1 };
const electronVersion = "36.0.0";
const originalVersions = Object.getOwnPropertyDescriptor(process, "versions")!;
let profile: string;
let markerPath: string;

beforeEach(() => {
	vi.clearAllMocks();
	Object.defineProperty(process, "versions", {
		...originalVersions,
		value: { ...process.versions, electron: electronVersion },
	});
	profile = mkdtempSync(join(tmpdir(), "wisa-gpu-fallback-"));
	markerPath = join(profile, "gpu-fallback.json");
	app.getPath.mockReturnValue(profile);
	app.getVersion.mockReturnValue("1.2.0");
	app.commandLine.hasSwitch.mockReturnValue(false);
});

afterEach(() => {
	Object.defineProperty(process, "versions", originalVersions);
	rmSync(profile, { recursive: true, force: true });
});

describe("isGpuProcessCrash", () => {
	it("triggers the fallback only for GPU process failures", () => {
		expect(isGpuProcessCrash({ type: "GPU", reason: "crashed" })).toBe(true);
		expect(isGpuProcessCrash({ type: "GPU", reason: "oom" })).toBe(true);
		expect(isGpuProcessCrash({ type: "GPU", reason: "launch-failed" })).toBe(true);

		// A normal GPU-process shutdown is lifecycle, not failure.
		expect(isGpuProcessCrash({ type: "GPU", reason: "clean-exit" })).toBe(false);

		// Renderer/utility process exits take other recovery paths.
		expect(isGpuProcessCrash({ type: "Tab", reason: "crashed" })).toBe(false);
		expect(isGpuProcessCrash({ type: "Utility", reason: "crashed" })).toBe(false);
	});
});

describe("GPU crash recovery", () => {
	it("keeps software mode on the same build without restarting on a second GPU exit", () => {
		writeFileSync(markerPath, JSON.stringify({ studioVersion: "1.2.0", electronVersion }));
		expect(applyGpuFallbackIfNeeded()).toBe(true);
		handleGpuProcessGone(crash);
		expect(app.disableHardwareAcceleration).toHaveBeenCalledOnce();
		expect(app.relaunch).not.toHaveBeenCalled();
		expect(app.exit).not.toHaveBeenCalled();
	});

	it.each([
		{ reason: "crashed" },
		{ studioVersion: "1.1.17", electronVersion },
		{ studioVersion: "1.2.0", electronVersion: "0.0.0" },
	])("enables hardware after a legacy or older-build marker (%j)", marker => {
		const original = JSON.stringify(marker);
		writeFileSync(markerPath, original);
		expect(applyGpuFallbackIfNeeded()).toBe(false);
		expect(app.disableHardwareAcceleration).not.toHaveBeenCalled();
		expect(readFileSync(markerPath, "utf8")).toBe(original);
	});

	it("always honors an explicit software launch and does not relaunch into the same mode", () => {
		app.commandLine.hasSwitch.mockImplementation(name => name === "disable-gpu");
		expect(applyGpuFallbackIfNeeded()).toBe(true);
		handleGpuProcessGone(crash);
		expect(app.disableHardwareAcceleration).toHaveBeenCalledOnce();
		expect(app.relaunch).not.toHaveBeenCalled();
	});

	it("persists a crash from the current runtime and requests one recovery launch", () => {
		expect(applyGpuFallbackIfNeeded()).toBe(false);
		handleGpuProcessGone(crash);
		handleGpuProcessGone(crash);
		expect(JSON.parse(readFileSync(markerPath, "utf8"))).toMatchObject({ studioVersion: "1.2.0", reason: "crashed" });
		expect(app.relaunch).toHaveBeenCalledOnce();
		expect(app.exit).toHaveBeenCalledWith(0);
	});
});
