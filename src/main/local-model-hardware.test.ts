import { describe, expect, it } from "vitest";
import { windowsDedicatedVram } from "./local-model-hardware";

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
