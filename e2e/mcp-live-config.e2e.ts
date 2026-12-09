import { once } from "node:events";
import * as fs from "node:fs/promises";
import { createServer } from "node:http";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron } from "playwright";
import { appProfilePaths } from "../src/shared/profile-paths";

// Actual bundled Core and HTTP transport. No model, credentials, or external service.
test("personal MCP installed after startup becomes usable and stays in sync across management and Overview", async () => {
	const profile = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-mcp-live-"));
	const { agentDir: agent, userData } = appProfilePaths(profile, false);
	const project = path.join(profile, "project");
	await Promise.all([
		fs.mkdir(userData, { recursive: true }),
		fs.mkdir(agent, { recursive: true }),
		fs.mkdir(project),
	]);
	await fs.writeFile(path.join(userData, "prefs.json"), JSON.stringify({ language: "en", firstRunComplete: true }));
	await fs.writeFile(path.join(agent, "config.yml"), "mcp:\n  shared: false\n  enableProjectConfig: true\n");
	let maintenance = false;
	const server = createServer(async (request, response) => {
		if (request.method !== "POST") {
			response.writeHead(request.method === "DELETE" ? 204 : 405).end();
			return;
		}
		const chunks: Buffer[] = [];
		for await (const chunk of request) chunks.push(Buffer.from(chunk));
		const message = JSON.parse(Buffer.concat(chunks).toString());
		if (message.id === undefined) {
			response.writeHead(202).end();
			return;
		}
		if (maintenance) {
			response.writeHead(200, { "Content-Type": "application/json" }).end(
				JSON.stringify({
					jsonrpc: "2.0",
					id: message.id,
					error: { code: -32603, message: "Maintenance window proof" },
				}),
			);
			return;
		}
		let result: unknown = {};
		if (message.method === "initialize") {
			result = {
				protocolVersion: message.params.protocolVersion,
				capabilities: { tools: {} },
				serverInfo: { name: "late-personal-server", version: "1" },
			};
		} else if (message.method === "tools/list") {
			result = {
				tools: [
					{
						name: "read_project_status",
						description: "Read project status",
						inputSchema: { type: "object", properties: {} },
						annotations: { readOnlyHint: true },
					},
				],
			};
		} else if (message.method === "tools/call") {
			result = { content: [{ type: "text", text: "Project status: ready" }] };
		}
		response
			.writeHead(200, { "Content-Type": "application/json" })
			.end(JSON.stringify({ jsonrpc: "2.0", id: message.id, result }));
	});
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	const address = server.address();
	if (!address || typeof address === "string") throw new Error("Missing HTTP server address");
	const endpoint = `http://127.0.0.1:${address.port}/mcp`;
	const env = {
		...process.env,
		WISA_PROFILE_ROOT: profile,
		OMP_BUNDLED_OMP: path.resolve(process.platform === "win32" ? "resources/omp.exe" : "resources/omp"),
	};
	Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
	Reflect.deleteProperty(env, "OMP_SIDECAR");
	Reflect.deleteProperty(env, "OMP_SIDECAR_CLI");
	const app = await electron.launch({ args: [path.resolve("out/main/index.js"), project], env });
	try {
		await expect.poll(() => app.windows().some(page => page.url().endsWith("/out/renderer/index.html"))).toBe(true);
		const page = app.windows().find(page => page.url().endsWith("/out/renderer/index.html"))!;
		const errors: string[] = [];
		page.on("pageerror", error => errors.push(error.message));
		await page.setViewportSize({ width: 1682, height: 1192 });
		await page.waitForFunction(() => window.omp?.rpc != null);
		await expect.poll(async () => (await page.evaluate(() => window.omp.sidecar.getStatus())).status).toBe("ready");
		await page
			.getByRole("dialog", { name: "Welcome to WISA", exact: true })
			.getByRole("button", { name: "Close", exact: true })
			.click();
		await page.getByRole("button", { name: "Right sidebar", exact: true }).click();
		const inspector = page.locator(".omp-inspector");
		await inspector.getByRole("button", { name: "Overview", exact: true }).click();
		await expect(inspector.getByText("late-personal", { exact: true })).toHaveCount(0);
		await fs.writeFile(
			path.join(agent, "mcp.json"),
			JSON.stringify({ mcpServers: { "late-personal": { type: "http", url: endpoint } } }),
		);
		const overviewServer = inspector.locator("li").filter({ has: page.getByText("late-personal", { exact: true }) });
		await expect(overviewServer).toContainText("Connected");
		await expect(overviewServer).toContainText("1 tool");
		const activeTools = () =>
			page.evaluate(async () => {
				const response = await window.omp.rpc.getActiveTools();
				if (!response.success) throw new Error(response.error);
				return JSON.stringify(response.data);
			});
		await expect.poll(activeTools).toContain("read_project_status");
		await inspector.getByRole("button", { name: "Manage MCP", exact: true }).click();
		const settings = page.getByRole("dialog", { name: "Settings", exact: true });
		await expect(settings).toBeVisible();
		const removeButton = settings.getByRole("button", { name: "Remove late-personal", exact: true });
		const card = removeButton.locator("../..");
		await expect(card).toContainText("Connected");
		await expect(card).toContainText("1 tools");
		maintenance = true;
		await card.getByRole("button", { name: "Server actions", exact: true }).click();
		await card.getByRole("menuitem", { name: "Reconnect", exact: true }).click();
		await expect(card).toContainText("Maintenance window proof");
		await expect(card).toContainText("0 tools");
		await page.screenshot({ path: "test-results/mcp-live-personal-error-1682.png", animations: "disabled" });
		maintenance = false;
		await card.getByRole("button", { name: "Server actions", exact: true }).click();
		await card.getByRole("menuitem", { name: "Reconnect", exact: true }).click();
		await expect(card).toContainText("Connected");
		await expect.poll(activeTools).toContain("read_project_status");
		await page.screenshot({ path: "test-results/mcp-live-personal-settings-1682.png", animations: "disabled" });
		await page.getByRole("button", { name: "Back to chat", exact: true }).click();
		await expect(overviewServer).toContainText("Connected");
		await fs.writeFile(path.join(agent, "mcp.json"), JSON.stringify({ mcpServers: {} }));
		await expect(inspector.getByText("late-personal", { exact: true })).toHaveCount(0);
		await expect.poll(activeTools).not.toContain("read_project_status");
		await page.screenshot({ path: "test-results/mcp-live-personal-removed-1682.png", animations: "disabled" });
		expect(errors).toEqual([]);
	} finally {
		const exited = once(app.process(), "exit");
		await app.evaluate(({ app }) => app.exit(0));
		await exited;
		server.closeAllConnections();
		await new Promise<void>(resolve => server.close(() => resolve()));
		await fs.rm(profile, { recursive: true, force: true });
	}
});
