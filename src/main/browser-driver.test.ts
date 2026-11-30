import { createServer, type Server as HttpServer } from "node:http";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { afterEach, describe, expect, it } from "vitest";
import { BrowserDriver } from "./browser-driver";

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
async function fixture(redirect?: string, name = "browseros-neo") {
	let selectedPage = 1;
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
		const server = new Server({ name, version: "test-native" }, { capabilities: { tools: {} } });
		server.setRequestHandler(ListToolsRequestSchema, async () => ({
			tools: [
				{
					name: "tabs",
					description: "Select an existing page",
					inputSchema: { type: "object", properties: { page: { type: "number" } }, required: ["page"] },
				},
				{
					name: "snapshot",
					description: "Read the selected page",
					inputSchema: { type: "object", properties: {} },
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
				return { content: [{ type: "text", text: "Selected" }] };
			}
			return {
				content: [
					{ type: "text", text: selectedPage === 1 ? "[ref=e1] heading Orders" : "[ref=e2] heading Billing" },
					{ type: "image", data: "cG5n", mimeType: "image/png" },
				],
				structuredContent: { page: selectedPage },
			};
		});
		const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
		response.on("close", () => {
			void transport.close();
			void server.close();
		});
		await server.connect(transport);
		await transport.handleRequest(request, response, JSON.parse(Buffer.concat(chunks).toString("utf8")));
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
	it("rejects an unadvertised tool before dispatch", async () => {
		const { endpoint, calls } = await fixture();
		const client = await BrowserDriver.connect(endpoint, new AbortController().signal, () => {});
		clients.push(client);
		await expect(client.call("invented_tool", {})).rejects.toThrow("Unknown BrowserOS tool");
		expect(calls).toEqual([]);
	});
	it("does not accept a different MCP server at the published address", async () => {
		const { endpoint } = await fixture(undefined, "other-mcp-server");
		await expect(BrowserDriver.connect(endpoint, new AbortController().signal, () => {})).rejects.toThrow(
			"not BrowserOS neo MCP",
		);
	});
	it("does not follow a native endpoint redirect to another service", async () => {
		const destination = await fixture();
		const source = await fixture(destination.endpoint);
		await expect(BrowserDriver.connect(source.endpoint, new AbortController().signal, () => {})).rejects.toThrow();
		expect(destination.calls).toEqual([]);
	});
});
