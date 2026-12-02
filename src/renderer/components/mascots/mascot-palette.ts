import type { BUILTIN_MASCOTS } from "./catalog";

type Palette = { shell: string; accent: string };
type BuiltinId = (typeof BUILTIN_MASCOTS)[number]["id"];

const palettes: Record<BuiltinId, Palette> = {
	wisa: { shell: "#e4b989", accent: "#b1754e" },
	openai: { shell: "#c9d7c5", accent: "#687b69" },
	deepseek: { shell: "#c5d7df", accent: "#637d8d" },
	anthropic: { shell: "#e2b6a2", accent: "#9f6653" },
	google: { shell: "#d7d0ad", accent: "#8b8158" },
	qwen: { shell: "#d6cbe1", accent: "#847591" },
	xai: { shell: "#cad0cc", accent: "#67716f" },
	moonshot: { shell: "#e1c6ce", accent: "#966d7c" },
};

export function mascotPalette(id: string): Palette {
	return Object.hasOwn(palettes, id) ? palettes[id as BuiltinId] : palettes.wisa;
}
