import { win32 } from "node:path";
import { parseHTML } from "linkedom";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toAbsolutePath } from "../../main/workspace-paths";
import { I18nProvider } from "./i18n";
import { MarkdownRenderer } from "./markdown";

const dom = parseHTML("<html><body></body></html>");
const capability = "wisa-video://media/opened-by-ipc";
const openVideo = vi.fn<Window["omp"]["fs"]["openVideo"]>();
const releaseVideo = vi.fn<Window["omp"]["fs"]["releaseVideo"]>();
let root: Root;
let host: HTMLElement;

beforeEach(() => {
	openVideo.mockReset().mockResolvedValue(capability);
	releaseVideo.mockReset().mockResolvedValue(undefined);
	for (const key of ["window", "document", "Event", "HTMLElement", "Node", "Element"] as const) {
		vi.stubGlobal(key, dom[key]);
	}
	vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
	Object.assign(dom.window, { omp: { initialLanguagePreference: "en", fs: { openVideo, releaseVideo } } });
	host = document.createElement("div");
	document.body.appendChild(host);
	root = createRoot(host);
});

afterEach(async () => {
	await act(async () => root.unmount());
	host.remove();
	Reflect.deleteProperty(dom.window, "omp");
	vi.unstubAllGlobals();
});

async function render(content: string, omitImages = false) {
	await act(async () => {
		root.render(
			<I18nProvider>
				<MarkdownRenderer content={content} omitImages={omitImages} />
			</I18nProvider>,
		);
	});
}

describe("markdown video", () => {
	it("uses IPC for a relative Markdown video and for a session output", async () => {
		await render('![Walkthrough](clips/demo%20clip.webm)\n\n<video src="local://recordings/demo.mp4"></video>');
		expect(openVideo.mock.calls.map(([path]) => path)).toEqual([
			"clips/demo clip.webm",
			"local://recordings/demo.mp4",
		]);
		expect(host.querySelector('video[aria-label="Walkthrough"]')?.getAttribute("src")).toBe(capability);
	});

	it.each([
		String.raw`![Clip](E:\clips\a.mp4)`,
		String.raw`<video src="E:\clips\a.mp4" title="Clip" autoplay loop poster="https://evil.test/x" onplay="alert(1)"></video>`,
		'<video src="file:///E:/clips/a.mp4" title="Clip"></video>',
	])("resolves Windows paths and gives the player fixed playback controls: %s", async content => {
		await render(content);
		const source = openVideo.mock.lastCall?.[0] ?? "";
		expect(toAbsolutePath(source, null, win32)).toEqual({ path: String.raw`E:\clips\a.mp4` });
		const video = host.querySelector("video")!;
		expect(video.getAttribute("src")).toBe(capability);
		expect(video.hasAttribute("controls")).toBe(true);
		expect(video.matches("[autoplay], [loop], [poster], [onplay]")).toBe(false);
		await render("Removed");
		expect(releaseVideo).toHaveBeenCalledWith(capability);
	});

	it("does not play network, data, injected capability URLs or videos in untrusted reports", async () => {
		const sources = ["https://evil.test/a.mp4", "//evil.test/a.mp4", "data:video/mp4;base64,AAAA", capability];
		await render(sources.map(src => `<video src="${src}"></video>`).join("\n\n"));
		expect(host.querySelector("video")).toBeNull();
		await render('<video src="clip.mp4"></video>\n\n![Clip](clip.mp4)', true);
		expect(host.querySelector("video")).toBeNull();
		expect(openVideo).not.toHaveBeenCalled();
	});

	it("releases a capability that arrives after the video is removed", async () => {
		const { promise, resolve } = Promise.withResolvers<string>();
		openVideo.mockReturnValue(promise);
		await render("![Clip](clip.mp4)");
		await render("Removed");
		await act(async () => resolve(capability));
		expect(releaseVideo).toHaveBeenCalledWith(capability);
	});
});
