/**
 * Animated SVG spinner with optional label.
 */

import { LoaderCircle } from "lucide-react";
import { useT } from "../../lib/i18n";

const SIZES = {
	sm: { box: 12, stroke: 2.5 },
	md: { box: 16, stroke: 2.5 },
	lg: { box: 26, stroke: 3 },
} as const;

export type SpinnerSize = keyof typeof SIZES;

export interface SpinnerProps {
	size?: SpinnerSize;
	/** Optional text rendered beside the spinner. */
	label?: string;
	className?: string;
}

export function Spinner({ size = "md", label, className }: SpinnerProps) {
	const t = useT();
	const { box, stroke } = SIZES[size];
	const svg = (
		<LoaderCircle
			aria-hidden="true"
			className="animate-spin text-(--omp-accent)"
			size={box}
			strokeWidth={stroke}
		/>
	);

	if (!label) {
		return (
			<span className={className ?? "inline-flex"} role="status" aria-label={t("common.loading")}>
				{svg}
			</span>
		);
	}

	return (
		<span
			className={`inline-flex items-center gap-2 text-omp-xs text-(--omp-muted) ${className ?? ""}`.trim()}
			role="status"
		>
			{svg}
			<span>{label}</span>
		</span>
	);
}
