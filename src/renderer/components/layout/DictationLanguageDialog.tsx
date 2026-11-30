import { isLanguage, LANGUAGES } from "../../../shared/languages";
import { useT } from "../../lib/i18n";
import { Button } from "../common/Button";
import { Modal } from "../common/Modal";
import type { ComposerDictation } from "./use-dictation";

export function DictationLanguageDialog({ dictation }: { dictation: ComposerDictation }) {
	const t = useT();
	const { picker, selectLanguage, confirmLanguage, dismissLanguage } = dictation;
	const starting = picker?.mode === "start";
	return (
		<Modal
			open={picker !== null}
			onClose={dismissLanguage}
			size="sm"
			title={t(starting ? "voice.dictation.confirmTitle" : "voice.dictation.language")}
		>
			{starting && <p className="mb-4 text-omp-md text-(--omp-muted)">{t("voice.dictation.confirmMessage")}</p>}
			<label className="block">
				<span className="mb-1.5 block text-omp-md font-medium text-(--omp-text-secondary)">
					{t("voice.dictation.language")}
				</span>
				<select
					className="h-10 w-full rounded-lg border border-(--omp-input-border) bg-(--omp-input-bg) px-3 text-omp-md focus-visible:outline-2 focus-visible:outline-(--omp-accent)"
					onChange={event => {
						const value = event.target.value;
						if (isLanguage(value)) selectLanguage(value);
					}}
					value={picker?.language}
				>
					{LANGUAGES.map(language => (
						<option key={language.id} value={language.id} lang={language.id}>
							{language.name}
						</option>
					))}
				</select>
			</label>
			<div className="mt-4 flex justify-end gap-2">
				<Button onClick={dismissLanguage} variant="ghost">
					{t("voice.dictation.cancel")}
				</Button>
				<Button onClick={confirmLanguage} variant="primary">
					{t(starting ? "voice.dictation.startRecording" : "common.save")}
				</Button>
			</div>
		</Modal>
	);
}
