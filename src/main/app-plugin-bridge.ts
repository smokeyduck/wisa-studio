import type { AppPluginFetchResult } from "../shared/app-plugins";
import { type AppPluginTransport, appPluginFetch } from "./app-plugin-network";
import { APP_PLUGIN_STORAGE_LIMIT, type AppPluginStore, exact, jsonBytes, record } from "./app-plugin-store";

const RESPONSE_LIMIT = 2 * 1024 * 1024;
const FORBIDDEN_HEADERS =
	/^(?:authorization|proxy-.*|cookie2?|host|connection|content-length|transfer-encoding|upgrade|te|trailer|origin|referer|user-agent|accept-encoding|set-cookie|sec-.*|access-control-request-.*)$/i;
interface Runtime {
	generation: number;
	controllers: Set<AbortController>;
	active: number;
	times: number[];
}

/** Capability broker uses isolated direct transport, never Electron sessions or a global fetch dispatcher. */
export class AppPluginBridge {
	readonly #runtimes = new Map<string, Runtime>();
	constructor(
		readonly store: AppPluginStore,
		readonly fetcher: AppPluginTransport = appPluginFetch,
	) {}
	revoke(id: string): void {
		const runtime = this.#runtimes.get(id);
		if (!runtime) return;
		runtime.generation++;
		for (const controller of runtime.controllers) controller.abort(new Error("Plugin permission revoked"));
	}
	async request(id: string, revision: string, method: string, input: unknown): Promise<unknown> {
		if (typeof revision !== "string" || !/^[a-f0-9]{64}$/.test(revision)) throw new Error("Invalid Plugin revision");
		this.store.assertActive(id, revision);
		if (!["storage.get", "storage.set", "network.fetch"].includes(method))
			throw new Error("Unsupported Plugin request");
		jsonBytes(input, APP_PLUGIN_STORAGE_LIMIT + 4096);
		const args = record(input);
		let runtime = this.#runtimes.get(id);
		if (!runtime) {
			runtime = { generation: 0, controllers: new Set(), active: 0, times: [] };
			this.#runtimes.set(id, runtime);
		}
		const now = Date.now();
		runtime.times = runtime.times.filter(time => now - time < 60_000);
		if (runtime.active >= 8 || runtime.times.length >= 120) throw new Error("Plugin request rate/concurrency limit");
		runtime.times.push(now);
		runtime.active++;
		const generation = runtime.generation;
		const assertCurrent = () => {
			this.store.assertActive(id, revision);
			if (runtime.generation !== generation) throw new Error("Plugin permission revoked");
		};
		try {
			let result: unknown;
			if (method.startsWith("storage.")) {
				exact(args, method === "storage.set" ? ["key", "value"] : ["key"]);
				if (
					typeof args.key !== "string" ||
					!args.key.length ||
					args.key.length > 256 ||
					/[\u0000-\u001f\u007f]/.test(args.key)
				)
					throw new Error("Invalid storage key");
				assertCurrent();
				if (method === "storage.set") {
					this.store.storageSet(id, revision, args.key, args.value);
					result = null;
				} else result = this.store.storageGet(id, revision, args.key);
			} else result = await this.#fetch(id, args, runtime, assertCurrent);
			assertCurrent();
			return result;
		} finally {
			runtime.active--;
		}
	}
	async #fetch(
		id: string,
		args: Record<string, unknown>,
		runtime: Runtime,
		assertCurrent: () => void,
	): Promise<AppPluginFetchResult> {
		exact(args, ["url", "method", "headers", "body"]);
		if (typeof args.url !== "string" || args.url.length > 8192) throw new Error("Invalid network URL");
		const url = new URL(args.url);
		if (
			!["https:", "http:"].includes(url.protocol) ||
			url.username ||
			url.password ||
			url.hash ||
			!this.store.get(id).manifest.permissions?.network?.includes(url.origin)
		)
			throw new Error("Network origin not approved");
		const method = args.method ?? "GET";
		if (typeof method !== "string" || !["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"].includes(method))
			throw new Error("Invalid HTTP method");
		const headers = new Headers();
		if (args.headers !== undefined) {
			const source = record(args.headers);
			jsonBytes(source, 16 * 1024);
			if (Object.keys(source).length > 32) throw new Error("HTTP header limit");
			for (const [name, value] of Object.entries(source)) {
				if (
					!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name) ||
					FORBIDDEN_HEADERS.test(name) ||
					typeof value !== "string" ||
					/[\r\n\u0000]/.test(value)
				)
					throw new Error("Forbidden HTTP header");
				headers.set(name, value);
			}
		}
		if (
			args.body !== undefined &&
			(typeof args.body !== "string" ||
				Buffer.byteLength(args.body) > APP_PLUGIN_STORAGE_LIMIT ||
				["GET", "HEAD"].includes(method))
		)
			throw new Error("Invalid HTTP body");
		const controller = new AbortController();
		runtime.controllers.add(controller);
		const timeout = setTimeout(() => controller.abort(new Error("Plugin network timeout")), 15_000);
		let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
		try {
			assertCurrent();
			const response = await this.fetcher(url, {
				method,
				headers,
				body: args.body as string | undefined,
				credentials: "omit",
				redirect: "error",
				referrerPolicy: "no-referrer",
				signal: controller.signal,
			});
			assertCurrent();
			if (response.redirected || (response.url && new URL(response.url).origin !== url.origin))
				throw new Error("Unexpected network redirect");
			const length = Number(response.headers.get("content-length"));
			if (Number.isFinite(length) && length > RESPONSE_LIMIT) throw new Error("Network response size limit");
			const chunks: Uint8Array[] = [];
			let total = 0;
			reader = response.body?.getReader();
			if (reader)
				while (true) {
					const { done, value } = await reader.read();
					assertCurrent();
					if (controller.signal.aborted) throw new Error("Plugin network aborted");
					if (done) break;
					total += value.byteLength;
					if (total > RESPONSE_LIMIT) throw new Error("Network response size limit");
					chunks.push(value);
				}
			const resultHeaders: Record<string, string> = {};
			response.headers.forEach((value, key) => {
				if (!FORBIDDEN_HEADERS.test(key)) resultHeaders[key] = value;
			});
			jsonBytes(resultHeaders, 64 * 1024);
			return {
				status: response.status,
				statusText: response.statusText,
				headers: resultHeaders,
				body: Buffer.concat(chunks, total).toString("utf8"),
			};
		} finally {
			controller.abort();
			if (reader) void reader.cancel().catch(() => {});
			clearTimeout(timeout);
			runtime.controllers.delete(controller);
		}
	}
}
