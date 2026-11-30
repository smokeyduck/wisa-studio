export const BROWSER_CHANNELS = {
	get: "wisa-browser:get",
	command: "wisa-browser:command",
	changed: "wisa-browser:changed",
} as const;

export type BrowserEngine = "browseros";
export interface BrowserState {
	status: "missing" | "installing" | "ready" | "starting" | "connected" | "paused" | "error";
	installed: boolean;
	engine: BrowserEngine | null;
	version: string | null;
	error: string | null;
	endpoint: string;
}

export type BrowserCommand = { action: "install" | "open" | "pause" | "resume" };

export interface BrowserApi {
	getState(): Promise<BrowserState>;
	command(command: BrowserCommand): Promise<BrowserState>;
	onChanged(callback: (state: BrowserState) => void): () => void;
}

export type BrowserContent = { type: "text"; text: string } | { type: "image"; data: string; mimeType: string };
