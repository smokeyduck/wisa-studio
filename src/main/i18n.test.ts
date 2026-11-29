import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const native = vi.hoisted(() => ({
	preference: undefined as unknown,
	get: vi.fn(),
	set: vi.fn(),
	getLocale: vi.fn(),
	getPreferredSystemLanguages: vi.fn(),
	getLocaleCountryCode: vi.fn(),
	getSystemLocale: vi.fn(),
}));

vi.mock("electron", () => ({
	app: {
		getLocale: native.getLocale,
		getPreferredSystemLanguages: native.getPreferredSystemLanguages,
		getLocaleCountryCode: native.getLocaleCountryCode,
		getSystemLocale: native.getSystemLocale,
	},
}));
vi.mock("electron-store", () => ({
	default: class {
		get = native.get;
		set = native.set;
	},
}));

import { getMainLanguage, getMainLanguagePreference, getSystemLanguage, mainT } from "./i18n";
import { VI_MAIN_TEXT } from "./native-vi";

beforeEach(() => {
	native.preference = undefined;
	native.get.mockImplementation(() => native.preference);
	native.set.mockClear();
	native.getLocale.mockReturnValue("en-US");
	native.getPreferredSystemLanguages.mockReturnValue(["en-US", "vi-VN"]);
	native.getLocaleCountryCode.mockReturnValue("VN");
	native.getSystemLocale.mockReturnValue("en-VN");
});
afterEach(() => vi.restoreAllMocks());

describe("native language selection", () => {
	it.each(["Asia/Ho_Chi_Minh", "Asia/Bangkok"])(
		"keeps English menus in %s despite the Vietnamese region",
		timeZone => {
			vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({
				...new Intl.DateTimeFormat().resolvedOptions(),
				timeZone,
			});
			expect(getMainLanguage()).toBe("en");
			expect(mainT("menu.file")).toBe("File");
			expect(native.set).not.toHaveBeenCalled();
		},
	);

	it("uses the first supported system language, not Electron's primary locale", () => {
		native.getPreferredSystemLanguages.mockReturnValue(["it-IT", "th-TH", "vi-VN", "en-US"]);
		expect(getMainLanguage()).toBe("th");
		native.getPreferredSystemLanguages.mockReturnValue(["en-US", "th-TH"]);
		expect(getMainLanguage()).toBe("en");
	});

	it("falls back to English for unsupported preferences without inferring a language from location", () => {
		native.getLocale.mockReturnValue("vi-VN");
		native.getPreferredSystemLanguages.mockReturnValue(["it-IT", "pt-BR"]);
		expect(getMainLanguage()).toBe("en");
	});

	it("preserves a manual preference without writing detected values", () => {
		native.preference = "vi";
		expect(getMainLanguage()).toBe("vi");
		expect(mainT("menu.file")).not.toBe("File");
		native.preference = undefined;
		expect(getMainLanguage()).toBe("en");
		expect(native.set).not.toHaveBeenCalled();
	});

	it("keeps automatic detection separate from manual preferences", () => {
		native.preference = "auto";
		native.getPreferredSystemLanguages.mockReturnValue(["ja-JP", "en-US"]);
		expect(getMainLanguagePreference()).toBe("auto");
		expect(getMainLanguage()).toBe("ja");
		native.preference = "vi";
		expect(getMainLanguage()).toBe("vi");
		expect(getSystemLanguage()).toBe("ja");
		native.preference = "auto";
		native.getPreferredSystemLanguages.mockReturnValue(["ko-KR"]);
		expect(getMainLanguage()).toBe("ko");
		expect(native.set).not.toHaveBeenCalled();
	});

	it.each(["ja", "ko", "fr", "de", "es"] as const)("supports %s in native dialogs", language => {
		native.preference = language;
		expect(getMainLanguage()).toBe(language);
		expect(mainT("menu.file")).not.toBe("File");
		for (const key of Object.keys(VI_MAIN_TEXT) as Array<keyof typeof VI_MAIN_TEXT>) {
			const parameters = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort();
			expect(parameters(mainT(key)), key).toEqual(parameters(mainT(key, "en")));
		}
		expect(mainT("pluginStudio.applyMessage", language, { name: "$&" })).toContain("$&");
	});
});
