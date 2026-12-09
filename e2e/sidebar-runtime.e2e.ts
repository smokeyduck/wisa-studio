import { once } from "node:events";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron, type Page } from "playwright";
import { appProfilePaths, WISA_PROJECT_CONFIG_DIR } from "../src/shared/profile-paths";
import type { RpcMcpServersResult, RpcTerminalSnapshot } from "../src/shared/rpc-types";

// Real bundled Core + a local stdio MCP server; no provider, credentials, or external network.
test("sidebar embeds a working shell and follows live MCP disable/enable", async () => {
	const profile = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-sidebar-runtime-"));
	const { agentDir: agent, userData } = appProfilePaths(profile, false);
	const project = path.join(profile, "project");
	const config = path.join(project, WISA_PROJECT_CONFIG_DIR);
	await fs.mkdir(userData, { recursive: true });
	await fs.mkdir(config, { recursive: true });
	await fs.mkdir(agent, { recursive: true });
	await fs.writeFile(path.join(userData, "prefs.json"), JSON.stringify({ language: "vi", firstRunComplete: true }));
	await fs.writeFile(path.join(agent, "config.yml"), "mcp:\n  shared: false\n  enableProjectConfig: true\n");
	const serverPath = path.join(profile, "mcp.cjs");
	await fs.writeFile(
		serverPath,
		`
const readline = require("node:readline");
readline.createInterface({ input: process.stdin }).on("line", line => {
  const request = JSON.parse(line);
  if (request.id === undefined) return;
  let result;
  switch (request.method) {
    case "initialize": result = { protocolVersion: request.params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "sidebar-proof", version: "1" } }; break;
    case "tools/list": result = { tools: [{ name: "echo", description: "Echo local proof", inputSchema: { type: "object", properties: {} } }] }; break;
    case "tools/call": result = { content: [{ type: "text", text: "local MCP proof" }] }; break;
    default: result = {};
  }
  process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: request.id, result }) + "\\n");
});
`,
	);
	await fs.writeFile(
		path.join(config, "mcp.json"),
		JSON.stringify({
			mcpServers: {
				"sidebar-proof": { command: process.execPath, args: [serverPath] },
			},
		}),
	);
	const env: Record<string, string> = {
		WISA_PROFILE_ROOT: profile,
		OMP_BUNDLED_OMP: path.resolve(
			process.env.OMP_BUNDLED_OMP ?? (process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
		),
	};
	for (const [key, value] of Object.entries(process.env)) {
		if (value !== undefined && !/^(?:ELECTRON_|OMP_|PI_|WISA_)/i.test(key)) env[key] = value;
	}
	const app = await electron.launch({ args: [path.resolve("out/main/index.js"), project], env });
	try {
		let mainPage: Page | undefined;
		await expect
			.poll(() => {
				mainPage = app.windows().find(window => window.url().endsWith("/out/renderer/index.html"));
				return mainPage !== undefined;
			})
			.toBe(true);
		if (!mainPage) throw new Error("Main Studio renderer did not open");
		const page = mainPage;
		const errors: string[] = [];
		page.on("pageerror", error => errors.push(error.message));
		await page.waitForFunction(() => window.omp?.rpc != null);
		await expect.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status).toBe("ready");
		const mainWindow = await app.browserWindow(page);
		await mainWindow.evaluate(window => window.setContentSize(1280, 907));
		const servers = () =>
			page.evaluate(async () => {
				const response = await window.omp.rpc.getMcpServers();
				if (!response.success) throw new Error(response.error);
				return (response.data as RpcMcpServersResult).servers;
			});
		await expect
			.poll(async () => (await servers()).find(server => server.name === "sidebar-proof")?.status)
			.toBe("connected");
		await page
			.getByRole("dialog", { name: "Chào mừng đến với WISA", exact: true })
			.getByRole("button", { name: "Đóng", exact: true })
			.click();
		const toggle = page.getByRole("button", { name: "Thanh bên phải", exact: true });
		await toggle.click();
		const inspector = page.locator(".omp-inspector");
		await inspector.getByRole("button", { name: "Tổng quan", exact: true }).click();
		await expect(inspector.locator('header button[aria-pressed="true"]')).toHaveText("Tổng quan");
		await expect(inspector.getByText("sidebar-proof", { exact: true })).toBeVisible();
		await expect(inspector.getByText("1 công cụ", { exact: true })).toBeVisible();
		await expect(inspector.getByRole("heading", { name: "Thay đổi", exact: true })).toHaveCount(0);
		await page.screenshot({ path: "test-results/sidebar-overview-vi.png", animations: "disabled" });
		await inspector.getByRole("button", { name: "Terminal", exact: true }).click();
		await expect(inspector.getByText("Chưa mở terminal nào", { exact: true })).toBeVisible();
		const shellPicker = inspector.getByRole("combobox", { name: "Trình dòng lệnh mặc định", exact: true });
		await expect(shellPicker).toHaveValue("");
		await expect(shellPicker.getByRole("option", { name: "Mặc định hệ thống", exact: true })).toHaveCount(1);
		const windows = process.platform === "win32";
		const profileOption = shellPicker
			.getByRole("option", { name: windows ? "Command Prompt (cmd)" : "Bash", exact: true })
			.first();
		const shellPath = (await profileOption.getAttribute("value")) ?? "";
		expect(shellPath).not.toBe("");
		await shellPicker.selectOption(shellPath);
		await expect(shellPicker).toHaveValue(shellPath);
		await inspector.getByRole("button", { name: "Tổng quan", exact: true }).click();
		await inspector.getByRole("button", { name: "Terminal", exact: true }).click();
		await expect(shellPicker).toHaveValue(shellPath);
		await page.screenshot({ path: "test-results/sidebar-terminal-shell-picker-vi.png", animations: "disabled" });
		await inspector.getByRole("button", { name: "Shell mới", exact: true }).click();
		await expect(inspector.locator(".xterm-screen")).toBeVisible();
		await expect(shellPicker).toHaveCount(0);
		const terminalId = await page.evaluate(async () => {
			const result = await window.omp.rpc.command({ type: "terminal_list" });
			if (!result.success) throw new Error(result.error);
			if (
				!result.data ||
				typeof result.data !== "object" ||
				!("terminals" in result.data) ||
				!Array.isArray(result.data.terminals)
			)
				throw new Error("Missing terminal list");
			const terminals: unknown[] = result.data.terminals;
			const shell = terminals.find(
				entry => entry && typeof entry === "object" && "kind" in entry && entry.kind === "shell",
			);
			if (!shell || typeof shell !== "object" || !("terminalId" in shell) || typeof shell.terminalId !== "string")
				throw new Error("Missing shell");
			return shell.terminalId;
		});
		expect(terminalId).toBeTruthy();
		const composer = page.locator('.omp-session-pane[data-active="true"] .omp-composer-box textarea');
		await composer.click();
		await expect(composer).toBeFocused();
		await expect(inspector.locator(".xterm-screen")).toBeVisible();
		await inspector.locator("header").getByRole("button", { name: "Đóng", exact: true }).click();
		await expect(inspector).toHaveCount(0);
		await toggle.click();
		await inspector.getByRole("button", { name: "Terminal", exact: true }).click();
		await expect(inspector.locator(".xterm-screen")).toBeVisible();
		const viewport = inspector.locator(".omp-terminal-viewport");
		await viewport.click();
		await page.keyboard.type(
			windows ? "for %p in (OK) do @echo SIDEBAR_CMD_%p" : 'printf "SIDEBAR_%s:%s\\n" SHELL_OK "$BASH_VERSION"',
		);
		await page.keyboard.press("Enter");
		const terminalOutput = () =>
			page.evaluate(async id => {
				const result = await window.omp.rpc.command({ type: "terminal_snapshot", terminalId: id });
				if (!result.success) throw new Error(result.error);
				return (result.data as RpcTerminalSnapshot).data;
			}, terminalId);
		await expect.poll(terminalOutput).toMatch(windows ? /SIDEBAR_CMD_OK/ : /SIDEBAR_SHELL_OK:\d+\.\d+/);
		await page.keyboard.type("node -i");
		await page.keyboard.press("Enter");
		await expect.poll(terminalOutput).toMatch(/Welcome to Node\.js/);
		await page.keyboard.type('var sidebarCompletionProof = "SIDEBAR_TAB_OK"');
		await page.keyboard.press("Enter");
		await expect.poll(terminalOutput).toMatch(/\bundefined\b/);
		await page.keyboard.type("sidebarComple");
		await page.keyboard.press("Tab");
		await page.keyboard.press("Enter");
		await expect.poll(terminalOutput).toContain("'SIDEBAR_TAB_OK'");
		await page.keyboard.type(".exit");
		await page.keyboard.press("Enter");
		await page.screenshot({ path: "test-results/sidebar-terminal-vi.png", animations: "disabled" });
		await inspector.getByRole("button", { name: "Đóng terminal", exact: true }).click();
		await expect(shellPicker).toHaveValue(shellPath);
		await inspector.getByRole("button", { name: "Tổng quan", exact: true }).click();
		const disabled = await page.evaluate(() => window.omp.rpc.mcpAction("sidebar-proof", "disable"));
		expect(disabled.success).toBe(true);
		await expect(inspector.getByText("Tắt", { exact: true })).toBeVisible();
		await expect(inspector.getByText("1 công cụ", { exact: true })).toHaveCount(0);
		const enabled = await page.evaluate(() => window.omp.rpc.mcpAction("sidebar-proof", "enable"));
		expect(enabled.success).toBe(true);
		await expect(inspector.getByText("Đã kết nối", { exact: true })).toBeVisible();
		await expect(inspector.getByText("1 công cụ", { exact: true })).toBeVisible();
		expect(errors).toEqual([]);
	} finally {
		const child = app.process();
		if (child.exitCode === null && child.signalCode === null) {
			const exited = once(child, "exit", { signal: AbortSignal.timeout(10_000) });
			await Promise.all([
				exited,
				app.evaluate(({ app }) => {
					setImmediate(() => app.quit());
				}),
			]);
		}
		await fs.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
	}
});
