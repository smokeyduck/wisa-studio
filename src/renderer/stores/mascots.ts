import { create } from "zustand";
import type { IpcOfficePrefsSnapshot } from "../../shared/ipc-types";
import { BUILTIN_MASCOTS } from "../components/mascots/catalog";
import { type MascotAnimation, readMascotAnimation } from "../components/mascots/mascot-animation";
import { DEFAULT_OFFICE_THEME, type OfficeTheme, readOfficeTheme } from "../components/mascots/office-theme";

const MAX_CUSTOM = 12;
export const MAX_MASCOT_NAME = 60;
const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MAX_IMAGE_EDGE = 8192;
const MAX_IMAGE_PIXELS = 24_000_000;
const THUMB_EDGE = 192;
const MAX_THUMB_CHARS = 192 * 1024;
const WEBP_DATA = "data:image/webp;base64,";
const BUILTIN_IDS = new Set<string>(BUILTIN_MASCOTS.map(mascot => mascot.id));

type Assignment = { mascotId: string };
type Appearance = { visible: boolean; motion: boolean };
type MutationError = "mascot.loadError" | "mascot.saveError" | "mascot.invalidName" | "mascot.importLimit";
type ImportError =
	| MutationError
	| "mascot.importType"
	| "mascot.importSize"
	| "mascot.importDimensions"
	| "mascot.importDecode";

export interface CustomMascot {
	id: string;
	name: string;
	image: string;
}

export interface MascotPrefs extends Appearance {
	theme: OfficeTheme;
	animations: Partial<Record<string, MascotAnimation>>;
	defaultMascotId: string;
	custom: CustomMascot[];
	assignments: Record<string, Assignment>;
}

interface MascotStore {
	prefs: MascotPrefs;
	loadState: "pending" | "ready" | "failed";
	revision: number;
	connect: () => (() => void) | undefined;
	hydrate: () => Promise<void>;
	setAppearance: (patch: Partial<Appearance>) => Promise<MutationError | undefined>;
	setTheme: (theme: OfficeTheme) => Promise<MutationError | undefined>;
	setAnimation: (id: string, animation?: MascotAnimation) => Promise<MutationError | undefined>;
	setMascot: (id: string | undefined, sessionKey?: string) => Promise<MutationError | undefined>;
	addMascot: (file: File, fallbackName: string) => Promise<ImportError | undefined>;
	renameMascot: (id: string, name: string) => Promise<MutationError | undefined>;
	removeMascot: (id: string) => Promise<MutationError | undefined>;
}

const DEFAULT_PREFS: MascotPrefs = {
	visible: false,
	motion: true,
	defaultMascotId: "wisa",
	theme: DEFAULT_OFFICE_THEME,
	animations: {},
	custom: [],
	assignments: {},
};

function object(value: unknown): Record<string, unknown> | undefined {
	return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;
}

function isSessionKey(key: string): boolean {
	return key.length > 0 && key.length <= 32_767 && !Object.hasOwn(Object.prototype, key) && key !== "prototype";
}

function cleanName(value: string): string {
	return value
		.replace(/[\u0000-\u001f\u007f]/g, "")
		.trim()
		.slice(0, MAX_MASCOT_NAME);
}

function readWebp(view: DataView): [number, number] | undefined {
	if (view.byteLength < 30 || view.getUint32(0) !== 0x52494646 || view.getUint32(8) !== 0x57454250) return;
	switch (view.getUint32(12)) {
		case 0x56503820: // VP8
			if (view.getUint16(23) !== 0x9d01 || view.getUint8(25) !== 0x2a) return;
			return [view.getUint16(26, true) & 0x3fff, view.getUint16(28, true) & 0x3fff];
		case 0x5650384c: {
			// VP8L
			if (view.getUint8(20) !== 0x2f) return;
			const dimensions = view.getUint32(21, true);
			return [(dimensions & 0x3fff) + 1, ((dimensions >>> 14) & 0x3fff) + 1];
		}
		case 0x56503858: // VP8X packs the two canvas dimensions into three bytes each.
			return [1 + (view.getUint32(23, true) >>> 8), 1 + (view.getUint32(26, true) >>> 8)];
	}
}

function isThumbnail(value: unknown): value is string {
	if (typeof value !== "string" || !value.startsWith(WEBP_DATA) || value.length > MAX_THUMB_CHARS) return false;
	const data = value.slice(WEBP_DATA.length);
	if (data.length < 40 || data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return false;
	const header = Uint8Array.from(atob(data.slice(0, 40)), byte => byte.charCodeAt(0));
	const view = new DataView(header.buffer);
	const size = (data.length * 3) / 4 - (data.endsWith("==") ? 2 : data.endsWith("=") ? 1 : 0);
	const dimensions = readWebp(view);
	return Boolean(
		dimensions?.every(edge => edge > 0 && edge <= THUMB_EDGE) &&
			view.getUint32(4, true) + 8 === size &&
			// Extended WebP may carry alpha, but stored mascots are always a single frame.
			(view.getUint32(12) !== 0x56503858 || (view.getUint8(20) & 0x02) === 0),
	);
}

function hasMascot(prefs: MascotPrefs, id: unknown): id is string {
	return typeof id === "string" && (BUILTIN_IDS.has(id) || prefs.custom.some(mascot => mascot.id === id));
}

function readPrefs(raw: unknown): MascotPrefs {
	const data = object(raw);
	if (!data) return DEFAULT_PREFS;
	const custom: CustomMascot[] = [];
	const seen = new Set<string>();
	if (Array.isArray(data.custom)) {
		for (const value of data.custom) {
			const item = object(value);
			if (!item || typeof item.id !== "string" || !/^custom:[a-z0-9-]{1,64}$/.test(item.id) || seen.has(item.id))
				continue;
			const name = typeof item.name === "string" ? cleanName(item.name) : "";
			if (!name || !isThumbnail(item.image)) continue;
			seen.add(item.id);
			custom.push({ id: item.id, name, image: item.image });
			if (custom.length === MAX_CUSTOM) break;
		}
	}
	const prefs: MascotPrefs = {
		visible: typeof data.visible === "boolean" ? data.visible : DEFAULT_PREFS.visible,
		motion: typeof data.motion === "boolean" ? data.motion : DEFAULT_PREFS.motion,
		defaultMascotId: DEFAULT_PREFS.defaultMascotId,
		theme:
			readOfficeTheme(data.theme) ??
			(data.lighting === "day" ? { ...DEFAULT_OFFICE_THEME, lighting: "day" } : DEFAULT_OFFICE_THEME),
		animations: {},
		custom,
		assignments: {},
	};
	if (hasMascot(prefs, data.defaultMascotId)) prefs.defaultMascotId = data.defaultMascotId;
	const animations = object(data.animations);
	if (animations) {
		for (const id of [...BUILTIN_IDS, ...custom.map(mascot => mascot.id)]) {
			const animation = readMascotAnimation(animations[id]);
			if (animation) prefs.animations[id] = animation;
		}
	}
	for (const [key, value] of Object.entries(object(data.assignments) ?? {})) {
		if (!isSessionKey(key)) continue;
		const mascotId = object(value)?.mascotId;
		if (hasMascot(prefs, mascotId)) prefs.assignments[key] = { mascotId };
	}
	return prefs;
}

export function resolveMascot(prefs: MascotPrefs, sessionKey?: string): { mascotId: string; image?: string } {
	const assignment =
		sessionKey && Object.hasOwn(prefs.assignments, sessionKey) ? prefs.assignments[sessionKey] : undefined;
	const mascotId = assignment?.mascotId ?? prefs.defaultMascotId;
	const image = BUILTIN_IDS.has(mascotId) ? undefined : prefs.custom.find(mascot => mascot.id === mascotId)?.image;
	return { mascotId, image };
}

function withAssignment(prefs: MascotPrefs, key: string, mascotId?: string): MascotPrefs {
	if (!isSessionKey(key) || mascotId === prefs.assignments[key]?.mascotId) return prefs;
	const assignments = { ...prefs.assignments };
	if (mascotId !== undefined) assignments[key] = { mascotId };
	else delete assignments[key];
	return { ...prefs, assignments };
}

function readJpeg(view: DataView): [number, number] | undefined {
	if (view.getUint16(0) !== 0xffd8) return;
	let offset = 2;
	while (offset + 3 < view.byteLength && view.getUint8(offset++) === 0xff) {
		while (offset < view.byteLength && view.getUint8(offset) === 0xff) offset++;
		if (offset + 2 >= view.byteLength) return;
		const marker = view.getUint8(offset++);
		if (marker === 0xda || marker === 0xd9) return;
		const length = view.getUint16(offset);
		if (length < 2 || offset + length > view.byteLength) return;
		if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
			if (length < 8) return;
			return [view.getUint16(offset + 5), view.getUint16(offset + 3)];
		}
		offset += length;
	}
}

async function makeThumbnail(file: File): Promise<string> {
	const type = file.type;
	if (type !== "image/png" && type !== "image/jpeg" && type !== "image/webp") throw "mascot.importType";
	if (file.size > MAX_FILE_BYTES) throw "mascot.importSize";
	if (file.size < 24) throw "mascot.importDecode";

	// Read dimensions before decoding so a tiny compressed file cannot allocate a huge bitmap.
	const view = new DataView(await (type === "image/jpeg" ? file : file.slice(0, 30)).arrayBuffer());
	let size: [number, number] | undefined;
	if (type === "image/webp") size = readWebp(view);
	else if (type === "image/jpeg") size = readJpeg(view);
	else if (view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a && view.getUint32(12) === 0x49484452)
		size = [view.getUint32(16), view.getUint32(20)];
	if (!size) throw "mascot.importDecode";
	const [width, height] = size;
	if (!width || !height || width > MAX_IMAGE_EDGE || height > MAX_IMAGE_EDGE || width * height > MAX_IMAGE_PIXELS)
		throw "mascot.importDimensions";

	const bitmap = await createImageBitmap(file);
	try {
		const scale = Math.min(1, THUMB_EDGE / Math.max(bitmap.width, bitmap.height));
		const canvas = document.createElement("canvas");
		canvas.width = Math.max(1, Math.round(bitmap.width * scale));
		canvas.height = Math.max(1, Math.round(bitmap.height * scale));
		const context = canvas.getContext("2d");
		if (!context) throw "mascot.importDecode";
		context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
		const image = canvas.toDataURL("image/webp", 0.85);
		if (!isThumbnail(image)) throw "mascot.importDecode";
		return image;
	} finally {
		bitmap.close();
	}
}

export const useMascotStore = create<MascotStore>()((set, get) => {
	let loading: Promise<void> | undefined;
	let writes = Promise.resolve();

	function receive({ revision, value }: IpcOfficePrefsSnapshot) {
		if (revision > get().revision) set({ revision, prefs: readPrefs(value), loadState: "ready" });
	}

	// Serialize this window's edits and reapply each edit if another window saved first.
	function update(change: (prefs: MascotPrefs) => MascotPrefs | MutationError): Promise<MutationError | undefined> {
		const write = writes.then(async () => {
			await get().hydrate();
			if (get().loadState !== "ready") return "mascot.loadError" as const;
			for (;;) {
				const { prefs, revision } = get();
				const next = change(prefs);
				if (typeof next === "string") return next;
				if (next === prefs) return;
				try {
					const result = await window.omp.prefs.saveOffice(revision, next);
					if ("current" in result) {
						receive(result.current);
						continue;
					}
					if (result.revision > get().revision) set({ revision: result.revision, prefs: next });
					return;
				} catch {
					return "mascot.saveError" as const;
				}
			}
		});
		writes = write.then(() => undefined);
		return write;
	}

	return {
		prefs: DEFAULT_PREFS,
		loadState: "pending",
		revision: -1,
		connect: () => {
			const unsubscribe = window.omp?.prefs?.onOfficeChanged?.(receive);
			void get().hydrate();
			return unsubscribe;
		},
		hydrate: () => {
			if (get().loadState === "ready") return Promise.resolve();
			if (loading) return loading;
			set({ loadState: "pending" });
			loading = Promise.resolve().then(async () => {
				try {
					receive(await window.omp.prefs.getOffice());
				} catch {
					if (get().loadState !== "ready") set({ loadState: "failed" });
				} finally {
					loading = undefined;
				}
			});
			return loading;
		},
		setAppearance: ({ visible, motion }) =>
			update(prefs => {
				const nextVisible = visible ?? prefs.visible;
				const nextMotion = motion ?? prefs.motion;
				if (nextVisible === prefs.visible && nextMotion === prefs.motion) return prefs;
				return { ...prefs, visible: nextVisible, motion: nextMotion };
			}),
		setTheme: theme => update(prefs => (theme === prefs.theme ? prefs : { ...prefs, theme })),
		setAnimation: (id, animation) =>
			update(prefs => {
				if (!hasMascot(prefs, id) || (!animation && !prefs.animations[id])) return prefs;
				const animations = { ...prefs.animations };
				if (animation) animations[id] = animation;
				else delete animations[id];
				return { ...prefs, animations };
			}),
		setMascot: (id, key) =>
			update(prefs => {
				if (id !== undefined && !hasMascot(prefs, id)) return prefs;
				if (key !== undefined) return withAssignment(prefs, key, id);
				return id && id !== prefs.defaultMascotId ? { ...prefs, defaultMascotId: id } : prefs;
			}),
		addMascot: async (file, fallbackName) => {
			if (get().prefs.custom.length >= MAX_CUSTOM) return "mascot.importLimit";
			const name = cleanName(file.name.replace(/\.[^.]+$/, "")) || cleanName(fallbackName);
			if (!name) return "mascot.invalidName";
			let image: string;
			try {
				image = await makeThumbnail(file);
			} catch (error) {
				if (error === "mascot.importType" || error === "mascot.importSize" || error === "mascot.importDimensions")
					return error;
				return "mascot.importDecode";
			}
			const id = `custom:${crypto.randomUUID()}`;
			return update(prefs =>
				prefs.custom.length >= MAX_CUSTOM
					? "mascot.importLimit"
					: { ...prefs, custom: [...prefs.custom, { id, name, image }] },
			);
		},
		renameMascot: (id, value) =>
			update(prefs => {
				const name = cleanName(value);
				if (!name) return "mascot.invalidName";
				if (!prefs.custom.some(mascot => mascot.id === id && mascot.name !== name)) return prefs;
				return { ...prefs, custom: prefs.custom.map(mascot => (mascot.id === id ? { ...mascot, name } : mascot)) };
			}),
		removeMascot: id =>
			update(prefs => {
				if (!prefs.custom.some(mascot => mascot.id === id)) return prefs;
				const assignments = { ...prefs.assignments };
				for (const [key, assignment] of Object.entries(assignments)) {
					if (assignment.mascotId === id) delete assignments[key];
				}
				const animations = { ...prefs.animations };
				delete animations[id];
				return {
					...prefs,
					defaultMascotId: prefs.defaultMascotId === id ? DEFAULT_PREFS.defaultMascotId : prefs.defaultMascotId,
					custom: prefs.custom.filter(mascot => mascot.id !== id),
					assignments,
					animations,
				};
			}),
	};
});
