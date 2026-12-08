import { Ban, ChevronRight, CircleAlert, Radio } from "lucide-react";
import { type ReactNode, useId, useRef } from "react";
import { useShallow } from "zustand/react/shallow";
import { cx, formatDuration } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { useToolsStore } from "../../stores/tools";
import { Collapse, CollapseButton } from "../common/Collapse";
import { executionActivity } from "./execution-activity";

interface ExecutionGroupProps {
	children: ReactNode;
	className?: string;
	backgroundEvents?: number;
	expanded: boolean;
	failureCount?: number;
	immediateClose?: boolean;
	live?: boolean;
	thinking?: boolean;
	onExpandedChange: (expanded: boolean) => void;
	stepCount: number;
	toolCallIds: readonly string[];
	startedAt?: number;
	endedAt?: number;
}

/** ChatStream owns disclosure across live/final handovers; tool status only describes the steps. */
export function ExecutionGroup({
	children,
	className,
	backgroundEvents = 0,
	expanded,
	failureCount = 0,
	immediateClose = false,
	live = false,
	thinking = false,
	onExpandedChange,
	stepCount,
	toolCallIds,
	startedAt = 0,
	endedAt = 0,
}: ExecutionGroupProps) {
	const t = useT();
	const detailsId = useId();
	const headerRef = useRef<HTMLButtonElement>(null);
	const activity = useToolsStore(useShallow(s => executionActivity(toolCallIds, s.activeTools, live)));
	const { running, interrupted, active } = activity;
	const failed = activity.failed + failureCount;
	const state = active ? "running" : failed > 0 ? "failed" : interrupted > 0 ? "interrupted" : "complete";
	const durationMs = startedAt > 0 ? Math.max(endedAt, activity.endedAt) - startedAt : 0;
	const failedLabel = failed > 0 ? t("chat.process.statusFailed", { failed }) : undefined;
	const interruptedLabel = interrupted > 0 ? t("chat.process.interrupted", { count: interrupted }) : undefined;
	const summary = active
		? t(thinking && running === 0 ? "chat.thinking.live" : "chat.process.active")
		: (failedLabel ??
			interruptedLabel ??
			(durationMs >= 1000
				? t("chat.process.workedFor", {
						duration:
							durationMs < 60_000
								? t("time.secondsShort", { count: Math.floor(durationMs / 1000) })
								: formatDuration(durationMs),
					})
				: t("chat.process.statusComplete", { total: stepCount, plural: stepCount === 1 ? "" : "s" })));
	const moreStatus = [active && failedLabel, (active || failed > 0) && interruptedLabel].filter(Boolean).join(" · ");
	const backgroundLabel =
		backgroundEvents > 0 ? t("chat.process.backgroundEvents", { count: backgroundEvents }) : undefined;

	return (
		<section className={cx("omp-execution-group", className)} data-state={state}>
			<button
				aria-controls={detailsId}
				ref={headerRef}
				aria-expanded={expanded}
				className="omp-execution-group-header"
				onClick={() => onExpandedChange(!expanded)}
				type="button"
				aria-label={`${t("chat.process.title")}: ${summary}${moreStatus ? ` · ${moreStatus}` : ""}${backgroundLabel ? ` · ${backgroundLabel}` : ""}`}
			>
				{state === "failed" ? (
					<CircleAlert aria-hidden size={13} />
				) : state === "interrupted" ? (
					<Ban aria-hidden size={13} />
				) : null}
				<span className="omp-execution-group-summary" role="status">
					<span className={active ? "omp-shimmer-text" : undefined}>{summary}</span>
					{moreStatus && <span className="omp-execution-group-outcome"> · {moreStatus}</span>}
				</span>
				<ChevronRight
					aria-hidden
					className={cx("omp-disclosure-chevron shrink-0", expanded && "rotate-90")}
					size={12}
				/>
				{backgroundLabel && (
					<span aria-hidden="true" className="omp-execution-group-events" title={backgroundLabel}>
						<Radio size={11} />
						{backgroundEvents}
					</span>
				)}
			</button>
			<div id={detailsId}>
				{(expanded || !immediateClose) && (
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
				)}
			</div>
		</section>
	);
}
