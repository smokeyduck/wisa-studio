import { describe, expect, it } from "vitest";
import type { SettingEntry } from "../../../shared/rpc-types";
import { DE_GROUP_TITLES, DE_SETTINGS } from "./schema-de";
import { ES_GROUP_TITLES, ES_SETTINGS } from "./schema-es";
import { FR_GROUP_TITLES, FR_SETTINGS } from "./schema-fr";
import { JA_GROUP_TITLES, JA_SETTINGS } from "./schema-ja";
import { KO_GROUP_TITLES, KO_SETTINGS } from "./schema-ko";
import { schemaGroupTitle, schemaOptionText, settingTranslation } from "./schema-localization";
import { DE_SCHEMA_OPTION_TEXT } from "./schema-option-de";
import { ES_SCHEMA_OPTION_TEXT } from "./schema-option-es";
import { FR_SCHEMA_OPTION_TEXT } from "./schema-option-fr";
import { JA_SCHEMA_OPTION_TEXT } from "./schema-option-ja";
import { KO_SCHEMA_OPTION_TEXT } from "./schema-option-ko";
import { RU_SCHEMA_OPTION_TEXT } from "./schema-option-ru";
import { VI_SCHEMA_OPTION_TEXT } from "./schema-option-vi";
import { RU_GROUP_TITLES, RU_SETTINGS } from "./schema-ru";
import { VI_GROUP_TITLES, VI_SETTINGS } from "./schema-vi";
import { matchesSettingSearch } from "./settings-schema-utils";

describe("Vietnamese schema localization", () => {
	it("localizes labels, descriptions, groups and enum prose", () => {
		const label = settingTranslation("vi", "update.channel")?.label ?? "";
		const description = settingTranslation("vi", "update.channel")?.description ?? "";
		expect(label).not.toBe("Core Update Channel");
		expect(description).not.toBe("");
		expect(schemaOptionText("vi", "Stable")).not.toBe("Stable");
		expect(schemaOptionText("vi", "Auto")).toBe("Tự động");
		expect(schemaOptionText("vi", "Adaptive")).toBe("Thích ứng");
		expect(schemaOptionText("vi", "unregistered-enum-value")).toBe("unregistered-enum-value");
	});
	it("localizes skill groups while retaining unknown group titles", () => {
		expect(schemaGroupTitle("vi", "Display")).not.toBe("Display");
		expect(schemaGroupTitle("vi", "Skills")).toBe("Kỹ năng");
		expect(schemaGroupTitle("vi", "unknown-group")).toBe("unknown-group");
	});
	it("searches Vietnamese displayed setting text alongside wire identifiers", () => {
		const entry = { path: "update.channel", label: "Core Update Channel", type: "enum" } as SettingEntry;
		const label = settingTranslation("vi", entry.path)?.label ?? "";
		expect(matchesSettingSearch(entry, label)).toBe(true);
	});
});
const SETTINGS = { ru: RU_SETTINGS, vi: VI_SETTINGS };
const GROUPS = { ru: RU_GROUP_TITLES, vi: VI_GROUP_TITLES };
const OPTIONS = { ru: RU_SCHEMA_OPTION_TEXT, vi: VI_SCHEMA_OPTION_TEXT };

describe("schema translation tables", () => {
	it("translates Judge routing consent while retaining the English CLI schema fallback", () => {
		for (const language of ["ru", "vi", "zh", "th"] as const) {
			const translation = settingTranslation(language, "task.judgeRouting");
			expect(translation?.label).toBeTruthy();
			expect(translation?.description).toContain("Judge");
		}
		expect(settingTranslation("en", "task.judgeRouting")).toBeUndefined();
	});
	it("carries a nonempty label and description for every entry both locales list", () => {
		// A missing key silently falls back to the English wire string, which is
		// how ru and vi drifted a whole sidecar release behind. check:locale
		// gates the full schema against a built binary; this keeps the tables
		// internally honest without one.
		for (const locale of ["ru", "vi"] as const) {
			for (const [path, entry] of Object.entries(SETTINGS[locale])) {
				expect(entry.label?.trim(), `${locale} ${path} label`).toBeTruthy();
				if (entry.description !== undefined) {
					expect(entry.description.trim(), `${locale} ${path} description`).toBeTruthy();
				}
			}
			for (const [group, title] of Object.entries(GROUPS[locale])) {
				expect(title.trim(), `${locale} group ${group}`).toBeTruthy();
			}
			for (const [option, text] of Object.entries(OPTIONS[locale])) {
				expect(text.trim(), `${locale} option ${option}`).toBeTruthy();
			}
		}
	});
});

describe("Thai skill schema localization", () => {
	it("localizes skill groups and descriptions without changing commands or paths", () => {
		expect(schemaGroupTitle("th", "Skills")).toBe("ทักษะ");
		expect(schemaGroupTitle("th", "Commands & Skills")).toContain("ทักษะ");
		expect(settingTranslation("th", "skillful")?.description).toContain("/skillful");
		expect(settingTranslation("th", "skills.registryUrl")?.description).toContain("`omp skill`");
		expect(settingTranslation("th", "skills.enablePiUser")?.description).toContain("~/.omp/agent/skills");
		for (const path of ["skillful", "skills.registryUrl", "skills.enableSkillCommands", "autolearn.enabled"]) {
			const translation = settingTranslation("th", path);
			expect(translation?.label).toMatch(/[\u0e00-\u0e7f]/);
			expect(translation?.description).toContain("ทักษะ");
		}
	});
});

describe("Russian schema localization", () => {
	it("localizes labels, descriptions, groups and enum prose", () => {
		expect(settingTranslation("ru", "update.channel")?.label).toMatch(/[А-Яа-яЁё]/);
		expect(settingTranslation("ru", "update.channel")?.description).toMatch(/[А-Яа-яЁё]/);
		expect(schemaGroupTitle("ru", "Skills")).toBe("Навыки");
		expect(schemaOptionText("ru", "Stable")).toMatch(/[А-Яа-яЁё]/);
		expect(schemaOptionText("ru", "unregistered-enum-value")).toBe("unregistered-enum-value");
	});
	it("preserves English wire text and existing Chinese translations", () => {
		expect(settingTranslation("en", "update.channel")).toBeUndefined();
		expect(schemaGroupTitle("en", "Display")).toBe("Display");
		expect(schemaGroupTitle("zh", "Display")).toBe("显示");
	});
	it("searches Russian displayed setting text alongside wire identifiers", () => {
		const entry = { path: "update.channel", label: "Core Update Channel", type: "enum" } as SettingEntry;
		const label = settingTranslation("ru", entry.path)?.label ?? "";
		expect(label).not.toBe("");
		expect(matchesSettingSearch(entry, label)).toBe(true);
	});
});

describe.each([
	{ language: "ja", settings: JA_SETTINGS, groups: JA_GROUP_TITLES, options: JA_SCHEMA_OPTION_TEXT },
	{ language: "ko", settings: KO_SETTINGS, groups: KO_GROUP_TITLES, options: KO_SCHEMA_OPTION_TEXT },
	{ language: "fr", settings: FR_SETTINGS, groups: FR_GROUP_TITLES, options: FR_SCHEMA_OPTION_TEXT },
	{ language: "de", settings: DE_SETTINGS, groups: DE_GROUP_TITLES, options: DE_SCHEMA_OPTION_TEXT },
	{ language: "es", settings: ES_SETTINGS, groups: ES_GROUP_TITLES, options: ES_SCHEMA_OPTION_TEXT },
] as const)("$language settings translations", ({ language, settings, groups, options }) => {
	it("covers the existing schema, groups and option descriptions", () => {
		expect(Object.keys(settings).sort()).toEqual(Object.keys(VI_SETTINGS).sort());
		expect(Object.keys(groups).sort()).toEqual(Object.keys(VI_GROUP_TITLES).sort());
		expect(Object.keys(options).sort()).toEqual(Object.keys(VI_SCHEMA_OPTION_TEXT).sort());
		const missing: string[] = [];
		for (const [path, source] of Object.entries(VI_SETTINGS)) {
			const displayed = settingTranslation(language, path);
			if (source.label && !displayed?.label?.trim()) missing.push(`${path}: label`);
			if (source.description && !displayed?.description?.trim()) missing.push(`${path}: description`);
		}
		expect(missing).toEqual([]);
		for (const title of Object.keys(groups)) expect(schemaGroupTitle(language, title).trim()).not.toBe("");
		for (const option of Object.keys(options)) expect(schemaOptionText(language, option).trim()).not.toBe("");
	});

	it("searches the translated label and keeps wire identifiers usable", () => {
		const entry = { path: "update.channel", label: "Core Update Channel", type: "enum" } as SettingEntry;
		const label = settingTranslation(language, entry.path)?.label ?? "";
		expect(label).not.toBe("");
		expect(label).not.toBe(entry.label);
		expect(matchesSettingSearch(entry, label)).toBe(true);
		expect(matchesSettingSearch(entry, entry.path)).toBe(true);
		expect(schemaGroupTitle(language, "Skills")).not.toBe("Skills");
	});
});
