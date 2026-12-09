import { once } from "node:events";
import * as fs from "node:fs/promises";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron, type Page } from "playwright";
import { vi } from "../src/renderer/locales/vi";
import { DEFAULT_CATALOGS } from "../src/shared/agent-pack-catalogs";
import { appProfilePaths } from "../src/shared/profile-paths";
import type { RpcCommand } from "../src/shared/rpc-types";
import { openSessionSwitcher } from "./session-switcher";

const viewport = { width: 1536, height: 1088 };

function screenshot(page: Page, name: string) {
	return page.screenshot({ path: `test-results/voice-${name}-1536x1088.png`, animations: "disabled", scale: "css" });
}

test("Voice Mode configures the mic by right-click, captures dictation, and plays only the final spoken reply", async () => {
	const profile = await fs.mkdtemp(path.join(tmpdir(), "wisa-voice-mode-"));
	let app: ElectronApplication | undefined;
	try {
		const { userData } = appProfilePaths(profile, false);
		const project = path.join(profile, "project");
		const record = path.join(profile, "commands.jsonl");
		await Promise.all([fs.mkdir(userData, { recursive: true }), fs.mkdir(project), fs.writeFile(record, "")]);
		await fs.writeFile(
			path.join(userData, "prefs.json"),
			JSON.stringify({
				firstRunComplete: true,
				language: "vi",
				networkLookupEnabled: false,
				pluginCatalogsOffered: DEFAULT_CATALOGS.map(catalog => catalog.source),
			}),
		);
		const env = {
			...process.env,
			WISA_PROFILE_ROOT: profile,
			WISA_BROWSER_USE_AUTO_UPDATE: "0",
			OMP_SIDECAR: "source",
			OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
			OMP_GUI_TEST_RECORD: record,
			OMP_GUI_TEST_VOICE: "1",
		};
		Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
		const host = await electron.launch({ args: [".", project], env });
		app = host;
		const isMain = (page: Page) => new URL(page.url()).pathname.endsWith("/renderer/index.html");
		await expect.poll(() => host.windows().some(isMain)).toBe(true);
		const page = host.windows().find(isMain)!;
		await (await host.browserWindow(page)).evaluate(
			(window, size) => window.setContentSize(size.width, size.height),
			viewport,
		);
		await page.setViewportSize(viewport);
		await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
		await expect.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status).toBe("ready");
		expect(await page.evaluate(() => ({ width: innerWidth, height: innerHeight }))).toEqual(viewport);

		// Use a non-silent 48 kHz input; exercise the real capture worklet and PCM bridge to Core.
		await page.evaluate(() => {
			const root = document.documentElement;
			root.dataset.fixtureMicRequests = "0";
			const play = HTMLAudioElement.prototype.play;
			HTMLAudioElement.prototype.play = function () {
				this.addEventListener(
					"ended",
					() => {
						root.dataset.fixtureSpeechPlayed = String(Number(root.dataset.fixtureSpeechPlayed ?? 0) + 1);
					},
					{ once: true },
				);
				return play.call(this);
			};
			navigator.mediaDevices.getUserMedia = async () => {
				root.dataset.fixtureMicRequests = String(Number(root.dataset.fixtureMicRequests) + 1);
				const context = new AudioContext({ sampleRate: 48_000 });
				const destination = context.createMediaStreamDestination();
				const tone = context.createOscillator();
				if (!root.dataset.fixtureSilentMic) tone.connect(destination);
				tone.start();
				const [track] = destination.stream.getAudioTracks();
				const stop = track.stop.bind(track);
				track.stop = () => {
					stop();
					tone.stop();
					void context.close();
				};
				return destination.stream;
			};
		});
		const recorded = async () =>
			(await fs.readFile(record, "utf8"))
				.trim()
				.split("\n")
				.filter(Boolean)
				.map(line => JSON.parse(line) as RpcCommand);
		const captures = async () => (await recorded()).filter(command => command.type === "host_dictation_start");
		const readAloud = async () =>
			(await recorded())
				.filter(command => command.type === "synthesize_speech")
				.map(({ text, language }) => ({ text, language }));
		const hasAudio = async () => {
			const commands = await recorded();
			const start = commands.findLastIndex(command => command.type === "host_dictation_start");
			return commands.some((command, index) => {
				if (index <= start || command.type !== "host_dictation_audio") return false;
				const pcm = Buffer.from(command.pcm16Base64, "base64");
				return pcm.length === 3200 && pcm.some(byte => byte !== 0);
			});
		};
		const mic = page.getByTestId("composer-mic");
		const settings = page.getByRole("dialog", { name: vi["voice.mic.settings"], exact: true });
		const enable = settings.getByRole("switch", { name: vi["voice.mic.enable"], exact: true });
		const dialog = page.getByRole("dialog", { name: vi["voice.dictation.confirmTitle"], exact: true });
		const language = dialog.getByRole("combobox", { name: vi["voice.dictation.language"] });
		const recording = page.locator('.omp-dictation[data-phase="recording"]');
		const composer = page.locator(".omp-composer-box textarea");
		const dictated = "Vérifie le résultat";
		const reply = page.getByText("Local fixture reply", { exact: true });

		await expect(mic).toHaveAccessibleName(vi["voice.mic.off"]);
		await mic.hover();
		await expect(mic).toHaveAttribute("title", `${vi["voice.mic.off"]} · ${vi["voice.mic.settingsHint"]}`);
		await mic.click();
		await expect(dialog).toBeHidden();
		expect(await captures()).toEqual([]);
		await mic.click({ button: "right" });
		await expect(enable).toHaveAttribute("aria-checked", "false");
		await screenshot(page, "micro-settings");
		await enable.click();
		await expect(enable).toHaveAttribute("aria-checked", "true");
		await settings.press("Escape");
		await expect(settings).toBeHidden();
		await expect(mic).toHaveAccessibleName(vi["voice.mic.start"]);

		await mic.click();
		await expect(language).toHaveValue("vi");
		await expect(language).toBeInViewport();
		await screenshot(page, "confirm");
		await dialog.getByRole("button", { name: vi["voice.dictation.cancel"], exact: true }).click();
		await expect(dialog).toBeHidden();
		await expect(page.locator("html")).toHaveAttribute("data-fixture-mic-requests", "0");
		expect(await captures()).toEqual([]);

		await mic.click();
		await language.selectOption("fr");
		await dialog.getByRole("button", { name: vi["voice.dictation.startRecording"], exact: true }).click();
		await expect(recording).toBeVisible();
		await expect.poll(async () => (await captures()).map(command => command.language)).toEqual(["fr"]);
		await expect.poll(hasAudio).toBe(true);
		await screenshot(page, "recording");
		await composer.press("Enter");
		await expect(composer).toHaveValue(dictated);
		expect(await readAloud()).toEqual([]);
		await composer.press("Enter");
		await expect(reply).toHaveCount(1);
		await expect.poll(readAloud).toEqual([{ text: "Local fixture reply", language: "fr" }]);
		await expect(page.locator("html")).toHaveAttribute("data-fixture-speech-played", "1");
		const sent = async (message: string) =>
			(await recorded()).find(command => command.type === "prompt" && command.message === message);
		expect(await sent(dictated)).toMatchObject({ voiceLanguage: "fr" });

		// The same session reuses the choice. Replacing the transcript with typed text removes its provenance.
		await mic.click();
		await expect(recording).toBeVisible();
		await expect(dialog).toBeHidden();
		await expect.poll(async () => (await captures()).map(command => command.language)).toEqual(["fr", "fr"]);
		await expect.poll(hasAudio).toBe(true);
		await composer.press("Enter");
		await expect(composer).toHaveValue(dictated);
		await composer.fill("A regular typed prompt");
		await composer.press("Enter");
		await expect(reply).toHaveCount(2);
		expect(await sent("A regular typed prompt")).toBeDefined();
		expect(await sent("A regular typed prompt")).not.toHaveProperty("voiceLanguage");
		expect(await readAloud()).toHaveLength(1);

		const tabs = page.locator('.omp-tab-scroller [role="tab"]');
		const second = await page.evaluate(cwd => window.omp.tabs.spawn({ cwd }), project);
		if (!second?.tabId) throw new Error("Could not create the second test session");
		await openSessionSwitcher(page);
		await expect(tabs).toHaveCount(2);
		await expect
			.poll(
				async () =>
					(await page.evaluate(() => window.omp.tabs.list())).find(tab => tab.tabId === second.tabId)?.status,
			)
			.toBe("ready");
		await tabs.last().click();
		await expect(tabs.last()).toHaveAttribute("aria-selected", "true");
		await page.locator("[data-session-switcher-trigger]").click();
		await expect(mic).toHaveAccessibleName(vi["voice.mic.off"]);
		await mic.press("Shift+F10");
		await expect(settings).toBeVisible();
		await enable.click();
		await expect(enable).toHaveAttribute("aria-checked", "true");
		await settings.press("Escape");
		await expect(settings).toBeHidden();
		await mic.click();
		await expect(language).toHaveValue("vi");
		await dialog.getByRole("button", { name: vi["voice.dictation.cancel"], exact: true }).click();
		await openSessionSwitcher(page);
		await tabs.first().click();
		await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
		await page.locator("[data-session-switcher-trigger]").click();
		await mic.click();
		await expect(recording).toBeVisible();
		await expect.poll(async () => (await captures()).map(command => command.language)).toEqual(["fr", "fr", "fr"]);
		await composer.press("Escape");
		await expect(recording).toBeHidden();

		await page.evaluate(() => {
			document.documentElement.dataset.fixtureSilentMic = "true";
		});
		await mic.click();
		await expect(recording).toBeVisible();
		await composer.press("Enter");
		await expect(page.getByText(vi["voice.dictation.noMicSignal"], { exact: true })).toBeVisible();
		await expect(composer).toHaveValue("");
		await expect(recording).toBeHidden();
		await screenshot(page, "conversation");
	} finally {
		if (app && app.process().exitCode === null) {
			const exited = once(app.process(), "exit");
			await app.evaluate(({ app }) => app.exit(0));
			await exited;
		}
		await fs.rm(profile, { recursive: true, force: true });
	}
});
