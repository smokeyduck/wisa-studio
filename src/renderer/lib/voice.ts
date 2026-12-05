import { useSyncExternalStore } from "react";
import { isLanguage, type Language } from "../../shared/languages";
import type { AgentMessage, AgentSessionEvent, SynthesizeSpeechResult } from "../../shared/rpc-types";
import { detectSpeechLanguage } from "../../shared/speech-language";
import { useSessionStore } from "../stores/session";
import { useSettingsStore } from "../stores/settings";
import { useTabsStore } from "../stores/tabs";
import { toast } from "../stores/toast";
import { translate } from "./i18n";
import { messageText } from "./messages";
import { speechProse } from "./speech-prose";
import { focusedTabRpc } from "./tab-rpc";

interface Playback {
	tabId: string | null;
	controller: AbortController;
}

let playback: Playback | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

export function useSpeechPlaying(tabId: string | null): boolean {
	return useSyncExternalStore(subscribe, () => playback !== null && playback.tabId === tabId);
}

function announcePlayback(): void {
	for (const listener of listeners) listener();
}

function stopPlayback(tabId: string | null): void {
	const active = playback;
	if (!active || active.tabId !== tabId) return;
	playback = null;
	active.controller.abort();
	announcePlayback();
}

function startSpeech(tabId: string | null, speed: number, synthesize: (signal: AbortSignal) => Promise<Blob>): void {
	if (playback) stopPlayback(playback.tabId);
	const active: Playback = { tabId, controller: new AbortController() };
	const { signal } = active.controller;
	playback = active;
	announcePlayback();
	void (async () => {
		try {
			const wav = await synthesize(signal);
			if (!signal.aborted) await playWav(wav, speed, signal);
		} catch (cause) {
			if (!signal.aborted) {
				toast({
					variant: "error",
					title: translate("voice.speak.failed"),
					message: cause instanceof Error ? cause.message : String(cause),
				});
			}
		} finally {
			if (playback === active) {
				playback = null;
				announcePlayback();
			}
		}
	})();
}

async function vietnameseWav(text: string, signal: AbortSignal): Promise<Blob> {
	const cancel = () => void window.omp.system.cancelVietnameseSpeech().catch(() => undefined);
	signal.addEventListener("abort", cancel, { once: true });
	try {
		const result = await window.omp.system.synthesizeVietnameseSpeech(text);
		signal.throwIfAborted();
		if ("error" in result) throw new Error(result.error);
		return new Blob([result.audio], { type: "audio/wav" });
	} finally {
		signal.removeEventListener("abort", cancel);
	}
}

function speakReply(tabId: string, text: string, language: Language, speed: number): void {
	const rpc = focusedTabRpc();
	startSpeech(tabId, speed, async signal => {
		const result = await rpc.synthesizeSpeech(text, language);
		signal.throwIfAborted();
		if (!result.success) {
			if (result.code === "tts_unsupported_language") {
				if (language === "vi") return vietnameseWav(text, signal);
				throw new Error(translate("voice.speak.missingVoice", { language }));
			}
			throw new Error(result.error);
		}
		const data = result.data as SynthesizeSpeechResult | undefined;
		if (!data?.audioBase64) throw new Error(translate("voice.speak.failed"));
		return new Blob([base64ToBytes(data.audioBase64)], { type: data.mimeType });
	});
}

async function playWav(wav: Blob, speed: number, signal: AbortSignal): Promise<void> {
	const url = URL.createObjectURL(wav);
	const audio = new Audio(url);
	audio.playbackRate = Math.max(0.8, Math.min(1.3, speed));
	const done = Promise.withResolvers<void>();
	const stop = () => {
		audio.pause();
		done.resolve();
	};
	audio.onended = () => done.resolve();
	audio.onerror = () => done.reject(new Error(audio.error?.message || translate("voice.speak.failed")));
	signal.addEventListener("abort", stop, { once: true });
	try {
		void audio.play().catch(done.reject);
		await done.promise;
	} finally {
		signal.removeEventListener("abort", stop);
		URL.revokeObjectURL(url);
	}
}

interface SpeechRun {
	tabId: string;
	language: Language;
	last?: AgentMessage;
}

let run: SpeechRun | null = null;

export function stopTabSpeech(tabId: string | null = useTabsStore.getState().activeTabId): void {
	if (tabId === null) return;
	if (run?.tabId === tabId) run = null;
	stopPlayback(tabId);
}

export function previewVietnameseVoice(): void {
	startSpeech(null, 1, signal =>
		vietnameseWav("Xin chào! Tôi là trợ lý WISA. Đây là bản nghe thử giọng tiếng Việt.", signal),
	);
}

export function stopVoicePreview(): void {
	stopPlayback(null);
}

/** Only a final live reply to a delivered Voice Mode prompt may play. */
export function handleVoiceEvent(tabId: string, event: AgentSessionEvent): void {
	if (tabId !== (useTabsStore.getState().activeTabId ?? "")) return;
	const { speechEnabled, speechSpeed } = useSettingsStore.getState();
	// A running agent may accept queued input without another agent_start. Arm or
	// disarm on the delivered user message, never on a queued draft or old history.
	if (event.type === "message_end" && event.message.role === "user" && !event.message.synthetic) {
		const { voiceLanguage, attribution } = event.message;
		if (attribution === "agent") return;
		stopTabSpeech(tabId);
		if (speechEnabled && isLanguage(voiceLanguage)) run = { tabId, language: voiceLanguage };
		return;
	}
	if (run?.tabId !== tabId) return;
	if (event.type === "message_end" && event.message.role === "assistant") {
		if (event.message.stopReason === "aborted") stopTabSpeech(tabId);
		else run.last = event.message;
	} else if (event.type === "agent_end" && event.isTerminal !== false) {
		const { last, language } = run;
		run = null;
		const final = event.messages?.findLast(message => message.role === "assistant") ?? last;
		if (!speechEnabled || !final) return;
		if (final.stopReason && final.stopReason !== "stop" && final.stopReason !== "length") return;
		const text = speechProse(messageText(final));
		if (text) speakReply(tabId, text, detectSpeechLanguage(text, language), speechSpeed);
	}
}

export function startVoiceAutoSpeak(): () => void {
	const unsubscribeTabs = useTabsStore.subscribe((state, previous) => {
		if (state.activeTabId === previous.activeTabId) return;
		stopPlayback(previous.activeTabId ?? "");
		run = null;
	});
	const unsubscribeSession = useSessionStore.subscribe((state, previous) => {
		if (
			state.sessionId !== previous.sessionId ||
			state.switchPending ||
			(state.status !== previous.status && state.status !== "ready")
		) {
			stopPlayback(useTabsStore.getState().activeTabId ?? "");
			run = null;
		}
	});
	const unsubscribeSettings = useSettingsStore.subscribe((state, previous) => {
		if (!state.speechEnabled && previous.speechEnabled) stopTabSpeech();
	});
	return () => {
		unsubscribeTabs();
		unsubscribeSession();
		unsubscribeSettings();
		if (playback) stopPlayback(playback.tabId);
		run = null;
	};
}

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
	const binary = atob(base64);
	// A fresh ArrayBuffer keeps the type BlobPart-compatible
	// (Uint8Array<ArrayBufferLike> is rejected under TS's generic ArrayBuffer).
	const bytes = new Uint8Array(new ArrayBuffer(binary.length));
	for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
	return bytes;
}
