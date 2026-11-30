import { parseHTML } from "linkedom";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BrowserApi, BrowserState } from "../../../shared/browser";
import { I18nProvider } from "../../lib/i18n";
import { useSettingsStore } from "../../stores/settings";
import { useToastStore } from "../../stores/toast";
import { useUiStore } from "../../stores/ui";
import { BrowserStatusButton } from "./BrowserStatusButton";

const { document, window, Event, HTMLElement, Element, Node } = parseHTML("<html><body></body></html>");
Object.assign(globalThis, { document, window, Event, HTMLElement, Element, Node, IS_REACT_ACT_ENVIRONMENT: true });
const ready: BrowserState = {
	status: "ready",
	installed: true,
	engine: "browseros",
	version: "1",
	error: null,
	endpoint: "http://127.0.0.1:32001/mcp",
};
let root: Root | undefined;
let container: globalThis.HTMLElement;
let publish: (state: BrowserState) => void;
const unsubscribe = vi.fn();
const command = vi.fn<BrowserApi["command"]>();
async function mount(getState: BrowserApi["getState"] = async () => ready, browserAvailable = true) {
	Object.assign(window, {
		omp: {
			initialLanguage: "en",
			browser: browserAvailable
				? {
						getState,
						command,
						onChanged: (callback: (state: BrowserState) => void) => {
							publish = callback;
							return unsubscribe;
						},
					}
				: undefined,
		},
	});
	container = document.createElement("div") as unknown as globalThis.HTMLElement;
	document.body.appendChild(container as never);
	root = createRoot(container);
	await act(async () =>
		root?.render(
			<I18nProvider>
				<BrowserStatusButton />
			</I18nProvider>,
		),
	);
}
afterEach(async () => {
	await act(async () => root?.unmount());
	root = undefined;
	container?.remove();
	useToastStore.setState({ toasts: [] });
	useSettingsStore.getState().reset();
	useUiStore.getState().closeSettings();
	vi.clearAllMocks();
});

describe("BrowserStatusButton", () => {
	it("opens BrowserOS neo directly", async () => {
		command.mockResolvedValue(ready);
		await mount();
		const button = container.querySelector("button");
		expect(button?.getAttribute("aria-label")).toBe("Open BrowserOS neo");
		await act(async () => button?.click());
		expect(command).toHaveBeenCalledExactlyOnceWith({ action: "open" });
	});

	it("opens Updates instead of asking the host to open or install an absent browser", async () => {
		await mount(async () => ({ ...ready, installed: false, status: "missing" }));
		await act(async () => container.querySelector("button")?.click());
		expect(useUiStore.getState()).toMatchObject({ settingsOpen: true, settingsTab: "updates" });
		expect(command).not.toHaveBeenCalled();
	});

	it("shows the manual resume shortcut for a paused browser, ignoring a stale initial snapshot", async () => {
		command.mockResolvedValue({ ...ready, status: "connected" });
		const snapshot = Promise.withResolvers<BrowserState>();
		await mount(() => snapshot.promise);
		await act(async () => publish({ ...ready, status: "paused" }));
		await act(async () => snapshot.resolve(ready));
		expect(container.textContent).toBe("Resume Agent");
		await act(async () => container.querySelector("button")?.click());
		expect(command).toHaveBeenCalledExactlyOnceWith({ action: "resume" });
		expect(container.querySelector("button")?.getAttribute("title")).toContain("Connected to Agent");
	});

	it.each(["installing", "starting"] as const)("disables the shortcut while %s", async status => {
		await mount(async () => ({ ...ready, status }));
		const button = container.querySelector("button");
		expect(button?.disabled).toBe(true);
		expect(button?.getAttribute("aria-busy")).toBe("true");
	});

	it("keeps the latest status while a command finishes", async () => {
		const response = Promise.withResolvers<BrowserState>();
		command.mockReturnValue(response.promise);
		await mount();
		const button = container.querySelector("button");
		await act(async () => button?.click());
		expect(button?.disabled).toBe(true);
		await act(async () => button?.click());
		expect(command).toHaveBeenCalledTimes(1);
		await act(async () => publish({ ...ready, status: "connected" }));
		await act(async () => response.resolve(ready));
		expect(button?.disabled).toBe(false);
		expect(button?.getAttribute("title")).toContain("Connected to Agent");
	});

	it.each(["state", "rejection"])(
		"keeps a failed command in the tooltip and reports it in a toast (%s)",
		async failure => {
			const message = "BrowserOS could not start";
			if (failure === "state") command.mockResolvedValue({ ...ready, status: "error", error: message });
			else command.mockRejectedValue(new Error(message));
			await mount();
			const button = container.querySelector("button");
			await act(async () => button?.click());
			expect(button?.getAttribute("title")).toContain(message);
			expect(useToastStore.getState().toasts.at(-1)).toMatchObject({ variant: "error", message });
		},
	);

	it("disables the shortcut when browser controls are unavailable", async () => {
		await mount(undefined, false);
		const button = container.querySelector("button");
		expect(button?.disabled).toBe(true);
		expect(button?.getAttribute("title")).toContain("Restart Wisa");
	});

	it("exposes host errors in its tooltip and unsubscribes on unmount", async () => {
		await mount(async () => {
			throw new Error("Browser host unavailable");
		});
		expect(container.querySelector("button")?.getAttribute("title")).toContain("Browser host unavailable");
		await act(async () => root?.unmount());
		root = undefined;
		expect(unsubscribe).toHaveBeenCalledTimes(1);
	});
});
