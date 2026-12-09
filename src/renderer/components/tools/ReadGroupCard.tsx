/**
 * One read renders as a normal inspectable tool step. Consecutive reads
 * fold into a read group with individual tool steps inside.
 */

import { Ban, Check, ChevronRight, Loader2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { cx, durationBetween } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { useNowTick } from "../../lib/now-tick";
import { mergeReadGroupEntries, type ReadGroupEntry, type ReadGroupUsage } from "../../lib/read-group";
import { useToolsStore } from "../../stores/tools";
import { useUiStore } from "../../stores/ui";
import { UsageRow } from "../chat/UsageRow";
import { Collapse } from "../common/Collapse";
import { type RunningIndicator, ToolCard } from "./ToolCard";

export function ReadGroupCard({
	entries,
	inset,
	runningIndicator = "spinner",
	usage,
}: {
	entries: ReadGroupEntry[];
	inset?: boolean;
	runningIndicator?: RunningIndicator;
	/** Usage carried from fully-consumed assistant turns (TUI parity). */
	usage?: ReadGroupUsage[];
}) {
	const pad = inset ? "py-0.5" : "ps-(--omp-editorial-inset) pe-(--omp-editorial-edge) py-0.5";
	if (entries.length === 1) {
		const entry = entries[0]!;
		return (
			<div className={cx("omp-read-group omp-read-group-single", pad)}>
				<ToolCard
					toolCallId={entry.toolKey}
					toolName="read"
					args={entry.args}
					runningIndicator={runningIndicator}
				/>
				{usage?.map((item, index) => (
					<UsageRow key={index} message={item} />
				))}
			</div>
		);
	}
	return <GroupedReads entries={entries} pad={pad} runningIndicator={runningIndicator} usage={usage} />;
}

function GroupedReads({
	entries,
	pad,
	runningIndicator,
	usage,
}: {
	entries: ReadGroupEntry[];
	pad: string;
	runningIndicator: RunningIndicator;
	usage?: ReadGroupUsage[];
}) {
	const t = useT();
	const expandAll = useUiStore(s => s.toolsExpandAll);
	const [open, setOpen] = useState(expandAll.expanded);
	useEffect(() => setOpen(expandAll.expanded), [expandAll]);
	const rows = mergeReadGroupEntries(entries);
	// A primitive snapshot avoids updates from unrelated tools in the store.
	const snapshot = useToolsStore(s => {
		let pending = false;
		let failed = false;
		let aborted = false;
		let start = Infinity;
		let end = 0;
		for (const item of entries) {
			const entry = s.activeTools.get(item.toolKey);
			if (!entry) continue;
			pending ||= entry.status === "pending" || entry.status === "running";
			failed ||= entry.status === "error" || entry.isError;
			aborted ||= entry.status === "aborted";
			start = Math.min(start, entry.startTime);
			end = Math.max(end, entry.endTime ?? 0);
		}
		return `${pending ? 1 : 0}|${failed ? 1 : 0}|${aborted ? 1 : 0}|${start}|${end}`;
	});
	const [pending, failed, aborted, start, end] = snapshot.split("|").map(Number);
	const status = pending ? "running" : failed ? "error" : aborted ? "aborted" : "done";
	const now = useNowTick(Boolean(pending));
	const duration = Number.isFinite(start) ? durationBetween(start, pending ? now : end || start) : null;
	const statusLabel = t(
		pending
			? "chat.exec.running"
			: failed
				? "tools.status.failed"
				: aborted
					? "tools.status.interrupted"
					: "tools.task.badge.done",
	);

	return (
		<div
			className={cx("omp-read-group omp-work-step", pad)}
			data-tool-status={status}
			data-tool-error={failed ? "true" : undefined}
		>
			<button
				type="button"
				aria-expanded={open}
				onClick={() => setOpen(value => !value)}
				className="omp-read-group-header flex w-full items-center gap-2 rounded-lg border border-(--omp-border-muted) bg-transparent px-3 py-1.5 text-left text-omp-md text-(--omp-muted) hover:border-(--omp-border) hover:text-(--omp-text)"
			>
				<span className="shrink-0 font-medium text-(--omp-text)">
					{t("tools.read.label")} ({entries.length})
				</span>
				<span className="omp-read-group-summary min-w-0 flex-1 truncate font-mono text-omp-xs text-(--omp-dim)">
					{rows.length === 1 ? rows[0]!.path : t("readGroup.files", { count: rows.length })}
				</span>
				<span className="omp-tool-status flex shrink-0 items-center gap-1 text-omp-xs text-(--omp-dim)">
					{pending && runningIndicator === "spinner" ? (
						<Loader2
							aria-hidden
							size={12}
							className="omp-read-group-status-icon shrink-0 animate-spin text-(--omp-accent)"
						/>
					) : pending ? (
						<span
							aria-hidden
							className="omp-read-group-status-icon h-1.5 w-1.5 shrink-0 rounded-full bg-(--omp-accent)"
						/>
					) : failed ? (
						<X aria-hidden size={12} className="omp-read-group-status-icon shrink-0 text-(--omp-error)" />
					) : aborted ? (
						<Ban aria-hidden size={12} className="omp-read-group-status-icon shrink-0 text-(--omp-warning)" />
					) : (
						<Check aria-hidden size={12} className="omp-read-group-status-icon shrink-0 text-(--omp-success)" />
					)}
					{statusLabel}
				</span>
				{duration && (
					<span className="omp-tool-duration shrink-0 text-omp-xs tabular-nums text-(--omp-dim)">{duration}</span>
				)}
				<ChevronRight
					aria-hidden
					size={12}
					className={cx("omp-disclosure-chevron shrink-0", open && "rotate-90")}
				/>
			</button>
			<Collapse open={open}>
				<div className="omp-read-group-body ml-6 mt-1 space-y-1.5">
					{entries.map(entry => (
						<ToolCard
							key={entry.toolKey}
							toolCallId={entry.toolKey}
							toolName="read"
							args={entry.args}
							runningIndicator="dot"
						/>
					))}
				</div>
			</Collapse>
			{usage?.map((item, index) => (
				<UsageRow key={index} message={item} />
			))}
		</div>
	);
}
