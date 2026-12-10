import { gsap } from "gsap/gsap-core";

export type MotionKind = "dialog" | "popover" | "drawer" | "page" | "collapse";
export const MOTION_ENTER_SECONDS = 0.28;
export const MOTION_EXIT_SECONDS = 0.14;

type StylePose = Partial<Pick<CSSStyleDeclaration, "opacity" | "transform" | "width" | "height" | "gridTemplateRows">>;

const activeTweens = new WeakMap<CSSStyleDeclaration, () => void>();

const surfaceMotion = {
	dialog: {
		enter: MOTION_ENTER_SECONDS,
		exit: MOTION_EXIT_SECONDS,
		ease: "back.out(0.5)",
		hidden: "translate3d(0px, 10px, 0px) scale(0.975)",
	},
	popover: {
		enter: 0.2,
		exit: 0.1,
		ease: "back.out(0.4)",
		hidden: "translate3d(0px, 4px, 0px) scale(0.985)",
	},
	drawer: {
		enter: MOTION_ENTER_SECONDS,
		exit: MOTION_EXIT_SECONDS,
		ease: "back.out(0.35)",
		hidden: "translate3d(16px, 0px, 0px) scale(1)",
	},
	page: {
		enter: 0.22,
		exit: 0.12,
		ease: "back.out(0.2)",
		hidden: "translate3d(0px, 4px, 0px) scale(1)",
	},
} as const;

export function prefersReducedMotion(): boolean {
	return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Interpolate explicit style values: no computed-style reads or layout work per frame. */
export function tweenStyle(
	style: CSSStyleDeclaration,
	pose: StylePose,
	seconds: number,
	onComplete?: () => void,
): (() => void) | undefined {
	return tweenStyleWithEase(style, pose, seconds, "power3.out", onComplete);
}

function tweenStyleWithEase(
	style: CSSStyleDeclaration,
	pose: StylePose,
	seconds: number,
	ease: string,
	onComplete?: () => void,
): (() => void) | undefined {
	// Also cancel before an immediate update: an older tween must not write over
	// the settled pose or deliver its completion after a direction change.
	activeTweens.get(style)?.();
	const media = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
	if (seconds <= 0 || media?.matches) {
		Object.assign(style, pose);
		onComplete?.();
		return;
	}
	const cleanup = () => {
		media?.removeEventListener("change", settle);
		if (activeTweens.get(style) === cancel) activeTweens.delete(style);
	};
	const tween = gsap.to([style], {
		...pose,
		duration: seconds,
		ease,
		overwrite: true,
		onComplete: () => {
			cleanup();
			onComplete?.();
		},
		onInterrupt: cleanup,
	});
	const settle = () => {
		if (media?.matches) tween.progress(1);
	};
	const cancel = () => {
		cleanup();
		tween.kill();
	};
	activeTweens.set(style, cancel);
	media?.addEventListener("change", settle);
	return cancel;
}

/** Completion, not a timeout, owns exit unmount and disclosure clipping. */
export function animateSurface(
	node: HTMLElement,
	kind: MotionKind,
	open: boolean,
	fresh: boolean,
	onComplete?: () => void,
	immediate = false,
): (() => void) | undefined {
	const collapsed = kind === "collapse";
	const preset = kind === "collapse" ? null : surfaceMotion[kind];
	// Disclosure tracks snap only at the endpoints, never forcing transcript
	// layout on each frame. Windows keeps its entirely immediate disclosure.
	const duration =
		immediate || (collapsed && window.omp?.platform === "win32")
			? 0
			: open
				? (preset?.enter ?? 0.18)
				: (preset?.exit ?? 0.1);
	const resting = "translate3d(0px, 0px, 0px) scale(1)";
	const hidden: StylePose = collapsed ? { opacity: "0" } : { transform: preset!.hidden, opacity: "0" };
	const visible: StylePose = collapsed ? { opacity: "1" } : { transform: resting, opacity: "1" };
	if (fresh && open) Object.assign(node.style, hidden);
	// Completed entrances clear these inline styles. Seed the known resting
	// pose before an exit so GSAP does not interpret an empty opacity as zero.
	if (!node.style.opacity) node.style.opacity = "1";
	if (!collapsed && !node.style.transform) node.style.transform = resting;
	if (collapsed) {
		node.dataset.settled = "false";
		node.style.gridTemplateRows = "1fr";
	}
	node.dataset.motion = open ? "entering" : "exiting";
	return tweenStyleWithEase(
		node.style,
		open ? visible : hidden,
		duration,
		open ? (preset?.ease ?? "power3.out") : "power2.in",
		() => {
			node.dataset.motion = "idle";
			if (open) {
				node.style.removeProperty("opacity");
				node.style.removeProperty("transform");
				if (collapsed) {
					node.style.removeProperty("grid-template-rows");
					node.dataset.settled = "true";
				}
			}
			if (!open && collapsed) node.style.gridTemplateRows = "0fr";
			onComplete?.();
		},
	);
}
