/**
 * Language detection shared by native menus and the renderer. Use the first
 * supported OS language in preference order, including English. Location is
 * not a language preference; unsupported or missing preferences fall back to
 * English. A manually chosen app language is handled by the caller and wins.
 */
import { isLanguage, type Language } from "./languages";

export interface LanguageDetectionInput {
	/** Primary locale, e.g. `navigator.language` or `app.getLocale()`. */
	locale?: string;
	/** Full preference list, most preferred first. Falls back to `[locale]`. */
	locales?: readonly string[];
}

export function detectLanguage({ locale, locales }: LanguageDetectionInput = {}): Language {
	const preferred = locales?.length ? locales : locale ? [locale] : [];
	for (const candidate of preferred) {
		const language = candidate.trim().split(/[-_]/)[0]?.toLowerCase();
		if (isLanguage(language)) return language;
	}
	return "en";
}
