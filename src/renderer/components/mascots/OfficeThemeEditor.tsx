import { ArrowDown, ArrowUp, Download, ImagePlus, RotateCcw, Upload } from "lucide-react";
import { useId, useRef, useState } from "react";
import { OFFICE_THEME_FILE_LIMIT } from "../../../shared/office-theme-file";
import { useT } from "../../lib/i18n";
import { Button } from "../common/Button";
import {
	DEFAULT_OFFICE_THEME,
	isOfficeArtwork,
	OFFICE_ARTWORK_LIMIT,
	OFFICE_COLUMNS,
	OFFICE_PALETTES,
	OFFICE_SURFACES,
	type OfficeLayout,
	type OfficeTheme,
	readOfficeThemeFile,
	sameOfficeTheme,
	writeOfficeThemeFile,
} from "./office-theme";
import { type OfficeActor, type OfficeRoom, RoomScene } from "./RoomScene";
import "./OfficeThemeEditor.css";

const ROOM_LABELS = {
	coordination: "mascot.mainRoom",
	garden: "mascot.courtyard",
	review: "mascot.reviewRoom",
} as const;
const SURFACE_LABELS = {
	...ROOM_LABELS,
	ground: "mascot.themeGround",
	corridor: "mascot.themeCorridor",
	team: "mascot.themeTeam",
	wall: "mascot.themeWall",
	wood: "mascot.themeWood",
	water: "mascot.themeWater",
} as const;

async function canDecodeArtwork(source: string): Promise<boolean> {
	const image = new Image();
	image.src = source;
	try {
		await image.decode();
		return true;
	} catch {
		return false;
	}
}

function readArtwork(file: File): Promise<FileReader["result"]> {
	const { promise, resolve, reject } = Promise.withResolvers<FileReader["result"]>();
	const reader = new FileReader();
	reader.onload = () => resolve(reader.result);
	reader.onerror = () => reject(reader.error);
	reader.readAsDataURL(new Blob([file], { type: "image/png" }));
	return promise;
}

export function OfficeThemeEditor({
	theme,
	disabled,
	onSave,
}: {
	theme: OfficeTheme;
	disabled?: boolean;
	onSave(theme: OfficeTheme): Promise<string | undefined>;
}) {
	const t = useT();
	const [draft, setDraft] = useState<OfficeTheme>();
	const [error, setError] = useState<string>();
	const [pending, setPending] = useState<"import" | "artwork" | "save" | "export">();
	const importInput = useRef<HTMLInputElement>(null);
	const artworkInput = useRef<HTMLInputElement>(null);
	const previewHeading = useId();
	const artworkHint = useId();
	const current = draft ?? theme;
	const dirty = !sameOfficeTheme(current, theme);
	const locked = disabled || !!pending;
	const palette = OFFICE_PALETTES[current.lighting];

	const lead: OfficeActor = {
		id: "lead",
		name: t("mascot.sessionAgent"),
		mascotId: "wisa",
		pose: "idle",
		statusKey: "mascot.sessionAgent",
	};
	const rooms: OfficeRoom[] = [
		{ id: "coordination", name: t(ROOM_LABELS.coordination), actors: [] },
		{ id: "garden", name: t(ROOM_LABELS.garden), actors: [] },
		{ id: "review", name: t(ROOM_LABELS.review), actors: [] },
		{
			id: "team",
			name: t("mascot.themePreviewTeam"),
			actors: [
				{
					id: "team-agent",
					name: "Claude",
					mascotId: "anthropic",
					pose: "working",
					statusKey: "mascot.sessionAgent",
				},
			],
		},
	];

	function update(next: OfficeTheme) {
		setError(undefined);
		setDraft(next);
	}

	function moveRoom(index: number, shift: -1 | 1) {
		const target = index + shift;
		if (locked || target < 0 || target >= current.layout.rooms.length) return;
		const rooms: [...OfficeLayout["rooms"]] = [...current.layout.rooms];
		[rooms[index], rooms[target]] = [rooms[target], rooms[index]];
		update({ ...current, layout: { ...current.layout, rooms } });
	}

	async function importTheme(file: File) {
		if (file.size > OFFICE_THEME_FILE_LIMIT) {
			setError("mascot.themeFileTooLarge");
			return;
		}
		setError(undefined);
		setPending("import");
		try {
			const imported = readOfficeThemeFile(await file.text());
			if (!imported || (imported.artwork && !(await canDecodeArtwork(imported.artwork)))) {
				setError("mascot.themeInvalidFile");
				return;
			}
			update(imported);
		} catch {
			setError("mascot.themeInvalidFile");
		} finally {
			setPending(undefined);
		}
	}

	async function importArtwork(file: File) {
		if (file.size > OFFICE_ARTWORK_LIMIT) {
			setError("mascot.themeInvalidArtwork");
			return;
		}
		setError(undefined);
		setPending("artwork");
		try {
			const artwork = await readArtwork(file);
			if (!isOfficeArtwork(artwork) || !(await canDecodeArtwork(artwork))) {
				setError("mascot.themeInvalidArtwork");
				return;
			}
			update({ ...current, artwork });
		} catch {
			setError("mascot.themeInvalidArtwork");
		} finally {
			setPending(undefined);
		}
	}

	async function exportTheme() {
		setError(undefined);
		setPending("export");
		try {
			await window.omp.system.exportOfficeTheme(writeOfficeThemeFile(current));
		} catch {
			setError("mascot.themeExportError");
		} finally {
			setPending(undefined);
		}
	}

	async function apply() {
		setError(undefined);
		setPending("save");
		try {
			const issue = await onSave(current);
			if (issue) setError(issue);
			else setDraft(undefined);
		} catch {
			setError("mascot.saveError");
		} finally {
			setPending(undefined);
		}
	}

	return (
		<div className="office-theme-editor">
			<div className="office-theme-workbench">
				<section className="office-theme-board" aria-labelledby={previewHeading}>
					<h3 id={previewHeading}>{t("mascot.themePreview")}</h3>
					<div className="office-theme-preview" data-testid="office-theme-preview">
						<RoomScene rooms={rooms} main={lead} theme={current} motion={false} />
					</div>
					<p>{t("mascot.themeDraft")}</p>
					<div className="office-theme-actions">
						<Button
							size="sm"
							variant="primary"
							data-testid="office-theme-save"
							disabled={locked || !dirty}
							loading={pending === "save"}
							onClick={() => void apply()}
						>
							{t("mascot.themeSave")}
						</Button>
						<Button
							size="sm"
							variant="ghost"
							icon={<RotateCcw size={16} strokeWidth={1.5} />}
							data-testid="office-theme-reset"
							disabled={locked || sameOfficeTheme(current, DEFAULT_OFFICE_THEME)}
							onClick={() => update(DEFAULT_OFFICE_THEME)}
						>
							{t("mascot.themeReset")}
						</Button>
					</div>
					<div className="office-theme-actions office-theme-files">
						<Button
							size="sm"
							icon={<Upload size={16} strokeWidth={1.5} />}
							disabled={locked}
							loading={pending === "import"}
							onClick={() => importInput.current?.click()}
						>
							{t("mascot.themeImport")}
						</Button>
						<input
							ref={importInput}
							hidden
							type="file"
							accept=".json"
							data-testid="office-theme-import"
							disabled={locked}
							onChange={event => {
								const file = event.currentTarget.files?.[0];
								event.currentTarget.value = "";
								if (file) void importTheme(file);
							}}
						/>
						<Button
							size="sm"
							icon={<Download size={16} strokeWidth={1.5} />}
							data-testid="office-theme-export"
							disabled={locked}
							loading={pending === "export"}
							onClick={() => void exportTheme()}
						>
							{t("mascot.themeExport")}
						</Button>
					</div>
					{error && (
						<p className="office-theme-error" role="alert">
							{t(error)}
						</p>
					)}
				</section>
				<div className="office-theme-controls">
					<fieldset disabled={locked}>
						<legend>{t("mascot.themeLayout")}</legend>
						<label className="office-theme-row">
							{t("mascot.lighting")}
							<select
								value={current.lighting}
								data-testid="office-theme-lighting"
								onChange={event =>
									update({ ...current, lighting: event.currentTarget.value === "day" ? "day" : "night" })
								}
							>
								<option value="day">{t("mascot.day")}</option>
								<option value="night">{t("mascot.night")}</option>
							</select>
						</label>
						<label className="office-theme-row">
							{t("mascot.themeColumns")}
							<select
								value={current.layout.columns}
								data-testid="office-theme-columns"
								onChange={event => {
									const columns = OFFICE_COLUMNS[event.currentTarget.selectedIndex];
									update({ ...current, layout: { ...current.layout, columns } });
								}}
							>
								{OFFICE_COLUMNS.map(columns => (
									<option key={columns} value={columns}>
										{columns}
									</option>
								))}
							</select>
						</label>
						<p className="office-theme-order-label">{t("mascot.themeRoomOrder")}</p>
						<ol data-testid="office-theme-room-order" aria-label={t("mascot.themeRoomOrder")}>
							{current.layout.rooms.map((room, index) => {
								const name = t(ROOM_LABELS[room]);
								const earlier = t("mascot.themeMoveEarlier", { name });
								const later = t("mascot.themeMoveLater", { name });
								return (
									<li key={room} data-room={room} className="office-theme-row">
										<span>{name}</span>
										<div className="office-theme-room-actions">
											<Button
												size="sm"
												variant="ghost"
												aria-label={earlier}
												title={earlier}
												aria-disabled={locked || index === 0}
												onClick={() => moveRoom(index, -1)}
											>
												<ArrowUp size={16} strokeWidth={1.5} />
											</Button>
											<Button
												size="sm"
												variant="ghost"
												aria-label={later}
												title={later}
												aria-disabled={locked || index === current.layout.rooms.length - 1}
												onClick={() => moveRoom(index, 1)}
											>
												<ArrowDown size={16} strokeWidth={1.5} />
											</Button>
										</div>
									</li>
								);
							})}
						</ol>
					</fieldset>
					<fieldset disabled={locked}>
						<legend>{t("mascot.themeColors")}</legend>
						{OFFICE_SURFACES.map(surface => {
							const color = current.colors[surface] ?? palette[surface];
							return (
								<label className="office-theme-row office-theme-palette" key={surface}>
									{t(SURFACE_LABELS[surface])}
									<span aria-hidden="true">{color}</span>
									<input
										type="color"
										value={color}
										data-testid={`office-theme-color-${surface}`}
										onChange={event => {
											const value = event.currentTarget.value;
											const colors = { ...current.colors };
											if (value === palette[surface]) delete colors[surface];
											else colors[surface] = value;
											update({ ...current, colors });
										}}
									/>
								</label>
							);
						})}
					</fieldset>
					<fieldset disabled={locked}>
						<legend>{t("mascot.themeArtwork")}</legend>
						<p id={artworkHint} className="office-theme-artwork-hint">
							{t("mascot.themeArtworkHint")}
						</p>
						<div className="office-theme-actions">
							<Button
								size="sm"
								icon={<ImagePlus size={16} strokeWidth={1.5} />}
								aria-describedby={artworkHint}
								loading={pending === "artwork"}
								onClick={() => artworkInput.current?.click()}
							>
								{t("mascot.themeChooseArtwork")}
							</Button>
							<input
								ref={artworkInput}
								hidden
								type="file"
								accept=".png,image/png"
								data-testid="office-theme-artwork"
								onChange={event => {
									const file = event.currentTarget.files?.[0];
									event.currentTarget.value = "";
									if (file) void importArtwork(file);
								}}
							/>
							{current.artwork && (
								<Button
									size="sm"
									variant="ghost"
									onClick={() => {
										const next = { ...current };
										delete next.artwork;
										update(next);
									}}
								>
									{t("mascot.themeRemoveArtwork")}
								</Button>
							)}
						</div>
					</fieldset>
				</div>
			</div>
		</div>
	);
}
