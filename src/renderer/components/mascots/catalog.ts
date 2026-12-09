export type RoomLighting = "day" | "night";

export const BUILTIN_MASCOTS = [
	{ id: "wisa", label: "WISA" },
	{ id: "openai", label: "ChatGPT" },
	{ id: "deepseek", label: "DeepSeek" },
	{ id: "anthropic", label: "Claude" },
	{ id: "google", label: "Gemini" },
	{ id: "qwen", label: "Qwen" },
	{ id: "xai", label: "Grok" },
	{ id: "moonshot", label: "Kimi" },
] as const;
