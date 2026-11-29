/**
 * Plugin gui.theme overlay contract: validation rejects unknown keys and
 * non-color values, accepted tokens land as inline CSS vars, and a null map
 * clears the layer. DOM via linkedom — the overlay writer only touches
 * documentElement.style.
 */

import { parseHTML } from "linkedom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RpcResponse } from "../../shared/rpc-types";
import { beginTabRoute, resetTabRoute, settleTabRoute } from "./tab-routing";
import { markCustomThemeTokens, THEME_BACKGROUND_STORAGE_KEY, THEME_SCHEME_STORAGE_KEY } from "./theme";
import {
	applyPluginThemeOverlay,
	applyThemeByName,
	clearPluginThemes,
	getPersistedThemeSelection,
	initAgentThemeSync,
	refreshPluginThemes,
	resolveThemeSelection,
	THEME_TOKEN_KEYS,
	THEMES,
	validatePluginThemeTokens,
} from "./themes";

const { document, window } = parseHTML("<html><body></body></html>");
(globalThis as unknown as Record<string, unknown>).document = document;

beforeEach(() => applyThemeByName("dark", { persist: false }));

afterEach(() => {
	// Clear the module-level plugin layer between tests.
	applyPluginThemeOverlay(null);
	resetTabRoute();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe("validatePluginThemeTokens", () => {
	it("accepts transcript-scoped keys with color-shaped values", () => {
		const { tokens, rejected } = validatePluginThemeTokens({
			mdLink: "#ff0000",
			thinkingLow: "oklch(0.7 0.1 200)",
			toolOutput: "var(--omp-tool-output)",
		});
		expect(rejected).toEqual([]);
		expect(tokens).toMatchObject({
			"--omp-md-link": "#ff0000",
			"--omp-thinking-low": "oklch(0.7 0.1 200)",
			"--omp-tool-output": "var(--omp-tool-output)",
		});
	});

	it("rejects unknown keys, chrome aspirations, and non-color values", () => {
		const { tokens, rejected } = validatePluginThemeTokens({
			accent: "#ff0000", // not in TRANSCRIPT_OVERLAY_VARS — chrome stays host-owned
			mdCode: "url(javascript:alert(1))",
			toolSuccessBg: 42,
			mdQuoteBorder: "#123456",
		});
		expect(rejected).toEqual(["accent", "mdCode", "toolSuccessBg"]);
		expect(tokens).toEqual({ "--omp-md-quote-border": "#123456" });
	});

	it("rejects malformed color values instead of truncating them", () => {
		const { tokens, rejected } = validatePluginThemeTokens({
			mdLink: "#12345", // 5-digit hex is invalid CSS
			thinkingLow: "#1234567", // 7-digit hex
			toolOutput: "rgb(255, 0, 0", // unclosed functional
			mdQuoteBorder: "var(--omp-md-quote-border); evil: 1", // trailing garbage
		});
		expect(rejected).toEqual(["mdLink", "thinkingLow", "toolOutput", "mdQuoteBorder"]);
		expect(tokens).toEqual({});
	});

	it("rejects syntactically shaped values the browser does not parse as colors", () => {
		vi.stubGlobal("CSS", { supports: (_property: string, value: string) => value !== "rgb(not-a-color)" });
		const { tokens, rejected } = validatePluginThemeTokens({ mdLink: "rgb(not-a-color)" });
		expect(rejected).toEqual(["mdLink"]);
		expect(tokens).toEqual({});
	});

	it("accepts nested functional colors and anchored var references", () => {
		const { tokens, rejected } = validatePluginThemeTokens({
			toolSuccessBg: "color-mix(in oklch, oklch(0.7 0.1 200), red)",
			mdLinkUrl: "var(--omp-md-link-url)",
		});
		expect(rejected).toEqual([]);
		expect(tokens).toMatchObject({
			"--omp-tool-success-bg": "color-mix(in oklch, oklch(0.7 0.1 200), red)",
			"--omp-md-link-url": "var(--omp-md-link-url)",
		});
	});
});

describe("applyPluginThemeOverlay", () => {
	it("follows the system after preferences are cleared, replacing the remembered light canvas", async () => {
		const remembered = new Map([
			[THEME_SCHEME_STORAGE_KEY, "light"],
			[THEME_BACKGROUND_STORAGE_KEY, "#f5f4f1"],
		]);
		const set = vi.fn();
		vi.stubGlobal("window", {
			matchMedia: () => ({ matches: true }),
			omp: { prefs: { get: vi.fn(async () => undefined), set } },
		});
		vi.stubGlobal("localStorage", {
			setItem: (key: string, value: string) => remembered.set(key, value),
			removeItem: (key: string) => remembered.delete(key),
		});
		applyThemeByName("light", { persist: false });
		const selection = await getPersistedThemeSelection();
		expect(await getPersistedThemeSelection({})).toBe(selection);
		applyThemeByName(selection, { persist: false, remember: true });
		expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
		expect(remembered.get(THEME_SCHEME_STORAGE_KEY)).toBe("system");
		expect(remembered.has(THEME_BACKGROUND_STORAGE_KEY)).toBe(false);
		expect(set).not.toHaveBeenCalled();
	});

	it("persists the community selection and restores its whole palette at boot without rewriting preferences", async () => {
		const prefs: Record<string, unknown> = { theme: "light", themeName: "light" };
		const get = vi.fn(async (key: string) => prefs[key]);
		const set = vi.fn(async (key: string, value: unknown) => {
			prefs[key] = value;
		});
		const remembered = new Map<string, string>();
		vi.stubGlobal("window", { omp: { prefs: { get, set } } });
		vi.stubGlobal("localStorage", {
			setItem: (key: string, value: string) => remembered.set(key, value),
			removeItem: (key: string) => remembered.delete(key),
			getItem: (key: string) => remembered.get(key) ?? null,
		});
		const selection = "community:solar-wind";
		const theme = resolveThemeSelection(selection);
		applyThemeByName(selection);
		expect(set).toHaveBeenCalledWith("themeName", selection);
		expect(set).toHaveBeenCalledWith("theme", theme.scheme);
		expect(remembered.get(THEME_BACKGROUND_STORAGE_KEY)).toBe(theme.tokens["--omp-bg-primary"]);
		expect(remembered.get(THEME_SCHEME_STORAGE_KEY)).toBe(theme.scheme);
		// A fresh renderer first has its stylesheet default, then hydrates the stored ID.
		applyThemeByName("light", { persist: false });
		set.mockClear();
		applyThemeByName(await getPersistedThemeSelection(), { persist: false });
		expect(set).not.toHaveBeenCalled();
		for (const key of THEME_TOKEN_KEYS) {
			expect(document.documentElement.style.getPropertyValue(key), key).toBe(theme.tokens[key]);
		}
	});

	it("restores the current community base after an overlay and a scene change", () => {
		applyThemeByName("community:earth-at-night", { persist: false });
		applyPluginThemeOverlay({ mdCode: "#00ff00" });
		applyThemeByName("community:solar-wind", { persist: false });
		expect(document.documentElement.style.getPropertyValue("--omp-md-code")).toBe("#00ff00");
		applyPluginThemeOverlay(null);
		for (const key of THEME_TOKEN_KEYS) {
			expect(document.documentElement.style.getPropertyValue(key), key).toBe(
				resolveThemeSelection("community:solar-wind").tokens[key],
			);
		}
		applyThemeByName("dark", { persist: false });
		for (const key of THEME_TOKEN_KEYS) {
			expect(document.documentElement.style.getPropertyValue(key), key).toBe(THEMES.dark.tokens[key]);
		}
	});

	it("rejects a plugin response invalidated by leaving its task", async () => {
		const pending = Promise.withResolvers<RpcResponse>();
		vi.stubGlobal("window", { omp: { rpc: { getGuiThemes: () => pending.promise } } });
		applyThemeByName("dark", { persist: false });
		const refresh = refreshPluginThemes();
		clearPluginThemes();
		pending.resolve({
			type: "response",
			command: "get_gui_themes",
			success: true,
			data: { themes: [{ tokens: { mdLink: "#123456" } }] },
		});
		await refresh;
		expect(document.documentElement.style.getPropertyValue("--omp-md-link")).toBe(
			THEMES.dark.tokens["--omp-md-link"],
		);
	});

	it("rejects old agent colors even after the next task route has settled", async () => {
		const pending = Promise.withResolvers<RpcResponse>();
		const colors = vi.fn(() => pending.promise);
		const settings = vi.fn(
			async (): Promise<RpcResponse> => ({
				type: "response",
				command: "get_settings",
				success: true,
				data: { values: { "theme.dark": "old-task" } },
			}),
		);
		vi.stubGlobal("window", {
			omp: { rpc: { getSettings: settings, getThemeColors: colors }, events: { onConfigUpdate: () => () => {} } },
		});
		vi.stubGlobal("MutationObserver", window.MutationObserver);
		applyThemeByName("dark", { persist: false });
		const stop = initAgentThemeSync();
		try {
			await vi.waitFor(() => expect(colors).toHaveBeenCalledTimes(1));
			beginTabRoute("old-task", "new-task");
			settings.mockResolvedValue({ type: "response", command: "get_settings", success: true, data: { values: {} } });
			settleTabRoute("new-task");
			pending.resolve({
				type: "response",
				command: "get_theme_colors",
				success: true,
				data: { colors: { mdLink: "#123456" } },
			});
			await pending.promise;
			await Promise.resolve();
			expect(document.documentElement.style.getPropertyValue("--omp-md-link")).toBe(
				THEMES.dark.tokens["--omp-md-link"],
			);
		} finally {
			stop();
		}
	});

	it("writes accepted tokens as inline CSS vars", () => {
		const rejected = applyPluginThemeOverlay({ mdLink: "#00ff00" });
		expect(rejected).toEqual([]);
		expect(document.documentElement.style.getPropertyValue("--omp-md-link")).toBe("#00ff00");
	});

	it("clears the layer on a null map", () => {
		applyPluginThemeOverlay({ mdLink: "#00ff00" });
		applyPluginThemeOverlay(null);
		expect(document.documentElement.style.getPropertyValue("--omp-md-link")).toBe(
			THEMES.dark.tokens["--omp-md-link"],
		);
	});

	it("applies nothing when every token is rejected", () => {
		const rejected = applyPluginThemeOverlay({ accent: "#ff0000", bogus: "nope" });
		expect(rejected).toEqual(["accent", "bogus"]);
		expect(document.documentElement.style.getPropertyValue("--omp-md-link")).toBe(
			THEMES.dark.tokens["--omp-md-link"],
		);
	});

	it("survives a named theme resolving after the overlay", () => {
		applyPluginThemeOverlay({ mdCode: "#00ff00" });
		markCustomThemeTokens("dark");
		applyThemeByName("dark", { persist: false });
		expect(document.documentElement.style.getPropertyValue("--omp-md-code")).toBe("#00ff00");
	});

	it("preserves plugin colors through system scheme changes with agent theme following disabled", () => {
		let dark = false;
		vi.stubGlobal("window", { matchMedia: () => ({ matches: dark }) });
		applyPluginThemeOverlay({ mdCode: "#00ff00" });
		applyThemeByName("system", { persist: false });
		expect(document.documentElement.getAttribute("data-theme")).toBe("light");
		dark = true;
		applyThemeByName("system", { persist: false });
		expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
		expect(document.documentElement.style.getPropertyValue("--omp-md-code")).toBe("#00ff00");
	});
});
