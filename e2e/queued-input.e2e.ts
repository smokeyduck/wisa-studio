import { once } from "node:events";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron } from "playwright";
import { appProfilePaths } from "../src/shared/profile-paths";
import type { RpcCommand } from "../src/shared/rpc-types";

test("queued logs stay bounded and both send shortcuts reduce wire input", async () => {
	const profile = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-queued-input-"));
	const userData = appProfilePaths(profile, false).userData;
	const record = path.join(profile, "commands.jsonl");
	await fs.mkdir(userData, { recursive: true });
	await fs.writeFile(path.join(userData, "prefs.json"), JSON.stringify({ language: "en", firstRunComplete: true }));
	const env = {
		...process.env,
		WISA_PROFILE_ROOT: profile,
		OMP_SIDECAR: "source",
		OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
		OMP_BUNDLED_OMP: path.resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
		OMP_GUI_TEST_RECORD: record,
	};
	Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
	const app = await electron.launch({ args: [path.resolve("out/main/index.js")], env });
	const commands = async (): Promise<RpcCommand[]> =>
		(await fs.readFile(record, "utf8"))
			.trim()
			.split("\n")
			.map(line => JSON.parse(line) as RpcCommand);
	try {
		await expect.poll(() => app.windows().some(page => page.url().endsWith("/renderer/index.html"))).toBe(true);
		const page = app.windows().find(page => page.url().endsWith("/renderer/index.html"))!;
		const errors: string[] = [];
		page.on("pageerror", error => errors.push(error.message));
		await expect.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status).toBe("ready");
		await (await app.browserWindow(page)).evaluate(window => window.setContentSize(1280, 900));
		const input = page.locator(".omp-composer-box textarea");
		const json = '{\n  "id": 9007199254740993,\n  "message": "keep  spaces"\n}';
		const compact = '{"id":9007199254740993,"message":"keep  spaces"}';
		await input.fill(json);
		await input.press("Enter");
		await expect
			.poll(async () => (await commands()).some(c => c.type === "prompt" && c.message === compact))
			.toBe(true);
		await expect(page.getByText("Local fixture reply", { exact: true })).toBeVisible();
		const longMessage = Array.from(
			{ length: 20 },
			(_, index) => `Rounded disclosure proof ${index}: preserve the complete user message.`,
		).join("\n");
		await input.fill(longMessage);
		await input.press("Enter");
		await expect(page.getByText("Local fixture reply", { exact: true })).toHaveCount(2);
		const userMessage = page.locator(".omp-user-bubble-content").filter({ hasText: "Rounded disclosure proof 0:" });
		const userExpand = userMessage.getByRole("button", { name: "Expand", exact: true });
		await expect(userExpand).toBeVisible();
		await userExpand.scrollIntoViewIfNeeded();
		await expect(userExpand).toBeInViewport();
		const squareControls = await page.locator(".omp-pressable").evaluateAll(nodes =>
			nodes
				.filter(node => {
					const style = getComputedStyle(node);
					return (
						node.getClientRects().length > 0 &&
						(style.backgroundImage !== "none" || style.boxShadow !== "none") &&
						[
							style.borderTopLeftRadius,
							style.borderTopRightRadius,
							style.borderBottomLeftRadius,
							style.borderBottomRightRadius,
						].some(radius => Number.parseFloat(radius) <= 0)
					);
				})
				.map(node => ({ text: node.textContent, className: node.className })),
		);
		expect(squareControls).toEqual([]);
		await page.screenshot({
			path: "test-results/rounded-user-message-collapsed-1280x900.png",
			animations: "disabled",
		});
		await userExpand.click();
		await expect(userMessage).toContainText("Rounded disclosure proof 19:");
		const userCollapse = userMessage.getByRole("button", { name: "Collapse", exact: true });
		await expect(userCollapse).toHaveAttribute("aria-expanded", "true");
		await userCollapse.click();
		await expect(userExpand).toHaveAttribute("aria-expanded", "false");
		await input.fill("fixture running");
		await input.press("Enter");
		await expect(page.getByRole("button", { name: "Abort", exact: true })).toBeVisible();

		const records = Array.from(
			{ length: 100 },
			(_, index) => `ERROR ${index}: diagnostic record, preserve this evidence`,
		);
		await input.fill(records.join("\n\n\n\n"));
		await input.press(process.platform === "darwin" ? "Meta+Enter" : "Control+Enter");
		await expect
			.poll(async () => (await commands()).some(c => c.type === "follow_up" && c.message === records.join("\n\n")))
			.toBe(true);
		const bubble = page.locator(".omp-queued-bubble");
		await expect(bubble).toHaveCount(1);
		await expect(bubble).toBeVisible();
		const expand = bubble.getByRole("button", { name: "Expand", exact: true });
		await expect(expand).toHaveAttribute("aria-expanded", "false");
		await expect.poll(() => bubble.evaluate(node => node.getBoundingClientRect().height)).toBeLessThan(110);
		await page.screenshot({ path: "test-results/queued-input-collapsed.png", animations: "disabled" });
		const previewId = await expand.getAttribute("aria-controls");
		await expand.click();
		const full = bubble.locator(`[id="${previewId}"]`);
		await expect(full).toHaveText(records.join("\n\n"));
		await expect.poll(() => full.evaluate(node => node.clientHeight)).toBeLessThanOrEqual(160);
		await full.evaluate(node => {
			node.scrollTop = node.scrollHeight;
		});
		await page.screenshot({ path: "test-results/queued-input-expanded.png", animations: "disabled" });
		await bubble.getByRole("button", { name: "Collapse", exact: true }).click();
		await expect.poll(() => bubble.evaluate(node => node.getBoundingClientRect().height)).toBeLessThan(110);

		await input.fill(json);
		await input.press("Control+Enter");
		const controlLane = "follow_up";
		await expect
			.poll(async () => (await commands()).some(c => c.type === controlLane && c.message === compact))
			.toBe(true);
		await expect(bubble).toHaveCount(2);
		await bubble
			.filter({ hasText: "ERROR 0:" })
			.getByRole("button", { name: "Remove from queue", exact: true })
			.click();
		await expect(bubble).toHaveCount(1);
		expect(errors).toEqual([]);
	} finally {
		const exited = once(app.process(), "exit");
		await app.evaluate(({ app }) => app.exit(0));
		await exited;
		await fs.rm(profile, { recursive: true, force: true });
	}
});
