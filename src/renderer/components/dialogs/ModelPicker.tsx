import { useTabRpc } from "../../lib/tab-rpc";
/**
 * Model picker: manufacturer sections with search and provider/auth metadata.
 * Selection retains the original provider and model id.
 */

import { type Range, useVirtualizer } from "@tanstack/react-virtual";
import { Check, ChevronRight, Plus, Search, SlidersHorizontal, TriangleAlert } from "lucide-react";
import {
	type CSSProperties,
	type KeyboardEvent as ReactKeyboardEvent,
	useCallback,
	useEffect,
	useEffectEvent,
	useId,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { createPortal } from "react-dom";
import { isMediaModelApi } from "../../../shared/custom-provider";
import { LOCAL_MODEL_PROVIDER } from "../../../shared/local-models";
import type { LoginProvider, ModelInfo } from "../../../shared/rpc-types";
import { applyModelInfo, hydrateSession } from "../../hooks/use-rpc-events";
import { isDevOverlayEvent } from "../../lib/dev-overlay";
import { describeProviderError } from "../../lib/errors";
import { cx, formatTokens } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { isImeKeyEvent } from "../../lib/ime";
import { modelLabel } from "../../lib/model-label";
import { manufacturerLabel } from "../../lib/model-manufacturer";
import { markModelSelectionIntent, rememberModelPick } from "../../lib/model-preference";
import { manufacturerIcon, providerLabel } from "../../lib/provider-brand";
import { useModelStore } from "../../stores/model";
import { useSessionStore } from "../../stores/session";
import { useRuntimeTabId } from "../../stores/session-runtime-context";
import { toast } from "../../stores/toast";
import { useUiStore } from "../../stores/ui";
import { Badge, Spinner } from "../common";
import { LocalFastResponseSwitch } from "../common/LocalFastResponseSwitch";
import { pickerVirtualRange } from "./picker-virtual-range";

/**
 * Panel geometry. The picker is one column of two-line rows, 368px wide (half
 * the earlier 736px card). It stops short of the window edges and of the space
 * left above or below the composer. The `w-[min(23rem,…)]` and
 * `max-h-[min(70vh,44rem)]` classes declare the same intent for CSS-only
 * readers; the inline style below wins for placement.
 */
const PANEL_MAX_WIDTH_PX = 23 * 16;
const PANEL_MAX_HEIGHT_PX = 44 * 16;
/** Share of the viewport height the list may claim before it scrolls. */
const PANEL_VIEWPORT_HEIGHT = 0.7;

function isChatModel(model: ModelInfo): boolean {
	return (model.kind ?? "chat") === "chat" && !isMediaModelApi(model.api);
}

// Editorial popularity order, not live usage/market-share data. Unlisted makers
// and connection-only groups follow alphabetically; routing ids stay untouched.
const MANUFACTURER_PRIORITY = new Map(
	[
		"openai",
		"anthropic",
		"google",
		"deepseek",
		"qwen",
		"xai",
		"meta",
		"mistral",
		"moonshot",
		"zai",
		"minimax",
		"nvidia",
		"stepfun",
		"capcut",
	].map((name, index) => [name, index]),
);

function modelTrigger(tabId: string | null | undefined): HTMLButtonElement | undefined {
	return Array.from(document.querySelectorAll<HTMLButtonElement>("[data-model-picker-trigger]")).find(
		button => button.dataset.modelPickerTrigger === (tabId ?? "") && button.getClientRects().length > 0,
	);
}

function modelKey(provider: string, id: string): string {
	return JSON.stringify([provider, id]);
}

type CatalogEntry = {
	model: ModelInfo;
	key: string;
	title: string;
	manufacturer: string;
	connection: string;
	terms: string[];
	score: number;
};

type CatalogGroup = { label: string; manufacturer: string; rank: number; entries: CatalogEntry[] };

function compareCatalogGroups(a: CatalogGroup, b: CatalogGroup): number {
	return a.rank - b.rank || a.label.localeCompare(b.label);
}

type ModelRow = { key: string; group: number } & (
	| { kind: "header" }
	| { kind: "model"; entry: CatalogEntry; option: number; last: boolean }
);

// Keep short menus in normal flow so their intrinsic height needs no measuring.
const MAX_NORMAL_ROWS = 40;

function manufacturerRank(manufacturer: string): number {
	return (
		MANUFACTURER_PRIORITY.get(manufacturer.toLowerCase().replace(/[^a-z0-9]+/g, "")) ?? MANUFACTURER_PRIORITY.size
	);
}

export function ModelPicker() {
	const tabRpc = useTabRpc();
	const tabId = useRuntimeTabId();
	const t = useT();
	const open = useUiStore(state => state.modelPickerOpen);
	const close = useUiStore(state => state.closeModelPicker);
	const catalog = useModelStore(state => state.availableModels);
	const refreshPending = useModelStore(state => state.catalogRefreshPending);
	const current = useModelStore(state => state.model);
	const refreshAvailableModels = useModelStore(state => state.refreshAvailableModels);
	const openProviders = useUiStore(state => state.openProviders);
	const openModelRoles = useUiStore(state => state.openModelRoles);
	// Live session usage: models whose window is smaller render with an
	// over-context warning and compact-first on pick (TUI markOverContext parity).
	const contextUsage = useSessionStore(state => state.contextUsage);
	const sidecarReady = useSessionStore(state => state.status) === "ready";
	// A cold tab already knows its live model. Keep it usable while the first
	// catalog read is in flight or the sidecar has only a partial catalog.
	const availableModels = useMemo(() => {
		const chat = catalog.every(isChatModel) ? catalog : catalog.filter(isChatModel);
		if (
			current &&
			isChatModel(current) &&
			(chat.length === 0 || refreshPending) &&
			!catalog.some(model => model.provider === current.provider && model.id === current.id)
		) {
			return [current, ...chat];
		}
		return chat;
	}, [catalog, current, refreshPending]);

	const [query, setQuery] = useState("");
	const [login, setLogin] = useState<{ rpc: typeof tabRpc; providers: LoginProvider[] }>();
	const [switching, setSwitching] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [activeKey, setActiveKey] = useState<string>();
	const [focusedKey, setFocusedKey] = useState<string>();
	const pendingHeader = useRef<number>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const listRef = useRef<HTMLDivElement>(null);
	const panelRef = useRef<HTMLDivElement>(null);
	const restoreFocus = useRef<HTMLElement | null>(null);
	const [position, setPosition] = useState<CSSProperties>();
	const listboxId = useId();
	const fontSize = useUiStore(state => state.fontSize);
	/** Every manufacturer is visible initially; only explicit user collapses persist. */
	const [collapsedGroups, setCollapsedGroups] = useState<ReadonlySet<string>>(() => new Set());
	const [searchCollapsed, setSearchCollapsed] = useState<ReadonlySet<string>>(() => new Set());

	const requestVersion = useRef(0);

	const dismiss = useCallback(() => {
		if (!useUiStore.getState().modelPickerOpen) return;
		close();
		restoreFocus.current?.focus({ preventScroll: true });
	}, [close]);

	useLayoutEffect(() => {
		if (!open) return;
		const anchor = modelTrigger(tabId);
		const fallback = document.querySelector<HTMLElement>(".omp-workspace-main");
		const composer = anchor?.closest(".omp-composer-box");
		restoreFocus.current = anchor ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
		const place = () => {
			const rect = anchor?.getBoundingClientRect();
			const workspace = fallback?.getBoundingClientRect();
			const width = Math.min(PANEL_MAX_WIDTH_PX, Math.max(0, window.innerWidth - 32));
			const left = Math.max(12, Math.min(rect?.left ?? (workspace?.left ?? 0) + 16, window.innerWidth - width - 12));
			const above = (composer?.getBoundingClientRect().top ?? rect?.top ?? window.innerHeight - 60) - 8;
			const below = (rect?.bottom ?? 0) + 8;
			const spaceAbove = above - 12;
			const spaceBelow = window.innerHeight - below - 12;
			// Tall enough to show several groups, but never taller than the room
			// on the side it opens toward.
			const cap = Math.min(PANEL_MAX_HEIGHT_PX, window.innerHeight * PANEL_VIEWPORT_HEIGHT);
			setPosition(
				spaceAbove >= 200 || spaceAbove >= spaceBelow
					? { left, width, bottom: window.innerHeight - above, maxHeight: Math.min(cap, spaceAbove) }
					: { left, width, top: below, maxHeight: Math.min(cap, spaceBelow) },
			);
		};
		const closeOutside = (event: PointerEvent | FocusEvent) => {
			// Activating the dev feedback overlay moves focus into its shadow root;
			// without this the picker shut the moment Ctrl+Shift+F was pressed, and
			// the menu the user wanted to annotate vanished.
			if (isDevOverlayEvent(event)) return;
			const target = event.target;
			if (target instanceof Node && (panelRef.current?.contains(target) || anchor?.contains(target))) return;
			close();
		};
		const onEscape = (event: KeyboardEvent) => {
			if (event.key !== "Escape" || event.defaultPrevented || isImeKeyEvent(event)) return;
			event.preventDefault();
			dismiss();
		};
		const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(place);
		if (fallback) observer?.observe(fallback);
		if (composer) observer?.observe(composer);
		place();
		window.addEventListener("resize", place);
		document.addEventListener("pointerdown", closeOutside);
		document.addEventListener("focusin", closeOutside);
		document.addEventListener("keydown", onEscape);
		return () => {
			observer?.disconnect();
			window.removeEventListener("resize", place);
			document.removeEventListener("pointerdown", closeOutside);
			document.removeEventListener("focusin", closeOutside);
			document.removeEventListener("keydown", onEscape);
		};
	}, [close, dismiss, open, tabId]);

	// Keep showing the scoped catalog while discovery revalidates it. Reads and
	// model_catalog_update pushes share the store's generation guard.
	const load = useCallback(
		async (forceRefresh = false, failedCopy?: string): Promise<void> => {
			const version = ++requestVersion.current;
			setLoading(true);
			setError(null);
			if (!sidecarReady) {
				setError(t("modelPicker.notConnected"));
				setLoading(false);
				return;
			}
			try {
				await refreshAvailableModels(forceRefresh);
			} catch (cause) {
				if (version === requestVersion.current) setError(failedCopy ?? describeProviderError(cause));
			} finally {
				if (version === requestVersion.current) setLoading(false);
			}
		},
		[refreshAvailableModels, sidecarReady, t],
	);
	const loadOnOpen = useEffectEvent(() => {
		if (sidecarReady && refreshPending) {
			// The in-progress discovery will push its completed snapshot. Another
			// read would only queue behind that discovery and delay model switches.
			setLoading(false);
			setError(null);
			return;
		}
		void load();
	});

	// biome-ignore lint/correctness/useExhaustiveDependencies: reset search when the open picker changes tab.
	useEffect(() => {
		if (!open) return;
		setQuery("");
		setSearchCollapsed(new Set());
		setActiveKey(undefined);
		setFocusedKey(undefined);
		pendingHeader.current = null;
		if (listRef.current) listRef.current.scrollTop = 0;
	}, [open, tabId]);
	const positioned = position !== undefined;
	// biome-ignore lint/correctness/useExhaustiveDependencies: a tab change returns focus to search.
	useLayoutEffect(() => {
		if (open && positioned) inputRef.current?.focus({ preventScroll: true });
	}, [open, positioned, tabId]);

	// biome-ignore lint/correctness/useExhaustiveDependencies: reload when the tab or its connection changes; not on catalog pushes.
	useEffect(() => {
		if (!open) return;
		loadOnOpen();
		return () => {
			requestVersion.current++;
		};
	}, [open, sidecarReady, tabId]);

	useEffect(() => {
		if (!open || !sidecarReady) return;
		let cancelled = false;
		void tabRpc
			.getLoginProviders()
			.then(response => {
				if (cancelled || !response.success) return;
				const data = response.data as { providers?: LoginProvider[] } | undefined;
				setLogin({ rpc: tabRpc, providers: data?.providers ?? [] });
			})
			.catch(() => {
				// Auth badges are auxiliary; a failed auth read does not block the catalog.
			});
		return () => {
			cancelled = true;
		};
	}, [open, sidecarReady, tabRpc]);

	const authByProvider = useMemo(() => {
		const map = new Map<string, LoginProvider>();
		if (login?.rpc === tabRpc) for (const provider of login.providers) map.set(provider.id, provider);
		return map;
	}, [login, tabRpc]);

	// Name resolution, search normalization and INT sorting depend on the catalog, not on typing.
	const indexedCatalog = useMemo(() => {
		if (!open) return [];
		return availableModels
			.map(model => {
				const manufacturer = manufacturerLabel(model);
				const connection = providerLabel(model.provider);
				const title = modelLabel(model) ?? model.id;
				return {
					model,
					key: modelKey(model.provider, model.id),
					title,
					manufacturer,
					connection,
					terms: [
						model.id,
						model.provider,
						model.name ?? "",
						title,
						model.description ?? "",
						connection,
						manufacturer,
					].map(term => term.toLowerCase()),
					score: model.int != null && Number.isFinite(model.int) ? model.int : -Infinity,
				};
			})
			.sort(
				(a, b) =>
					b.score - a.score ||
					a.title.localeCompare(b.title) ||
					a.model.id.localeCompare(b.model.id) ||
					a.model.provider.localeCompare(b.model.provider),
			);
	}, [availableModels, open]);

	const catalogGroups = useMemo(() => {
		const map = new Map<string, CatalogGroup>();
		for (const entry of indexedCatalog) {
			const { manufacturer, connection } = entry;
			const label = manufacturer || connection;
			const group = map.get(label);
			if (group) {
				group.entries.push(entry);
				if (!group.manufacturer && manufacturer) {
					group.manufacturer = manufacturer;
					group.rank = manufacturerRank(manufacturer);
				}
			} else {
				map.set(label, { label, manufacturer, rank: manufacturerRank(manufacturer), entries: [entry] });
			}
		}
		return [...map.values()].sort(compareCatalogGroups);
	}, [indexedCatalog]);

	const normalizedQuery = query.trim().toLowerCase();
	const groups = useMemo(() => {
		if (!normalizedQuery) return catalogGroups;
		const matches: CatalogGroup[] = [];
		let reorder = false;
		for (const group of catalogGroups) {
			if (group.label.toLowerCase().includes(normalizedQuery)) {
				matches.push(group);
				continue;
			}
			const entries = group.entries.filter(entry => entry.terms.some(term => term.includes(normalizedQuery)));
			if (entries.length === 0) continue;
			// A connection-only row can share a label with a manufacturer. If only
			// those rows match, keep the connection icon and alphabetic position.
			const manufacturer = group.manufacturer && entries.some(entry => entry.manufacturer) ? group.manufacturer : "";
			const rank = manufacturer ? group.rank : MANUFACTURER_PRIORITY.size;
			reorder ||= rank !== group.rank;
			matches.push({ label: group.label, manufacturer, rank, entries });
		}
		return reorder ? matches.sort(compareCatalogGroups) : matches;
	}, [catalogGroups, normalizedQuery]);

	const searching = normalizedQuery.length > 0;
	const collapsed = searching ? searchCollapsed : collapsedGroups;

	const toggleGroup = (label: string) => {
		const toggle = (prev: ReadonlySet<string>): ReadonlySet<string> => {
			const next = new Set(prev);
			if (!next.delete(label)) next.add(label);
			return next;
		};
		if (searching) setSearchCollapsed(toggle);
		else setCollapsedGroups(toggle);
	};

	const { rows, headers, options, indices } = useMemo(() => {
		const rows: ModelRow[] = [];
		const headers: number[] = [];
		const options: number[] = [];
		const indices = new Map<string, number>();
		for (const [group, { label, entries }] of groups.entries()) {
			const key = `group:${label}`;
			headers.push(rows.length);
			indices.set(key, rows.length);
			rows.push({ kind: "header", key, group });
			if (collapsed.has(label)) continue;
			for (const [index, entry] of entries.entries()) {
				indices.set(entry.key, rows.length);
				rows.push({
					kind: "model",
					key: entry.key,
					group,
					entry,
					option: options.length,
					last: index === entries.length - 1,
				});
				options.push(rows.length - 1);
			}
		}
		return { rows, headers, options, indices };
	}, [collapsed, groups]);
	const activeRow = (activeKey ? indices.get(activeKey) : undefined) ?? options[0] ?? -1;
	const active = rows[activeRow];
	const focusedRow = focusedKey ? (indices.get(focusedKey) ?? -1) : -1;
	const windowed = indexedCatalog.length + catalogGroups.length > MAX_NORMAL_ROWS;
	const getItemKey = useCallback((index: number) => rows[index].key, [rows]);
	const rangeExtractor = useCallback(
		(range: Range) => pickerVirtualRange(range, activeRow, focusedRow),
		[activeRow, focusedRow],
	);
	const virtualizer = useVirtualizer({
		count: rows.length,
		enabled: windowed,
		getScrollElement: () => listRef.current,
		getItemKey,
		estimateSize: index => {
			const row = rows[index];
			if (row.kind === "header") return fontSize * 1.4 + 20;
			const { model } = row.entry;
			return (
				fontSize * (model.description ? 3.5 : 2.4) +
				14 +
				(authByProvider.has(model.provider) ? 24 : 0) +
				(row.last ? 4 : 0)
			);
		},
		overscan: 4,
		paddingStart: 6,
		paddingEnd: 6,
		rangeExtractor,
		useFlushSync: false,
	});
	// biome-ignore lint/correctness/useExhaustiveDependencies: cached sizes for unmounted rows depend on font size.
	useEffect(() => {
		virtualizer.measure();
	}, [fontSize, virtualizer]);
	const virtualItems = virtualizer.getVirtualItems();
	const renderedGroups = new Map<
		number,
		{ header?: number; models: Array<{ row: ModelRow & { kind: "model" }; top?: number; index: number }> }
	>();
	const addRenderedRow = (index: number, top?: number) => {
		const row = rows[index];
		let group = renderedGroups.get(row.group);
		if (!group) {
			group = { models: [] };
			renderedGroups.set(row.group, group);
		}
		if (row.kind === "header") group.header = top ?? 0;
		else group.models.push({ row, top, index });
	};
	if (windowed) {
		for (const item of virtualItems) addRenderedRow(item.index, item.start);
	} else {
		for (let index = 0; index < rows.length; index++) addRenderedRow(index);
	}

	const optionId = (index: number) => `${listboxId}-option-${index}`;
	const headerId = (index: number) => `${listboxId}-header-${index}`;
	useLayoutEffect(() => {
		const group = pendingHeader.current;
		if (group === null) return;
		const button = document.getElementById(`${listboxId}-header-${group}`);
		if (!button) return;
		pendingHeader.current = null;
		button.focus({ preventScroll: true });
	});
	const scrollToRow = (rowIndex: number) => {
		if (windowed) virtualizer.scrollToIndex(rowIndex, { align: "auto" });
		else listRef.current?.querySelector(`[data-index="${rowIndex}"]`)?.scrollIntoView({ block: "nearest" });
	};
	const onGroupKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, group: number) => {
		if (isImeKeyEvent(event)) return;
		let next = group;
		switch (event.key) {
			case "ArrowDown":
				next++;
				break;
			case "ArrowUp":
				next--;
				break;
			case "Home":
				next = 0;
				break;
			case "End":
				next = groups.length - 1;
				break;
			default:
				return;
		}
		event.preventDefault();
		next = Math.min(Math.max(next, 0), groups.length - 1);
		const target = headers[next];
		const button = document.getElementById(headerId(next));
		if (button) button.focus({ preventScroll: true });
		else {
			pendingHeader.current = next;
			setFocusedKey(rows[target].key);
		}
		scrollToRow(target);
	};

	const isOverContext = (model: ModelInfo): boolean => {
		const tokens = contextUsage?.tokens ?? 0;
		const contextWindow = model.contextWindow ?? 0;
		return tokens > 0 && contextWindow > 0 && tokens > contextWindow;
	};

	const select = async (target: ModelInfo) => {
		if (!sidecarReady || switching !== null) return;
		const { provider, id: modelId } = target;
		markModelSelectionIntent();
		const key = modelKey(provider, modelId);
		setSwitching(key);
		try {
			// TUI parity: picking a model whose context window is smaller than the
			// live session usage compacts with the CURRENT model first, then
			// switches. The row carries the over-context warning before the pick.
			let compacted = false;
			if (isOverContext(target)) {
				const compactRes = await tabRpc.compact();
				if (compactRes.success) {
					compacted = true;
					toast({ variant: "info", message: t("modelPicker.compactedSwitching") });
				} else if (compactRes.code === "compaction_skipped") {
					toast({ variant: "warning", title: t("input.compactNotRun"), message: compactRes.error });
				} else {
					toast({ variant: "error", title: t("modelPicker.compactFailed"), message: compactRes.error });
					return;
				}
			}
			const response = await tabRpc.setModel(provider, modelId);
			if (!response.success) {
				toast({ variant: "error", title: t("modelPicker.failed"), message: response.error });
				return;
			}
			// The response carries the sidecar's live model. Applying it here covers
			// the switch that emits no model_changed at all — re-picking the current
			// model is a server-side no-op, so the event channel can never heal a
			// stale label.
			if (tabId) applyModelInfo(response.data, tabId);
			// A deliberate pick is the only signal of taste this app gets, so a
			// fresh session can later open on what the user actually reaches for.
			rememberModelPick(provider, modelId);
			// Compaction rewrote the transcript — rehydrate so the chat and the
			// context bar reflect the compacted session, not just the new model.
			if (compacted) await hydrateSession();
			dismiss();
		} catch (cause) {
			toast({ variant: "error", title: t("modelPicker.failed"), message: String(cause) });
		} finally {
			setSwitching(null);
		}
	};

	const onKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
		if (isImeKeyEvent(event) || active?.kind !== "model") return;
		let target = active.option;
		switch (event.key) {
			case "ArrowDown":
				target++;
				break;
			case "ArrowUp":
				target--;
				break;
			case "Home":
				target = 0;
				break;
			case "End":
				target = options.length - 1;
				break;
			case "Enter":
				event.preventDefault();
				void select(active.entry.model);
				return;
			default:
				return;
		}
		event.preventDefault();
		const rowIndex = options[Math.min(Math.max(target, 0), options.length - 1)];
		setActiveKey(rows[rowIndex].key);
		scrollToRow(rowIndex);
	};

	const showOptions = groups.length > 0;
	const refreshing = !error && (loading || (sidecarReady && refreshPending));

	if (!open || !position) return null;
	return createPortal(
		<div
			data-tour="model"
			aria-label={t("modelPicker.searchLabel")}
			className="omp-pop-in fixed z-[100] flex max-h-[min(70vh,44rem)] w-[min(23rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border border-(--omp-border) bg-(--omp-bg-elevated) shadow-(--omp-shadow-md)"
			id="omp-model-picker"
			ref={panelRef}
			role="region"
			style={position}
		>
			<div className="flex min-h-0 flex-col">
				<div className="flex items-center gap-2.5 border-b border-(--omp-border-muted) px-3.5 py-2.5 focus-within:border-(--omp-border-accent)">
					<Search className="shrink-0 text-(--omp-dim)" size={14} />
					<input
						aria-activedescendant={
							active?.kind === "model" && (!windowed || virtualItems.length > 0)
								? optionId(active.option)
								: undefined
						}
						aria-autocomplete="list"
						aria-controls={options.length > 0 ? listboxId : undefined}
						aria-label={t("modelPicker.searchLabel")}
						className="min-w-0 flex-1 bg-transparent text-omp-md text-(--omp-text) placeholder:text-(--omp-dim) focus:outline-none"
						onChange={event => {
							setQuery(event.target.value);
							setSearchCollapsed(new Set());
							setActiveKey(undefined);
							if (windowed) virtualizer.scrollToOffset(0);
							else if (listRef.current) listRef.current.scrollTop = 0;
						}}
						onKeyDown={onKeyDown}
						placeholder={t("modelPicker.placeholder")}
						ref={inputRef}
						value={query}
					/>
					{refreshing && showOptions && (
						<span title={t("modelPicker.loading")} role="status" aria-label={t("modelPicker.loading")}>
							<Spinner size="sm" />
						</span>
					)}
				</div>
				{error && (
					<div
						className={cx(
							"flex flex-col items-center gap-2 px-3 text-center",
							availableModels.length > 0 ? "border-b border-(--omp-border-muted) py-2" : "py-10",
						)}
					>
						<span className="text-omp-xs text-(--omp-error)" role="status">
							{error}
						</span>
						{availableModels.length === 0 && (
							<span className="text-omp-xs text-(--omp-dim)">{t("modelPicker.notRespondingHint")}</span>
						)}
						<button
							type="button"
							className="rounded-md border border-(--omp-border-muted) px-3 py-1 text-omp-sm font-medium text-(--omp-text) hover:bg-(--omp-selected-bg)"
							onClick={() => void load(true, t("modelPicker.stillNotResponding"))}
							disabled={!sidecarReady}
						>
							{t("modelPicker.retry")}
						</button>
					</div>
				)}
				<div
					aria-busy={refreshing}
					aria-label={options.length > 0 ? t("modelPicker.searchLabel") : undefined}
					className="min-h-0 flex-1 overflow-y-auto px-1.5 [overflow-anchor:none]"
					id={listboxId}
					ref={listRef}
					role={options.length > 0 ? "listbox" : undefined}
				>
					{!showOptions && refreshing ? (
						<div className="flex items-center justify-center gap-2 py-10">
							<Spinner size="sm" />
							<span className="text-omp-xs text-(--omp-dim)">{t("modelPicker.loading")}</span>
						</div>
					) : availableModels.length === 0 ? (
						error ? null : (
							<div className="py-10 text-center text-omp-xs text-(--omp-dim)">{t("modelPicker.empty")}</div>
						)
					) : !showOptions ? (
						<div className="py-10 text-center text-omp-xs text-(--omp-dim)">
							{t("modelPicker.noMatch", { query })}
						</div>
					) : (
						<div
							className={windowed ? "relative" : "py-1.5"}
							role="presentation"
							style={windowed ? { height: virtualizer.getTotalSize() } : undefined}
						>
							{Array.from(renderedGroups, ([groupIndex, rendered]) => {
								const { label, manufacturer, entries } = groups[groupIndex];
								const expanded = !collapsed.has(label);
								const groupId = `${listboxId}-group-${groupIndex}`;
								const BrandIcon = manufacturerIcon(manufacturer);
								return (
									<section aria-label={label} key={label} role="group">
										{rendered.header !== undefined && (
											<h3
												className={cx(
													"flex items-center gap-2 px-1 pt-2",
													expanded ? "pb-0.5" : "pb-1",
													windowed && "absolute inset-x-0",
												)}
												data-index={headers[groupIndex]}
												ref={windowed ? virtualizer.measureElement : undefined}
												style={windowed ? { top: rendered.header } : undefined}
											>
												<button
													aria-controls={expanded ? groupId : undefined}
													aria-expanded={expanded}
													className="omp-pressable flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-left hover:bg-(--omp-bg-tertiary)"
													id={headerId(groupIndex)}
													onBlur={() =>
														setFocusedKey(key =>
															key === rows[headers[groupIndex]].key ? undefined : key,
														)
													}
													onClick={() => toggleGroup(label)}
													onFocus={() => setFocusedKey(rows[headers[groupIndex]].key)}
													onKeyDown={event => onGroupKeyDown(event, groupIndex)}
													type="button"
												>
													<ChevronRight
														aria-hidden="true"
														className={cx(
															"omp-disclosure-chevron shrink-0 text-(--omp-dim)",
															expanded && "rotate-90",
														)}
														size={14}
													/>
													<BrandIcon className="shrink-0 text-(--omp-text)" size={16} />
													<span className="truncate text-omp-md font-bold text-(--omp-text)">{label}</span>
													{!expanded &&
														entries.some(
															({ model }) =>
																current?.provider === model.provider && current.id === model.id,
														) && (
															<Check
																aria-hidden="true"
																className="shrink-0 text-(--omp-accent)"
																size={12}
															/>
														)}
													<span className="text-omp-xxs font-normal tabular-nums text-(--omp-dim)">
														{entries.length}
													</span>
												</button>
												<span aria-hidden="true" className="h-px min-w-2 flex-1 bg-(--omp-border-muted)" />
											</h3>
										)}
										{expanded && (
											<div id={groupId}>
												{rendered.models.map(({ row, index, top }) => {
													const { model, title: label, connection, key } = row.entry;
													const provider = model.provider;
													const auth = authByProvider.get(provider);
													const isCurrent = current?.provider === provider && current.id === model.id;
													const optionIndex = row.option;
													const isActive = index === activeRow;
													const over = !isCurrent && isOverContext(model);
													return (
														<div
															className={cx(
																"flex flex-wrap items-center",
																row.last && "pb-1",
																windowed && "absolute inset-x-0",
															)}
															data-index={index}
															key={key}
															ref={windowed ? virtualizer.measureElement : undefined}
															style={windowed ? { top } : undefined}
														>
															<button
																aria-posinset={index - headers[groupIndex]}
																aria-setsize={entries.length}
																aria-selected={isCurrent}
																className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left transition-colors ${
																	isActive ? "bg-(--omp-selected-bg)" : "hover:bg-(--omp-bg-tertiary)"
																}`}
																disabled={switching !== null || !sidecarReady}
																title={!sidecarReady ? t("modelPicker.notConnected") : undefined}
																id={optionId(optionIndex)}
																onClick={() => {
																	inputRef.current?.focus({ preventScroll: true });
																	setActiveKey(key);
																	void select(model);
																}}
																onMouseMove={() => setActiveKey(key)}
																role="option"
																tabIndex={-1}
																type="button"
															>
																<div className="flex min-w-0 flex-1 flex-col gap-0.5">
																	<div className="flex min-w-0 items-center gap-1.5">
																		<span
																			className={`truncate text-omp-xs ${isCurrent ? "font-semibold text-(--omp-accent)" : over ? "text-(--omp-dim)" : "text-(--omp-text)"}`}
																			title={label === model.id ? undefined : model.id}
																		>
																			{label}
																		</span>
																		{model.isRecommended && (
																			<Badge
																				className="px-1.5 text-omp-xxs leading-3"
																				variant="success"
																			>
																				{t("modelPicker.badge.recommended")}
																			</Badge>
																		)}
																		{model.isNew && (
																			<Badge
																				className="px-1.5 text-omp-xxs leading-3"
																				variant="info"
																			>
																				{t("modelPicker.badge.new")}
																			</Badge>
																		)}
																		{model.isBeta && (
																			<Badge
																				className="px-1.5 text-omp-xxs leading-3"
																				variant="warning"
																			>
																				{t("modelPicker.badge.beta")}
																			</Badge>
																		)}
																	</div>
																	{model.description && (
																		<span
																			className="truncate text-omp-xxs text-(--omp-dim)"
																			title={model.description}
																		>
																			{model.description}
																		</span>
																	)}
																	<span
																		className="truncate text-omp-xs font-bold text-(--omp-text)"
																		data-model-provider={provider}
																		title={provider}
																	>
																		{provider}
																	</span>
																</div>
																{model.int != null && Number.isFinite(model.int) && (
																	// INT is a catalog score, not a promise: the tooltip is the
																	// only place it is explained, and the badge stays a badge.
																	<span
																		className="shrink-0 cursor-help text-omp-xxs tabular-nums text-(--omp-dim)"
																		title={t("modelPicker.intelligenceHint")}
																		aria-label={`${t("modelPicker.intelligence", { value: Math.round(model.int) })} - ${t("modelPicker.intelligenceHint")}`}
																	>
																		{t("modelPicker.intelligence", { value: Math.round(model.int) })}
																	</span>
																)}
																{model.tps != null && Number.isFinite(model.tps) && model.tps > 0 && (
																	<span className="shrink-0 text-omp-xxs tabular-nums text-(--omp-dim)">
																		{t("modelPicker.speed", {
																			value:
																				model.tps >= 10
																					? Math.round(model.tps)
																					: model.tps.toFixed(1),
																		})}
																	</span>
																)}
																{over && (
																	<span
																		className="flex shrink-0 items-center gap-1 text-(--omp-warning)"
																		title={t("modelPicker.overContextHint", {
																			current: formatTokens(contextUsage?.tokens),
																			limit: formatTokens(model.contextWindow),
																		})}
																	>
																		<TriangleAlert size={12} />
																		<span className="text-omp-xxs font-medium">
																			{t("modelPicker.overContext")}
																		</span>
																	</span>
																)}
																{switching === key && <Spinner size="sm" />}
																{isCurrent && (
																	<Check className="shrink-0 text-(--omp-accent)" size={13} />
																)}
															</button>
															{provider === LOCAL_MODEL_PROVIDER && (
																<LocalFastResponseSwitch
																	id={model.id}
																	compactLabel={label}
																	onFocus={() => setFocusedKey(key)}
																	onBlur={() =>
																		setFocusedKey(focused => (focused === key ? undefined : focused))
																	}
																/>
															)}
															{auth && (
																<div className="flex basis-full items-center gap-2 px-2.5 pb-1">
																	<Badge
																		variant={
																			auth.authenticated
																				? "success"
																				: auth.available
																					? "warning"
																					: "muted"
																		}
																	>
																		{auth.authenticated
																			? t("modelPicker.auth.authenticated")
																			: auth.available
																				? t("modelPicker.auth.notSignedIn")
																				: t("modelPicker.auth.unavailable")}
																	</Badge>
																	{auth.available && !auth.authenticated && (
																		<button
																			type="button"
																			aria-label={`${t("providers.login")} · ${connection}`}
																			className="rounded px-1.5 py-0.5 text-omp-xxs font-medium text-(--omp-accent) hover:bg-(--omp-selected-bg)"
																			onBlur={() =>
																				setFocusedKey(focused =>
																					focused === key ? undefined : focused,
																				)
																			}
																			onFocus={() => setFocusedKey(key)}
																			onClick={() => {
																				close();
																				openProviders();
																			}}
																		>
																			{t("providers.login")}
																		</button>
																	)}
																</div>
															)}
														</div>
													);
												})}
											</div>
										)}
									</section>
								);
							})}
						</div>
					)}
				</div>
				{/* Adding a model means adding (or signing in to) its provider. */}
				<div className="grid shrink-0 grid-cols-2 gap-2 border-t border-(--omp-border-muted) px-3 py-2">
					<button
						type="button"
						className="omp-pressable flex min-w-0 items-center justify-center gap-1.5 rounded-md px-1.5 py-1 text-omp-sm text-(--omp-muted) hover:bg-(--omp-selected-bg) hover:text-(--omp-text)"
						title={t("modelPicker.addModels")}
						onClick={() => {
							close();
							openProviders();
						}}
					>
						<Plus aria-hidden className="shrink-0" size={13} />
						<span className="truncate">{t("modelPicker.addModels")}</span>
					</button>
					<button
						type="button"
						className="omp-pressable flex min-w-0 items-center justify-center gap-1.5 rounded-md px-1.5 py-1 text-omp-sm text-(--omp-muted) hover:bg-(--omp-selected-bg) hover:text-(--omp-text)"
						title={t("cmd.modelRoles")}
						onClick={() => {
							close();
							openModelRoles();
						}}
					>
						<SlidersHorizontal aria-hidden className="shrink-0" size={13} />
						<span className="truncate">{t("cmd.modelRoles")}</span>
					</button>
				</div>
			</div>
		</div>,
		document.body,
	);
}
