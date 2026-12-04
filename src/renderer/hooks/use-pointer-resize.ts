import { type PointerEvent, useLayoutEffect, useRef } from "react";

/** Keep only the newest position until paint; commit any unpainted movement on release. */
export function usePointerResize(
	coordinate: "clientX" | "clientY",
	onMove: (position: number, final: boolean) => void,
	onEnd?: () => void,
	enabled = true,
) {
	const callbacks = useRef({ onMove, onEnd });
	const drag = useRef<{
		pointerId: number;
		latest: number;
		applied: number;
		moved: boolean;
		frame: number | null;
	} | null>(null);
	useLayoutEffect(() => {
		callbacks.current = { onMove, onEnd };
	}, [onMove, onEnd]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: an axis change cancels the pending pointer frame.
	useLayoutEffect(() => {
		if (!enabled) return;
		return () => {
			const frame = drag.current?.frame;
			if (frame != null) cancelAnimationFrame(frame);
			drag.current = null;
		};
	}, [coordinate, enabled]);

	function apply(current: NonNullable<typeof drag.current>, final: boolean) {
		if (current.latest === current.applied) return;
		current.applied = current.latest;
		current.moved = true;
		callbacks.current.onMove(current.latest, final);
	}

	function finish(event: PointerEvent<HTMLDivElement>, released: boolean) {
		const current = drag.current;
		if (!current || current.pointerId !== event.pointerId) return;
		drag.current = null;
		if (current.frame !== null) cancelAnimationFrame(current.frame);
		if (released) current.latest = event[coordinate];
		apply(current, true);
		if (current.moved) callbacks.current.onEnd?.();
	}

	return {
		onPointerDown(event: PointerEvent<HTMLDivElement>) {
			if (!enabled || drag.current || event.button !== 0) return;
			event.currentTarget.setPointerCapture(event.pointerId);
			drag.current = {
				pointerId: event.pointerId,
				latest: event[coordinate],
				applied: event[coordinate],
				moved: false,
				frame: null,
			};
		},
		onPointerMove(event: PointerEvent<HTMLDivElement>) {
			const current = drag.current;
			if (!current || current.pointerId !== event.pointerId) return;
			const latest = event[coordinate];
			if (latest === current.latest) return;
			current.latest = latest;
			if (current.frame !== null) return;
			current.frame = requestAnimationFrame(() => {
				current.frame = null;
				apply(current, false);
			});
		},
		onPointerUp: (event: PointerEvent<HTMLDivElement>) => finish(event, true),
		onPointerCancel: (event: PointerEvent<HTMLDivElement>) => finish(event, false),
		onLostPointerCapture: (event: PointerEvent<HTMLDivElement>) => finish(event, false),
	};
}
