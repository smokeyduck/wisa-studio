import type { NetworkStatus } from "../shared/network-status";

interface NetworkStatusLookupDependencies {
	allowed: () => unknown;
	online: () => boolean;
	fingerprint: () => string;
	fetch: (url: string, init: RequestInit) => Promise<Response>;
	now?: () => number;
}

const SUCCESS_TTL = 5 * 60_000;
const FAILURE_TTL = 30_000;
const TIMEOUT = 4_000;
const MAX_RESPONSE_BYTES = 64 * 1024;
const ALIASES = new Map([
	[45899, "VNPT"],
	[7552, "Viettel"],
	[18403, "FPT"],
]);

function record(value: unknown): Record<string, unknown> | undefined {
	return value !== null && typeof value === "object" && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: undefined;
}

function cleanName(value: unknown): string {
	if (typeof value !== "string") return "";
	return Array.from(
		value
			.replace(/[\p{Cc}\p{Cf}]/gu, "")
			.replace(/\s+/gu, " ")
			.trim(),
	)
		.slice(0, 80)
		.join("");
}

function parseStatus(payload: unknown): NetworkStatus {
	const system = record(record(record(payload)?.network)?.autonomous_system);
	const asn = system?.asn;
	const name = cleanName(system?.organization) || cleanName(system?.name);
	if (typeof asn !== "number" || !Number.isInteger(asn) || asn < 1 || asn > 0xffffffff || !name) {
		return { state: "unavailable" };
	}
	return { state: "identified", asn, name: ALIASES.get(asn) ?? name };
}

async function readPayload(response: Response, signal: AbortSignal): Promise<unknown> {
	if (!response.ok || !response.body) throw new Error("Network lookup unavailable");
	const reader = response.body.getReader();
	const cancel = () => {
		void reader.cancel().catch(() => {});
	};
	signal.addEventListener("abort", cancel, { once: true });
	const decoder = new TextDecoder();
	let size = 0;
	let text = "";
	try {
		if (signal.aborted) throw new Error("Network lookup cancelled");
		while (true) {
			const { value, done } = await reader.read();
			if (done) break;
			size += value.byteLength;
			if (size > MAX_RESPONSE_BYTES) {
				cancel();
				throw new Error("Network lookup response too large");
			}
			text += decoder.decode(value, { stream: true });
		}
		return JSON.parse(text + decoder.decode()) as unknown;
	} finally {
		signal.removeEventListener("abort", cancel);
		reader.releaseLock();
	}
}

/** Consent-gated egress ASN lookup; caches only the renderer-safe provider identity. */
export class NetworkStatusLookup {
	readonly #dependencies: NetworkStatusLookupDependencies;
	readonly #now: () => number;
	#fingerprint: string | undefined;
	#generation = 0;
	#cache: { status: NetworkStatus; expires: number } | undefined;
	#pending: { controller: AbortController; promise: Promise<NetworkStatus> } | undefined;

	constructor(dependencies: NetworkStatusLookupDependencies) {
		this.#dependencies = dependencies;
		this.#now = dependencies.now ?? Date.now;
	}

	invalidate(): void {
		this.#generation++;
		this.#cache = undefined;
		this.#fingerprint = undefined;
		const pending = this.#pending;
		this.#pending = undefined;
		pending?.controller.abort();
	}

	#gate(): NetworkStatus | undefined {
		const allowed = this.#dependencies.allowed();
		if (allowed === undefined) return { state: "consent-required" };
		if (allowed !== true) return { state: "disabled" };
		if (!this.#dependencies.online()) return { state: "offline" };
		return undefined;
	}

	async get(): Promise<NetworkStatus> {
		const gated = this.#gate();
		if (gated) {
			this.invalidate();
			return gated;
		}
		const key = this.#dependencies.fingerprint();
		if (key !== this.#fingerprint) {
			this.invalidate();
			this.#fingerprint = key;
		}
		if (this.#cache && this.#cache.expires > this.#now()) return this.#cache.status;
		const generation = this.#generation;
		this.#pending ??= this.#start();
		const pending = this.#pending;
		const status = await pending.promise;
		const currentGate = this.#gate();
		if (currentGate) {
			this.invalidate();
			return currentGate;
		}
		if (generation !== this.#generation) return { state: "unavailable" };
		if (key !== this.#dependencies.fingerprint()) {
			this.invalidate();
			return { state: "unavailable" };
		}
		if (this.#pending === pending) {
			this.#pending = undefined;
			this.#cache = {
				status,
				expires: this.#now() + (status.state === "identified" ? SUCCESS_TTL : FAILURE_TTL),
			};
		}
		return status;
	}

	#start(): { controller: AbortController; promise: Promise<NetworkStatus> } {
		const controller = new AbortController();
		const { signal } = controller;
		const { promise: aborted, resolve } = Promise.withResolvers<NetworkStatus>();
		const onAbort = () => resolve({ state: "unavailable" });
		signal.addEventListener("abort", onAbort, { once: true });
		const timer = setTimeout(() => controller.abort(), TIMEOUT);
		const request = (async (): Promise<NetworkStatus> => {
			try {
				const response = await this.#dependencies.fetch("https://ip.guide/", {
					method: "GET",
					headers: { Accept: "application/json" },
					signal,
					redirect: "error",
					credentials: "omit",
					cache: "no-store",
				});
				if (signal.aborted) return { state: "unavailable" };
				return parseStatus(await readPayload(response, signal));
			} catch {
				return { state: "unavailable" };
			}
		})();
		const promise = Promise.race([request, aborted]).finally(() => {
			clearTimeout(timer);
			signal.removeEventListener("abort", onAbort);
		});
		return { controller, promise };
	}
}
