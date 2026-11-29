import { afterEach, describe, expect, it, vi } from "vitest";
import { getCurrentLanguage, translate } from "./i18n";

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe("Russian language preference", () => {
	it("detects Russian from the system unless a language was explicitly saved", () => {
		vi.stubGlobal("navigator", { language: "ru-RU" });
		vi.stubGlobal("localStorage", { getItem: () => null });
		expect(getCurrentLanguage()).toBe("ru");
		vi.stubGlobal("localStorage", { getItem: () => "en" });
		expect(getCurrentLanguage()).toBe("en");
	});
	it("uses Russian when explicitly selected on an English system", () => {
		vi.stubGlobal("localStorage", { getItem: () => "ru" });
		expect(getCurrentLanguage()).toBe("ru");
		expect(translate("common.save")).toBe("Сохранить");
	});
	it("replaces every repeated placeholder and preserves literal dollar signs", () => {
		vi.stubGlobal("localStorage", { getItem: () => "ru" });
		const text = translate("modelRestore.offer", { model: "$&" });
		expect(text).not.toContain("{model}");
		expect(text.match(/\$&/g)).toHaveLength(2);
	});
});

describe("OS language preference", () => {
	it.each(["Asia/Ho_Chi_Minh", "Asia/Bangkok"])("keeps preferred English in %s", timeZone => {
		vi.stubGlobal("window", undefined);
		vi.stubGlobal("navigator", { language: "en-US", languages: ["en-US", "vi-VN"] });
		vi.stubGlobal("localStorage", { getItem: () => null });
		vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({
			...new Intl.DateTimeFormat().resolvedOptions(),
			timeZone,
		});
		expect(getCurrentLanguage()).toBe("en");
		expect(translate("common.save")).toBe("Save");
	});

	it("uses native detection ahead of Chromium's default when nothing was saved", () => {
		vi.stubGlobal("window", { omp: { initialLanguage: "th" } });
		vi.stubGlobal("navigator", { language: "en-US", languages: ["en-US"] });
		vi.stubGlobal("localStorage", { getItem: () => null });
		expect(getCurrentLanguage()).toBe("th");
	});

	it("keeps an explicit local choice instead of OS detection", () => {
		vi.stubGlobal("window", { omp: { initialLanguage: "en" } });
		vi.stubGlobal("localStorage", { getItem: () => "vi" });
		expect(getCurrentLanguage()).toBe("vi");
	});

	it("resolves an automatic preference from the OS, not the previous manual startup language", () => {
		vi.stubGlobal("window", {
			omp: { initialLanguage: "zh", initialLanguagePreference: "zh", systemLanguage: "fr" },
		});
		vi.stubGlobal("localStorage", { getItem: () => "auto" });
		expect(getCurrentLanguage()).toBe("fr");
		expect(translate("common.save")).toBe("Enregistrer");
	});
});
