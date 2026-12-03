import type { Language } from "./languages";

/** Vietnamese evidence in Latin-script text. Interface language is not evidence. */
const VIETNAMESE_ONLY = /[ăâđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/u;
const VIETNAMESE_PHRASE = /(?:^|[^\p{L}])(?:xin ch[aà]o|ch[aà]o b[aạ]n)(?!\p{L})/u;
const VIETNAMESE_TONED_WORD = /(?:^|[^\p{L}])(?:có|còn|gì|làm|lời|nói|rồi|vào)(?!\p{L})/u;

export type VietnameseVoice = "auto" | "vais1000" | "system";
export const VIETNAMESE_VOICE_PREF = "vietnameseVoice";

export function vietnameseVoicePreference(value: unknown): VietnameseVoice {
	return value === "vais1000" || value === "system" ? value : "auto";
}

/** Unaccented words that are Vietnamese and not English; 2+ of them decides. */
const VIETNAMESE_WORDS: Record<string, true> = {
	anh: true,
	ban: true,
	biet: true,
	cach: true,
	chung: true,
	cua: true,
	duoc: true,
	giup: true,
	khong: true,
	minh: true,
	mot: true,
	nguoi: true,
	nhung: true,
	phai: true,
	roi: true,
	sau: true,
	toi: true,
	trong: true,
	truoc: true,
	viec: true,
	voi: true,
	xong: true,
};

const VIETNAMESE_WORD_MIN = 2;

/** Whether `text` reads as Vietnamese. */
export function looksVietnamese(text: string): boolean {
	const normalized = text.normalize("NFC").toLowerCase();
	if (
		VIETNAMESE_ONLY.test(normalized) ||
		VIETNAMESE_PHRASE.test(normalized) ||
		VIETNAMESE_TONED_WORD.test(normalized)
	) {
		return true;
	}
	let hits = 0;
	for (const word of normalized.split(/[^a-z]+/)) {
		if (VIETNAMESE_WORDS[word] !== true) continue;
		hits += 1;
		if (hits >= VIETNAMESE_WORD_MIN) return true;
	}
	return false;
}

/** Detect distinctive scripts; for ambiguous Latin text retain the dictated Latin language. */
export function detectSpeechLanguage(text: string, dictated: Language = "en"): Language {
	if (/\p{Script=Hiragana}|\p{Script=Katakana}/u.test(text)) return "ja";
	if (/\p{Script=Hangul}/u.test(text)) return "ko";
	if (/\p{Script=Thai}/u.test(text)) return "th";
	if (/\p{Script=Cyrillic}/u.test(text)) return "ru";
	if (looksVietnamese(text)) return "vi";
	if (/\p{Script=Han}/u.test(text)) return dictated === "ja" ? "ja" : "zh";
	return dictated === "fr" || dictated === "de" || dictated === "es" ? dictated : "en";
}
