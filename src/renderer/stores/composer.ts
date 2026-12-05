/**
 * Composer content. Lives in a store (not InputArea-local state) so session
 * tabs can keep text and attachments together.
 *
 * `setDraft` replaces a draft; `editDraft` keeps the dictated portions that
 * survive an in-place edit.
 */
import { createStore } from "zustand/vanilla";
import type { Language } from "../../shared/languages";
import type { ImageContent } from "../../shared/rpc-types";
import { createScopedStoreApi, useScopedStore } from "./session-runtime-context";

export interface ComposerImage {
	content: ImageContent;
	preview: string;
}

export interface ComposerFile {
	name: string;
	mention: string;
	path?: string;
}

export const composerFileKey = (file: ComposerFile): string => file.path ?? file.mention;

export function mergeComposerFiles(first: ComposerFile[], second: ComposerFile[]): ComposerFile[] {
	return [...new Map([...first, ...second].map(file => [composerFileKey(file), file])).values()];
}

type DraftRange = { start: number; end: number };
type DraftUpdate = string | ((current: string) => string);

/** A surviving span of dictated text (UTF-16 offsets), in commit order. */
export type DraftVoiceRange = DraftRange & { language: Language };

function draftWithVoice(draft: string, ranges: readonly DraftVoiceRange[]) {
	const draftVoiceRanges = ranges.filter(range => draft.slice(range.start, range.end).trim());
	return { draft, draftVoiceRanges, draftVoiceLanguage: draftVoiceRanges.at(-1)?.language };
}

function editedRange(before: string, after: string): DraftRange {
	let start = 0;
	while (start < before.length && start < after.length && before[start] === after[start]) start++;
	let end = before.length;
	let afterEnd = after.length;
	while (end > start && afterEnd > start && before[end - 1] === after[afterEnd - 1]) {
		end--;
		afterEnd--;
	}
	return { start, end };
}

function editDraftWithVoice(state: ComposerStore, draft: string, replaced?: DraftRange, language?: Language) {
	if (!language && state.draftVoiceRanges.length === 0) return { draft };
	const shift = draft.length - state.draft.length;
	// Autocorrect and IME may edit outside the selection reported by beforeinput.
	const { start, end } =
		replaced &&
		replaced.start >= 0 &&
		replaced.end <= state.draft.length &&
		replaced.end + shift >= replaced.start &&
		state.draft.slice(0, replaced.start) === draft.slice(0, replaced.start) &&
		state.draft.slice(replaced.end) === draft.slice(replaced.end + shift)
			? replaced
			: editedRange(state.draft, draft);
	const ranges: DraftVoiceRange[] = [];
	for (const range of state.draftVoiceRanges) {
		if (range.start < start) ranges.push({ ...range, end: Math.min(range.end, start) });
		if (range.end > end) ranges.push({ ...range, start: Math.max(range.start, end) + shift, end: range.end + shift });
	}
	if (language) ranges.push({ start, end: end + shift, language });
	return draftWithVoice(draft, ranges);
}

export interface ComposerStore {
	draft: string;
	draftVoiceLanguage?: Language;
	draftVoiceRanges: readonly DraftVoiceRange[];
	sending: boolean;
	submissionUncertain: boolean;
	protectingPaste: symbol | null;
	setSending: (value: boolean) => void;
	setSubmissionUncertain: (value: boolean) => void;
	images: ComposerImage[];
	pendingImageReads: number;
	imageReadEpoch: number;
	readImages: (read: () => Promise<ComposerImage[]>) => Promise<void>;
	files: ComposerFile[];
	setDraft: (next: DraftUpdate, voiceLanguage?: Language) => void;
	editDraft: (next: DraftUpdate, replaced?: DraftRange, voiceLanguage?: Language) => void;
	setImages: (next: ComposerImage[] | ((current: ComposerImage[]) => ComposerImage[])) => void;
	addFiles: (files: ComposerFile[]) => void;
	removeFile: (key: string) => void;
	reset: () => void;
}

export const createComposerStore = () =>
	createStore<ComposerStore>()((set, get) => ({
		draft: "",
		draftVoiceLanguage: undefined,
		draftVoiceRanges: [],
		sending: false,
		submissionUncertain: false,
		protectingPaste: null,
		setSending: sending => set({ sending }),
		setSubmissionUncertain: submissionUncertain => set({ submissionUncertain }),
		images: [],
		pendingImageReads: 0,
		imageReadEpoch: 0,
		readImages: async read => {
			const epoch = get().imageReadEpoch;
			set(state => ({ pendingImageReads: state.pendingImageReads + 1 }));
			let images: ComposerImage[] = [];
			try {
				images = await read();
			} finally {
				set(state =>
					state.imageReadEpoch === epoch
						? {
								images: images.length > 0 ? [...state.images, ...images] : state.images,
								pendingImageReads: state.pendingImageReads - 1,
							}
						: state,
				);
			}
		},
		files: [],
		setDraft: (next, voiceLanguage) =>
			set(state => {
				const draft = typeof next === "function" ? next(state.draft) : next;
				return draftWithVoice(
					draft,
					voiceLanguage ? [{ start: 0, end: draft.length, language: voiceLanguage }] : [],
				);
			}),
		editDraft: (next, replaced, voiceLanguage) =>
			set(state => {
				const draft = typeof next === "function" ? next(state.draft) : next;
				return editDraftWithVoice(state, draft, replaced, voiceLanguage);
			}),
		setImages: next => set(state => ({ images: typeof next === "function" ? next(state.images) : next })),
		addFiles: files => set(state => ({ files: mergeComposerFiles(state.files, files) })),
		removeFile: key => set(state => ({ files: state.files.filter(file => composerFileKey(file) !== key) })),
		reset: () =>
			set(state => ({
				draft: "",
				images: [],
				draftVoiceLanguage: undefined,
				draftVoiceRanges: [],
				files: [],
				sending: false,
				submissionUncertain: false,
				protectingPaste: null,
				pendingImageReads: 0,
				imageReadEpoch: state.imageReadEpoch + 1,
			})),
	}));

const defaultComposerStore = createComposerStore();
function useComposer(): ComposerStore;
function useComposer<U>(selector: (state: ComposerStore) => U): U;
function useComposer<U = ComposerStore>(selector?: (state: ComposerStore) => U): U {
	return useScopedStore("composer", defaultComposerStore, selector);
}
export const useComposerStore = Object.assign(useComposer, createScopedStoreApi("composer", defaultComposerStore));
