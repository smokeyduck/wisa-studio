import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

/** Only the native loopback MCP endpoint is accepted. */
export function browserEndpoint(value: unknown): string {
	if (typeof value !== "string" || !value.trim())
		throw new Error("BrowserOS has not published its local MCP endpoint.");
	let url: URL;
	try {
		url = new URL(value.trim());
	} catch {
		throw new Error("BrowserOS MCP URL must be an HTTP loopback address ending in /mcp.");
	}
	if (
		url.protocol !== "http:" ||
		!["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
		url.username ||
		url.password ||
		url.search ||
		url.hash ||
		!/^\/mcp\/?$/.test(url.pathname)
	)
		throw new Error(
			"BrowserOS MCP URL must be an HTTP loopback address ending in /mcp, without credentials or query parameters.",
		);
	return url.href;
}

/** BrowserOS publishes this for external clients; never guess a port or query DevTools. */
export async function discoverNeoEndpoint(): Promise<string | null> {
	try {
		const file = join(process.env.BROWSERCLAW_DIR?.trim() || join(homedir(), ".browserclaw"), "runtime.json");
		const state: unknown = JSON.parse(await readFile(file, "utf8"));
		if (!state || typeof state !== "object" || !("url" in state) || typeof state.url !== "string") return null;
		const url = new URL(state.url);
		if (url.pathname !== "/" || !url.port || url.search || url.hash) return null;
		url.pathname = "/mcp";
		return browserEndpoint(url.href);
	} catch {
		return null;
	}
}
