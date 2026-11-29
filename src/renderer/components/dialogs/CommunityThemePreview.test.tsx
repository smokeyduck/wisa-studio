import { parseHTML } from "linkedom";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import { COMMUNITY_THEMES } from "../../../shared/community-themes";
import { I18nProvider } from "../../lib/i18n";
import { CommunityThemePreview } from "./CommunityThemePreview";

const { document, window, Event, HTMLElement, Element, Node } = parseHTML("<html><body></body></html>");
Object.assign(globalThis, { document, window, Event, HTMLElement, Element, Node, IS_REACT_ACT_ENVIRONMENT: true });
let root: Root | undefined;
let container: HTMLDivElement;
let reduced = false;
const motionListeners = new Set<() => void>();
const observers = new Set<(entries: { isIntersecting: boolean }[]) => void>();
const play = vi.fn<() => Promise<void>>(() => Promise.resolve());
const pause = vi.fn();
let visibilityListener: MockInstance<Document["addEventListener"]>;

beforeEach(() => {
	reduced = false;
	Object.defineProperty(document, "hidden", { configurable: true, value: false });
	Object.defineProperty(HTMLElement.prototype, "play", { configurable: true, value: play });
	Object.defineProperty(HTMLElement.prototype, "pause", { configurable: true, value: pause });
	Object.assign(window, {
		omp: { initialLanguage: "en" },
		matchMedia: () => ({
			get matches() {
				return reduced;
			},
			addEventListener: (_event: string, listener: () => void) => motionListeners.add(listener),
			removeEventListener: (_event: string, listener: () => void) => motionListeners.delete(listener),
		}),
	});
	vi.stubGlobal(
		"IntersectionObserver",
		class {
			constructor(private callback: (entries: { isIntersecting: boolean }[]) => void) {
				observers.add(callback);
			}
			observe() {}
			disconnect() {
				observers.delete(this.callback);
			}
		},
	);
	visibilityListener = vi.spyOn(document, "addEventListener");
	container = document.createElement("div") as unknown as HTMLDivElement;
	document.body.appendChild(container as never);
	root = createRoot(container);
});

afterEach(async () => {
	await act(async () => root?.unmount());
	root = undefined;
	container.remove();
	expect(observers.size).toBe(0);
	expect(motionListeners.size).toBe(0);
	Reflect.deleteProperty(HTMLElement.prototype, "play");
	Reflect.deleteProperty(HTMLElement.prototype, "pause");
	Reflect.deleteProperty(window, "matchMedia");
	Reflect.deleteProperty(document, "hidden");
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	play.mockReset().mockResolvedValue(undefined);
	pause.mockReset();
});

async function gallery(active = -1) {
	await act(async () => {
		root?.render(
			<I18nProvider>
				{COMMUNITY_THEMES.map((theme, index) => (
					<CommunityThemePreview key={theme.id} theme={theme} installed active={index === active} />
				))}
			</I18nProvider>,
		);
	});
}

describe("community preview playback lifecycle", () => {
	it("keeps inactive cards free of observers and global playback listeners", async () => {
		await gallery();
		expect(container.querySelectorAll("video")).toHaveLength(COMMUNITY_THEMES.length);
		expect(play).not.toHaveBeenCalled();
		expect(observers.size).toBe(0);
		expect(motionListeners.size).toBe(0);
		expect(visibilityListener.mock.calls.filter(([event]) => event === "visibilitychange")).toHaveLength(0);
		pause.mockClear();
		document.dispatchEvent(new Event("visibilitychange"));
		expect(pause).not.toHaveBeenCalled();
	});

	it("subscribes only the active card and tears down on focus changes and unmount", async () => {
		await gallery(0);
		expect(play).toHaveBeenCalledOnce();
		expect(observers.size).toBe(1);
		expect(motionListeners.size).toBe(1);
		await gallery(1);
		expect(play).toHaveBeenCalledTimes(2);
		expect(observers.size).toBe(1);
		expect(motionListeners.size).toBe(1);
		await gallery();
		expect(observers.size).toBe(0);
		expect(motionListeners.size).toBe(0);
		pause.mockClear();
		document.dispatchEvent(new Event("visibilitychange"));
		expect(pause).not.toHaveBeenCalled();
	});

	it("still pauses the active card for hidden documents, reduced motion and intersection changes", async () => {
		await gallery(0);
		pause.mockClear();
		Object.defineProperty(document, "hidden", { configurable: true, value: true });
		document.dispatchEvent(new Event("visibilitychange"));
		expect(pause).toHaveBeenCalledOnce();
		Object.defineProperty(document, "hidden", { configurable: true, value: false });
		document.dispatchEvent(new Event("visibilitychange"));
		expect(play).toHaveBeenCalledTimes(2);
		reduced = true;
		for (const listener of motionListeners) listener();
		expect(pause).toHaveBeenCalledTimes(2);
		reduced = false;
		for (const listener of motionListeners) listener();
		expect(play).toHaveBeenCalledTimes(3);
		for (const observer of observers) observer([{ isIntersecting: false }]);
		expect(pause).toHaveBeenCalledTimes(3);
		for (const observer of observers) observer([{ isIntersecting: true }]);
		expect(play).toHaveBeenCalledTimes(4);
	});

	it("ignores a pending playback rejection after the card becomes inactive", async () => {
		const { promise, reject } = Promise.withResolvers<void>();
		play.mockImplementationOnce(() => promise);
		await gallery(0);
		await gallery();
		await act(async () => reject(new Error("play interrupted by pause")));
		expect(container.textContent).toBe("");
	});
});
