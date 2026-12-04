/**
 * Software-rendering escape hatch. When the Chromium GPU process crashes on a
 * machine (typical on Windows 10 with old Intel graphics drivers), every
 * window goes black while the app keeps running — the classic blank-screen
 * failure. Relaunching once with hardware acceleration disabled is the
 * standard recovery.
 *
 * The marker must live on disk and be read before `app.whenReady()` —
 * `app.disableHardwareAcceleration()` is only legal that early.
 */
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { app } from "electron";
import { writeRuntimeLog } from "./runtime-log";

const MARKER_FILENAME = "gpu-fallback.json";
let fallbackActive = false;
let relaunchedForGpu = false;

function markerPath(): string {
	return join(app.getPath("userData"), MARKER_FILENAME);
}

/**
 * Stay in software mode after a crash on this build. A different Studio or
 * Electron version gets to try hardware again without erasing the diagnostic.
 */
export function applyGpuFallbackIfNeeded(): boolean {
	const forcedSoftware = app.commandLine.hasSwitch("disable-gpu");
	fallbackActive = forcedSoftware;
	if (!forcedSoftware && app.commandLine.hasSwitch("enable-gpu")) {
		try {
			rmSync(markerPath(), { force: true });
		} catch {
			// Marker is advisory; failing to clear it must not block startup.
		}
	} else if (!forcedSoftware) {
		try {
			const marker: unknown = JSON.parse(readFileSync(markerPath(), "utf8"));
			fallbackActive =
				!!marker &&
				typeof marker === "object" &&
				"studioVersion" in marker &&
				"electronVersion" in marker &&
				marker.studioVersion === app.getVersion() &&
				marker.electronVersion === process.versions.electron;
		} catch {
			// Missing, unreadable or legacy marker: try Chromium's normal hardware path.
		}
	}
	if (fallbackActive) {
		app.disableHardwareAcceleration();
		writeRuntimeLog({
			source: "gpu-fallback",
			message: "Hardware acceleration disabled (crash marker or --disable-gpu)",
		});
	}
	return fallbackActive;
}

/** GPU-process exits that mean compositing is dead — clean-exit is lifecycle. */
export function isGpuProcessCrash(details: { type: string; reason: string }): boolean {
	return details.type === "GPU" && details.reason !== "clean-exit";
}

/**
 * Called from the `child-process-gone` handler. A dead GPU process is
 * unrecoverable in place — mark software rendering and relaunch once so the
 * user gets a usable window back instead of a black screen.
 */
export function handleGpuProcessGone(details: { type: string; reason: string; exitCode: number | undefined }): void {
	if (!isGpuProcessCrash(details) || fallbackActive || relaunchedForGpu) return;
	relaunchedForGpu = true;
	let saved = false;
	try {
		writeFileSync(
			markerPath(),
			JSON.stringify({
				at: new Date().toISOString(),
				reason: details.reason,
				exitCode: details.exitCode ?? null,
				studioVersion: app.getVersion(),
				electronVersion: process.versions.electron,
			}),
		);
		saved = true;
	} catch {
		// A read-only profile still needs a recovery launch.
	}
	writeRuntimeLog({
		source: "gpu-fallback",
		message: `GPU process exited (${details.reason}) - relaunching with software rendering`,
		details: { reason: details.reason, exitCode: details.exitCode ?? null },
	});
	if (!saved || app.commandLine.hasSwitch("enable-gpu")) {
		const args = process.argv.slice(1).filter(arg => !/^--enable-gpu(?:=|$)/.test(arg));
		app.relaunch({ args: [...args, "--disable-gpu"] });
	} else {
		app.relaunch();
	}
	app.exit(0);
}
