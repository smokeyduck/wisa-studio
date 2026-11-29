/**
 * Locale parity guard. The GUI ships en/zh locales as flat key→string maps;
 * drift between them silently renders raw keys in the UI. Asserts:
 *
 * 1. en and zh expose exactly the same key set (both directions).
 * 2. No empty values in either locale.
 * 3. zh {placeholders} are a subset of en's (Chinese legitimately drops
 *    plural markers like {plural}, but must never invent new params).
 * 4. For the namespaces internationalized in the language-switcher wave,
 *    zh must genuinely translate — no value may be identical to its English
 *    source unless allowlisted as a proper noun / acronym / symbol.
 */

import { describe, expect, it } from "vitest";
import { de } from "./de";
import { en } from "./en";
import { es } from "./es";
import { fr } from "./fr";
import { ja } from "./ja";
import { ko } from "./ko";
import { ru } from "./ru";
import { th } from "./th";
import { vi } from "./vi";
import { zh } from "./zh";

/** Namespaces completed or extended in the i18n-switcher wave. */
const TRANSLATED_NAMESPACES = [
	"titlebar.",
	"sidebar.",
	"input.",
	"fork.",
	"handoff.",
	"sessionTree.",
	"themePicker.",
	"planApproval.",
	"lang.",
	"common.",
	"modelCompare.",
	"invPanel.",
	"extPanel.",
	"modesPanel.",
	// Broader component wave: dialogs, stats, chat, tools, panels, layout.
	"approval.",
	"extDialog.",
	"sessionPicker.",
	"branchPicker.",
	"rename.",
	"sessionInfo.",
	"modelPicker.",
	"palette.",
	"stats.",
	"statsPop.",
	"chat.",
	"tools.",
	"todoPanel.",
	"logPanel.",
	"filesPanel.",
	"planPanel.",
	"subagent.",
	"subagentPanel.",
	"agentHub.",
	"dag.",
	"diffPanel.",
	"sidecar.",
	"panel.",
	"usage.",
	"providers.",
	"modelValue.",
	"tree.",
	// Parity-closeout waves (B1/A1/B2) and C1/B3 slices.
	"hotkeys.",
	"import.",
	"editor.",
	"readGroup.",
	"mcp.",
	"marketplace.",
	"pluginDetail.",
	"settings.launch.",
	"codeblock.",
];

/** Proper nouns, acronyms, and symbols legitimately identical across locales. */
const ALLOW_IDENTICAL: Record<string, true> = {
	"providers.badge.oauth": true, // OAuth — brand name
	"modelCompare.noRole": true, // "—" — punctuation, no letters
	"extPanel.tabs.mcp": true, // MCP — protocol acronym
	"stats.col.ttft": true, // TTFT — latency acronym
	"stats.col.tps": true, // Tok/s — unit symbol
	"stats.overview.ttftSub": true, // TTFT {time} — acronym + placeholder
	"stats.requests.detail.api": true, // API — protocol acronym
	"chat.exec.python": true, // Python — language name
	"chat.exec.shell": true, // Shell — universal term in zh dev UIs
	"themePicker.theme.nord.label": true, // Nord — theme name
	"themePicker.theme.solarized.label": true, // Solarized — theme name
	"themePicker.theme.latte.label": true, // Latte — theme name
	"themePicker.theme.rosePine.label": true, // Rosé Pine: theme name
};

const LATIN_LETTER = /[a-zA-Z]/;

/** Drops `{placeholder}` tokens so only prose is checked — they are code, not English words. */
function proseOf(value: string): string {
	return value.replace(/\{\w+\}/g, "");
}

function placeholdersOf(value: string): Set<string> {
	return new Set([...value.matchAll(/\{(\w+)\}/g)].map(match => match[1]));
}

describe("locale parity", () => {
	it("exposes the same keys in en and zh", () => {
		const enKeys = Object.keys(en);
		const zhKeys = Object.keys(zh);
		expect(enKeys.filter(key => !(key in zh))).toEqual([]);
		expect(zhKeys.filter(key => !(key in en))).toEqual([]);
	});

	it("has no empty values in either locale", () => {
		for (const [key, value] of Object.entries(en)) {
			expect(value.trim(), `en["${key}"] is empty`).not.toBe("");
		}
		for (const [key, value] of Object.entries(zh)) {
			expect(value.trim(), `zh["${key}"] is empty`).not.toBe("");
		}
	});

	it("keeps zh placeholders a subset of en placeholders", () => {
		for (const key of Object.keys(en)) {
			const enParams = placeholdersOf(en[key]);
			const zhParams = placeholdersOf(zh[key] ?? "");
			const invented = [...zhParams].filter(param => !enParams.has(param));
			expect(invented, `zh["${key}"] invents placeholders`).toEqual([]);
		}
	});

	it("translates the switcher-wave namespaces into real Chinese", () => {
		for (const key of Object.keys(en)) {
			if (!TRANSLATED_NAMESPACES.some(ns => key.startsWith(ns))) continue;
			if (ALLOW_IDENTICAL[key]) continue;
			if (!LATIN_LETTER.test(proseOf(en[key]))) continue;
			expect(zh[key], `zh["${key}"] duplicates the English source`).not.toBe(en[key]);
		}
	});
});

describe("localized skill terminology", () => {
	const locales = { en, vi, zh, ru, th };
	const labels = { en: "Skills", vi: "Kỹ năng", zh: "技能", ru: "Навыки", th: "ทักษะ" };

	it("uses the native label in navigation and entry points", () => {
		for (const language of Object.keys(locales) as Array<keyof typeof locales>) {
			for (const key of [
				"titlebar.skills",
				"cmd.skills",
				"settings.tabs.skills",
				"settings.skills.title",
				"memory.tab.skills",
				"plugins.effects.skills",
				"input.commandGroup.skill",
			] as const) {
				expect(locales[language][key], `${language} ${key}`).toBe(labels[language]);
			}
		}
	});

	it("does not leave English skill prose outside the English locale", () => {
		for (const language of ["vi", "zh", "ru", "th"] as const) {
			for (const [key, value] of Object.entries(locales[language])) {
				const prose = value.replace(/`[^`]*`|\{\w+\}|SKILL\.md|skills\.sh|\/skills?[^\s,;。)]*/g, "");
				expect(prose, `${language} ${key}`).not.toMatch(/\bskills?\b/i);
			}
		}
	});
});

describe.each(Object.entries({ ja, ko, fr, de, es }))("complete %s interface", (language, locale) => {
	it("covers the full UI without losing parameters", () => {
		expect(Object.keys(locale).sort()).toEqual(Object.keys(en).sort());
		const parameters = (text: string) =>
			[...text.matchAll(/\{(\w+)\}/g)]
				.map(match => match[1])
				.filter(name => name !== "plural" && !name.endsWith("Plural"))
				.sort();
		const problems: string[] = [];
		for (const [key, source] of Object.entries(en)) {
			const value = locale[key];
			if (!value?.trim()) problems.push(`${key}: empty translation`);
			else if (JSON.stringify(parameters(value)) !== JSON.stringify(parameters(source)))
				problems.push(`${key}: parameters differ`);
		}
		expect(problems, language).toEqual([]);
	});

	it("translates navigation, Skills, preferences and automatic selection", () => {
		for (const key of [
			"common.save",
			"lang.auto",
			"titlebar.skills",
			"titlebar.skillsHint",
			"settings.tabs.skills",
		]) {
			expect(locale[key], `${language} ${key}`).not.toBe(en[key]);
		}
	});
});
