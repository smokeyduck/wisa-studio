import { type CSSProperties, useId } from "react";
import { cx } from "../../lib/format";
import { manufacturerIcon } from "../../lib/provider-brand";
import { useMascotStore } from "../../stores/mascots";
import type { MascotAnimation, MascotAnimationPose } from "./mascot-animation";
import { mascotPalette } from "./mascot-palette";
import "./mascot-sprite.css";

export type MascotPose = MascotAnimationPose | "still" | "stopped";

function RobotFigure({ mascotId }: { mascotId: string }) {
	const id = useId();
	const { shell, accent } = mascotPalette(mascotId);
	return (
		<svg viewBox="0 0 48 48" fill="none">
			<defs>
				<linearGradient id={`${id}-shell`} x1=".16" x2=".85" y2="1">
					<stop stopColor="#fdf9ee" />
					<stop offset=".42" stopColor={shell} />
					<stop offset="1" stopColor={accent} />
				</linearGradient>
				<linearGradient id={`${id}-glass`} x2=".84" y2="1">
					<stop stopColor="#514740" />
					<stop offset=".46" stopColor="#262927" />
					<stop offset="1" stopColor="#141b1a" />
				</linearGradient>
			</defs>
			<g stroke="#373431" strokeWidth=".85" strokeLinejoin="round">
				<path className="wisa-mascot-leg-left" d="M18 34h4l-1 6 2 1.7V44h-9v-2l2.5-2Z" fill={accent} />
				<path className="wisa-mascot-leg-right" d="M26 34h4l1.2 6 3 2v2h-9v-2.3L27 40Z" fill={accent} />
				<g className="wisa-mascot-arm-left">
					<path d="M17 27c-3-.7-5 1.5-6.8 4.2l-2.8 4.6 3.2 2.2 6.4-6.7Z" fill={accent} />
					<rect x="6.6" y="33.9" width="6" height="6.4" rx="2.6" fill={`url(#${id}-shell)`} />
				</g>
				<g className="wisa-mascot-arm-right">
					<path d="M31 27c3-.7 5 1.5 6.8 4.2l2.8 4.6-3.2 2.2-6.4-6.7Z" fill={accent} />
					<rect x="35.4" y="33.9" width="6" height="6.4" rx="2.6" fill={`url(#${id}-shell)`} />
				</g>
				<path d="M17 25h14l3 7c-.5 4.5-4.4 7.2-10 7.2S14.5 36.5 14 32Z" fill={`url(#${id}-shell)`} />
				<path d="m20 31.5 1.6 3 2.4-3 1.6 3 2.4-3" stroke="#372b22" strokeWidth="1" strokeLinecap="round" />
				<path d="M19.2 9.6 22.5 4q1.5-2.4 3.1 0l3.2 5.6Z" fill={accent} />
				<path d="M21.4 6h5.1" stroke="#fff3e2" strokeLinecap="round" />
				<path
					d="M10 13Q13 7.4 24 7.4T38 13l3 8.3q1.4 5.5-3.9 7.9-13.1 5.1-26.2 0-5.3-2.4-3.9-7.9Z"
					fill={`url(#${id}-shell)`}
				/>
				<path
					d="M13 14.4q3-3.4 11-3.4t11 3.4l2.8 7q.9 4-3.3 5.2-10.5 3.5-21 0-4.2-1.2-3.3-5.2Z"
					fill={`url(#${id}-glass)`}
				/>
				<path
					d="M14 16.5q3-2.7 8.4-2.9M13.1 19l-.8 1.8"
					stroke="#fff4dc"
					strokeOpacity=".48"
					strokeLinecap="round"
				/>
				<path
					className="wisa-mascot-eyes"
					d="M18 20v1.3m12-1.3v1.3"
					stroke="#fbf3db"
					strokeWidth="2.8"
					strokeLinecap="round"
				/>
				<g stroke="#fbf3db" strokeLinecap="round">
					<path className="wisa-mascot-mouth-rest" d="m23 24 2 0" />
					<circle className="wisa-mascot-mouth-waiting" cx="24" cy="24" r="1.15" />
					<path className="wisa-mascot-mouth-done" d="M22 23.5q2 2.5 4 0" />
				</g>
			</g>
		</svg>
	);
}

export function MascotSprite({
	mascotId = "wisa",
	image,
	manufacturer,
	pose = "still",
	motion = true,
	showBrand = true,
	animation,
	className,
}: {
	mascotId?: string;
	image?: string;
	manufacturer?: string;
	pose?: MascotPose;
	motion?: boolean;
	showBrand?: boolean;
	animation?: MascotAnimation;
	className?: string;
}) {
	const brand = mascotId === "wisa" ? manufacturer : mascotId;
	const Brand = showBrand && brand && !image ? manufacturerIcon(brand) : undefined;
	const animatedPose = pose === "still" || pose === "stopped" ? undefined : pose;
	const storedAnimation = useMascotStore(state =>
		animatedPose && !animation ? state.prefs.animations[mascotId] : undefined,
	);
	const settings = animation ?? storedAnimation;
	const mode = animatedPose && settings?.[animatedPose];
	// Replay a custom effect when consecutive poses use the same animation.
	const effectKey = motion && mode && mode !== "default" && mode !== "still" ? pose : undefined;
	let style: (CSSProperties & { "--wisa-mascot-tempo": number }) | undefined;
	if (motion && mode && mode !== "still" && settings && settings.speed !== 1) {
		style = { "--wisa-mascot-tempo": 1 / settings.speed };
	}
	return (
		<span
			aria-hidden="true"
			className={cx("wisa-mascot", className)}
			data-animation={mode}
			data-mascot={mascotId}
			data-pose={pose}
			data-motion={motion}
			style={style}
		>
			<span className="wisa-mascot-shadow" />
			<span className="wisa-mascot-character" key={effectKey}>
				{image ? <img alt="" draggable={false} src={image} /> : <RobotFigure mascotId={mascotId} />}
			</span>
			{Brand && (
				<span className="wisa-mascot-brand">
					<Brand size={10} />
				</span>
			)}
		</span>
	);
}
