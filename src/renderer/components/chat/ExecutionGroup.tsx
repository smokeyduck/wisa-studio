import { Ban, ChevronRight, CircleAlert, Radio } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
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
	description?: string;
	expanded: boolean;
	failureCount?: number;
	immediateClose?: boolean;
	hasDetails?: boolean;
	live?: boolean;
	liveStartedAt?: number;
	onExpandedChange: (expanded: boolean) => void;
	toolCallIds: readonly string[];
	startedAt?: number;
	endedAt?: number;
}

/** ChatStream owns disclosure across live/final handovers; tool status only describes the steps. */
export function ExecutionGroup({
	children,
	className,
	backgroundEvents = 0,
	description,
	expanded,
	failureCount = 0,
	immediateClose = false,
	hasDetails = true,
	live = false,
	liveStartedAt,
	onExpandedChange,
	toolCallIds,
	startedAt = 0,
	endedAt = 0,
}: ExecutionGroupProps) {
	const t = useT();
	const detailsId = useId();
	const headerRef = useRef<HTMLButtonElement>(null);
	const activity = useToolsStore(useShallow(s => executionActivity(toolCallIds, s.activeTools, live)));
	const { interrupted } = activity;
	const failed = activity.failed + failureCount;
	const state = live ? "running" : failed > 0 ? "failed" : interrupted > 0 ? "interrupted" : "complete";
	const durationMs = startedAt > 0 ? Math.max(endedAt, activity.endedAt) - startedAt : 0;
	const failedLabel = !live && failed > 0 ? t("chat.process.statusFailed", { failed }) : undefined;
	const interruptedLabel = interrupted > 0 ? t("chat.process.interrupted", { count: interrupted }) : undefined;
	const liveDescription = live ? (activity.runningDescription ?? description ?? activity.description) : undefined;
	const [mountedAt] = useState(Date.now);
	const [, tick] = useState(0);
	useEffect(() => {
		if (!live) return;
		const interval = setInterval(() => tick(value => value + 1), 1000);
		return () => clearInterval(interval);
	}, [live]);
	const elapsed = live ? Math.max(0, Date.now() - (liveStartedAt || mountedAt)) : null;
	const duration = (ms: number) =>
		ms < 60_000 ? t("time.secondsShort", { count: Math.floor(ms / 1000) }) : formatDuration(ms);
	const summary = live
		? (liveDescription ?? t("chat.process.active"))
		: durationMs >= 1000
			? t("chat.process.workedFor", { duration: duration(durationMs) })
			: t("chat.process.worked");
	const moreStatus = [failedLabel, interruptedLabel].filter(Boolean).join(" · ");
	const backgroundLabel =
		backgroundEvents > 0 ? t("chat.process.backgroundEvents", { count: backgroundEvents }) : undefined;

	return (
		<section className={cx("omp-execution-group", className)} data-state={state} data-expanded={expanded}>
			<button
				aria-controls={detailsId}
				ref={headerRef}
				aria-expanded={expanded}
				className="omp-execution-group-header"
				disabled={!hasDetails}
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
					<span
						className={cx(
							"omp-execution-group-label",
							live && "omp-shimmer-text",
							liveDescription && "omp-execution-group-label--description",
						)}
						title={liveDescription}
					>
						{summary}
					</span>
					{moreStatus && <span className="omp-execution-group-outcome"> · {moreStatus}</span>}
				</span>
				{elapsed !== null && <span className="omp-execution-group-elapsed">{duration(elapsed)}</span>}
				{hasDetails && (
					<ChevronRight
						aria-hidden
						className={cx("omp-disclosure-chevron shrink-0", expanded && "rotate-90")}
						size={12}
					/>
				)}
				{backgroundLabel && (
					<span aria-hidden="true" className="omp-execution-group-events" title={backgroundLabel}>
						<Radio size={11} />
						{backgroundEvents}
					</span>
				)}
			</button>
			<div id={detailsId} className="omp-execution-detail">
				{hasDetails && (expanded || !immediateClose) && (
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
