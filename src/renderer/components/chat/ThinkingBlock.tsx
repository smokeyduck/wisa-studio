import { Brain, ChevronRight, LoaderCircle } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ThinkingLevel } from "../../../shared/rpc-types";
import { STREAM_FORMAT_FLUSH_MS, useThrottledText } from "../../hooks/use-throttled-text";
import { useDisplayPreference } from "../../lib/display-preferences";
import { cx, durationBetween } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { MarkdownRenderer } from "../../lib/markdown";
import { formatThinkingForDisplay, hasDisplayableThinking } from "../../lib/thinking";
import { useMessagesStore } from "../../stores/messages";
import { useModelStore } from "../../stores/model";
import { useUiStore } from "../../stores/ui";
import { Collapse, CollapseButton } from "../common/Collapse";
import { StreamingMarkdown } from "./StreamingText";

export interface ThinkingBlockProps {
	/** Finalized thinking text (from a completed message). */
	text?: string;
	/** Render the live streamingThinking buffer instead of `text`. */
	live?: boolean;
	/** Start/end (epoch ms or ISO) for the duration badge. */
	startTime?: number | string;
	endTime?: number | string;
	/** Override the accent level; defaults to the model store's thinkingLevel. */
	level?: ThinkingLevel;
}

export function ThinkingBlock({ text, live = false, startTime, endTime, level }: ThinkingBlockProps) {
	const t = useT();
	// Finalized blocks must not subscribe to the live buffer: every thinking
	// delta would re-render every mounted history block in the window.
	const streamingThinking = useMessagesStore(s => (live ? s.streamingThinking : ""));
	const reasoning = useMessagesStore(s => live && s.streamingReasoning);
	const storeLevel = useModelStore(s => s.thinkingLevel);
	const hideThinkingBlock = useDisplayPreference("hideThinkingBlock");
	const proseOnly = useDisplayPreference("proseOnlyThinking");
	const thinkingExpanded = useUiStore(s => s.thinkingExpanded);
	// A manual toggle holds until the phase changes. The preference remains the
	// default for completed traces, not for a partial reply still arriving.
	const defaultOpen = live ? reasoning : thinkingExpanded;
	const [open, setOpen] = useState(defaultOpen);
	useEffect(() => setOpen(defaultOpen), [defaultOpen]);

	const content = live ? streamingThinking : (text ?? "");
	// Keep format/parse work off the raw delta cadence and skip it when hidden.
	const displayContent = useThrottledText(hideThinkingBlock ? "" : content, reasoning ? STREAM_FORMAT_FLUSH_MS : 0);
	const formatted = useMemo(() => formatThinkingForDisplay(displayContent, proseOnly), [displayContent, proseOnly]);

	const bodyRef = useRef<HTMLDivElement>(null);
	const following = useRef(true);
	const followLive = reasoning && open && !hideThinkingBlock;
	useLayoutEffect(() => {
		if (!followLive) {
			following.current = true;
			return;
		}
		const body = bodyRef.current;
		if (body && formatted && following.current) body.scrollTop = body.scrollHeight;
	}, [followLive, formatted]);

	const resolvedLevel: ThinkingLevel = level ?? storeLevel ?? "medium";
	// Theme tokens only go up to xhigh; "max" shares its color.
	const tokenLevel = resolvedLevel === "max" ? "xhigh" : resolvedLevel;
	const duration = durationBetween(startTime, endTime);

	if (!content) return null;

	if (hideThinkingBlock) {
		if (!reasoning) return null;
		return (
			<div
				className="omp-thinking-block omp-thinking-block--pulse mb-2 flex items-center gap-1.5 overflow-hidden rounded-md border-l-2 px-2 py-1 text-omp-sm"
				style={{ borderLeftColor: `var(--omp-thinking-${tokenLevel})` }}
			>
				<LoaderCircle
					aria-hidden="true"
					className="shrink-0 motion-safe:animate-spin"
					size={14}
					style={{ color: `var(--omp-thinking-${tokenLevel})` }}
				/>
				<span className="font-medium text-[var(--omp-muted)]">{t("chat.thinking.live")}</span>
			</div>
		);
	}

	if (!hasDisplayableThinking(content, formatted)) return null;

	let countLabel: string | undefined;
	if (!reasoning) {
		const words = formatted.trim().split(/\s+/).length;
		const lines = formatted.split("\n").length;
		countLabel = `${t("chat.thinking.words", { count: words.toLocaleString(), plural: words === 1 ? "" : "s" })} - ${t("chat.thinking.lines", { count: lines.toLocaleString(), plural: lines === 1 ? "" : "s" })}`;
	}

	return (
		<div className="omp-thinking-block mb-2 w-fit max-w-full">
			<button
				type="button"
				aria-expanded={open}
				aria-label={t(open ? "chat.thinking.hide" : "chat.thinking.show")}
				onClick={() => setOpen(v => !v)}
				className="omp-thinking-header flex w-full items-center gap-1.5 px-2.5 py-1 text-left text-omp-sm text-[var(--omp-muted)] focus-visible:-outline-offset-2"
			>
				<ChevronRight
					aria-hidden
					className={cx("omp-thinking-chevron omp-disclosure-chevron", open && "rotate-90")}
					size={12}
				/>
				<Brain
					aria-hidden
					size={12}
					className="omp-thinking-brain"
					style={{ color: `var(--omp-thinking-${tokenLevel})` }}
				/>
				<span className="omp-thinking-state font-medium text-(--omp-text-secondary)">
					{t(reasoning ? "chat.thinking.live" : "chat.thinking.done")}
				</span>
				<span className="omp-thinking-level text-(--omp-dim)">{t(`input.thinking.name.${resolvedLevel}`)}</span>
				{countLabel && <span className="omp-thinking-count tabular-nums text-[var(--omp-dim)]">{countLabel}</span>}
				{duration && (
					<span className="omp-thinking-duration ml-auto tabular-nums text-[var(--omp-dim)]">{duration}</span>
				)}
			</button>
			<Collapse open={open}>
				<div
					ref={bodyRef}
					className="omp-thinking-body max-h-64 overflow-y-auto [overflow-anchor:none] px-3 pb-2 font-mono text-omp-sm leading-[1.45] text-[var(--omp-muted)]"
					onScroll={
						followLive
							? event => {
									const body = event.currentTarget;
									following.current = body.scrollHeight - body.clientHeight - body.scrollTop <= 2;
								}
							: undefined
					}
				>
					{reasoning ? (
						<StreamingMarkdown content={formatted} throttle={false} />
					) : (
						<MarkdownRenderer content={formatted} />
					)}
				</div>
				<div className="px-3 pb-2">
					<CollapseButton label={t("chat.thinking.collapse")} onClick={() => setOpen(false)} />
				</div>
			</Collapse>
		</div>
	);
}
