import { parseHTML } from "linkedom";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CustomProviderView } from "../../../shared/ipc-types";
import type { ModelCatalogUpdateFrame, ProviderInfo, ProvidersResult, RpcResponse } from "../../../shared/rpc-types";
import { WISA_CONNECT_PAGE_URL } from "../../../shared/wisa";
import { I18nProvider, translate } from "../../lib/i18n";
import { useModelStore } from "../../stores/model";
import { useSessionStore } from "../../stores/session";
import { useToastStore } from "../../stores/toast";
import { useUiStore } from "../../stores/ui";
import { ProviderRow, ProvidersWindow, providerDiscoveryErrors, resolveProviderEditAction } from "./ProvidersWindow";

const { document, window, Event, HTMLElement, Element, Node } = parseHTML("<html><body></body></html>");
Object.assign(globalThis as Record<string, unknown>, {
	document,
	window,
	Event,
	HTMLElement,
	Element,
	Node,
	IS_REACT_ACT_ENVIRONMENT: true,
});

function provider(id: string, loginAvailable: boolean, authenticated = true): ProviderInfo {
	return {
		id,
		name: id,
		authenticated,
		loginAvailable,
		disabled: false,
		modelCount: 0,
	};
}

function config(id: string, builtin = false): CustomProviderView {
	return {
		id,
		api: "openai-completions",
		baseUrl: `https://${id}.example/v1`,
		hasApiKey: true,
		models: [],
		builtin,
	};
}

const t = (key: string) => key;

describe("resolveProviderEditAction", () => {
	it("updates credentials for registered Tavily and built-in DeepSeek providers", () => {
		expect(resolveProviderEditAction(provider("tavily", true), [])).toEqual({ kind: "login" });
		expect(resolveProviderEditAction(provider("deepseek", true), [config("deepseek", true)])).toEqual({
			kind: "login",
		});
	});

	it("opens the exact editable models.yml entry for a custom model provider", () => {
		const custom = config("infronai");
		expect(resolveProviderEditAction(provider("infronai", false), [custom])).toEqual({
			kind: "config",
			provider: custom,
		});
	});

	it("does not invent an editor when neither a custom config nor credential flow exists", () => {
		expect(resolveProviderEditAction(provider("catalog-only", false), [])).toBeNull();
	});
});

describe("providerDiscoveryErrors", () => {
	it("reports failures only for providers in use, never for optional local probes", () => {
		expect(
			providerDiscoveryErrors(
				[
					{
						provider: "custom-openai",
						status: "unavailable",
						optional: false,
						stale: false,
						models: [],
						error: "HTTP 401",
					},
					{
						provider: "ollama",
						status: "unavailable",
						optional: true,
						stale: false,
						models: [],
						error: "connection refused",
					},
					{
						provider: "ollama-cloud",
						status: "unavailable",
						optional: false,
						stale: false,
						models: [],
						error: "upstream model list unavailable",
					},
				],
				"Discovery unavailable",
				new Set(["custom-openai", "ollama"]),
			),
		).toEqual([
			"custom-openai: The server rejected your credentials (401). Check the API key in the provider's settings, or sign in again.",
		]);
	});
});

describe("ProviderRow", () => {
	const noop = () => {};

	it("shows the packaged Apple mark when Core reports the optional on-device provider", () => {
		const html = renderToStaticMarkup(
			<ProviderRow
				busy={false}
				customConfigs={[]}
				onApiKey={noop}
				onEdit={noop}
				onLogin={noop}
				onLogout={noop}
				provider={provider("apple", false)}
				t={t}
			/>,
		);
		const logo = parseHTML(html).document.querySelector("[data-brand=apple]");
		expect(logo?.getAttribute("style")).toContain("apple.svg");
	});

	it("shows a login button for an unauthenticated provider with a login flow", () => {
		const html = renderToStaticMarkup(
			<ProviderRow
				busy={false}
				customConfigs={[]}
				onApiKey={noop}
				onEdit={noop}
				onLogin={noop}
				onLogout={noop}
				provider={provider("tavily", true, false)}
				t={t}
			/>,
		);
		expect(html).toContain("providers.login");
		expect(html).not.toContain("providers.edit");
	});

	it("shows credential editing for an authenticated provider with a login flow", () => {
		const html = renderToStaticMarkup(
			<ProviderRow
				busy={false}
				customConfigs={[]}
				onApiKey={noop}
				onEdit={noop}
				onLogin={noop}
				onLogout={noop}
				provider={provider("tavily", true)}
				t={t}
			/>,
		);
		expect(html).toContain("providers.updateCredentials");
		expect(html).not.toContain(">providers.login<");
	});

	it("shows an edit button for a custom provider config and no login button for an authenticated provider", () => {
		const custom = config("infronai");
		const html = renderToStaticMarkup(
			<ProviderRow
				busy={false}
				customConfigs={[custom]}
				onApiKey={noop}
				onEdit={noop}
				onLogin={noop}
				onLogout={noop}
				provider={provider("infronai", false)}
				t={t}
			/>,
		);
		expect(html).toContain("providers.edit");
		expect(html).not.toContain("providers.login");
	});

	it("renders neither edit nor login for a provider with no config and no login flow", () => {
		const html = renderToStaticMarkup(
			<ProviderRow
				busy={false}
				customConfigs={[]}
				onApiKey={noop}
				onEdit={noop}
				onLogin={noop}
				onLogout={noop}
				provider={provider("catalog-only", false, false)}
				t={t}
			/>,
		);
		expect(html).not.toContain("providers.edit");
		expect(html).not.toContain("providers.login");
	});

	it("offers editing rather than logout when models.yml supplies the key", () => {
		// Signing out clears the credential store, but the reload re-installs the
		// key written in models.yml — a logout button there can never change the row.
		const html = renderToStaticMarkup(
			<ProviderRow
				busy={false}
				customConfigs={[config("infronai")]}
				onApiKey={noop}
				onEdit={noop}
				onLogin={noop}
				onLogout={noop}
				provider={provider("infronai", false)}
				t={t}
			/>,
		);
		expect(html).toContain("providers.edit");
		expect(html).not.toContain("providers.logout");
	});

	it("offers an API key for providers that accept one, even when already connected", () => {
		const render = (info: ProviderInfo) =>
			renderToStaticMarkup(
				<ProviderRow
					busy={false}
					customConfigs={[]}
					onApiKey={noop}
					onEdit={noop}
					onLogin={noop}
					onLogout={noop}
					provider={info}
					t={t}
				/>,
			);
		const keyed = { ...provider("anthropic", true, false), apiKeyLogin: true };

		expect(render(keyed)).toContain("providers.apiKey.use");
		// A login that only works through its flow (an account sign-in) has no key to paste.
		expect(render({ ...keyed, apiKeyLogin: false })).not.toContain("providers.apiKey.use");
		expect(render({ ...keyed, authenticated: true })).toContain("providers.apiKey.use");
	});

	it("locks sidecar login actions and explains a disconnected provider list", () => {
		const html = renderToStaticMarkup(
			<ProviderRow
				busy={false}
				customConfigs={[]}
				onApiKey={noop}
				onEdit={noop}
				onLogin={noop}
				onLogout={noop}
				provider={provider("tavily", true, false)}
				sidecarReady={false}
				t={t}
			/>,
		);
		expect(html).toContain("disabled");
		expect(html).toContain('title="providers.notConnected"');
	});
});

// ---------------------------------------------------------------------------
// Window data flow. The provider list is shared catalog state: a tab-scoped
// `model_catalog_update` push (what useRpcEvents reduces) and a
// `get_providers` read both describe the same catalog generation, so whichever
// lands last must be the one the window shows. Failure modes these defend:
// a push that never reaches the list (sidecar finished discovery after the
// window read it), a mutation that re-reads an unchanged cache, and a toast
// that names the provider id instead of the provider.
// ---------------------------------------------------------------------------

function row(id: string, overrides: Partial<ProviderInfo> = {}): ProviderInfo {
	return { id, name: id, authenticated: true, loginAvailable: false, disabled: false, modelCount: 0, ...overrides };
}

function snapshot(
	providers: ProviderInfo[],
	overrides: Partial<Omit<ProvidersResult, "providers">> = {},
): ProvidersResult {
	return { providers, models: [], discoveryStates: [], refreshPending: false, generation: 1, ...overrides };
}

function providersResponse(data: ProvidersResult): RpcResponse {
	return { type: "response", command: "get_providers", success: true, data };
}

const getProviders = vi.fn(async () => providersResponse(snapshot([row("anthropic")])));
const getLogoutAccounts = vi.fn(
	async (): Promise<RpcResponse> => ({
		type: "response",
		command: "get_logout_accounts",
		success: true,
		data: {
			accounts: [{ credentialId: 1, provider: "anthropic", label: "a", detail: "", type: "oauth", active: true }],
		},
	}),
);
const logout = vi.fn(async (): Promise<RpcResponse> => ({ type: "response", command: "logout", success: true }));
const listProviders = vi.fn(async (): Promise<CustomProviderView[]> => []);
const deleteProvider = vi.fn(async (_id: string): Promise<void> => {});
const login = vi.fn(
	async (_providerId: string): Promise<RpcResponse> => ({ type: "response", command: "login", success: true }),
);
const setApiKey = vi.fn(
	async (providerId: string, _apiKey: string): Promise<RpcResponse> => ({
		type: "response",
		command: "set_api_key",
		success: true,
		data: { providerId },
	}),
);

const openExternal = vi.fn(async (_url: string): Promise<void> => {});

Object.assign(window as unknown as Record<string, unknown>, {
	omp: {
		rpc: { getProviders, getLogoutAccounts, logout, login, setApiKey },
		models: { listProviders, deleteProvider },
		localModels: { search: async () => ({ families: [] }) },
		system: { openExternal },
	},
});

function text(): string {
	return document.body.textContent ?? "";
}

function buttonWithLabel(label: string): HTMLButtonElement | undefined {
	return Array.from(document.body.querySelectorAll("button")).find(
		button => (button.textContent ?? "").trim() === label,
	) as HTMLButtonElement | undefined;
}

// linkedom cannot dispatch the controlled input change through React.
function reactProps(element: unknown): Record<string, (event: object) => void | Promise<void>> {
	const record = element as Record<string, unknown>;
	const key = Object.getOwnPropertyNames(record).find(name => name.startsWith("__reactProps$"));
	return (key ? record[key] : {}) as Record<string, (event: object) => void | Promise<void>>;
}

async function mountWindow(pollMs?: number): Promise<void> {
	const root = createRoot(document.body as unknown as Element);
	await act(async () => {
		root.render(
			<I18nProvider>
				<ProvidersWindow pollMs={pollMs} />
			</I18nProvider>,
		);
	});
	afterEachRoots.push(root);
}

const afterEachRoots: Root[] = [];

afterEach(async () => {
	for (const root of afterEachRoots) {
		await act(async () => {
			root.unmount();
		});
	}
	afterEachRoots.length = 0;
	while (document.body.firstChild) document.body.removeChild(document.body.firstChild);
	useUiStore.getState().closeProviders();
	useUiStore.getState().closeProviderConfig();
	useModelStore.getState().reset();
	useSessionStore.getState().reset();
	useToastStore.setState({ toasts: [] });
	getProviders.mockReset();
	getProviders.mockResolvedValue(providersResponse(snapshot([row("anthropic")])));
	listProviders.mockReset();
	listProviders.mockResolvedValue([]);
	deleteProvider.mockReset();
	logout.mockResolvedValue({ type: "response", command: "logout", success: true });
	logout.mockClear();
	login.mockReset();
	login.mockResolvedValue({ type: "response", command: "login", success: true });
	setApiKey.mockClear();
});

function loginButtons(): HTMLButtonElement[] {
	return Array.from(document.body.querySelectorAll("button")).filter(
		button => (button.textContent ?? "").trim() === translate("providers.login"),
	) as HTMLButtonElement[];
}

describe("ProvidersWindow", () => {
	it("warns before deleting the active custom provider and allows retry on a write error", async () => {
		const id = "my-proxy";
		const model = { id: "live-model", name: "Live model", provider: id };
		const entries = [row(id), row("anthropic")];
		getProviders.mockResolvedValue(providersResponse(snapshot(entries)));
		listProviders.mockResolvedValue([config(id), config("anthropic", true)]);
		deleteProvider.mockRejectedValueOnce(new Error("Access denied")).mockImplementationOnce(async () => {
			listProviders.mockResolvedValue([config("anthropic", true)]);
			getProviders.mockResolvedValue(providersResponse(snapshot([row("anthropic")], { generation: 2 })));
		});
		useModelStore.setState({ model });
		useSessionStore.setState({ status: "ready" });
		useUiStore.getState().openProviders();
		await mountWindow();

		const remove = buttonWithLabel(translate("providerCfg.list.delete"));
		expect(remove?.closest("[data-provider]")?.getAttribute("data-provider")).toBe(id);
		await act(async () => remove?.click());
		expect(text()).toContain(translate("providerCfg.delete.inUse", { model: model.name }));
		expect(deleteProvider).not.toHaveBeenCalled();
		const deleteInDialog = () =>
			Array.from(document.querySelectorAll('[role="dialog"] button')).find(
				button =>
					!button.closest(".omp-provider-card") &&
					button.textContent?.trim() === translate("providerCfg.delete.confirm"),
			) as HTMLButtonElement | undefined;
		await act(async () => deleteInDialog()?.click());
		expect(useToastStore.getState().toasts.at(-1)).toMatchObject({ variant: "error", message: "Access denied" });
		expect(document.querySelector(`[data-provider="${id}"]`)).not.toBeNull();
		await act(async () => deleteInDialog()?.click());
		expect(deleteProvider.mock.calls).toEqual([[id], [id]]);
		expect(document.querySelector(`[data-provider="${id}"]`)).toBeNull();
		expect(document.querySelector('[data-provider="anthropic"]')).not.toBeNull();
	});

	it("saves a MiniMax China key directly and shows the refreshed connection", async () => {
		const miniMax = row("minimax-cn", {
			name: "MiniMax (China)",
			authenticated: false,
			loginAvailable: true,
			apiKeyLogin: true,
		});
		getProviders
			.mockResolvedValueOnce(providersResponse(snapshot([miniMax])))
			.mockResolvedValue(
				providersResponse(snapshot([{ ...miniMax, authenticated: true, modelCount: 1 }], { generation: 2 })),
			);
		useSessionStore.setState({ status: "ready" });
		useUiStore.getState().openProviders();
		await mountWindow();

		const useKey = buttonWithLabel(translate("providers.apiKey.use"));
		expect(useKey).toBeDefined();
		await act(async () => useKey?.click());
		const input = document.body.querySelector('input[type="password"]');
		expect(input).not.toBeNull();
		await act(async () => reactProps(input).onChange({ target: { value: "test-cn-key" } }));
		const form = input?.closest("form");
		expect(form).toBeDefined();
		await act(async () => reactProps(form).onSubmit({ preventDefault() {} }));

		expect(setApiKey).toHaveBeenCalledExactlyOnceWith("minimax-cn", "test-cn-key");
		expect(login).not.toHaveBeenCalled();
		expect(document.body.querySelector('[data-provider="minimax-cn"]')?.getAttribute("data-ready")).toBe("true");
		expect(document.body.querySelector('input[type="password"]')).toBeNull();
	});

	it("moves a provider paused by Core out of the connected and available groups but leaves stored-key removal", async () => {
		const yolo = row("yolo-auto", { name: "Yolo-Auto", loginAvailable: true, apiKeyLogin: true, modelCount: 1 });
		getProviders.mockResolvedValue(providersResponse(snapshot([yolo])));
		listProviders.mockResolvedValue([config("yolo-auto", true)]);
		useSessionStore.setState({ status: "ready" });
		useUiStore.getState().openProviders();
		await mountWindow();
		const card = () => document.body.querySelector('[data-provider="yolo-auto"]');
		expect(card()?.getAttribute("data-ready")).toBe("true");
		expect(buttonWithLabel(translate("providers.apiKey.use"))).toBeDefined();
		// Removing only the stored key while models.yml supplies the live key would not sign out.
		expect(buttonWithLabel(translate("providers.logout"))).toBeUndefined();

		const pausedReason = "Yolo-Auto shut down on 2026-12-18.";
		await act(async () => {
			useModelStore.getState().applyCatalogUpdate({
				type: "model_catalog_update",
				...snapshot(
					[
						row("yolo-auto", {
							name: yolo.name,
							authenticated: false,
							pausedReason,
							hasStoredCredentials: true,
						}),
					],
					{ generation: 2 },
				),
			});
		});

		expect(card()?.hasAttribute("data-ready")).toBe(false);
		expect(card()?.textContent).toContain(pausedReason);
		expect(card()?.parentElement?.previousElementSibling?.textContent).toContain(translate("providers.paused"));
		expect(buttonWithLabel(translate("providers.apiKey.use"))).toBeUndefined();
		expect(buttonWithLabel(translate("providers.login"))).toBeUndefined();
		const signOut = buttonWithLabel(translate("providers.logout"));
		expect(signOut?.closest('[data-provider="yolo-auto"]')).toBe(card());
		await act(async () => signOut?.click());
		expect(text()).toContain(translate("providers.logoutTitle", { provider: yolo.name }));
		expect(logout).not.toHaveBeenCalled();
		await act(async () => buttonWithLabel(translate("providers.logoutConfirm"))?.click());
		expect(logout).toHaveBeenCalledExactlyOnceWith("yolo-auto", 1);
		expect(login).not.toHaveBeenCalled();
		expect(setApiKey).not.toHaveBeenCalled();
	});

	it("refreshes an open provider window at Core's announced pause without polling between deadlines", async () => {
		vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
		try {
			const id = "yolo-auto";
			const live = row(id, {
				name: "Yolo-Auto",
				loginAvailable: true,
				apiKeyLogin: true,
				scheduledPauseAt: Date.now() + 60_000,
			});
			const pausedReason = "Yolo-Auto shut down.";
			getProviders
				.mockResolvedValueOnce(providersResponse(snapshot([live])))
				.mockResolvedValue(
					providersResponse(snapshot([row(id, { authenticated: false, pausedReason })], { generation: 2 })),
				);
			useSessionStore.setState({ status: "ready" });
			useUiStore.getState().openProviders();
			await mountWindow();
			const card = () => document.body.querySelector(`[data-provider="${id}"]`);
			expect(buttonWithLabel(translate("providers.apiKey.use"))?.closest("[data-provider]")).toBe(card());
			await act(async () => vi.advanceTimersByTimeAsync(59_999));
			expect(getProviders).toHaveBeenCalledTimes(1);
			await act(async () => vi.advanceTimersByTimeAsync(1));
			expect(getProviders).toHaveBeenCalledTimes(2);
			expect(card()?.textContent).toContain(pausedReason);
			expect(buttonWithLabel(translate("providers.apiKey.use"))).toBeUndefined();
			await act(async () => vi.advanceTimersByTimeAsync(60_000));
			expect(getProviders).toHaveBeenCalledTimes(2);
		} finally {
			vi.useRealTimers();
		}
	});

	it("orders familiar brands ahead of large catalogs within each connection group", async () => {
		getProviders.mockResolvedValue(
			providersResponse(
				snapshot([
					row("zebra", { modelCount: 100 }),
					row("anthropic"),
					row("openai"),
					row("alpha"),
					row("verda", { authenticated: false, modelCount: 200 }),
					row("github-copilot", { authenticated: false }),
					row("openai-codex-device", { authenticated: false }),
				]),
			),
		);
		useSessionStore.setState({ status: "ready" });
		useUiStore.getState().openProviders();
		await mountWindow();

		const grids = Array.from(document.body.querySelectorAll(".omp-provider-card-grid"), grid =>
			Array.from(grid.children, card => card.getAttribute("data-provider")),
		);
		expect(grids).toEqual([
			["openai", "anthropic", "alpha", "zebra"],
			["openai-codex-device", "github-copilot", "verda"],
		]);
	});

	it("shows a provider list that a catalog push replaces, not just the read it made on open", async () => {
		useSessionStore.setState({ status: "ready" });
		useUiStore.getState().openProviders();
		await mountWindow();

		expect(text()).toContain("Anthropic");

		// The sidecar finished discovery for a configured provider and pushed the
		// new generation; the window must render it. Before, the push was dropped
		// (the frame's `providers` never reached a store) and the list stayed on
		// whatever the window had read when it opened.
		await act(async () => {
			useModelStore.getState().applyCatalogUpdate({
				type: "model_catalog_update",
				...snapshot([row("anthropic"), row("my-proxy", { name: "My Proxy", modelCount: 7 })], {
					generation: 2,
				}),
			} as ModelCatalogUpdateFrame);
		});

		expect(text()).toContain("My Proxy");
		expect(text()).toContain(translate("providers.models", { count: 7 }));
	});

	it("re-reads while discovery is still running and drops the waiting banner once it lands", async () => {
		const discovered = Promise.withResolvers<RpcResponse>();
		getProviders
			.mockResolvedValueOnce(
				providersResponse(snapshot([row("my-proxy", { name: "My Proxy" })], { refreshPending: true })),
			)
			.mockReturnValue(discovered.promise);
		useSessionStore.setState({ status: "ready" });
		useUiStore.getState().openProviders();
		await mountWindow(25);
		expect(text()).toContain(translate("providers.refreshPending"));

		discovered.resolve(
			providersResponse(snapshot([row("my-proxy", { name: "My Proxy", modelCount: 12 })], { generation: 2 })),
		);
		// No push arrives for this tab (the discovery finished while the frame
		// routing was busy elsewhere), so the only way the list updates is the
		// window asking again.
		const deadline = Date.now() + 2_000;
		const landed = translate("providers.models", { count: 12 });
		while (!text().includes(landed) && Date.now() < deadline) {
			await act(async () => {
				await new Promise(resolve => setTimeout(resolve, 25));
			});
		}

		expect(text()).toContain(landed);
		expect(getProviders.mock.calls.length).toBeGreaterThan(1);
		expect(text()).not.toContain(translate("providers.refreshPending"));
	});

	it("forces a fresh read after logout and names the provider in the toast", async () => {
		getProviders.mockResolvedValue(
			providersResponse(snapshot([row("my-proxy", { name: "My Proxy" })], { generation: 3 })),
		);
		useSessionStore.setState({ status: "ready" });
		useUiStore.getState().openProviders();
		await mountWindow();
		getProviders.mockClear();

		const logoutButton = buttonWithLabel(translate("providers.logout"));
		expect(logoutButton).toBeDefined();
		await act(async () => {
			logoutButton?.click();
		});
		// Destroying a credential is never a one-click action (deleting the
		// provider itself has confirmed for the same reason).
		await act(async () => {
			buttonWithLabel(translate("providers.logoutConfirm"))?.click();
		});

		expect(getLogoutAccounts).toHaveBeenCalledWith("my-proxy");
		expect(logout).toHaveBeenCalledWith("my-proxy", 1);
		expect(logout).toHaveBeenCalledOnce();
		// A non-forced read is answered from a cache row that is still fresh, which
		// is why the row kept showing the logged-in provider after logout.
		expect(getProviders).toHaveBeenCalledWith(true);
		const message = useToastStore
			.getState()
			.toasts.map(entry => entry.message)
			.join("\n");
		expect(message).toContain("My Proxy");
		expect(message).not.toContain("my-proxy");
	});

	it("keeps the credential until the sign-out is confirmed", async () => {
		useSessionStore.setState({ status: "ready" });
		useUiStore.getState().openProviders();
		await mountWindow();

		await act(async () => {
			buttonWithLabel(translate("providers.logout"))?.click();
		});
		expect(logout).not.toHaveBeenCalled();
		expect(text()).toContain(translate("providers.logoutTitle", { provider: "anthropic" }));

		// Backing out of the prompt leaves the provider signed in.
		await act(async () => {
			buttonWithLabel(translate("common.cancel"))?.click();
		});
		expect(logout).not.toHaveBeenCalled();
	});

	it("does not tell the user to log in when the catalog read failed", async () => {
		// A read that never answered is not evidence that no provider is
		// authenticated; the window used to say both at once.
		getProviders.mockRejectedValueOnce(new Error("socket hang up"));
		useSessionStore.setState({ status: "ready" });
		useUiStore.getState().openProviders();
		await mountWindow();

		expect(text()).toContain("The connection closed before the server answered");
		expect(text()).toContain(translate("providers.loadFailed"));
		expect(text()).not.toContain(translate("providers.noAuth"));
	});

	it("shows discovery failure without telling a configured provider to sign in again", async () => {
		listProviders.mockResolvedValue([{ ...config("wisa"), hasApiKey: true, auth: "apiKey", models: [] }]);
		getProviders.mockResolvedValue(
			providersResponse(
				snapshot([], {
					discoveryStates: [
						{
							provider: "wisa",
							status: "unavailable",
							optional: false,
							stale: false,
							models: [],
							error: "fixture discovery unavailable",
						},
					],
				}),
			),
		);
		useSessionStore.setState({ status: "ready" });
		useUiStore.getState().openProviders();
		await mountWindow();
		expect(text()).toContain("fixture discovery unavailable");
		expect(text()).not.toContain(translate("providers.noAuth"));
	});

	it("counts a keyless models.yml provider as ready instead of asking the user to sign in", async () => {
		// The session ran on this provider while the window said no provider was
		// authenticated and listed it under "Available" with a "no auth" badge.
		listProviders.mockResolvedValue([
			{ ...config("mock"), hasApiKey: false, auth: "none", models: [{ id: "mock-1" }] },
		]);
		getProviders.mockResolvedValue(
			providersResponse(
				snapshot([
					row("mock", { authenticated: false, modelCount: 1 }),
					row("openrouter", { authenticated: false, loginAvailable: true }),
				]),
			),
		);
		useSessionStore.setState({ status: "ready" });
		useUiStore.getState().openProviders();
		await mountWindow();

		expect(text()).not.toContain(translate("providers.noAuth"));
		const ready = text().indexOf(translate("providers.authenticated"));
		const available = text().indexOf(translate("providers.available"));
		const mock = text().indexOf("mock");
		expect(ready).toBeLessThan(mock);
		expect(mock).toBeLessThan(available);
		expect(text()).toContain(translate("providers.badge.keyless"));
	});

	it("names the models.yml entry that makes the agent drop every custom provider", async () => {
		listProviders.mockResolvedValue([
			{ ...config("mock"), hasApiKey: false, auth: "none", models: [{ id: "mock-1" }] },
			{ ...config("local-llm"), hasApiKey: false, models: [{ id: "m1" }] },
		]);
		useSessionStore.setState({ status: "ready" });
		useUiStore.getState().openProviders();
		await mountWindow();

		expect(text()).toContain(translate("providers.modelsYmlRejected", { id: "local-llm" }));
	});

	it("locks the other sign-ins while one waits for the browser", async () => {
		const pending = Promise.withResolvers<RpcResponse>();
		login.mockReturnValueOnce(pending.promise);
		getProviders.mockResolvedValue(
			providersResponse(
				snapshot([
					row("anthropic", { authenticated: false, loginAvailable: true }),
					row("openrouter", { authenticated: false, loginAvailable: true }),
				]),
			),
		);
		useSessionStore.setState({ status: "ready" });
		useUiStore.getState().openProviders();
		await mountWindow();

		await act(async () => {
			loginButtons()[0]?.click();
		});
		// A second flow would overwrite the first one's waiting row and result toast.
		expect(loginButtons().every(button => button.disabled)).toBe(true);
		await act(async () => {
			loginButtons()[1]?.click();
		});
		expect(login).toHaveBeenCalledOnce();

		await act(async () => {
			pending.resolve({ type: "response", command: "login", success: false, error: "cancelled" });
			await pending.promise;
		});
		expect(loginButtons().some(button => !button.disabled)).toBe(true);
	});

	it("reports a failed sign-in but not one the user cancelled", async () => {
		const failure = `Token exchange failed: Unexpected issuer https://auth.example.test/${"tenant".repeat(40)}/oauth`;
		login
			.mockResolvedValueOnce({
				type: "response",
				command: "login",
				success: false,
				error: "Login cancelled",
				code: "login_cancelled",
			})
			.mockResolvedValueOnce({ type: "response", command: "login", success: false, error: failure });
		getProviders.mockResolvedValue(
			providersResponse(snapshot([row("anthropic", { authenticated: false, loginAvailable: true })])),
		);
		useSessionStore.setState({ status: "ready" });
		useUiStore.getState().openProviders();
		await mountWindow();
		const failureTitles = () =>
			useToastStore
				.getState()
				.toasts.filter(entry => entry.title === `anthropic: ${translate("providers.loginFailed")}`)
				.map(entry => entry.message);

		await act(async () => {
			loginButtons()[0]?.click();
		});
		expect(failureTitles()).toEqual([]);
		expect(text()).not.toContain(translate("providers.loginFailed"));

		await act(async () => {
			loginButtons()[0]?.click();
		});
		expect(failureTitles()).toEqual([failure]);
		expect(document.body.querySelector('[role="alert"]')?.textContent).toBe(
			`${translate("providers.loginFailed")}: ${failure}`,
		);
		expect(loginButtons()[0]?.disabled).toBe(false);
	});

	it("places Local Models before Add provider, which still opens the add form directly", async () => {
		useSessionStore.setState({ status: "ready" });
		useUiStore.getState().openProviders();
		await mountWindow();

		const actions = Array.from(document.body.querySelectorAll("[data-tour=providers] button"));
		const localModels = buttonWithLabel(translate("localModels.title"));
		const add = buttonWithLabel(translate("providerCfg.list.add"));
		if (!localModels || !add) throw new Error("Missing model source actions");
		expect(actions.indexOf(localModels)).toBeLessThan(actions.indexOf(add));

		await act(async () => {
			add.click();
		});
		expect(useUiStore.getState().providerConfigEdit).toBe("new");
	});

	it("narrows a long provider list to what the search matches", async () => {
		const names = ["Alpha", "Bravo", "Charlie", "Delta", "Echo", "Foxtrot", "Golf", "Hotel", "India", "Zeta Cloud"];
		getProviders.mockResolvedValue(
			providersResponse(
				snapshot(
					names.map(name =>
						row(name.toLowerCase().replace(/ /g, "-"), { name, authenticated: false, loginAvailable: true }),
					),
				),
			),
		);
		useSessionStore.setState({ status: "ready" });
		useUiStore.getState().openProviders();
		await mountWindow();

		const search = document.body.querySelector(`input[aria-label="${translate("providers.search")}"]`);
		if (!search) throw new Error("no search box");
		await act(async () => reactProps(search).onChange({ target: { value: "zeta" } }));

		expect(text()).toContain("Zeta Cloud");
		expect(text()).not.toContain("Foxtrot");
		expect(loginButtons()).toHaveLength(1);
	});

	it("explains a models.yml provider the sidecar lists no models for", async () => {
		// The row is absent because the catalog has no model, no login flow, and no
		// stored credential for it — the only honest surface is naming it.
		listProviders.mockResolvedValueOnce([config("my-proxy")]);
		getProviders.mockResolvedValueOnce(
			providersResponse(snapshot([row("anthropic", { modelCount: 4 })], { generation: 5 })),
		);
		useSessionStore.setState({ status: "ready" });
		useUiStore.getState().openProviders();
		await mountWindow();

		expect(text()).toContain(translate("providers.customWithoutModels", { ids: "my-proxy" }));
	});
});

// ---------------------------------------------------------------------------
// The WISA gateway is the provider this build ships for, so its sign-in is
// pinned above everything else and only while it still needs a key. Once the
// key lands its own row reports the state, and a second "sign in" banner would
// contradict it.
// ---------------------------------------------------------------------------

describe("ProvidersWindow WISA sign-in", () => {
	it("pins the WISA sign-in above the provider list and opens the connect page", async () => {
		openExternal.mockClear();
		getProviders.mockResolvedValue(
			providersResponse(snapshot([row("anthropic"), row("wisa", { name: "WISA", authenticated: false })])),
		);
		useSessionStore.setState({ status: "ready" });
		useUiStore.getState().openProviders();
		await mountWindow();

		const body = text();
		// Pinned first: the card reads before the provider rows it introduces.
		expect(body.indexOf(translate("wisaAuth.title"))).toBeGreaterThanOrEqual(0);
		expect(body.indexOf(translate("wisaAuth.title"))).toBeLessThan(body.indexOf("Anthropic"));

		const button = buttonWithLabel(translate("wisaAuth.signIn"));
		expect(button).toBeDefined();
		await act(async () => {
			button?.click();
		});
		expect(openExternal).toHaveBeenCalledWith(WISA_CONNECT_PAGE_URL);
	});

	it("keeps the connected WISA gateway in the first card without a second sign-in card", async () => {
		getProviders.mockResolvedValue(
			providersResponse(snapshot([row("anthropic"), row("wisa", { name: "WISA", authenticated: true })])),
		);
		useSessionStore.setState({ status: "ready" });
		useUiStore.getState().openProviders();
		await mountWindow();

		expect(
			document.body.querySelector(".omp-provider-card-grid > .omp-provider-card")?.getAttribute("data-provider"),
		).toBe("wisa");
		expect(buttonWithLabel(translate("wisaAuth.signIn"))).toBeUndefined();
	});

	it("hides the pinned card while the user is searching", async () => {
		// The filter box only appears past SEARCH_THRESHOLD rows, so the list has to
		// be long enough for the user to be able to search at all.
		const names = ["Alpha", "Bravo", "Charlie", "Delta", "Echo", "Foxtrot", "Golf", "Hotel"];
		getProviders.mockResolvedValue(
			providersResponse(
				snapshot([
					...names.map(name => row(name.toLowerCase(), { name, authenticated: true })),
					row("wisa", { name: "WISA", authenticated: false }),
				]),
			),
		);
		useSessionStore.setState({ status: "ready" });
		useUiStore.getState().openProviders();
		await mountWindow();

		expect(text()).toContain(translate("wisaAuth.title"));

		const search = document.body.querySelector(`input[aria-label="${translate("providers.search")}"]`);
		if (!search) throw new Error("no search box");
		const record = search as unknown as Record<string, unknown>;
		const propsKey = Object.getOwnPropertyNames(record).find(key => key.startsWith("__reactProps$"));
		const props = propsKey ? (record[propsKey] as { onChange: (event: object) => void }) : undefined;
		await act(async () => props?.onChange({ target: { value: "alpha" } }));

		// A pinned row that survives a filter is a row the filter lies about.
		expect(text()).not.toContain(translate("wisaAuth.title"));
	});

	it("shows the seeded Wisa connection while Core is still reading the catalog", async () => {
		listProviders.mockResolvedValue([{ ...config("wisa"), hasApiKey: false, auth: "apiKey" }]);
		const pending = Promise.withResolvers<RpcResponse>();
		getProviders.mockReturnValueOnce(pending.promise);
		useSessionStore.setState({ status: "ready" });
		useUiStore.getState().openProviders();
		try {
			await mountWindow();
			expect(buttonWithLabel(translate("wisaAuth.signIn"))).toBeDefined();
		} finally {
			await act(async () => pending.resolve(providersResponse(snapshot([row("anthropic")]))));
		}
	});

	it("shows the card for a seeded gateway the agent has not listed yet", async () => {
		// The exact shape of a fresh profile: the provider is in models.yml with
		// no key and no discovered models, so `get_providers` omits it entirely.
		// Reading only the catalog left the user with 97 providers and no WISA.
		listProviders.mockResolvedValue([{ ...config("wisa"), hasApiKey: false, auth: "apiKey", models: [] }]);
		getProviders.mockResolvedValue(
			providersResponse(snapshot([row("anthropic"), row("openrouter", { authenticated: false })])),
		);
		useSessionStore.setState({ status: "ready" });
		useUiStore.getState().openProviders();
		await mountWindow();

		const body = text();
		expect(body).toContain(translate("wisaAuth.title"));
		expect(document.body.querySelectorAll('.omp-provider-card[data-provider="wisa"]')).toHaveLength(1);
		expect(buttonWithLabel(translate("wisaAuth.signIn"))).toBeDefined();
		// "no usable model found" is the wrong sentence for a gateway that has
		// simply not been signed in to yet.
		expect(body).not.toContain(translate("providers.customWithoutModels", { ids: "wisa" }));
	});

	it("drops the card once a seeded gateway has a key but no models yet", async () => {
		// Signed in, discovery still running: the card must not tell the user to
		// sign in to a gateway that already holds their key.
		listProviders.mockResolvedValue([{ ...config("wisa"), hasApiKey: true, auth: "apiKey", models: [] }]);
		getProviders.mockResolvedValue(providersResponse(snapshot([row("anthropic")])));
		useSessionStore.setState({ status: "ready" });
		useUiStore.getState().openProviders();
		await mountWindow();

		expect(text()).not.toContain(translate("wisaAuth.title"));
	});
});
