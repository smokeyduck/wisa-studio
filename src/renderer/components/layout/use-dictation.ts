import type { RefObject } from "react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { isLanguage, type Language } from "../../../shared/languages";
import {
	DictationSession,
	type DictationView,
	insertDictated,
	openDictationMic,
	trimBeforeCaret,
} from "../../lib/dictation";
import { useLang, useT } from "../../lib/i18n";
import { onEscape } from "../../lib/keymap";
import type { TabRpc } from "../../lib/tab-rpc";
import { type ComposerStore, useComposerStore } from "../../stores/composer";
import type { SessionStore } from "../../stores/session";
import { sessionRuntimeStore } from "../../stores/session-runtime-context";
import { toast } from "../../stores/toast";

const LANGUAGE_KEY_PREFIX = "omp.dictation.language.";

function storedLanguage(sessionId: string): Language | undefined {
	if (!sessionId) return;
	try {
		const value = localStorage.getItem(`${LANGUAGE_KEY_PREFIX}${sessionId}`);
		return isLanguage(value) ? value : undefined;
	} catch {
		// If local storage is unavailable, confirm again when reopening the session.
	}
}

interface LanguagePicker {
	mode: "start" | "change";
	language: Language;
}

export interface ComposerDictation {
	/** The running capture, or `null`. */
	view: DictationView | null;
	language: Language | undefined;
	picker: LanguagePicker | null;
	changeLanguage(): void;
	selectLanguage(language: Language): void;
	confirmLanguage(): void;
	dismissLanguage(): void;
	/** Start dictating, or finish the running capture (a start still loading is cancelled). */
	toggle(): void;
	/** Finish: keep what was said. */
	stop(): void;
	/** Discard the capture. */
	cancel(): void;
}

/**
 * Live dictation into the composer textarea: words land at the caret as each phrase ends, and a
 * spoken submit (per `stt.submitTrigger`) sends once the capture is over. Esc discards; the
 * capture also ends with the composer or when its session changes.
 */
export function useDictation(options: {
	rpc: TabRpc;
	tabId: string | null;
	sessionId: string;
	enabled: boolean;
	textareaRef: RefObject<HTMLTextAreaElement | null>;
	send: (text: string) => void;
}): ComposerDictation {
	const { rpc, tabId, sessionId, enabled, textareaRef } = options;
	const { lang } = useLang();
	const t = useT();
	const [view, setView] = useState<DictationView | null>(null);
	const [language, setLanguage] = useState<Language>();
	const [picker, setPicker] = useState<LanguagePicker | null>(null);
	const sessionRef = useRef<DictationSession | null>(null);
	const sendRef = useRef(options.send);
	sendRef.current = options.send;

	const dismissLanguage = useCallback(() => setPicker(null), []);
	const selectLanguage = useCallback((selected: Language) => {
		setPicker(current => (current ? { ...current, language: selected } : current));
	}, []);

	const start = useCallback(
		(selected: Language, fromPicker = false) => {
			if (!enabled || !tabId || !sessionId || sessionRef.current) return;
			const origin = sessionRuntimeStore<SessionStore>(tabId, "session");
			const stillOrigin = () => !origin || origin.getState().sessionId === sessionId;
			if (!stillOrigin()) return;
			const composer = sessionRuntimeStore<ComposerStore>(tabId, "composer") ?? useComposerStore;
			// The store and host frames can advance before the textarea's next paint.
			let pendingCaret: { value: string; caret: number } | undefined;

			const target = () => {
				const draft = composer.getState().draft;
				if (pendingCaret?.value === draft) return { draft, start: pendingCaret.caret, end: pendingCaret.caret };
				const el = textareaRef.current;
				if (el && el.value === draft) {
					const start = el.selectionStart ?? draft.length;
					return { draft, start, end: el.selectionEnd ?? start };
				}
				const caret = Math.min(pendingCaret?.caret ?? draft.length, draft.length);
				return { draft, start: caret, end: caret };
			};
			const apply = (
				next: { value: string; caret: number },
				replaced: { start: number; end: number },
				voiceLanguage?: Language,
			) => {
				pendingCaret = next;
				composer.getState().editDraft(next.value, replaced, voiceLanguage);
				requestAnimationFrame(() => {
					const el = textareaRef.current;
					if (pendingCaret !== next || !stillOrigin() || el?.value !== next.value) return;
					el.setSelectionRange(next.caret, next.caret);
					pendingCaret = undefined;
				});
			};
			const session = new DictationSession({
				rpc,
				language: selected,
				subscribe: listener =>
					window.omp.events.onTabDictationFrame((frame, frameTabId) => {
						if (frameTabId === tabId && stillOrigin()) listener(frame);
					}),
				openMic: openDictationMic,
				editor: {
					commit: text => {
						if (!text.trim()) return;
						const { draft, start, end } = target();
						apply(insertDictated(draft, start, end, text), { start, end }, selected);
					},
					trim: count => {
						const { draft, start } = target();
						const next = trimBeforeCaret(draft, start, count);
						apply(next, { start: next.caret, end: start });
					},
					submit: () => sendRef.current(composer.getState().draft),
				},
				onView: next => {
					if (sessionRef.current !== session) return;
					setView(next);
					if (next === null) sessionRef.current = null;
				},
				onWarning: message => toast({ variant: "error", title: t("voice.mic.failed"), message }),
				onNothingHeard: noSignal =>
					toast({
						variant: "info",
						message: t(noSignal ? "voice.dictation.noMicSignal" : "voice.dictation.nothingHeard"),
						durationMs: noSignal ? 6000 : 3000,
					}),
			});
			sessionRef.current = session;
			// The dialog restores trigger focus when it closes. Then go back to the
			// textarea so Enter finishes capture instead of activating a button.
			if (fromPicker) {
				requestAnimationFrame(() => {
					if (sessionRef.current === session && stillOrigin()) textareaRef.current?.focus();
				});
			} else textareaRef.current?.focus();
			session.start();
		},
		[enabled, rpc, sessionId, t, tabId, textareaRef],
	);

	const cancel = useCallback(() => sessionRef.current?.cancel(), []);
	const stop = useCallback(() => sessionRef.current?.stop(), []);

	const toggle = useCallback(() => {
		const running = sessionRef.current;
		if (running?.phase) return running.stop();
		if (!enabled || !tabId || !sessionId) return;
		if (language) start(language);
		else setPicker({ mode: "start", language: lang });
	}, [enabled, lang, language, sessionId, start, tabId]);

	const changeLanguage = useCallback(() => {
		if (enabled && tabId && sessionId && language && !sessionRef.current) setPicker({ mode: "change", language });
	}, [enabled, language, sessionId, tabId]);

	const confirmLanguage = useCallback(() => {
		if (!picker || !enabled || !tabId || !sessionId) return;
		const origin = sessionRuntimeStore<SessionStore>(tabId, "session");
		if (origin && origin.getState().sessionId !== sessionId) return dismissLanguage();
		setLanguage(picker.language);
		try {
			localStorage.setItem(`${LANGUAGE_KEY_PREFIX}${sessionId}`, picker.language);
		} catch {
			// The confirmed choice still applies to the open session.
		}
		dismissLanguage();
		if (picker.mode === "start") start(picker.language, true);
	}, [dismissLanguage, enabled, picker, sessionId, start, tabId]);

	// Esc discards from anywhere (the mic button keeps focus after a click), and is consumed so
	// the running turn is not aborted with it.
	const active = view !== null;
	useEffect(() => {
		if (!active) return;
		const onKey = (event: KeyboardEvent) => {
			if (!event.defaultPrevented) onEscape(event, cancel);
		};
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	}, [active, cancel]);

	useLayoutEffect(() => setLanguage(storedLanguage(sessionId)), [sessionId]);

	// Reset before the next route paints, including in-place session replacement.
	// biome-ignore lint/correctness/useExhaustiveDependencies: Route and enablement changes must cancel capture and dismiss the picker.
	useLayoutEffect(() => {
		dismissLanguage();
		return cancel;
	}, [cancel, dismissLanguage, enabled, sessionId, tabId]);

	return {
		view,
		toggle,
		stop,
		cancel,
		language,
		picker,
		changeLanguage,
		selectLanguage,
		confirmLanguage,
		dismissLanguage,
	};
}
