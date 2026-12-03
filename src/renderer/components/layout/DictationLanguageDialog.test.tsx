import { parseHTML } from "linkedom";
import { act, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LANGUAGES } from "../../../shared/languages";
import type { RpcDictationFrame } from "../../../shared/rpc-types";
import { I18nProvider } from "../../lib/i18n";
import type { TabRpc } from "../../lib/tab-rpc";
import { createComposerStore, useComposerStore } from "../../stores/composer";
import { DictationLanguageDialog } from "./DictationLanguageDialog";
import { useDictation } from "./use-dictation";

const { stopMic, openMic } = vi.hoisted(() => {
	const stopMic = vi.fn();
	return { stopMic, openMic: vi.fn(async () => ({ finish: async () => undefined, stop: stopMic })) };
});
vi.mock("../../lib/dictation", async importOriginal => ({
	...(await importOriginal<Record<string, unknown>>()),
	openDictationMic: openMic,
}));

const dom = parseHTML("<html><body></body></html>");
const { document, window, Event } = dom;
const storage = new Map<string, string>();
const rpc = {
	dictationStart: vi.fn(async (_language: string) => ({ success: true, data: { state: "recording" } })),
	dictationCancel: vi.fn(async () => ({ success: true })),
};
const send = vi.fn();
let frameListener: ((frame: RpcDictationFrame, tabId: string) => void) | undefined;
let root: Root;
let host: HTMLElement;

function Harness({ sessionId, tabId }: { sessionId: string; tabId: string }) {
	const textareaRef = useRef<HTMLTextAreaElement>(null);
	const dictation = useDictation({
		rpc: rpc as unknown as TabRpc,
		sessionId,
		tabId,
		enabled: true,
		send,
		textareaRef,
	});
	return (
		<>
			<button type="button" onClick={dictation.toggle}>
				Mic
			</button>
			{dictation.language && (
				<button type="button" onClick={dictation.changeLanguage}>
					Language: {dictation.language}
				</button>
			)}
			<DictationLanguageDialog dictation={dictation} />
		</>
	);
}

const render = (sessionId: string, tabId = "tab-1") =>
	act(async () => {
		root.render(
			<I18nProvider>
				<Harness sessionId={sessionId} tabId={tabId} />
			</I18nProvider>,
		);
	});

async function click(label: string) {
	const button = [...document.querySelectorAll("button")].find(el => el.textContent?.trim() === label);
	if (!button) throw new Error(`Missing button: ${label}`);
	await act(async () => button.dispatchEvent(new Event("click", { bubbles: true, cancelable: true })));
}

async function pick(language: string) {
	const select = document.querySelector("select");
	if (!select) throw new Error("Missing language select");
	const option = select.querySelector(`option[value=${language}]`) as unknown as HTMLOptionElement | null;
	if (!option) throw new Error(`Missing language option: ${language}`);
	option.selected = true;
	await act(async () => select.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })));
}

beforeEach(() => {
	vi.clearAllMocks();
	storage.clear();
	vi.stubGlobal("document", document);
	vi.stubGlobal("window", window);
	vi.stubGlobal("Event", Event);
	vi.stubGlobal("HTMLElement", dom.HTMLElement);
	vi.stubGlobal("Element", dom.Element);
	vi.stubGlobal("Node", dom.Node);
	vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
	vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => setTimeout(() => run(0), 0));
	vi.stubGlobal("localStorage", {
		getItem: (key: string) => storage.get(key) ?? null,
		setItem: (key: string, value: string) => storage.set(key, value),
	});
	Object.assign(window, { matchMedia: () => ({ matches: true }) });
	Object.defineProperty(window, "omp", {
		configurable: true,
		value: {
			initialLanguagePreference: "auto",
			systemLanguage: "vi",
			events: {
				onTabDictationFrame: (listener: typeof frameListener) => {
					frameListener = listener;
					return () => {
						frameListener = undefined;
					};
				},
			},
		},
	});
	host = document.createElement("div") as unknown as HTMLElement;
	document.body.appendChild(host as never);
	root = createRoot(host);
});

afterEach(async () => {
	await act(async () => root.unmount());
	host.remove();
	useComposerStore.getState().reset();
	vi.unstubAllGlobals();
});

describe("dictation language dialog", () => {
	it("offers all languages, defaults to the resolved UI language, and does not open anything on cancel", async () => {
		await render("session-a");
		await click("Mic");
		expect(document.querySelector("[role=dialog]")?.textContent).toContain("Bắt đầu đọc chính tả");
		expect(document.querySelector("option[selected]")?.getAttribute("value")).toBe("vi");
		expect([...document.querySelectorAll("option")].map(option => option.getAttribute("value"))).toEqual(
			LANGUAGES.map(({ id }) => id),
		);
		await pick("ja");
		await click("Hủy");
		expect(document.querySelector("[role=dialog]")).toBeNull();
		expect(rpc.dictationStart).not.toHaveBeenCalled();
		expect(openMic).not.toHaveBeenCalled();
		expect(storage.size).toBe(0);
		await click("Mic");
		expect(document.querySelector("option[selected]")?.getAttribute("value")).toBe("vi");
	});

	it("persists only the confirmed choice by session, closes on session change and cancels an old capture", async () => {
		await render("session-a");
		await click("Mic");
		await pick("ja");
		await click("Bắt đầu nghe");
		expect(rpc.dictationStart).toHaveBeenCalledExactlyOnceWith("ja");
		expect(openMic).toHaveBeenCalledTimes(1);
		expect(useComposerStore.getState().draftVoiceLanguage).toBeUndefined();
		await render("session-b");
		expect(stopMic).toHaveBeenCalledTimes(1);
		expect(rpc.dictationCancel).toHaveBeenCalledTimes(1);
		await click("Mic");
		expect(document.querySelector("option[selected]")?.getAttribute("value")).toBe("vi");
		await render("session-a", "tab-2");
		expect(document.querySelector("[role=dialog]")).toBeNull();
		await click("Language: ja");
		await pick("ko");
		await click("Lưu");
		expect(rpc.dictationStart).toHaveBeenCalledTimes(1);
		await click("Mic");
		expect(rpc.dictationStart).toHaveBeenLastCalledWith("ko");
		await act(async () => {
			frameListener?.({ type: "host_dictation_text", op: "commit", text: "안녕하세요" }, "tab-2");
			frameListener?.({ type: "host_dictation_text", op: "submit" }, "tab-2");
			frameListener?.({ type: "host_dictation_state", state: "idle" }, "tab-2");
		});
		expect(useComposerStore.getState().draftVoiceLanguage).toBe("ko");
		expect(send).toHaveBeenCalledExactlyOnceWith("안녕하세요");
	});
});

describe("dictated draft provenance", () => {
	it("survives light edits but is removed when dictated text is replaced by typing", () => {
		const composer = createComposerStore();
		composer.getState().setDraft("typed");
		composer.getState().editDraft("typed spoken", { start: 5, end: 5 }, "vi");
		composer.getState().editDraft("typed Spoken", { start: 6, end: 7 });
		composer.getState().editDraft("typed Spoken!", { start: 12, end: 12 });
		expect(composer.getState().draftVoiceLanguage).toBe("vi");
		composer.getState().editDraft("typed Spelling", { start: 6, end: 13 });
		expect(composer.getState().draftVoiceLanguage).toBeUndefined();
		composer.getState().setDraft("voice", "ko");
		composer.getState().setDraft("history");
		expect(composer.getState().draftVoiceLanguage).toBeUndefined();
	});

	it("falls back to surviving dictated content when a later language is removed", () => {
		const composer = createComposerStore();
		composer.getState().setDraft("hello", "en");
		composer.getState().editDraft("hello bonjour", { start: 5, end: 5 }, "fr");
		expect(composer.getState().draftVoiceLanguage).toBe("fr");
		composer.getState().editDraft("hello ", { start: 6, end: 13 });
		expect(composer.getState().draftVoiceLanguage).toBe("en");
		composer.getState().editDraft(" ", { start: 0, end: 5 });
		composer.getState().editDraft("typed ", { start: 0, end: 0 });
		expect(composer.getState().draftVoiceLanguage).toBeUndefined();
	});
});
