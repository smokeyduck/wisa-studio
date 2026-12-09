import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron } from "playwright";
import { appProfilePaths } from "../src/shared/profile-paths";
import { openSessionSwitcher } from "./session-switcher";

for (const detail of ["full", "compact"] as const) {
	test(`history opens recent, prepends without moving the reader, and finds old text (${detail})`, async () => {
		const profile = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-history-window-"));
		const desktop = appProfilePaths(profile, false).userData;
		const project = path.join(profile, "project");
		await Promise.all([fs.mkdir(desktop, { recursive: true }), fs.mkdir(project)]);
		await fs.writeFile(
			path.join(desktop, "prefs.json"),
			JSON.stringify({
				language: "en",
				firstRunComplete: true,
				transcriptDetail: detail,
			}),
		);
		const env = {
			...process.env,
			WISA_PROFILE_ROOT: profile,
			OMP_SIDECAR: "source",
			OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
			OMP_BUNDLED_OMP: path.resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
			OMP_GUI_TEST_HISTORY: "600",
		};
		Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
		const app = await electron.launch({ args: [path.resolve("."), project], env });
		const isMain = (page: { url(): string }) => page.url().endsWith("/renderer/index.html");
		await expect.poll(() => app.windows().some(isMain)).toBe(true);
		const page = app.windows().find(isMain)!;
		const errors: string[] = [];
		page.on("pageerror", error => errors.push(error.message));
		try {
			await page.setViewportSize({ width: 1280, height: 900 });
			await page.emulateMedia({ reducedMotion: "reduce" });
			const scroll = page.locator(".omp-transcript-scroll");
			await expect(scroll).toHaveAttribute("data-history-start", "520");
			await expect(
				scroll.getByText("History answer 599. This is a bounded local performance fixture.", { exact: true }),
			).toBeVisible();
			expect(await scroll.locator("[data-transcript-kind]").count()).toBeLessThan(50);
			expect(await page.locator(".omp-conversation-nav-marker").count()).toBeLessThan(50);
			// One genuine upward gesture owns the view; moving close to its ceiling loads a page.
			await scroll.hover();
			await page.mouse.wheel(0, -100000);
			await expect(scroll).toHaveAttribute("data-history-start", "440");
			await expect(page.getByRole("button", { name: "Jump to latest", exact: true })).toBeVisible();
			// The next request is activated while reading in the middle, so a prepend
			// must preserve that row's pixel position, not simply jump to the new top.
			// A new reader gesture cancels any outstanding measurement correction.
			await page.mouse.wheel(0, 1);
			await scroll.evaluate(node => {
				node.scrollTop = 600;
			});
			await expect.poll(() => scroll.evaluate(node => Math.abs(node.scrollTop - 600))).toBeLessThan(2);
			await expect
				.poll(() =>
					scroll.evaluate(node => {
						const viewport = node.getBoundingClientRect();
						return [...node.querySelectorAll<HTMLElement>("[data-row-key]")].some(row => {
							const bounds = row.getBoundingClientRect();
							return bounds.bottom > viewport.top + 4 && bounds.top < viewport.bottom;
						});
					}),
				)
				.toBe(true);
			const anchor = await scroll.evaluate(node => {
				const viewport = node.getBoundingClientRect();
				const top = viewport.top;
				const row = [...node.querySelectorAll<HTMLElement>("[data-row-key]")].find(row => {
					const bounds = row.getBoundingClientRect();
					return bounds.bottom > top + 4 && bounds.top < viewport.bottom;
				})!;
				const anchor = { key: row.dataset.rowKey!, offset: row.getBoundingClientRect().top - top };
				node.querySelector<HTMLButtonElement>("button")!.click();
				return anchor;
			});
			await expect(scroll).toHaveAttribute("data-history-start", "360");
			await expect
				.poll(() =>
					scroll.evaluate((node, anchor) => {
						const row = [...node.querySelectorAll<HTMLElement>("[data-row-key]")].find(
							row => row.dataset.rowKey === anchor.key,
						);
						return row
							? Math.abs(row.getBoundingClientRect().top - node.getBoundingClientRect().top - anchor.offset)
							: Infinity;
					}, anchor),
				)
				.toBeLessThan(3);
			// Leaving and returning restores both the admitted page and the reading anchor.
			await page.keyboard.press(process.platform === "darwin" ? "Meta+t" : "Control+t");
			await openSessionSwitcher(page);
			const tabs = page.locator('.omp-tab-scroller [role="tab"]');
			await expect(tabs).toHaveCount(2);
			await expect(scroll).toHaveAttribute("data-history-start", "520");
			await tabs.first().click();
			await page.locator("[data-session-switcher-trigger]").click();
			await expect(scroll).toHaveAttribute("data-history-start", "360");
			await expect
				.poll(() =>
					scroll.evaluate((node, anchor) => {
						const row = [...node.querySelectorAll<HTMLElement>("[data-row-key]")].find(
							row => row.dataset.rowKey === anchor.key,
						);
						return row
							? Math.abs(row.getBoundingClientRect().top - node.getBoundingClientRect().top - anchor.offset)
							: Infinity;
					}, anchor),
				)
				.toBeLessThan(3);
			// Full conversation find must not report "no results" for an unloaded page.
			await scroll.focus();
			// Find belongs to Electron's native menu, which CDP key presses do not invoke.
			await app.evaluate(({ Menu }) => {
				const edit = Menu.getApplicationMenu()!.items.find(item => item.label === "Edit")!;
				const find = edit.submenu!.items.find(item => item.label === "Find…")!;
				find.click();
			});
			const find = page.getByPlaceholder("Find in conversation", { exact: true });
			await expect(find).toBeVisible();
			await find.fill("Image question 2");
			await expect(scroll.getByText("Image question 2", { exact: true })).toBeVisible();
			await page.keyboard.press("Escape");
			await page.getByRole("button", { name: "Jump to latest", exact: true }).click();
			await expect(
				scroll.getByText("History answer 599. This is a bounded local performance fixture.", { exact: true }),
			).toBeVisible();
			await page.screenshot({ path: `test-results/history-window-${detail}.png` });
			const navigator = page.getByRole("navigation", { name: "Conversation navigation" });
			const [rail, viewport] = await Promise.all([navigator.boundingBox(), scroll.boundingBox()]);
			expect(rail!.x - viewport!.x).toBeLessThan(8);
			const marker = navigator.locator('[aria-current="step"]');
			await marker.focus();
			await page.keyboard.press("Home");
			const folded = navigator.locator("[data-group]").first();
			await expect(folded).toBeFocused();
			await expect(folded).toHaveAttribute("aria-expanded", "true");
			await page.keyboard.press("ArrowRight");
			const linkedTurn = navigator.locator(".omp-conversation-nav-list button").first();
			await expect(linkedTurn).toBeFocused();
			const prompt = await linkedTurn.locator("span").innerText();
			await page.keyboard.press("Enter");
			await expect(navigator.locator(".omp-conversation-nav-preview")).toHaveCount(0);
			await expect(scroll.getByText(prompt, { exact: true })).toBeInViewport();
			expect(errors).toEqual([]);
		} finally {
			await app.evaluate(({ app }) => app.exit(0));
			await fs.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
		}
	});
}
