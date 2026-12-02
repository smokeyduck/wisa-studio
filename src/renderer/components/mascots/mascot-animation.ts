export const MASCOT_ANIMATION_POSES = ["idle", "working", "waiting", "done"] as const;
export const MASCOT_ANIMATION_MODES = ["default", "still", "bounce", "sway", "pulse"] as const;
export const MASCOT_ANIMATION_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2] as const;

export type MascotAnimationPose = (typeof MASCOT_ANIMATION_POSES)[number];
type MascotAnimationMode = (typeof MASCOT_ANIMATION_MODES)[number];
type MascotAnimationSpeed = (typeof MASCOT_ANIMATION_SPEEDS)[number];
export type MascotAnimation = Readonly<
	Record<MascotAnimationPose, MascotAnimationMode> & { speed: MascotAnimationSpeed }
>;

export const DEFAULT_MASCOT_ANIMATION: MascotAnimation = {
	idle: "default",
	working: "default",
	waiting: "default",
	done: "default",
	speed: 1,
};

export function isDefaultMascotAnimation(animation: MascotAnimation): boolean {
	return animation.speed === 1 && MASCOT_ANIMATION_POSES.every(pose => animation[pose] === "default");
}

function isMode(value: unknown): value is MascotAnimationMode {
	return MASCOT_ANIMATION_MODES.some(mode => mode === value);
}

export function readMascotAnimation(value: unknown): MascotAnimation | undefined {
	if (!value || typeof value !== "object" || Array.isArray(value)) return;
	const animation = value as Record<string, unknown>;
	if (
		Object.keys(animation).length !== MASCOT_ANIMATION_POSES.length + 1 ||
		!MASCOT_ANIMATION_POSES.every(pose => Object.hasOwn(animation, pose)) ||
		!Object.hasOwn(animation, "speed")
	) {
		return undefined;
	}
	const { idle, working, waiting, done, speed } = animation;
	if (!isMode(idle) || !isMode(working) || !isMode(waiting) || !isMode(done)) return;
	const validSpeed = MASCOT_ANIMATION_SPEEDS.find(option => option === speed);
	if (validSpeed === undefined) return;
	return { idle, working, waiting, done, speed: validSpeed };
}
