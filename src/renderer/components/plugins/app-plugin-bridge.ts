import type { AppPluginContext } from "../../../shared/app-plugin-sdk";
import type { AppPluginsApi, InstalledAppPlugin } from "../../../shared/app-plugins";

interface PluginBridgeOptions {
	port: MessagePort;
	plugin: InstalledAppPlugin;
	api: AppPluginsApi;
	isCurrent(): boolean;
	context(): AppPluginContext;
	open(surfaceId: string): void;
	close(): void;
}

const METHODS: Record<string, true> = {
	"context.get": true,
	"ui.open": true,
	"ui.close": true,
	"storage.get": true,
	"storage.set": true,
	"network.fetch": true,
};
const MAX_REQUEST_BYTES = 1_100_000;

function validArgs(method: string, args: unknown): args is Record<string, unknown> {
	if (!args || typeof args !== "object" || Array.isArray(args)) return false;
	const value = args as Record<string, unknown>;
	const allowed =
		method === "storage.set"
			? ["key", "value"]
			: method === "storage.get"
				? ["key"]
				: method === "ui.open"
					? ["surfaceId"]
					: method === "network.fetch"
						? ["url", "method", "headers", "body"]
						: [];
	if (Object.keys(value).some(key => !allowed.includes(key))) return false;
	if (method.startsWith("storage."))
		return (
			typeof value.key === "string" &&
			value.key.length > 0 &&
			value.key.length <= 256 &&
			(method !== "storage.set" || Object.hasOwn(value, "value"))
		);
	if (method === "ui.open") return typeof value.surfaceId === "string" && value.surfaceId.length <= 128;
	if (method === "network.fetch") {
		if (typeof value.url !== "string" || value.url.length > 8192) return false;
		if (value.method !== undefined && (typeof value.method !== "string" || !/^[A-Za-z]{1,16}$/.test(value.method)))
			return false;
		if (value.body !== undefined && typeof value.body !== "string") return false;
		if (
			value.headers !== undefined &&
			(!value.headers ||
				typeof value.headers !== "object" ||
				Array.isArray(value.headers) ||
				Object.values(value.headers).some(header => typeof header !== "string"))
		)
			return false;
	}
	return true;
}

export interface AppPluginBridge {
	updateContext(): void;
	dispose(): void;
}

/** One admitted channel per document load; no window-message RPC and no generic IPC. */
export function createAppPluginBridge(options: PluginBridgeOptions): AppPluginBridge {
	const { port, plugin } = options;
	let active = true;
	let lastId = 0;
	const inflight = new Map<number, number>();
	const current = () => active && options.isCurrent();
	const send = (message: unknown) => {
		if (current()) port.postMessage(message);
	};
	port.onmessage = event => {
		if (!current()) return;
		const data = event.data;
		if (!data || !Number.isSafeInteger(data.id) || data.id <= lastId) return;
		lastId = data.id;
		const { id, method, args } = data;
		let size: number;
		try {
			size = new TextEncoder().encode(JSON.stringify(data)).byteLength;
		} catch {
			send({ id, error: "Invalid Plugin request" });
			return;
		}
		if (
			size > MAX_REQUEST_BYTES ||
			!Object.hasOwn(METHODS, method) ||
			!validArgs(method, args) ||
			inflight.size >= 32
		) {
			send({ id, error: "Invalid Plugin request" });
			return;
		}
		const timer = window.setTimeout(() => {
			inflight.delete(id);
			send({ id, error: "Plugin request timed out" });
		}, 30_000);
		inflight.set(id, timer);
		void (async () => {
			try {
				let result: unknown;
				if (method === "context.get") result = options.context();
				else if (method === "ui.close") options.close();
				else if (method === "ui.open") {
					const surfaceId = args.surfaceId as string;
					if (!plugin.manifest.contributes.some(surface => surface.id === surfaceId))
						throw new Error("Plugin surface unavailable");
					options.open(surfaceId);
				} else result = await options.api.request(plugin.manifest.id, plugin.revision, method, args);
				if (inflight.has(id)) send({ id, result });
			} catch (error) {
				if (inflight.has(id)) send({ id, error: error instanceof Error ? error.message : String(error) });
			} finally {
				clearTimeout(timer);
				inflight.delete(id);
			}
		})();
	};
	port.start();
	return {
		updateContext: () => send({ event: "context", value: options.context() }),
		dispose: () => {
			active = false;
			for (const timer of inflight.values()) clearTimeout(timer);
			inflight.clear();
			port.onmessage = null;
			port.close();
		},
	};
}
