import { ClipboardCheck, FileText, FolderClosed } from "lucide-react";
import { type CSSProperties, memo, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useT } from "../../lib/i18n";
import { type MascotPose, MascotSprite } from "./MascotSprite";
import { OfficeIllustration } from "./OfficeIllustration";
import {
	DESKS,
	deskPosition,
	floorHeight,
	officeWidth,
	onFloor,
	type Place,
	type Point,
	ROOM_DEPTH,
	ROOM_WIDTH,
	roomAtPlot,
	roomKind,
	roomOrigin,
	walkBetween,
} from "./office-floor";
import {
	OFFICE_DRAWING_SIZE,
	OFFICE_PALETTES,
	OFFICE_SURFACES,
	type OfficeLayout,
	type OfficeShape,
	type OfficeTheme,
} from "./office-theme";
import "./RoomScene.css";

export interface OfficeActor {
	id: string;
	name: string;
	mascotId: string;
	image?: string;
	model?: string;
	maker?: string;
	pose: Exclude<MascotPose, "still">;
	statusKey: string;
	task?: string;
	assignment?: string;
	spawnedAt?: number;
}

export interface OfficeRoom {
	id: string;
	name: string;
	actors: readonly OfficeActor[];
}

const DISPATCH: Place = { room: 0, position: [114, 183] };

interface Route {
	animation: Animation;
	stops: readonly { point: Point; offset: number }[];
}

const DELIVERY: Point = [152, 196];

function translate([x, y]: Point, width: number) {
	return `translate(${(x / width) * 100}cqw, ${(y / width) * 100}cqw)`;
}

function samePoint(a: Point, b: Point) {
	return a[0] === b[0] && a[1] === b[1];
}

function walk(node: HTMLElement, path: readonly Point[], width: number): Route | undefined {
	let distance = 0;
	const stops = [{ point: path[0], offset: 0 }];
	for (let index = 1; index < path.length; index++) {
		const [x, y] = path[index];
		const [previousX, previousY] = path[index - 1];
		const step = Math.abs(x - previousX) + Math.abs(y - previousY);
		if (step === 0) continue;
		distance += step;
		stops.push({ point: path[index], offset: distance });
	}
	if (!distance) return;
	for (const stop of stops) stop.offset /= distance;
	const animation = node.animate(
		stops.map(({ point, offset }) => ({ transform: translate(point, width), offset })),
		{ duration: Math.max(300, Math.min(3000, distance * 2.3)), fill: "backwards" },
	);
	return { animation, stops };
}

function remainingWalk(route?: Route): Point[] {
	const progress = route?.animation.effect?.getComputedTiming().progress;
	if (!route || progress == null) return [];
	const index = route.stops.findIndex(stop => stop.offset > progress);
	if (index < 1) return [];
	const a = route.stops[index - 1];
	const b = route.stops[index];
	const ratio = (progress - a.offset) / (b.offset - a.offset);
	const [x, y] = a.point;
	return [
		[x + (b.point[0] - x) * ratio, y + (b.point[1] - y) * ratio],
		...route.stops.slice(index).map(stop => stop.point),
	];
}

function mainPlace(actor: OfficeActor, tool: string | undefined): Place {
	if (actor.pose === "waiting") return { room: 2, position: [152, 125] };
	if (actor.pose === "idle" || actor.pose === "done") return { room: 1, position: [152, 159] };
	if (tool === "task") return DISPATCH;
	return { room: 0, position: tool ? [196, 91] : [107, 91] };
}

function OfficeTraveller({
	actor,
	place,
	layout,
	width,
	motion,
	arrival,
	pressed,
	lead,
	paper,
	disabled,
	onSelect,
}: {
	actor: OfficeActor;
	place: Place;
	layout: OfficeLayout;
	width: number;
	motion: boolean;
	arrival?: boolean;
	pressed: boolean;
	lead?: boolean;
	paper?: "approval" | "assignment" | "result";
	disabled?: boolean;
	onSelect?(id: string): void;
}) {
	const t = useT();
	const anchor = useRef<HTMLDivElement>(null);
	const last = useRef<{
		place: Place;
		layout: OfficeLayout;
		assignment?: string;
		paper?: typeof paper;
		route?: Route;
	}>(undefined);
	const {
		room,
		position: [x, y],
	} = place;
	const { assignment } = actor;
	useLayoutEffect(() => {
		const node = anchor.current;
		if (!node) return;
		const target: Place = { room, position: [x, y] };
		const previous = last.current;
		const layoutChanged =
			previous &&
			(previous.layout.columns !== layout.columns ||
				previous.layout.rooms.some((room, index) => room !== layout.rooms[index]));
		const source = previous?.place ?? (arrival ? DISPATCH : target);
		const media = window.matchMedia("(prefers-reduced-motion: reduce)");
		const reassign =
			paper === "assignment" && !!previous?.assignment && !!assignment && assignment !== previous.assignment;
		const moved = source.room !== room || !samePoint(source.position, target.position);
		const deliver = previous?.paper === "assignment" && paper === "result";
		if (
			previous &&
			!layoutChanged &&
			motion &&
			!media.matches &&
			!moved &&
			!reassign &&
			!deliver &&
			assignment === previous.assignment
		) {
			previous.paper = paper;
			return;
		}
		const remaining = motion && !media.matches && !layoutChanged ? remainingWalk(previous?.route) : [];
		previous?.route?.animation.cancel();
		delete node.dataset.walking;
		last.current = { place: target, layout, assignment, paper };
		if (!motion || media.matches || layoutChanged || (!moved && !reassign && !deliver)) return;
		const waypoint = reassign ? DISPATCH : deliver ? { room, position: DELIVERY } : undefined;
		const path = waypoint
			? [...walkBetween(source, waypoint, layout), ...walkBetween(waypoint, target, layout)]
			: walkBetween(source, target, layout);
		if (remaining.length) path.unshift(...remaining);
		const route = walk(node, path, width);
		last.current.route = route;
		if (!route) return;
		node.dataset.walking = "true";
		const settle = () => {
			media.removeEventListener("change", onMotionPreference);
			if (last.current?.route !== route) return;
			delete node.dataset.walking;
			last.current.route = undefined;
		};
		const onMotionPreference = () => {
			if (media.matches) route.animation.cancel();
		};
		media.addEventListener("change", onMotionPreference);
		route.animation.onfinish = settle;
		route.animation.oncancel = settle;
	}, [room, x, y, layout, width, assignment, arrival, motion, paper]);
	useLayoutEffect(() => () => last.current?.route?.animation.cancel(), []);

	const label = [actor.name, actor.model, actor.maker, t(actor.statusKey), actor.task].filter(Boolean).join(" — ");
	const Paper = paper === "approval" ? ClipboardCheck : paper === "result" ? FolderClosed : FileText;
	const Station = onSelect ? "button" : "div";
	return (
		<div
			className="wisa-office-traveller"
			ref={anchor}
			style={{ transform: translate(onFloor(place, layout), width) }}
		>
			<Station
				type={onSelect ? "button" : undefined}
				className="wisa-office-station"
				data-pose={actor.pose}
				data-lead={lead || undefined}
				data-paper={paper}
				aria-hidden={!onSelect || undefined}
				aria-label={onSelect ? label : undefined}
				aria-pressed={onSelect ? pressed : undefined}
				title={onSelect ? label : undefined}
				disabled={onSelect ? disabled : undefined}
				onClick={onSelect && (() => onSelect(actor.id))}
			>
				<MascotSprite
					mascotId={actor.mascotId}
					image={actor.image}
					pose={actor.pose}
					motion={motion}
					showBrand={false}
				/>
				{paper && (
					<span className="wisa-office-paper" aria-hidden="true">
						<Paper size={14} strokeWidth={1.7} />
					</span>
				)}
				<span className="wisa-office-nameplate" aria-hidden="true">
					<span>{actor.model || actor.name}</span>
					{actor.maker && <small>{actor.maker}</small>}
				</span>
			</Station>
		</div>
	);
}

const OfficeDrawing = memo(function OfficeDrawing({ drawing }: { drawing: readonly OfficeShape[] }) {
	return (
		<svg
			className="wisa-office-model"
			aria-hidden="true"
			data-office-drawing
			viewBox={`0 0 ${OFFICE_DRAWING_SIZE} ${OFFICE_DRAWING_SIZE}`}
			preserveAspectRatio="none"
		>
			{drawing.map((shape, index) => {
				const { fill, stroke, strokeWidth, opacity } = shape;
				const paint = { fill, stroke, strokeWidth, opacity };
				// This is a static paint stack. Layers have no identity beyond their order.
				if (shape.kind === "rect") {
					return (
						<rect
							key={index}
							x={shape.x}
							y={shape.y}
							width={shape.width}
							height={shape.height}
							rx={shape.rx}
							{...paint}
						/>
					);
				}
				if (shape.kind === "ellipse") {
					return <ellipse key={index} cx={shape.cx} cy={shape.cy} rx={shape.rx} ry={shape.ry} {...paint} />;
				}
				return <path key={index} d={shape.d} {...paint} />;
			})}
		</svg>
	);
});

export function RoomScene({
	rooms,
	main,
	tool,
	theme,
	motion,
	focused,
	roomId,
	chatPending,
	onSelect,
}: {
	rooms: readonly OfficeRoom[];
	main: OfficeActor;
	tool?: string;
	theme: OfficeTheme;
	motion: boolean;
	focused?: string;
	roomId?: string;
	chatPending?: boolean;
	onSelect?(id: string): void;
}) {
	const t = useT();
	const [openedAt] = useState(Date.now);
	const { artwork, colors, drawing, layout, lighting, name, roomNames } = theme;
	const width = officeWidth(layout.columns);
	const height = floorHeight(rooms.length, layout.columns);
	const style = useMemo(() => {
		const palette = OFFICE_PALETTES[lighting];
		const variables: Record<`--scene-${string}`, string> = {};
		for (const surface of OFFICE_SURFACES) {
			variables[`--scene-${surface}`] = colors[surface] ?? palette[surface];
		}
		return variables as CSSProperties;
	}, [colors, lighting]);
	const lead = mainPlace(main, tool);
	const desks: number[] | undefined = artwork || drawing ? undefined : [];
	if (desks && lead.room === 0 && main.pose === "working" && tool !== "task") desks.push(tool ? 1 : 0);
	const agents = rooms.flatMap((room, index) =>
		room.actors.map((actor, slot) => {
			if (actor.pose === "working") desks?.push(index * DESKS.length + slot);
			return { actor, index, slot };
		}),
	);
	return (
		<div
			className="wisa-room-scene"
			data-room-lighting={lighting}
			data-office-columns={layout.columns}
			style={style}
			data-motion={motion}
			role="group"
			aria-label={name ?? t("mascot.office")}
		>
			<div
				className="wisa-office-stage"
				style={
					{ aspectRatio: `${width} / ${height}`, "--office-scene-scale": officeWidth(3) / width } as CSSProperties
				}
			>
				{artwork ? (
					<img className="wisa-office-model wisa-office-artwork" src={artwork} alt="" draggable={false} />
				) : drawing ? (
					<OfficeDrawing drawing={drawing} />
				) : (
					<OfficeIllustration
						count={rooms.length}
						layout={layout}
						height={height}
						desks={desks?.join(" ") ?? ""}
						waiting={main.pose === "waiting"}
					/>
				)}
				{rooms.map((_, plot) => {
					const index = roomAtPlot(plot, layout);
					const room = rooms[index];
					const [x, y] = roomOrigin(index, layout);
					const kind = roomKind(index);
					const customName = roomNames?.[kind];
					const roomName = !customName ? room.name : kind === "team" ? `${customName} · ${room.name}` : customName;
					return (
						<div
							key={room.id}
							data-office-room={index}
							data-kind={kind}
							data-highlight={roomId === room.id || undefined}
							className="wisa-office-room-outline"
							style={{
								left: `${(x / width) * 100}%`,
								top: `${(y / height) * 100}%`,
								width: `${(ROOM_WIDTH / width) * 100}%`,
								height: `${(ROOM_DEPTH / height) * 100}%`,
							}}
						>
							<span className="wisa-office-room-sign" title={roomName}>
								{roomName}
							</span>
						</div>
					);
				})}
				<OfficeTraveller
					actor={main}
					layout={layout}
					width={width}
					lead
					place={lead}
					pressed={focused === main.id}
					motion={motion}
					paper={main.pose === "waiting" ? "approval" : tool === "task" ? "assignment" : undefined}
					disabled={chatPending}
					onSelect={onSelect}
				/>
				{agents.map(({ actor, index, slot }) => (
					<OfficeTraveller
						key={actor.id}
						actor={actor}
						layout={layout}
						width={width}
						place={{ room: index, position: deskPosition(slot, actor.pose) }}
						motion={motion}
						arrival={
							actor.spawnedAt !== undefined &&
							actor.spawnedAt >= openedAt &&
							(actor.pose === "working" || actor.pose === "waiting")
						}
						pressed={focused === actor.id}
						paper={
							actor.pose === "done"
								? "result"
								: actor.pose === "working" || actor.pose === "waiting"
									? "assignment"
									: undefined
						}
						onSelect={onSelect}
					/>
				))}
			</div>
		</div>
	);
}
