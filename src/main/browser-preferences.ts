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
async function readNeoEndpoint(directory: string): Promise<string | null> {
	try {
		const state: unknown = JSON.parse(await readFile(join(directory, "runtime.json"), "utf8"));
		if (!state || typeof state !== "object" || !("url" in state) || typeof state.url !== "string") return null;
		const url = new URL(state.url);
		if (url.pathname !== "/" || !url.port || url.search || url.hash) return null;
		url.pathname = "/mcp";
		return browserEndpoint(url.href);
	} catch {
		return null;
	}
}

export async function discoverNeoEndpoints(
	platform = process.platform,
	env = process.env,
	home = homedir(),
): Promise<string[]> {
	const override = env.BROWSERCLAW_DIR?.trim();
	if (override) {
		const endpoint = await readNeoEndpoint(override);
		return endpoint ? [endpoint] : [];
	}
	const vendorHome = env.HOME?.trim();
	const homeRuntime = join(vendorHome || home, ".browserclaw");
	const localAppData = platform === "win32" ? env.LOCALAPPDATA?.trim() : undefined;
	if (!localAppData) {
		const endpoint = await readNeoEndpoint(homeRuntime);
		return endpoint ? [endpoint] : [];
	}
	// BrowserOS uses the launch config's parent when HOME is absent on Windows.
	const profileRuntime = join(localAppData, "BrowserClaw", "User Data", ".browseros", ".browserclaw");
	const [first, second] = vendorHome ? [homeRuntime, profileRuntime] : [profileRuntime, homeRuntime];
	const [primary, alternate] = await Promise.all([readNeoEndpoint(first), readNeoEndpoint(second)]);
	if (!primary) return alternate ? [alternate] : [];
	return alternate && alternate !== primary ? [primary, alternate] : [primary];
}
