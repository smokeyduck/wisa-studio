import { Bot, FileText, Image, KeyRound, type LucideIcon, Sparkles, Tag, Video } from "lucide-react";
import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "../../lib/i18n";
import { MarkdownRenderer } from "../../lib/markdown";
import { PREVIEW_HEIGHT_MD } from "../../lib/preview";
import { useUiStore } from "../../stores/ui";
import { type TranscriptAtom, transcriptRasterSource } from "./transcript-atoms";


const ICON: Record<TranscriptAtom["kind"], LucideIcon> = {
	image: Image,
	video: Video,
	paste: FileText,
	model: Bot,
	skill: Sparkles,
	mention: Tag,
	secret: KeyRound,
};

const CHIP_COLOR: Record<TranscriptAtom["kind"], string> = {
	image: "var(--omp-success)",
	video: "var(--omp-md-link)",
	paste: "var(--omp-accent)",
	model: "var(--omp-md-link)",
	skill: "var(--omp-custom-msg-label)",
	mention: "var(--omp-accent)",
	secret: "var(--omp-warning)",
};

function TranscriptChip({ atom }: { atom: TranscriptAtom }) {
	const t = useT();
	const Icon = ICON[atom.kind];
	const id = useId();
	const [anchor, setAnchor] = useState<DOMRect>();
	const previewRef = useRef<HTMLSpanElement>(null);
	const canPreview = Boolean(atom.image || atom.preview);
	useEffect(() => {
		if (!anchor) return;
		const close = () => setAnchor(undefined);
		window.addEventListener("scroll", close, true);
		window.addEventListener("blur", close);
		return () => {
			window.removeEventListener("scroll", close, true);
			window.removeEventListener("blur", close);
		};
	}, [anchor]);
	useLayoutEffect(() => {
		const preview = previewRef.current;
		if (!anchor || !preview) return;
		const height = preview.getBoundingClientRect().height;
		if (anchor.bottom + height + 8 > window.innerHeight) {
			preview.style.top = `${Math.max(8, anchor.top - height - 4)}px`;
		}
	}, [anchor]);

	const src = anchor ? transcriptRasterSource(atom.image) : undefined;
	const width = anchor ? Math.min(288, window.innerWidth - 16) : 0;
	return (
		<span
			aria-label={atom.reference}
			aria-describedby={anchor ? id : undefined}
			className="inline-flex max-w-full items-center gap-1 rounded border border-current px-1 py-0.5 align-middle font-mono text-[0.9em] leading-none"
			data-transcript-chip={atom.kind}
			role={openImage ? "button" : undefined}
			onClick={openImage}
			style={{ color: CHIP_COLOR[atom.kind] }}
			tabIndex={canPreview ? 0 : undefined}
			onBlur={canPreview ? () => setAnchor(undefined) : undefined}
			onFocus={canPreview ? event => setAnchor(event.currentTarget.getBoundingClientRect()) : undefined}
			onPointerEnter={canPreview ? event => setAnchor(event.currentTarget.getBoundingClientRect()) : undefined}
		>
			<Icon aria-hidden size={12} className="shrink-0" />
			<span className="truncate">{atom.label}</span>
		</span>
	);
}

export function AssistantTranscriptMarkdown({ content, streaming }: { content: string; streaming?: boolean }) {
	const atoms = useContext(TranscriptAtomContext);
	return (
		<MarkdownRenderer
			content={content}
			streaming={streaming}
		/>
	);
}

	return (
		<MarkdownRenderer
			content={content}
			singleDollarTextMath={false}
			transcriptTokenLabel={atoms.size ? token => atoms.get(token)?.label : undefined}
		/>
	);
}
