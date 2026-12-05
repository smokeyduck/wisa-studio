/**
 * Resume-session picker: searchable list of on-disk sessions. Search mirrors
 * the TUI session-selector — literal matches first (recency order), then
 * subsequence fuzzy matches over title/firstMessage/cwd/model, then full-transcript
 * content hits from the main-process session-file grep. Scope toggles between
 * this folder and all projects (TUI Tab parity); sort and path display are
 * user options. Selection calls rpc.switchSession and rehydrates the renderer
 * stores. Follows the ModelPicker overlay pattern.
 */
import { type Range, useVirtualizer } from "@tanstack/react-virtual";
import {
	ArrowDownAZ,
	Check,
	Clock,
	Folder,
	FolderTree,
	Globe,
	History,
	MessageCircle,
	RotateCw,
	Search,
} from "lucide-react";
import {
	type KeyboardEvent as ReactKeyboardEvent,
	useCallback,
	useEffect,
	useId,
	useMemo,
	useRef,
	useState,
} from "react";
import type { SessionInfo } from "../../../shared/ipc-types";
import { requestSessionSwitch, switchSessionNow } from "../../hooks/use-session-switch";
import { describeError } from "../../lib/errors";
import { basename, cx, formatTimeAgo } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { isImeKeyEvent } from "../../lib/ime";
import { formatKeybinding } from "../../lib/keymap";
import { mergeContentMatches, rankSessions, type SessionSortMode } from "../../lib/session-search";
import { browsableSessions } from "../../lib/session-tree";
import { useSessionStore } from "../../stores/session";
import { useUiStore } from "../../stores/ui";
import { Badge, Button, Kbd, Modal, Spinner } from "../common";
import { pickerVirtualRange } from "./picker-virtual-range";

type SessionScope = "local" | "global";

/** Delay before the main-process content grep is consulted for the current query. */
const CONTENT_SEARCH_DEBOUNCE_MS = 200;
/** Minimum query length for content augmentation (single characters match everything). */
const CONTENT_SEARCH_MIN_QUERY = 2;

export function SessionPickerDialog() {
	const t = useT();
	const open = useUiStore(state => state.sessionPickerOpen);
	const close = useUiStore(state => state.closeSessionPicker);
	const sessionId = useSessionStore(state => state.sessionId);

	const [query, setQuery] = useState("");
	const [sessions, setSessions] = useState<SessionInfo[]>([]);
	const [scope, setScope] = useState<SessionScope>("global");
	const [sortMode, setSortMode] = useState<SessionSortMode>("recent");
	// null = follow the scope default (paths shown in all-projects scope).
	const [showPath, setShowPath] = useState<boolean | null>(null);
	const [loading, setLoading] = useState(false);
	const [switching, setSwitching] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [highlight, setActiveIndex] = useState(0);
	const [contentResult, setContentResult] = useState<{
		query: string;
		scope: SessionScope;
		paths: ReadonlySet<string>;
	}>();
	const inputRef = useRef<HTMLInputElement>(null);
	const listRef = useRef<HTMLDivElement>(null);
	const listboxId = useId();
	const fontSize = useUiStore(state => state.fontSize);
	// Per-scope listings cached for the dialog's lifetime so toggling is instant.
	const listsRef = useRef<{ local?: SessionInfo[]; global?: SessionInfo[] }>({});

	const effectiveShowPath = showPath ?? scope === "global";

	const [attempt, setAttempt] = useState(0);

	/* The retry button's bump is the only reason this effect re-runs; nothing inside
	   reads it. */
	// biome-ignore lint/correctness/useExhaustiveDependencies: retry re-reads by bump
	useEffect(() => {
		if (!open) return;
		setQuery("");
		setScope("global");
		setSortMode("recent");
		setShowPath(null);
		setLoading(true);
		setError(null);
		setSwitching(null);
		setActiveIndex(0);
		setContentResult(undefined);
		listsRef.current = {};
		requestAnimationFrame(() => inputRef.current?.focus());
		let cancelled = false;
		void (async () => {
			try {
				const global = browsableSessions(await window.omp.sessions.list("global"));
				if (cancelled) return;
				listsRef.current.global = global;
				setSessions(global);
				setScope("global");
			} catch (cause) {
				if (!cancelled) setError(describeError(cause));
			} finally {
				if (!cancelled) setLoading(false);
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [attempt, open]);

	const switchScope = async (target: SessionScope) => {
		if (target === scope || loading) return;
		setLoading(true);
		setError(null);
		resetHighlight();
		try {
			const list = listsRef.current[target] ?? browsableSessions(await window.omp.sessions.list(target));
			listsRef.current[target] = list;
			setSessions(list);
			setScope(target);
		} catch (cause) {
			setError(describeError(cause));
		} finally {
			setLoading(false);
		}
	};

	// Debounced full-transcript content search (main-process grep over the
	// session files). Best-effort: failures simply yield no content matches.
	const trimmedQuery = query.trim();
	useEffect(() => {
		if (!open || trimmedQuery.length < CONTENT_SEARCH_MIN_QUERY) return;
		let cancelled = false;
		const timer = setTimeout(() => {
			window.omp.sessions
				.search(trimmedQuery, scope)
				.then(paths => {
					if (!cancelled) setContentResult({ query: trimmedQuery, scope, paths: new Set(paths) });
				})
				.catch(() => {});
		}, CONTENT_SEARCH_DEBOUNCE_MS);
		return () => {
			cancelled = true;
			clearTimeout(timer);
		};
	}, [open, trimmedQuery, scope]);

	const ranked = useMemo(() => rankSessions(sessions, trimmedQuery, sortMode), [sessions, trimmedQuery, sortMode]);
	const contentPaths =
		contentResult?.query === trimmedQuery && contentResult.scope === scope ? contentResult.paths : undefined;
	const filtered = useMemo(
		() => (contentPaths ? mergeContentMatches(ranked, sessions, contentPaths) : ranked),
		[ranked, sessions, contentPaths],
	);

	const showOptions = !error && !loading && filtered.length > 0;
	const activeIndex = Math.min(highlight, filtered.length - 1);
	const getItemKey = useCallback((index: number) => filtered[index].path, [filtered]);
	const rangeExtractor = useCallback((range: Range) => pickerVirtualRange(range, activeIndex), [activeIndex]);
	const virtualizer = useVirtualizer({
		count: showOptions ? filtered.length : 0,
		enabled: open,
		getScrollElement: () => listRef.current,
		getItemKey,
		// Two text-omp-xs lines at 1.5×, plus the button's vertical padding.
		estimateSize: () => fontSize * 2.4 + 12,
		overscan: 4,
		paddingStart: 6,
		paddingEnd: 6,
		rangeExtractor,
		useFlushSync: false,
	});
	const items = virtualizer.getVirtualItems();
	const optionId = (index: number) => `${listboxId}-option-${index}`;
	// biome-ignore lint/correctness/useExhaustiveDependencies: cached sizes for unmounted rows depend on font size.
	useEffect(() => {
		virtualizer.measure();
	}, [fontSize, virtualizer]);
	const resetHighlight = () => {
		setActiveIndex(0);
		virtualizer.scrollToOffset(0);
	};

	const select = async (session: SessionInfo) => {
		if (switching !== null) return;
		// Busy sessions route to the switch dialog (new window vs abort) — close
		// the picker first so it doesn't sit behind the modal.
		const { isStreaming, isCompacting, isBackgroundCompacting } = useSessionStore.getState();
		if (isStreaming || isCompacting || isBackgroundCompacting) {
			close();
			requestSessionSwitch(session);
			return;
		}
		setSwitching(session.path);
		try {
			if (await switchSessionNow(session)) close();
		} finally {
			setSwitching(null);
		}
	};

	const onKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
		if (isImeKeyEvent(event) || !showOptions) return;
		let target = activeIndex;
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
				target = filtered.length - 1;
				break;
			case "Enter":
				event.preventDefault();
				void select(filtered[activeIndex]);
				return;
			default:
				return;
		}
		event.preventDefault();
		target = Math.max(0, Math.min(target, filtered.length - 1));
		setActiveIndex(target);
		virtualizer.scrollToIndex(target, { align: "auto" });
	};

	const toggleButton =
		"flex h-5 w-5 shrink-0 items-center justify-center rounded border border-(--omp-border-muted) text-(--omp-dim) transition-colors hover:text-(--omp-text)";

	return (
		<Modal
			ariaLabel={t("sessionPicker.searchLabel")}
			bodyClassName="p-0"
			chromeless
			onClose={close}
			open={open}
			placement="top"
			size="picker"
		>
			<div className="flex h-full min-h-0 flex-col">
				<div className="flex items-center gap-2.5 border-b border-(--omp-border-muted) px-3.5 py-2.5 focus-within:border-(--omp-border-accent)">
					<Search className="shrink-0 text-(--omp-dim)" size={14} />
					<input
						aria-activedescendant={items.length > 0 ? optionId(activeIndex) : undefined}
						aria-autocomplete="list"
						aria-controls={showOptions ? listboxId : undefined}
						aria-label={t("sessionPicker.searchLabel")}
						className="min-w-0 flex-1 bg-transparent text-omp-md text-(--omp-text) placeholder:text-(--omp-dim) focus:outline-none"
						onChange={event => {
							setQuery(event.target.value);
							resetHighlight();
						}}
						onKeyDown={onKeyDown}
						placeholder={t("sessionPicker.placeholder")}
						ref={inputRef}
						value={query}
					/>
					<button
						aria-label={scope === "local" ? t("sessionPicker.scopeToGlobal") : t("sessionPicker.scopeToLocal")}
						aria-pressed={scope === "global"}
						className={cx(toggleButton, scope === "global" && "border-(--omp-border-accent) text-(--omp-accent)")}
						onClick={() => void switchScope(scope === "local" ? "global" : "local")}
						title={scope === "local" ? t("sessionPicker.scopeToGlobal") : t("sessionPicker.scopeToLocal")}
						type="button"
					>
						{scope === "local" ? <Folder size={11} /> : <Globe size={11} />}
					</button>
					<button
						aria-label={sortMode === "recent" ? t("sessionPicker.sortAlpha") : t("sessionPicker.sortRecent")}
						className={toggleButton}
						onClick={() => {
							setSortMode(mode => (mode === "recent" ? "alpha" : "recent"));
							resetHighlight();
						}}
						title={sortMode === "recent" ? t("sessionPicker.sortAlpha") : t("sessionPicker.sortRecent")}
						type="button"
					>
						{sortMode === "recent" ? <Clock size={11} /> : <ArrowDownAZ size={11} />}
					</button>
					<button
						aria-label={effectiveShowPath ? t("sessionPicker.hidePaths") : t("sessionPicker.showPaths")}
						aria-pressed={effectiveShowPath}
						className={cx(toggleButton, effectiveShowPath && "border-(--omp-border-accent) text-(--omp-accent)")}
						onClick={() => setShowPath(!effectiveShowPath)}
						title={effectiveShowPath ? t("sessionPicker.hidePaths") : t("sessionPicker.showPaths")}
						type="button"
					>
						<FolderTree size={11} />
					</button>
					<Kbd>{formatKeybinding("Esc")}</Kbd>
				</div>
				<div
					aria-label={showOptions ? t("sessionPicker.searchLabel") : undefined}
					className="omp-command-list min-h-0 flex-1 overflow-y-auto px-1.5 [overflow-anchor:none]"
					id={listboxId}
					ref={listRef}
					role={showOptions ? "listbox" : undefined}
				>
					{error ? (
						<div className="flex flex-col items-center gap-2 py-10 text-center">
							<p role="alert" className="text-omp-xs text-[var(--omp-error)]">
								{error}
							</p>
							<Button
								icon={<RotateCw size={12} />}
								onClick={() => setAttempt(count => count + 1)}
								size="sm"
								variant="secondary"
							>
								{t("common.retry")}
							</Button>
						</div>
					) : loading ? (
						<div className="flex items-center justify-center gap-2 py-10">
							<Spinner size="sm" />
							<span className="text-omp-xs text-(--omp-dim)">{t("sessionPicker.loading")}</span>
						</div>
					) : filtered.length === 0 ? (
						<div className="py-10 text-center text-omp-xs text-(--omp-dim)">
							{sessions.length === 0
								? scope === "local"
									? t("sessionPicker.emptyLocal")
									: t("sessionPicker.empty")
								: t("sessionPicker.noMatch", { query })}
						</div>
					) : (
						<div className="relative" role="presentation" style={{ height: virtualizer.getTotalSize() }}>
							{items.map(item => {
								const index = item.index;
								const session = filtered[index];
								const isCurrent = session.id === sessionId;
								const isActive = index === activeIndex;
								const title = session.title ?? session.firstMessage ?? t("sessionPicker.untitled");
								return (
									<button
										aria-posinset={index + 1}
										aria-selected={isCurrent}
										aria-setsize={filtered.length}
										className={`absolute inset-x-0 flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left transition-colors ${
											isActive ? "bg-(--omp-selected-bg)" : "hover:bg-(--omp-bg-tertiary)"
										}`}
										data-index={index}
										disabled={switching !== null}
										id={optionId(index)}
										key={item.key}
										onClick={() => {
											setActiveIndex(index);
											inputRef.current?.focus({ preventScroll: true });
											void select(session);
										}}
										onMouseMove={() => setActiveIndex(index)}
										ref={virtualizer.measureElement}
										role="option"
										style={{ top: item.start }}
										tabIndex={-1}
										type="button"
									>
										<History className="shrink-0 text-(--omp-dim)" size={13} />
										{session.kind === "chat" && (
											<MessageCircle
												className="shrink-0 text-(--omp-muted)"
												size={12}
												aria-label={t("tabs.kind.chat")}
											/>
										)}
										<span className="min-w-0 flex-1">
											<span
												className={`block truncate text-omp-xs ${isCurrent ? "font-semibold text-(--omp-accent)" : "font-medium text-(--omp-text)"}`}
											>
												{title}
											</span>
											<span className="block truncate text-omp-xs text-(--omp-muted)">
												{effectiveShowPath && session.cwd ? session.cwd : basename(session.cwd)} -{" "}
												{t("sessionPicker.messageCount", { count: session.messageCount })} -{" "}
												{formatTimeAgo(session.modified)}
												{session.lastModel && ` · ${session.lastModel}`}
											</span>
										</span>
										{index >= ranked.length && (
											<Badge className="shrink-0" variant="info">
												{t("sessionPicker.contentMatch")}
											</Badge>
										)}
										{switching === session.path && <Spinner size="sm" />}
										{isCurrent && <Check className="shrink-0 text-(--omp-accent)" size={13} />}
									</button>
								);
							})}
						</div>
					)}
				</div>
			</div>
		</Modal>
	);
}
