import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type Server as HttpServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BrowserController } from "./browser-controller";
import { BrowserDriver } from "./browser-driver";
import { discoverNeoEndpoints } from "./browser-preferences";

vi.mock("electron", () => ({ shell: {} }));

const servers: HttpServer[] = [];
const clients: BrowserDriver[] = [];
afterEach(async () => {
	await Promise.all(clients.splice(0).map(client => client.close()));
	await Promise.all(
		servers.splice(0).map(
			server =>
				new Promise<void>(resolve => {
					server.closeAllConnections();
					server.close(() => resolve());
				}),
		),
	);
});
async function fixture({
	redirect,
	name = "browseros-neo",
	rejectTools = false,
	logicalTasks = false,
}: {
	redirect?: string;
	name?: string;
	rejectTools?: boolean;
	logicalTasks?: boolean;
} = {}) {
	let selectedPage = 1;
	const taskPages = new Map<string, number>();
	const sessionProperty = logicalTasks ? { session: { type: "string" } } : {};
	const calls: string[] = [];
	const http = createServer(async (request, response) => {
		if (redirect) {
			response.writeHead(307, { Location: redirect });
			response.end();
			return;
		}
		if (request.method !== "POST") {
			response.writeHead(405);
			response.end();
			return;
		}
		const chunks: Buffer[] = [];
		for await (const chunk of request) chunks.push(Buffer.from(chunk));
		const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
		if (rejectTools && body.method === "tools/list") {
			response.writeHead(503).end("Vendor response body must not reach the Agent");
			return;
		}
		const server = new Server({ name, version: "test-native" }, { capabilities: { tools: {} } });
		server.setRequestHandler(ListToolsRequestSchema, async () => ({
			tools: [
				{
					name: "tabs",
					description: "Select an existing page",
					inputSchema: {
						type: "object",
						properties: { page: { type: "number" }, ...sessionProperty },
						required: ["page"],
					},
				},
				{
					name: "snapshot",
					description: "Read the selected page",
					inputSchema: { type: "object", properties: { ...sessionProperty } },
				},
			],
		}));
		server.setRequestHandler(CallToolRequestSchema, async request => {
			calls.push(request.params.name);
			if (request.params.name === "tabs") {
				const page = request.params.arguments?.page;
				if (page !== 1 && page !== 2)
					return { isError: true, content: [{ type: "text", text: "Page is closed; inspect tabs again." }] };
				selectedPage = page;
				if (logicalTasks) {
					const session = `task-${taskPages.size + 1}`;
					taskPages.set(session, page);
					return {
						_meta: { "com.browseros.neo/session": session },
						content: [{ type: "text", text: "Selected" }],
					};
				}
				return { content: [{ type: "text", text: "Selected" }] };
			}
			const session = request.params.arguments?.session;
			const page = logicalTasks ? taskPages.get(String(session)) : selectedPage;
			return {
				content: [
					{ type: "text", text: page === 1 ? "[ref=e1] heading Orders" : "[ref=e2] heading Billing" },
					{ type: "image", data: "cG5n", mimeType: "image/png" },
				],
				structuredContent: { page },
			};
		});
		const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
		response.on("close", () => {
			void transport.close();
			void server.close();
		});
		await server.connect(transport);
		await transport.handleRequest(request, response, body);
	});
	servers.push(http);
	await new Promise<void>(resolve => http.listen(0, "127.0.0.1", resolve));
	const address = http.address();
	if (!address || typeof address === "string") throw new Error("Missing fixture address");
	return { endpoint: `http://127.0.0.1:${address.port}/mcp`, calls };
}
describe("native Streamable HTTP MCP client (protocol fixture, not BrowserOS runtime proof)", () => {
	it("discovers vendor schemas and preserves page changes, snapshots, image MIME and structured output", async () => {
		const { endpoint } = await fixture();
		const client = await BrowserDriver.connect(endpoint, new AbortController().signal, () => {});
		clients.push(client);
		expect(client.version).toBe("test-native");
		expect(await client.tools()).toContainEqual(
			expect.objectContaining({ name: "tabs", inputSchema: expect.objectContaining({ required: ["page"] }) }),
		);
		expect(await client.call("snapshot", {})).toContainEqual({ type: "text", text: "[ref=e1] heading Orders" });
		await client.call("tabs", { page: 2 });
		expect(await client.call("snapshot", {})).toEqual([
			{ type: "text", text: "[ref=e2] heading Billing" },
			{ type: "image", data: "cG5n", mimeType: "image/png" },
			{ type: "text", text: '{"page":2}' },
		]);
		await expect(client.call("tabs", { page: 99 })).rejects.toThrow("Page is closed");
	});
	it("keeps two stateless native tasks independent and restores the same task across reconnect", async () => {
		const { endpoint, calls } = await fixture({ logicalTasks: true });
		const task = {};
		const connect = (session?: Parameters<typeof BrowserDriver.connect>[3]) =>
			BrowserDriver.connect(endpoint, new AbortController().signal, () => {}, session);
		const [orders, billing] = await Promise.all([connect(task), connect()]);
		clients.push(orders, billing);
		await Promise.all([orders.call("tabs", { page: 1 }), billing.call("tabs", { page: 2 })]);
		await expect(orders.call("snapshot", {})).resolves.toContainEqual({ type: "text", text: '{"page":1}' });
		await expect(billing.call("snapshot", {})).resolves.toContainEqual({ type: "text", text: '{"page":2}' });
		await orders.close();
		const reconnected = await connect(task);
		clients.push(reconnected);
		await expect(reconnected.call("snapshot", {})).resolves.toContainEqual({ type: "text", text: '{"page":1}' });
		const count = calls.length;
		await expect(reconnected.call("snapshot", { session: "an-unowned-task" })).rejects.toThrow(
			"different connection",
		);
		expect(calls).toHaveLength(count);
	});
	it("uses the published Windows endpoint without HOME for Agent tool discovery and execution", async () => {
		const { endpoint } = await fixture();
		const root = await mkdtemp(join(tmpdir(), "wisa-browser-discovery-"));
		const runtime = join(root, "BrowserClaw", "User Data", ".browseros", ".browserclaw");
		const unexpectedLaunch = async () => {
			throw new Error("A live published endpoint must not relaunch BrowserOS.");
		};
		const controller = new BrowserController(root, undefined, {
			executables: () => ["chrome.exe"],
			discover: () => discoverNeoEndpoints("win32", { LOCALAPPDATA: root }, join(root, "home")),
			connect: BrowserDriver.connect,
			open: unexpectedLaunch,
			provision: unexpectedLaunch,
		});
		try {
			await mkdir(runtime, { recursive: true });
			await writeFile(join(runtime, "runtime.json"), JSON.stringify({ url: new URL(endpoint).origin }));
			await expect(controller.call({ action: "tools" })).resolves.toEqual([
				{ type: "text", text: '{"tools":["tabs","snapshot"]}' },
			]);
			await expect(controller.call({ action: "tools", tool: "tabs" })).resolves.toEqual([
				{ type: "text", text: expect.stringContaining('"required":["page"]') },
			]);
			await controller.call({ action: "call", tool: "tabs", arguments: { page: 2 } });
			await expect(controller.call({ action: "call", tool: "snapshot", arguments: {} })).resolves.toContainEqual({
				type: "text",
				text: "[ref=e2] heading Billing",
			});
		} finally {
			await controller.dispose();
			await rm(root, { recursive: true, force: true });
		}
	});
	it("rejects an unadvertised tool before dispatch", async () => {
		const { endpoint, calls } = await fixture();
		const client = await BrowserDriver.connect(endpoint, new AbortController().signal, () => {});
		clients.push(client);
		await expect(client.call("invented_tool", {})).rejects.toThrow("Unknown BrowserOS tool");
		expect(calls).toEqual([]);
	});
	it("does not accept a different MCP server at the published address", async () => {
		const { endpoint } = await fixture({ name: "other-mcp-server" });
		await expect(BrowserDriver.connect(endpoint, new AbortController().signal, () => {})).rejects.toThrow(
			"not BrowserOS neo MCP",
		);
	});
	it("does not follow a native endpoint redirect to another service", async () => {
		const destination = await fixture();
		const source = await fixture({ redirect: destination.endpoint });
		await expect(BrowserDriver.connect(source.endpoint, new AbortController().signal, () => {})).rejects.toThrow(
			"handshake failed at initialize",
		);
		expect(destination.calls).toEqual([]);
	});
	it("distinguishes a failed tool inventory from initialization without exposing the HTTP response body", async () => {
		const { endpoint } = await fixture({ rejectTools: true });
		await expect(BrowserDriver.connect(endpoint, new AbortController().signal, () => {})).rejects.toMatchObject({
			message: "BrowserOS neo MCP handshake failed at tools/list.",
		});
	});
});
