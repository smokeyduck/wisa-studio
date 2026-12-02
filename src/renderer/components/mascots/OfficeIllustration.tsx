import { memo, useId } from "react";
import {
	DESKS,
	floorPlots,
	officeWidth,
	ROOM_DEPTH,
	ROOM_WIDTH,
	type RoomKind,
	roomAtPlot,
	roomKind,
	roomOrigin,
} from "./office-floor";
import type { OfficeLayout } from "./office-theme";

function Tree({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
	return (
		<g transform={`translate(${x} ${y}) scale(${size})`}>
			<ellipse cx="12" cy="4" rx="29" ry="10" fill="var(--scene-shadow)" opacity=".24" />
			<path d="M0 3v-25" stroke="var(--scene-wood-dark)" strokeWidth="6" strokeLinecap="round" />
			<path
				d="M-23-12q-11-16 3-25 1-15 17-16 14-7 24 7 16 5 12 20 5 15-13 19-14 9-28 2-11 3-15-7Z"
				fill="var(--scene-leaf-dark)"
			/>
			<path
				d="M-23-24q-5-10 9-13 3-15 17-16 14 0 19 9 12 4 8 15-5 11-19 9-11 7-23-1-8 1-11-3Z"
				fill="var(--scene-leaf)"
			/>
			<path
				d="M-12-36q9-8 20-7"
				fill="none"
				stroke="var(--scene-gold)"
				strokeOpacity=".32"
				strokeWidth="3"
				strokeLinecap="round"
			/>
		</g>
	);
}

function Bench({ x, y }: { x: number; y: number }) {
	return (
		<g transform={`translate(${x} ${y})`}>
			<ellipse cx="2" cy="9" rx="38" ry="7" fill="var(--scene-shadow)" opacity=".3" />
			<path d="M-25-2v13m50-13v13" stroke="var(--scene-wall-edge)" strokeWidth="4" />
			<path d="M-32-12h60v10h-60zm0 13h60l5-4v8h-60Z" fill="var(--scene-wood-dark)" />
			<path d="M-32-2h60l5-4h-61Z" fill="var(--scene-wood)" />
		</g>
	);
}

function Desk({ x, y, active = false }: { x: number; y: number; active?: boolean }) {
	return (
		<g transform={`translate(${x} ${y})`}>
			<ellipse cx="8" cy="16" rx="37" ry="10" fill="var(--scene-shadow)" opacity=".28" />
			<path d="M-25 2v16m49-16v16" stroke="var(--scene-wall-edge)" strokeWidth="5" strokeLinecap="round" />
			<path d="M-31-6h62v12l-7 5h-61V2Z" fill="var(--scene-wood-dark)" />
			<path d="M-29-11h62l-8 12h-62Z" fill="var(--scene-wood)" />
			<path d="M-8-13H8m-8-8v9" stroke="var(--scene-wall-edge)" strokeWidth="3" />
			<rect
				x="-15"
				y="-32"
				width="31"
				height="15"
				rx="2"
				fill="var(--scene-screen)"
				stroke="var(--scene-wall-edge)"
				strokeWidth="2"
			/>
			{active && <path d="M-10-27h16m-16 4h9" stroke="#c6ead2" strokeWidth="1.4" opacity=".8" />}
			<path d="M-13-5h22l-2 3h-22Z" fill="var(--scene-wall-edge)" />
		</g>
	);
}

function ReviewCounter({ waiting }: { waiting: boolean }) {
	return (
		<>
			<path d="M19 42h99v94H19zM189 42h97v94h-97Z" fill="var(--scene-review-rug)" opacity=".34" />
			<Bench x={63} y={100} />
			<Bench x={242} y={100} />
			<path d="M114 49h76v22l-8 7h-76V58Z" fill="var(--scene-wood-dark)" />
			<path d="M114 46h76l-8 12h-76Z" fill="var(--scene-wood)" />
			<path d="M138 49h19l-4 6h-19Z" fill="var(--scene-paper)" />
			<circle cx="172" cy="50" r="4" fill={waiting ? "var(--office-waiting)" : "var(--scene-wall-edge)"} />
			<Tree x={47} y={53} size={0.6} />
			<Tree x={253} y={53} size={0.6} />
		</>
	);
}

function RoomShell({ kind, tiles, glazing }: { kind: RoomKind; tiles: string; glazing: string }) {
	return (
		<>
			<path d="M0 0H304V228l-8 10H-8V10Z" fill="var(--scene-wall-edge)" />
			<rect width={ROOM_WIDTH} height={ROOM_DEPTH} fill={`var(--scene-${kind})`} />
			<rect width={ROOM_WIDTH} height={ROOM_DEPTH} fill={`url(#${tiles})`} />
			<path d="M0 0H304v27H8v201H0Z" fill="var(--scene-wall)" />
			<path d="M0 0H304l-7 7H0Z" fill="var(--scene-wall-cap)" />
			<path d="M297 7h7v221h-7Z" fill="var(--scene-wall)" />
			<rect x="26" y="9" width="252" height="15" rx="2" fill={`url(#${glazing})`} />
			<path d="M108 9v15m88-15v15" stroke="var(--scene-wall-cap)" strokeWidth="3" />
			<path d="M9 222h112m62 0h114" stroke="var(--scene-wall-cap)" strokeWidth="6" />
			<path d="M121 225h62" stroke="var(--scene-wood)" strokeWidth="4" />
		</>
	);
}

function Grounds({ variant }: { variant: number }) {
	return (
		<>
			<rect
				x="10"
				y="12"
				width="284"
				height="204"
				rx="14"
				fill="var(--scene-garden)"
				stroke="var(--scene-wall-edge)"
				strokeWidth="3"
			/>
			<path
				d="M152 216v-61Q152 112 207 112h87M10 112h90q52 0 52-40V12"
				fill="none"
				stroke="var(--scene-corridor)"
				strokeWidth="24"
			/>
			{variant % 2 === 0 ? (
				<>
					<path
						d="M218 23q60 0 62 31 4 33-42 37-66 8-67-24-2-37 47-44Z"
						fill="var(--scene-water)"
						stroke="var(--scene-wall-edge)"
						strokeWidth="3"
					/>
					<path
						d="M196 58q30-13 63-4m-53 18q18-6 34-5"
						fill="none"
						stroke="var(--scene-wall-cap)"
						strokeOpacity=".44"
						strokeWidth="2"
						strokeLinecap="round"
					/>
					<Tree x={54} y={83} />
					<Tree x={97} y={75} size={0.78} />
					<Bench x={63} y={151} />
					<Tree x={248} y={184} size={1.15} />
				</>
			) : (
				<>
					<path d="M25 31h91v56H25zm166 110h87v49h-87Z" fill="var(--scene-leaf-dark)" opacity=".7" />
					<Tree x={64} y={76} size={0.84} />
					<Tree x={220} y={86} size={1.14} />
					<Tree x={78} y={186} size={1.04} />
					<Bench x={231} y={175} />
					<path
						d="M33 82h13m52-42h9m87 105h16m39 45h17"
						stroke="var(--scene-gold)"
						strokeWidth="4"
						strokeDasharray="2 4"
						strokeLinecap="round"
					/>
				</>
			)}
		</>
	);
}

export const OfficeIllustration = memo(function OfficeIllustration({
	count,
	layout,
	height,
	desks,
	waiting,
}: {
	count: number;
	layout: OfficeLayout;
	height: number;
	desks: string;
	waiting: boolean;
}) {
	const width = officeWidth(layout.columns);
	const rightShift = width - officeWidth(3);
	const centerShift = rightShift / 2;
	const id = useId();
	const tile = `${id}-tiles`;
	const glazing = `${id}-glass`;
	const working = new Set(desks ? desks.split(" ").map(Number) : []);
	return (
		<svg className="wisa-office-model" aria-hidden="true" viewBox={`0 0 ${width} ${height}`}>
			<defs>
				<pattern id={tile} width="32" height="24" patternUnits="userSpaceOnUse">
					<path d="M0 0H32M0 0V24" stroke="var(--scene-seam)" fill="none" opacity=".35" />
				</pattern>
				<linearGradient id={glazing} x2="1" y2="1">
					<stop stopColor="var(--scene-glass)" />
					<stop offset=".57" stopColor="var(--scene-glass)" />
					<stop offset=".57" stopColor="var(--scene-wall-cap)" />
					<stop offset=".64" stopColor="var(--scene-glass)" />
				</linearGradient>
			</defs>
			<g transform={`scale(${width / officeWidth(3)} 1)`}>
				<path d="M0 71Q150 10 317 48T635 40 1080 57V0H0Z" fill="var(--scene-hill)" />
				<path d="M631 0q31 44 123 49t121 57q31 17 205-4V0Z" fill="var(--scene-water)" />
				<path
					d="M701 0q39 28 131 39t116 43q30 10 132 0"
					fill="none"
					stroke="var(--scene-wall-cap)"
					strokeOpacity=".25"
					strokeWidth="2"
				/>
			</g>
			<circle cx="94" cy="44" r="19" fill="var(--scene-gold)" />
			<path d={`M24 142h${width - 48}v${height - 212}l-17 17H11V159Z`} fill="var(--scene-shadow)" opacity=".45" />
			<path
				d={`M24 116h${width - 48}v${height - 178}H24Z`}
				fill="var(--scene-corridor)"
				stroke="var(--scene-wall-edge)"
				strokeWidth="2"
			/>
			<path d={`M24 116h${width - 48}v${height - 178}H24Z`} fill={`url(#${tile})`} />
			<Tree x={41} y={116} size={0.8} />
			<Tree x={105} y={111} size={1.08} />
			<Tree x={167} y={118} size={0.7} />
			<Bench x={839 + rightShift} y={120} />
			<Tree x={895 + rightShift} y={118} size={0.83} />
			<Tree x={1038 + rightShift} y={120} />
			{Array.from({ length: floorPlots(count, layout.columns) }, (_, plot) => {
				const index = roomAtPlot(plot, layout);
				const kind = roomKind(index);
				const [x, y] = roomOrigin(index, layout);
				return (
					// The drawing is static decoration; room interaction uses the stable room IDs in the overlay.
					<g key={`${x}:${y}`} transform={`translate(${x} ${y})`}>
						{index >= count ? (
							<Grounds variant={index} />
						) : (
							<>
								<RoomShell kind={kind} tiles={tile} glazing={glazing} />
								{kind === "garden" ? (
									<>
										<path
											d="M13 39h93v143H13zm185 0h93v143h-93Z"
											fill="var(--scene-leaf-dark)"
											opacity=".55"
										/>
										<Tree x={64} y={82} size={1.08} />
										<Tree x={240} y={82} size={1.15} />
										<ellipse cx="152" cy="75" rx="29" ry="16" fill="var(--scene-wall-edge)" />
										<ellipse
											cx="152"
											cy="71"
											rx="24"
											ry="11"
											fill="var(--scene-water)"
											stroke="var(--scene-wall-cap)"
											strokeWidth="3"
										/>
										<Bench x={64} y={148} />
										<Bench x={240} y={148} />
									</>
								) : kind === "review" ? (
									<ReviewCounter waiting={waiting} />
								) : kind === "coordination" ? (
									<>
										<rect
											x="18"
											y="46"
											width="121"
											height="144"
											rx="4"
											fill="var(--scene-review-rug)"
											opacity=".3"
										/>
										<Desk x={63} y={69} active={working.has(index * DESKS.length)} />
										<Desk x={240} y={69} active={working.has(index * DESKS.length + 1)} />
										<Bench x={63} y={175} />
										<Tree x={246} y={183} size={0.7} />
									</>
								) : (
									<>
										{DESKS.map(([dx, dy], slot) => (
											<Desk
												key={`${dx}:${dy}`}
												x={dx}
												y={dy}
												active={working.has(index * DESKS.length + slot)}
											/>
										))}
										<path d="M124 202h56v12l-5 5h-56v-12Z" fill="var(--scene-wood-dark)" />
										<path d="M124 201h56l-5 7h-56Z" fill="var(--scene-wood)" />
										<path
											d="M133 203h13l-2 3h-13Zm22 0h13l-2 3h-13Z"
											fill="var(--scene-paper)"
											opacity=".8"
										/>
									</>
								)}
							</>
						)}
					</g>
				);
			})}
			<path
				d={`M${471 + centerShift} ${height - 54}h138l19 54H${452 + centerShift}Z`}
				fill="var(--scene-corridor)"
			/>
			<path
				d={`M${492 + centerShift} ${height - 48}h96m-98 10h100m-104 10h108m-112 10h116`}
				stroke="var(--scene-wall-cap)"
				strokeWidth="2"
				opacity=".5"
			/>
			<Tree x={106} y={height - 19} size={1.12} />
			<Tree x={155} y={height - 14} size={0.72} />
			<Bench x={291} y={height - 28} />
			<Tree x={972 + rightShift} y={height - 21} />
			<Tree x={1021 + rightShift} y={height - 25} size={0.79} />
		</svg>
	);
});
