export const WELCOME_MODES = ["code", "work", "chat"] as const;
export const WELCOME_SCENES = ["constellation", "blueprint", "folio"] as const;
const CHAT_SCENES = ["constellation"] as const;

export type WelcomeMode = (typeof WELCOME_MODES)[number];
export type WelcomeScene = (typeof WELCOME_SCENES)[number];
export type WelcomeCopyId = `${WelcomeMode}.${WelcomeScene}`;
export interface WelcomeCopy {
	title: string;
	subtitle: string;
}
export interface WelcomePreferences {
	enabled: boolean;
	copies: Partial<Record<WelcomeCopyId, Partial<WelcomeCopy>>>;
}

export function welcomeScenes(mode: WelcomeMode): readonly WelcomeScene[] {
	return mode === "chat" ? CHAT_SCENES : WELCOME_SCENES;
}

export function readWelcomePreferences(raw: unknown): WelcomePreferences {
	const preferences: WelcomePreferences = { enabled: true, copies: {} };
	if (!raw || typeof raw !== "object") return preferences;
	const value = raw as Record<string, unknown>;
	if (typeof value.enabled === "boolean") preferences.enabled = value.enabled;
	if (!value.copies || typeof value.copies !== "object") return preferences;
	const copies = value.copies as Record<string, unknown>;
	for (const mode of WELCOME_MODES) {
		for (const scene of welcomeScenes(mode)) {
			const id: WelcomeCopyId = `${mode}.${scene}`;
			const entry = copies[id];
			if (!entry || typeof entry !== "object") continue;
			const copy = entry as Record<string, unknown>;
			const parsed: Partial<WelcomeCopy> = {};
			if (typeof copy.title === "string") parsed.title = copy.title;
			if (typeof copy.subtitle === "string") parsed.subtitle = copy.subtitle;
			preferences.copies[id] = parsed;
		}
	}
	return preferences;
}

export function welcomeCopy(
	mode: WelcomeMode,
	scene: WelcomeScene,
	t: (key: string) => string,
	preferences: WelcomePreferences,
): WelcomeCopy {
	const suffix = scene === "constellation" ? (mode === "code" ? "" : `.${mode}`) : `.${mode}.${scene}`;
	const custom = preferences.copies[`${mode}.${scene}`];
	return {
		title: custom?.title ?? t(`chat.empty.title${suffix}`),
		subtitle: custom?.subtitle ?? t(`chat.empty.subtitle${suffix}`),
	};
}
