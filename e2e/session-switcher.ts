import { expect, type Page } from "@playwright/test";

/** Reveal the live-session list without changing the selected session. */
export async function openSessionSwitcher(page: Page): Promise<void> {
	const trigger = page.locator("[data-session-switcher-trigger]");
	await expect(trigger).toBeVisible();
	if ((await trigger.getAttribute("aria-expanded")) !== "true") await trigger.click();
	await expect(page.locator(".omp-open-sessions")).toBeVisible();
}
