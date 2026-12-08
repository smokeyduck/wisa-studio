import { statfs } from "node:fs/promises";
import { totalmem } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import {
	DEFAULT_LOCAL_MODEL_SEARCH,
	LOCAL_MODEL_CONTEXT_WINDOW,
	LOCAL_MODEL_KEEP_ALIVE_SECONDS,
	LOCAL_MODEL_PROVIDER,
	type LocalModelDownload,
	type LocalModelDownloads,
	type LocalModelGpu,
	type LocalModelGpuInventory,
	type LocalModelGraphics,
	type LocalModelRemoval,
	type LocalModelSystem,
	type LocalModelVariant,
} from "../shared/local-models";
import type { ModelInfo } from "../shared/rpc-types";
import { inspectLocalModelGraphics, preferCudaUuid } from "./local-model-hardware";
import { createLocalModelRuntime } from "./local-model-runtime";
import { ensureLocalModelProvider, listModelsProviders, listRegisteredLocalModelIds } from "./models-config";
import { OllamaLibrary, registryDownloadParts, splitOllamaId } from "./ollama-library";
import { writeRuntimeLog } from "./runtime-log";

type Progress = (update: Omit<LocalModelDownload, "id">) => void;
interface DownloadJob {
	state: LocalModelDownload;
	controller?: AbortController;
	remaining: number;
}

const MAX_JOBS = 24;
const FAST_KEEP_ALIVE = 30 * 60;
const probeTimeout = () => AbortSignal.timeout(5000);

async function fetchOllama(
	origin: string,
	route: "tags" | "pull" | "show" | "ps" | "chat" | "delete",
	signal: AbortSignal,
	id?: string,
	keepAlive?: number,
): Promise<Response> {
	const response = await fetch(`${origin}/api/${route}`, {
		redirect: "error",
		signal,
		...(id === undefined
			? {}
			: {
					method: route === "delete" ? "DELETE" : "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						model: id,
						...(route === "pull" ? { stream: true } : route === "chat" ? { messages: [], stream: false } : {}),
						...(keepAlive === undefined ? {} : { keep_alive: keepAlive }),
					}),
				}),
	});
	if (!response.ok) {
		await response.body?.cancel();
		throw new Error(`Ollama /api/${route}: HTTP ${response.status}`);
	}
	return response;
}

async function installedModels(origin: string, signal: AbortSignal): Promise<LocalModelVariant[]> {
	const data: unknown = await (await fetchOllama(origin, "tags", signal)).json();
	if (!data || typeof data !== "object" || !("models" in data) || !Array.isArray(data.models)) {
		throw new Error("Ollama returned an invalid model list.");
	}
	const models: LocalModelVariant[] = [];
	for (const entry of data.models as unknown[]) {
		if (
			entry &&
			typeof entry === "object" &&
			"model" in entry &&
			typeof entry.model === "string" &&
			"size" in entry &&
			typeof entry.size === "number" &&
			entry.size > 0
		) {
			models.push({ id: entry.model, bytes: entry.size });
		}
	}
	return models;
}

async function chatContext(origin: string, id: string, signal: AbortSignal): Promise<number> {
	const data: unknown = await (await fetchOllama(origin, "show", signal, id)).json();
	if (!data || typeof data !== "object" || !("capabilities" in data) || !Array.isArray(data.capabilities)) {
		throw new Error("Ollama did not report capabilities for this model.");
	}
	if (!data.capabilities.includes("completion")) throw new Error("This model does not generate chat replies.");
	if ("serving_context_length" in data) {
		const context = data.serving_context_length;
		if (typeof context === "number" && Number.isSafeInteger(context) && context > 0) return context;
	}
	if ("model_info" in data && data.model_info && typeof data.model_info === "object") {
		const info = data.model_info as Record<string, unknown>;
		const architecture = info["general.architecture"];
		const reported = typeof architecture === "string" ? info[`${architecture}.context_length`] : undefined;
		if (typeof reported === "number" && Number.isSafeInteger(reported) && reported > 0) {
			return Math.min(LOCAL_MODEL_CONTEXT_WINDOW, reported);
		}
	}
	return LOCAL_MODEL_CONTEXT_WINDOW;
}

async function pullModel(
	origin: string,
	id: string,
	parts: ReadonlyMap<string, number>,
	total: number,
	signal: AbortSignal,
	progress: Progress,
): Promise<void> {
	const response = await fetchOllama(origin, "pull", signal, id);
	if (!response.body) throw new Error("Ollama returned no download stream.");
	const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
	let pending = "";
	let lastProgress = 0;
	const layerBytes = new Map<string, number>();
	let modelBytes = 0;
	let sampleBytes = 0;
	let lastSample = performance.now();
	let determinate = total > 0;
	let phase: LocalModelDownload["phase"] = "checking";
	const setPhase = (next: "verifying" | "registering") => {
		if (phase === next) return;
		phase = next;
		progress(determinate ? { phase, total, completed: total } : { phase });
	};
	const accept = (record: string): boolean => {
		if (!record.trim()) return false;
		const item: unknown = JSON.parse(record);
		if (!item || typeof item !== "object") throw new Error("Ollama returned an invalid download record.");
		if ("error" in item && typeof item.error === "string") throw new Error(item.error);
		if (!("status" in item) || typeof item.status !== "string") return false;
		if (item.status === "success") return true;
		if (item.status.startsWith("verifying")) setPhase("verifying");
		else if (item.status === "writing manifest") setPhase("registering");
		else if (item.status.startsWith("pulling") && item.status !== "pulling manifest") {
			const now = performance.now();
			if ("digest" in item && typeof item.digest === "string" && "total" in item && "completed" in item) {
				const size = parts.get(item.digest);
				if (size === undefined || size !== item.total) determinate = false;
				else if (typeof item.completed === "number" && Number.isSafeInteger(item.completed)) {
					const previous = layerBytes.get(item.digest);
					const bytes = Math.min(size, Math.max(previous ?? 0, item.completed));
					const growth = bytes - (previous ?? 0);
					modelBytes += growth;
					// The first observation can include bytes resumed from disk.
					if (previous !== undefined) sampleBytes += growth;
					layerBytes.set(item.digest, bytes);
				}
			} else determinate = false;
			if (phase !== "pulling" || now - lastProgress >= 200) {
				phase = "pulling";
				const elapsed = now - lastSample;
				const bytesPerSecond = elapsed >= 200 ? Math.round((sampleBytes * 1000) / elapsed) : undefined;
				progress(determinate ? { phase, total, completed: modelBytes, bytesPerSecond } : { phase });
				lastProgress = now;
				if (elapsed >= 200) {
					lastSample = now;
					sampleBytes = 0;
				}
			}
		}
		return false;
	};
	try {
		while (true) {
			const { done, value } = await reader.read();
			if (done) break;
			pending += value;
			let start = 0;
			for (let end = pending.indexOf("\n", start); end !== -1; end = pending.indexOf("\n", start)) {
				if (accept(pending.slice(start, end))) return;
				start = end + 1;
			}
			pending = pending.slice(start);
			if (pending.length > 64 * 1024) throw new Error("Ollama returned an invalid download record.");
		}
	} finally {
		void reader.cancel().catch(() => {});
		reader.releaseLock();
	}
	if (!accept(pending)) throw new Error("Ollama ended the download before confirming success.");
}

const gpuPreference = z.union([
	z.enum(["auto", "cpu"]),
	z.object({
		id: z.string(),
		name: z.string(),
		backend: z.enum(["cuda", "rocm", "vulkan"]),
		filterId: z.string().regex(/^[\da-zA-Z-]+$/),
		bytes: z.number().positive().optional(),
		integrated: z.boolean().optional(),
		pciId: z.string().optional(),
	}),
]);
type GpuPreference = z.infer<typeof gpuPreference>;

function gpuId(gpu: GpuPreference): string {
	return typeof gpu === "string" ? gpu : gpu.id;
}

export class LocalModels {
	readonly #runtime;
	readonly #userData: string;
	readonly #baseUrl: string;
	readonly #abort = new AbortController();
	readonly #library = new OllamaLibrary(this.#abort.signal);
	#origin: string | undefined;
	readonly #jobs = new Map<string, DownloadJob>();
	readonly #removing = new Set<string>();
	readonly #publish: (snapshot: LocalModelDownloads) => void;
	readonly #saveTurbo: (enabled: boolean) => void;
	#turbo: boolean;
	#running = 0;
	#warmQueue = Promise.resolve();
	#fastModels: Set<string>;
	readonly #saveFastModels: (ids: string[]) => void;
	#hardware?: Promise<LocalModelGpuInventory>;
	#discovery?: Promise<void>;
	#detected?: LocalModelGpu[];
	#gpu: GpuPreference;
	readonly #saveGpu: (value: GpuPreference) => void;

	constructor(
		userData: string,
		turbo: boolean,
		saveTurbo: (enabled: boolean) => void,
		publish: (snapshot: LocalModelDownloads) => void,
		fastModels: { ids: unknown; save: (ids: string[]) => void },
		gpu: { value: unknown; save: (value: GpuPreference) => void },
	) {
		this.#turbo = turbo;
		this.#saveTurbo = saveTurbo;
		this.#publish = publish;
		const ids: unknown[] = Array.isArray(fastModels.ids) ? fastModels.ids : [];
		this.#fastModels = new Set(ids.filter(id => typeof id === "string"));
		this.#saveFastModels = fastModels.save;
		this.#userData = userData;
		this.#gpu = process.platform === "darwin" ? "auto" : (gpuPreference.safeParse(gpu.value).data ?? "auto");
		this.#saveGpu = gpu.save;
		this.#runtime = createLocalModelRuntime(join(userData, "ollama"), () => this.#gpu);
		// Core uses the configured URL for inference and strips /v1 for Ollama discovery.
		this.#baseUrl = `${this.#runtime.origin}/v1`;
	}

	search(options: unknown) {
		return this.#library.search(options);
	}

	variants(family: unknown) {
		return this.#library.variants(family);
	}

	warmCatalog(): void {
		if (this.#abort.signal.aborted || !this.#runtime.supported) return;
		void this.search(DEFAULT_LOCAL_MODEL_SEARCH).catch(() => {});
	}

	#inspectHardware(): Promise<LocalModelGpuInventory> {
		this.#hardware ??= inspectLocalModelGraphics(this.#abort.signal);
		return this.#hardware;
	}

	get #canSelectGpu(): boolean {
		return this.#runtime.supported && (process.platform === "win32" || process.platform === "linux");
	}

	async discoverGpus(): Promise<void> {
		if (!this.#canSelectGpu || !this.#runtime.installed()) return;
		this.#discovery ??= Promise.all([this.#runtime.discoverGpus(this.#abort.signal), this.#inspectHardware()])
			.then(([detected, host]) => {
				this.#detected = detected.map(gpu => preferCudaUuid(gpu, host.gpus));
			})
			.catch(error => {
				if (!this.#abort.signal.aborted) writeRuntimeLog({ source: "local-models", message: String(error) });
				this.#discovery = undefined;
			});
		await this.#discovery;
	}

	async setGpu(id: unknown): Promise<void> {
		if (!this.#canSelectGpu || typeof id !== "string") throw new Error("Invalid local inference device.");
		const host = await this.#inspectHardware();
		const gpu = id === "auto" || id === "cpu" ? id : (this.#detected ?? host.gpus).find(entry => entry.id === id);
		if (!gpu) throw new Error("Local inference device not found.");
		this.#saveGpu(gpu);
		this.#gpu = gpu;
	}

	async inspect(): Promise<LocalModelSystem> {
		const [disk, installed, host] = await Promise.all([
			statfs(this.#userData).catch(() => null),
			this.#origin ? installedModels(this.#origin, probeTimeout()).catch(() => []) : [],
			this.#inspectHardware(),
		]);
		let graphics: LocalModelGraphics = host.graphics;
		let gpu: LocalModelSystem["gpu"];
		if (this.#canSelectGpu) {
			const options = this.#detected ?? host.gpus;
			const selected = gpuId(this.#gpu);
			const applied = this.#runtime.appliedGpu();
			gpu = { options, selected, restartRequired: applied !== undefined && applied !== selected };
			if (this.#gpu === "cpu") graphics = { kind: "cpu" };
			else if (this.#gpu === "auto") {
				if (this.#detected) {
					let max = 0;
					let totalBytes = 0;
					let unknown = false;
					for (const device of this.#detected) {
						if (device.integrated) continue;
						if (device.bytes === undefined) unknown = true;
						else {
							max = Math.max(max, device.bytes);
							totalBytes += device.bytes;
						}
					}
					graphics = max
						? { kind: "dedicated", bytes: max, totalBytes: unknown ? undefined : totalBytes }
						: { kind: unknown ? "unknown" : "cpu" };
				}
			} else {
				const device = options.find(option => option.id === selected) ?? this.#gpu;
				if (device.integrated) graphics = { kind: "unified" };
				else if (device.bytes) graphics = { kind: "dedicated", bytes: device.bytes };
				else graphics = { kind: "unknown" };
				if (!options.some(option => option.id === selected)) gpu.options = [...options, device];
			}
		}
		return {
			memoryBytes: totalmem(),
			freeDiskBytes: disk ? disk.bsize * disk.bavail : null,
			graphics,
			gpu,
			supported: this.#runtime.supported,
			runtimeInstalled: this.#runtime.installed(),
			setupDiskBytes: this.#runtime.setupDiskBytes,
			installedModels: installed,
			registeredModelIds: installed.length
				? listRegisteredLocalModelIds(this.#baseUrl).filter(id => installed.some(model => model.id === id))
				: [],
			fastResponseModelIds: this.fastResponseModels(),
		};
	}

	async restore(): Promise<void> {
		if (
			this.#runtime.installed() &&
			listModelsProviders().some(
				provider =>
					provider.id === LOCAL_MODEL_PROVIDER &&
					provider.baseUrl === this.#baseUrl &&
					provider.discovery?.type === "ollama",
			)
		) {
			this.#origin = await this.#runtime.start();
		}
	}

	/** Load only the selected managed model; never submit a synthetic prompt. */
	async preloadModel(model: Pick<ModelInfo, "provider" | "baseUrl" | "id">, isCurrent: () => boolean): Promise<void> {
		if (model.provider !== LOCAL_MODEL_PROVIDER || model.baseUrl !== this.#baseUrl) return;
		await this.#queueWarm(async () => {
			if (isCurrent()) {
				const { id } = model;
				await this.#keepWarm(id, this.#fastModels.has(id) ? FAST_KEEP_ALIVE : undefined, true, isCurrent);
			}
		});
	}

	fastResponseModels(): string[] {
		return [...this.#fastModels];
	}

	setFastResponse(value: unknown, enabled: unknown): Promise<void> {
		const [family, tag] = splitOllamaId(value);
		const id = `${family}:${tag}`;
		if (
			typeof enabled !== "boolean" ||
			this.isRemoving(id) ||
			!listRegisteredLocalModelIds(this.#baseUrl).includes(id)
		) {
			throw new Error("Fast response is only available for registered local models.");
		}
		return this.#queueWarm(async () => {
			if (this.#fastModels.has(id) !== enabled) {
				await this.#keepWarm(id, enabled ? FAST_KEEP_ALIVE : LOCAL_MODEL_KEEP_ALIVE_SECONDS, enabled);
				const ids = enabled ? [...this.#fastModels, id] : [...this.#fastModels].filter(value => value !== id);
				this.#saveFastModels(ids);
				this.#fastModels = new Set(ids);
			}
		});
	}

	isRemoving(id: string): boolean {
		return this.#removing.has(id.toLowerCase());
	}

	async remove(
		value: unknown,
		isInUse: (id: string, baseUrl: string) => Promise<boolean>,
	): Promise<LocalModelRemoval> {
		const [family, tag] = splitOllamaId(value);
		const id = `${family}:${tag}`;
		const key = id.toLowerCase();
		const origin = this.#origin;
		if (!origin || this.isRemoving(id)) throw new Error("Local model removal is unavailable.");
		for (const [jobId, job] of this.#jobs) {
			if (jobId.toLowerCase() === key && (job.controller || job.state.phase === "queued")) return "downloading";
		}
		this.#removing.add(key);
		try {
			if (await isInUse(id, this.#baseUrl)) return "inUse";
			return await this.#queueWarm(async () => {
				const signal = AbortSignal.any([this.#abort.signal, AbortSignal.timeout(30_000)]);
				const response = await fetchOllama(origin, "delete", signal, id);
				await response.body?.cancel();
				for (const jobId of this.#jobs.keys()) {
					if (jobId.toLowerCase() === key) this.#jobs.delete(jobId);
				}
				if (this.#fastModels.has(id)) {
					this.#fastModels.delete(id);
					this.#saveFastModels(this.fastResponseModels());
				}
				this.#publish(this.downloads());
				return "removed" as const;
			});
		} finally {
			this.#removing.delete(key);
		}
	}

	/** If Ollama evicted a runner, restore its longer lifetime after the next real inference. */
	retainFastModel(id: string): void {
		if (!this.#fastModels.has(id)) return;
		void this.#queueWarm(async () => {
			if (this.#fastModels.has(id)) await this.#keepWarm(id, FAST_KEEP_ALIVE, false);
		}).catch(error => {
			if (!this.#abort.signal.aborted) writeRuntimeLog({ source: "local-models", message: String(error) });
		});
	}

	#queueWarm<T>(operation: () => Promise<T>): Promise<T> {
		const run = this.#warmQueue.then(operation);
		this.#warmQueue = run.then(
			() => {},
			() => {},
		);
		return run;
	}

	async #keepWarm(
		id: string,
		keepAlive: number | undefined,
		preload: boolean,
		isCurrent?: () => boolean,
	): Promise<void> {
		const origin = this.#origin;
		if (
			!origin ||
			this.#abort.signal.aborted ||
			this.isRemoving(id) ||
			!listRegisteredLocalModelIds(this.#baseUrl).includes(id)
		) {
			return;
		}
		const signal = AbortSignal.any([this.#abort.signal, probeTimeout()]);
		const running = (await (await fetchOllama(origin, "ps", signal)).json()) as {
			models: { model: string; expires_at: string }[];
		};
		if (isCurrent && !isCurrent()) return;
		const current = running.models.find(model => model.model === id);
		if (current) {
			if (keepAlive === undefined) return;
			if (
				keepAlive === FAST_KEEP_ALIVE &&
				Date.parse(current.expires_at) - Date.now() > LOCAL_MODEL_KEEP_ALIVE_SECONDS * 1000
			) {
				return;
			}
		} else if (!preload || running.models.length > 0) {
			return; // Do not evict another model just to preload this one.
		}
		const loadSignal = AbortSignal.any([this.#abort.signal, AbortSignal.timeout(90_000)]);
		const response = await fetchOllama(origin, "chat", loadSignal, id, keepAlive);
		await response.body?.cancel();
	}

	downloads(): LocalModelDownloads {
		return { turbo: this.#turbo, jobs: Array.from(this.#jobs.values(), job => job.state) };
	}

	setTurbo(value: unknown): void {
		if (typeof value !== "boolean") throw new Error("Invalid download mode.");
		if (value === this.#turbo) return;
		this.#saveTurbo(value);
		this.#turbo = value;
		this.#publish(this.downloads());
		this.#drain();
	}

	enqueue(value: unknown): void {
		const [family, tag] = splitOllamaId(value);
		const id = `${family}:${tag}`;
		if (!this.#runtime.supported) throw new Error("Local models aren't supported on this system.");
		this.#abort.signal.throwIfAborted();
		if (this.isRemoving(id)) throw new Error("This model is being removed.");
		const previous = this.#jobs.get(id);
		if (previous?.controller || previous?.state.phase === "queued") return;
		this.#jobs.delete(id);
		if (this.#jobs.size >= MAX_JOBS) {
			for (const [key, job] of this.#jobs) {
				if (job.controller || job.state.phase === "queued") continue;
				this.#jobs.delete(key);
				break;
			}
			if (this.#jobs.size >= MAX_JOBS) throw new Error("The local model download queue is full.");
		}
		this.#jobs.set(id, { state: { id, phase: "queued" }, remaining: 0 });
		this.#publish(this.downloads());
		this.#drain();
	}

	cancel(id: unknown): void {
		if (typeof id !== "string") throw new Error("Invalid local model ID.");
		const job = this.#jobs.get(id);
		if (job?.state.phase === "queued") this.#update(job, { phase: "stopped" });
		else if (job?.controller && !job.controller.signal.aborted) {
			this.#update(job, { phase: "stopping" });
			job.controller.abort();
		}
	}

	#update(job: DownloadJob, update: Omit<LocalModelDownload, "id">): void {
		job.state = { id: job.state.id, ...update };
		if (!this.#abort.signal.aborted) this.#publish(this.downloads());
	}

	#drain(): void {
		if (this.#abort.signal.aborted) return;
		const limit = this.#turbo ? 4 : 2;
		for (const job of this.#jobs.values()) {
			if (this.#running >= limit) break;
			if (job.state.phase !== "queued") continue;
			const controller = new AbortController();
			job.controller = controller;
			this.#running++;
			this.#update(job, { phase: "checking" });
			void this.#run(job, AbortSignal.any([this.#abort.signal, controller.signal]));
		}
	}

	async #run(job: DownloadJob, signal: AbortSignal): Promise<void> {
		let terminal: "complete" | "stopped" | "failed";
		try {
			await this.#prepare(job, signal);
			terminal = "complete";
		} catch (error) {
			terminal = signal.aborted ? "stopped" : "failed";
			if (terminal === "failed") {
				writeRuntimeLog({
					source: "local-models",
					message: error instanceof Error ? error.message : String(error),
				});
			}
		}
		job.controller = undefined;
		job.remaining = 0;
		this.#running--;
		const { total, completed } = job.state;
		this.#update(job, terminal === "complete" ? { phase: terminal, total, completed } : { phase: terminal });
		this.#drain();
	}

	async #prepare(job: DownloadJob, signal: AbortSignal): Promise<void> {
		const { id } = job.state;
		const [family, tag] = splitOllamaId(id);
		if (listModelsProviders().some(provider => provider.id === LOCAL_MODEL_PROVIDER)) {
			ensureLocalModelProvider(this.#baseUrl);
		}
		const progress: Progress = update => {
			if (!signal.aborted) this.#update(job, update);
		};
		const start = async () => {
			this.#origin = await this.#runtime.start(
				(phase, total, completed) => progress({ phase, total, completed }),
				signal,
			);
			return this.#origin;
		};
		const probeSignal = () => AbortSignal.any([signal, probeTimeout()]);
		let origin = this.#runtime.installed() ? await start() : undefined;
		const installed = origin ? await installedModels(origin, probeSignal()) : [];
		if (!installed.some(model => model.id === id)) {
			const parts = await registryDownloadParts(family, tag, signal);
			let bytes = 0;
			for (const size of parts.values()) bytes += size;
			const disk = await statfs(this.#userData).catch(() => null);
			signal.throwIfAborted();
			let reserved = this.#runtime.installed() ? 0 : this.#runtime.setupDiskBytes;
			for (const other of this.#jobs.values()) reserved += other.remaining;
			if (disk && disk.bsize * disk.bavail < bytes + reserved) {
				throw new Error("There is not enough free disk space for this model and the other downloads.");
			}
			job.remaining = bytes;
			origin ??= await start();
			progress({ phase: "checking" });
			await pullModel(origin, id, parts, bytes, signal, update => {
				if (update.completed !== undefined) job.remaining = bytes - update.completed;
				progress(update);
			});
			job.remaining = 0;
		}
		const { total } = job.state;
		progress({ phase: "registering", total, completed: total });
		const contextWindow = await chatContext(origin ?? (await start()), id, probeSignal());
		signal.throwIfAborted();
		ensureLocalModelProvider(this.#baseUrl, { id, contextWindow });
	}

	dispose(): void {
		this.#abort.abort();
		this.#runtime.dispose();
	}
}
