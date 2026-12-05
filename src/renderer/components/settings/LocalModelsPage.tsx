import {
	ArrowLeft,
	ArrowRight,
	ArrowUpRight,
	AudioLines,
	Brain,
	Cpu,
	GitBranch,
	Image,
	Network,
	Search,
	Trash2,
	Wrench,
	Zap,
} from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
	DEFAULT_LOCAL_MODEL_SEARCH,
	LOCAL_MODEL_CONTEXT_WINDOW,
	LOCAL_MODEL_PROVIDER,
	type LocalModelDownload,
	type LocalModelDownloads,
	type LocalModelFit,
	type LocalModelSystem,
	type LocalModelVariant,
	localModelFit,
	localModelRequirements,
	OLLAMA_CAPABILITIES,
	OLLAMA_SIZES,
	OLLAMA_SORTS,
	type OllamaCapability,
	type OllamaFamily,
	type OllamaSearch,
	type OllamaSearchPage,
	type OllamaSize,
	type OllamaSort,
} from "../../../shared/local-models";
import type { ModelInfo, RpcSessionState } from "../../../shared/rpc-types";
import { applyModelInfo } from "../../hooks/session-hydration";
import {
	ADAPTIVE_THRESHOLD_PERCENT,
	CONTEXT_SETTING_PATH_LIST,
	CONTEXT_SETTING_PATHS,
	compactionThreshold,
	hasCompactionThresholdOverride,
	modelProfile,
	parseCompactionConfig,
	SMALL_LOCAL_COMPACTION_PERCENT,
} from "../../lib/context-strategy";
import { describeError } from "../../lib/errors";
import { getFormattingLocale, useT } from "../../lib/i18n";
import { markModelSelectionIntent, rememberModelPick } from "../../lib/model-preference";
import { createTabRpc, type TabRpc } from "../../lib/tab-rpc";
import {
	toggleLocalFastResponse,
	useLocalFastResponse,
	useLocalFastResponsePending,
} from "../../stores/local-fast-response";
import { useSessionStore } from "../../stores/session";
import { focusedSessionRuntime, sessionRuntime } from "../../stores/session-runtime-context";
import { Button, ConfirmDialog, Spinner } from "../common";
import type { SettingsResponseData } from "./settings-window-model";
import "./local-models.css";

const EMPTY_FAMILIES: OllamaFamily[] = [];
const EMPTY_VARIANTS: LocalModelVariant[] = [];

const FIT_ORDER: Record<LocalModelFit, number> = { smooth: 0, normal: 1, weak: 2, unknown: 3, unavailable: 4 };
const CAPABILITY_ICONS = {
	tools: Wrench,
	thinking: Brain,
	vision: Image,
	embedding: Network,
	decision: GitBranch,
	audio: AudioLines,
} satisfies Record<OllamaCapability, typeof Wrench>;

async function applyLocalContextDefault(rpc: TabRpc, sessionId: string, model: ModelInfo): Promise<void> {
	const response = await rpc.getSettings(CONTEXT_SETTING_PATH_LIST);
	if (!response.success) throw new Error(response.error);
	const { values, provenance } = response.data as SettingsResponseData;
	const { thresholdPercent, thresholdTokens } = CONTEXT_SETTING_PATHS;
	// Replace only Core's inherited percentage for this conversation. Explicit global,
	// workspace, session and per-model thresholds keep their precedence.
	if (provenance?.[thresholdPercent]?.layers.length !== 0 || provenance?.[thresholdTokens]?.layers.length !== 0)
		return;
	const config = parseCompactionConfig(values);
	if (!config.enabled || config.reserveTokens !== undefined) return;
	const profile = modelProfile(model);
	if (hasCompactionThresholdOverride(config, profile)) return;
	const current = compactionThreshold(config, profile);
	const percent =
		profile.windowTokens !== null && profile.windowTokens <= LOCAL_MODEL_CONTEXT_WINDOW
			? SMALL_LOCAL_COMPACTION_PERCENT
			: ADAPTIVE_THRESHOLD_PERCENT;
	const next = compactionThreshold({ ...config, thresholdPercent: percent }, profile);
	if (current === null || next === null || next <= current) return;
	const result = await rpc.command({
		type: "set_session_compaction",
		sessionId,
		values: { [thresholdPercent]: percent },
	});
	if (!result.success) throw new Error(result.error);
}

function CapabilityBadges({ capabilities }: { capabilities: readonly OllamaCapability[] }) {
	const t = useT();
	if (capabilities.length === 0) return null;
	return (
		<span className="omp-local-row-caps">
			{capabilities.map(capability => {
				const Icon = CAPABILITY_ICONS[capability];
				return (
					<span className="omp-local-capability" key={capability}>
						<Icon size={12} strokeWidth={1.75} aria-hidden="true" />
						{t(`localModels.cap.${capability}`)}
					</span>
				);
			})}
		</span>
	);
}

function FitBadge({ fit }: { fit: LocalModelFit }) {
	const t = useT();
	return (
		<span className="omp-local-fit-badge" data-fit={fit}>
			{t(`localModels.fit.${fit}`)}
		</span>
	);
}

function variantLabel(id: string) {
	return id.slice(id.lastIndexOf(":") + 1);
}

type Result<T> = { data: T; error?: never } | { data?: never; error: true };

function canRetryDownload(phase: LocalModelDownload["phase"]) {
	return phase === "stopped" || phase === "failed";
}

function DownloadRow({
	job,
	pending,
	onCommand,
	formatBytes,
	formatPercent,
}: {
	job: LocalModelDownload;
	pending: "enqueue" | "cancel" | undefined;
	onCommand: (command: "enqueue" | "cancel", id: string) => void;
	formatBytes: (bytes: number) => string;
	formatPercent: Intl.NumberFormat;
}) {
	const t = useT();
	const { id, total, completed, bytesPerSecond } = job;
	const phase =
		pending === "cancel" && !canRetryDownload(job.phase) && job.phase !== "complete" ? "stopping" : job.phase;
	const status = t(`localModels.progress.${phase}`);
	const retry = canRetryDownload(phase);
	const done = phase === "complete";
	// Runtime setup has its own byte count, not a fraction of the model download.
	const percentage =
		(phase === "pulling" || done) && total !== undefined && total > 0 && completed !== undefined
			? Math.min(100, Math.floor((completed * 100) / total))
			: undefined;
	const measured = completed ?? total;
	const bytes =
		measured === undefined
			? undefined
			: completed !== undefined && total !== undefined
				? `${formatBytes(completed)} / ${formatBytes(total)}`
				: formatBytes(measured);
	return (
		<li className="omp-local-download" data-download-id={id} data-download-phase={phase}>
			<strong dir="auto">{id}</strong>
			{!done && (
				<Button
					className="omp-local-download-command"
					variant="ghost"
					size="sm"
					disabled={pending !== undefined || phase === "stopping"}
					onClick={() => onCommand(retry ? "enqueue" : "cancel", id)}
				>
					{phase === "stopping" ? status : t(retry ? "localModels.retryDownload" : "localModels.stopDownload")}
				</Button>
			)}
			<div className="omp-local-download-meta">
				<span role="status">{status}</span>
				{percentage !== undefined && <span>{formatPercent.format(percentage / 100)}</span>}
				{bytes !== undefined && <span>{bytes}</span>}
				{bytesPerSecond !== undefined && (
					<span>{t("localModels.downloadSpeed", { size: formatBytes(bytesPerSecond) })}</span>
				)}
			</div>
			{!done && !retry && <progress aria-label={`${id} · ${status}`} value={percentage} max={100} />}
		</li>
	);
}

export function LocalModelsPage({ onBack, onUsed }: { onBack: () => void; onUsed: () => void }) {
	const t = useT();
	const ready = useSessionStore(state => state.status === "ready" && !state.isStreaming && !state.isCompacting);
	const [search, setSearch] = useState(DEFAULT_LOCAL_MODEL_SEARCH);
	const [installedOnly, setInstalledOnly] = useState(false);
	const [catalog, setCatalog] = useState<{ search: OllamaSearch; result: Result<OllamaSearchPage> }>();
	const [tags, setTags] = useState<{ name: string; retry: number; result: Result<LocalModelVariant[]> }>();
	const [tagRetry, setTagRetry] = useState(0);
	const [familyName, setFamilyName] = useState<string>();
	const [tagId, setTagId] = useState<string>();
	const [system, setSystem] = useState<LocalModelSystem>();
	const [inspectionError, setInspectionError] = useState(false);
	const [error, setError] = useState<{ id: string; key: "failed" | "sessionBusy" }>();
	const [activating, setActivating] = useState<string>();
	const [removeId, setRemoveId] = useState<string>();
	const [removing, setRemoving] = useState(false);
	const [removeError, setRemoveError] = useState<"inUse" | "downloading" | "failed">();
	const [downloads, setDownloads] = useState<LocalModelDownloads>();
	const [downloadError, setDownloadError] = useState(false);
	const [pending, setPending] = useState(() => new Map<string, "enqueue" | "cancel">());
	const [turboPending, setTurboPending] = useState<boolean>();
	const inspect = useRef<(() => void) | null>(null);
	const downloadsTitle = useId();
	const turboHelp = useId();
	const fastHelp = useId();
	const active = useRef<string | null>(null);
	const catalogList = useRef<HTMLUListElement>(null);
	const details = useRef<HTMLElement>(null);
	const previewTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
	const api = window.omp.localModels;

	useEffect(() => {
		let inspection = 0;
		let receivedPush = false;
		const completed = new Set<string>();
		const refreshInspection = () => {
			const request = ++inspection;
			void api.inspect().then(
				result => {
					if (inspect.current !== refreshInspection || request !== inspection) return;
					setSystem(result);
					setInspectionError(false);
				},
				cause => {
					if (inspect.current !== refreshInspection || request !== inspection) return;
					console.error("Local model system inspection failed", describeError(cause));
					setInspectionError(true);
				},
			);
		};
		inspect.current = refreshInspection;
		function applyDownloads(snapshot: LocalModelDownloads) {
			if (inspect.current !== refreshInspection) return;
			let needsRefresh = false;
			let completeCount = 0;
			for (const job of snapshot.jobs) {
				if (job.phase !== "complete") continue;
				completeCount++;
				if (completed.has(job.id)) continue;
				completed.add(job.id);
				needsRefresh = true;
			}
			if (completed.size !== completeCount) {
				completed.clear();
				for (const job of snapshot.jobs) if (job.phase === "complete") completed.add(job.id);
			}
			setDownloads(snapshot);
			if (needsRefresh) refreshInspection();
		}
		refreshInspection();
		const unsubscribe = api.onDownloads(snapshot => {
			receivedPush = true;
			applyDownloads(snapshot);
		});
		const unsubscribeRemoved = api.onRemoved(refreshInspection);
		void api.downloads().then(
			snapshot => {
				if (!receivedPush) applyDownloads(snapshot);
			},
			cause => {
				if (inspect.current !== refreshInspection || receivedPush) return;
				console.error("Local model downloads request failed", describeError(cause));
				setDownloadError(true);
			},
		);
		return () => {
			inspect.current = null;
			clearTimeout(previewTimer.current);
			unsubscribe();
			unsubscribeRemoved();
		};
	}, [api]);

	const catalogResult = catalog?.search === search ? catalog.result : undefined;
	const downloaded = system?.installedModels ?? EMPTY_VARIANTS;
	const installedIds = useMemo(() => new Set(downloaded.map(model => model.id)), [downloaded]);
	const installedFamilies = useMemo(() => {
		const families = new Map<string, OllamaFamily>();
		for (const model of downloaded) {
			const name = model.id.slice(0, model.id.lastIndexOf(":"));
			if (!families.has(name)) families.set(name, { name, description: "", capabilities: [] });
		}
		return [...families.values()];
	}, [downloaded]);
	const families = installedOnly ? installedFamilies : (catalogResult?.data?.families ?? EMPTY_FAMILIES);
	const family = families.find(entry => entry.name === familyName) ?? families[0];
	const name = family?.name;
	const tagResult = tags?.name === name && tags?.retry === tagRetry ? tags.result : undefined;
	const catalogVariants = tagResult?.data ?? EMPTY_VARIANTS;
	const variants = useMemo(() => {
		const localOnly = downloaded.filter(
			model => model.id.startsWith(`${name}:`) && !catalogVariants.some(variant => variant.id === model.id),
		);
		const models = localOnly.length ? [...catalogVariants, ...localOnly] : catalogVariants;
		return models
			.map(model => ({ model, fit: system ? localModelFit(model, system) : undefined }))
			.sort((a, b) => {
				if (installedOnly) {
					const installedOrder = Number(installedIds.has(b.model.id)) - Number(installedIds.has(a.model.id));
					if (installedOrder) return installedOrder;
				}
				return FIT_ORDER[a.fit ?? "unknown"] - FIT_ORDER[b.fit ?? "unknown"];
			});
	}, [catalogVariants, downloaded, installedIds, installedOnly, name, system]);
	const choice = variants.find(({ model }) => model.id === tagId) ?? variants[0];
	const selected = choice?.model;
	const requirements = selected && localModelRequirements(selected);
	const graphics = system?.graphics;
	const unified = graphics?.kind === "unified";
	const showVram = graphics?.kind === "dedicated" || graphics?.kind === "unknown";
	const installed = selected && installedIds.has(selected.id);
	const chatUnsupported =
		family?.capabilities.some(capability => capability === "embedding" || capability === "decision") &&
		!family.capabilities.some(capability => capability === "tools" || capability === "thinking");
	const selectedJob = selected && downloads?.jobs.find(job => job.id === selected.id);
	const selectedRetry = selectedJob && canRetryDownload(selectedJob.phase);
	const selectedInQueue = selectedJob && selectedJob.phase !== "complete" && !selectedRetry;
	const selectedPending = selected && pending.get(selected.id);
	const selectedStopping = selectedJob?.phase === "stopping" || (selectedInQueue && selectedPending === "cancel");
	const canActivate = selected && installed && !selectedRetry && system?.registeredModelIds?.includes(selected.id);
	const fastEnabled = useLocalFastResponse(canActivate ? selected.id : undefined);
	const fastPending = useLocalFastResponsePending(canActivate ? selected.id : undefined);
	let actionLabel = "localModels.download";
	if (selectedStopping) actionLabel = "localModels.progress.stopping";
	else if (selectedInQueue) actionLabel = "localModels.stopDownload";
	else if (selectedRetry) actionLabel = "localModels.retryDownload";
	else if (activating && activating === selected?.id) actionLabel = "localModels.progress.activating";
	else if (installed) actionLabel = "localModels.use";
	const selectedError = error?.id === selected?.id ? error?.key : undefined;
	const locale = getFormattingLocale();
	const numberFormat = useMemo(() => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }), [locale]);
	const percentFormat = useMemo(() => new Intl.NumberFormat(locale, { style: "percent" }), [locale]);
	const formatSize = (value: number, unit: string) => `${numberFormat.format(value)} ${unit}`;
	const formatBytes = (bytes: number) => {
		if (bytes >= 1e9) return formatSize(bytes / 1e9, "GB");
		if (bytes >= 1e6) return formatSize(bytes / 1e6, "MB");
		if (bytes >= 1e3) return formatSize(bytes / 1e3, "KB");
		return formatSize(bytes, "B");
	};
	const formatVariantSize = ({ bytes, minBytes }: LocalModelVariant) =>
		minBytes === undefined || minBytes === bytes
			? formatBytes(bytes)
			: `${formatBytes(minBytes)} – ${formatBytes(bytes)}`;

	useEffect(() => {
		if (installedOnly) return;
		let current = true;
		const timeout = setTimeout(
			() => {
				void api.search(search).then(
					data => {
						if (current) setCatalog({ search, result: { data } });
					},
					cause => {
						if (!current) return;
						console.error("Local model catalog request failed", describeError(cause));
						setCatalog({ search, result: { error: true } });
					},
				);
			},
			search.query ? 250 : 0,
		);
		return () => {
			current = false;
			clearTimeout(timeout);
		};
	}, [api, installedOnly, search]);

	useEffect(() => {
		if (!name) return;
		let current = true;
		void api.variants(name).then(
			data => {
				if (current) setTags({ name, retry: tagRetry, result: { data } });
			},
			cause => {
				if (!current) return;
				console.error("Local model versions request failed", describeError(cause));
				setTags({ name, retry: tagRetry, result: { error: true } });
			},
		);
		return () => {
			current = false;
		};
	}, [api, name, tagRetry]);

	function updateSearch(patch: Partial<OllamaSearch> = {}) {
		setSearch(previous => ({ ...previous, page: 1, ...patch }));
		setFamilyName(undefined);
		setTagId(undefined);
		setError(undefined);
		if (catalogList.current) catalogList.current.scrollTop = 0;
	}

	function toggleCapability(capability: OllamaCapability) {
		updateSearch({
			capabilities: search.capabilities.includes(capability)
				? search.capabilities.filter(value => value !== capability)
				: [...search.capabilities, capability],
		});
	}

	function previewVariants(family: string) {
		clearTimeout(previewTimer.current);
		if (installedOnly || family === name) return;
		previewTimer.current = setTimeout(() => void api.variants(family).catch(() => {}), 120);
	}

	function choose(next: string) {
		clearTimeout(previewTimer.current);
		setFamilyName(next);
		setTagId(undefined);
		setError(undefined);
		const panel = details.current;
		if (panel) {
			panel.scrollTop = 0;
			if (getComputedStyle(panel).overflowY !== "auto") panel.scrollIntoView({ block: "start" });
		}
	}

	async function downloadCommand(command: "enqueue" | "cancel", id: string) {
		const refresh = inspect.current;
		setDownloadError(false);
		setPending(current => new Map(current).set(id, command));
		try {
			await api[command](id);
		} catch (cause) {
			if (inspect.current !== refresh) return;
			console.error("Local model download command failed", describeError(cause));
			setDownloadError(true);
		} finally {
			if (inspect.current === refresh) {
				setPending(current => {
					const next = new Map(current);
					next.delete(id);
					return next;
				});
			}
		}
	}

	async function confirmRemoval() {
		const refresh = inspect.current;
		if (!removeId || !refresh || removing) return;
		setRemoving(true);
		setRemoveError(undefined);
		try {
			const result = await api.remove(removeId);
			if (inspect.current !== refresh) return;
			if (result === "removed") setRemoveId(undefined);
			else setRemoveError(result);
		} catch (cause) {
			if (inspect.current !== refresh) return;
			console.error("Could not remove local model", describeError(cause));
			setRemoveError("failed");
		} finally {
			if (inspect.current === refresh) setRemoving(false);
		}
	}

	async function changeTurbo(enabled: boolean) {
		const refresh = inspect.current;
		setDownloadError(false);
		setTurboPending(enabled);
		try {
			await api.setTurbo(enabled);
		} catch (cause) {
			if (inspect.current !== refresh) return;
			console.error("Local model turbo update failed", describeError(cause));
			setDownloadError(true);
		} finally {
			if (inspect.current === refresh) setTurboPending(undefined);
		}
	}

	async function activateModel() {
		const runtime = focusedSessionRuntime();
		const refresh = inspect.current;
		if (!runtime || !refresh || !ready || !system?.supported || !selected || !canActivate || active.current) return;
		const { tabId } = runtime;
		const rpc = createTabRpc(runtime.command);
		const id = selected.id;
		const stillOpen = () => inspect.current === refresh && sessionRuntime(tabId) === runtime;
		markModelSelectionIntent();
		active.current = id;
		setActivating(id);
		setError(undefined);
		try {
			const models = await rpc.getAvailableModels(true, LOCAL_MODEL_PROVIDER);
			if (!models.success) throw new Error(models.error);
			if (!stillOpen()) return;
			const result = await rpc.getState();
			if (!result.success) throw new Error(result.error);
			if (!stillOpen()) return;
			const state = result.data as RpcSessionState;
			if (state.isStreaming || state.isCompacting) {
				setError({ id, key: "sessionBusy" });
				return;
			}
			// Selecting a local model must not send the transcript to the previous provider to compact it.
			const response = await rpc.setModel(LOCAL_MODEL_PROVIDER, id);
			if (!response.success) throw new Error(response.error);
			if (sessionRuntime(tabId) !== runtime) return;
			applyModelInfo(response.data, tabId);
			rememberModelPick(LOCAL_MODEL_PROVIDER, id);
			if (state.autoCompactionEnabled) {
				await applyLocalContextDefault(rpc, state.sessionId, response.data as ModelInfo).catch(cause => {
					console.error("Could not apply local context default", describeError(cause));
				});
			}
			if (stillOpen() && focusedSessionRuntime() === runtime) onUsed();
		} catch (cause) {
			if (stillOpen()) {
				console.error("Local model activation failed", describeError(cause));
				setError({ id, key: "failed" });
				refresh();
			}
		} finally {
			active.current = null;
			if (inspect.current === refresh) setActivating(undefined);
		}
	}

	const catalogLoading = !installedOnly && !catalogResult;
	const tagsLoading = Boolean(name && !tagResult);
	const nextPage = catalogResult?.data?.nextPage;
	return (
		<section className="omp-local-models" aria-label={t("localModels.title")}>
			<header className="omp-local-header">
				<Button variant="ghost" size="sm" onClick={onBack}>
					<ArrowLeft size={16} aria-hidden="true" /> {t("localModels.back")}
				</Button>
				<Button
					variant="ghost"
					size="sm"
					onClick={() => void window.omp.system.openExternal("https://ollama.com/search?c=local")}
				>
					{t("localModels.source")} <ArrowUpRight size={16} aria-hidden="true" />
				</Button>
			</header>
			<div className="omp-local-layout">
				<div className="omp-local-browser">
					<div className="omp-local-tabs" role="group" aria-label={t("localModels.categories")}>
						{[false, true].map(value => (
							<button
								key={String(value)}
								type="button"
								aria-pressed={installedOnly === value}
								onClick={() => {
									if (installedOnly === value) return;
									setInstalledOnly(value);
									setFamilyName(undefined);
									setTagId(undefined);
									setError(undefined);
								}}
							>
								{t(value ? "localModels.installed" : "localModels.browse")}
								{value && <span className="tabular-nums">{downloaded.length}</span>}
							</button>
						))}
					</div>
					{!installedOnly && (
						<div className="omp-local-search">
							<label className="omp-local-query">
								<Search aria-hidden="true" size={16} />
								<input
									type="search"
									aria-label={t("localModels.search")}
									placeholder={t("localModels.search")}
									value={search.query}
									maxLength={120}
									onChange={event => updateSearch({ query: event.target.value })}
								/>
							</label>
							<select
								aria-label={t("localModels.sort")}
								value={search.sort}
								onChange={event => updateSearch({ sort: event.target.value as OllamaSort })}
							>
								{OLLAMA_SORTS.map(sort => (
									<option key={sort} value={sort}>
										{t(`localModels.sort.${sort}`)}
									</option>
								))}
							</select>
							<div className="omp-local-filters" role="group" aria-label={t("localModels.categories")}>
								{OLLAMA_CAPABILITIES.map(capability => (
									<button
										key={capability}
										type="button"
										aria-pressed={search.capabilities.includes(capability)}
										onClick={() => toggleCapability(capability)}
									>
										{t(`localModels.cap.${capability}`)}
									</button>
								))}
								<select
									aria-label={t("localModels.downloadSize")}
									value={search.size}
									onChange={event => updateSearch({ size: event.target.value as OllamaSize })}
								>
									{OLLAMA_SIZES.map(size => (
										<option key={size} value={size}>
											{size === ""
												? t("localModels.size.any")
												: size === "over64"
													? t("localModels.size.over", { size: "64 GB" })
													: t("localModels.size.upTo", { size: `${size} GB` })}
										</option>
									))}
								</select>
							</div>
						</div>
					)}
					{catalogLoading || (installedOnly && !system && !inspectionError) ? (
						<p className="omp-local-state" role="status">
							<Spinner size="sm" />
							{t("localModels.loading")}
						</p>
					) : !installedOnly && catalogResult?.error ? (
						<div className="omp-local-state" role="alert">
							{t("localModels.catalogFailed")}
							<Button variant="ghost" size="sm" onClick={() => updateSearch({ page: search.page })}>
								{t("common.retry")}
							</Button>
						</div>
					) : !families.length && (!installedOnly || !inspectionError) ? (
						<p className="omp-local-state">
							{t(installedOnly ? "localModels.noInstalled" : "localModels.noResults")}
						</p>
					) : null}
					<ul
						className="omp-local-catalog"
						aria-label={t(installedOnly ? "localModels.installed" : "localModels.browse")}
						ref={catalogList}
					>
						{families.map(entry => (
							<li key={entry.name}>
								<button
									className="omp-local-row"
									type="button"
									aria-pressed={name === entry.name}
									onPointerEnter={event => {
										if (event.pointerType !== "touch") previewVariants(entry.name);
									}}
									onPointerLeave={() => clearTimeout(previewTimer.current)}
									onFocus={() => previewVariants(entry.name)}
									onBlur={() => clearTimeout(previewTimer.current)}
									onClick={() => choose(entry.name)}
								>
									<span className="omp-local-row-name">{entry.name}</span>
									{entry.tagCount !== undefined && (
										<span className="omp-local-size">
											{t("localModels.tags", { count: numberFormat.format(entry.tagCount) })}
										</span>
									)}
									{entry.description && (
										<span className="omp-local-row-description" dir="auto">
											{entry.description}
										</span>
									)}
									<CapabilityBadges capabilities={entry.capabilities} />
								</button>
							</li>
						))}
					</ul>
					{!installedOnly && (search.page > 1 || nextPage) && (
						<nav className="omp-local-pages" aria-label={t("localModels.browse")}>
							<Button
								variant="ghost"
								size="sm"
								disabled={search.page < 2}
								onClick={() => updateSearch({ page: search.page - 1 })}
							>
								<ArrowLeft size={16} aria-hidden="true" />
								{t("localModels.previous")}
							</Button>
							<span className="tabular-nums">
								{t("localModels.page", { page: numberFormat.format(search.page) })}
							</span>
							<Button
								variant="ghost"
								size="sm"
								disabled={!nextPage}
								onClick={() => updateSearch({ page: nextPage })}
							>
								{t("localModels.next")}
								<ArrowRight size={16} aria-hidden="true" />
							</Button>
						</nav>
					)}
				</div>
				<aside ref={details} className="omp-local-details" aria-label={t("localModels.requirements")}>
					{family && (
						<>
							<header className="omp-local-detail-title">
								<h3>{family.name}</h3>
								<Button
									variant="ghost"
									size="sm"
									aria-label={t("localModels.source")}
									title={t("localModels.source")}
									onClick={() =>
										void window.omp.system.openExternal(
											`https://ollama.com/${name?.includes("/") ? "" : "library/"}${selected?.id ?? family.name}`,
										)
									}
								>
									<ArrowUpRight size={16} aria-hidden="true" />
								</Button>
							</header>
							{family.description && (
								<p className="omp-local-description" dir="auto">
									{family.description}
								</p>
							)}
							<CapabilityBadges capabilities={family.capabilities} />
							{tagsLoading ? (
								<p className="omp-local-state" role="status">
									<Spinner size="sm" />
									{t("localModels.loadingTags")}
								</p>
							) : null}
							{tagResult?.error && (
								<div className="omp-local-state" role="alert">
									{t("localModels.catalogFailed")}
									<Button variant="ghost" size="sm" onClick={() => setTagRetry(retry => retry + 1)}>
										{t("common.retry")}
									</Button>
								</div>
							)}
							{tagResult?.data?.length === 0 && variants.length === 0 && <p>{t("localModels.noTags")}</p>}
						</>
					)}
					{selected && (
						<div className="omp-local-variants">
							<h4>{t("localModels.variant")}</h4>
							<ul aria-label={t("localModels.variant")}>
								{variants.map(({ model, fit }) => (
									<li key={model.id}>
										<button
											className="omp-local-variant"
											type="button"
											aria-pressed={model === selected}
											onClick={() => {
												setTagId(model.id);
												setError(undefined);
											}}
										>
											<span className="omp-local-variant-name">{variantLabel(model.id)}</span>
											<span className="omp-local-size">
												{installedIds.has(model.id) ? t("localModels.installed") : formatVariantSize(model)}
											</span>
											{(fit || inspectionError) && <FitBadge fit={fit ?? "unknown"} />}
										</button>
									</li>
								))}
							</ul>
						</div>
					)}
					<div className="omp-local-fit">
						<Cpu size={16} aria-hidden="true" />
						<h4>{t("localModels.yourMachine")}</h4>
						{!system && !inspectionError && <Spinner size="sm" />}
					</div>
					<dl className="omp-local-specs">
						{selected && requirements && (
							<>
								<div>
									<dt>{t("localModels.downloadSize")}</dt>
									<dd>{installed ? t("localModels.installed") : formatVariantSize(selected)}</dd>
								</div>
								<div>
									<dt>{t(unified ? "localModels.unifiedNeeded" : "localModels.cpuRam")}</dt>
									<dd>{formatSize(requirements.ramGiB, "GiB")}</dd>
								</div>
								{showVram && (
									<div>
										<dt>{t("localModels.gpuVram")}</dt>
										<dd>{formatSize(requirements.vramGiB, "GiB")}</dd>
									</div>
								)}
							</>
						)}
						{system && (
							<>
								<div>
									<dt>{t(unified ? "localModels.machineUnified" : "localModels.machineRam")}</dt>
									<dd>{formatSize(system.memoryBytes / 2 ** 30, "GiB")}</dd>
								</div>
								{showVram && (
									<div>
										<dt>{t("localModels.machineVram")}</dt>
										<dd>
											{graphics.kind === "dedicated"
												? formatSize(graphics.bytes / 2 ** 30, "GiB")
												: t("localModels.vramUnknown")}
										</dd>
									</div>
								)}
							</>
						)}
						{system?.freeDiskBytes != null && (
							<div>
								<dt>{t("localModels.freeDisk")}</dt>
								<dd>{formatBytes(system.freeDiskBytes)}</dd>
							</div>
						)}
					</dl>
					{requirements && (
						<p className="omp-local-description">
							{t("localModels.estimate", { context: formatSize(requirements.context / 1024, "K") })}
						</p>
					)}
					{canActivate && system?.supported && (
						<div className="omp-local-fast-response">
							<Button
								size="sm"
								variant={fastEnabled ? "primary" : "secondary"}
								aria-pressed={fastEnabled ?? false}
								aria-describedby={fastHelp}
								icon={<Zap size={14} aria-hidden="true" />}
								loading={fastPending}
								disabled={fastEnabled === undefined || fastPending}
								onClick={() => void toggleLocalFastResponse(selected.id)}
							>
								{t("localModels.fastResponse")}
							</Button>
							<p id={fastHelp} className="omp-local-description">
								{t("localModels.fastResponseHelp")}
							</p>
						</div>
					)}
					{system && !system.supported && <p>{t("localModels.unsupported")}</p>}
					{chatUnsupported && <p>{t("localModels.unsupportedChat")}</p>}
					{selected && system?.supported && !system.runtimeInstalled && (
						<p className="omp-local-description">
							{t("localModels.runtimeSetup", { size: formatBytes(system.setupDiskBytes) })}
						</p>
					)}
					{inspectionError && (
						<p className="text-(--omp-error) wrap-anywhere" role="alert">
							{t("localModels.inspectFailed")}
						</p>
					)}
				</aside>
			</div>
			<footer className="omp-local-action">
				<section className="omp-local-downloads" aria-labelledby={downloadsTitle}>
					<div className="omp-local-downloads-header">
						<h3 id={downloadsTitle}>{t("localModels.downloads")}</h3>
						<label className="omp-local-turbo">
							<input
								type="checkbox"
								checked={turboPending ?? downloads?.turbo ?? false}
								disabled={downloads === undefined || turboPending !== undefined}
								aria-describedby={turboHelp}
								onChange={event => void changeTurbo(event.currentTarget.checked)}
							/>
							{t("localModels.turbo")}
						</label>
					</div>
					<p id={turboHelp}>{t("localModels.turboHelp")}</p>
					{downloads && downloads.jobs.length > 0 && (
						<>
							<p>{t("localModels.downloadContinues")}</p>
							<ul aria-labelledby={downloadsTitle} className="omp-local-download-list">
								{downloads.jobs.map(job => (
									<DownloadRow
										key={job.id}
										job={job}
										pending={pending.get(job.id)}
										onCommand={(command, id) => void downloadCommand(command, id)}
										formatBytes={formatBytes}
										formatPercent={percentFormat}
									/>
								))}
							</ul>
						</>
					)}
					{downloadError && (
						<p className="text-(--omp-error) wrap-anywhere" role="alert">
							{t("localModels.downloadCommandFailed")}
						</p>
					)}
				</section>
				{selected && (
					<>
						<div className="omp-local-action-row">
							<div className="omp-local-selected">
								<strong title={selected.id}>{selected.id}</strong>
								{choice?.fit && <FitBadge fit={choice.fit} />}
							</div>
							{installed && !selectedInQueue && (
								<Button
									className="ms-auto"
									variant="ghost"
									icon={<Trash2 size={15} aria-hidden="true" />}
									disabled={removing || activating !== undefined || selectedPending !== undefined}
									onClick={() => {
										setRemoveError(undefined);
										setRemoveId(selected.id);
									}}
								>
									{t("localModels.remove.title")}
								</Button>
							)}
							<Button
								disabled={
									selectedPending !== undefined ||
									(selectedInQueue
										? selectedStopping
										: !system?.supported ||
											chatUnsupported ||
											(canActivate ? !ready || activating !== undefined : selectedJob?.phase === "complete"))
								}
								loading={activating === selected.id}
								onClick={() => {
									if (selectedInQueue) void downloadCommand("cancel", selected.id);
									else if (canActivate) void activateModel();
									else void downloadCommand("enqueue", selected.id);
								}}
							>
								{t(actionLabel)}
							</Button>
						</div>
						{selectedError && (
							<p className="text-(--omp-error) wrap-anywhere" role="alert">
								{t(`localModels.${selectedError}`)}
							</p>
						)}
						{canActivate && !ready && !activating && !selectedError && <p>{t("localModels.sessionBusy")}</p>}
					</>
				)}
			</footer>
			<ConfirmDialog
				open={removeId !== undefined}
				title={t("localModels.remove.title")}
				message={t("localModels.remove.body", { id: removeId ?? "" })}
				warning={removeError && <span role="alert">{t(`localModels.remove.${removeError}`)}</span>}
				busy={removing}
				onConfirm={() => void confirmRemoval()}
				onCancel={() => {
					if (!removing) setRemoveId(undefined);
				}}
			/>
		</section>
	);
}
