import type { MascotPose } from "./MascotSprite";
import { type OfficeLayout, SHARED_ROOMS, type SharedRoom } from "./office-theme";

export const ROOM_WIDTH = 304;
export const ROOM_DEPTH = 228;
const ROW_DEPTH = 284;
const FIRST_ROW = 128;
const COLUMN_STEP = 352;
const AISLE = 47;

export const DESKS = [
	[60, 54],
	[244, 54],
	[60, 110],
	[244, 110],
	[60, 166],
	[244, 166],
] as const;

export type RoomKind = SharedRoom | "team";
export type Point = readonly [x: number, y: number];
export interface Place {
	room: number;
	position: Point;
}

export function roomKind(index: number): RoomKind {
	return SHARED_ROOMS[index] ?? "team";
}

export function officeWidth(columns: OfficeLayout["columns"]) {
	return 24 + columns * COLUMN_STEP;
}

/** The first three room indices are semantic IDs; plots are physical grid slots. */
export function roomAtPlot(plot: number, layout: OfficeLayout): number {
	return plot < SHARED_ROOMS.length ? SHARED_ROOMS.indexOf(layout.rooms[plot]) : plot;
}

export function roomOrigin(room: number, layout: OfficeLayout): Point {
	const { columns, rooms } = layout;
	const plot = room < SHARED_ROOMS.length ? rooms.indexOf(SHARED_ROOMS[room]) : room;
	return [36 + (plot % columns) * COLUMN_STEP, FIRST_ROW + Math.floor(plot / columns) * ROW_DEPTH];
}

export function floorPlots(rooms: number, columns: OfficeLayout["columns"]) {
	return Math.max(2, Math.ceil(rooms / columns)) * columns;
}

export function floorHeight(rooms: number, columns: OfficeLayout["columns"]) {
	return FIRST_ROW + (floorPlots(rooms, columns) / columns) * ROW_DEPTH + 92;
}

export function deskPosition(slot: number, pose: Exclude<MascotPose, "still">): Point {
	const [x, y] = DESKS[slot];
	const side = x < ROOM_WIDTH / 2 ? 1 : -1;
	if (pose === "done") return [x + side * 53, 93 + Math.floor(slot / 2) * 53];
	return [x + side * 45, y + (pose === "waiting" ? 32 : 17)];
}

export function onFloor({ room, position }: Place, layout: OfficeLayout): Point {
	const [x, y] = roomOrigin(room, layout);
	return [x + position[0], y + position[1]];
}

function hall(room: number, layout: OfficeLayout): Point {
	const [x, y] = roomOrigin(room, layout);
	return [x + ROOM_WIDTH / 2, y + ROOM_DEPTH + AISLE / 2];
}

export function walkBetween(from: Place, to: Place, layout: OfficeLayout): Point[] {
	const start = onFloor(from, layout);
	const end = onFloor(to, layout);
	const [fromDoor, fromHall] = hall(from.room, layout);
	const [toDoor, toHall] = hall(to.room, layout);
	if (from.room === to.room) {
		if (start[0] === end[0]) return [start, end];
		return [start, [fromDoor, start[1]], [toDoor, end[1]], end];
	}
	const path: Point[] = [start, [fromDoor, start[1]], [fromDoor, fromHall]];
	if (fromHall !== toHall) {
		const spine = 358 + (Math.floor(layout.columns / 2) - 1) * COLUMN_STEP;
		path.push([spine, fromHall], [spine, toHall]);
	}
	path.push([toDoor, toHall], [toDoor, end[1]], end);
	return path;
}
