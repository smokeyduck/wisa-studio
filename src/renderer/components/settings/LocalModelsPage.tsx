import {
	ArrowLeft,
	ArrowRight,
	ArrowUpRight,
	AudioLines,
	Brain,
	Check,
	GitBranch,
	Image,
	Network,
	Search,
	Trash2,
	TriangleAlert,
	Wrench,
	X,
	Zap,
} from "lucide-react";
import { memo, useEffect, useId, useMemo, useRef, useState } from "react";
import {
	DEFAULT_LOCAL_MODEL_SEARCH,
	LOCAL_MODEL_PROVIDER,
	type LocalModelDownload,
	type LocalModelDownloads,
	type LocalModelFit,
	type LocalModelSystem,
	type LocalModelVariant,
	localModelFit,
	localModelRequirements,
	OLLAMA_CAPABILITIES,
	OLLAMA_PAGE_WINDOW,
	OLLAMA_SIZES,
	OLLAMA_SORTS,
	type OllamaCapability,
	type OllamaFamily,
	type OllamaSearch,
	type OllamaSearchPage,
	type OllamaSize,
	type OllamaSort,
} from "../../../shared/local-models";
import type { RpcSessionState } from "../../../shared/rpc-types";
import { applyModelInfo } from "../../hooks/session-hydration";
import { describeError } from "../../lib/errors";
import { getFormattingLocale, useT } from "../../lib/i18n";
import { markModelSelectionIntent, rememberModelPick } from "../../lib/model-preference";
import { createTabRpc } from "../../lib/tab-rpc";
import {
	toggleLocalFastResponse,
	useLocalFastResponse,
	useLocalFastResponsePending,
} from "../../stores/local-fast-response";
import { useSessionStore } from "../../stores/session";
import { focusedSessionRuntime, sessionRuntime } from "../../stores/session-runtime-context";
import { Button, ConfirmDialog, Spinner } from "../common";
import "./local-models.css";

const EMPTY_FAMILIES: OllamaFamily[] = [];
const EMPTY_VARIANTS: LocalModelVariant[] = [];

const FIT_ORDER: Record<LocalModelFit, number> = { smooth: 0, normal: 1, weak: 2, unknown: 3, unavailable: 4 };
const FIT_SEGMENTS = [
	{ key: "ready", icon: Check },
	{ key: "limited", icon: TriangleAlert },
	{ key: "blocked", icon: X },
] as const;
const CAPABILITY_ICONS = {
	tools: Wrench,
	thinking: Brain,
	vision: Image,
	embedding: Network,
	decision: GitBranch,
	audio: AudioLines,
} satisfies Record<OllamaCapability, typeof Wrench>;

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

function variantParameters(model: LocalModelVariant): number {
	const match = /^(?:(\d+)x)?(\d+(?:\.\d+)?)([mb])(?=$|[-_.])/i.exec(variantLabel(model.id));
	return match ? Number(match[1] ?? 1) * Number(match[2]) * (match[3].toLowerCase() === "b" ? 1_000 : 1) : 0;
}

function countVariantFits(models: readonly LocalModelVariant[], system: LocalModelSystem) {
	const counts = { ready: 0, limited: 0, blocked: 0 };
	for (const model of models) {
		const fit = localModelFit(model, system);
		if (fit === "unavailable") counts.blocked++;
		else if (fit === "unknown" || fit === "weak") counts.limited++;
		else counts.ready++;
	}
	return counts;
}

const VariantFitCounts = memo(function VariantFitCounts({
	models,
	system,
	format,
}: {
	models: readonly LocalModelVariant[];
	system: LocalModelSystem;
	format: Intl.NumberFormat;
}) {
	const t = useT();
	const counts = countVariantFits(models, system);
	const labels = {
		ready: format.format(counts.ready),
		limited: format.format(counts.limited),
		blocked: format.format(counts.blocked),
	};
	const label = t("localModels.fitCounts", labels);
	return (
		<span className="omp-local-fit-counts" role="img" aria-label={label} title={label}>
			{FIT_SEGMENTS.map(({ key, icon: Icon }) => (
				<span key={key} data-category={key}>
					<Icon size={12} aria-hidden="true" />
					{labels[key]}
				</span>
			))}
		</span>
	);
});

function useVariantPage(api: Window["omp"]["localModels"], families: readonly OllamaFamily[]) {
	const [page, setPage] = useState<{
		families: readonly OllamaFamily[];
		results: Map<string, Result<LocalModelVariant[]>>;
	}>();
	const loadFamily = useRef<(name: string, retry?: boolean) => Promise<void>>(undefined);
	useEffect(() => {
		const requests = new Map<string, Promise<void>>();
		let current = true;
		function record(name: string, result?: Result<LocalModelVariant[]>) {
			if (!current) return;
			setPage(previous => {
				const results = new Map(previous?.families === families ? previous.results : undefined);
				if (result) results.set(name, result);
				else results.delete(name);
				return { families, results };
			});
		}
		function load(name: string, retry = false): Promise<void> {
			const pending = requests.get(name);
			if (pending && !retry) return pending;
			if (retry) record(name);
			const request = api.variants(name).then(
				data => record(name, { data }),
				cause => {
					if (!current) return;
					console.error("Local model versions request failed", name, describeError(cause));
					record(name, { error: true });
				},
			);
			requests.set(name, request);
			return request;
		}
		loadFamily.current = load;
		let index = 0;
		const worker = async () => {
			while (current && index < families.length) await load(families[index++].name);
		};
		for (let i = 0; i < Math.min(families.length, 4); i++) void worker();
		return () => {
			current = false;
			loadFamily.current = undefined;
		};
	}, [api, families]);
	return {
		results: page?.families === families ? page.results : undefined,
		prioritize: (name: string) => void loadFamily.current?.(name),
		retry: (name: string) => void loadFamily.current?.(name, true),
	};
}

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
	const [{ search, debounce, filterRevision }, setSearchRequest] = useState({
		search: DEFAULT_LOCAL_MODEL_SEARCH,
		debounce: false,
		filterRevision: 0,
	});
	const [installedOnly, setInstalledOnly] = useState(false);
	const [catalog, setCatalog] = useState<{ search: OllamaSearch; result: Result<OllamaSearchPage> }>();
	const [pagination, setPagination] = useState<{ filterRevision: number; page: number; nextPage?: number }>();
	const pageFrontier = useRef<typeof pagination>(undefined);
	const [familyName, setFamilyName] = useState<string>();
	const [tagId, setTagId] = useState<string>();
	const [system, setSystem] = useState<LocalModelSystem>();
	const [inspectionError, setInspectionError] = useState(false);
	const [gpuPending, setGpuPending] = useState<string>();
	const [gpuSaveError, setGpuSaveError] = useState(false);
	const [error, setError] = useState<{ id: string; key: "failed" | "sessionBusy" }>();
	const [activating, setActivating] = useState<string>();
	const [removeId, setRemoveId] = useState<string>();
	const [removing, setRemoving] = useState(false);
	const [removeError, setRemoveError] = useState<"inUse" | "downloading" | "failed">();
	const [downloads, setDownloads] = useState<LocalModelDownloads>();
	const [downloadError, setDownloadError] = useState(false);
	const [pending, setPending] = useState(() => new Map<string, "enqueue" | "cancel">());
	const [turboPending, setTurboPending] = useState<boolean>();
	const inspect = useRef<(() => Promise<void>) | null>(null);
	const downloadsTitle = useId();
	const turboHelp = useId();
	const fastHelp = useId();
	const gpuHelp = useId();
	const active = useRef<string | null>(null);
	const catalogList = useRef<HTMLUListElement>(null);
	const details = useRef<HTMLElement>(null);
	const api = window.omp.localModels;

	useEffect(() => {
		let inspection = 0;
		let receivedPush = false;
		const completed = new Set<string>();
		const refreshInspection = () => {
			const request = ++inspection;
			return api.inspect().then(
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
			unsubscribe();
			unsubscribeRemoved();
		};
	}, [api]);

	const probeDevices = Boolean(system?.gpu && system.runtimeInstalled);
	useEffect(() => {
		const refresh = inspect.current;
		if (!probeDevices) return;
		void api.discoverGpus().then(
			() => {
				if (inspect.current === refresh) void refresh?.();
			},
			cause => console.error("Local inference device discovery failed", describeError(cause)),
		);
	}, [api, probeDevices]);

	const catalogResult = catalog?.search === search ? catalog.result : undefined;
	const currentPagination = pagination?.filterRevision === filterRevision ? pagination : undefined;
	const availableThrough = currentPagination?.page ?? 0;
	const firstPage = search.page - ((search.page - 1) % OLLAMA_PAGE_WINDOW);
	const endOfWindow = firstPage + OLLAMA_PAGE_WINDOW - 1;
	const lastPage = Math.min(endOfWindow, Math.max(search.page, availableThrough));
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
	const { results: versions, prioritize: prioritizeVersions, retry: retryVersions } = useVariantPage(api, families);
	const tagResult = name ? versions?.get(name) : undefined;
	const catalogVariants = tagResult?.data ?? EMPTY_VARIANTS;
	const variants = useMemo(() => {
		const localOnly = downloaded.filter(
			model => model.id.startsWith(`${name}:`) && !catalogVariants.some(variant => variant.id === model.id),
		);
		const models = localOnly.length ? [...catalogVariants, ...localOnly] : catalogVariants;
		const parametersByManifest = new Map<string, number>();
		const entries = models.map(model => {
			const parameters = variantParameters(model);
			if (parameters && model.manifestId) parametersByManifest.set(model.manifestId, parameters);
			return { model, parameters, fit: system ? localModelFit(model, system) : undefined };
		});
		for (const entry of entries) {
			// The registry lists aliases (e.g. latest) as separate versions of the same manifest.
			if (!entry.parameters && entry.model.manifestId) {
				entry.parameters = parametersByManifest.get(entry.model.manifestId) ?? 0;
			}
		}
		// Parameter count is a quality hint within one family. Download size is a proxy for precision at equal size.
		return entries.sort((a, b) => b.parameters - a.parameters || b.model.bytes - a.model.bytes);
	}, [catalogVariants, downloaded, name, system]);
	const chatUnsupported =
		family?.capabilities.some(capability => capability === "embedding" || capability === "decision") &&
		!family.capabilities.some(capability => capability === "tools" || capability === "thinking");
	let best = variants[0];
	for (const entry of variants) {
		const preferred = installedOnly && installedIds.has(entry.model.id);
		const bestPreferred = installedOnly && installedIds.has(best.model.id);
		if (
			preferred !== bestPreferred ? preferred : FIT_ORDER[entry.fit ?? "unknown"] < FIT_ORDER[best.fit ?? "unknown"]
		) {
			best = entry;
		}
	}
	const recommended =
		!chatUnsupported && best?.fit && FIT_ORDER[best.fit] < FIT_ORDER.unknown ? best.model : undefined;
	const choice = variants.find(({ model }) => model.id === tagId) ?? best;
	const selected = choice?.model;
	const requirements = selected && localModelRequirements(selected);
	const graphics = system?.graphics;
	const unified = graphics?.kind === "unified";
	const showVram = graphics?.kind === "dedicated" || graphics?.kind === "unknown";
	const installed = selected && installedIds.has(selected.id);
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
		function frontier() {
			const entry = pageFrontier.current;
			return entry?.filterRevision === filterRevision ? entry : undefined;
		}
		function recordPage(page: number, data: OllamaSearchPage) {
			const confirmed = data.families.length ? page : page - 1;
			if (!data.nextPage || confirmed >= (frontier()?.page ?? 0)) {
				const entry = { filterRevision, page: confirmed, nextPage: data.nextPage };
				pageFrontier.current = entry;
				setPagination(entry);
			}
		}
		const timeout = setTimeout(
			() => {
				void api.search(search).then(
					async data => {
						if (!current) return;
						setCatalog({ search, result: { data } });
						recordPage(search.page, data);
						// Reveal only confirmed pages. The main process shares these requests with its warm cache.
						let next = frontier()?.nextPage;
						while (current && next !== undefined && next <= endOfWindow) {
							const result = await api.search({ ...search, page: next }).catch(() => undefined);
							if (!current || !result) return;
							recordPage(next, result);
							next = result.nextPage;
						}
					},
					cause => {
						if (!current) return;
						console.error("Local model catalog request failed", describeError(cause));
						setCatalog({ search, result: { error: true } });
					},
				);
			},
			debounce ? 250 : 0,
		);
		return () => {
			current = false;
			clearTimeout(timeout);
		};
	}, [api, debounce, endOfWindow, filterRevision, installedOnly, search]);

	function updateSearch(patch: Partial<OllamaSearch> = {}) {
		setSearchRequest(previous => ({
			search: { ...previous.search, page: 1, ...patch },
			debounce: "query" in patch,
			filterRevision: patch.page === undefined ? previous.filterRevision + 1 : previous.filterRevision,
		}));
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

	function choose(next: string) {
		prioritizeVersions(next);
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

	async function changeGpu(id: string) {
		const refresh = inspect.current;
		setGpuSaveError(false);
		setGpuPending(id);
		try {
			await api.setGpu(id);
			if (inspect.current === refresh) await refresh?.();
		} catch (cause) {
			console.error("Could not change local inference device", describeError(cause));
			if (inspect.current === refresh) setGpuSaveError(true);
		} finally {
			if (inspect.current === refresh) setGpuPending(undefined);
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
	const hasNextPage = search.page < availableThrough || currentPagination?.nextPage === search.page + 1;
	return (
		<section className="omp-local-models" aria-label={t("localModels.title")}>
			<header className="omp-local-header">
				<Button variant="ghost" size="sm" onClick={onBack}>
					<ArrowLeft size={16} aria-hidden="true" /> {t("localModels.back")}
				</Button>
				{system?.gpu && (
					<div className="omp-local-gpu">
						<label>
							<span>{t("localModels.gpuDevice")}</span>
							<select
								aria-describedby={system.gpu.restartRequired || gpuSaveError ? gpuHelp : undefined}
								disabled={gpuPending !== undefined}
								value={gpuPending ?? system.gpu.selected}
								onChange={event => void changeGpu(event.currentTarget.value)}
							>
								<option value="auto">{t("localModels.gpuAuto")}</option>
								{system.gpu.options.map(gpu => (
									<option key={gpu.id} value={gpu.id}>
										{gpu.name} · {gpu.backend.toUpperCase()}
										{!gpu.integrated && gpu.bytes ? ` · ${formatSize(gpu.bytes / 2 ** 30, "GiB")}` : ""}
									</option>
								))}
								<option value="cpu">{t("localModels.gpuCpu")}</option>
							</select>
						</label>
						{gpuSaveError ? (
							<p id={gpuHelp} className="text-(--omp-error)" role="alert">
								{t("localModels.gpuSaveFailed")}
							</p>
						) : system.gpu.restartRequired ? (
							<p id={gpuHelp} role="status">
								{t("localModels.gpuRestart")}
							</p>
						) : null}
					</div>
				)}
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
						{families.map(entry => {
							const models = versions?.get(entry.name)?.data;
							return (
								<li key={entry.name}>
									<button
										className="omp-local-row"
										type="button"
										aria-pressed={name === entry.name}
										onClick={() => choose(entry.name)}
									>
										<span className="omp-local-row-name">{entry.name}</span>
										{models && system && (
											<VariantFitCounts models={models} system={system} format={numberFormat} />
										)}
										{entry.description && (
											<span className="omp-local-row-description" dir="auto">
												{entry.description}
											</span>
										)}
										<CapabilityBadges capabilities={entry.capabilities} />
									</button>
								</li>
							);
						})}
					</ul>
					{!installedOnly && (search.page > 1 || hasNextPage) && (
						<nav className="omp-local-pages" aria-label={t("localModels.browse")}>
							<Button
								variant="ghost"
								size="sm"
								aria-label={t("localModels.previous")}
								disabled={search.page === 1}
								onClick={() => updateSearch({ page: search.page - 1 })}
							>
								<ArrowLeft size={16} aria-hidden="true" />
							</Button>
							{Array.from({ length: lastPage - firstPage + 1 }, (_, index) => {
								const page = firstPage + index;
								const label = numberFormat.format(page);
								return (
									<Button
										key={page}
										variant={page === search.page ? "secondary" : "ghost"}
										size="sm"
										aria-label={t("localModels.page", { page: label })}
										aria-current={page === search.page ? "page" : undefined}
										onClick={() => {
											if (page !== search.page) updateSearch({ page });
										}}
									>
										{label}
									</Button>
								);
							})}
							<Button
								variant="ghost"
								size="sm"
								aria-label={t("localModels.next")}
								disabled={!hasNextPage}
								onClick={() => updateSearch({ page: search.page + 1 })}
							>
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
									<Button variant="ghost" size="sm" onClick={() => retryVersions(family.name)}>
										{t("common.retry")}
									</Button>
								</div>
							)}
							{tagResult?.data?.length === 0 && variants.length === 0 && <p>{t("localModels.noTags")}</p>}
						</>
					)}
					{selected && requirements && (
						<>
							<div className="omp-local-overview">
								{choice?.fit || inspectionError ? (
									<FitBadge fit={choice?.fit ?? "unknown"} />
								) : (
									<Spinner size="sm" />
								)}
								<dl className="omp-local-specs">
									<div>
										<dt>{t("localModels.downloadSize")}</dt>
										<dd>{formatVariantSize(selected)}</dd>
									</div>
									<div>
										<dt>{t("localModels.contextWindow")}</dt>
										<dd>{formatSize(requirements.context / 1024, "K")}</dd>
									</div>
								</dl>
								<details className="omp-local-requirements">
									<summary className="cursor-pointer">{t("localModels.requirements")}</summary>
									<dl className="omp-local-specs">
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
									</dl>
									{system && (
										<>
											<h4>{t("localModels.yourMachine")}</h4>
											<dl className="omp-local-specs">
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
												{system.freeDiskBytes !== null && (
													<div>
														<dt>{t("localModels.freeDisk")}</dt>
														<dd>{formatBytes(system.freeDiskBytes)}</dd>
													</div>
												)}
											</dl>
											{system.supported && !system.runtimeInstalled && (
												<p className="omp-local-description">
													{t("localModels.runtimeSetup", { size: formatBytes(system.setupDiskBytes) })}
												</p>
											)}
										</>
									)}
									<p className="omp-local-description">
										{t("localModels.estimate", { context: formatSize(requirements.context / 1024, "K") })}
									</p>
								</details>
							</div>
							<div className="omp-local-variants">
								<h4>{t("localModels.variant")}</h4>
								<p className="omp-local-description">{t("localModels.variantOrder")}</p>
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
												<span className="omp-local-variant-name">
													{variantLabel(model.id)}
													{model === recommended && (
														<span className="omp-local-recommended">{t("localModels.recommended")}</span>
													)}
												</span>
												<span className="omp-local-size">
													{installedIds.has(model.id)
														? t("localModels.installed")
														: formatVariantSize(model)}
												</span>
												{(fit || inspectionError) && <FitBadge fit={fit ?? "unknown"} />}
											</button>
										</li>
									))}
								</ul>
							</div>
						</>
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
