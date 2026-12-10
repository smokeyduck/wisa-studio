import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StoreApi } from "zustand/vanilla";
import type { ModelInfo, ProviderInfo, RpcCommand, RpcResponse, RpcSessionState } from "../../shared/rpc-types";
import type { ModelStore } from "../stores/model";
import type { SessionStore } from "../stores/session";
import { type SessionRuntime, sessionRuntimeStore, setFocusedSessionRuntime } from "../stores/session-runtime-context";
import { ensureTabRuntime, replaceTabRuntime } from "../stores/tab-runtime";
import { useTabsStore } from "../stores/tabs";
import {
	applyPreferredModel,
	beginProviderConnection,
	cancelWisaProviderConnection,
	completeWisaProviderConnection,
	markModelSelectionIntent,
	modelKey,
	prepareWisaProviderConnection,
	recordPick,
	rememberModelPick,
	resetAppliedModelDefaults,
	resetModelPicksCache,
} from "./model-preference";

const at = (n: number) => 1_700_000_000_000 + n;

function model(provider: string, id: string): ModelInfo {
	return { provider, id } as ModelInfo;
}

function state(overrides: Partial<RpcSessionState> = {}): RpcSessionState {
	return { messageCount: 0, model: null, ...overrides } as RpcSessionState;
}

describe("the default model of a new tab", () => {
	const haiku = model("anthropic", "claude-haiku-4-5");
	const sol = model("wisa", "gpt-6.2-sol");
	const oldPicks = recordPick(recordPick({}, haiku.provider, haiku.id, at(1)), haiku.provider, haiku.id, at(2));
	const picks = recordPick(oldPicks, sol.provider, sol.id, at(3));
	const get = vi.fn(async () => picks);
	const set = vi.fn(async () => {});
	const command = vi.fn(
		async (_tabId: string, request: RpcCommand): Promise<RpcResponse> => ({
			type: "response",
			command: request.type,
			success: true,
			data: sol,
		}),
	);
	Object.assign(globalThis, { window: { omp: { rpc: { commandForTab: command }, prefs: { get, set } } } });

	beforeEach(() => {
		resetAppliedModelDefaults();
		resetModelPicksCache();
		vi.clearAllMocks();
	});

	it("requests the latest selection over the historically frequent model even with a cold catalog", async () => {
		ensureTabRuntime("tab-fresh");
		expect(await applyPreferredModel("tab-fresh", state({ model: haiku }))).toBe(true);
		expect(command).toHaveBeenCalledExactlyOnceWith(
			"tab-fresh",
			{ type: "set_model", provider: sol.provider, modelId: sol.id },
			undefined,
		);
	});

	it("keeps the Core default when the latest selection is unavailable, without trying an old pick", async () => {
		ensureTabRuntime("tab-unavailable");
		command.mockResolvedValueOnce({
			type: "response",
			command: "set_model",
			success: false,
			error: "Model not found",
		});
		expect(await applyPreferredModel("tab-unavailable", state({ model: haiku }))).toBe(false);
		expect(command).toHaveBeenCalledTimes(1);
	});

	it("leaves a session that already has messages alone", async () => {
		ensureTabRuntime("tab-resumed");
		expect(await applyPreferredModel("tab-resumed", state({ messageCount: 4 }))).toBe(false);
		expect(command).not.toHaveBeenCalled();
	});

	it("does not send a startup selection to a replacement session", async () => {
		ensureTabRuntime("tab-replaced");
		const applying = applyPreferredModel("tab-replaced", state({ model: haiku }));
		replaceTabRuntime("tab-replaced");
		expect(await applying).toBe(false);
		expect(command).not.toHaveBeenCalled();
	});

	it("uses a new selection even when the preference write fails", async () => {
		ensureTabRuntime("tab-preference-write-failed");
		set.mockRejectedValueOnce(new Error("Disk unavailable"));
		rememberModelPick(haiku.provider, haiku.id);
		expect(await applyPreferredModel("tab-preference-write-failed", state({ model: sol }))).toBe(true);
		expect(command.mock.calls[0]?.[1]).toMatchObject({ provider: haiku.provider, modelId: haiku.id });
	});
});

describe("first provider connection", () => {
	const originalWindow = window;
	const originalActiveTabId = useTabsStore.getState().activeTabId;
	const first = model("provider-a", "z-first-in-catalog");
	const second = model("provider-a", "a-second-in-catalog");
	let serial = 0;
	let tabId: string;
	let runtime: SessionRuntime;
	let catalog: StoreApi<ModelStore>;
	let session: StoreApi<SessionStore>;
	let stored: Record<string, unknown>;
	let liveModel: ModelInfo | null;
	const command = vi.fn(async (_tab: string, request: RpcCommand): Promise<RpcResponse> => {
		if (request.type === "set_model") {
			liveModel = model(request.provider!, request.modelId);
			return { type: "response", command: request.type, success: true, data: liveModel };
		}
		if (request.type === "get_state") {
			return {
				type: "response",
				command: request.type,
				success: true,
				data: state({ sessionId: tabId, model: liveModel, isStreaming: false, thinkingLevel: "high" }),
			};
		}
		return { type: "response", command: request.type, success: false, error: "Not needed by this fixture" };
	});
	const refresh = async (pending = false, models = [first, second]) => {
		catalog.getState().applyCatalogUpdate({
			type: "model_catalog_update",
			models,
			providers: [],
			discoveryStates: [],
			refreshPending: pending,
			generation: 1,
		});
	};

	beforeEach(() => {
		resetAppliedModelDefaults();
		resetModelPicksCache();
		cancelWisaProviderConnection();
		command.mockClear();
		stored = {};
		liveModel = null;
		Object.assign(globalThis, {
			window: {
				omp: {
					rpc: { commandForTab: command },
					prefs: {
						get: async (key: string) => stored[key],
						set: async (key: string, value: unknown) => {
							stored[key] = value;
						},
					},
				},
			},
		});
		tabId = `provider-first-${++serial}`;
		runtime = ensureTabRuntime(tabId);
		setFocusedSessionRuntime(tabId);
		useTabsStore.setState({ activeTabId: tabId });
		catalog = sessionRuntimeStore<ModelStore>(tabId, "model")!;
		session = sessionRuntimeStore<SessionStore>(tabId, "session")!;
		session.setState({ sessionId: tabId, messageCount: 0, isStreaming: false });
	});
	afterEach(() => {
		setFocusedSessionRuntime(null);
		useTabsStore.setState({ activeTabId: originalActiveTabId });
		Object.assign(globalThis, { window: originalWindow });
	});

	it("selects catalog-first via RPC, hydrates the visible model and persists the new-session preference", async () => {
		await beginProviderConnection(first.provider)(() => refresh());
		expect(
			command.mock.calls.filter(([, request]) => request.type === "set_model").map(([, request]) => request),
		).toEqual([{ type: "set_model", provider: first.provider, modelId: first.id }]);
		expect(catalog.getState().model).toEqual(first);
		expect(catalog.getState().thinkingLevel).toBe("high");
		expect(stored.modelPicks).toMatchObject({
			[modelKey(first.provider, first.id)]: { provider: first.provider, id: first.id },
		});
	});

	it("replaces Core's provisional default, rather than mistaking it for an explicit pick", async () => {
		const connected = beginProviderConnection(first.provider);
		catalog.setState({ model: second });
		await connected(() => refresh());
		expect(catalog.getState().model).toEqual(first);
	});

	it("waits for the existing catalog push and selects exactly once", async () => {
		await beginProviderConnection(first.provider)(() => refresh(true, []));
		expect(command).not.toHaveBeenCalled();
		await refresh(false);
		await vi.waitFor(() => expect(catalog.getState().model).toEqual(first));
		await refresh(false);
		expect(command.mock.calls.filter(([, request]) => request.type === "set_model")).toHaveLength(1);
	});

	it("never selects on an ordinary refresh or a later reconnect, even after resetting the preference cache", async () => {
		await beginProviderConnection(first.provider)(() => refresh());
		rememberModelPick(second.provider, second.id);
		await Promise.resolve();
		resetModelPicksCache();
		command.mockClear();
		await refresh();
		await beginProviderConnection(first.provider)(() => refresh());
		expect(command).not.toHaveBeenCalled();
	});

	it.each(["authenticated", "conversation", "streaming", "previous-pick", "previous-connection"])(
		"preserves %s state",
		async reason => {
			if (reason === "conversation") session.setState({ messageCount: 2 });
			if (reason === "streaming") session.setState({ isStreaming: true });
			if (reason === "previous-pick") stored.modelPicks = recordPick({}, first.provider, second.id, 1);
			if (reason === "previous-connection") stored.providerConnections = { [first.provider]: true };
			await beginProviderConnection(
				first.provider,
				reason === "authenticated" ? [{ id: first.provider, authenticated: true } as ProviderInfo] : [],
			)(() => refresh());
			expect(command).not.toHaveBeenCalled();
		},
	);

	it.each(["tab", "session", "intent", "pick", "conversation"])(
		"retires pending discovery after a %s change",
		async change => {
			await beginProviderConnection(first.provider)(() => refresh(true, []));
			if (change === "tab") setFocusedSessionRuntime(null);
			if (change === "session") runtime.sessionGeneration = (runtime.sessionGeneration ?? 0) + 1;
			if (change === "intent") markModelSelectionIntent();
			if (change === "pick") rememberModelPick(second.provider, second.id);
			if (change === "conversation") session.setState({ messageCount: 1 });
			await refresh(false);
			await Promise.resolve();
			expect(command).not.toHaveBeenCalled();
		},
	);

	it("preserves state on failed refresh, empty catalog, or failed selection", async () => {
		await expect(
			beginProviderConnection(first.provider)(async () => {
				throw new Error("Discovery failed");
			}),
		).rejects.toThrow("Discovery failed");
		await beginProviderConnection(first.provider)(() => refresh(false, []));
		expect(command).not.toHaveBeenCalled();
		resetModelPicksCache();
		stored = {};
		command.mockResolvedValueOnce({ type: "response", command: "set_model", success: false, error: "Unavailable" });
		await beginProviderConnection(first.provider)(() => refresh());
		expect(catalog.getState().model).toBeNull();
		expect(stored.modelPicks).toBeUndefined();
	});

	it("uses the before-browser WISA snapshot even if auth pushes a provisional model before the deep link", async () => {
		prepareWisaProviderConnection();
		catalog.setState({
			providers: [{ id: "wisa", authenticated: true } as ProviderInfo],
			model: model("wisa", "provisional"),
		});
		const target = model("wisa", "catalog-first");
		await completeWisaProviderConnection(() => refresh(false, [target]));
		expect(catalog.getState().model).toEqual(target);
		expect(stored.modelPicks).toMatchObject({ "wisa/catalog-first": { provider: "wisa", id: "catalog-first" } });
	});

	it("fails safe for external WISA callbacks with unknown prior auth, and discards cancelled browser connections", async () => {
		const cancel = prepareWisaProviderConnection();
		cancel();
		await completeWisaProviderConnection(() => refresh(false, [model("wisa", "first")]));
		expect(command).not.toHaveBeenCalled();
	});

	it("does not revive a connection when focus changes away and back during auth", async () => {
		const connected = beginProviderConnection(first.provider);
		setFocusedSessionRuntime(null);
		setFocusedSessionRuntime(tabId);
		await connected(() => refresh());
		expect(command).not.toHaveBeenCalled();
	});

	it("accepts an external WISA callback only when the pre-refresh catalog proves it was unauthenticated", async () => {
		catalog.setState({ providers: [{ id: "wisa", authenticated: false } as ProviderInfo] });
		const target = model("wisa", "catalog-first");
		await completeWisaProviderConnection(() => refresh(false, [target]));
		expect(catalog.getState().model).toEqual(target);
	});

	it("does not select stale cached models when discovery is unavailable", async () => {
		await beginProviderConnection(first.provider)(async () => {
			await refresh();
			catalog.setState({
				discoveryStates: [
					{
						provider: first.provider,
						status: "unavailable",
						optional: false,
						stale: true,
						models: [first.id],
					},
				],
			});
		});
		expect(command).not.toHaveBeenCalled();
		expect(stored.modelPicks).toBeUndefined();
	});

	it("does not hydrate or persist a late selection response after a new explicit intent", async () => {
		const { promise, resolve } = Promise.withResolvers<RpcResponse>();
		command.mockImplementationOnce(() => promise);
		const applying = beginProviderConnection(first.provider)(() => refresh());
		await vi.waitFor(() => expect(command).toHaveBeenCalledOnce());
		markModelSelectionIntent();
		resolve({ type: "response", command: "set_model", success: true, data: first });
		await applying;
		expect(catalog.getState().model).toBeNull();
		expect(stored.modelPicks).toBeUndefined();
		expect(command).toHaveBeenCalledOnce();
	});
});
