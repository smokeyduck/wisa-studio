import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../../lib/format";
import { Button } from "./Button";

export function CatalogCard({
	title,
	byline,
	logo,
	description,
	metadata,
	openLabel,
	onOpen,
	detailsPanel,
	install,
	error,
	square = false,
}: {
	title: string;
	byline?: string | null;
	logo: ReactNode;
	description: ReactNode;
	metadata?: ReactNode;
	openLabel: string;
	onOpen: (trigger: HTMLButtonElement) => void;
	detailsPanel?: { id: string; expanded: boolean };
	install:
		| { unavailable: true; label: string }
		| { installed: true; label: string }
		| { installed: false; label: string; disabled?: boolean; loading?: boolean; title?: string; onClick: () => void };
	error?: ReactNode;
	square?: boolean;
}) {
	return (
		<article
			className={cx(
				"omp-card relative flex min-w-0 flex-col gap-2 rounded-xl border border-(--omp-border-muted) p-3.5 transition-colors hover:border-(--omp-border) hover:bg-(--omp-selected-bg)",
				square && "aspect-square",
				detailsPanel?.expanded && "outline outline-(--omp-accent)",
			)}
		>
			{/* The card opens the details; the install button sits above it as a sibling. */}
			<button
				aria-controls={detailsPanel?.expanded ? detailsPanel.id : undefined}
				aria-expanded={detailsPanel?.expanded}
				aria-label={openLabel}
				className="absolute inset-0 rounded-xl focus-visible:outline-2 focus-visible:outline-(--omp-accent)"
				onClick={event => onOpen(event.currentTarget)}
				type="button"
			/>
			<div className="pointer-events-none flex items-start gap-3">
				{logo}
				<div className="min-w-0 flex-1">
					<h3 className="truncate text-omp-md font-medium text-(--omp-text)" title={title}>
						{title}
					</h3>
					{byline && <p className="truncate text-omp-xs text-(--omp-dim)">{byline}</p>}
				</div>
				<div className={square ? "absolute right-3.5 bottom-3.5" : "relative shrink-0"}>
					{"unavailable" in install ? (
						<span className="text-omp-xs text-(--omp-muted)">{install.label}</span>
					) : install.installed ? (
						<span className="flex items-center gap-1 py-1 text-omp-xs text-(--omp-success)">
							<Check aria-hidden="true" size={12} />
							{install.label}
						</span>
					) : (
						<Button
							className="pointer-events-auto"
							disabled={install.disabled}
							loading={install.loading}
							onClick={install.onClick}
							size="sm"
							title={install.title}
							variant="secondary"
						>
							{install.label}
						</Button>
					)}
				</div>
			</div>
			<p className="pointer-events-none line-clamp-2 min-h-[2lh] text-omp-sm leading-snug text-(--omp-muted)">
				{description}
			</p>
			<div className="pointer-events-none flex min-h-4 items-center gap-2 text-omp-xs text-(--omp-dim)">
				{metadata}
			</div>
			{error && <div className="relative">{error}</div>}
		</article>
	);
}
