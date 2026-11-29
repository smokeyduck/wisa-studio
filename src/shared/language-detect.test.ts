import { describe, expect, it } from "vitest";
import { detectLanguage } from "./language-detect";

describe("language detection", () => {
	it("matches a preferred locale the UI ships", () => {
		expect(detectLanguage({ locale: "vi-VN" })).toBe("vi");
		expect(detectLanguage({ locale: "en-US" })).toBe("en");
		expect(detectLanguage({ locale: "zh-CN" })).toBe("zh");
		expect(detectLanguage({ locale: "ru-RU" })).toBe("ru");
		expect(detectLanguage({ locale: "th-TH" })).toBe("th");
		expect(detectLanguage({ locale: "ja-JP" })).toBe("ja");
		expect(detectLanguage({ locale: "ko-KR" })).toBe("ko");
		expect(detectLanguage({ locale: "fr-CA" })).toBe("fr");
		expect(detectLanguage({ locale: "de-AT" })).toBe("de");
		expect(detectLanguage({ locale: "es-MX" })).toBe("es");
	});

	it("uses the first supported OS preference, including English", () => {
		expect(detectLanguage({ locales: ["en-US", "fr-FR", "vi-VN"], locale: "vi-VN" })).toBe("en");
		expect(detectLanguage({ locales: ["fr-FR", "vi-VN", "en-US"] })).toBe("fr");
		expect(detectLanguage({ locales: ["it-IT", "vi-VN", "en-US"] })).toBe("vi");
		expect(detectLanguage({ locales: ["th-TH", "ru-RU"] })).toBe("th");
		expect(detectLanguage({ locales: ["ru-RU", "th-TH"] })).toBe("ru");
	});

	it("matches language tags independently of region, case and separator", () => {
		expect(detectLanguage({ locale: "en-VN" })).toBe("en");
		expect(detectLanguage({ locales: [" VI_vn "] })).toBe("vi");
		expect(detectLanguage({ locale: "zh-Hant-TW" })).toBe("zh");
	});

	it("uses the primary locale only when the OS preference list is empty or missing", () => {
		expect(detectLanguage({ locale: "vi-VN", locales: [] })).toBe("vi");
		expect(detectLanguage({ locale: "vi-VN", locales: ["it-IT"] })).toBe("en");
	});

	it("falls back to English for missing or unsupported preferences", () => {
		expect(detectLanguage({})).toBe("en");
		expect(detectLanguage({ locale: "", locales: [] })).toBe("en");
		expect(detectLanguage({ locales: ["it-IT", "pt-BR"] })).toBe("en");
	});
});
