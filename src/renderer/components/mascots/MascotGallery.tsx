import { Activity, Check, ImagePlus, Pencil, Trash2 } from "lucide-react";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { useT } from "../../lib/i18n";
import { type CustomMascot, MAX_MASCOT_NAME, useMascotStore } from "../../stores/mascots";
import { Button } from "../common/Button";
import { ConfirmDialog } from "../common/ConfirmDialog";
import { Modal } from "../common/Modal";
import { BUILTIN_MASCOTS } from "./catalog";
import { MascotAnimationEditor } from "./MascotAnimationEditor";
import { MascotSprite } from "./MascotSprite";
import "./MascotGallery.css";

interface MascotGalleryProps {
	sessionKey?: string;
	sessionTitle?: string;
}

type GalleryMascot = Pick<CustomMascot, "id" | "name"> | CustomMascot;

function ShelfChoice({
	selected,
	name,
	disabled,
	onClick,
	children,
}: {
	selected: boolean;
	name: string;
	disabled: boolean;
	onClick: () => void;
	children: ReactNode;
}) {
	return (
		<button
			aria-pressed={selected}
			className="mascot-gallery-choice"
			disabled={disabled}
			onClick={onClick}
			type="button"
		>
			<span aria-hidden="true" className="mascot-gallery-plinth">
				{children}
			</span>
			<span className="mascot-gallery-tag">
				<span title={name}>{name}</span>
				{selected && <Check aria-hidden="true" size={16} strokeWidth={1.5} />}
			</span>
		</button>
	);
}

export function MascotGallery({ sessionKey, sessionTitle }: MascotGalleryProps) {
	const t = useT();
	const prefs = useMascotStore(state => state.prefs);
	const loadState = useMascotStore(state => state.loadState);
	const [scope, setScope] = useState<"default" | "session">("session");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string>();
	const [editor, setEditor] = useState<GalleryMascot>();
	const [rename, setRename] = useState<{ mascot: CustomMascot; name: string }>();
	const [renameError, setRenameError] = useState<string>();
	const [remove, setRemove] = useState<CustomMascot>();
	const [removeError, setRemoveError] = useState<string>();
	const fileRef = useRef<HTMLInputElement>(null);
	const customHeader = useRef<HTMLDivElement>(null);
	const dialogTrigger = useRef<HTMLButtonElement>(null);
	const store = useMascotStore.getState();
	useLayoutEffect(() => {
		if (rename || remove || !dialogTrigger.current) return;
		// Autofocused controls replace the opener before Modal captures focus.
		// A successful deletion also removes the opener from the DOM.
		const trigger = dialogTrigger.current;
		const target = trigger.isConnected ? trigger : customHeader.current?.querySelector("button");
		target?.focus();
		dialogTrigger.current = null;
	}, [rename, remove]);

	const key = scope === "session" ? sessionKey : undefined;
	const assignment = key && Object.hasOwn(prefs.assignments, key) ? prefs.assignments[key] : undefined;
	const chosenMascot = key ? assignment?.mascotId : prefs.defaultMascotId;
	const disabled = loadState !== "ready" || busy;

	async function change(write: () => Promise<string | undefined>) {
		if (disabled) return;
		setBusy(true);
		setError(undefined);
		try {
			setError(await write());
		} finally {
			setBusy(false);
		}
	}

	function renderTile(mascot: GalleryMascot) {
		const custom = "image" in mascot ? mascot : undefined;
		return (
			<div className="mascot-gallery-item" key={mascot.id}>
				<ShelfChoice
					disabled={disabled}
					name={mascot.name}
					onClick={() => void change(() => store.setMascot(mascot.id, key))}
					selected={chosenMascot === mascot.id}
				>
					<MascotSprite className="mascot-gallery-figure" image={custom?.image} mascotId={mascot.id} />
				</ShelfChoice>
				<div className="mascot-gallery-tile-tools">
					<button
						aria-label={t("mascot.animation.editItem", { name: mascot.name })}
						disabled={disabled}
						onClick={event => {
							event.currentTarget.focus();
							setEditor(mascot);
						}}
						title={t("mascot.animation.edit")}
						type="button"
					>
						<Activity aria-hidden="true" size={16} strokeWidth={1.5} />
					</button>
					{custom && (
						<>
							<button
								aria-label={t("mascot.renameItem", { name: mascot.name })}
								disabled={disabled}
								onClick={event => {
									dialogTrigger.current = event.currentTarget;
									setRename({ mascot: custom, name: mascot.name });
									setRenameError(undefined);
								}}
								title={t("mascot.rename")}
								type="button"
							>
								<Pencil aria-hidden="true" size={16} strokeWidth={1.5} />
							</button>
							<button
								aria-label={t("mascot.deleteItem", { name: mascot.name })}
								disabled={disabled}
								onClick={event => {
									dialogTrigger.current = event.currentTarget;
									setRemove(custom);
									setRemoveError(undefined);
								}}
								title={t("common.delete")}
								type="button"
							>
								<Trash2 aria-hidden="true" size={16} strokeWidth={1.5} />
							</button>
						</>
					)}
				</div>
			</div>
		);
	}

	return (
		<section aria-busy={loadState === "pending" || busy} aria-label={t("mascot.gallery")} className="mascot-gallery">
			<header className="mascot-gallery-header">
				<h2>{t("mascot.gallery")}</h2>
				<p>{t("mascot.galleryHint")}</p>
			</header>
			{error && loadState === "ready" && (
				<p className="mascot-gallery-error" role="alert">
					{t(error)}
				</p>
			)}

			{sessionKey && (
				<div className="mascot-gallery-context">
					<div aria-label={t("mascot.scope")} className="mascot-gallery-segment" role="group">
						<button aria-pressed={!key} onClick={() => setScope("default")} type="button">
							{t("mascot.defaults")}
						</button>
						<button aria-pressed={Boolean(key)} onClick={() => setScope("session")} type="button">
							{t("mascot.session")}
						</button>
					</div>
					{key && sessionTitle && (
						<p className="mascot-gallery-session-title" title={sessionTitle}>
							{sessionTitle}
						</p>
					)}
				</div>
			)}

			<section aria-label={t("mascot.builtIn")}>
				<div className="mascot-gallery-section-title">
					<h3>{t("mascot.builtIn")}</h3>
					{key && (
						<Button
							aria-pressed={chosenMascot === undefined}
							disabled={disabled}
							icon={
								chosenMascot === undefined ? (
									<Check aria-hidden="true" size={16} strokeWidth={1.5} />
								) : undefined
							}
							onClick={() => void change(() => store.setMascot(undefined, key))}
							size="sm"
							variant="ghost"
						>
							{t("mascot.defaultMascot")}
						</Button>
					)}
				</div>
				<div className="mascot-gallery-shelf">
					{BUILTIN_MASCOTS.map(({ id, label }) => renderTile({ id, name: label }))}
				</div>
			</section>

			<section aria-label={t("mascot.custom")}>
				<div className="mascot-gallery-section-title" ref={customHeader}>
					<h3>{t("mascot.custom")}</h3>
					<Button
						disabled={disabled}
						icon={<ImagePlus aria-hidden="true" size={16} strokeWidth={1.5} />}
						onClick={() => fileRef.current?.click()}
						size="sm"
					>
						{t("mascot.import")}
					</Button>
					<input
						accept="image/png,image/webp,image/jpeg"
						hidden
						ref={fileRef}
						type="file"
						onChange={event => {
							const file = event.currentTarget.files?.[0];
							event.currentTarget.value = "";
							if (file) void change(() => store.addMascot(file, t("mascot.untitled")));
						}}
					/>
				</div>
				<p className="mascot-gallery-import-hint">{t("mascot.importHint")}</p>
				{prefs.custom.length > 0 && <div className="mascot-gallery-shelf">{prefs.custom.map(renderTile)}</div>}
			</section>

			{editor && <MascotAnimationEditor mascot={editor} onClose={() => setEditor(undefined)} />}
			{rename && (
				<Modal
					onClose={() => {
						if (!busy) setRename(undefined);
					}}
					open
					size="sm"
					title={t("mascot.rename")}
				>
					<form
						className="mascot-gallery-edit"
						onSubmit={async event => {
							event.preventDefault();
							if (disabled) return;
							setBusy(true);
							setRenameError(undefined);
							try {
								const failure = await store.renameMascot(rename.mascot.id, rename.name);
								if (failure) setRenameError(failure);
								else setRename(undefined);
							} finally {
								setBusy(false);
							}
						}}
					>
						<label>
							{t("mascot.name")}
							<input
								autoFocus
								maxLength={MAX_MASCOT_NAME}
								onChange={event => setRename({ ...rename, name: event.currentTarget.value })}
								readOnly={busy}
								value={rename.name}
							/>
						</label>
						{renameError && (
							<p className="mascot-gallery-error" role="alert">
								{t(renameError)}
							</p>
						)}
						<div className="mascot-gallery-edit-actions">
							<Button disabled={busy} onClick={() => setRename(undefined)} size="sm" variant="ghost">
								{t("common.cancel")}
							</Button>
							<Button disabled={!rename.name.trim()} loading={busy} size="sm" type="submit" variant="primary">
								{t("common.save")}
							</Button>
						</div>
					</form>
				</Modal>
			)}
			{remove && (
				<ConfirmDialog
					busy={busy}
					message={
						<>
							<p>{t("mascot.deleteMessage", { name: remove.name })}</p>
							{removeError && (
								<p className="mascot-gallery-error mt-2" role="alert">
									{t(removeError)}
								</p>
							)}
						</>
					}
					onCancel={() => {
						if (!busy) setRemove(undefined);
					}}
					onConfirm={async () => {
						if (disabled) return;
						setBusy(true);
						setRemoveError(undefined);
						try {
							const failure = await store.removeMascot(remove.id);
							if (failure) setRemoveError(failure);
							else setRemove(undefined);
						} finally {
							setBusy(false);
						}
					}}
					open
					title={t("mascot.deleteTitle")}
				/>
			)}
		</section>
	);
}
