import { once } from "node:events";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { stripVTControlCharacters } from "node:util";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron, type Page } from "playwright";
import { DEFAULT_CATALOGS, OFFERED_CATALOGS_PREF } from "../src/shared/agent-pack-catalogs";
import { appProfilePaths, WISA_PROJECT_CONFIG_DIR } from "../src/shared/profile-paths";
import type { RpcMcpServersResult, RpcSessionState, RpcTerminalSnapshot } from "../src/shared/rpc-types";

function launchStudio(profile: string, ...args: string[]) {
	const env: Record<string, string> = {
		WISA_PROFILE_ROOT: profile,
		OMP_BUNDLED_OMP: path.resolve(
			process.env.OMP_BUNDLED_OMP ?? (process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
		),
	};
	for (const [key, value] of Object.entries(process.env)) {
		if (value !== undefined && !/^(?:ELECTRON_|OMP_|PI_|WISA_)/i.test(key)) env[key] = value;
	}
	return electron.launch({ args: [path.resolve("out/main/index.js"), ...args], env });
}

async function closeStudio(app: ElectronApplication, profile: string) {
	const child = app.process();
	try {
		if (child.exitCode === null && child.signalCode === null) {
			const page = app.windows()[0];
			await Promise.all([
				once(child, "exit", { signal: AbortSignal.timeout(15_000) }),
				page?.evaluate(() => window.omp.app.quit()).catch(() => {}),
			]);
		}
	} finally {
		await fs.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
	}
}

// Real bundled Core + a local stdio MCP server; no provider, credentials, or external network.
test("sidebar embeds a working shell, follows live MCP changes and shows a new session in Work", async () => {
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
	const app = await launchStudio(profile, project);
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
			page
				.evaluate(async id => {
					const result = await window.omp.rpc.command({ type: "terminal_snapshot", terminalId: id });
					if (!result.success) throw new Error(result.error);
					return (result.data as RpcTerminalSnapshot).data;
				}, terminalId)
				.then(stripVTControlCharacters);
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
		const sidebar = page.locator(".omp-session-sidebar");
		await expect(sidebar).toBeVisible();
		await sidebar.getByRole("button", { name: "Bật/tắt thanh bên", exact: true }).click();
		await expect(sidebar).toHaveCount(0);
		const initialTabs = await page.evaluate(() => window.omp.tabs.list());
		await page.keyboard.press(process.platform === "darwin" ? "Meta+t" : "Control+t");
		await expect(sidebar).toBeVisible();
		const work = sidebar.locator("[data-sidebar-default-workspace]");
		await expect(work.getByRole("button", { name: "Công việc", exact: true })).toHaveAttribute(
			"aria-expanded",
			"true",
		);
		await expect(work.locator('[aria-current="true"]')).toBeVisible();
		await expect(work.locator(".omp-sidebar-session-row")).toHaveCount(1);
		const currentWorkTab = () => page.evaluate(async () => (await window.omp.tabs.list()).find(tab => tab.active));
		await expect.poll(async () => (await currentWorkTab())?.status).toBe("ready");
		const workTab = await currentWorkTab();
		const workCwd = await page.evaluate(() => window.omp.sidecar.defaultWorkspace());
		expect(initialTabs.map(tab => tab.tabId)).not.toContain(workTab?.tabId);
		expect(await fs.realpath(workTab?.cwd ?? "")).toBe(await fs.realpath(workCwd));
		await expect
			.poll(async () => {
				const result = await page.evaluate(() => window.omp.rpc.getState());
				const cwd = result.success ? (result.data as RpcSessionState | undefined)?.cwd : undefined;
				return cwd ? fs.realpath(cwd) : null;
			})
			.toBe(await fs.realpath(workCwd));
		await sidebar.getByRole("button", { name: "Bật/tắt thanh bên", exact: true }).click();
		await expect(sidebar).toHaveCount(0);
		expect(errors).toEqual([]);
	} finally {
		await closeStudio(app, profile);
	}
});

test("sidebar shows pre-upgrade and current Work sessions in a single group", async () => {
	const profile = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-sidebar-work-upgrade-"));
	const { root, agentDir, userData } = appProfilePaths(profile, false);
	const current = path.join(root, "work");
	const legacy = path.join(profile, ".wisa-studio-dev", "work");
	const project = path.join(profile, "projects", "work");
	const journals = path.join(agentDir, "sessions", "work-upgrade");
	await Promise.all([userData, current, legacy, project, journals].map(dir => fs.mkdir(dir, { recursive: true })));
	await fs.writeFile(
		path.join(userData, "prefs.json"),
		JSON.stringify({
			language: "vi",
			firstRunComplete: true,
			onboarding: { tutorialCompleted: { v1: true } },
			sidebar: { registeredWorkspaces: [legacy, current, project] },
		}),
	);
	for (const [id, cwd, title] of [
		["old-work", legacy, "Phiên Work cũ"],
		["new-work", current, "Phiên Work mới"],
		["project-work", project, "Phiên dự án work"],
	]) {
		const slot = { type: "title", v: 1, title };
		const header = { type: "session", version: 3, id, timestamp: "2026-12-01T00:00:00Z", cwd };
		const message = { type: "message", message: { role: "user", content: title } };
		await fs.writeFile(
			path.join(journals, `${id}.jsonl`),
			`${[slot, header, message].map(line => JSON.stringify(line)).join("\n")}\n`,
		);
	}
	const app = await launchStudio(profile);
	try {
		const page = await app.firstWindow();
		await (await app.browserWindow(page)).evaluate(window => window.setContentSize(1280, 976));
		const sidebar = page.locator(".omp-session-sidebar");
		const work = sidebar.locator("[data-sidebar-default-workspace]");
		await expect(sidebar.getByRole("button", { name: "Công việc", exact: true })).toHaveCount(1);
		await expect(work.getByText("Phiên Work cũ", { exact: true })).toBeVisible();
		await expect(work.getByText("Phiên Work mới", { exact: true })).toBeVisible();
		const projects = sidebar.locator("[data-workspace-drop-zone]");
		await expect(projects).toHaveCount(1);
		await expect(projects.getByText("Phiên dự án work", { exact: true })).toBeVisible();
	} finally {
		await closeStudio(app, profile);
	}
});

test("project dragging scrolls by wheel and edge, and new projects preserve the saved order", async () => {
	const profile = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-sidebar-order-"));
	const { userData } = appProfilePaths(profile, false);
	const projectNames = Array.from({ length: 36 }, (_, i) => `Project ${String(i + 1).padStart(2, "0")}`);
	const registeredWorkspaces = projectNames.map(name => path.join(profile, name));
	const newNames = ["New project one", "New project two"];
	const directories = [userData, ...registeredWorkspaces, ...newNames.map(name => path.join(profile, name))];
	await Promise.all(directories.map(directory => fs.mkdir(directory, { recursive: true })));
	await fs.writeFile(
		path.join(userData, "prefs.json"),
		JSON.stringify({
			language: "en",
			firstRunComplete: true,
			[OFFERED_CATALOGS_PREF]: DEFAULT_CATALOGS.map(entry => entry.source),
			sidebar: {
				registeredWorkspaces,
				pinnedGroups: [registeredWorkspaces[0]],
				workspaceOrder: registeredWorkspaces,
			},
		}),
	);
	const app = await launchStudio(profile);
	try {
		const page = await app.firstWindow();
		await (await app.browserWindow(page)).evaluate(window => window.setContentSize(1280, 700));
		const list = page.locator(".omp-sidebar-list");
		const projectTitle = list.locator("[data-workspace-drop-zone] .omp-sidebar-workspace-row .omp-sidebar-title");
		await expect(projectTitle).toHaveText(projectNames);
		const source = list.getByRole("button", { name: projectNames[1], exact: true });
		const targetZone = list.locator("[data-workspace-drop-zone]").last();
		const target = targetZone.getByRole("button", { name: projectNames.at(-1), exact: true });
		const sourceBounds = await source.boundingBox();
		const viewport = await list.boundingBox();
		if (!sourceBounds || !viewport) throw new Error("Project list is not visible");
		const scrollTop = () => list.evaluate(node => node.scrollTop);
		const beforeWheel = await scrollTop();
		const tabsBeforeDrag = await page.evaluate(() => window.omp.tabs.list());
		const x = sourceBounds.x + sourceBounds.width / 2;
		await page.mouse.move(x, sourceBounds.y + sourceBounds.height / 2);
		await page.mouse.down();
		await page.mouse.move(x, viewport.y + viewport.height / 2, { steps: 8 });
		await page.mouse.wheel(0, 360);
		await expect.poll(scrollTop).toBeGreaterThan(beforeWheel + 250);
		const afterWheel = await scrollTop();
		await page.mouse.move(x, viewport.y + viewport.height - 4);
		await expect.poll(scrollTop).toBeGreaterThan(afterWheel + 64);
		await expect
			.poll(() => list.evaluate(node => node.scrollHeight - node.clientHeight - node.scrollTop))
			.toBeLessThan(2);
		const targetBounds = await target.boundingBox();
		if (!targetBounds) throw new Error("Last project did not scroll into view");
		await page.mouse.move(x, targetBounds.y + targetBounds.height * 0.75);
		await expect(targetZone).toHaveAttribute("data-workspace-drop", "after");
		await page.mouse.up();
		const reordered = [projectNames[0], ...projectNames.slice(2), projectNames[1]];
		await expect(projectTitle).toHaveText(reordered);
		const tabsAfterDrag = await page.evaluate(() => window.omp.tabs.list());
		expect(tabsAfterDrag.map(tab => tab.tabId)).toEqual(tabsBeforeDrag.map(tab => tab.tabId));

		for (const name of newNames) {
			await app.evaluate(
				({ dialog }, directory) => {
					dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [directory] });
				},
				path.join(profile, name),
			);
			await list.getByRole("button", { name: "Add project…", exact: true }).click();
			await expect(projectTitle.nth(1)).toHaveText(name);
			await expect(projectTitle.nth(1)).toBeInViewport();
		}
		const expected = [reordered[0], newNames[1], newNames[0], ...reordered.slice(1)];
		await expect(projectTitle).toHaveText(expected);
		await expect
			.poll(() => page.evaluate(() => window.omp.prefs.get("sidebar")))
			.toMatchObject({
				workspaceOrder: [newNames[1], newNames[0], ...reordered].map(name => path.join(profile, name)),
			});
		await page.reload();
		await expect(projectTitle).toHaveText(expected);
	} finally {
		await closeStudio(app, profile);
	}
});

test("sidebar session dragging splits, reuses tabs, replaces panes and cancels without opening", async () => {
	const profile = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "wisa-sidebar-split-")));
	const { agentDir, userData } = appProfilePaths(profile, false);
	const project = path.join(profile, "project");
	const journals = path.join(agentDir, "sessions", "sidebar-split");
	await Promise.all([userData, project, journals].map(dir => fs.mkdir(dir, { recursive: true })));
	await fs.writeFile(
		path.join(userData, "prefs.json"),
		JSON.stringify({
			language: "en",
			firstRunComplete: true,
			onboarding: { tutorialCompleted: { v1: true } },
			[OFFERED_CATALOGS_PREF]: DEFAULT_CATALOGS.map(entry => entry.source),
			sidebar: { registeredWorkspaces: [project] },
		}),
	);
	await fs.writeFile(path.join(agentDir, "config.yml"), "stt:\n  enabled: false\nmodels:\n  offline: true\n");
	await fs.writeFile(
		path.join(agentDir, "models.yml"),
		"providers:\n  sidebar-proof:\n    baseUrl: http://127.0.0.1:1/v1\n    api: openai-completions\n    apiKey: local-only\n    models:\n      - id: sidebar-proof\n        contextWindow: 32768\n        maxTokens: 4096\n",
	);
	const seed = async (title: string) => {
		const file = path.join(journals, `${title}.jsonl`);
		const timestamp = new Date().toISOString();
		await fs.writeFile(
			file,
			`${[
				{ type: "title", v: 1, title, updatedAt: timestamp, pad: "" },
				{ type: "session", version: 3, id: title, timestamp, cwd: project },
				{
					type: "message",
					id: `${title}-message`,
					parentId: null,
					timestamp,
					message: {
						role: "user",
						content: [{ type: "text", text: `${title} preserved message` }],
						timestamp: Date.now(),
					},
				},
			]
				.map(record => JSON.stringify(record))
				.join("\n")}\n`,
		);
		return file;
	};
	const [first, second, third] = await Promise.all([seed("Writer"), seed("Reviewer"), seed("Research")]);
	const app = await launchStudio(profile, project);
	const stderr: string[] = [];
	app.process().stderr?.on("data", chunk => stderr.push(String(chunk)));
	try {
		const page = await app.firstWindow();
		await (await app.browserWindow(page)).evaluate(win => win.setContentSize(1280, 976));
		const sidebar = page.locator(".omp-session-sidebar");
		const row = (name: string) => sidebar.locator(".omp-sidebar-session-row").filter({ hasText: name });
		await expect(row("Writer")).toBeVisible();
		const welcome = page.getByRole("dialog", { name: "Welcome to WISA" });
		if (await welcome.isVisible()) await welcome.getByRole("button", { name: "Later" }).click();
		await row("Writer").click();
		await expect(page.getByText("Writer preserved message", { exact: true })).toBeVisible();
		const inventory = () => page.evaluate(() => window.omp.tabs.list());
		const writer = (await inventory()).find(tab => tab.sessionPath === first);
		if (!writer) throw new Error("Writer was not attached");
		for (const theme of ["light", "dark"]) {
			await page.evaluate(theme => document.documentElement.setAttribute("data-theme", theme), theme);
			await row("Writer").hover();
			await expect(row("Writer")).toHaveCSS("background-image", "none");
			await expect(row("Writer")).toHaveCSS("box-shadow", "none");
			await expect(row("Writer")).toHaveCSS("border-radius", "6px");
		}
		const root = page.locator(".omp-split-workspace");
		const startDrag = async (name: string, x: number, y: number) => {
			const bounds = await root.boundingBox();
			const source = await row(name).boundingBox();
			if (!bounds || !source) throw new Error("Drag surface missing");
			await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
			await page.mouse.down();
			await page.mouse.move(source.x + source.width / 2 + 10, source.y + source.height / 2, { steps: 4 });
			await page.mouse.move(bounds.x + bounds.width * x, bounds.y + bounds.height * y, { steps: 12 });
		};
		const count = (await inventory()).length;
		await startDrag("Reviewer", 0.9, 0.5);
		await expect(root.locator(".omp-drop-overlay")).toBeVisible();
		await page.keyboard.press("Escape");
		await page.mouse.up();
		await expect(root.locator(".omp-drop-overlay")).toHaveCount(0);
		expect((await inventory()).length).toBe(count);
		for (const [placement, x, y, orientation] of [
			["right", 0.9, 0.5, "vertical"],
			["left", 0.1, 0.5, "vertical"],
			["top", 0.5, 0.1, "horizontal"],
			["bottom", 0.5, 0.9, "horizontal"],
		] as const) {
			await startDrag("Reviewer", x, y);
			await expect(root.locator(".omp-drop-overlay")).toBeVisible();
			await page.mouse.up();
			await expect(root.locator(".omp-split-divider")).toHaveAttribute("aria-orientation", orientation);
			await expect(page.getByText("Writer preserved message", { exact: true })).toBeVisible();
			await expect(page.getByText("Reviewer preserved message", { exact: true })).toBeVisible();
			expect((await inventory()).filter(tab => tab.sessionPath === second)).toHaveLength(1);
			const messages = await root.locator(".omp-session-conversation").allTextContents();
			expect(messages[placement === "left" || placement === "top" ? 0 : 1]).toContain("Reviewer preserved message");
			if (placement === "bottom") break;
			await root
				.locator("section")
				.filter({ has: page.getByText("Reviewer preserved message", { exact: true }) })
				.locator("[data-pane-remove]")
				.click();
			await expect(root.locator(".omp-split-divider")).toHaveCount(0);
		}
		const beforeRedrop = await inventory();
		await startDrag("Reviewer", 0.5, 0.1);
		await expect(root.locator(".omp-drop-overlay")).toHaveCount(0);
		await page.mouse.up();
		expect(await inventory()).toEqual(beforeRedrop);
		await startDrag("Research", 0.5, 0.9);
		await expect(root.locator(".omp-drop-overlay")).toBeVisible();
		await page.mouse.up();
		await expect(page.getByText("Research preserved message", { exact: true })).toBeVisible();
		await expect(page.getByText("Writer preserved message", { exact: true })).toBeVisible();
		await expect(page.getByText("Reviewer preserved message", { exact: true })).toHaveCount(0);
		expect((await inventory()).filter(tab => tab.sessionPath === third)).toHaveLength(1);
		await page.screenshot({ path: "test-results/sidebar-session-split.png" });
	} catch (error) {
		console.error(stderr.join(""));
		throw error;
	} finally {
		await closeStudio(app, profile);
	}
});
