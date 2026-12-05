import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AgentMessage } from "../../shared/rpc-types";
import { useSettingsStore } from "../stores/settings";
import { useTabsStore } from "../stores/tabs";
import {
	handleVoiceEvent,
	previewVietnameseVoice,
	startVoiceAutoSpeak,
	stopTabSpeech,
	stopVoicePreview,
} from "./voice";

const synthesizeVietnameseSpeech = vi.fn();
const cancelVietnameseSpeech = vi.fn(async () => undefined);
const synthesizeSpeech = vi.fn();
const play = vi.fn(async () => undefined);
const pause = vi.fn();
const unsupported = { success: false, error: "Unsupported language", code: "tts_unsupported_language" };
const wav = { success: true, data: { audioBase64: "UklGRg==", mimeType: "audio/wav" } };
let cleanup: () => void;

beforeEach(() => {
	synthesizeVietnameseSpeech.mockReset();
	cancelVietnameseSpeech.mockClear();
	synthesizeSpeech.mockReset().mockResolvedValue(wav);
	play.mockClear();
	pause.mockClear();
	vi.stubGlobal(
		"Audio",
		class {
			play = play;
			pause = pause;
		},
	);
	vi.stubGlobal("window", {
		omp: {
			rpc: { synthesizeSpeech },
			system: { synthesizeVietnameseSpeech, cancelVietnameseSpeech },
		},
	});
	useTabsStore.setState({ activeTabId: "tab-a" });
	useSettingsStore.setState({ speechEnabled: true });
	cleanup = startVoiceAutoSpeak();
});

afterEach(() => {
	cleanup();
	useSettingsStore.getState().reset();
	useTabsStore.setState({ activeTabId: null });
	vi.unstubAllGlobals();
});

function message(content: string, role: AgentMessage["role"] = "assistant", tabId = "tab-a"): void {
	handleVoiceEvent(tabId, { type: "message_end", message: { role, content } });
}

function dictated(voiceLanguage = "vi", tabId = "tab-a"): void {
	handleVoiceEvent(tabId, {
		type: "message_end",
		message: { role: "user", content: "Lời nói", voiceLanguage },
	});
}

describe("Voice Mode playback", () => {
	it("reads one final reply to voice input; typed prompts and tool questions stay silent", async () => {
		const end = { type: "agent_end", isTerminal: true } as const;
		message("Typed prompt", "user");
		message("Silent typed reply");
		handleVoiceEvent("tab-a", end);
		dictated("fr");
		const ask = { role: "assistant", content: "An ask question", stopReason: "toolUse" } as const;
		handleVoiceEvent("tab-a", { type: "message_end", message: ask });
		handleVoiceEvent("tab-a", { type: "agent_end", isTerminal: false, messages: [ask] });
		message("Tool output", "toolResult");
		message("Answer in another tab", "assistant", "tab-b");
		expect(synthesizeSpeech).not.toHaveBeenCalled();
		message("Bonjour");
		handleVoiceEvent("tab-a", end);
		expect(synthesizeSpeech).toHaveBeenCalledExactlyOnceWith("Bonjour", "fr");
		await vi.waitFor(() => expect(play).toHaveBeenCalledTimes(1));
		message("Typed steer", "user");
		message("Silent after the steer");
		handleVoiceEvent("tab-a", end);
		expect(synthesizeSpeech).toHaveBeenCalledTimes(1);
		expect(pause).toHaveBeenCalledTimes(1);
	});

	it("leaves disabled, aborted, and tool-only turns silent", () => {
		const end = { type: "agent_end", isTerminal: true } as const;
		useSettingsStore.setState({ speechEnabled: false });
		dictated();
		message("Xin chào");
		handleVoiceEvent("tab-a", end);
		useSettingsStore.setState({ speechEnabled: true });
		for (const stopReason of ["aborted", "toolUse"] as const) {
			dictated();
			const assistant = { role: "assistant", content: "Không đọc", stopReason } as const;
			handleVoiceEvent("tab-a", { type: "message_end", message: assistant });
			handleVoiceEvent("tab-a", { ...end, messages: [assistant] });
		}
		expect(synthesizeSpeech).not.toHaveBeenCalled();
	});

	it("uses the Vietnamese local model only when Core has no compatible model", async () => {
		synthesizeSpeech.mockResolvedValueOnce(unsupported);
		synthesizeVietnameseSpeech.mockResolvedValueOnce({ audio: new Uint8Array([82, 73, 70, 70]) });
		dictated("en");
		message("## Đã kiểm tra\n\n- **Mọi thứ ổn.** Xem [kết quả](https://example.test/path).\n\n`a/b.ts`");
		handleVoiceEvent("tab-a", { type: "agent_end" });
		const text = "Đã kiểm tra. Mọi thứ ổn. Xem kết quả.";
		expect(synthesizeSpeech).toHaveBeenCalledExactlyOnceWith(text, "vi");
		await vi.waitFor(() => expect(play).toHaveBeenCalledTimes(1));
		expect(synthesizeVietnameseSpeech).toHaveBeenCalledExactlyOnceWith(text);
	});

	it("passes the reply's language to Core even when the user dictates in English", () => {
		dictated("en");
		message("**アプリケーションの準備ができました。**");
		handleVoiceEvent("tab-a", { type: "agent_end" });
		expect(synthesizeSpeech).toHaveBeenCalledExactlyOnceWith("アプリケーションの準備ができました。", "ja");
		expect(synthesizeVietnameseSpeech).not.toHaveBeenCalled();
	});

	it("drops WAV data that arrives after switching tabs", async () => {
		const pending = Promise.withResolvers<typeof wav>();
		synthesizeSpeech.mockReturnValueOnce(pending.promise);
		dictated();
		message("Xin chào");
		handleVoiceEvent("tab-a", { type: "agent_end" });
		stopTabSpeech("tab-b");
		useTabsStore.setState({ activeTabId: "tab-b" });
		pending.resolve(wav);
		await pending.promise;
		await Promise.resolve();
		expect(play).not.toHaveBeenCalled();
	});

	it("cancels local synthesis when the preview is stopped", () => {
		const pending = Promise.withResolvers<{ error: string }>();
		synthesizeVietnameseSpeech.mockReturnValueOnce(pending.promise);
		previewVietnameseVoice();
		expect(synthesizeVietnameseSpeech).toHaveBeenCalledExactlyOnceWith(expect.stringContaining("Xin chào"));
		stopVoicePreview();
		expect(cancelVietnameseSpeech).toHaveBeenCalledTimes(1);
		pending.resolve({ error: "Aborted" });
	});
});
