import { Bot, FileText, Image, KeyRound, type LucideIcon, Sparkles, Tag, Video } from "lucide-react";
import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "../../lib/i18n";
import { MarkdownRenderer } from "../../lib/markdown";
import { PREVIEW_HEIGHT_MD } from "../../lib/preview";
import { useUiStore } from "../../stores/ui";
import { type TranscriptAtom, transcriptRasterSource } from "./transcript-atoms";

export const TranscriptAtomContext = createContext<Pick<ReadonlyMap<string, TranscriptAtom>, "get"> | undefined>(
	undefined,
);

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
	const openImage = atom.image
		? () => {
				const src = transcriptRasterSource(atom.image);
				if (!src) return;
				setAnchor(undefined);
				useUiStore.getState().openImagePreview(src, t("input.attachmentAlt", { index: atom.label.slice(1) }));
			}
		: undefined;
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
			onPointerLeave={
				canPreview
					? event => {
							if (document.activeElement !== event.currentTarget) setAnchor(undefined);
						}
					: undefined
			}
			onKeyDown={
				canPreview
					? event => {
							if (openImage && (event.key === "Enter" || event.key === " ")) {
								event.preventDefault();
								openImage();
								return;
							}
							if (event.key !== "Escape" || !anchor) return;
							event.stopPropagation();
							setAnchor(undefined);
						}
					: undefined
			}
		>
			<Icon aria-hidden size={12} className="shrink-0" />
			<span className="truncate">{atom.label}</span>
			{anchor &&
				(src || atom.preview) &&
				createPortal(
					<span
						className="pointer-events-none fixed z-[70] block rounded-lg border border-(--omp-border) bg-(--omp-bg-elevated) p-2 text-omp-sm text-(--omp-text) shadow-(--omp-shadow-md)"
						id={id}
						ref={previewRef}
						role="tooltip"
						style={{
							top: anchor.bottom + 4,
							left: Math.min(Math.max(anchor.left, 8), window.innerWidth - width - 8),
							width,
						}}
					>
						{src ? (
							<img
								alt={t("input.attachmentAlt", { index: atom.label.slice(1) })}
								className={`${PREVIEW_HEIGHT_MD} w-full object-contain`}
								src={src}
							/>
						) : (
							<span className="line-clamp-[8] font-mono break-words whitespace-pre-wrap">{atom.preview}</span>
						)}
					</span>,
					document.body,
				)}
		</span>
	);
}

export function AssistantTranscriptMarkdown({ content, streaming }: { content: string; streaming?: boolean }) {
	const atoms = useContext(TranscriptAtomContext);
	return (
		<MarkdownRenderer
			content={content}
			streaming={streaming}
			renderTranscriptToken={
				content.includes("$$")
					? token => {
							const atom = atoms?.get(token);
							return atom ? <TranscriptChip atom={atom} /> : undefined;
						}
					: undefined
			}
		/>
	);
}

export function AuthoredTranscriptMarkdown({
	content,
	atoms,
}: {
	content: string;
	atoms: ReadonlyMap<string, TranscriptAtom>;
}) {
	return (
		<MarkdownRenderer
			content={content}
			singleDollarTextMath={false}
			transcriptTokenLabel={atoms.size ? token => atoms.get(token)?.label : undefined}
			renderTranscriptToken={
				atoms.size
					? token => {
							const atom = atoms.get(token);
							return atom ? <TranscriptChip atom={atom} /> : undefined;
						}
					: undefined
			}
		/>
	);
}
