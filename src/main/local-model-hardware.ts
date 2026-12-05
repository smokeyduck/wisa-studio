import { execFile } from "node:child_process";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { DOMParser } from "linkedom/worker";
import type { LocalModelGraphics } from "../shared/local-models";

const exec = promisify(execFile);
const MIB = 2 ** 20;
const DRM = "/sys/class/drm";

function positiveBytes(value: number): number {
	return Number.isSafeInteger(value) && value > 0 ? value : 0;
}

export function windowsDedicatedVram(report: Uint8Array): number {
	const encoding = report[0] === 0xff ? "utf-16le" : report[0] === 0xfe ? "utf-16be" : "utf-8";
	const xml = new DOMParser().parseFromString(new TextDecoder(encoding).decode(report), "text/xml");
	let largest = 0;
	// DxDiag reports display and render-only adapters. Never use DisplayMemory or SharedMemory.
	for (const entry of xml.getElementsByTagName("DedicatedMemory")) {
		const match = /^([\d.,\s]+)\s*MB$/i.exec(entry.textContent?.trim() ?? "");
		if (match) largest = Math.max(largest, positiveBytes(Number(match[1].replace(/[.,\s]/g, "")) * MIB));
	}
	return largest;
}

async function windowsVram(signal: AbortSignal): Promise<number> {
	const systemRoot = process.env.SystemRoot;
	if (!systemRoot) return 0;
	const dir = await mkdtemp(join(tmpdir(), "wisa-dxdiag-"));
	try {
		const report = join(dir, "gpu.xml");
		await exec(join(systemRoot, "System32", "dxdiag.exe"), ["/whql:off", "/x", report], {
			signal,
			timeout: 12_000,
			windowsHide: true,
		});
		return windowsDedicatedVram(await readFile(report, { signal }));
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
}

async function linuxVram(signal: AbortSignal): Promise<number> {
	const [nvidia, cards] = await Promise.all([
		exec("nvidia-smi", ["--query-gpu=memory.total", "--format=csv,noheader,nounits"], {
			signal,
			timeout: 3_000,
		}).catch(() => null),
		readdir(DRM).catch(() => []),
	]);
	let largest = 0;
	for (const line of nvidia?.stdout.split("\n") ?? []) {
		largest = Math.max(largest, positiveBytes(Number(line.trim()) * MIB));
	}
	// The amdgpu driver exposes dedicated VRAM in bytes; don't use GTT (system RAM).
	for (const card of cards) {
		if (!/^card\d+$/.test(card)) continue;
		const value = await readFile(join(DRM, card, "device", "mem_info_vram_total"), {
			encoding: "utf8",
			signal,
		}).catch(() => "");
		largest = Math.max(largest, positiveBytes(Number(value)));
	}
	return largest;
}

export async function inspectLocalModelGraphics(signal: AbortSignal): Promise<LocalModelGraphics> {
	if (process.platform === "darwin") {
		const appleSilicon =
			process.arch === "arm64" ||
			(
				await exec("/usr/sbin/sysctl", ["-n", "hw.optional.arm64"], { signal, timeout: 1000 }).catch(() => null)
			)?.stdout.trim() === "1";
		return { kind: appleSilicon ? "unified" : "cpu" };
	}
	const bytes =
		process.platform === "win32"
			? await windowsVram(signal).catch(() => 0)
			: process.platform === "linux"
				? await linuxVram(signal)
				: 0;
	return bytes > 0 ? { kind: "dedicated", bytes } : { kind: "unknown" };
}
