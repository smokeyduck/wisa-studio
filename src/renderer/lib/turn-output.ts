import type { Nodes } from "mdast";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { HTML_DOCUMENT, OFFICE_DOCUMENT, TABLE_DOCUMENT } from "../../shared/document-preview";
import type { AgentSessionEvent } from "../../shared/rpc-types";
import { isSessionOutputPath } from "../../shared/session-output";
import { VIDEO_EXTENSION } from "../../shared/video-preview";

const markdown = unified().use(remarkParse).freeze();
const IMAGE_EXTENSION = /\.(?:svg|png|jpe?g|gif|webp|avif|bmp|ico)$/i;
const MAX_OUTPUTS = 16;

export function isStyledOutput(path: string): boolean {
	return (
		IMAGE_EXTENSION.test(path) ||
		VIDEO_EXTENSION.test(path) ||
		HTML_DOCUMENT.test(path) ||
		OFFICE_DOCUMENT.test(path) ||
		TABLE_DOCUMENT.test(path)
	);
}

function outputLink(url: string): string | undefined {
	if (isSessionOutputPath(url)) return url.replace(/#L\d+(?:-L?\d+)?$/, "");
	const fileUrl = /^file:\/\/\//i.test(url);
	if (/^(?:[a-z][a-z0-9+.-]*:|[\\/]{2}|#)/i.test(url) && !fileUrl && !/^[a-z]:[\\/]/i.test(url)) return;
	const raw = (fileUrl ? url.slice("file://".length) : url).replace(/[?#].*$/, "");
	try {
		return decodeURIComponent(raw);
	} catch {
		return undefined;
	}
}

/** Only explicit, previewable output links in the final reply. */
export function turnOutputCandidates(event: Extract<AgentSessionEvent, { type: "agent_end" }>): string[] {
	const reply = event.messages?.findLast(message => message.role === "assistant");
	if (!reply || !Array.isArray(reply.content)) return [];

	const paths = new Set<string>();
	function visit(node: Nodes) {
		if (node.type === "link" || node.type === "image") {
			const path = outputLink(node.url);
			if (path && (isStyledOutput(path) || /^artifact:\/\/\d+$/i.test(path))) paths.add(path);
		}
		if ("children" in node) {
			for (const child of node.children) {
				if (paths.size >= MAX_OUTPUTS) break;
				visit(child);
			}
		}
	}
	for (const block of reply.content) {
		if (paths.size >= MAX_OUTPUTS) break;
		if (block.type === "text" && block.text.includes("](")) visit(markdown.parse(block.text));
	}
	return [...paths];
}
