import type { AgentMessage, ImageContent } from "../../../shared/rpc-types";
import { splitAttachmentMentions } from "../../lib/attachment-mentions";

interface Atom {
	kind: "image" | "video" | "paste" | "model" | "skill" | "mention" | "secret";
	label: string;
	preview?: string;
	image?: ImageContent;
	/** One-based attachment id in the provider's namespace, not the message-local media slot. */
	reference?: string;
	slot?: number;
}

export type TranscriptAtom = Atom;

const MAX_NESTING = 64;
const MODEL_AGENT = /^m([1-9]\d*)$/;
const RASTER_MIME: Record<string, true> = {
	"image/png": true,
	"image/jpeg": true,
	"image/gif": true,
	"image/webp": true,
};

function object(value: unknown): Record<string, unknown> | undefined {
	return value !== null && typeof value === "object" && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: undefined;
}

function positiveInteger(value: unknown): value is number {
	return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

export function messageImages(message: AgentMessage): readonly ImageContent[] {
	return Array.isArray(message.content) ? message.content.filter(block => block.type === "image") : [];
}

export function transcriptRasterSource(image: ImageContent | undefined): string | undefined {
	if (!image || !Object.hasOwn(RASTER_MIME, image.mimeType) || typeof image.data !== "string") return;
	const { data } = image;
	if (!/^[a-z\d+/]+={0,2}$/i.test(data) || (data.endsWith("=") ? data.length % 4 !== 0 : data.length % 4 === 1)) {
		return;
	}
	return `data:${image.mimeType};base64,${image.data}`;
}

export function authoredSource(message: AgentMessage): readonly unknown[] | undefined {
	if (message.role === "user") return Array.isArray(message.richText) ? message.richText : undefined;
	if (message.role !== "custom" || message.customType !== "skill-prompt" || message.attribution !== "user") return;
	const details = object(message.details);
	if (Array.isArray(details?.richText)) return details.richText;
	if (Array.isArray(details?.argsRichText)) return details.argsRichText;
}

function modelReference(agent: unknown): string | undefined {
	const id = typeof agent === "string" ? MODEL_AGENT.exec(agent)?.[1] : undefined;
	return id && positiveInteger(Number(id)) ? `$$MDL${id}$$` : undefined;
}

// Preview text is never parsed as Markdown and never used to open files or URLs.
// Keep paste previews bounded without copying a large paste into every reply.
function pastePreview(document: unknown): string {
	const limit = 2_000;
	let text = "";
	let clipped = false;
	const append = (part: unknown, depth: number): void => {
		if (depth > MAX_NESTING || clipped) return;
		if (Array.isArray(part)) {
			for (const child of part) {
				append(child, depth + 1);
				if (clipped) break;
			}
			return;
		}
		const value = object(part);
		if (value?.type === "paste") {
			append(value.content, depth + 1);
			return;
		}
		const plain =
			typeof part === "string"
				? part
				: value?.type === "md" && typeof value.data === "string"
					? value.data
					: (readAtom(value, [], false)?.label ?? "");
		const remaining = limit - text.length;
		text += plain.slice(0, remaining);
		clipped = plain.length > remaining;
	};
	append(document, 0);
	return clipped ? `${text}…` : text;
}

function readAtom(
	value: Record<string, unknown> | undefined,
	images: readonly ImageContent[],
	preview = true,
): Atom | undefined {
	switch (value?.type) {
		case "image":
		case "video": {
			if (!positiveInteger(value.n)) return;
			const n = positiveInteger(value.ref) ? value.ref : value.n;
			return {
				kind: value.type,
				label: `#${n}`,
				reference: `$$${value.type === "image" ? "IMG" : "VID"}${n}$$`,
				slot: value.n,
				image: images[value.n - 1],
			};
		}
		case "paste": {
			if (!positiveInteger(value.n)) return;
			const n = positiveInteger(value.ref) ? value.ref : value.n;
			return {
				kind: "paste",
				label: `#${n}`,
				reference: value.wrapped === true ? `$$ATT${n}$$` : undefined,
				preview: preview ? pastePreview(value.content) : undefined,
			};
		}
		case "model": {
			if (typeof value.name !== "string" || typeof value.selector !== "string") return;
			return {
				kind: "model",
				label: value.name || value.selector,
				preview: value.selector,
				reference: modelReference(value.agent),
			};
		}
		case "skill":
			return typeof value.name === "string" ? { kind: "skill", label: value.name } : undefined;
		case "mention":
			return typeof value.label === "string" ? { kind: "mention", label: value.label } : undefined;
		case "secret":
			return {
				kind: "secret",
				label:
					value.ephemeral !== true && typeof value.id === "string" && /^[a-z\d][a-z\d._-]{0,63}$/.test(value.id)
						? value.id
						: positiveInteger(value.n)
							? `#${value.n}`
							: "",
			};
	}
}

interface AttachmentNotice {
	slot: number;
	ref: number;
	kind: "image" | "video";
}

export interface TranscriptAtomIndex {
	get(reference: string): TranscriptAtom | undefined;
	pendingNotices: readonly AttachmentNotice[];
}

/** Preserve registry scope across virtualized rows, not just the currently mounted messages. */
export function indexTranscriptAtoms(
	messages: readonly AgentMessage[],
	history?: TranscriptAtomIndex,
): TranscriptAtomIndex {
	const references = new Map<string, TranscriptAtom>();
	const notices = history?.pendingNotices.slice() ?? [];
	const remember = (atom: Atom) => {
		if (atom.reference && !references.has(atom.reference)) references.set(atom.reference, atom);
	};
	const scan = (parts: unknown, images: readonly ImageContent[], depth: number): void => {
		if (depth > MAX_NESTING) return;
		if (Array.isArray(parts)) {
			for (const part of parts) scan(part, images, depth + 1);
			return;
		}
		const value = object(parts);
		if (!value) return;
		const atom = readAtom(value, images);
		if (atom) remember(atom);
		if (value.type === "paste") scan(value.content, images, depth + 1);
	};
	for (const message of messages) {
		if (message.role === "assistant") notices.length = 0;
		if (message.optimistic && !message.optimisticDelivered) continue;
		if (message.role === "custom" && message.attribution === "user" && message.display === false) {
			const kind =
				message.customType === "image-attachment"
					? "image"
					: message.customType === "video-attachment"
						? "video"
						: undefined;
			const details = kind && object(message.details);
			if (kind && details && positiveInteger(details.index) && positiveInteger(details.ref)) {
				notices.push({ slot: details.index, ref: details.ref, kind });
			}
		}
		const source = authoredSource(message);
		if (message.role !== "user" && !source) continue;
		if (source || notices.length) {
			const images = messageImages(message);
			if (source) scan(source, images, 0);
			for (const { slot, ref, kind } of notices) {
				const image = images[slot - 1];
				if (!image) continue;
				remember({ kind, label: `#${ref}`, reference: `$$${kind === "image" ? "IMG" : "VID"}${ref}$$`, image });
			}
		}
		notices.length = 0;
	}
	if (history && !references.size && !notices.length && !history.pendingNotices.length) return history;
	return { get: reference => history?.get(reference) ?? references.get(reference), pendingNotices: notices };
}

export interface AuthoredTranscript {
	markdown: string;
	atoms: ReadonlyMap<string, TranscriptAtom>;
	inlineMedia: ReadonlySet<number>;
	files: string[];
}

export function projectAuthoredTranscript(message: AgentMessage): AuthoredTranscript | undefined {
	const source = authoredSource(message);
	if (!source) return;
	const images = messageImages(message);
	const inlineMedia = new Set<number>();
	const parts: (string | Atom)[] = [];
	const appendText = (text: string) => {
		const last = parts.at(-1);
		if (typeof last === "string") parts[parts.length - 1] = last + text;
		else parts.push(text);
	};
	for (const part of source) {
		if (typeof part === "string") appendText(part);
		else {
			const value = object(part);
			if (value?.type === "md" && typeof value.data === "string") appendText(value.data);
			else {
				const atom = readAtom(value, images);
				if (!atom) continue;
				if (atom.slot !== undefined) inlineMedia.add(atom.slot);
				parts.push(atom);
			}
		}
	}
	const last = parts.at(-1);
	const trailing = typeof last === "string" ? splitAttachmentMentions(last) : undefined;
	if (trailing) parts[parts.length - 1] = trailing.body;
	const atoms = new Map<string, TranscriptAtom>();
	let occupiedSeeds: Set<string> | undefined;
	for (const part of parts) {
		if (typeof part !== "string" || !part.includes("\uE000")) continue;
		for (const match of part.matchAll(/\uE000(\d+):/g)) {
			occupiedSeeds ??= new Set();
			occupiedSeeds.add(match[1]!);
		}
	}
	let seed = 0;
	while (occupiedSeeds?.has(String(seed))) seed++;
	let markdown = "";
	for (const part of parts) {
		if (typeof part === "string") markdown += part;
		else {
			const token = `\uE000${seed}:${atoms.size}\uE001`;
			atoms.set(token, part);
			markdown += token;
		}
	}
	return { markdown, atoms, inlineMedia, files: trailing?.paths ?? [] };
}
