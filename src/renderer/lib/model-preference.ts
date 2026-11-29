/** Remember successful picker selections for future empty sessions. */
import type { ProviderInfo, RpcSessionState } from "../../shared/rpc-types";
import { applyModelInfo, hydrateTabSession } from "../hooks/session-hydration";
import type { ModelStore } from "../stores/model";
import type { SessionStore } from "../stores/session";
import {
	focusedSessionRuntime,
	onFocusedSessionRuntimeChange,
	onSessionRuntimeListChange,
	type SessionRuntime,
	sessionRuntime,
	sessionRuntimeStore,
} from "../stores/session-runtime-context";

const PREFS_KEY = "modelPicks";

/** Keep a bounded history in the existing preference format. */
const MAX_TRACKED = 24;

export interface ModelPick {
	provider: string;
	id: string;
	/** Retained for versions that read this preference by pick frequency. */
	count: number;
	/** Client clock of the most recent successful pick. */
	lastAt: number;
}

export type ModelPicks = Record<string, ModelPick>;

export function modelKey(provider: string, id: string): string {
	return `${provider}/${id}`;
}

/** Fold a successful selection into the history without evicting the latest pick. */
export function recordPick(picks: ModelPicks, provider: string, id: string, at: number): ModelPicks {
	const key = modelKey(provider, id);
	const previous = picks[key];
	const next: ModelPicks = {
		...picks,
		[key]: { provider, id, count: (previous?.count ?? 0) + 1, lastAt: at },
	};
	const keys = Object.keys(next);
	if (keys.length <= MAX_TRACKED) return next;
	// Retain the newest picks, not the models that were popular in the past.
	const keep = keys
		.sort((a, b) => {
			const left = next[a] as ModelPick;
			const right = next[b] as ModelPick;
			return right.lastAt - left.lastAt;
		})
		.slice(0, MAX_TRACKED);
	return Object.fromEntries(keep.map(key => [key, next[key] as ModelPick]));
}

function latestPick(picks: ModelPicks): ModelPick | undefined {
	let latest: ModelPick | undefined;
	for (const pick of Object.values(picks)) {
		if (!latest || pick.lastAt >= latest.lastAt) latest = pick;
	}
	return latest;
}

let cached: Promise<ModelPicks> | null = null;
let pickRevision = 0;
let connections: Promise<Record<string, boolean>> | null = null;
const selectionIntentListeners = new Set<() => void>();
let focusRevision = 0;
onFocusedSessionRuntimeChange(() => {
	focusRevision++;
});
let pendingWisaConnection: ((refresh: () => Promise<unknown>) => Promise<void>) | null = null;

async function loadConnections(): Promise<Record<string, boolean>> {
	connections ??= (async () => {
		try {
			const value = await window.omp.prefs.get("providerConnections");
			return value && typeof value === "object" ? (value as Record<string, boolean>) : {};
		} catch {
			return {};
		}
	})();
	return connections;
}

/** Mark picker intent before its RPC, so a pending connection cannot race it. */
export function markModelSelectionIntent(): void {
	pickRevision++;
	for (const listener of selectionIntentListeners) listener();
}

function loadPicks(): Promise<ModelPicks> {
	cached ??= readPicks();
	return cached;
}

async function readPicks(): Promise<ModelPicks> {
	try {
		const raw = (await window.omp.prefs.get(PREFS_KEY)) as ModelPicks | null | undefined;
		return raw && typeof raw === "object" ? raw : {};
	} catch {
		return {};
	}
}

/** A preference write must never fail an already-successful model switch. */
export function rememberModelPick(provider: string, id: string): void {
	markModelSelectionIntent();
	const at = Date.now();
	cached = loadPicks().then(picks => {
		const next = recordPick(picks, provider, id, Math.max(at, (latestPick(picks)?.lastAt ?? 0) + 1));
		void savePicks(next);
		return next;
	});
}

async function savePicks(picks: ModelPicks): Promise<void> {
	try {
		await window.omp.prefs.set(PREFS_KEY, picks);
	} catch {
		// Keep the selection in memory if persistence is unavailable.
	}
}

/** Test seam: forget the module-level copy so a suite can re-read prefs. */
export function resetModelPicksCache(): void {
	cached = null;
	connections = null;
	pickRevision = 0;
}

/** One startup default per runtime; do not override a session on sidecar restart. */
let applied = new WeakSet<SessionRuntime>();

export function resetAppliedModelDefaults(): void {
	applied = new WeakSet();
}

/**
 * Start a brand-new session on the remembered model. Only a session with no
 * messages is touched: a resumed session carries the model it was saved with,
 * and overriding that would rewrite history the user can see.
 */
export async function applyPreferredModel(tabId: string, state: RpcSessionState): Promise<boolean> {
	const runtime = sessionRuntime(tabId);
	if (!runtime || applied.has(runtime)) return false;
	applied.add(runtime);
	if (state.messageCount > 0 || state.isStreaming) return false;
	const generation = runtime.sessionGeneration;
	const revision = pickRevision;
	const target = latestPick(await loadPicks());
	if (!target || (state.model?.provider === target.provider && state.model.id === target.id)) return false;
	const live = sessionRuntimeStore<SessionStore>(tabId, "session")?.getState();
	if (
		sessionRuntime(tabId) !== runtime ||
		runtime.sessionGeneration !== generation ||
		pickRevision !== revision ||
		!live ||
		(live.sessionId && live.sessionId !== state.sessionId) ||
		live.isStreaming ||
		live.messageCount > 0
	)
		return false;
	// Core resolves the exact ID and waits for pending discovery on a miss.
	// A cold renderer catalog cannot tell us that a remembered model is unavailable.
	try {
		const response = await runtime.command({ type: "set_model", provider: target.provider, modelId: target.id });
		return response.success;
	} catch {
		return false;
	}
}

/**
 * Capture before changing credentials/config. All connection surfaces finish
 * through this seam; plain catalog refreshes never initiate model selection.
 * The provider's catalog order is authoritative, including discovery pushes.
 */
export function beginProviderConnection(
	providerId: string,
	providers?: readonly ProviderInfo[],
	runtime = focusedSessionRuntime(),
): (refresh: () => Promise<unknown>) => Promise<void> {
	if (!runtime)
		return async refresh => {
			await refresh();
		};
	const catalog = sessionRuntimeStore<ModelStore>(runtime.tabId, "model");
	const session = sessionRuntimeStore<SessionStore>(runtime.tabId, "session");
	const authenticated = (providers ?? catalog?.getState().providers)?.some(
		provider => provider.id === providerId && provider.authenticated,
	);
	const generation = runtime.sessionGeneration;
	const sessionId = session?.getState().sessionId;
	markModelSelectionIntent();
	const revision = pickRevision;
	const focus = focusRevision;
	const previousPicks = loadPicks();
	const previousConnections = loadConnections();
	const current = () =>
		sessionRuntime(runtime.tabId) === runtime &&
		focusedSessionRuntime() === runtime &&
		focusRevision === focus &&
		runtime.sessionGeneration === generation &&
		session?.getState().sessionId === sessionId &&
		!session?.getState().isStreaming &&
		session?.getState().messageCount === 0 &&
		pickRevision === revision;
	// A startup preference must not compete with a connection's first model.
	if (!authenticated && current()) applied.add(runtime);
	return async refresh => {
		const [picks, connected] = await Promise.all([previousPicks, previousConnections]);
		const first =
			!authenticated && !connected[providerId] && !Object.values(picks).some(p => p.provider === providerId);
		connections = loadConnections().then(known => {
			const next = { ...known, [providerId]: true };
			void window.omp.prefs.set("providerConnections", next).catch(() => {});
			return next;
		});
		await refresh();
		if (!first || !current() || !catalog || !session) return;
		const select = async () => {
			if (!current()) return;
			const state = catalog.getState();
			if (
				state.discoveryStates.some(
					discovery =>
						discovery.provider === providerId &&
						(discovery.status === "unavailable" || discovery.status === "unauthenticated"),
				)
			)
				return;
			const target = state.availableModels.find(model => model.provider === providerId);
			if (!target) return;
			try {
				const response = await runtime.command({ type: "set_model", provider: providerId, modelId: target.id });
				if (!response.success || !current()) return;
				applyModelInfo(response.data, runtime.tabId);
				rememberModelPick(providerId, target.id);
				// Hydrate authoritative selectors/session state, not just the label.
				if (sessionRuntime(runtime.tabId) === runtime && runtime.sessionGeneration === generation) {
					await hydrateTabSession(runtime.tabId);
				}
			} catch {
				// Failed discovery/selection must not turn a successful login into failure.
			}
		};
		if (!catalog.getState().catalogRefreshPending) {
			await select();
			return;
		}
		// Do not block the credential dialog on discovery. The existing catalog
		// push completes it once; tab/session/explicit-choice changes retire it.
		const disposers: (() => void)[] = [];
		const stop = () => {
			for (const dispose of disposers.splice(0)) dispose();
		};
		const changed = () => {
			if (!current()) stop();
			else if (!catalog.getState().catalogRefreshPending) {
				stop();
				void select();
			}
		};
		selectionIntentListeners.add(changed);
		disposers.push(
			catalog.subscribe(changed),
			session.subscribe(changed),
			onFocusedSessionRuntimeChange(changed),
			onSessionRuntimeListChange(changed),
			() => selectionIntentListeners.delete(changed),
		);
		changed();
	};
}

/** Capture WISA auth before the browser can write credentials/push a catalog. */
export function prepareWisaProviderConnection(): () => void {
	const connection = beginProviderConnection("wisa");
	pendingWisaConnection = connection;
	return () => {
		if (pendingWisaConnection === connection) pendingWisaConnection = null;
	};
}

export function cancelWisaProviderConnection(): void {
	pendingWisaConnection = null;
}

export async function completeWisaProviderConnection(refresh: () => Promise<unknown>): Promise<void> {
	const pending = pendingWisaConnection;
	pendingWisaConnection = null;
	if (pending) {
		await pending(refresh);
		return;
	}
	// An external deep link has no before-auth snapshot. Only an explicitly
	// unauthenticated row proves first-connect eligibility; otherwise fail safe.
	const runtime = focusedSessionRuntime();
	const providers = runtime ? sessionRuntimeStore<ModelStore>(runtime.tabId, "model")?.getState().providers : [];
	if (providers?.some(provider => provider.id === "wisa" && !provider.authenticated)) {
		await beginProviderConnection("wisa", providers, runtime)(refresh);
	} else {
		await refresh();
	}
}
