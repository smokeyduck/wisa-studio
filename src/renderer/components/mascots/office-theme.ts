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
export const OFFICE_ROOM_KINDS = [...SHARED_ROOMS, "team"] as const;
export type OfficeRoomKind = (typeof OFFICE_ROOM_KINDS)[number];

interface OfficePaint {
	fill?: string;
	stroke?: string;
	strokeWidth?: number;
	opacity?: number;
}

export type OfficeShape = OfficePaint &
	(
		| { kind: "rect"; x: number; y: number; width: number; height: number; rx?: number }
		| { kind: "ellipse"; cx: number; cy: number; rx: number; ry: number }
		| { kind: "path"; d: string }
	);

export interface OfficeTheme {
	lighting: RoomLighting;
	layout: OfficeLayout;
	colors: Partial<Record<OfficeSurface, string>>;
	artwork?: string;
	name?: string;
	roomNames?: Partial<Record<OfficeRoomKind, string>>;
	drawing?: readonly OfficeShape[];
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
export const OFFICE_DRAWING_SIZE = 1000;
export const OFFICE_SHAPE_LIMIT = 256;
export const OFFICE_PATH_LIMIT = 2048;
export const OFFICE_COORDINATE_LIMIT = 10 * OFFICE_DRAWING_SIZE;
export const OFFICE_LABEL_LIMIT = 80;
const HEX_COLOR = /^#[\da-f]{6}$/i;
const PAINT_KEYS = ["fill", "stroke", "strokeWidth", "opacity"] as const;
const THEME_KEYS = ["lighting", "layout", "colors", "artwork", "name", "roomNames", "drawing"] as const;
const GEOMETRY_KEYS = {
	rect: ["x", "y", "width", "height", "rx"],
	ellipse: ["cx", "cy", "rx", "ry"],
	path: ["d"],
} as const;
const PATH_ARGS: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

function record(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sharedRoom(value: unknown): value is SharedRoom {
	return SHARED_ROOMS.some(room => room === value);
}

function officeSurface(value: string): value is OfficeSurface {
	return OFFICE_SURFACES.some(surface => surface === value);
}

function label(value: unknown): string | undefined {
	if (typeof value !== "string" || value.length > OFFICE_LABEL_LIMIT || /[\x00-\x1f\x7f]/.test(value)) return;
	return value.trim() || undefined;
}

function paintColor(value: unknown): value is string {
	return typeof value === "string" && (value === "none" || HEX_COLOR.test(value));
}

function between(value: unknown, min: number, max: number): value is number {
	return typeof value === "number" && value >= min && value <= max;
}

function coordinate(value: unknown): value is number {
	return between(value, -OFFICE_COORDINATE_LIMIT, OFFICE_COORDINATE_LIMIT);
}

function size(value: unknown): value is number {
	return between(value, 0, OFFICE_COORDINATE_LIMIT);
}

function shapeKeys(value: Record<string, unknown>, geometry: readonly string[]): boolean {
	return Object.keys(value).every(
		key => key === "kind" || geometry.includes(key) || PAINT_KEYS.some(paint => paint === key),
	);
}

function isOfficePath(path: string): boolean {
	if (path.length > OFFICE_PATH_LIMIT || !/^[Mm]/.test(path)) return false;
	let command = "";
	let arity = 0;
	let fields = 0;
	let end = 0;
	let previousNumber = false;
	for (const match of path.matchAll(/[MLHVCSQTAZmlhvcsqtaz]|[+-]?(?:\d+\.?\d*|\.\d+)/g)) {
		const [token] = match;
		const numeric = !/^[a-z]/i.test(token);
		const gap = path.slice(end, match.index);
		if (!(numeric && previousNumber ? /^\s*,?\s*$/ : /^\s*$/).test(gap)) return false;
		end = match.index + token.length;
		previousNumber = numeric;
		if (!numeric) {
			if (fields < arity || (arity && fields % arity !== 0)) return false;
			command = token.toUpperCase();
			arity = PATH_ARGS[command];
			fields = 0;
			continue;
		}
		const value = Number(token);
		if (!arity || !coordinate(value)) return false;
		if (command === "A") {
			const arg = fields % arity;
			if ((arg < 2 && value < 0) || ((arg === 3 || arg === 4) && token !== "0" && token !== "1")) return false;
		}
		fields++;
	}
	return fields >= arity && (!arity || fields % arity === 0) && /^\s*$/.test(path.slice(end));
}

function readShape(value: unknown): OfficeShape | undefined {
	if (!record(value) || !Object.hasOwn(value, "kind")) return;
	const paint: OfficePaint = {};
	for (const key of ["fill", "stroke"] as const) {
		if (!Object.hasOwn(value, key)) continue;
		const color = value[key];
		if (!paintColor(color)) return;
		paint[key] = color.toLowerCase();
	}
	if (Object.hasOwn(value, "strokeWidth")) {
		if (!size(value.strokeWidth)) return;
		paint.strokeWidth = value.strokeWidth;
	}
	if (Object.hasOwn(value, "opacity")) {
		if (!between(value.opacity, 0, 1)) return;
		paint.opacity = value.opacity;
	}
	switch (value.kind) {
		case "rect": {
			const { x, y, width, height, rx } = value;
			if (!shapeKeys(value, GEOMETRY_KEYS.rect)) return;
			if (!coordinate(x) || !coordinate(y) || !size(width) || !size(height)) return;
			if (Object.hasOwn(value, "rx") && !size(rx)) return;
			return { kind: "rect", x, y, width, height, ...(typeof rx === "number" ? { rx } : {}), ...paint };
		}
		case "ellipse": {
			const { cx, cy, rx, ry } = value;
			if (!shapeKeys(value, GEOMETRY_KEYS.ellipse) || !coordinate(cx) || !coordinate(cy) || !size(rx) || !size(ry))
				return;
			return { kind: "ellipse", cx, cy, rx, ry, ...paint };
		}
		case "path": {
			const { d } = value;
			if (!shapeKeys(value, GEOMETRY_KEYS.path) || typeof d !== "string" || !isOfficePath(d)) return;
			return { kind: "path", d: d.replace(/\s+/g, " ").trimEnd(), ...paint };
		}
	}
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
		Object.keys(value).some(key => !THEME_KEYS.some(field => field === key))
	) {
		return;
	}
	const { lighting, layout, colors, artwork, name, roomNames, drawing } = value;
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
		if (!officeSurface(key) || typeof color !== "string" || !HEX_COLOR.test(color)) return;
		surfaces[key] = color.toLowerCase();
	}
	const theme: OfficeTheme = { lighting, layout: { columns, rooms: [first, second, third] }, colors: surfaces };
	if (Object.hasOwn(value, "artwork")) {
		if (!isOfficeArtwork(artwork)) return;
		theme.artwork = artwork;
	}
	if (Object.hasOwn(value, "name")) {
		const title = label(name);
		if (!title) return;
		theme.name = title;
	}
	if (Object.hasOwn(value, "roomNames")) {
		if (!record(roomNames)) return;
		const names: NonNullable<OfficeTheme["roomNames"]> = {};
		for (const [key, value] of Object.entries(roomNames)) {
			const kind = OFFICE_ROOM_KINDS.find(kind => kind === key);
			const title = label(value);
			if (!kind || !title) return;
			names[kind] = title;
		}
		if (Object.keys(names).length) theme.roomNames = names;
	}
	if (Object.hasOwn(value, "drawing")) {
		if (theme.artwork || !Array.isArray(drawing) || drawing.length > OFFICE_SHAPE_LIMIT) return;
		const shapes: OfficeShape[] = [];
		for (const shape of drawing) {
			const validated = readShape(shape);
			if (!validated) return;
			shapes.push(validated);
		}
		theme.drawing = shapes;
	}
	return theme;
}

function parseOfficeThemeText(text: string): unknown {
	if (
		text.length > OFFICE_THEME_FILE_LIMIT ||
		(text.length * 3 > OFFICE_THEME_FILE_LIMIT && new TextEncoder().encode(text).byteLength > OFFICE_THEME_FILE_LIMIT)
	) {
		return;
	}
	try {
		return JSON.parse(text) as unknown;
	} catch {
		return undefined;
	}
}

function readOfficeThemeDocument(data: unknown): OfficeTheme | undefined {
	if (
		!record(data) ||
		Object.keys(data).length !== 3 ||
		!Object.hasOwn(data, "theme") ||
		data.kind !== THEME_KIND ||
		data.version !== THEME_VERSION
	) {
		return;
	}
	return readOfficeTheme(data.theme);
}

export function readOfficeThemeFile(text: string): OfficeTheme | undefined {
	return readOfficeThemeDocument(parseOfficeThemeText(text));
}

export function readOfficeDesign(text: string): OfficeTheme | undefined {
	if (text.length > OFFICE_THEME_FILE_LIMIT) return;
	const json = /^```(?:json)?[^\S\r\n]*\r?\n([\s\S]*?)\r?\n```$/i.exec(text.trim())?.[1] ?? text;
	const data = parseOfficeThemeText(json);
	return record(data) && Object.hasOwn(data, "kind") ? readOfficeThemeDocument(data) : readOfficeTheme(data);
}

export function writeOfficeThemeFile(theme: OfficeTheme): string {
	return `${JSON.stringify({ kind: THEME_KIND, version: THEME_VERSION, theme }, null, "\t")}\n`;
}

function sameDrawing(a: OfficeTheme["drawing"], b: OfficeTheme["drawing"]): boolean {
	if (a === b) return true;
	if (!a || !b || a.length !== b.length) return false;
	return a.every((shape, index) => {
		const other = b[index];
		if (shape.kind !== other.kind || PAINT_KEYS.some(key => shape[key] !== other[key])) return false;
		if (shape.kind === "rect") {
			return other.kind === "rect" && GEOMETRY_KEYS.rect.every(key => shape[key] === other[key]);
		}
		if (shape.kind === "ellipse") {
			return other.kind === "ellipse" && GEOMETRY_KEYS.ellipse.every(key => shape[key] === other[key]);
		}
		return other.kind === "path" && shape.d === other.d;
	});
}

export function sameOfficeTheme(a: OfficeTheme, b: OfficeTheme): boolean {
	return (
		a.lighting === b.lighting &&
		a.layout.columns === b.layout.columns &&
		a.layout.rooms.every((room, index) => room === b.layout.rooms[index]) &&
		a.artwork === b.artwork &&
		a.name === b.name &&
		OFFICE_ROOM_KINDS.every(kind => a.roomNames?.[kind] === b.roomNames?.[kind]) &&
		sameDrawing(a.drawing, b.drawing) &&
		OFFICE_SURFACES.every(surface => a.colors[surface] === b.colors[surface])
	);
}
