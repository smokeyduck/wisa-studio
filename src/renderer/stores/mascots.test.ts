import { afterEach, expect, it, vi } from "vitest";
import type { IpcOfficePrefsSnapshot, IpcOfficePrefsWriteResult } from "../../shared/ipc-types";
import type { MascotAnimation } from "../components/mascots/mascot-animation";
import { DEFAULT_OFFICE_THEME } from "../components/mascots/office-theme";
import { resolveMascot, useMascotStore } from "./mascots";

const IMAGE = "data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA";
const MASCOT = { id: "custom:lynx", name: "Lynx", image: IMAGE };
const ANIMATION: MascotAnimation = { idle: "sway", working: "bounce", waiting: "still", done: "pulse", speed: 1.5 };

function installPrefs(initial?: unknown) {
	let stored: IpcOfficePrefsSnapshot = { revision: 0, value: initial };
	const commit = (value: unknown) => (stored = { revision: stored.revision + 1, value: structuredClone(value) });
	const get = vi.fn(async () => stored);
	const set = vi.fn(async (revision: number, value: unknown): Promise<IpcOfficePrefsWriteResult> => {
		if (revision !== stored.revision) return { current: stored };
		return { revision: commit(value).revision };
	});
	vi.stubGlobal("window", { omp: { prefs: { getOffice: get, saveOffice: set } } });
	return { get, set, commit };
}

function freshRenderer() {
	useMascotStore.setState(useMascotStore.getInitialState(), true);
	return useMascotStore.getState();
}

afterEach(() => {
	freshRenderer();
	vi.unstubAllGlobals();
});

it("round-trips a library item, its new name and session overrides independently of the defaults", async () => {
	installPrefs({ custom: [MASCOT] });
	const gallery = useMascotStore.getState();
	await gallery.hydrate();
	await gallery.renameMascot(MASCOT.id, "  Workshop lynx  ");
	await gallery.setAppearance({ visible: true, motion: false });
	await gallery.setTheme({ ...DEFAULT_OFFICE_THEME, lighting: "day" });
	await gallery.setAnimation(MASCOT.id, ANIMATION);
	await gallery.setMascot("google");
	await gallery.setMascot(MASCOT.id, "session");
	await freshRenderer().hydrate();

	const { prefs } = useMascotStore.getState();
	expect(prefs).toMatchObject({
		visible: true,
		motion: false,
		theme: { lighting: "day" },
		animations: { [MASCOT.id]: ANIMATION },
		custom: [{ ...MASCOT, name: "Workshop lynx" }],
	});
	expect(resolveMascot(prefs, "session")).toEqual({ mascotId: MASCOT.id, image: IMAGE });
	expect(resolveMascot(prefs, "another-session")).toEqual({ mascotId: "google", image: undefined });

	await gallery.setMascot(undefined, "session");
	expect(resolveMascot(useMascotStore.getState().prefs, "session")).toEqual({
		mascotId: "google",
		image: undefined,
	});
});

it("starts a new profile with the Office hidden and the original night design", async () => {
	installPrefs();
	await useMascotStore.getState().hydrate();

	expect(useMascotStore.getState().prefs).toMatchObject({ visible: false, theme: { lighting: "night" } });
});

it("strips legacy rooms on read and write without losing mascot images, assignments or explicit lighting", async () => {
	const legacy = {
		visible: true,
		motion: false,
		defaultMascotId: "google",
		custom: [MASCOT],
	};
	const bridge = installPrefs({
		...legacy,
		lighting: "day",
		roomId: "library",
		assignments: { work: { mascotId: MASCOT.id, roomId: "art" }, roomOnly: { roomId: "gamer" } },
	});
	const gallery = useMascotStore.getState();
	await gallery.hydrate();

	const expected = {
		...legacy,
		theme: { ...DEFAULT_OFFICE_THEME, lighting: "day" },
		animations: {},
		assignments: { work: { mascotId: MASCOT.id } },
	};
	const { prefs } = useMascotStore.getState();
	expect(prefs).toEqual(expected);
	expect(resolveMascot(prefs, "work")).toEqual({ mascotId: MASCOT.id, image: IMAGE });
	expect(resolveMascot(prefs, "roomOnly")).toEqual({ mascotId: "google", image: undefined });

	await gallery.setAppearance({ motion: true });
	expect((await bridge.get()).value).toEqual({ ...expected, motion: true });
});

it("drops invalid saved images and orphaned references without losing valid assignments", async () => {
	installPrefs({
		visible: "false",
		motion: 0,
		lighting: "dusk",
		defaultMascotId: "custom:remote",
		custom: [
			{ ...MASCOT, name: "\u0000 Lynx " },
			{ ...MASCOT, name: "Duplicate ID" },
			{ ...MASCOT, id: "wisa" },
			{ ...MASCOT, id: "custom:remote", image: "https://example.test/mascot.webp" },
			{ ...MASCOT, id: "custom:svg", image: "data:image/svg+xml,<svg/>" },
			{ ...MASCOT, id: "custom:truncated", image: IMAGE.slice(0, -4) },
		],
		animations: { wisa: { ...ANIMATION, speed: 200 }, google: ANIMATION, "custom:remote": ANIMATION },
		theme: { ...DEFAULT_OFFICE_THEME, colors: { wall: "url(https://example.test)" } },
		assignments: {
			safe: { mascotId: MASCOT.id },
			remote: { mascotId: "custom:remote" },
			constructor: { mascotId: MASCOT.id },
			stale: { mascotId: "custom:svg" },
		},
	});
	await useMascotStore.getState().hydrate();

	const { prefs } = useMascotStore.getState();
	expect(prefs).toEqual({
		visible: false,
		motion: true,
		theme: DEFAULT_OFFICE_THEME,
		animations: { google: ANIMATION },
		defaultMascotId: "wisa",
		custom: [MASCOT],
		assignments: { safe: { mascotId: MASCOT.id } },
	});
});

it("deletes a mascot used by defaults and sessions without changing other assignments", async () => {
	installPrefs({
		defaultMascotId: MASCOT.id,
		custom: [MASCOT],
		animations: { [MASCOT.id]: ANIMATION, google: ANIMATION },
		assignments: {
			work: { mascotId: MASCOT.id },
			fun: { mascotId: MASCOT.id },
			other: { mascotId: "google" },
		},
	});
	const gallery = useMascotStore.getState();
	await gallery.hydrate();
	await gallery.removeMascot(MASCOT.id);

	const { prefs } = useMascotStore.getState();
	for (const session of ["work", "fun"]) {
		expect(resolveMascot(prefs, session)).toEqual({ mascotId: "wisa", image: undefined });
	}
	expect(resolveMascot(prefs, "other").mascotId).toBe("google");
	await freshRenderer().hydrate();
	const { custom, assignments, animations } = useMascotStore.getState().prefs;
	expect(custom).toEqual([]);
	expect(assignments).toEqual({ other: { mascotId: "google" } });
	expect(animations).toEqual({ google: ANIMATION });
});

it("applies edits queued during hydration to the saved library, not the startup defaults", async () => {
	const bridge = installPrefs();
	const disk = Promise.withResolvers<IpcOfficePrefsSnapshot>();
	bridge.get.mockReturnValueOnce(disk.promise);
	const gallery = useMascotStore.getState();
	const hydration = gallery.hydrate();
	const rename = gallery.renameMascot(MASCOT.id, "Bobcat");
	const assign = gallery.setMascot(MASCOT.id, "session");
	disk.resolve({ revision: 0, value: { custom: [MASCOT], assignments: { session: { mascotId: "google" } } } });
	await Promise.all([hydration, rename, assign]);

	const { prefs } = useMascotStore.getState();
	expect(prefs.custom).toEqual([{ ...MASCOT, name: "Bobcat" }]);
	expect(resolveMascot(prefs, "session")).toEqual({ mascotId: MASCOT.id, image: IMAGE });
});

it("keeps a mascot visible after a failed deletion and still saves the next edit", async () => {
	const bridge = installPrefs({ visible: true, custom: [MASCOT], defaultMascotId: MASCOT.id });
	bridge.set.mockRejectedValueOnce(new Error("disk full"));
	const gallery = useMascotStore.getState();
	await gallery.hydrate();

	expect(await gallery.removeMascot(MASCOT.id)).toBe("mascot.saveError");
	expect(resolveMascot(useMascotStore.getState().prefs).image).toBe(IMAGE);
	await gallery.setAppearance({ visible: false });
	await freshRenderer().hydrate();
	const { prefs } = useMascotStore.getState();
	expect(prefs.visible).toBe(false);
	expect(resolveMascot(prefs)).toEqual({ mascotId: MASCOT.id, image: IMAGE });
});

it("reapplies a mascot edit without undoing a newer Office change from another window", async () => {
	const bridge = installPrefs({ visible: true, custom: [MASCOT] });
	const gallery = useMascotStore.getState();
	await gallery.hydrate();
	bridge.commit({ visible: false, custom: [MASCOT], defaultMascotId: "google" });

	expect(await gallery.renameMascot(MASCOT.id, "Bobcat")).toBeUndefined();
	await freshRenderer().hydrate();
	expect(useMascotStore.getState().prefs).toMatchObject({
		visible: false,
		defaultMascotId: "google",
		custom: [{ ...MASCOT, name: "Bobcat" }],
	});
});

it("rejects mislabeled SVG and oversized raster dimensions before handing the file to the decoder", async () => {
	const bitmap = vi.fn();
	vi.stubGlobal("createImageBitmap", bitmap);
	const { addMascot } = useMascotStore.getState();
	const svg = new File(["<svg xmlns='http://www.w3.org/2000/svg'/>"], "picture.png", { type: "image/png" });
	const bytes = new ArrayBuffer(24);
	const png = new DataView(bytes);
	png.setUint32(0, 0x89504e47);
	png.setUint32(4, 0x0d0a1a0a);
	png.setUint32(12, 0x49484452);
	png.setUint32(16, 20_000);
	png.setUint32(20, 20_000);
	const large = new File([bytes], "large.png", { type: "image/png" });

	expect(await addMascot(svg, "Picture")).toBe("mascot.importDecode");
	expect(await addMascot(large, "Picture")).toBe("mascot.importDimensions");
	expect(bitmap).not.toHaveBeenCalled();
});
