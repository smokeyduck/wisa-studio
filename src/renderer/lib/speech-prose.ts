import type { Nodes, Root } from "mdast";
import remarkCjkFriendly from "remark-cjk-friendly/parseOnly";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { remarkAutolinkBoundary } from "./remark-autolink-boundary";

const markdown = unified()
	.use(remarkParse)
	.use(remarkCjkFriendly)
	.use(remarkGfm)
	.use(remarkAutolinkBoundary)
	.use(remarkMath, { singleDollarTextMath: false })
	.freeze();
const SPOKEN_CHARACTER = /[\p{L}\p{N}]/u;
const URL_LABEL = /^(?:[a-z][a-z0-9+.-]*:\/\/|www\.|mailto:)/i;
const SENTENCE_END = /[.!?…。，！？：:][\p{Pe}\p{Pf}"']*$/u;

function appendProse(node: Nodes, blocks: string[], inline: string[]): void {
	switch (node.type) {
		case "text":
			inline.push(node.value);
			return;
		case "break":
			inline.push(" ");
			return;
		case "link":
			// Read a descriptive label, not an autolink's literal address.
			if (node.children.length === 1 && node.children[0].type === "text" && URL_LABEL.test(node.children[0].value)) {
				return;
			}
			break;
		case "paragraph":
		case "heading":
		case "tableCell": {
			const parts: string[] = [];
			for (const child of node.children) appendProse(child, blocks, parts);
			const text = parts.join("").replace(/\s+/g, " ").trim();
			if (SPOKEN_CHARACTER.test(text)) blocks.push(text);
			return;
		}
	}
	// Leaves other than text (source code, HTML, images, reference definitions) are visual only.
	if ("children" in node) for (const child of node.children) appendProse(child, blocks, inline);
}

/** Read visible prose rather than Markdown syntax, source code or link destinations. */
export function speechProse(source: string): string {
	const blocks: string[] = [];
	appendProse(markdown.runSync(markdown.parse(source)) as Root, blocks, []);
	if (blocks.length < 2) return blocks[0] ?? "";
	return blocks
		.map((text, index) => (index === blocks.length - 1 || SENTENCE_END.test(text) ? text : `${text}.`))
		.join(" ");
}
