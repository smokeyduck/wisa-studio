import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { formatShortClock } from "../../lib/format";
import { useT } from "../../lib/i18n";
import type { ConversationAnchor } from "./chat-stream-utils";

interface ConversationNavigatorProps {
	activeIndex: number;
	anchors: readonly ConversationAnchor[];
	onNavigate: (rowIndex: number) => void;
}

// FreeHand timeline: 10px dots, 16px bars, at most 168px of vertical reach.
function markRanges(count: number): { start: number; end: number }[] {
	let size = 1;
	let bars = 0;
	if (count > 16) {
		for (let groupSize = 2; groupSize <= count - 2; groupSize++) {
			const needed = Math.ceil((count * 10 - 168) / (groupSize * 10 - 16));
			if (needed * groupSize > count - 2) continue;
			size = groupSize;
			bars = needed;
			break;
		}
	}
	const ranges = [];
	for (let start = 0; start < count; ) {
		const end = start + (start < bars * size ? size : 1) - 1;
		ranges.push({ start, end });
		start = end + 1;
	}
	return ranges;
}

export function ConversationNavigator({ activeIndex, anchors, onNavigate }: ConversationNavigatorProps) {
	const t = useT();
	const [previewStart, setPreviewStart] = useState<number | null>(null);
	const buttons = useRef<Array<HTMLButtonElement | null>>([]);
	const previewPanel = useRef<HTMLDivElement>(null);
	const previewList = useRef<HTMLDivElement>(null);
	const ranges = useMemo(() => markRanges(anchors.length), [anchors.length]);
	const previewIndex = ranges.findIndex(range => range.start === previewStart);
	useLayoutEffect(() => {
		const mark = buttons.current[previewIndex];
		const panel = previewPanel.current;
		const rail = panel?.parentElement;
		if (!mark || !panel || !rail) return;
		const place = () => {
			const box = rail.getBoundingClientRect();
			const height = panel.offsetHeight;
			const top = mark.getBoundingClientRect().y - box.y - height / 2;
			panel.style.top = `${Math.max(0, Math.min(top, box.height - height))}px`;
		};
		place();
		const observer = new ResizeObserver(place);
		observer.observe(rail);
		observer.observe(panel);
		return () => observer.disconnect();
	}, [previewIndex]);
	if (anchors.length < 2) return null;
	const preview = ranges[previewIndex];
	const first = preview ? anchors[preview.start] : undefined;
	const label = (anchor: ConversationAnchor) => anchor.preview || t("chat.navigator.imagePrompt");
	const jump = (index: number) => {
		setPreviewStart(null);
		onNavigate(anchors[index]!.rowIndex);
	};
	return (
		<nav
			className="omp-conversation-nav"
			aria-label={t("chat.navigator.label")}
			onMouseLeave={event => {
				if (!event.currentTarget.contains(document.activeElement)) setPreviewStart(null);
			}}
			onBlur={event => {
				if (!event.currentTarget.contains(event.relatedTarget)) setPreviewStart(null);
			}}
			onKeyDown={event => {
				if (event.key === "Escape" && !event.nativeEvent.isComposing && preview) {
					event.preventDefault();
					event.stopPropagation();
					buttons.current[previewIndex]?.focus({ preventScroll: true });
					setPreviewStart(null);
				}
			}}
		>
			<div className="omp-conversation-nav-stack">
				{ranges.map(({ start, end }, index) => {
					const active = Math.max(0, activeIndex) >= start && Math.max(0, activeIndex) <= end;
					return (
						<button
							key={anchors[start]!.key}
							ref={element => {
								buttons.current[index] = element;
							}}
							type="button"
							aria-current={active ? "step" : undefined}
							aria-label={t("chat.navigator.jumpTo", {
								current: start === end ? start + 1 : `${start + 1}–${end + 1}`,
								total: anchors.length,
								preview: label(anchors[start]!),
							})}
							aria-expanded={previewStart === start}
							tabIndex={active ? 0 : -1}
							className="omp-conversation-nav-marker"
							data-group={start !== end || undefined}
							onClick={() => jump(start)}
							onFocus={() => setPreviewStart(start)}
							onMouseEnter={() => setPreviewStart(start)}
							onKeyDown={event => {
								let next: number | undefined;
								if (event.key === "ArrowUp") next = Math.max(0, index - 1);
								else if (event.key === "ArrowDown") next = Math.min(ranges.length - 1, index + 1);
								else if (event.key === "Home") next = 0;
								else if (event.key === "End") next = ranges.length - 1;
								if (next !== undefined) {
									event.preventDefault();
									buttons.current[next]?.focus();
								} else if (event.key === "ArrowRight" && end !== start) {
									event.preventDefault();
									previewList.current?.querySelector("button")?.focus();
								}
							}}
						/>
					);
				})}
			</div>
			{preview && first && (
				<div className="omp-conversation-nav-preview" ref={previewPanel}>
					<p>{label(first)}</p>
					<div className="omp-conversation-nav-preview-kicker">
						<span>
							{t("chat.navigator.turn", {
								current:
									preview.start === preview.end
										? preview.start + 1
										: `${preview.start + 1}–${preview.end + 1}`,
								total: anchors.length,
							})}
						</span>
						{first.timestamp && <time>{formatShortClock(first.timestamp)}</time>}
					</div>
					{preview.start !== preview.end && (
						<div className="omp-conversation-nav-list" ref={previewList}>
							{anchors.slice(preview.start, preview.end + 1).map((anchor, offset) => (
								<button key={anchor.key} type="button" onClick={() => jump(preview.start + offset)}>
									{anchor.timestamp && <time>{formatShortClock(anchor.timestamp)}</time>}
									<span>{label(anchor)}</span>
								</button>
							))}
						</div>
					)}
				</div>
			)}
		</nav>
	);
}
