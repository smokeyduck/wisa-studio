import { ChevronRight, Loader2, Mic, MicOff, Square } from "lucide-react";
import { useState } from "react";
import { languageDetails } from "../../../shared/languages";
import { describeError } from "../../lib/errors";
import { cx } from "../../lib/format";
import { useT } from "../../lib/i18n";
import type { TabRpc } from "../../lib/tab-rpc";
import { stopTabSpeech } from "../../lib/voice";
import { useSettingsStore } from "../../stores/settings";
import { toast } from "../../stores/toast";
import { useUiStore } from "../../stores/ui";
import { Modal } from "../common/Modal";
import { SwitchTrack } from "../common/SwitchTrack";
import { DictationLanguageDialog } from "./DictationLanguageDialog";
import type { ComposerDictation } from "./use-dictation";

const SETTINGS_ROW =
	"flex min-h-10 w-full items-center justify-between gap-3 rounded-lg px-2 text-start text-omp-md transition-colors hover:bg-(--omp-selected-bg) focus-visible:outline-2 focus-visible:outline-(--omp-accent) disabled:opacity-50 disabled:hover:bg-transparent";

export function ComposerMicrophone({
	dictation,
	enabled,
	available,
	rpc,
	tabId,
}: {
	dictation: ComposerDictation;
	enabled: boolean;
	available: boolean;
	rpc: TabRpc;
	tabId: string | null;
}) {
	const t = useT();
	const syncSettings = useSettingsStore(state => state.syncDisplaySettings);
	const [open, setOpen] = useState(false);
	const [saving, setSaving] = useState(false);
	const phase = dictation.view?.phase;
	const recording = phase === "recording";
	const canToggle = available && enabled && !saving && phase !== "transcribing";
	const label = !enabled
		? t("voice.mic.off")
		: recording
			? t("voice.mic.stop")
			: phase === "transcribing"
				? t("voice.dictation.finishing")
				: phase
					? t("voice.mic.cancelStart")
					: t("voice.mic.start");

	const setEnabled = async () => {
		if (!available || saving) return;
		setSaving(true);
		try {
			const response = await rpc.setSetting("stt.enabled", !enabled);
			if (!response.success) throw new Error(response.error);
			await syncSettings();
		} catch (error) {
			toast({ variant: "error", title: t("settings.saveFailed"), message: describeError(error) });
		} finally {
			setSaving(false);
		}
	};

	return (
		<>
			<button
				type="button"
				data-testid="composer-mic"
				aria-label={label}
				aria-pressed={phase !== undefined}
				aria-haspopup="dialog"
				aria-keyshortcuts="ContextMenu Shift+F10"
				title={`${label} · ${t("voice.mic.settingsHint")}`}
				onMouseDown={event => {
					if (event.button === 0 && !canToggle) event.preventDefault();
				}}
				onClick={() => {
					if (!canToggle) return;
					if (!phase && dictation.language && tabId) stopTabSpeech(tabId);
					dictation.toggle();
				}}
				onContextMenu={event => {
					event.preventDefault();
					event.stopPropagation();
					// Give Modal a stable restore target on platforms that do not focus on right click.
					event.currentTarget.focus({ preventScroll: true });
					setOpen(true);
				}}
				onKeyDown={event => {
					if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return;
					event.preventDefault();
					event.stopPropagation();
					setOpen(true);
				}}
				className={cx(
					"flex size-7 shrink-0 items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-(--omp-accent)",
					canToggle && "omp-pressable",
					recording
						? "bg-(--omp-error-dim) text-(--omp-error)"
						: phase
							? "bg-(--omp-selected-bg) text-(--omp-text)"
							: "text-(--omp-muted) hover:bg-(--omp-selected-bg) hover:text-(--omp-text)",
				)}
			>
				{!enabled ? (
					<MicOff size={16} aria-hidden />
				) : recording ? (
					<Square size={12} aria-hidden fill="currentColor" />
				) : phase ? (
					<Loader2 size={15} aria-hidden className="motion-safe:animate-spin" />
				) : (
					<Mic size={16} aria-hidden />
				)}
			</button>
			<Modal open={open} onClose={() => setOpen(false)} size="sm" title={t("voice.mic.settings")}>
				<button
					type="button"
					role="switch"
					aria-checked={enabled}
					aria-disabled={!available || saving}
					onClick={setEnabled}
					className={cx(SETTINGS_ROW, "aria-disabled:opacity-50")}
				>
					{t("voice.mic.enable")}
					<SwitchTrack on={enabled} />
				</button>
				<div className="mt-2 border-t border-(--omp-border) pt-2">
					<button
						type="button"
						className={SETTINGS_ROW}
						disabled={!!phase}
						onClick={() => {
							setOpen(false);
							if (!canToggle) useUiStore.getState().openSettings("interaction", "stt.language");
							else if (dictation.language) dictation.changeLanguage();
							else dictation.toggle(); // First use opens the language picker; only its confirmation starts recording.
						}}
					>
						{dictation.language && canToggle
							? t("voice.dictation.changeLanguage", { language: languageDetails(dictation.language).name })
							: t("voice.dictation.language")}
						<ChevronRight size={16} aria-hidden className="shrink-0 text-(--omp-muted)" />
					</button>
					<button
						type="button"
						className={SETTINGS_ROW}
						onClick={() => {
							setOpen(false);
							useUiStore.getState().openModelRoles();
						}}
					>
						{t("voice.mic.model")}
						<ChevronRight size={16} aria-hidden className="shrink-0 text-(--omp-muted)" />
					</button>
					<button
						type="button"
						className={SETTINGS_ROW}
						onClick={() => {
							setOpen(false);
							useUiStore.getState().openSettings("interaction", "stt.submitTrigger");
						}}
					>
						{t("voice.mic.submitTrigger")}
						<ChevronRight size={16} aria-hidden className="shrink-0 text-(--omp-muted)" />
					</button>
				</div>
			</Modal>
			<DictationLanguageDialog
				dictation={
					dictation.picker?.mode === "start"
						? {
								...dictation,
								confirmLanguage: () => {
									if (canToggle && tabId) stopTabSpeech(tabId);
									dictation.confirmLanguage();
								},
							}
						: dictation
				}
			/>
		</>
	);
}
