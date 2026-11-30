import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { CallToolResultSchema, type Tool } from "@modelcontextprotocol/sdk/types.js";
import type { BrowserContent } from "../shared/browser";
import { browserEndpoint } from "./browser-preferences";

export interface BrowserDriverApi {
	version: string | null;
	tools(signal?: AbortSignal): Promise<Tool[]>;
	call(name: string, args: Record<string, unknown>, signal?: AbortSignal): Promise<BrowserContent[]>;
	close(): Promise<void>;
}

/** BrowserOS owns the browser. This client owns only its native MCP connection. */
export class BrowserDriver implements BrowserDriverApi {
	#client = new Client({ name: "wisa-studio", version: "1.0.0" }, { capabilities: {} });
	#tools: Tool[] | undefined;
	get version(): string | null {
		return this.#client.getServerVersion()?.version ?? null;
	}
	static async connect(endpoint: string, signal: AbortSignal, onClosed: () => void): Promise<BrowserDriver> {
		const driver = new BrowserDriver();
		const address = browserEndpoint(endpoint);
		const transport = new StreamableHTTPClientTransport(new URL(address), {
			fetch: (input, init) => {
				const target = input instanceof Request ? input.url : String(input);
				if (target !== address) throw new Error("BrowserOS MCP requested an unexpected endpoint.");
				return fetch(input, { ...init, redirect: "error" });
			},
			reconnectionOptions: {
				maxRetries: 0,
				initialReconnectionDelay: 1000,
				maxReconnectionDelay: 1000,
				reconnectionDelayGrowFactor: 1,
			},
		});
		driver.#client.onclose = onClosed;
		const abort = () => {
			void driver.close();
		};
		signal.addEventListener("abort", abort, { once: true });
		try {
			signal.throwIfAborted();
			await driver.#client.connect(transport, { signal, timeout: 10_000 });
			if (driver.#client.getServerVersion()?.name !== "browseros-neo")
				throw new Error("The published endpoint is not BrowserOS neo MCP.");
			await driver.tools(signal);
			signal.throwIfAborted();
			return driver;
		} catch (error) {
			await driver.close();
			throw error;
		} finally {
			signal.removeEventListener("abort", abort);
		}
	}
	async tools(signal?: AbortSignal): Promise<Tool[]> {
		const tools: Tool[] = [];
		let cursor: string | undefined;
		const cursors = new Set<string>();
		do {
			const result = await this.#client.listTools(cursor ? { cursor } : {}, { signal, timeout: 10_000 });
			tools.push(...result.tools);
			cursor = result.nextCursor;
			if (cursor && cursors.has(cursor)) throw new Error("BrowserOS MCP returned a repeated tools cursor.");
			if (cursor) cursors.add(cursor);
		} while (cursor);
		this.#tools = tools;
		return tools;
	}
	async call(name: string, args: Record<string, unknown>, signal?: AbortSignal): Promise<BrowserContent[]> {
		if (!this.#tools?.some(tool => tool.name === name))
			throw new Error("Unknown BrowserOS tool. Read action=tools first.");
		const result = CallToolResultSchema.parse(
			await this.#client.callTool({ name, arguments: args }, CallToolResultSchema, { signal, timeout: 60_000 }),
		);
		const content: BrowserContent[] = [];
		for (const item of result.content) {
			if (item.type === "text") content.push({ type: "text", text: item.text });
			else if (item.type === "image") content.push({ type: "image", data: item.data, mimeType: item.mimeType });
			else content.push({ type: "text", text: JSON.stringify(item) });
		}
		if (result.structuredContent) content.push({ type: "text", text: JSON.stringify(result.structuredContent) });
		if (result.isError)
			throw new Error(
				content
					.filter(item => item.type === "text")
					.map(item => item.text)
					.join("\n") || "BrowserOS tool failed.",
			);
		return content;
	}
	async close(): Promise<void> {
		await this.#client.close();
	}
}
