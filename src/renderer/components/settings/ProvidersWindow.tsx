import { useTabRpc } from "../../lib/tab-rpc";
/**
 * Providers window: lists all configured providers with auth status,
 * login/logout for OAuth providers, model counts, and base URL overrides.
 * Login triggers the existing extension_ui open_url flow via rpc.login().
 */

import { Edit, ExternalLink, Globe, KeyRound, LogIn, LogOut, Monitor, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { customProviderNeedsApiKey } from "../../../shared/custom-provider";
import type { CustomProviderView } from "../../../shared/ipc-types";
import { DEFAULT_LOCAL_MODEL_SEARCH } from "../../../shared/local-models";
import type { LogoutAccount, ProviderDiscoveryState, ProviderInfo, ProvidersResult } from "../../../shared/rpc-types";
import { WISA_CONNECT_PAGE_URL, WISA_PROVIDER_ID } from "../../../shared/wisa";
import { useProviderCredentials } from "../../hooks/use-provider-credentials";
import { describeError, describeProviderError } from "../../lib/errors";
import { useT } from "../../lib/i18n";
import { prepareWisaProviderConnection } from "../../lib/model-preference";
import { providerLabel } from "../../lib/provider-brand";
import { useModelStore } from "../../stores/model";
import { useSessionStore } from "../../stores/session";
import { toast } from "../../stores/toast";
import { useUiStore } from "../../stores/ui";
import { Badge, Button, ConfirmDialog, Input, LongTaskStatus, Modal, Spinner } from "../common";
import { ApiKeyDialog } from "./ApiKeyDialog";
import { LocalModelsPage } from "./LocalModelsPage";
import { ProviderLogo } from "./providers/ProviderLogo";

/** Lists past this length get a filter box: the bundled catalog alone is ~80 rows. */
const SEARCH_THRESHOLD = 8;

// Editorial order by brand recognition; never infer popularity from model counts or authentication.
const PROVIDER_RECOGNITION_RANK: Readonly<Partial<Record<string, number>>> = Object.fromEntries(
	[
		WISA_PROVIDER_ID,
		"openai",
		"openai-codex",
		"openai-codex-device",
		"anthropic",
		"anthropic-long-lived",
		"google",
		"google-gemini-cli",
		"google-antigravity",
		"antigravity-cli",
		"google-vertex",
		"github-copilot",
		"deepseek",
		"apple",
		"azure",
		"amazon-bedrock",
		"bedrock-mantle",
		"meta",
		"muse-code",
		"xai",
		"xai-oauth",
		"nvidia",
		"openrouter",
		"mistral",
		"cursor",
		"perplexity",
		"ollama",
		"ollama-cloud",
		"huggingface",
		"qwen-portal",
		"alibaba-coding-plan",
		"alibaba-token-plan",
		"kimi-code-global",
		"kimi-code",
		"moonshot",
		"zai",
		"zai-coding-plan",
		"zhipu-coding-plan",
		"cloudflare-workers-ai",
		"cloudflare-ai-gateway",
		"gitlab-duo-agent",
		"gitlab-duo",
	].map((id, rank) => [id, rank]),
);
const PROVIDER_NAMES = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/** models.yml entries that declare `auth: none`: usable with no credential at all. */
function keylessProviderIds(customConfigs: CustomProviderView[]): Set<string> {
	return new Set(customConfigs.filter(config => !config.builtin && config.auth === "none").map(config => config.id));
}

function displayProviderName(provider: ProviderInfo): string {
	if (provider.name && provider.name !== provider.id) return provider.name;
	return provider.id === "apple" ? "Apple" : providerLabel(provider.id);
}

function providerRecognitionRank(id: string): number {
	return Object.hasOwn(PROVIDER_RECOGNITION_RANK, id)
		? (PROVIDER_RECOGNITION_RANK[id] ?? Number.MAX_SAFE_INTEGER)
		: Number.MAX_SAFE_INTEGER;
}

function compareProviderRecognition(a: ProviderInfo, b: ProviderInfo): number {
	return (
		providerRecognitionRank(a.id) - providerRecognitionRank(b.id) ||
		PROVIDER_NAMES.compare(displayProviderName(a), displayProviderName(b))
	);
}

function AuthBadge({ provider, keyless, t }: { provider: ProviderInfo; keyless: boolean; t: (k: string) => string }) {
	if (!provider.authenticated) {
		if (keyless) return <Badge variant="info">{t("providers.badge.keyless")}</Badge>;
		// The row's Login button already says it; a badge on every catalog row is noise.
		if (provider.loginAvailable) return null;
		return <Badge variant="muted">{t("providers.badge.noAuth")}</Badge>;
	}
	if (provider.authKind === "oauth")
		return (
			<Badge variant="success" dot>
				{t("providers.badge.oauth")}
			</Badge>
		);
	if (provider.authKind === "env") return <Badge variant="info">{t("providers.badge.env")}</Badge>;
	return (
		<Badge variant="success" dot>
			{t("providers.badge.apikey")}
		</Badge>
	);
}

type ProviderEditAction = { kind: "login" } | { kind: "config"; provider: CustomProviderView } | null;

/**
 * Resolve the provider's editable resource: registered credential flow first,
 * then a user-owned models.yml entry. Catalog-only providers are read-only.
 */
export function resolveProviderEditAction(
	provider: ProviderInfo,
	customConfigs: CustomProviderView[],
): ProviderEditAction {
	if (!provider.pausedReason && provider.loginAvailable) return { kind: "login" };
	const config = customConfigs.find(candidate => candidate.id === provider.id);
	return config && !config.builtin ? { kind: "config", provider: config } : null;
}

/** Only user-required discovery failures should become settings errors. */
/**
 * Discovery failures worth surfacing: only providers the user has signed in to
 * or configured. A fresh install probes every bundled catalog, and a refresh
 * failure for a provider nobody uses is noise, not a problem to fix.
 */
export function providerDiscoveryErrors(
	states: readonly ProviderDiscoveryState[],
	fallbackMessage: string,
	inUse: ReadonlySet<string>,
): string[] {
	return states
		.filter(state => state.status === "unavailable" && !state.optional && inUse.has(state.provider))
		.map(state => `${state.provider}: ${describeProviderError(state.error ?? fallbackMessage)}`);
}

function ProviderDeleteButton({ onClick, disabled }: { onClick: () => void; disabled: boolean }) {
	const t = useT();
	return (
		<Button disabled={disabled} icon={<Trash2 aria-hidden size={12} />} onClick={onClick} size="sm" variant="ghost">
			{t("providerCfg.list.delete")}
		</Button>
	);
}

export function ProviderRow({
	provider,
	customConfigs,
	onLogin,
	onApiKey,
	onLogout,
	onEdit,
	onDelete,
	busy,
	signInStartedAt,
	loginError,
	sidecarReady = true,
	t,
}: {
	provider: ProviderInfo;
	customConfigs: CustomProviderView[];
	onLogin: (id: string) => void;
	onApiKey: (id: string) => void;
	onLogout?: (id: string) => void;
	onEdit?: (id: string) => void;
	onDelete?: (id: string) => void;
	busy: boolean;
	/** When this row's login started; set while the user signs in in the browser. */
	signInStartedAt?: number;
	loginError?: string;
	sidecarReady?: boolean;
	t: (k: string, p?: Record<string, string | number>) => string;
}) {
	const editAction = resolveProviderEditAction(provider, customConfigs);
	const customConfig = customConfigs.find(config => config.id === provider.id && !config.builtin);
	// A catalog endpoint says nothing until the provider is in use.
	const baseUrl = provider.authenticated || customConfig ? provider.baseUrl : undefined;
	const showEdit = editAction?.kind === "config" || (editAction?.kind === "login" && provider.authenticated);
	// A key written in models.yml is reinstalled by every catalog reload, so
	// signing out clears a credential the provider never used: the row would stay
	// authenticated and the button would look broken. Editing the entry is the
	// action that actually removes it.
	const showLogout = provider.pausedReason
		? provider.hasStoredCredentials
		: provider.authenticated && !customConfigs.some(config => config.id === provider.id && config.hasApiKey);
	return (
		<div
			className="omp-list-row omp-provider-card flex items-center gap-3 rounded-lg border border-(--omp-border-muted) px-3 py-2.5"
			data-provider={provider.id}
			data-featured={provider.id === WISA_PROVIDER_ID ? "wisa" : undefined}
			data-ready={provider.authenticated && !provider.pausedReason ? "true" : undefined}
		>
			<span aria-hidden className="omp-provider-card-watermark">
				<ProviderLogo id={provider.id} custom={!!customConfig} />
			</span>
			<div className="flex min-w-0 flex-1 flex-col gap-0.5">
				<div className="flex flex-wrap items-center gap-2">
					<ProviderLogo id={provider.id} custom={!!customConfig} />
					<span className="wrap-anywhere text-omp-lg font-semibold text-(--omp-text)">
						{customConfig ? provider.name || provider.id : displayProviderName(provider)}
					</span>
					{!provider.pausedReason && (
						<AuthBadge provider={provider} keyless={customConfig?.auth === "none"} t={t} />
					)}
					{(provider.disabled || provider.pausedReason) && (
						<Badge variant="warning">{t("providers.badge.disabled")}</Badge>
					)}
				</div>
				{provider.pausedReason && (
					<p className="wrap-anywhere text-omp-sm text-(--omp-dim)">{provider.pausedReason}</p>
				)}
				{(provider.account || provider.modelCount > 0 || baseUrl) && (
					<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-omp-sm text-(--omp-dim)">
						{provider.account && <span className="wrap-anywhere">{provider.account}</span>}
						{provider.modelCount > 0 && (
							<span className="tabular-nums">{t("providers.models", { count: provider.modelCount })}</span>
						)}
						{baseUrl && (
							<span className="flex min-w-0 items-start gap-1">
								<Globe aria-hidden size={10} className="mt-0.5 shrink-0" />
								<span className="wrap-anywhere">{baseUrl}</span>
							</span>
						)}
					</div>
				)}
				{signInStartedAt !== undefined && (
					<LongTaskStatus
						className="mt-1"
						label={t("providers.waitingSignIn")}
						slowHint={t("providers.waitingSignInHint")}
						startedAt={signInStartedAt}
					/>
				)}
				{loginError && (
					<div role="alert" className="mt-1 wrap-anywhere select-text text-omp-sm text-(--omp-error)">
						{t("providers.loginFailed")}: {loginError}
					</div>
				)}
			</div>
			<div className="omp-provider-card-actions flex shrink-0 flex-wrap items-center gap-1.5">
				{showEdit && editAction && onEdit && (
					<Button
						size="sm"
						variant="ghost"
						icon={<Edit size={12} />}
						onClick={() => onEdit(provider.id)}
						aria-label={
							editAction.kind === "login"
								? t("providers.updateCredentials", { provider: provider.name })
								: t("providers.edit")
						}
						disabled={busy || (editAction.kind === "login" && !sidecarReady)}
						title={!sidecarReady && editAction.kind === "login" ? t("providers.notConnected") : undefined}
					/>
				)}
				{/* Login: any unauthenticated provider with a registered credential flow. */}
				{!provider.pausedReason && provider.loginAvailable && !provider.authenticated && (
					<Button
						size="sm"
						variant="primary"
						icon={<LogIn size={12} />}
						loading={signInStartedAt !== undefined}
						disabled={busy || !sidecarReady}
						onClick={() => onLogin(provider.id)}
						title={!sidecarReady ? t("providers.notConnected") : undefined}
					>
						{t("providers.login")}
					</Button>
				)}
				{!provider.pausedReason && provider.apiKeyLogin && (
					<Button
						size="sm"
						variant="ghost"
						icon={<KeyRound size={12} />}
						disabled={busy || !sidecarReady}
						onClick={() => onApiKey(provider.id)}
						title={!sidecarReady ? t("providers.notConnected") : undefined}
					>
						{t("providers.apiKey.use")}
					</Button>
				)}
				{showLogout && onLogout && (
					<Button
						size="sm"
						variant="ghost"
						icon={<LogOut size={12} />}
						disabled={busy || !sidecarReady}
						onClick={() => onLogout(provider.id)}
						title={!sidecarReady ? t("providers.notConnected") : undefined}
					>
						{t("providers.logout")}
					</Button>
				)}
				{customConfig && onDelete && (
					<ProviderDeleteButton disabled={busy} onClick={() => onDelete(customConfig.id)} />
				)}
			</div>
		</div>
	);
}

export function ProvidersWindow({ pollMs = 2_500 }: { pollMs?: number }) {
	const tabRpc = useTabRpc();
	const t = useT();
	const open = useUiStore(s => s.providersOpen);
	const close = useUiStore(s => s.closeProviders);
	const openProviders = useUiStore(s => s.openProviders);
	const openLocalModels = useUiStore(s => s.openLocalModels);
	const openProviderConfig = useUiStore(s => s.openProviderConfig);
	const providerConfigOpen = useUiStore(s => s.providerConfigOpen);
	const sidecarReady = useSessionStore(s => s.status) === "ready";
	const catalogProviders = useModelStore(s => s.providers);
	const activeModel = useModelStore(s => s.model);
	// Core's provider RPC also enumerates stored credentials. These are reserved
	// IDs for MCP OAuth (legacy and URL/profile scoped), not model providers.
	const providers = useMemo(
		() => catalogProviders.filter(({ id }) => !id.startsWith("mcp_oauth:") && !id.startsWith("mcp_oauth_")),
		[catalogProviders],
	);
	const discoveryStates = useModelStore(s => s.discoveryStates);
	const refreshPending = useModelStore(s => s.catalogRefreshPending);
	const refreshProviders = useModelStore(s => s.refreshProviders);
	const [customConfigs, setCustomConfigs] = useState<CustomProviderView[]>([]);
	const [configError, setConfigError] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);
	const [localBusyProvider, setLocalBusyProvider] = useState<string | null>(null);
	const [pendingLogout, setPendingLogout] = useState<{ id: string; name: string } | null>(null);
	const [pendingDelete, setPendingDelete] = useState<string | null>(null);
	const [query, setQuery] = useState("");
	const localModelsOpen = useUiStore(s => s.localModelsOpen);
	const requestVersion = useRef(0);

	// The provider list is catalog state, not window state: a `get_providers` read
	// and a tab-routed `model_catalog_update` push describe the same catalog
	// generation, so only the store's guard may decide which one wins. What stays
	// here is what no read carries — the editable models.yml entries — plus this
	// window's own transient flags.
	const load = useCallback(
		async (forceRefresh = false): Promise<ProvidersResult | undefined> => {
			const version = ++requestVersion.current;
			setLoading(true);
			setError(null);
			// Local entries are already available even if Core is still discovering
			// models. The Wisa connection card must not wait on that network work.
			const configs = window.omp.models.listProviders().then(
				entries => {
					if (version !== requestVersion.current) return;
					setCustomConfigs(entries);
					setConfigError(null);
				},
				cause => {
					if (version === requestVersion.current) {
						setConfigError(t("providers.configFailed", { details: describeError(cause) }));
					}
				},
			);
			try {
				if (!sidecarReady) {
					setError(t("providers.notConnected"));
					return undefined;
				}
				const snapshot = await refreshProviders(forceRefresh);
				return version === requestVersion.current ? snapshot : undefined;
			} catch (cause) {
				if (version === requestVersion.current) setError(describeError(cause));
				return undefined;
			} finally {
				await configs;
				if (version === requestVersion.current) setLoading(false);
			}
		},
		[refreshProviders, sidecarReady, t],
	);

	const {
		busyProvider: credentialBusyProvider,
		signIn,
		loginError,
		handleLogin,
		handleSaveApiKey,
	} = useProviderCredentials({
		rpc: tabRpc,
		providers,
		reload: () => load(true),
	});
	const busyProvider = credentialBusyProvider ?? localBusyProvider;

	// Invalidate the previous read and start its replacement together. A tab RPC
	// change can leave the store's refresh function and readiness unchanged.
	// biome-ignore lint/correctness/useExhaustiveDependencies: tabRpc identifies the active session for this read.
	useEffect(() => {
		setLoading(false);
		setError(null);
		// Reload after the independent provider config overlay closes.
		if (open && !localModelsOpen && !providerConfigOpen) void load();
		return () => {
			requestVersion.current++;
		};
	}, [tabRpc, open, localModelsOpen, providerConfigOpen, load]);

	useEffect(() => {
		if (open && !localModelsOpen) void window.omp.localModels.search(DEFAULT_LOCAL_MODEL_SEARCH).catch(() => {});
	}, [open, localModelsOpen]);

	useEffect(() => {
		// `refreshPending` means the sidecar gave up waiting on discovery for this
		// read. Nothing pushes the answer into a settings window, so keep asking —
		// each poll is a cheap cache-aware read that reports the flag back.
		if (!open || localModelsOpen || !refreshPending) return;
		const timer = setInterval(() => {
			void load();
		}, pollMs);
		return () => clearInterval(timer);
	}, [open, localModelsOpen, refreshPending, load, pollMs]);

	const nextPause = providers.reduce(
		(next, provider) => Math.min(next, provider.scheduledPauseAt ?? Infinity),
		Infinity,
	);
	useEffect(() => {
		if (!open || localModelsOpen || providerConfigOpen || !sidecarReady || nextPause === Infinity) return;
		let timer: ReturnType<typeof setTimeout>;
		const recheck = () => {
			const remaining = nextPause - Date.now();
			if (remaining <= 0) void load();
			else timer = setTimeout(recheck, Math.min(remaining, 2_147_483_647));
		};
		timer = setTimeout(recheck, Math.min(Math.max(0, nextPause - Date.now()), 2_147_483_647));
		return () => clearTimeout(timer);
	}, [open, localModelsOpen, providerConfigOpen, sidecarReady, nextPause, load]);

	const [apiKeyFor, setApiKeyFor] = useState<string | null>(null);

	const handleLogout = async (providerId: string) => {
		setPendingLogout(null);
		const name = providers.find(p => p.id === providerId)?.name ?? providerId;
		setLocalBusyProvider(providerId);
		try {
			// Upstream logout is credential-scoped: sign out every stored
			// credential for the provider to preserve the row's "log out"
			// semantics.
			const accountsRes = await tabRpc.getLogoutAccounts(providerId);
			if (!accountsRes.success) {
				toast({ variant: "error", title: t("providers.logoutFailed"), message: accountsRes.error });
				return;
			}
			const accounts = (accountsRes.data as { accounts?: LogoutAccount[] } | undefined)?.accounts ?? [];
			for (const account of accounts) {
				const res = await tabRpc.logout(providerId, account.credentialId);
				if (!res.success) {
					toast({ variant: "error", title: t("providers.logoutFailed"), message: res.error });
					return;
				}
			}
			// Non-forced is answered from a cache row that is still fresh, which is
			// how a signed-out provider used to keep showing as authenticated.
			const fresh = await load(true);
			toast({ variant: "success", message: t("providers.logoutSuccess", { provider: name }) });
			if (fresh?.providers.some(provider => provider.id === providerId && provider.authenticated)) {
				toast({ variant: "warning", message: t("providers.logoutKept", { provider: name }) });
			}
		} catch (cause) {
			toast({ variant: "error", title: t("providers.logoutFailed"), message: String(cause) });
		} finally {
			setLocalBusyProvider(null);
		}
	};

	const requestLogout = (providerId: string) => {
		// Signing out destroys a credential that only an interactive re-login can
		// restore, so the row asks first — the same distance deleting the whole
		// provider already has.
		const provider = providers.find(candidate => candidate.id === providerId);
		setPendingLogout({ id: providerId, name: provider?.name ?? providerId });
	};

	const confirmDelete = async (id: string) => {
		setLocalBusyProvider(id);
		try {
			await window.omp.models.deleteProvider(id);
			setPendingDelete(null);
			toast({ variant: "success", message: t("providerCfg.toast.deleted", { id }) });
			await load(true);
		} catch (cause) {
			toast({ variant: "error", title: t("providerCfg.toast.deleteFailed"), message: describeError(cause) });
		} finally {
			setLocalBusyProvider(null);
		}
	};

	const handleEdit = async (providerId: string) => {
		setLocalBusyProvider(providerId);
		try {
			const provider = providers.find(p => p.id === providerId);
			if (!provider) return;
			const action = resolveProviderEditAction(provider, customConfigs);
			if (!action) return;
			if (action.kind === "config") {
				openProviderConfig(action.provider);
				return;
			}
			await handleLogin(providerId);
		} catch (cause) {
			toast({ variant: "error", title: t("providers.editFailed"), message: String(cause) });
		} finally {
			setLocalBusyProvider(null);
		}
	};

	// "Ready" is what the model picker can use now: a stored credential, or a
	// models.yml entry that needs none. Listing a keyless local server under
	// "sign in" while the session runs on it contradicts the composer.
	const keyless = keylessProviderIds(customConfigs);
	const isReady = (provider: ProviderInfo) =>
		!provider.pausedReason && (provider.authenticated || keyless.has(provider.id));
	const needle = query.trim().toLowerCase();
	const matches = (provider: ProviderInfo) =>
		!needle ||
		provider.id.toLowerCase().includes(needle) ||
		provider.name.toLowerCase().includes(needle) ||
		displayProviderName(provider).toLowerCase().includes(needle);
	// Before connection, the seeded gateway may only exist in models.yml.
	// Keep its sign-in card visible even when Core has no models or credentials to list.
	const wisaProvider = providers.find(p => p.id === WISA_PROVIDER_ID);
	const wisaConfig = customConfigs.find(config => config.id === WISA_PROVIDER_ID && !config.builtin);
	const wisaNeedsKey =
		wisaProvider !== undefined
			? !wisaProvider.pausedReason && !isReady(wisaProvider)
			: wisaConfig !== undefined && !wisaConfig.hasApiKey;
	const showWisaConnect = wisaNeedsKey && (wisaProvider ? matches(wisaProvider) : WISA_PROVIDER_ID.includes(needle));
	const authenticated = providers.filter(p => isReady(p) && matches(p)).sort(compareProviderRecognition);
	const unauthenticated = providers
		.filter(p => !p.pausedReason && !(showWisaConnect && p === wisaProvider) && !isReady(p) && matches(p))
		.sort(compareProviderRecognition);
	const paused = providers.filter(p => p.pausedReason && matches(p)).sort(compareProviderRecognition);
	const readyCount = providers.filter(isReady).length;
	// The agent drops all of models.yml over one invalid entry, so every custom
	// provider vanishes at once. Name the entry; nothing else on screen can.
	const rejectedConfig = customConfigs.find(
		config =>
			!config.builtin &&
			customProviderNeedsApiKey({
				auth: config.auth,
				hasApiKey: config.hasApiKey,
				modelCount: config.models.length,
			}),
	);
	const providersInUse = new Set([
		...providers.filter(provider => provider.authenticated).map(provider => provider.id),
		...customConfigs.filter(config => !config.builtin).map(config => config.id),
	]);
	for (const provider of providers) {
		if (provider.pausedReason) providersInUse.delete(provider.id);
	}
	const discoveryErrors = providerDiscoveryErrors(
		discoveryStates,
		t("providers.discoveryUnavailable"),
		providersInUse,
	);
	// The gateway's absence from the rows above is already explained by the
	// sign-in card, and "no usable model found" is the wrong sentence for an
	// account that has simply not signed in yet.
	const unlistedConfigs = customConfigs.filter(
		config =>
			!config.builtin &&
			!(showWisaConnect && config.id === WISA_PROVIDER_ID) &&
			!providers.some(provider => provider.id === config.id),
	);
	const connectCard = showWisaConnect && (
		<div
			className="omp-list-row omp-provider-card gap-3 border"
			data-provider={WISA_PROVIDER_ID}
			data-featured="wisa"
		>
			<span aria-hidden className="omp-provider-card-watermark">
				<ProviderLogo id={WISA_PROVIDER_ID} />
			</span>
			<div className="flex items-center gap-2">
				<ProviderLogo id={WISA_PROVIDER_ID} />
				<span className="wrap-anywhere text-omp-lg font-semibold">{t("wisaAuth.title")}</span>
			</div>
			<div className="omp-provider-card-actions flex flex-wrap items-center gap-1.5">
				<Button
					size="sm"
					variant="primary"
					icon={<ExternalLink aria-hidden size={12} />}
					disabled={busyProvider !== null}
					onClick={() => {
						const cancel = prepareWisaProviderConnection();
						void window.omp.system.openExternal(WISA_CONNECT_PAGE_URL).catch(cause => {
							cancel();
							toast({ variant: "error", title: t("wisaAuth.title"), message: describeError(cause) });
						});
					}}
				>
					{t("wisaAuth.signIn")}
				</Button>
				{wisaConfig && (
					<ProviderDeleteButton disabled={busyProvider !== null} onClick={() => setPendingDelete(wisaConfig.id)} />
				)}
			</div>
		</div>
	);
	const renderProvider = (provider: ProviderInfo) => (
		<ProviderRow
			key={provider.id}
			provider={provider}
			customConfigs={customConfigs}
			onLogin={handleLogin}
			onApiKey={setApiKeyFor}
			onLogout={requestLogout}
			onEdit={handleEdit}
			onDelete={setPendingDelete}
			busy={busyProvider !== null}
			signInStartedAt={signIn?.providerId === provider.id ? signIn.startedAt : undefined}
			loginError={loginError?.providerId === provider.id ? loginError.message : undefined}
			sidecarReady={sidecarReady}
			t={t}
		/>
	);

	return (
		<>
			{apiKeyFor !== null && (
				<ApiKeyDialog
					onClose={() => setApiKeyFor(null)}
					onSave={apiKey => handleSaveApiKey(apiKeyFor, apiKey)}
					open
					providerName={providers.find(p => p.id === apiKeyFor)?.name ?? apiKeyFor}
				/>
			)}
			<Modal
				workspace
				open={open}
				onClose={close}
				title={t(localModelsOpen ? "localModels.title" : "providers.title")}
				bodyClassName={localModelsOpen ? "p-0" : undefined}
				size={localModelsOpen ? "full" : "lg"}
			>
				{localModelsOpen && <LocalModelsPage onBack={openProviders} onUsed={close} />}
				<div
					className="max-h-[70vh] flex-col gap-4 overflow-y-auto [&:not([hidden])]:flex"
					data-tour="providers"
					hidden={localModelsOpen}
				>
					<div className="flex flex-wrap items-center justify-between gap-2">
						<span className="omp-section-label">
							{t("providers.authenticated")}
							<span className="omp-section-count">{authenticated.length}</span>
						</span>
						<div className="flex flex-wrap items-center gap-1.5">
							<Button
								size="sm"
								variant="secondary"
								icon={<Monitor size={12} />}
								onClick={openLocalModels}
								disabled={busyProvider !== null}
							>
								{t("localModels.title")}
							</Button>
							<Button
								size="sm"
								variant="primary"
								icon={<Plus size={12} />}
								onClick={() => openProviderConfig("new")}
								disabled={busyProvider !== null}
							>
								{t("providerCfg.list.add")}
							</Button>
							<Button
								size="sm"
								variant="ghost"
								icon={<ExternalLink size={12} />}
								disabled={busyProvider !== null}
								onClick={() => {
									void window.omp.models.openConfig().catch(cause => {
										toast({ variant: "error", title: t("providers.editConfig"), message: String(cause) });
									});
								}}
							>
								{t("providers.editConfig")}
							</Button>
							<Button
								size="sm"
								variant="ghost"
								icon={<RefreshCw size={12} />}
								onClick={() => void load(true)}
								disabled={!sidecarReady || busyProvider !== null}
								loading={loading}
								title={!sidecarReady ? t("providers.notConnected") : t("providers.refresh")}
							>
								{t("providers.refresh")}
							</Button>
						</div>
					</div>

					{providers.length > SEARCH_THRESHOLD && (
						<Input
							type="search"
							value={query}
							onChange={event => setQuery(event.target.value)}
							placeholder={t("providers.search")}
							aria-label={t("providers.search")}
						/>
					)}

					{rejectedConfig && (
						<div
							role="alert"
							className="flex flex-wrap items-center gap-2 rounded-md bg-[var(--omp-tool-error-bg)] px-3 py-2 text-omp-md text-[var(--omp-error)]"
						>
							<span className="min-w-0 flex-1 wrap-anywhere">
								{t("providers.modelsYmlRejected", { id: rejectedConfig.id })}
							</span>
							<Button
								size="sm"
								variant="secondary"
								disabled={busyProvider !== null}
								onClick={() => openProviderConfig(rejectedConfig)}
							>
								{t("providers.fixProvider")}
							</Button>
						</div>
					)}

					{configError && (
						<div
							role="alert"
							className="wrap-anywhere rounded-md bg-[var(--omp-tool-error-bg)] px-3 py-2 text-omp-md text-[var(--omp-error)]"
						>
							{configError}
						</div>
					)}
					{/* Whether rows are on screen decides the claim: stale catalog, or nothing loaded. */}
					{error && (
						<div
							role="alert"
							className="wrap-anywhere rounded-md bg-[var(--omp-tool-error-bg)] px-3 py-2 text-omp-md text-[var(--omp-error)]"
						>
							<span className="font-semibold">
								{providers.length > 0 ? t("providers.stale") : t("providers.loadFailed")}
							</span>{" "}
							{error}
						</div>
					)}
					{discoveryErrors.length > 0 && (
						<div className="wrap-anywhere rounded-md border border-[var(--omp-warning)]/35 bg-[var(--omp-warning)]/10 px-3 py-2 text-omp-md text-[var(--omp-text-secondary)]">
							{t("providers.discoveryFailed", { details: discoveryErrors.join("; ") })}
						</div>
					)}
					{refreshPending && (
						<div
							className="flex items-center gap-2 rounded-md bg-[var(--omp-bg-tertiary)] px-3 py-2 text-omp-md text-[var(--omp-muted)]" // surface-ok: transient discovery status banner
						>
							<Spinner size="sm" />
							{t("providers.refreshPending")}
						</div>
					)}
					{loading && providers.length === 0 && (
						<div className="flex items-center justify-center py-8">
							<Spinner />
						</div>
					)}

					{!loading && !error && discoveryErrors.length === 0 && !refreshPending && readyCount === 0 && (
						<div className="omp-empty-hint rounded-md border border-[var(--omp-border-muted)] px-3 py-4 text-center text-omp-md text-[var(--omp-muted)]">
							{t("providers.noAuth")}
						</div>
					)}

					{authenticated.length > 0 && (
						<div className="omp-provider-card-grid">
							{connectCard}
							{authenticated.map(renderProvider)}
						</div>
					)}

					{(unauthenticated.length > 0 || (!authenticated.length && showWisaConnect)) && (
						<>
							<span className="omp-section-label">
								{t("providers.available")}
								<span className="omp-section-count">
									{unauthenticated.length + Number(!authenticated.length && showWisaConnect)}
								</span>
							</span>
							<div className="omp-provider-card-grid">
								{!authenticated.length && connectCard}
								{unauthenticated.map(renderProvider)}
							</div>
						</>
					)}

					{paused.length > 0 && (
						<>
							<span className="omp-section-label">
								{t("providers.paused")}
								<span className="omp-section-count">{paused.length}</span>
							</span>
							<div className="omp-provider-card-grid">{paused.map(renderProvider)}</div>
						</>
					)}

					{needle && !showWisaConnect && authenticated.length + unauthenticated.length + paused.length === 0 && (
						<div className="px-3 py-4 text-center text-omp-md text-[var(--omp-dim)]">
							{t("providers.noMatch", { query: query.trim() })}
						</div>
					)}

					<div className="omp-note rounded-md border border-[var(--omp-border-muted)] px-3 py-2.5">
						<div className="mb-1 text-omp-sm font-semibold text-[var(--omp-text)]">
							{t("providers.customTitle")}
						</div>
						<div className="text-omp-xs leading-[1.5] text-[var(--omp-muted)]">
							{t("providers.customHelp", {
								file: "~/.wisa/{studio,dev}/agent/models.yml",
								baseUrl: "baseUrl",
								apiKey: "apiKey",
								models: "models",
							})}
						</div>
						<div className="mt-1 text-omp-xs leading-[1.5] text-[var(--omp-dim)]">
							{t("providers.customRouteHint")}
						</div>
						{/* A provider the session lists no models for is absent from the rows above,
						which reads as "the add did nothing". Name it and say why. */}
						{!loading && providers.length > 0 && unlistedConfigs.length > 0 && !rejectedConfig && (
							<div className="mt-2 text-omp-xs leading-[1.5] text-[var(--omp-warning)]">
								{t("providers.customWithoutModels", {
									ids: unlistedConfigs.map(config => config.id).join(", "),
								})}
							</div>
						)}
					</div>
				</div>
			</Modal>
			<ConfirmDialog
				open={pendingLogout !== null}
				title={t("providers.logoutTitle", { provider: pendingLogout?.name ?? "" })}
				message={t("providers.logoutBody", { provider: pendingLogout?.name ?? "" })}
				warning={t("providers.logoutWarning")}
				confirmLabel={t("providers.logoutConfirm")}
				busy={pendingLogout !== null && busyProvider === pendingLogout.id}
				onCancel={() => setPendingLogout(null)}
				onConfirm={() => {
					if (pendingLogout) void handleLogout(pendingLogout.id);
				}}
			/>
			<ConfirmDialog
				open={pendingDelete !== null}
				title={t("providerCfg.delete.title")}
				message={t("providerCfg.delete.body", { id: pendingDelete ?? "" })}
				warning={
					pendingDelete && activeModel?.provider === pendingDelete
						? t("providerCfg.delete.inUse", { model: activeModel.name ?? activeModel.id })
						: undefined
				}
				confirmLabel={t("providerCfg.delete.confirm")}
				cancelLabel={t("providerCfg.delete.cancel")}
				busy={busyProvider !== null}
				onCancel={() => {
					if (!localBusyProvider) setPendingDelete(null);
				}}
				onConfirm={() => {
					if (pendingDelete) void confirmDelete(pendingDelete);
				}}
			/>
		</>
	);
}
