import { Eye } from "lucide-react";
import { useEffect, useState } from "react";
import { useT } from "../../lib/i18n";
import { useMascotStore } from "../../stores/mascots";
import { Button, Modal, Tabs } from "../common";
import { MascotGallery } from "../mascots/MascotGallery";
import { useOfficeDesignRequest } from "../mascots/OfficeDesignPanel";
import { OfficeThemeEditor } from "../mascots/OfficeThemeEditor";
import { OfficeThemePreview } from "../mascots/OfficeThemePreview";
import type { OfficeTheme } from "../mascots/office-theme";
import { useCurrentRoomSession } from "../mascots/SessionMascot";
import { Toggle } from "./editors/Toggle";

export function OfficeSettingsPage() {
	const t = useT();
	const { sessionKey, title } = useCurrentRoomSession();
	const prefs = useMascotStore(state => state.prefs);
	const loadState = useMascotStore(state => state.loadState);
	const store = useMascotStore.getState();
	const [page, setPage] = useState("design");
	const [draft, setDraft] = useState<OfficeTheme>();
	const [previewOpen, setPreviewOpen] = useState(false);
	const requestId = useOfficeDesignRequest()?.id;
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string>();

	useEffect(() => {
		void useMascotStore.getState().hydrate();
	}, []);

	useEffect(() => {
		if (requestId !== undefined) setPage("design");
	}, [requestId]);

	const disabled = loadState !== "ready";
	const previewTheme = draft ?? prefs.theme;
	async function saveAppearance(patch: { visible?: boolean; motion?: boolean }) {
		setSaving(true);
		try {
			const failure = await store.setAppearance(patch);
			setError(failure);
			return !failure;
		} finally {
			setSaving(false);
		}
	}

	return (
		<div className="space-y-5" data-office-settings>
			<section
				aria-label={t("mascot.displayOptions")}
				className="rounded-xl border border-(--omp-border-muted) p-1"
				id="setting-gui-office"
			>
				<Toggle
					checked={prefs.visible}
					description={t("mascot.visibleDesc")}
					disabled={disabled || saving}
					label={t("mascot.visible")}
					onChange={visible => saveAppearance({ visible })}
				/>
				<div className="mx-3 border-t border-(--omp-border-muted)" />
				<Toggle
					checked={prefs.motion}
					description={t("mascot.motionDesc")}
					disabled={disabled || saving}
					label={t("mascot.motion")}
					onChange={motion => saveAppearance({ motion })}
				/>
			</section>
			{loadState === "pending" && <p role="status">{t("mascot.loading")}</p>}
			{loadState === "failed" && (
				<div className="flex items-center gap-3">
					<p className="text-(--omp-error)" role="alert">
						{t("mascot.loadError")}
					</p>
					<Button onClick={() => void store.hydrate()} size="sm">
						{t("common.retry")}
					</Button>
				</div>
			)}
			{error && (
				<p className="text-(--omp-error)" role="alert">
					{t(error)}
				</p>
			)}
			<div className="flex items-center gap-3">
				<Tabs
					activeId={page}
					ariaLabel={t("settings.tabs.office")}
					className="flex-1"
					onChange={setPage}
					tabs={[
						{ id: "design", label: t("mascot.design") },
						{ id: "mascots", label: t("mascot.gallery") },
					]}
				/>
				<Button
					aria-haspopup="dialog"
					data-testid="office-theme-open-preview"
					disabled={disabled}
					icon={<Eye size={16} strokeWidth={1.5} />}
					onClick={() => setPreviewOpen(true)}
					size="sm"
				>
					{t("mascot.themeOpenPreview")}
				</Button>
			</div>
			{/* Keep the editor mounted when browsing the mascot library so an unapplied plan is not lost. */}
			<section hidden={page !== "design"} role="tabpanel" aria-label={t("mascot.design")}>
				<OfficeThemeEditor
					theme={prefs.theme}
					draft={draft}
					onDraftChange={setDraft}
					disabled={disabled}
					onSave={store.setTheme}
				/>
			</section>
			{page === "mascots" && (
				<section role="tabpanel" aria-label={t("mascot.gallery")}>
					<MascotGallery sessionKey={sessionKey} sessionTitle={title} />
				</section>
			)}
			{previewOpen && (
				<Modal
					bodyClassName="office-theme-preview-dialog-body px-4 py-3"
					onClose={() => setPreviewOpen(false)}
					open
					size="full"
					title={
						<>
							{t("mascot.themePreview")}
							{previewTheme.name && (
								<>
									{" "}
									— <bdi>{previewTheme.name}</bdi>
								</>
							)}
						</>
					}
				>
					<OfficeThemePreview theme={previewTheme} expanded />
				</Modal>
			)}
		</div>
	);
}
