/** Profile-owned, locally selected media; the URL never accepts arbitrary file paths. */
export interface ConversationWallpaper {
	kind: "image" | "video";
	url: string;
	name: string;
	communityThemeId?: string;
}

export interface WallpaperApi {
	get: () => Promise<ConversationWallpaper | null>;
	/** Cancelling the native picker keeps and returns the existing selection. */
	choose: () => Promise<ConversationWallpaper | null>;
	/** Selects an offline bundled theme by its exact catalog ID, never a renderer-supplied path. */
	selectCommunity: (id: string) => Promise<ConversationWallpaper | null>;
	clear: () => Promise<void>;
	onChanged: (callback: (wallpaper: ConversationWallpaper | null) => void) => () => void;
}
