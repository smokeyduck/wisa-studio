import type { ElementContent, Root, RootContent } from "hast";
import { codes } from "micromark-util-symbol";
import type { State, Tokenizer } from "micromark-util-types";
import type { Processor } from "unified";

const WIRE_KINDS: Record<string, true> = { IMG: true, VID: true, ATT: true, MDL: true };
const INLINE_TOKENS = /\$\$(?:IMG|VID|ATT|MDL)[1-9]\d*\$\$|\uE000\d+:\d+\uE001/g;

/** Reserve Core's reference tokens before remark-math gets a chance to consume them. */
export function remarkTranscriptTokens(this: Processor): void {
	const data = this.data();
	data.micromarkExtensions ??= [];
	data.micromarkExtensions.push({ text: { [codes.dollarSign]: { tokenize: tokenizeReference } } });
}

const tokenizeReference: Tokenizer = (effects, ok, nok) => {
	let kind = "";
	return start;

	function start(code: number | null): State | undefined {
		effects.enter("data");
		effects.consume(code);
		return secondDollar;
	}
	function secondDollar(code: number | null): State | undefined {
		if (code !== 36) return nok(code);
		effects.consume(code);
		return readKind;
	}
	function readKind(code: number | null): State | undefined {
		if (code === null || code < 65 || code > 90) return nok(code);
		kind += String.fromCharCode(code);
		effects.consume(code);
		if (kind.length < 3) return readKind;
		return Object.hasOwn(WIRE_KINDS, kind) ? firstDigit : nok;
	}
	function firstDigit(code: number | null): State | undefined {
		if (code === null || code < 49 || code > 57) return nok(code);
		effects.consume(code);
		return remainingDigits;
	}
	function remainingDigits(code: number | null): State | undefined {
		if (code === 36) {
			effects.consume(code);
			return close;
		}
		if (code === null || code < 48 || code > 57) return nok(code);
		effects.consume(code);
		return remainingDigits;
	}
	function close(code: number | null): State | undefined {
		if (code !== 36) return nok(code);
		effects.consume(code);
		effects.exit("data");
		return ok;
	}
};

/** Insert renderer-owned nodes only after the normal HTML sanitizer has run. */
export function rehypeTranscriptTokens(plainLabel?: (token: string) => string | undefined): (tree: Root) => void {
	return tree => splitInlineText(tree.children, plainLabel, true);
}

function splitInlineText(
	children: RootContent[] | ElementContent[],
	plainLabel: ((token: string) => string | undefined) | undefined,
	allowChips: boolean,
): void {
	for (let i = 0; i < children.length; i++) {
		const node = children[i];
		if (node?.type === "element") {
			// No interactive chips inside links or fences. Inline code is fine.
			if (Array.isArray(node.properties.className) && node.properties.className.includes("language-math")) continue;
			const allowChildChips = allowChips && node.tagName !== "a" && node.tagName !== "pre";
			if (allowChildChips || plainLabel) splitInlineText(node.children, plainLabel, allowChildChips);
			continue;
		}
		if (node?.type !== "text") continue;
		let replacement: ElementContent[] | undefined;
		let start = 0;
		for (const match of node.value.matchAll(INLINE_TOKENS)) {
			const value = !allowChips ? plainLabel?.(match[0]) : undefined;
			if (!allowChips && value === undefined) continue;
			replacement ??= [];
			if (match.index > start) replacement.push({ type: "text", value: node.value.slice(start, match.index) });
			replacement.push(
				value === undefined
					? {
							type: "element",
							tagName: "span",
							properties: { dataTranscriptToken: match[0] },
							children: [{ type: "text", value: match[0] }],
						}
					: { type: "text", value },
			);
			start = match.index + match[0].length;
		}
		if (!replacement) continue;
		if (start < node.value.length) replacement.push({ type: "text", value: node.value.slice(start) });
		children.splice(i, 1, ...replacement);
		i += replacement.length - 1;
	}
}
