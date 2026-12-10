import { Glass, type GlassOptics } from "@samasante/liquid-glass";
import { useLayoutEffect, useRef, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
const floaters: symbol[] = [];
const emit = () => {
	for (const listener of listeners) listener();
};
const subscribe = (listener: () => void) => {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
};
const topSurface = () => floaters.at(-1);
const noSurface = () => undefined;
const optics: Partial<GlassOptics> = {
	mapSize: 256,
	strength: 0.065,
	depth: 0.18,
	curvature: 0.12,
	bend: 0.7,
	bendWidth: 0.12,
	dispersion: 0,
	frost: 3,
	saturate: 1.2,
	sheen: 0.22,
	glow: 0.025,
	specular: 0.65,
};
const preferenceQuery = "(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)";
const subscribePreferences = (listener: () => void) => {
	const query = window.matchMedia(preferenceQuery);
	query.addEventListener("change", listener);
	document.addEventListener("visibilitychange", listener);
	return () => {
		query.removeEventListener("change", listener);
		document.removeEventListener("visibilitychange", listener);
	};
};
const allowOptics = () => !document.hidden && !window.matchMedia(preferenceQuery).matches;
const noOptics = () => false;

/** Explicit decorative child of a positioned control. Never wraps or rasterizes its text. */
export function LiquidGlassLayer({ floating = false }: { floating?: boolean }) {
	const ref = useRef<HTMLDivElement>(null);
	const id = useRef(Symbol());
	const top = useSyncExternalStore(subscribe, topSurface, noSurface);
	const supported = typeof window.matchMedia === "function" && typeof ResizeObserver !== "undefined";
	const allowed = useSyncExternalStore(
		supported ? subscribePreferences : subscribe,
		supported ? allowOptics : noOptics,
		noOptics,
	);
	const active = allowed && (floating ? top === id.current : top === undefined);

	useLayoutEffect(() => {
		const host = ref.current?.parentElement;
		if (!host) return;
		host.dataset.liquidHost = "";
		if (typeof getComputedStyle === "function" && getComputedStyle(host).position === "static")
			host.dataset.liquidStatic = "";
		return () => {
			delete host.dataset.liquidHost;
			delete host.dataset.liquidStatic;
		};
	}, []);
	useLayoutEffect(() => {
		if (!floating) return;
		const token = id.current;
		floaters.push(token);
		emit();
		return () => {
			const index = floaters.indexOf(token);
			if (index !== -1) floaters.splice(index, 1);
			emit();
		};
	}, [floating]);

	return (
		<div ref={ref} aria-hidden="true" className="wisa-liquid-layer" data-optical={active ? "active" : "rest"}>
			{active && (
				<Glass
					className="wisa-liquid-lens"
					optics={optics}
					style={{ position: "absolute", inset: 0, display: "block", borderRadius: "inherit" }}
				>
					{/* biome-ignore lint/complexity/noUselessFragments: non-null children select the library's backdrop material, not its DOM lens. */}
					<></>
				</Glass>
			)}
		</div>
	);
}
