import type { AppPluginFetchResult, AppPluginSurface } from "./app-plugins";

export const APP_PLUGIN_CSP =
	"default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; font-src data: blob:; media-src data: blob:; connect-src 'none'; frame-src 'none'; worker-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'";

export interface AppPluginContext {
	apiVersion: 1;
	pluginId: string;
	surfaceId: string;
	language: string;
	theme: { background: string; foreground: string; muted: string; accent: string; border: string };
	surface: AppPluginSurface;
}

export interface AppPluginSdk {
	ready: Promise<void>;
	context: { get(): Promise<AppPluginContext> };
	storage: { get(key: string): Promise<unknown>; set(key: string, value: unknown): Promise<void> };
	network: {
		fetch(
			url: string,
			options?: { method?: string; headers?: Record<string, string>; body?: string },
		): Promise<AppPluginFetchResult>;
	};
	ui: { open(surfaceId: string): Promise<void>; close(): Promise<void> };
	onContextChanged(callback: (context: AppPluginContext) => void): () => void;
}

/** Serialized into the isolated document; this function must stay self-contained. */
function installChildSdk(): void {
	const target = window as unknown as Window & {
		wisa: AppPluginSdk;
		RTCPeerConnection?: unknown;
		webkitRTCPeerConnection?: unknown;
		RTCDataChannel?: unknown;
	};
	for (const key of ["RTCPeerConnection", "webkitRTCPeerConnection", "RTCDataChannel"]) {
		Object.defineProperty(target, key, { value: undefined, writable: false, configurable: false });
	}
	let port: MessagePort | undefined;
	let sequence = 0;
	const { promise: ready, resolve: resolveReady } = Promise.withResolvers<void>();
	const pending = new Map<
		number,
		{ resolve: (value: unknown) => void; reject: (error: Error) => void; timer: number }
	>();
	const listeners = new Set<(context: AppPluginContext) => void>();
	function contextChanged(context: AppPluginContext): void {
		for (const [name, value] of Object.entries(context.theme))
			document.documentElement.style.setProperty(`--wisa-${name}`, value);
		for (const callback of listeners) {
			try {
				callback(context);
			} catch {
				/* One listener cannot break the bridge. */
			}
		}
	}
	async function request(method: string, args: unknown = {}): Promise<unknown> {
		await ready;
		if (pending.size >= 32) throw new Error("Too many Plugin requests");
		const id = ++sequence;
		const { promise, resolve, reject } = Promise.withResolvers<unknown>();
		const timer = window.setTimeout(() => {
			pending.delete(id);
			reject(new Error("Plugin request timed out"));
		}, 35_000);
		pending.set(id, { resolve, reject, timer });
		try {
			port?.postMessage({ id, method, args });
		} catch (error) {
			clearTimeout(timer);
			pending.delete(id);
			reject(error);
		}
		return promise;
	}
	window.addEventListener("message", function connect(event: MessageEvent) {
		if (port || event.source !== parent || event.data?.type !== "wisa-plugin:connect" || event.ports.length !== 1)
			return;
		port = event.ports[0];
		window.removeEventListener("message", connect);
		port.onmessage = event => {
			const data = event.data;
			if (data?.event === "context") {
				contextChanged(data.value);
				return;
			}
			const call = pending.get(data?.id);
			if (!call) return;
			clearTimeout(call.timer);
			pending.delete(data.id);
			if (typeof data.error === "string") call.reject(new Error(data.error));
			else call.resolve(data.result);
		};
		port.start();
		resolveReady();
	});
	const sdk: AppPluginSdk = {
		ready,
		context: { get: () => request("context.get") as Promise<AppPluginContext> },
		storage: {
			get: key => request("storage.get", { key }),
			set: (key, value) => request("storage.set", { key, value }) as Promise<void>,
		},
		network: {
			fetch: (url, options = {}) => request("network.fetch", { ...options, url }) as Promise<AppPluginFetchResult>,
		},
		ui: {
			open: surfaceId => request("ui.open", { surfaceId }) as Promise<void>,
			close: () => request("ui.close") as Promise<void>,
		},
		onContextChanged: callback => {
			listeners.add(callback);
			return () => {
				listeners.delete(callback);
			};
		},
	};
	Object.defineProperty(target, "wisa", { value: Object.freeze(sdk), writable: false, configurable: false });
}

export function appPluginDocument(html: string): string {
	return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${APP_PLUGIN_CSP}"><style>:root{color-scheme:light dark}body{margin:0;background:var(--wisa-background);color:var(--wisa-foreground);font:14px system-ui}button,input,select,textarea{font:inherit}a{color:var(--wisa-accent)}</style><script>(${installChildSdk.toString()})()</script></head><body>${html}</body></html>`;
}
