import { FolderOpen } from "lucide-react";
import { cx, resultDetails, resultText, sanitizeToolText } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { GLOB_PREVIEW_PATHS, PREVIEW_SCROLL_MD, PREVIEW_SCROLL_SM, PREVIEW_TEXT_CHARS } from "../../lib/preview";
import { PathLink } from "./PathLink";
import type { ToolRendererProps } from "./ToolCard";

interface GlobToolDetails {
	fileCount?: number;
	files?: string[];
	truncated?: boolean;
}

/** Glob results keep empty-result notices separate from the list of file links. */
export function GlobRenderer({ args, result, isPartial, partialResult }: ToolRendererProps) {
	const t = useT();
	const pattern = typeof args.path === "string" ? args.path : typeof args.pattern === "string" ? args.pattern : "";
	const effective = isPartial ? partialResult : result;
	const details = resultDetails(effective) as GlobToolDetails | undefined;
	const listedPaths = Array.isArray(details?.files) ? details.files.map(String) : undefined;
	const rawText = listedPaths?.length ? "" : resultText(effective);
	const showNotice =
		listedPaths?.length === 0 ||
		/^No files found matching pattern\r?\n`path` was split into \d+ entries:/.test(rawText);
	const paths = showNotice
		? []
		: (
				listedPaths ??
				rawText
					.split("\n")
					.map(line => line.trim())
					.filter(Boolean)
			).slice(0, GLOB_PREVIEW_PATHS);
	const totalCount =
		typeof details?.fileCount === "number" ? details.fileCount : (listedPaths?.length ?? paths.length);
	const notice = showNotice ? sanitizeToolText(rawText.slice(0, PREVIEW_TEXT_CHARS)).trim() : "";

	return (
		<div className="flex flex-col gap-1">
			<div className="flex items-center gap-1.5 font-mono text-omp-sm">
				<FolderOpen size={12} className="shrink-0 text-[var(--omp-dim)]" />
				<span className="truncate text-[var(--omp-text)]">{pattern}</span>
				<span className="ml-auto shrink-0 text-omp-xs text-[var(--omp-dim)]">
					{isPartial
						? t("tools.glob.matching")
						: t("tools.glob.paths", { count: totalCount, plural: totalCount === 1 ? "" : "s" })}
					{details?.truncated === true ? " +" : ""}
				</span>
			</div>
			{notice && (
				<pre
					className={cx(
						"whitespace-pre-wrap break-words font-mono text-omp-xs text-[var(--omp-muted)]",
						PREVIEW_SCROLL_SM,
					)}
				>
					{notice}
				</pre>
			)}
			{paths.length > 0 && (
				<div
					className={cx(
						"rounded bg-[var(--omp-code-bg)] px-2 py-1 font-mono text-omp-sm leading-[1.5]",
						PREVIEW_SCROLL_MD,
					)}
				>
					{paths.map((p, i) => (
						<PathLink
							key={i}
							path={p.endsWith("/") ? p.slice(0, -1) : p}
							className="block truncate whitespace-pre text-[var(--omp-muted)] transition-colors hover:bg-[var(--omp-selected-bg)]/50"
						>
							{p.endsWith("/") ? <span className="text-[var(--omp-status-path)]">{p}</span> : p}
						</PathLink>
					))}
				</div>
			)}
		</div>
	);
}
