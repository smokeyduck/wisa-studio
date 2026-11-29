import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NetworkStatusLookup } from "./network-status";

function payload(asn: unknown = 13335, organization: unknown = "Cloudflare, Inc.", name: unknown = "CLOUDFLARENET") {
	return {
		ip: "203.0.113.1",
		location: { country: "not used" },
		network: { autonomous_system: { asn, organization, name } },
	};
}

function setup() {
	const environment = { allowed: true as unknown, online: true, fingerprint: "network-a", now: 0 };
	const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => Response.json(payload()));
	const lookup = new NetworkStatusLookup({
		allowed: () => environment.allowed,
		online: () => environment.online,
		fingerprint: () => environment.fingerprint,
		fetch: fetcher,
		now: () => environment.now,
	});
	return { environment, fetcher, lookup };
}

beforeEach(() => {
	vi.useFakeTimers();
});
afterEach(() => {
	vi.clearAllTimers();
	vi.useRealTimers();
});

describe("NetworkStatusLookup", () => {
	it.each([
		[undefined, "consent-required"],
		[false, "disabled"],
		[null, "disabled"],
		["true", "disabled"],
		[1, "disabled"],
	])("does not fetch without explicit consent (%s)", async (allowed, state) => {
		const { environment, fetcher, lookup } = setup();
		environment.allowed = allowed;
		await expect(lookup.get()).resolves.toEqual({ state });
		expect(fetcher).not.toHaveBeenCalled();
	});

	it("returns only the international egress provider and ASN with privacy-preserving request options", async () => {
		const { fetcher, lookup } = setup();
		await expect(lookup.get()).resolves.toEqual({ state: "identified", asn: 13335, name: "Cloudflare, Inc." });
		expect(fetcher).toHaveBeenCalledExactlyOnceWith("https://ip.guide/", {
			method: "GET",
			headers: { Accept: "application/json" },
			signal: expect.any(AbortSignal),
			redirect: "error",
			credentials: "omit",
			cache: "no-store",
		});
	});

	it.each([
		[45899, "VNPT"],
		[7552, "Viettel"],
		[18403, "FPT"],
	])("uses the friendly Vietnamese alias for AS%s", async (asn, name) => {
		const { fetcher, lookup } = setup();
		fetcher.mockResolvedValueOnce(Response.json(payload(asn, "Registered company")));
		await expect(lookup.get()).resolves.toEqual({ state: "identified", asn, name });
	});

	it.each([
		[64500, "Mạng quốc tế – Réseau 日本"],
		[64501, "Example VPN Provider"],
	])("keeps arbitrary international and VPN organizations without country guesses", async (asn, name) => {
		const { fetcher, lookup } = setup();
		fetcher.mockResolvedValueOnce(Response.json(payload(asn, name)));
		await expect(lookup.get()).resolves.toEqual({ state: "identified", asn, name });
	});

	it("falls back to AS name and strips control/bidi characters while limiting displayed names", async () => {
		const { fetcher, lookup } = setup();
		fetcher.mockResolvedValueOnce(
			Response.json(payload(64500, null, `\u0000\u202e\u2066  Provider\n${"😀".repeat(100)}`)),
		);
		const status = await lookup.get();
		expect(status).toEqual({ state: "identified", asn: 64500, name: `Provider${"😀".repeat(72)}` });
		if (status.state === "identified") expect(Array.from(status.name)).toHaveLength(80);
	});

	it.each([
		null,
		[],
		{},
		{ autonomous_system: { asn: 13335, organization: "wrong level" } },
		payload("AS13335"),
		payload(0),
		payload(-1),
		payload(1.5),
		payload(0x100000000),
		payload(13335, {}, []),
		payload(45899, "\u0000\u202e", " "),
	])("rejects malformed provider data %#", async value => {
		const { fetcher, lookup } = setup();
		fetcher.mockResolvedValueOnce(Response.json(value));
		await expect(lookup.get()).resolves.toEqual({ state: "unavailable" });
	});

	it("checks offline and consent before returning a cached identity", async () => {
		const { environment, fetcher, lookup } = setup();
		await lookup.get();
		environment.online = false;
		await expect(lookup.get()).resolves.toEqual({ state: "offline" });
		environment.allowed = undefined;
		await expect(lookup.get()).resolves.toEqual({ state: "consent-required" });
		environment.allowed = true;
		environment.online = true;
		await lookup.get();
		expect(fetcher).toHaveBeenCalledTimes(2);
	});

	it("does not perform an initial request while offline", async () => {
		const { environment, fetcher, lookup } = setup();
		environment.online = false;
		await expect(lookup.get()).resolves.toEqual({ state: "offline" });
		expect(fetcher).not.toHaveBeenCalled();
	});

	it("coalesces concurrent requests and expires successful identities after five minutes", async () => {
		const { environment, fetcher, lookup } = setup();
		const response = Promise.withResolvers<Response>();
		fetcher.mockReturnValueOnce(response.promise);
		const first = lookup.get();
		const second = lookup.get();
		expect(fetcher).toHaveBeenCalledTimes(1);
		response.resolve(Response.json(payload()));
		expect(await first).toEqual(await second);
		environment.now = 299_999;
		await lookup.get();
		expect(fetcher).toHaveBeenCalledTimes(1);
		environment.now = 300_000;
		await lookup.get();
		expect(fetcher).toHaveBeenCalledTimes(2);
	});

	it.each(["throw", "http", "json", "oversized"])(
		"returns unavailable for %s failures and retries only on a new get after 30 seconds",
		async failure => {
			const { environment, fetcher, lookup } = setup();
			if (failure === "throw") fetcher.mockRejectedValueOnce(new Error("offline API"));
			if (failure === "http") fetcher.mockResolvedValueOnce(new Response("failure", { status: 503 }));
			if (failure === "json") fetcher.mockResolvedValueOnce(new Response("not JSON"));
			if (failure === "oversized") fetcher.mockResolvedValueOnce(new Response("x".repeat(65_537)));
			await expect(lookup.get()).resolves.toEqual({ state: "unavailable" });
			environment.now = 29_999;
			await expect(lookup.get()).resolves.toEqual({ state: "unavailable" });
			expect(fetcher).toHaveBeenCalledTimes(1);
			environment.now = 30_000;
			await expect(lookup.get()).resolves.toMatchObject({ state: "identified" });
			expect(fetcher).toHaveBeenCalledTimes(2);
		},
	);

	it("aborts a hanging fetch at four seconds even if the transport ignores abort", async () => {
		const { fetcher, lookup } = setup();
		const response = Promise.withResolvers<Response>();
		fetcher.mockReturnValueOnce(response.promise);
		const result = lookup.get();
		const signal = fetcher.mock.calls[0][1]?.signal;
		await vi.advanceTimersByTimeAsync(3_999);
		expect(signal?.aborted).toBe(false);
		await vi.advanceTimersByTimeAsync(1);
		await expect(result).resolves.toEqual({ state: "unavailable" });
		expect(signal?.aborted).toBe(true);
		response.resolve(Response.json(payload()));
		await expect(lookup.get()).resolves.toEqual({ state: "unavailable" });
		expect(fetcher).toHaveBeenCalledTimes(1);
	});

	it("also bounds a hanging response body by the same timeout", async () => {
		const { fetcher, lookup } = setup();
		const cancelled = vi.fn();
		fetcher.mockResolvedValueOnce(new Response(new ReadableStream({ cancel: cancelled })));
		const result = lookup.get();
		await vi.advanceTimersByTimeAsync(4_000);
		await expect(result).resolves.toEqual({ state: "unavailable" });
		expect(cancelled).toHaveBeenCalledOnce();
	});

	it("aborts pending work on fingerprint changes and never publishes the old provider", async () => {
		const { environment, fetcher, lookup } = setup();
		const response = Promise.withResolvers<Response>();
		fetcher.mockReturnValueOnce(response.promise);
		const old = lookup.get();
		const oldSignal = fetcher.mock.calls[0][1]?.signal;
		environment.fingerprint = "network-b";
		fetcher.mockResolvedValueOnce(Response.json(payload(64500, "New provider")));
		await expect(lookup.get()).resolves.toEqual({ state: "identified", asn: 64500, name: "New provider" });
		await expect(old).resolves.toEqual({ state: "unavailable" });
		expect(oldSignal?.aborted).toBe(true);
		response.resolve(Response.json(payload()));
		await expect(lookup.get()).resolves.toMatchObject({ name: "New provider" });
		expect(fetcher).toHaveBeenCalledTimes(2);
	});

	it("discards a provider if the fingerprint changes without another caller while fetching", async () => {
		const { environment, fetcher, lookup } = setup();
		const response = Promise.withResolvers<Response>();
		fetcher.mockReturnValueOnce(response.promise);
		const result = lookup.get();
		environment.fingerprint = "network-b";
		response.resolve(Response.json(payload()));
		await expect(result).resolves.toEqual({ state: "unavailable" });
		await lookup.get();
		expect(fetcher).toHaveBeenCalledTimes(2);
	});

	it.each([false, undefined])("does not leak an in-flight identity after consent changes to %s", async allowed => {
		const { environment, fetcher, lookup } = setup();
		const response = Promise.withResolvers<Response>();
		fetcher.mockReturnValueOnce(response.promise);
		const result = lookup.get();
		environment.allowed = allowed;
		response.resolve(Response.json(payload()));
		await expect(result).resolves.toEqual({ state: allowed === false ? "disabled" : "consent-required" });
		expect(fetcher.mock.calls[0][1]?.signal?.aborted).toBe(true);
	});

	it("returns offline if the connection disappears during a request", async () => {
		const { environment, fetcher, lookup } = setup();
		const response = Promise.withResolvers<Response>();
		fetcher.mockReturnValueOnce(response.promise);
		const result = lookup.get();
		environment.online = false;
		response.resolve(Response.json(payload()));
		await expect(result).resolves.toEqual({ state: "offline" });
	});

	it("invalidates pending and cached results explicitly without retrying automatically", async () => {
		const { fetcher, lookup } = setup();
		const response = Promise.withResolvers<Response>();
		fetcher.mockReturnValueOnce(response.promise);
		const result = lookup.get();
		lookup.invalidate();
		await expect(result).resolves.toEqual({ state: "unavailable" });
		expect(fetcher.mock.calls[0][1]?.signal?.aborted).toBe(true);
		expect(fetcher).toHaveBeenCalledTimes(1);
		await lookup.get();
		lookup.invalidate();
		await lookup.get();
		expect(fetcher).toHaveBeenCalledTimes(3);
		response.resolve(Response.json(payload()));
	});
});
