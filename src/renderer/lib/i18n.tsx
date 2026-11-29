import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { detectLanguage } from "../../shared/language-detect";
import { isLanguagePreference, type Language, type LanguagePreference, languageDetails } from "../../shared/languages";
import { de } from "../locales/de";
import { en } from "../locales/en";
import { es } from "../locales/es";
import { fr } from "../locales/fr";
import { ja } from "../locales/ja";
import { ko } from "../locales/ko";
import { ru } from "../locales/ru";
import { th } from "../locales/th";
import { vi } from "../locales/vi";
import { zh } from "../locales/zh";

export type Locale = Record<string, string>;
export type Lang = Language;

const LOCALES: Record<Lang, Locale> = { en, ru, th, vi, zh, ja, ko, fr, de, es };
const LANG_KEY = "omp.lang";

function readStoredLanguage(): LanguagePreference | undefined {
	try {
		const stored = localStorage.getItem(LANG_KEY);
		return isLanguagePreference(stored) ? stored : undefined;
	} catch {
		return undefined;
	}
}

function storeLanguage(lang: LanguagePreference): void {
	try {
		localStorage.setItem(LANG_KEY, lang);
	} catch {
		/* ignore */
	}
}

function detectCurrentLanguage(): Lang {
	if (typeof window !== "undefined") {
		if (window.omp?.systemLanguage) return window.omp.systemLanguage;
		if (!window.omp?.initialLanguagePreference && window.omp?.initialLanguage) return window.omp.initialLanguage;
	}
	return typeof navigator === "undefined"
		? "en"
		: detectLanguage({ locale: navigator.language, locales: navigator.languages });
}

function resolveLanguage(preference: LanguagePreference): Lang {
	return preference === "auto" ? detectCurrentLanguage() : preference;
}

export function getCurrentLanguage(): Lang {
	const stored = readStoredLanguage();
	if (stored) return resolveLanguage(stored);
	if (typeof window !== "undefined" && window.omp?.initialLanguage) return window.omp.initialLanguage;
	return detectCurrentLanguage();
}

export function getFormattingLocale(): string {
	return languageDetails(getCurrentLanguage()).locale;
}

function translateForLang(lang: Lang, key: string, params?: Record<string, string | number>): string {
	const locale = LOCALES[lang];
	let str = locale[key] ?? en[key] ?? key;
	if (params) {
		for (const [k, v] of Object.entries(params)) {
			str = str.replaceAll(`{${k}}`, () => String(v));
		}
	}
	return str;
}

/**
 * Non-React translation for services/watchers (voice, notifications) that
 * cannot call the `useT` hook. Re-reads the persisted lang on every call so
 * runtime language switches apply without a subscription.
 */
export function translate(key: string, params?: Record<string, string | number>): string {
	return translateForLang(getCurrentLanguage(), key, params);
}

interface I18nContextValue {
	lang: Lang;
	preference: LanguagePreference;
	setLang: (preference: LanguagePreference) => void;
	t: (key: string, params?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
	const [selection, setSelection] = useState(() => {
		const preference =
			(typeof window !== "undefined" ? window.omp?.initialLanguagePreference : undefined) ??
			readStoredLanguage() ??
			"auto";
		return { preference, lang: resolveLanguage(preference) };
	});
	const { lang, preference } = selection;
	const userSelected = useRef(false);

	useEffect(() => {
		const prefs = window.omp?.prefs;
		if (!prefs) return;
		const stored = readStoredLanguage();
		let cancelled = false;
		const unsubscribe = prefs.onLanguageChanged?.(value => {
			userSelected.current = true;
			storeLanguage(value);
			setSelection({ preference: value, lang: resolveLanguage(value) });
		});
		void prefs
			.get("language")
			.then(value => {
				if (cancelled || userSelected.current) return;
				if (isLanguagePreference(value)) {
					// Cache the preference, not the automatically resolved language.
					storeLanguage(value);
					setSelection({ preference: value, lang: resolveLanguage(value) });
				} else if (stored) {
					setSelection({ preference: stored, lang: resolveLanguage(stored) });
					void prefs.set("language", stored).catch(() => {});
				}
			})
			.catch(() => {});
		return () => {
			cancelled = true;
			unsubscribe?.();
		};
	}, []);

	useEffect(() => {
		document.documentElement.lang = lang;
		const onStorage = (event: StorageEvent) => {
			if (event.key === LANG_KEY && (event.newValue === null || isLanguagePreference(event.newValue))) {
				userSelected.current = true;
				const next = event.newValue ?? "auto";
				setSelection({ preference: next, lang: resolveLanguage(next) });
			}
		};
		window.addEventListener("storage", onStorage);
		return () => window.removeEventListener("storage", onStorage);
	}, [lang]);

	const setLang = useCallback((next: LanguagePreference) => {
		userSelected.current = true;
		setSelection({ preference: next, lang: resolveLanguage(next) });
		storeLanguage(next);
		void window.omp?.prefs?.set("language", next).catch(() => {});
	}, []);

	const t = useCallback(
		(key: string, params?: Record<string, string | number>): string => translateForLang(lang, key, params),
		[lang],
	);

	const value = useMemo(() => ({ lang, preference, setLang, t }), [lang, preference, setLang, t]);

	return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useT(): (key: string, params?: Record<string, string | number>) => string {
	const ctx = useContext(I18nContext);
	if (!ctx) throw new Error("useT must be used within I18nProvider");
	return ctx.t;
}

export function useLang(): {
	lang: Lang;
	preference: LanguagePreference;
	setLang: (preference: LanguagePreference) => void;
} {
	const ctx = useContext(I18nContext);
	if (!ctx) throw new Error("useLang must be used within I18nProvider");
	return { lang: ctx.lang, preference: ctx.preference, setLang: ctx.setLang };
}
