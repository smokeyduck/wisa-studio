import { execFile } from "node:child_process";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { DOMParser } from "linkedom/worker";
import type { LocalModelGpu, LocalModelGpuInventory } from "../shared/local-models";

const exec = promisify(execFile);
const MIB = 2 ** 20;
const DRM = "/sys/class/drm";
const GPU_UUID = /^GPU-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const ORDINAL = /^\d+$/;
const OLLAMA_BYTES = { B: 1, KiB: 2 ** 10, MiB: MIB, GiB: 2 ** 30 };

function positiveBytes(value: number): number {
	return Number.isSafeInteger(value) && value > 0 ? value : 0;
}

function normalizePciId(value: string): string {
	// nvidia-smi pads the PCI domain to eight digits; CUDA/Vulkan use four.
	return value
		.trim()
		.toLowerCase()
		.replace(/^0000(?=[0-9a-f]{4}:)/, "");
}

function gpuId(backend: LocalModelGpu["backend"], filterId: string, pciId?: string): string {
	return `${backend}:${backend === "cuda" && GPU_UUID.test(filterId) ? filterId.toLowerCase() : pciId || filterId}`;
}

export function parseNvidiaGpus(output: string): LocalModelGpu[] {
	const gpus: LocalModelGpu[] = [];
	for (const line of output.split("\n")) {
		// Name is last so commas in product names cannot shift the other columns.
		const row = /^([^,]+),([^,]+),([^,]+),(.+)$/.exec(line.trim());
		if (!row) continue;
		const filterId = row[1].trim();
		if (!GPU_UUID.test(filterId)) continue;
		const name = row[4].trim().replace(/^"(.*)"$/, (_, quoted: string) => quoted.replaceAll('""', '"'));
		if (!name) continue;
		const bytes = positiveBytes(Number(row[3].trim()) * MIB);
		const pciId = normalizePciId(row[2]);
		gpus.push({
			id: gpuId("cuda", filterId),
			name,
			backend: "cuda",
			filterId,
			...(bytes > 0 ? { bytes } : {}),
			...(/^[0-9a-f]+:[0-9a-f]{2}:[0-9a-f]{2}\.[0-7]$/.test(pciId) ? { pciId } : {}),
		});
	}
	return gpus;
}

async function nvidiaGpus(signal: AbortSignal): Promise<LocalModelGpu[]> {
	const options = { signal, timeout: 3_000, windowsHide: true };
	const args = ["--query-gpu=uuid,pci.bus_id,memory.total,name", "--format=csv,noheader,nounits"];
	try {
		return parseNvidiaGpus((await exec("nvidia-smi", args, options)).stdout);
	} catch (error) {
		if (process.platform !== "win32" || (error as NodeJS.ErrnoException).code !== "ENOENT") return [];
	}
	// The Studio launch environment need not contain the driver directories in PATH.
	const { SystemRoot, ProgramW6432, ProgramFiles } = process.env;
	const programFiles = ProgramW6432 || ProgramFiles;
	for (const path of [
		SystemRoot && join(SystemRoot, "System32", "nvidia-smi.exe"),
		programFiles && join(programFiles, "NVIDIA Corporation", "NVSMI", "nvidia-smi.exe"),
	]) {
		if (!path) continue;
		try {
			return parseNvidiaGpus((await exec(path, args, options)).stdout);
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code !== "ENOENT") return [];
		}
	}
	return [];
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
	const cards = await readdir(DRM).catch(() => []);
	let largest = 0;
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

export async function inspectLocalModelGraphics(signal: AbortSignal): Promise<LocalModelGpuInventory> {
	if (process.platform === "darwin") {
		const appleSilicon =
			process.arch === "arm64" ||
			(
				await exec("/usr/sbin/sysctl", ["-n", "hw.optional.arm64"], { signal, timeout: 1000 }).catch(() => null)
			)?.stdout.trim() === "1";
		return { graphics: { kind: appleSilicon ? "unified" : "cpu" }, gpus: [] };
	}
	if (process.platform !== "win32" && process.platform !== "linux") {
		return { graphics: { kind: "unknown" }, gpus: [] };
	}
	const gpus = await nvidiaGpus(signal);
	let bytes = 0;
	for (const gpu of gpus) bytes = Math.max(bytes, gpu.bytes ?? 0);
	if (bytes === 0) {
		bytes = process.platform === "win32" ? await windowsVram(signal).catch(() => 0) : await linuxVram(signal);
	}
	// DxDiag/DRM establish a memory estimate, not a selectable backend device.
	return { graphics: bytes > 0 ? { kind: "dedicated", bytes } : { kind: "unknown" }, gpus };
}

export function parseOllamaGpu(line: string): LocalModelGpu | undefined {
	if (!line.includes('msg="inference compute"')) return;
	// v0.40.21 uses slog's text handler; quoted names/values can contain spaces and escapes.
	const fields = new Map<string, string>();
	for (const [, key, raw] of line.matchAll(/(?:^|\s)([\w.]+)=("(?:[^"\\]|\\.)*"|\S+)/g)) {
		if (raw.startsWith('"')) {
			try {
				fields.set(key, JSON.parse(raw));
			} catch {}
		} else {
			fields.set(key, raw);
		}
	}
	if (fields.get("msg") !== "inference compute") return;
	const backend = fields.get("library")?.toLowerCase();
	if (backend !== "cuda" && backend !== "rocm" && backend !== "vulkan") return;
	const id = fields.get("id") ?? "";
	const reportedFilter = fields.get("filter_id") || "";
	let filterId = reportedFilter;
	if (backend === "cuda" && GPU_UUID.test(id)) {
		filterId = id;
	} else if (!filterId && backend === "rocm" && /^GPU-[0-9a-f]+$/i.test(id)) {
		filterId = id;
	}
	// A numeric `id` is post-filtered. Never derive a visibility ordinal from it.
	if (
		!ORDINAL.test(filterId) &&
		!(backend === "cuda" && GPU_UUID.test(filterId)) &&
		!(backend === "rocm" && /^GPU-[0-9a-f]+$/i.test(filterId))
	) {
		return;
	}
	const name = fields.get("description") || fields.get("name");
	if (!name) return;
	const pciId = normalizePciId(fields.get("pci_id") ?? "");
	const total = /^(\d+(?:\.\d+)?) (B|KiB|MiB|GiB)$/.exec(fields.get("total") ?? "");
	const bytes = total
		? positiveBytes(Math.round(Number(total[1]) * OLLAMA_BYTES[total[2] as keyof typeof OLLAMA_BYTES]))
		: 0;
	const type = fields.get("type")?.toLowerCase();
	return {
		id: gpuId(backend, filterId, pciId),
		name,
		backend,
		filterId,
		...(pciId ? { pciId } : {}),
		...(bytes > 0 ? { bytes } : {}),
		...(type === "igpu" || type === "discrete" ? { integrated: type === "igpu" } : {}),
	};
}

export function preferCudaUuid(gpu: LocalModelGpu, hostGpus: readonly LocalModelGpu[]): LocalModelGpu {
	if (gpu.backend !== "cuda") return gpu;
	const host = hostGpus.find(
		candidate =>
			candidate.backend === "cuda" &&
			(candidate.id === gpu.id || (gpu.pciId !== undefined && gpu.pciId === candidate.pciId)),
	);
	// The Ollama ordinal and nvidia-smi order need not coincide. Match only by physical identity.
	return host
		? { ...gpu, id: host.id, filterId: host.filterId, ...(host.bytes !== undefined ? { bytes: host.bytes } : {}) }
		: gpu;
}

export function localModelGpuEnv(
	platform: NodeJS.Platform,
	selection: LocalModelGpu | "auto" | "cpu",
): NodeJS.ProcessEnv {
	if (platform !== "win32" && platform !== "linux") return {};
	if (selection === "auto") return { OLLAMA_IGPU_ENABLE: "0" };
	const gpu = selection === "cpu" ? undefined : selection;
	const env: NodeJS.ProcessEnv = {
		OLLAMA_IGPU_ENABLE: gpu?.integrated ? "1" : "0",
		OLLAMA_VULKAN: gpu?.backend === "vulkan" ? "1" : "0",
		CUDA_VISIBLE_DEVICES: gpu?.backend === "cuda" ? gpu.filterId : "-1",
	};
	if (platform === "linux") {
		env.ROCR_VISIBLE_DEVICES = gpu?.backend === "rocm" ? gpu.filterId : "-1";
		// ROCR filters first. HIP's ordinal is then zero and takes precedence over CUDA=-1.
		env.HIP_VISIBLE_DEVICES = gpu?.backend === "rocm" ? "0" : "-1";
	} else {
		env.HIP_VISIBLE_DEVICES = gpu?.backend === "rocm" ? gpu.filterId : "-1";
	}
	env.GGML_VK_VISIBLE_DEVICES = gpu?.backend === "vulkan" ? gpu.filterId : "-1";
	return env;
}
