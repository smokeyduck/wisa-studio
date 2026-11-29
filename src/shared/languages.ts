/** Shared by native menus, preferences, tray and the React renderer. */
export const LANGUAGES = [
	{ id: "en", name: "English", short: "EN", locale: "en-US" },
	{ id: "ru", name: "Русский", short: "RU", locale: "ru-RU" },
	{ id: "zh", name: "中文", short: "中文", locale: "zh-CN" },
	{ id: "th", name: "ไทย", short: "TH", locale: "th-TH" },
	{ id: "vi", name: "Tiếng Việt", short: "VI", locale: "vi-VN" },
	{ id: "ja", name: "日本語", short: "JA", locale: "ja-JP" },
	{ id: "ko", name: "한국어", short: "KO", locale: "ko-KR" },
	{ id: "fr", name: "Français", short: "FR", locale: "fr-FR" },
	{ id: "de", name: "Deutsch", short: "DE", locale: "de-DE" },
	{ id: "es", name: "Español", short: "ES", locale: "es-ES" },
] as const;

export type Language = (typeof LANGUAGES)[number]["id"];
export type LanguagePreference = Language | "auto";

export function isLanguagePreference(value: unknown): value is LanguagePreference {
	return value === "auto" || isLanguage(value);
}

export function isLanguage(value: unknown): value is Language {
	return LANGUAGES.some(language => language.id === value);
}

export function languageFromLocale(locale: string): Language {
	const base = locale.toLowerCase().split(/[-_]/)[0];
	return isLanguage(base) ? base : "en";
}

export function nextLanguage(language: Language): Language {
	const index = LANGUAGES.findIndex(candidate => candidate.id === language);
	return LANGUAGES[(index + 1) % LANGUAGES.length].id;
}

export function languageDetails(language: Language) {
	return LANGUAGES.find(candidate => candidate.id === language) ?? LANGUAGES[0];
}
