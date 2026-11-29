/**
 * DOM test for the language switcher: it must show the current language
 * autonym and toggle the shared i18n context on click (EN ⇄ 中文).
 * Harness mirrors ForkHandoffDialogs.test.tsx (linkedom + react-dom/client).
 */

import { parseHTML } from "linkedom";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { LANGUAGES, type Language, type LanguagePreference } from "../../../shared/languages";
import { I18nProvider } from "../../lib/i18n";
import { LangSwitcher } from "./LangSwitcher";

const { document, window, Event, HTMLElement } = parseHTML("<html><body></body></html>");

const globals = globalThis as Record<string, unknown>;
globals.document = document;
globals.window = window;
globals.Event = Event;
globals.HTMLElement = HTMLElement;
globals.IS_REACT_ACT_ENVIRONMENT = true;
Object.assign(window, { innerWidth: 1280, innerHeight: 900 });

interface TestElement {
	textContent: string | null;
	remove: () => void;
	appendChild: (child: TestElement) => void;
	dispatchEvent: (event: object) => boolean;
}

let container: TestElement | undefined;
let root: Root | undefined;

async function flush(): Promise<void> {
	await act(async () => {
		const { promise, resolve } = Promise.withResolvers<void>();
		setTimeout(resolve, 0);
		await promise;
	});
}

async function mountSwitcher(): Promise<void> {
	container = document.createElement("div") as unknown as TestElement;
	document.body.appendChild(container as never);
	root = createRoot(container as unknown as Element);
	await act(async () => {
		root?.render(
			<I18nProvider>
				<LangSwitcher />
			</I18nProvider>,
		);
	});
	await flush();
}

afterEach(async () => {
	if (root) {
		await act(async () => root?.unmount());
	}
	container?.remove();
	try {
		window.localStorage.removeItem("omp.lang");
	} catch {
		/* localStorage unavailable in the test env — getInitialLang falls back to en */
	}
});

describe("LangSwitcher", () => {
	it("receives language changes from another window without echoing writes", async () => {
		let receive: ((language: LanguagePreference) => void) | undefined;
		let unsubscribed = false;
		const writes: unknown[] = [];
		const store: Record<string, string> = {};
		globals.localStorage = {
			getItem: (key: string) => store[key] ?? null,
			setItem: (key: string, value: string) => {
				store[key] = value;
			},
		};
		Object.defineProperty(window, "omp", {
			configurable: true,
			value: {
				prefs: {
					get: async () => "en",
					set: async (...args: unknown[]) => {
						writes.push(args);
					},
					onLanguageChanged: (callback: (language: LanguagePreference) => void) => {
						receive = callback;
						return () => {
							unsubscribed = true;
						};
					},
				},
			},
		});
		try {
			await mountSwitcher();
			await act(async () => {
				receive?.("ru");
			});
			expect(document.querySelector("button")?.textContent).toContain("RU");
			expect(store["omp.lang"]).toBe("ru");
			expect(document.documentElement.lang).toBe("ru");
			await act(async () => receive?.("auto"));
			expect(document.querySelector("button")?.textContent).toContain("EN");
			expect(store["omp.lang"]).toBe("auto");
			expect(writes).toEqual([]);
			await act(async () => root?.unmount());
			root = undefined;
			expect(unsubscribed).toBe(true);
		} finally {
			delete (window as unknown as { omp?: unknown }).omp;
			delete globals.localStorage;
		}
	});
	it("offers every language and selects Russian and Chinese explicitly", async () => {
		await mountSwitcher();
		const button = document.querySelector("button") as unknown as TestElement;
		expect(button.textContent).toContain("EN");

		await act(async () => {
			button.dispatchEvent(new Event("click", { bubbles: true, cancelable: true }));
		});
		await flush();
		const choices = [...document.querySelectorAll('[role="menuitem"]')];
		expect(choices.map(choice => choice.textContent)).toEqual([
			"Auto-detect",
			...LANGUAGES.map(language => language.name),
		]);
		expect(choices[0].querySelector("svg.lucide-check")).not.toBeNull();
		expect(choices.slice(1).every(choice => !choice.querySelector("svg.lucide-check"))).toBe(true);
		await act(async () => {
			choices[2].dispatchEvent(new Event("click", { bubbles: true }));
		});
		expect(button.textContent).toContain("RU");
		expect(document.documentElement.lang).toBe("ru");
		expect(document.querySelector('[role="menu"]')).toBeNull();

		await act(async () => {
			button.dispatchEvent(new Event("click", { bubbles: true, cancelable: true }));
		});
		await flush();
		await act(async () => {
			document.querySelectorAll('[role="menuitem"]')[3].dispatchEvent(new Event("click", { bubbles: true }));
		});
		expect(button.textContent).toContain("中文");
	});

	it.each([
		["zh", "中文"],
		["ru", "RU"],
		["th", "TH"],
		["vi", "VI"],
		["ja", "JA"],
		["ko", "KO"],
		["fr", "FR"],
		["de", "DE"],
		["es", "ES"],
	])("rehydrates the persisted language %s", async (language, label) => {
		// I18nProvider reads the LANG_KEY at mount; install a stub store first.
		const store: Record<string, string> = { "omp.lang": language };
		globals.localStorage = {
			getItem: (key: string) => store[key] ?? null,
			setItem: (key: string, value: string) => {
				store[key] = value;
			},
			removeItem: (key: string) => {
				delete store[key];
			},
		};
		try {
			await mountSwitcher();
			expect(document.querySelector("button")?.textContent).toContain(label);
		} finally {
			delete globals.localStorage;
		}
	});

	it("hydrates a main-process preference without overwriting it from the inferred renderer language", async () => {
		const store: Record<string, string> = { "omp.lang": "vi" };
		const writes: Array<{ key: string; value: unknown }> = [];
		globals.localStorage = {
			getItem: (key: string) => store[key] ?? null,
			setItem: (key: string, value: string) => {
				store[key] = value;
			},
			removeItem: (key: string) => {
				delete store[key];
			},
		};
		const bridgeWindow = window as unknown as {
			omp?: {
				prefs: {
					get: (key: string) => Promise<unknown>;
					set: (key: string, value: unknown) => Promise<void>;
				};
			};
		};
		bridgeWindow.omp = {
			prefs: {
				get: async () => "zh",
				set: async (key, value) => {
					writes.push({ key, value });
				},
			},
		};
		try {
			await mountSwitcher();
			expect(document.querySelector("button")?.textContent).toContain("中文");
			expect(writes).toEqual([]);
		} finally {
			delete bridgeWindow.omp;
			delete globals.localStorage;
		}
	});

	it("preserves an explicit legacy choice when native preferences are unset", async () => {
		const store: Record<string, string> = { "omp.lang": "ru" };
		const writes: unknown[] = [];
		globals.localStorage = {
			getItem: (key: string) => store[key] ?? null,
			setItem: (key: string, value: string) => {
				store[key] = value;
			},
		};
		Object.defineProperty(window, "omp", {
			configurable: true,
			value: {
				initialLanguage: "en",
				prefs: {
					get: async () => undefined,
					set: async (...args: unknown[]) => {
						writes.push(args);
					},
				},
			},
		});
		try {
			await mountSwitcher();
			expect(document.querySelector("button")?.textContent).toContain("RU");
			expect(document.documentElement.lang).toBe("ru");
			expect(store["omp.lang"]).toBe("ru");
			expect(writes).toEqual([["language", "ru"]]);
		} finally {
			Reflect.deleteProperty(window, "omp");
			delete globals.localStorage;
		}
	});

	it.each(["en", "vi"] as const)("renders native %s without persisting an automatic choice", async language => {
		const store: Record<string, string> = {};
		globals.localStorage = {
			getItem: (key: string) => store[key] ?? null,
			setItem: (key: string, value: string) => {
				store[key] = value;
			},
		};
		const writes: Array<{ key: string; value: unknown }> = [];
		const preference = Promise.withResolvers<unknown>();
		const bridgeWindow = window as unknown as {
			omp?: {
				initialLanguage: Language;
				prefs: {
					get: (key: string) => Promise<unknown>;
					set: (key: string, value: unknown) => Promise<void>;
				};
			};
		};
		bridgeWindow.omp = {
			initialLanguage: language,
			prefs: {
				get: () => preference.promise,
				set: async (key, value) => {
					writes.push({ key, value });
				},
			},
		};
		try {
			await mountSwitcher();
			expect(document.querySelector("button")?.textContent).toContain(language === "en" ? "EN" : "VI");
			await act(async () => preference.resolve(undefined));
			expect(store).toEqual({});
			expect(writes).toEqual([]);
			await act(async () => root?.unmount());
			root = undefined;
			bridgeWindow.omp.initialLanguage = "en";
			await mountSwitcher();
			expect(document.querySelector("button")?.textContent).toContain("EN");
			expect(store).toEqual({});
			expect(writes).toEqual([]);
		} finally {
			delete bridgeWindow.omp;
			delete globals.localStorage;
		}
	});

	it("returns to automatic detection and keeps that preference on remount", async () => {
		const store: Record<string, string> = { "omp.lang": "zh" };
		const writes: unknown[] = [];
		globals.localStorage = {
			getItem: (key: string) => store[key] ?? null,
			setItem: (key: string, value: string) => {
				store[key] = value;
			},
		};
		const bridge = {
			initialLanguage: "zh",
			initialLanguagePreference: "zh",
			systemLanguage: "vi",
			prefs: {
				get: async () => store["omp.lang"],
				set: async (...args: unknown[]) => {
					writes.push(args);
				},
			},
		};
		Object.defineProperty(window, "omp", { configurable: true, value: bridge });
		try {
			await mountSwitcher();
			const button = document.querySelector("button") as unknown as TestElement;
			await act(async () => {
				button.dispatchEvent(new Event("click", { bubbles: true }));
			});
			await flush();
			await act(async () => {
				document.querySelectorAll('[role="menuitem"]')[0].dispatchEvent(new Event("click", { bubbles: true }));
			});
			expect(button.textContent).toContain("VI");
			expect(document.documentElement.lang).toBe("vi");
			expect(store["omp.lang"]).toBe("auto");
			expect(writes).toEqual([["language", "auto"]]);
			await act(async () => root?.unmount());
			root = undefined;
			bridge.initialLanguagePreference = "auto";
			bridge.initialLanguage = "vi";
			await mountSwitcher();
			expect(document.querySelector("button")?.textContent).toContain("VI");
			expect(writes).toEqual([["language", "auto"]]);
		} finally {
			Reflect.deleteProperty(window, "omp");
			delete globals.localStorage;
		}
	});

	it("does not migrate stale local language over a saved automatic preference", async () => {
		const store: Record<string, string> = { "omp.lang": "vi" };
		const writes: unknown[] = [];
		globals.localStorage = {
			getItem: (key: string) => store[key] ?? null,
			setItem: (key: string, value: string) => {
				store[key] = value;
			},
		};
		Object.defineProperty(window, "omp", {
			configurable: true,
			value: {
				initialLanguage: "fr",
				initialLanguagePreference: "auto",
				systemLanguage: "fr",
				prefs: {
					get: async () => "auto",
					set: async (...args: unknown[]) => {
						writes.push(args);
					},
				},
			},
		});
		try {
			await mountSwitcher();
			expect(document.documentElement.lang).toBe("fr");
			expect(store["omp.lang"]).toBe("auto");
			expect(writes).toEqual([]);
		} finally {
			Reflect.deleteProperty(window, "omp");
			delete globals.localStorage;
		}
	});
});
