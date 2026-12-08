import { describe, expect, it } from "vitest";
import {
	localModelGpuEnv,
	parseNvidiaGpus,
	parseOllamaGpu,
	preferCudaUuid,
	windowsDedicatedVram,
} from "./local-model-hardware";

describe("Windows graphics memory", () => {
	it("uses the largest dedicated adapter, including render-only GPUs, without adding shared memory", () => {
		const xml = `\uFEFF<?xml version="1.0" encoding="UTF-16"?>
<DxDiag>
  <DisplayDevices><DisplayDevice>
    <DedicatedMemory>128 MB</DedicatedMemory>
    <DisplayMemory>24192 MB</DisplayMemory>
    <SharedMemory>24064 MB</SharedMemory>
  </DisplayDevice></DisplayDevices>
  <RenderDevices><RenderDevice>
    <DedicatedMemory>12,288 MB</DedicatedMemory>
  </RenderDevice></RenderDevices>
</DxDiag>`;
		expect(windowsDedicatedVram(Buffer.from(xml, "utf16le"))).toBe(12 * 2 ** 30);
	});

	it("leaves VRAM unknown when the report only contains shared graphics memory", () => {
		const xml =
			"<DxDiag><DisplayDevice><DedicatedMemory>n/a</DedicatedMemory><SharedMemory>8192 MB</SharedMemory></DisplayDevice></DxDiag>";
		expect(windowsDedicatedVram(Buffer.from(xml))).toBe(0);
	});
});

const RTX_UUID = "GPU-12345678-abcd-ef01-2345-0123456789ab";
const SECOND_UUID = "GPU-87654321-abcd-ef01-2345-0123456789ab";
const LOG = 'time=2026-12-08T10:30:52.755+07:00 level=INFO source=types.go:29 msg="inference compute"';

describe("Ollama GPU discovery", () => {
	it("uses the NVIDIA UUID and dedicated MiB from the host, matching Ollama by PCI rather than its ordinal", () => {
		const host = parseNvidiaGpus(
			`${SECOND_UUID}, 00000000:02:00.0, [N/A], NVIDIA Secondary\r\n${RTX_UUID}, 00000000:01:00.0, 4096, NVIDIA GeForce RTX 3050, Laptop GPU\r\n`,
		);
		expect(host[0].bytes).toBeUndefined();
		expect(host[1]).toEqual({
			id: `cuda:${RTX_UUID.toLowerCase()}`,
			name: "NVIDIA GeForce RTX 3050, Laptop GPU",
			backend: "cuda",
			filterId: RTX_UUID,
			pciId: "0000:01:00.0",
			bytes: 4 * 2 ** 30,
		});
		const unfiltered = parseOllamaGpu(
			`${LOG} id=0 filter_id=0 library=CUDA name=CUDA0 description="NVIDIA GeForce RTX 3050 Laptop GPU" pci_id=0000:01:00.0 type=discrete total="3.9 GiB"`,
		)!;
		const selected = preferCudaUuid(unfiltered, host);
		expect(selected).toMatchObject({ id: host[1].id, bytes: 4 * 2 ** 30, filterId: RTX_UUID, integrated: false });
		expect(localModelGpuEnv("win32", selected)).toMatchObject({
			CUDA_VISIBLE_DEVICES: RTX_UUID,
			HIP_VISIBLE_DEVICES: "-1",
			OLLAMA_VULKAN: "0",
		});
		// Ollama may report the UUID in filter_id after CUDA visibility applied.
		expect(parseOllamaGpu(`${LOG} id=0 filter_id=${RTX_UUID} library=CUDA name=CUDA0`)?.id).toBe(selected.id);
	});

	it("accepts CUDA logs whose ID is already a UUID", () => {
		const gpu = parseOllamaGpu(`${LOG} id=${RTX_UUID} filter_id="" library=CUDA name=CUDA0`);
		expect(gpu).toMatchObject({ backend: "cuda", filterId: RTX_UUID });
	});

	it("uses the Vulkan filter supplied by Ollama, preserves quoted names and only admits an explicitly selected iGPU", () => {
		const gpu = parseOllamaGpu(
			`${LOG} id=0 filter_id=3 library=Vulkan name=Vulkan0 description="Intel \\"Graphics\\"" pci_id="" type=iGPU total="512.5 MiB"`,
		)!;
		expect(gpu).toEqual({
			id: "vulkan:3",
			name: 'Intel "Graphics"',
			bytes: 512.5 * 2 ** 20,
			backend: "vulkan",
			filterId: "3",
			integrated: true,
		});
		expect(localModelGpuEnv("linux", gpu)).toMatchObject({
			GGML_VK_VISIBLE_DEVICES: "3",
			OLLAMA_VULKAN: "1",
			OLLAMA_IGPU_ENABLE: "1",
			CUDA_VISIBLE_DEVICES: "-1",
			ROCR_VISIBLE_DEVICES: "-1",
		});
	});

	it("uses the ROCm physical filter on each OS without leaving the CUDA backend visible", () => {
		const gpu = parseOllamaGpu(`${LOG} id=0 filter_id=2 library=ROCm name=ROCm0 pci_id=0000:0A:00.0 type=discrete`)!;
		expect(gpu.id).toBe("rocm:0000:0a:00.0");
		expect(localModelGpuEnv("win32", gpu)).toMatchObject({
			HIP_VISIBLE_DEVICES: "2",
			CUDA_VISIBLE_DEVICES: "-1",
		});
		expect(localModelGpuEnv("linux", gpu)).toMatchObject({
			ROCR_VISIBLE_DEVICES: "2",
			HIP_VISIBLE_DEVICES: "0",
			CUDA_VISIBLE_DEVICES: "-1",
		});
	});

	it.each([
		`${LOG} id=0 library=Vulkan name=Vulkan0`,
		`${LOG} id=cpu library=cpu name=cpu total="32.0 GiB"`,
		`${LOG} id=0 filter_id=0 library=Metal name=Metal`,
		'msg="dropping duplicate device" id=0 filter_id=0 library=CUDA name=CUDA0',
	])("does not offer unsupported or unfilterable devices: %s", line => {
		expect(parseOllamaGpu(line)).toBeUndefined();
	});
});

describe("Local inference device policy", () => {
	it.each(["win32", "linux"] as const)("excludes integrated GPUs from Auto on %s", platform => {
		expect(localModelGpuEnv(platform, "auto")).toEqual({ OLLAMA_IGPU_ENABLE: "0" });
	});

	it.each(["win32", "linux"] as const)("disables all GPU backends for CPU-only operation on %s", platform => {
		const env = localModelGpuEnv(platform, "cpu");
		expect(env).toMatchObject({
			CUDA_VISIBLE_DEVICES: "-1",
			HIP_VISIBLE_DEVICES: "-1",
			OLLAMA_VULKAN: "0",
			GGML_VK_VISIBLE_DEVICES: "-1",
		});
		if (platform === "linux") expect(env.ROCR_VISIBLE_DEVICES).toBe("-1");
	});

	it("keeps the existing macOS device policy", () => {
		expect(localModelGpuEnv("darwin", "auto")).toEqual({});
	});
});
