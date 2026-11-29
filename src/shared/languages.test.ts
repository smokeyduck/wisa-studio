import { describe, expect, it } from "vitest";
import { isLanguage, isLanguagePreference, LANGUAGES, languageFromLocale, nextLanguage } from "./languages";

describe("interface languages", () => {
	it("recognizes persisted Russian without accepting arbitrary preferences", () => {
		expect(isLanguage("ru")).toBe(true);
		expect(isLanguage("ru-RU")).toBe(false);
		expect(isLanguage(undefined)).toBe(false);
		expect(isLanguage("auto")).toBe(false);
		expect(isLanguagePreference("auto")).toBe(true);
		expect(isLanguagePreference("fr")).toBe(true);
		expect(isLanguagePreference("fr-FR")).toBe(false);
	});
	it("detects supported system languages with an English fallback", () => {
		expect(languageFromLocale("ru-RU")).toBe("ru");
		expect(languageFromLocale("RU")).toBe("ru");
		expect(languageFromLocale("zh-CN")).toBe("zh");
		expect(languageFromLocale("th-TH")).toBe("th");
		expect(languageFromLocale("vi-VN")).toBe("vi");
		expect(languageFromLocale("de-DE")).toBe("de");
		expect(languageFromLocale("it-IT")).toBe("en");
	});
	it("cycles through every language for tray shortcuts", () => {
		expect(nextLanguage("en")).toBe("ru");
		expect(nextLanguage("ru")).toBe("zh");
		expect(nextLanguage("zh")).toBe("th");
		expect(nextLanguage("th")).toBe("vi");
		for (const [index, language] of LANGUAGES.entries()) {
			expect(nextLanguage(language.id)).toBe(LANGUAGES[(index + 1) % LANGUAGES.length].id);
		}
		expect(LANGUAGES.map(language => language.name)).toEqual([
			"English",
			"Русский",
			"中文",
			"ไทย",
			"Tiếng Việt",
			"日本語",
			"한국어",
			"Français",
			"Deutsch",
			"Español",
		]);
	});
});
