import { describe, expect, it } from "vitest";
import { readWelcomePreferences, WELCOME_MODES, welcomeCopy, welcomeScenes } from "./welcome";

const t = (key: string) => `translated:${key}`;

describe("saved welcome content", () => {
	it("restores each supported mode and scene while keeping blank text distinct from the translated default", () => {
		for (const mode of WELCOME_MODES) {
			for (const scene of welcomeScenes(mode)) {
				const preferences = readWelcomePreferences({
					enabled: false,
					copies: { [`${mode}.${scene}`]: { title: "My greeting", subtitle: "" } },
				});
				expect(preferences.enabled).toBe(false);
				expect(welcomeCopy(mode, scene, t, preferences)).toEqual({ title: "My greeting", subtitle: "" });
			}
		}
	});

	it("uses translated defaults for missing or malformed fields without losing valid saved content", () => {
		const preferences = readWelcomePreferences({
			enabled: "false",
			copies: {
				"code.constellation": { title: 42, subtitle: "Saved description" },
				"work.blueprint": null,
			},
		});
		expect(preferences.enabled).toBe(true);
		expect(welcomeCopy("code", "constellation", t, preferences)).toEqual({
			title: "translated:chat.empty.title",
			subtitle: "Saved description",
		});
		expect(welcomeCopy("work", "blueprint", t, preferences)).toEqual({
			title: "translated:chat.empty.title.work.blueprint",
			subtitle: "translated:chat.empty.subtitle.work.blueprint",
		});
		expect(welcomeCopy("chat", "constellation", t, readWelcomePreferences(undefined))).toEqual({
			title: "translated:chat.empty.title.chat",
			subtitle: "translated:chat.empty.subtitle.chat",
		});
	});
});
