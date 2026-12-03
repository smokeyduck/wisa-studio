import { describe, expect, it } from "vitest";
import { OFFICE_THEME_FILE_LIMIT } from "../../../shared/office-theme-file";
import { officeWidth, roomAtPlot, roomOrigin, walkBetween } from "./office-floor";
import {
	DEFAULT_OFFICE_THEME,
	OFFICE_SHAPE_LIMIT,
	type OfficeTheme,
	readOfficeDesign,
	readOfficeThemeFile,
	sameOfficeTheme,
	writeOfficeThemeFile,
} from "./office-theme";

const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aS1cAAAAASUVORK5CYII=";
const ARTWORK = `data:image/png;base64,${PNG}`;
const CUSTOM: OfficeTheme = {
	lighting: "day",
	layout: { columns: 2, rooms: ["garden", "review", "coordination"] },
	colors: { ground: "#a09869", coordination: "#574037" },
	artwork: ARTWORK,
};

const VECTOR: OfficeTheme = {
	...DEFAULT_OFFICE_THEME,
	name: "Atelier",
	roomNames: { garden: "Palm Court", review: "Gallery" },
	drawing: [
		{ kind: "rect", x: 0, y: 0, width: 1000, height: 1000, fill: "#123456" },
		{ kind: "ellipse", cx: 250, cy: 320, rx: 23, ry: 42, fill: "#fedcba", opacity: 0.25 },
		{ kind: "path", d: "M 64 80 Q 80 120 140 80 Z", fill: "none", stroke: "#44aa77", strokeWidth: 3 },
	],
};

function themeFile(theme: unknown, version = 1) {
	return JSON.stringify({ kind: "wisa-office-theme", version, theme });
}

describe("Office theme files", () => {
	it("preserves a reordered floor plan, custom palette and local image across export and import", () => {
		expect(readOfficeThemeFile(writeOfficeThemeFile(CUSTOM))).toEqual(CUSTOM);
	});

	it("round-trips complete vector designs, including paste from a JSON response", () => {
		const imported = readOfficeDesign(`\`\`\`json\n${JSON.stringify(VECTOR, null, 2)}\n\`\`\``);
		expect(imported).toEqual(VECTOR);
		expect(readOfficeDesign(writeOfficeThemeFile(VECTOR))).toEqual(VECTOR);
		expect(readOfficeThemeFile(writeOfficeThemeFile(VECTOR))).toEqual(VECTOR);
	});

	it("detects changes to the actual drawing and room name for the Apply button", () => {
		const reloaded = readOfficeThemeFile(writeOfficeThemeFile(VECTOR))!;
		expect(sameOfficeTheme(reloaded, VECTOR)).toBe(true);
		expect(sameOfficeTheme(reloaded, { ...VECTOR, drawing: [] })).toBe(false);
		expect(sameOfficeTheme(reloaded, { ...VECTOR, roomNames: { ...VECTOR.roomNames, garden: "Atrium" } })).toBe(
			false,
		);
	});

	it.each([
		{ kind: "image", href: "https://example.com/office.svg" },
		{ kind: "path", d: "M 0 0 L 1 1", style: "fill: red" },
		{ kind: "path", d: "M 0 0 L 1 1", onClick: "alert(1)" },
		{ kind: "path", d: "M 0 0 L 1 1", fill: "url(https://example.com/fill.svg)" },
		{ kind: "path", d: "M 0 0 <script>alert(1)</script>" },
		{ kind: "path", d: "M 100000 0 L 1 1" },
		{ kind: "path", d: "M 0 0 Q 1 1" },
		{ kind: "path", d: "M 0 0 A 7 7 0 2 0 10 10" },
		{ kind: "ellipse", cx: 1, cy: 2, rx: -1, ry: 18 },
	])("rejects unsafe or out-of-bounds drawing entries: %o", shape => {
		expect(readOfficeDesign(JSON.stringify({ ...VECTOR, drawing: [shape] }))).toBeUndefined();
	});

	it("rejects oversized paint stacks and names for unknown room IDs", () => {
		const drawing = Array.from({ length: OFFICE_SHAPE_LIMIT + 1 }, () => VECTOR.drawing?.[0]);
		expect(readOfficeDesign(JSON.stringify({ ...VECTOR, drawing }))).toBeUndefined();
		expect(readOfficeDesign(JSON.stringify({ ...VECTOR, roomNames: { attic: "Observatory" } }))).toBeUndefined();
	});

	it("requires choosing one full-scene art source at a time", () => {
		expect(readOfficeDesign(JSON.stringify({ ...VECTOR, artwork: ARTWORK }))).toBeUndefined();
	});

	it("rejects unsupported versions and keys, repeated rooms and CSS instead of colors", () => {
		expect(readOfficeThemeFile(themeFile(CUSTOM, 2))).toBeUndefined();
		expect(readOfficeThemeFile(themeFile({ ...CUSTOM, visible: true }))).toBeUndefined();
		expect(
			readOfficeThemeFile(themeFile({ ...CUSTOM, layout: { columns: 4, rooms: ["garden", "garden", "review"] } })),
		).toBeUndefined();
		expect(
			readOfficeThemeFile(themeFile({ ...CUSTOM, colors: { ground: "url(https://example.com/image)" } })),
		).toBeUndefined();
	});

	it("rejects oversized JSON even when the document otherwise parses", () => {
		const oversized = `${themeFile(DEFAULT_OFFICE_THEME)}${" ".repeat(OFFICE_THEME_FILE_LIMIT)}`;
		expect(readOfficeThemeFile(oversized)).toBeUndefined();
	});

	it("rejects remote and SVG artwork, oversized PNG dimensions, and animated PNG chunks", () => {
		const bytes = atob(PNG);
		const oversized = `${bytes.slice(0, 16)}\0\0\x10\x01${bytes.slice(20)}`;
		const animated = `${bytes.slice(0, 33)}\0\0\0\x08acTL\0\0\0\x02\0\0\0\0\0\0\0\0${bytes.slice(33)}`;
		for (const artwork of [
			"https://example.com/office.png",
			"data:image/svg+xml,",
			`data:image/png;base64,${btoa(oversized)}`,
			`data:image/png;base64,${btoa(animated)}`,
		]) {
			expect(readOfficeThemeFile(themeFile({ ...CUSTOM, artwork }))).toBeUndefined();
		}
	});
});

it("routes between reordered shared rooms using the aisle between columns", () => {
	const { layout } = CUSTOM;
	const from = { room: 0, position: [114, 183] } as const;
	const to = { room: 2, position: [152, 125] } as const;
	const path = walkBetween(from, to, layout);

	expect([0, 1, 2, 3].map(plot => roomAtPlot(plot, layout))).toEqual([1, 2, 0, 3]);
	expect(roomOrigin(0, layout)).toEqual([36, 412]);
	expect(path[0]).toEqual([150, 595]);
	expect(path.at(-1)).toEqual([540, 253]);
	expect(path.slice(3, 5)).toEqual([
		[358, 663.5],
		[358, 379.5],
	]);
});

it("fits a fourth column without shifting or resizing the existing first room", () => {
	const { layout } = DEFAULT_OFFICE_THEME;
	const wide = { ...layout, columns: 4 } as const;
	expect(roomOrigin(0, wide)).toEqual(roomOrigin(0, layout));
	expect(roomOrigin(3, wide)).toEqual([1092, 128]);
	expect(officeWidth(wide.columns)).toBe(1432);
});
