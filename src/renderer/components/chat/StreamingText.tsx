import { memo, useLayoutEffect, useMemo, useRef } from "react";
import { STREAM_FORMAT_FLUSH_MS, useThrottledText } from "../../hooks/use-throttled-text";
import { MarkdownRenderer } from "../../lib/markdown";
import { createStreamingMarkdownSegmenter, presentStreamingTail } from "../../lib/streaming-markdown";
import { useMessagesStore } from "../../stores/messages";
import { AssistantTranscriptMarkdown } from "./TranscriptAtoms";

/** Past this many tail characters, re-parsing every frame costs more than the cadence buys. */
const LARGE_TAIL_CHARS = 8_000;
const LARGE_TAIL_FLUSH_MS = 120;

/** Deepest last element that still carries text — where the next character will appear. */
function lastTextElement(root: Element): Element | null {
	let node: Element | null = root;
	while (node) {
		let next: Element | null = null;
		for (let child: Element | null = node.lastElementChild; child; child = child.previousElementSibling) {
			if (child.textContent?.trim()) {
				next = child;
				break;
			}
		}
		if (!next) return node === root ? null : node;
		node = next;
	}
	return null;
}

/**
 * Shared presentation for streaming replies and reasoning. Finished Markdown
 * blocks are reused while unfinished syntax in the growing tail is closed or
 * held back. Reasoning supplies text that was throttled before formatting.
 */
export const StreamingMarkdown = memo(function StreamingMarkdown({
	content,
	throttle = true,
	assistant = false,
}: {
	content: string;
	throttle?: boolean;
	assistant?: boolean;
}) {
	const tailLength = useRef(0);
	const interval = tailLength.current > LARGE_TAIL_CHARS ? LARGE_TAIL_FLUSH_MS : STREAM_FORMAT_FLUSH_MS;
	const throttled = useThrottledText(content, throttle ? interval : 0);
	const text = throttle ? throttled : content;
	const segment = useMemo(createStreamingMarkdownSegmenter, []);
	const segments = useMemo(() => segment(text), [segment, text]);
	const tail = useMemo(() => presentStreamingTail(segments.tail), [segments.tail]);
	const Renderer = assistant ? AssistantTranscriptMarkdown : MarkdownRenderer;
	const blocks = useMemo(
		() =>
			segments.blocks.map(block => (
				<div className="omp-streaming-block" key={block.end}>
					<Renderer content={block.content} />
				</div>
			)),
		[Renderer, segments.blocks],
	);
	const rootRef = useRef<HTMLDivElement>(null);
	const caretRef = useRef<Element | null>(null);

	// The caret rides the end of the last rendered line, inside whatever block
	// (paragraph, list item, table cell, code) is growing.
	useLayoutEffect(() => {
		tailLength.current = segments.tail.length;
		const root = rootRef.current;
		const target = root ? lastTextElement(root) : null;
		if (target === caretRef.current) return;
		caretRef.current?.removeAttribute("data-omp-caret");
		target?.setAttribute("data-omp-caret", "");
		caretRef.current = target;
	}, [segments]);

	if (!content) return null;

	return (
		<div className="omp-streaming" ref={rootRef}>
			{blocks}
			<div className="omp-streaming-tail">
				{tail.markdown && <Renderer content={tail.markdown} streaming />}
				{tail.plain && <div className="omp-streaming-plain">{tail.plain}</div>}
			</div>
		</div>
	);
});

export function StreamingText({ replyText = "" }: { replyText?: string }) {
	const content = useMessagesStore(s => s.streamingText);
	return (
		<StreamingMarkdown content={replyText ? `${content}${content ? "\n\n" : ""}${replyText}` : content} assistant />
	);
}
