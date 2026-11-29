import { Ban, Check, ChevronRight, CircleAlert, Radio } from "lucide-react";
import { type ReactNode, useId, useLayoutEffect, useMemo, useRef } from "react";
import { cx, sanitizeToolText } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { useToolsStore } from "../../stores/tools";
import { Collapse, CollapseButton } from "../common/Collapse";
import { getToolSummary } from "../tools";
import { executionActivity } from "./execution-activity";

interface ExecutionGroupProps {
	children: ReactNode;
	className?: string;
	backgroundEvents?: number;
	expanded: boolean;
	failureCount?: number;
	live?: boolean;
	thinking?: boolean;
	onExpandedChange: (expanded: boolean) => void;
	stepCount: number;
	toolCallIds: readonly string[];
}

/** A bounded, result-free view of an actual call; the existing cards own its output. */
function ActivityStep({ toolCallId, onOpen }: { toolCallId: string; onOpen: () => void }) {
	const t = useT();
	const entry = useToolsStore(s => s.activeTools.get(toolCallId));
	if (!entry) return null;
	const failed = entry.status === "error" || entry.isError;
	const interrupted = entry.status === "aborted";
	const running = entry.status === "pending" || entry.status === "running";
	const name = sanitizeToolText(entry.toolName).slice(0, 80) || t("tools.generic.unnamed");
	const summary = getToolSummary(entry.toolName, entry.args);
	const status = failed
		? t("tools.status.failed")
		: interrupted
			? t("tools.status.interrupted")
			: running
				? t("chat.process.active")
				: t("chat.process.statusComplete", { total: 1, plural: "" });
	return (
		<li>
			<button
				className="omp-execution-activity-step"
				data-status={failed ? "failed" : interrupted ? "interrupted" : running ? "running" : "complete"}
				onClick={onOpen}
				title={`${name}${summary ? ` · ${summary}` : ""} · ${status}`}
				type="button"
			>
				{failed ? (
					<CircleAlert aria-hidden size={13} />
				) : interrupted ? (
					<Ban aria-hidden size={13} />
				) : running ? (
					<span aria-hidden className="omp-execution-activity-dot" />
				) : (
					<Check aria-hidden size={13} />
				)}
				<span className="omp-execution-activity-name">{name}</span>
				<span className="omp-execution-activity-target">{summary}</span>
				<span className={failed || interrupted ? "omp-execution-activity-status" : "sr-only"}>{status}</span>
			</button>
		</li>
	);
}

/** Execution activity opens details until the phase ends; users can toggle within a phase.
 * ChatStream owns disclosure state across live/final handovers and tab switches. */
export function ExecutionGroup({
	children,
	className,
	backgroundEvents = 0,
	expanded,
	failureCount = 0,
	live = false,
	thinking = false,
	onExpandedChange,
	stepCount,
	toolCallIds,
}: ExecutionGroupProps) {
	const t = useT();
	const detailsId = useId();
	const headerRef = useRef<HTMLButtonElement>(null);
	const openDetails = () => {
		headerRef.current?.focus();
		onExpandedChange(true);
	};
	// A primitive snapshot keeps unrelated/partial-result events from repainting
	// every history group. Only the three visible steps subscribe to call details.
	const snapshot = useToolsStore(s => JSON.stringify(executionActivity(toolCallIds, s.activeTools, live)));
	const activity = useMemo(() => JSON.parse(snapshot) as ReturnType<typeof executionActivity>, [snapshot]);
	const { running, interrupted, active, previewIds, toolSummary } = activity;
	const wasActive = useRef(false);
	useLayoutEffect(() => {
		if (wasActive.current === active) return;
		wasActive.current = active;
		// Synchronize before paint, but leave manual disclosure alone within this phase.
		onExpandedChange(active);
	}, [active, onExpandedChange]);
	const failed = activity.failed + failureCount;
	const state = active ? "running" : failed > 0 ? "failed" : interrupted > 0 ? "interrupted" : "complete";
	const counts = { running, failed, total: stepCount, plural: stepCount === 1 ? "" : "s" };
	const summary =
		active && running === 0
			? [
					t(thinking ? "chat.thinking.live" : "chat.process.active"),
					failed > 0 ? t("chat.process.statusFailed", counts) : "",
				]
					.filter(Boolean)
					.join(" · ")
			: active && failed > 0
				? t("chat.process.statusRunningWithFailures", counts)
				: active
					? t("chat.process.statusRunning", counts)
					: failed > 0
						? t("chat.process.statusFailed", counts)
						: interrupted > 0
							? t("chat.process.interrupted", { count: interrupted })
							: t("chat.process.statusComplete", counts);
	const interruptedLabel =
		interrupted > 0 && (active || failed > 0) ? t("chat.process.interrupted", { count: interrupted }) : undefined;
	const backgroundLabel =
		backgroundEvents > 0 ? t("chat.process.backgroundEvents", { count: backgroundEvents }) : undefined;
	const showPreview = !expanded && previewIds.length > 0;

	return (
		<section className={cx("omp-execution-group", className)} data-state={state}>
			<button
				aria-controls={detailsId}
				ref={headerRef}
				aria-expanded={expanded}
				className="omp-execution-group-header omp-pressable flex w-full min-w-0 items-center gap-1.5 text-left"
				onClick={() => onExpandedChange(!expanded)}
				type="button"
				aria-label={`${t("chat.process.title")}: ${summary}${interruptedLabel ? ` · ${interruptedLabel}` : ""}${backgroundLabel ? ` · ${backgroundLabel}` : ""}`}
			>
				{active ? (
					<span aria-hidden="true" className="omp-execution-group-live-dot omp-working-dot omp-working-dot--sm" />
				) : state === "failed" ? (
					<CircleAlert aria-hidden size={13} />
				) : state === "interrupted" ? (
					<Ban aria-hidden size={13} />
				) : (
					<Check aria-hidden size={13} />
				)}
				<span
					aria-atomic="true"
					aria-live="polite"
					className="omp-execution-group-summary min-w-0 truncate text-omp-xs"
					role="status"
				>
					{summary}
					{interruptedLabel ? ` · ${interruptedLabel}` : ""}
				</span>
				{!expanded && toolSummary && <span className="omp-execution-group-tools truncate">{toolSummary}</span>}
				{backgroundLabel && (
					<span aria-hidden="true" className="omp-execution-group-events" title={backgroundLabel}>
						<Radio size={11} />
						{backgroundEvents}
					</span>
				)}
				<ChevronRight
					aria-hidden
					className={cx("omp-disclosure-chevron shrink-0 text-[var(--omp-dim)]", expanded && "rotate-90")}
					size={12}
				/>
			</button>
			{showPreview && (
				<div className="omp-execution-preview">
					<ul aria-label={t("chat.process.previewLabel")}>
						{previewIds.map(id => (
							<ActivityStep key={id} toolCallId={id} onOpen={openDetails} />
						))}
					</ul>
					<button className="omp-execution-preview-more" onClick={openDetails} type="button">
						{t("chat.process.moreSteps", { count: toolCallIds.length })}
						<ChevronRight aria-hidden size={12} />
					</button>
				</div>
			)}
			<div id={detailsId}>
				<Collapse open={expanded}>
					<div className="omp-execution-group-body">
						{children}
						<CollapseButton
							label={t("chat.process.collapse")}
							onClick={() => {
								headerRef.current?.focus();
								onExpandedChange(false);
							}}
						/>
					</div>
				</Collapse>
			</div>
		</section>
	);
}
