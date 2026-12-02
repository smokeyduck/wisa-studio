import { OFFICE_THEME_FILE_LIMIT } from "../../../shared/office-theme-file";
import type { RoomLighting } from "./catalog";

export const SHARED_ROOMS = ["coordination", "garden", "review"] as const;
export type SharedRoom = (typeof SHARED_ROOMS)[number];
export const OFFICE_COLUMNS = [2, 3, 4] as const;
export interface OfficeLayout {
	columns: (typeof OFFICE_COLUMNS)[number];
	rooms: readonly [SharedRoom, SharedRoom, SharedRoom];
}

export const OFFICE_SURFACES = ["ground", "corridor", ...SHARED_ROOMS, "team", "wall", "wood", "water"] as const;
export type OfficeSurface = (typeof OFFICE_SURFACES)[number];
export interface OfficeTheme {
	lighting: RoomLighting;
	layout: OfficeLayout;
	colors: Partial<Record<OfficeSurface, string>>;
	artwork?: string;
}

export const DEFAULT_OFFICE_THEME: OfficeTheme = {
	lighting: "night",
	layout: { columns: 3, rooms: SHARED_ROOMS },
	colors: {},
};

export const OFFICE_PALETTES: Record<RoomLighting, Record<OfficeSurface, string>> = {
	day: {
		ground: "#d4dcc1",
		corridor: "#c2c9b5",
		coordination: "#dfc8a4",
		garden: "#b7c79e",
		review: "#bccfce",
		team: "#ccd6c6",
		wall: "#a2b4a7",
		wood: "#c29669",
		water: "#a6c8cb",
	},
	night: {
		ground: "#263831",
		corridor: "#485755",
		coordination: "#685846",
		garden: "#556b54",
		review: "#59686b",
		team: "#59605e",
		wall: "#617675",
		wood: "#a6825e",
		water: "#2f545a",
	},
};

export const OFFICE_ARTWORK_LIMIT = 1024 * 1024;
const ARTWORK_EDGE_LIMIT = 4096;
const PNG_PREFIX = "data:image/png;base64,";
const THEME_KIND = "wisa-office-theme";
const THEME_VERSION = 1;

function record(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sharedRoom(value: unknown): value is SharedRoom {
	return SHARED_ROOMS.some(room => room === value);
}

function officeSurface(value: string): value is OfficeSurface {
	return OFFICE_SURFACES.some(surface => surface === value);
}

function pngInteger(bytes: string, offset: number): number {
	return (
		bytes.charCodeAt(offset) * 0x1000000 +
		bytes.charCodeAt(offset + 1) * 0x10000 +
		bytes.charCodeAt(offset + 2) * 0x100 +
		bytes.charCodeAt(offset + 3)
	);
}

export function isOfficeArtwork(value: unknown): value is string {
	if (typeof value !== "string" || !value.startsWith(PNG_PREFIX)) return false;
	const encoded = value.slice(PNG_PREFIX.length);
	if (encoded.length % 4 || encoded.length > Math.ceil(OFFICE_ARTWORK_LIMIT / 3) * 4) return false;
	if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded) || encoded.length < 60) return false;
	const padding = encoded.endsWith("==") ? 2 : encoded.endsWith("=") ? 1 : 0;
	if ((encoded.length / 4) * 3 - padding > OFFICE_ARTWORK_LIMIT) return false;
	const bytes = atob(encoded);
	if (!bytes.startsWith("\x89PNG\r\n\x1a\n\0\0\0\x0dIHDR")) return false;
	const width = pngInteger(bytes, 16);
	const height = pngInteger(bytes, 20);
	if (!width || width > ARTWORK_EDGE_LIMIT || !height || height > ARTWORK_EDGE_LIMIT) return false;
	// Keep artwork still, including when an animated PNG is disguised as a static one.
	let pixels = false;
	for (let offset = 33; offset + 12 <= bytes.length; ) {
		const length = pngInteger(bytes, offset);
		const kind = bytes.slice(offset + 4, offset + 8);
		const next = offset + 12 + length;
		if (next > bytes.length || kind === "acTL" || kind === "fcTL" || kind === "fdAT") return false;
		if (kind === "IDAT") pixels = true;
		if (kind === "IEND") return pixels && length === 0 && next === bytes.length;
		offset = next;
	}
	return false;
}

export function readOfficeTheme(value: unknown): OfficeTheme | undefined {
	if (!record(value)) return;
	if (
		!Object.hasOwn(value, "lighting") ||
		!Object.hasOwn(value, "layout") ||
		!Object.hasOwn(value, "colors") ||
		Object.keys(value).some(key => key !== "lighting" && key !== "layout" && key !== "colors" && key !== "artwork")
	) {
		return;
	}
	const { lighting, layout, colors, artwork } = value;
	if (lighting !== "day" && lighting !== "night") return;
	if (
		!record(layout) ||
		Object.keys(layout).length !== 2 ||
		!Object.hasOwn(layout, "columns") ||
		!Object.hasOwn(layout, "rooms")
	) {
		return;
	}
	const { columns, rooms } = layout;
	if (columns !== 2 && columns !== 3 && columns !== 4) return;
	if (!Array.isArray(rooms) || rooms.length !== SHARED_ROOMS.length) return;
	const [first, second, third] = rooms;
	if (!sharedRoom(first) || !sharedRoom(second) || !sharedRoom(third) || new Set(rooms).size !== SHARED_ROOMS.length)
		return;
	if (!record(colors)) return;
	const surfaces: OfficeTheme["colors"] = {};
	for (const [key, color] of Object.entries(colors)) {
		if (!officeSurface(key) || typeof color !== "string" || !/^#[\da-f]{6}$/i.test(color)) return;
		surfaces[key] = color.toLowerCase();
	}
	const theme: OfficeTheme = { lighting, layout: { columns, rooms: [first, second, third] }, colors: surfaces };
	if (Object.hasOwn(value, "artwork")) {
		if (!isOfficeArtwork(artwork)) return;
		theme.artwork = artwork;
	}
	return theme;
}

export function readOfficeThemeFile(text: string): OfficeTheme | undefined {
	if (
		text.length > OFFICE_THEME_FILE_LIMIT ||
		(text.length * 3 > OFFICE_THEME_FILE_LIMIT && new TextEncoder().encode(text).byteLength > OFFICE_THEME_FILE_LIMIT)
	) {
		return;
	}
	let data: unknown;
	try {
		data = JSON.parse(text);
	} catch {
		return;
	}
	if (!record(data) || Object.keys(data).length !== 3 || data.kind !== THEME_KIND || data.version !== THEME_VERSION)
		return;
	return readOfficeTheme(data.theme);
}

export function writeOfficeThemeFile(theme: OfficeTheme): string {
	return `${JSON.stringify({ kind: THEME_KIND, version: THEME_VERSION, theme }, null, "\t")}\n`;
}

export function sameOfficeTheme(a: OfficeTheme, b: OfficeTheme): boolean {
	return (
		a.lighting === b.lighting &&
		a.layout.columns === b.layout.columns &&
		a.layout.rooms.every((room, index) => room === b.layout.rooms[index]) &&
		a.artwork === b.artwork &&
		OFFICE_SURFACES.every(surface => a.colors[surface] === b.colors[surface])
	);
}
