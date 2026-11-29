import { useState } from "react";
import { saveGuiPreference } from "../../lib/display-preferences";
import { useT } from "../../lib/i18n";
import {
	WELCOME_MODES,
	type WelcomeCopy,
	type WelcomeCopyId,
	type WelcomeMode,
	type WelcomeScene,
	welcomeCopy,
	welcomeScenes,
} from "../../lib/welcome";
import { useUiStore } from "../../stores/ui";
import { Button, Input, Modal, TextArea } from "../common";

const SELECT_CLASS =
	"w-full rounded-lg border border-(--omp-input-border) bg-(--omp-input-bg) px-3 py-[7px] text-omp-lg text-(--omp-text) transition-colors duration-150 hover:border-(--omp-border-strong) focus:border-(--omp-input-focus-border) focus:outline-none";

export function WelcomeSettingsDialog({ onClose }: { onClose: () => void }) {
	const t = useT();
	const [draft, setDraft] = useState(() => useUiStore.getState().welcome);
	const [mode, setMode] = useState<WelcomeMode>("code");
	const [scene, setScene] = useState<WelcomeScene>("constellation");
	const [saving, setSaving] = useState(false);
	const copy = welcomeCopy(mode, scene, t, draft);
	const id: WelcomeCopyId = `${mode}.${scene}`;
	const change = (field: keyof WelcomeCopy, value: string) => {
		setDraft(previous => ({
			...previous,
			copies: { ...previous.copies, [id]: { ...previous.copies[id], [field]: value } },
		}));
	};
	const save = async () => {
		setSaving(true);
		const next = { ...useUiStore.getState().welcome, copies: draft.copies };
		const saved = await saveGuiPreference("welcome", next, () => useUiStore.setState({ welcome: next }));
		setSaving(false);
		if (saved) onClose();
	};

	return (
		<Modal open onClose={onClose} title={t("welcome.edit")} size="md">
			<p className="mb-4 text-omp-sm text-(--omp-muted)">{t("welcome.editHint")}</p>
			<fieldset disabled={saving} className="space-y-4">
				<div className="grid grid-cols-2 gap-3">
					<label className="space-y-1 text-omp-sm">
						<span className="block">{t("welcome.mode")}</span>
						<select
							className={SELECT_CLASS}
							value={mode}
							onChange={event => {
								setMode(event.target.value as WelcomeMode);
								setScene("constellation");
							}}
						>
							{WELCOME_MODES.map(value => (
								<option key={value} value={value}>
									{t(`welcome.mode.${value}`)}
								</option>
							))}
						</select>
					</label>
					<label className="space-y-1 text-omp-sm">
						<span className="block">{t("welcome.sceneLabel")}</span>
						<select
							className={SELECT_CLASS}
							value={scene}
							onChange={event => setScene(event.target.value as WelcomeScene)}
						>
							{welcomeScenes(mode).map((value, index) => (
								<option key={value} value={value}>
									{t("welcome.scene", { number: index + 1 })}
								</option>
							))}
						</select>
					</label>
				</div>
				<Input
					label={t("welcome.title")}
					value={copy.title}
					onChange={event => change("title", event.target.value)}
				/>
				<TextArea
					label={t("welcome.subtitle")}
					className="resize-y"
					rows={4}
					value={copy.subtitle}
					onChange={event => change("subtitle", event.target.value)}
				/>
				<div className="flex flex-wrap items-center justify-between gap-2">
					<Button
						variant="secondary"
						onClick={() => {
							setDraft(previous => {
								const copies = { ...previous.copies };
								delete copies[id];
								return { ...previous, copies };
							});
						}}
					>
						{t("welcome.resetScene")}
					</Button>
					<Button onClick={() => void save()}>{t("common.save")}</Button>
				</div>
			</fieldset>
		</Modal>
	);
}
