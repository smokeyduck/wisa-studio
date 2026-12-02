import { RotateCcw } from "lucide-react";
import { useMemo, useState } from "react";
import { useLang, useT } from "../../lib/i18n";
import { useMascotStore } from "../../stores/mascots";
import { Button } from "../common/Button";
import { Modal } from "../common/Modal";
import { MascotSprite } from "./MascotSprite";
import {
	DEFAULT_MASCOT_ANIMATION,
	isDefaultMascotAnimation,
	MASCOT_ANIMATION_MODES,
	MASCOT_ANIMATION_POSES,
	MASCOT_ANIMATION_SPEEDS,
	type MascotAnimationPose,
	readMascotAnimation,
} from "./mascot-animation";

const POSE_LABELS: Record<MascotAnimationPose, string> = {
	idle: "mascot.animation.idle",
	working: "agents.activity.working",
	waiting: "agents.activity.waiting",
	done: "agents.activity.done",
};

export function MascotAnimationEditor({
	mascot,
	onClose,
}: {
	mascot: { id: string; name: string; image?: string };
	onClose: () => void;
}) {
	const t = useT();
	const { lang } = useLang();
	const motion = useMascotStore(state => state.prefs.motion);
	const [draft, setDraft] = useState(
		() => useMascotStore.getState().prefs.animations[mascot.id] ?? DEFAULT_MASCOT_ANIMATION,
	);
	const [pose, setPose] = useState<MascotAnimationPose>("working");
	const [replay, setReplay] = useState(0);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string>();
	const speedLabels = useMemo(() => {
		const number = new Intl.NumberFormat(lang);
		return MASCOT_ANIMATION_SPEEDS.map(speed => number.format(speed));
	}, [lang]);
	const atDefault = isDefaultMascotAnimation(draft);
	const close = () => {
		if (!saving) onClose();
	};

	function change(field: MascotAnimationPose | "speed", value: string | number) {
		const next = readMascotAnimation({ ...draft, [field]: value });
		if (!next) return;
		setDraft(next);
		if (field !== "speed") setPose(field);
		setError(undefined);
	}

	return (
		<Modal onClose={close} open size="md" title={t("mascot.animation.editItem", { name: mascot.name })}>
			<form
				className="mascot-gallery-edit"
				onSubmit={async event => {
					event.preventDefault();
					if (saving) return;
					setSaving(true);
					setError(undefined);
					try {
						const failure = await useMascotStore
							.getState()
							.setAnimation(mascot.id, atDefault ? undefined : draft);
						if (failure) setError(failure);
						else onClose();
					} finally {
						setSaving(false);
					}
				}}
			>
				<div className="mascot-animation-layout">
					<div className="mascot-animation-stage">
						<div className="mascot-animation-preview mascot-gallery-plinth">
							<MascotSprite
								animation={draft}
								className="mascot-gallery-figure"
								image={mascot.image}
								key={`${pose}:${draft[pose]}:${draft.speed}:${replay}`}
								mascotId={mascot.id}
								motion={motion}
								pose={pose}
							/>
						</div>
						<label>
							{t("mascot.animation.previewState")}
							<select
								disabled={saving}
								onChange={event => {
									const selected = MASCOT_ANIMATION_POSES.find(option => option === event.currentTarget.value);
									if (selected) setPose(selected);
								}}
								value={pose}
							>
								{MASCOT_ANIMATION_POSES.map(option => (
									<option key={option} value={option}>
										{t(POSE_LABELS[option])}
									</option>
								))}
							</select>
						</label>
						{motion ? (
							<Button
								disabled={saving || draft[pose] === "still"}
								icon={<RotateCcw aria-hidden="true" size={16} strokeWidth={1.5} />}
								onClick={() => setReplay(value => value + 1)}
								size="sm"
								variant="ghost"
							>
								{t("mascot.animation.replay")}
							</Button>
						) : (
							<p className="mascot-animation-paused">{t("mascot.animation.paused")}</p>
						)}
					</div>
					<div className="mascot-animation-controls">
						{MASCOT_ANIMATION_POSES.map(state => (
							<label key={state}>
								{t(POSE_LABELS[state])}
								<select
									disabled={saving}
									name={state}
									onChange={event => change(state, event.currentTarget.value)}
									value={draft[state]}
								>
									{MASCOT_ANIMATION_MODES.map(mode => (
										<option key={mode} value={mode}>
											{t(`mascot.animation.${mode}`)}
										</option>
									))}
								</select>
							</label>
						))}
						<label>
							{t("mascot.animation.speed")}
							<select
								disabled={saving}
								name="speed"
								onChange={event => change("speed", Number(event.currentTarget.value))}
								value={draft.speed}
							>
								{MASCOT_ANIMATION_SPEEDS.map((speed, index) => (
									<option key={speed} value={speed}>
										{speedLabels[index]}×
									</option>
								))}
							</select>
						</label>
					</div>
				</div>
				{error && (
					<p className="mascot-gallery-error" role="alert">
						{t(error)}
					</p>
				)}
				<div className="mascot-gallery-edit-actions">
					<Button
						className="mascot-animation-reset"
						disabled={saving || atDefault}
						onClick={() => {
							setDraft(DEFAULT_MASCOT_ANIMATION);
							setError(undefined);
						}}
						size="sm"
						variant="ghost"
					>
						{t("common.reset")}
					</Button>
					<Button disabled={saving} onClick={close} size="sm" variant="ghost">
						{t("common.cancel")}
					</Button>
					<Button loading={saving} size="sm" type="submit" variant="primary">
						{t("common.save")}
					</Button>
				</div>
			</form>
		</Modal>
	);
}
