import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { CallToolResultSchema, type Tool, ToolListChangedNotificationSchema } from "@modelcontextprotocol/sdk/types.js";
import type { BrowserContent } from "../shared/browser";
import { browserEndpoint } from "./browser-preferences";

export interface BrowserDriverApi {
	version: string | null;
	tools(signal?: AbortSignal): Promise<Tool[]>;
	call(name: string, args: Record<string, unknown>, signal?: AbortSignal): Promise<BrowserContent[]>;
	close(): Promise<void>;
}

/** BrowserOS neo's logical task handle on stateless MCP transports. */
export interface BrowserTaskSession {
	handle?: string;
}

/** The native session answered; only the requested tool operation failed. */
export class BrowserToolError extends Error {}

/** Native BrowserOS is unavailable, not paused and not a rejected tool action. */
export class BrowserUnavailableError extends Error {}

type HandshakeStage = "initialize" | "identity" | "tools/list";

/** Do not expose response bodies or request headers in Agent-facing startup errors. */
export class BrowserHandshakeError extends Error {
	constructor(stage: HandshakeStage, cause: unknown) {
		super(
			stage === "identity"
				? "The published endpoint is not BrowserOS neo MCP."
				: `BrowserOS neo MCP handshake failed at ${stage}.`,
			{ cause },
		);
	}
}

/** BrowserOS owns the browser. This client owns only its native MCP connection. */
export class BrowserDriver implements BrowserDriverApi {
	#client = new Client({ name: "wisa-studio", version: "1.0.0" }, { capabilities: {} });
	#tools: Tool[] | undefined;
	#catalogRevision = 0;
	get version(): string | null {
		return this.#client.getServerVersion()?.version ?? null;
	}
	constructor(private readonly task: BrowserTaskSession = {}) {}
	static async connect(
		endpoint: string,
		signal: AbortSignal,
		onClosed: () => void,
		task?: BrowserTaskSession,
	): Promise<BrowserDriver> {
		const driver = new BrowserDriver(task);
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
		driver.#client.setNotificationHandler(ToolListChangedNotificationSchema, () => {
			driver.#catalogRevision++;
			driver.#tools = undefined;
		});
		const abort = () => {
			void driver.close();
		};
		signal.addEventListener("abort", abort, { once: true });
		let stage: HandshakeStage = "initialize";
		try {
			signal.throwIfAborted();
			await driver.#client.connect(transport, { signal, timeout: 10_000 });
			stage = "identity";
			if (driver.#client.getServerVersion()?.name !== "browseros-neo")
				throw new Error("Unexpected MCP server identity.");
			stage = "tools/list";
			await driver.tools(signal);
			signal.throwIfAborted();
			return driver;
		} catch (error) {
			await driver.close();
			throw new BrowserHandshakeError(stage, error);
		} finally {
			signal.removeEventListener("abort", abort);
		}
	}
	async tools(signal?: AbortSignal): Promise<Tool[]> {
		signal?.throwIfAborted();
		if (this.#tools) return this.#tools;
		const revision = this.#catalogRevision;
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
		if (this.#catalogRevision === revision) this.#tools = tools;
		return tools;
	}
	async call(name: string, args: Record<string, unknown>, signal?: AbortSignal): Promise<BrowserContent[]> {
		const tool = (await this.tools(signal)).find(entry => entry.name === name);
		if (!tool) throw new BrowserToolError("Unknown BrowserOS tool. Read action=tools first.");
		if (tool.inputSchema.properties && Object.hasOwn(tool.inputSchema.properties, "session")) {
			const handle = this.task.handle;
			if (args.session !== undefined && args.session !== handle)
				throw new BrowserToolError(
					"This BrowserOS task belongs to a different connection. Inspect this Agent's tabs.",
				);
			if (handle && args.session === undefined) args = { ...args, session: handle };
		}
		const result = CallToolResultSchema.parse(
			await this.#client.callTool({ name, arguments: args }, CallToolResultSchema, { signal, timeout: 60_000 }),
		);
		const handle = result._meta?.["com.browseros.neo/session"] ?? result.structuredContent?.session;
		if (typeof handle === "string" && handle) this.task.handle = handle;
		const content: BrowserContent[] = [];
		for (const item of result.content) {
			if (item.type === "text") content.push({ type: "text", text: item.text });
			else if (item.type === "image") content.push({ type: "image", data: item.data, mimeType: item.mimeType });
			else content.push({ type: "text", text: JSON.stringify(item) });
		}
		if (result.structuredContent) content.push({ type: "text", text: JSON.stringify(result.structuredContent) });
		if (result.isError)
			throw new BrowserToolError(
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
