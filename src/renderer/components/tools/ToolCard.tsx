import { Ban, Check, ChevronRight, Loader2, SquareTerminal, X } from "lucide-react";
import { useEffect, useState } from "react";
import { cx, durationBetween, formatDuration } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { useNowTick } from "../../lib/now-tick";
import { useToolsStore } from "../../stores/tools";
import { useUiStore } from "../../stores/ui";
import { Collapse } from "../common/Collapse";
import { GenericRenderer } from "./GenericRenderer";
import { getToolRenderer, getToolSummary } from "./index";
import { resultDetails } from "./result";
import { toolDescription, toolLabel } from "./tool-label";

export interface ToolRendererProps {
	args: Record<string, unknown>;
	result: unknown;
	isError?: boolean;
	isPartial?: boolean;
	partialResult?: unknown;
	/**
	 * The call ended without ever reporting a result (interrupted turn, dead
	 * process). Renderers must stop showing live text — the run is over, but
	 * no `result` arrives to replace it.
	 */
	interrupted?: boolean;
}

export interface ToolCardProps {
	toolCallId: string;
	toolName: string;
	args: Record<string, unknown>;
	/** A parent activity indicator can own animation for a live tool group. */
	runningIndicator?: RunningIndicator;
	inlineProgress?: boolean;
}

export type RunningIndicator = "spinner" | "dot";

/**
 * Chrome around every tool invocation: human-facing description, status,
 * duration and one disclosure. The body comes from the tool registry; the tool_result
 * arrives via the tools store keyed by toolCallId.
 */
export function ToolCard({
	toolCallId,
	toolName,
	args,
	runningIndicator = "spinner",
	inlineProgress = false,
}: ToolCardProps) {
	const t = useT();
	const entry = useToolsStore(s => s.activeTools.get(toolCallId));
	const expandAll = useUiStore(s => s.toolsExpandAll);
	const [expanded, setExpanded] = useState(expandAll.expanded);

	// ⌃O expand/collapse-all: every card snaps to the latest shared target.
	useEffect(() => {
		setExpanded(expandAll.expanded);
	}, [expandAll]);

	const entryStatus = entry?.status ?? "running";
	// "pending" (args still streaming) is a live sub-state: spinner, not a check.
	const status = entryStatus === "pending" ? "running" : entryStatus;
	const isError = Boolean(entry?.isError);
	const isPartial = status === "running";
	const isAborted = status === "aborted";
	const now = useNowTick(isPartial && !inlineProgress);
	const details =
		!isPartial && !inlineProgress && (toolName === "eval" || toolName === "bash")
			? resultDetails(entry?.result)
			: undefined;
	const cells = details?.cells;
	const cell = toolName === "eval" && Array.isArray(cells) ? (cells[0] as unknown) : undefined;
	const cellDuration = cell && typeof cell === "object" && "durationMs" in cell ? cell.durationMs : undefined;
	const duration =
		typeof cellDuration === "number" && Number.isFinite(cellDuration) && cellDuration >= 0
			? formatDuration(cellDuration)
			: entry && (isPartial || entry.endTime !== null)
				? durationBetween(entry.startTime, isPartial ? now : entry.endTime)
				: null;
	// While args stream in, `args` is still {} — surface the raw partial JSON
	// (truncated) so a long bash/edit call doesn't sit as an empty card until
	// message_end.
	const streamingSummary =
		toolName !== "eval" && entry?.status === "pending" && typeof entry.streamingArgs === "string"
			? entry.streamingArgs.slice(0, 160)
			: undefined;
	const Renderer = getToolRenderer(toolName);
	const description = (entry && toolDescription(toolName, entry.args)) ?? toolDescription(toolName, args);
	const summary = description ?? (inlineProgress ? toolLabel(toolName, t) : getToolSummary(toolName, args));
	const exitCode = toolName === "bash" ? details?.exitCode : undefined;
	const hasExitCode =
		typeof exitCode === "number" &&
		Number.isFinite(exitCode) &&
		!isPartial &&
		!isAborted &&
		(!(isError || status === "error") || exitCode !== 0);
	const statusLabel = t(
		status === "running"
			? "chat.exec.running"
			: isAborted
				? "tools.status.interrupted"
				: isError || status === "error"
					? "tools.status.failed"
					: "tools.task.badge.done",
	);

	const statusBg =
		status === "error" || isError
			? "var(--omp-tool-error-bg)"
			: status === "aborted"
				? "var(--omp-warning-dim)"
				: status === "done"
					? "var(--omp-tool-success-bg)"
					: "var(--omp-tool-pending-bg)";

	return (
		<div
			className={cx(
				"omp-tool-card omp-work-step relative my-2 rounded-[10px] border border-[var(--omp-border-muted)] transition-[border-color,box-shadow,background-color] duration-200",
				inlineProgress && "omp-tool-card--inline-progress",
			)}
			data-tool-status={status}
			data-tool-error={isError ? "true" : undefined}
			data-tool-exit={hasExitCode ? "true" : undefined}
			data-description={description || undefined}
			style={{
				background: statusBg,
				boxShadow: status === "running" ? "0 0 12px var(--omp-input-glow)" : "var(--omp-shadow-sm)",
			}}
		>
			<button
				type="button"
				aria-expanded={expanded}
				onClick={() => setExpanded(v => !v)}
				className="omp-tool-header flex w-full items-center gap-2 py-2 pl-3.5 pr-2.5 text-left transition-colors duration-150 hover:bg-[var(--omp-selected-bg)]/40"
			>
				{!description && toolName === "bash" && (
					<SquareTerminal aria-hidden size={14} className="omp-tool-command-icon shrink-0" />
				)}
				{!inlineProgress && !description && (
					<span className="omp-tool-name shrink-0 font-mono text-omp-md font-semibold tracking-tight text-[var(--omp-text)]">
						{toolLabel(toolName, t)}
					</span>
				)}
				{summary || streamingSummary ? (
					<span
						className={cx(
							"omp-tool-summary min-w-0 flex-1 truncate text-omp-sm text-[var(--omp-tool-output)]",
							description || inlineProgress ? "omp-tool-description" : "font-mono",
							inlineProgress && isPartial && "omp-shimmer-text",
							!summary && "opacity-60",
						)}
						title={description || undefined}
					>
						{summary || `${streamingSummary}…`}
					</span>
				) : (
					<span className="omp-tool-header-spacer flex-1" />
				)}
				<span
					className={cx(
						"omp-tool-status",
						inlineProgress && !isError && status !== "error" && !isAborted
							? "sr-only"
							: "flex shrink-0 items-center gap-1 text-omp-xs text-(--omp-dim)",
					)}
				>
					{status === "running" && runningIndicator === "spinner" ? (
						<Loader2
							aria-hidden
							size={12}
							className="omp-tool-status-icon shrink-0 animate-spin text-(--omp-accent)"
						/>
					) : status === "running" ? (
						<span
							aria-hidden
							className="omp-tool-status-icon h-1.5 w-1.5 shrink-0 rounded-full bg-(--omp-accent)"
						/>
					) : isAborted ? (
						<Ban aria-hidden size={12} className="omp-tool-status-icon shrink-0 text-(--omp-warning)" />
					) : isError || status === "error" ? (
						<X aria-hidden size={12} className="omp-tool-status-icon shrink-0 text-(--omp-error)" />
					) : (
						<Check aria-hidden size={12} className="omp-tool-status-icon shrink-0 text-(--omp-success)" />
					)}
					{statusLabel}
				</span>
				{hasExitCode && (
					<span className="omp-tool-exit hidden shrink-0">{t("tools.bash.exit", { code: exitCode })}</span>
				)}
				{!inlineProgress && duration && (
					<span
						className="omp-tool-duration shrink-0 rounded-md bg-[var(--omp-bg-tertiary)] px-1.5 py-0.5 font-mono text-omp-xxs tabular-nums text-[var(--omp-muted)]" // surface-ok: tiny duration pill
					>
						{duration}
					</span>
				)}
				<ChevronRight
					aria-hidden
					size={13}
					className={cx(
						"omp-tool-chevron omp-disclosure-chevron shrink-0 text-[var(--omp-dim)]",
						expanded && "rotate-90",
					)}
				/>
			</button>
			<Collapse open={expanded}>
				<div className="omp-tool-body border-t border-[var(--omp-border-muted)]/70 px-3.5 py-2.5">
					{isAborted && (
						<div className="mb-1.5 flex items-center gap-1.5 font-mono text-omp-sm text-[var(--omp-warning)]">
							<Ban size={11} className="shrink-0" />
							{t("tools.status.interrupted")}
						</div>
					)}
					{/* A specialized renderer would claim "no matches" for a call that never
					 * returned, so an output-less abort shows only what was asked for. */}
					{isAborted && entry?.result == null && entry?.partialResult == null ? (
						<GenericRenderer args={args} result={null} interrupted />
					) : (
						<Renderer
							args={args}
							result={entry?.result}
							isError={isError}
							isPartial={isPartial}
							partialResult={entry?.partialResult}
							interrupted={isAborted}
						/>
					)}
				</div>
			</Collapse>
		</div>
	);
}
