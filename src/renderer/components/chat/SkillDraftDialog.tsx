import { useRef, useState } from "react";
import type { RpcManageSkillResult, RpcSkillDetail } from "../../../shared/rpc-types";
import { describeError } from "../../lib/errors";
import { useT } from "../../lib/i18n";
import type { SkillDraft } from "../../lib/skill-from-transcript";
import { useTabRpc } from "../../lib/tab-rpc";
import { useSessionStore } from "../../stores/session";
import { useSkillReviewStore } from "../../stores/skill-review";
import { toast } from "../../stores/toast";
import { Button, Input, Modal, TextArea } from "../common";

export function SkillDraftDialog({ draft, onClose }: { draft: SkillDraft; onClose: () => void }) {
	const t = useT();
	const rpc = useTabRpc();
	const ready = useSessionStore(state => state.status === "ready" && state.switchPending === null);
	const [form, setForm] = useState(draft);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string>();
	const pending = useRef(false);
	const valid = Boolean(form.name.trim() && form.description.trim() && form.body.trim());

	const close = () => {
		if (!pending.current) onClose();
	};
	const save = async () => {
		if (!ready || !valid || pending.current) return;
		pending.current = true;
		setSaving(true);
		setError(undefined);
		try {
			const result = await rpc.manageSkill({ action: "create", ...form });
			if (!result.success) throw new Error(result.error);
			const { name } = result.data as RpcManageSkillResult;
			// The person reviewed this draft. A refresh/read failure must not be
			// reported as a failed write or invite a duplicate create.
			void rpc
				.getSkillDetail(name)
				.then(detail => {
					if (detail.success) return useSkillReviewStore.getState().markReviewed(detail.data as RpcSkillDetail);
				})
				.catch(() => {});
			toast({ variant: "success", message: t("settings.skills.createSuccess") });
			onClose();
		} catch (cause) {
			setError(describeError(cause));
		} finally {
			pending.current = false;
			setSaving(false);
		}
	};

	return (
		<Modal onClose={close} open size="lg" title={t("chat.skillRange.review")}>
			<form
				className="space-y-4"
				onSubmit={event => {
					event.preventDefault();
					void save();
				}}
			>
				<p className="text-omp-sm text-(--omp-muted)">{t("chat.skillRange.reviewHint")}</p>
				<Input
					disabled={saving}
					label={t("settings.skills.field.name")}
					mono
					onChange={event => setForm({ ...form, name: event.target.value })}
					spellCheck={false}
					value={form.name}
				/>
				<Input
					disabled={saving}
					label={t("settings.skills.field.description")}
					onChange={event => setForm({ ...form, description: event.target.value })}
					value={form.description}
				/>
				<TextArea
					disabled={saving}
					label={t("settings.skills.field.body")}
					mono
					onChange={event => setForm({ ...form, body: event.target.value })}
					rows={12}
					spellCheck={false}
					value={form.body}
				/>
				{error && (
					<p className="text-omp-sm text-(--omp-error)" role="alert">
						{error}
					</p>
				)}
				<div className="flex justify-end gap-2">
					<Button disabled={saving} onClick={close} type="button">
						{t("common.cancel")}
					</Button>
					<Button
						disabled={!ready || !valid}
						loading={saving}
						title={!ready ? t("common.notConnected") : undefined}
						type="submit"
						variant="primary"
					>
						{t("common.save")}
					</Button>
				</div>
			</form>
		</Modal>
	);
}
