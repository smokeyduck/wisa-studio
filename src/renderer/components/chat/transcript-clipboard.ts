import type { AgentMessage } from "../../../shared/rpc-types";
import { copyText } from "../../lib/format";
import { authoredSource, messageImages, transcriptRasterSource } from "./transcript-atoms";

interface ClipboardPart {
	atom?: Record<string, unknown>;
	plain: string;
}

const XML_ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const ESCAPE_XML = /[&<>"']/g;
const INLINE = /^[^\x00-\x1f\x7f-\x9f]*$/u;
const MENTION = /^(?:agent|session|git|pr|issue|mcp|ssh):\/\/[^\s"'`()<>\x00-\x1f\x7f]+$/u;

/** Core's text/html clipboard form; no paths, blob handles or branch reference ids are exported. */
export function encodeTranscriptClipboard(message: AgentMessage): { text: string; html: string } | undefined {
	const source = authoredSource(message);
	if (!source) return;
	const images = messageImages(message);
	const nestedMedia = new Set<number>();
	const inline = new Set<number>();
	const collect = (document: unknown, depth = 0): ClipboardPart[] => {
		if (depth > 64) return [];
		const parts: ClipboardPart[] = [];
		const append = (value: unknown, currentDepth: number) => {
			if (currentDepth > 64) return;
			if (typeof value === "string") {
				parts.push({ plain: value });
				return;
			}
			if (Array.isArray(value)) {
				for (const child of value) append(child, currentDepth + 1);
				return;
			}
			if (value === null || typeof value !== "object" || !("type" in value)) return;
			const fields = value as Record<string, unknown>;
			const { type, n, name, selector, agent, label, url, category, id, ephemeral, data, content, wrapped } = fields;
			switch (type) {
				case "md":
					if (typeof data === "string") parts.push({ atom: { type, data }, plain: data });
					break;
				case "image":
				case "video":
					if (typeof n === "number" && Number.isInteger(n) && n > 0 && n <= 65535) {
						parts.push({ atom: { type, n }, plain: "" });
						if (depth > 0) nestedMedia.add(n);
					}
					break;
				case "paste":
					if (typeof n === "number" && Number.isSafeInteger(n) && n > 0) {
						const children = collect(content, currentDepth + 1);
						parts.push({
							atom: {
								type,
								n,
								wrapped: wrapped === true,
								content: children.map(part => part.atom ?? part.plain),
							},
							plain: children.map(part => part.plain).join(""),
						});
					}
					break;
				case "model":
					if (typeof name === "string" && INLINE.test(name) && typeof selector === "string") {
						const pseudonym = typeof agent === "string" && /^m\d+$/.test(agent) ? agent : undefined;
						if (/^[^\s\x00-\x1f\x7f-\x9f]+$/u.test(selector) || (selector === "" && pseudonym)) {
							parts.push({
								atom: { type, name, selector, agent: pseudonym },
								plain: selector ? `^${selector}` : "",
							});
						}
					}
					break;
				case "skill":
					if (typeof name === "string" && INLINE.test(name) && /^[^\s/]+(?:\/[^\s/]+)?$/u.test(name)) {
						parts.push({ atom: { type, name }, plain: `/skill:${name}` });
					}
					break;
				case "mention":
					if (
						typeof url === "string" &&
						MENTION.test(url) &&
						typeof label === "string" &&
						INLINE.test(label) &&
						typeof category === "string" &&
						/^[^\s\x00-\x1f\x7f-\x9f]+$/u.test(category)
					) {
						parts.push({ atom: { type, url, label, category }, plain: url });
					}
					break;
				case "secret": {
					const name =
						ephemeral !== true && typeof id === "string" && /^[a-z\d][a-z\d._-]{0,63}$/.test(id) ? id : "";
					// Never export an ephemeral secret id or an authenticated mask from a session.
					parts.push({
						atom: { type, id: name, ...(ephemeral === true && { ephemeral: true }) },
						plain: name ? `@s:${name}` : "",
					});
					break;
				}
			}
		};
		append(document, depth);
		return parts;
	};
	const parts = collect(source);
	if (!parts.some(part => part.atom)) return;
	const escapeXml = (value: string) => value.replace(ESCAPE_XML, char => XML_ENTITIES[char]!);
	const htmlText = (value: string) => escapeXml(value).replaceAll("\n", "<br>");
	let text = "";
	let html = '<div style="white-space: pre-wrap">';
	for (const { atom, plain } of parts) {
		text += plain;
		if (!atom) {
			html += htmlText(plain);
			continue;
		}
		const attribute = `data-omp-atom="${escapeXml(JSON.stringify(atom))}"`;
		if ((atom.type === "image" || atom.type === "video") && typeof atom.n === "number") {
			const src = transcriptRasterSource(images[atom.n - 1]);
			if (src) {
				inline.add(atom.n);
				html += `<img ${attribute} src="${src}" alt="">`;
				continue;
			}
		}
		html += `<span ${attribute}>${htmlText(plain)}</span>`;
	}
	for (const n of nestedMedia) {
		if (inline.has(n)) continue;
		const src = transcriptRasterSource(images[n - 1]);
		if (src) html += `<img data-omp-image="${n}" hidden src="${src}" alt="">`;
	}
	return { text, html: `${html}</div>` };
}

export async function copyTranscriptMessage(message: AgentMessage, fallback: () => string): Promise<boolean> {
	const rich = encodeTranscriptClipboard(message);
	if (!rich) return copyText(fallback());
	try {
		await navigator.clipboard.write([
			new ClipboardItem({
				"text/plain": new Blob([rich.text], { type: "text/plain" }),
				"text/html": new Blob([rich.html], { type: "text/html" }),
			}),
		]);
		return true;
	} catch {
		return copyText(rich.text);
	}
}
