export const LOCAL_MODEL_PROVIDER = "wisa-local";
export const LOCAL_MODEL_KEEP_ALIVE_SECONDS = 15 * 60;
// Leave room for Core's system prompt, tool schemas, and conversation history.
export const LOCAL_MODEL_CONTEXT_WINDOW = 32 * 1024;

export const LOCAL_MODEL_CHANNELS = {
	inspect: "local-models:inspect",
	discoverGpus: "local-models:discover-gpus",
	gpu: "local-models:gpu",
	search: "local-models:search",
	variants: "local-models:variants",
	downloads: "local-models:downloads",
	enqueue: "local-models:enqueue",
	cancel: "local-models:cancel",
	remove: "local-models:remove",
	removed: "local-models:removed",
	turbo: "local-models:turbo",
	fastResponse: "local-models:fast-response",
	fastResponseModels: "local-models:fast-response-models",
	fastResponseChanged: "local-models:fast-response-changed",
	changed: "local-models:changed",
} as const;

export type LocalModelRemoval = "removed" | "inUse" | "downloading";

export const OLLAMA_CAPABILITIES = ["tools", "thinking", "vision", "embedding", "decision", "audio"] as const;
export type OllamaCapability = (typeof OLLAMA_CAPABILITIES)[number];
export const OLLAMA_SORTS = ["popular", "newest", "name", "context"] as const;
export type OllamaSort = (typeof OLLAMA_SORTS)[number];
export const OLLAMA_SIZES = ["", "8", "16", "32", "64", "over64"] as const;
export type OllamaSize = (typeof OLLAMA_SIZES)[number];
export const OLLAMA_PAGE_WINDOW = 6;

export interface OllamaSearch {
	query: string;
	capabilities: readonly OllamaCapability[];
	sort: OllamaSort;
	size: OllamaSize;
	page: number;
}

export const DEFAULT_LOCAL_MODEL_SEARCH: OllamaSearch = {
	query: "",
	capabilities: [],
	sort: "popular",
	size: "",
	page: 1,
};

export interface OllamaFamily {
	name: string;
	description: string;
	capabilities: OllamaCapability[];
	downloads?: string;
}

export interface OllamaSearchPage {
	families: OllamaFamily[];
	/** Ollama advertises one successor at a time, not a total page count. */
	nextPage?: number;
}

export interface LocalModelVariant {
	id: string;
	bytes: number;
	minBytes?: number;
	contextWindow?: number;
	manifestId?: string;
}

export function localModelRequirements(model: LocalModelVariant) {
	const weights = model.bytes / 2 ** 30;
	const context = Math.min(model.contextWindow ?? LOCAL_MODEL_CONTEXT_WINDOW, LOCAL_MODEL_CONTEXT_WINDOW);
	// Registry sizes are a proxy for weights; architecture and KV cache precision can change the real footprint.
	const workloadGiB = weights * 1.15 + 0.5 + 2 * (context / LOCAL_MODEL_CONTEXT_WINDOW);
	return { context, ramGiB: Math.ceil(workloadGiB + HOST_RESERVE_GIB), vramGiB: Math.ceil(workloadGiB + 0.5) };
}

const HOST_RESERVE_GIB = 3;

export type LocalModelGraphics =
	| { kind: "unified" | "cpu" | "unknown" }
	| { kind: "dedicated"; bytes: number; totalBytes?: number };

export interface LocalModelGpu {
	id: string;
	name: string;
	bytes?: number;
	backend: "cuda" | "rocm" | "vulkan";
	filterId: string;
	integrated?: boolean;
	pciId?: string;
}

export interface LocalModelGpuInventory {
	graphics: LocalModelGraphics;
	gpus: LocalModelGpu[];
}

export interface LocalModelGpuSettings {
	options: LocalModelGpu[];
	selected: string;
	restartRequired: boolean;
}

export interface LocalModelSystem {
	memoryBytes: number;
	freeDiskBytes: number | null;
	graphics: LocalModelGraphics;
	gpu?: LocalModelGpuSettings;
	supported: boolean;
	runtimeInstalled: boolean;
	setupDiskBytes: number;
	installedModels: LocalModelVariant[];
	registeredModelIds?: string[];
	fastResponseModelIds: string[];
}

export type LocalModelFit = "smooth" | "normal" | "weak" | "unavailable" | "unknown";

export function localModelFit(model: LocalModelVariant, system: LocalModelSystem): LocalModelFit {
	const modelBytes = system.installedModels.some(entry => entry.id === model.id) ? 0 : model.bytes;
	const neededDiskBytes = modelBytes + (system.runtimeInstalled ? 0 : system.setupDiskBytes);
	if (!system.supported || (system.freeDiskBytes !== null && system.freeDiskBytes < neededDiskBytes)) {
		return "unavailable";
	}
	const { ramGiB, vramGiB } = localModelRequirements(model);
	const memoryGiB = system.memoryBytes / 2 ** 30;
	const graphics = system.graphics;
	if (graphics.kind === "cpu") return memoryGiB >= ramGiB ? "weak" : "unavailable";
	if (graphics.kind === "unknown") return memoryGiB >= ramGiB ? "weak" : "unknown";
	if (graphics.kind === "unified") {
		if (memoryGiB < ramGiB) return "unavailable";
		// CPU and Metal draw from the same pool. Leave room for macOS instead of counting it twice.
		const gpuBudget = memoryGiB - Math.max(HOST_RESERVE_GIB, memoryGiB * 0.25);
		if (gpuBudget >= vramGiB + Math.max(1, vramGiB * 0.15)) return "smooth";
		return gpuBudget >= vramGiB ? "normal" : "weak";
	}
	if (graphics.kind === "dedicated") {
		const gpuBudget = graphics.bytes / 2 ** 30;
		const hostBudget = Math.max(0, memoryGiB - HOST_RESERVE_GIB);
		if (hostBudget < 1) return "unavailable";
		if (gpuBudget >= vramGiB + Math.max(1, vramGiB * 0.15)) return "smooth";
		if (gpuBudget >= vramGiB) return "normal";
		if (memoryGiB >= ramGiB || gpuBudget + hostBudget >= vramGiB) return "weak";
		return (graphics.totalBytes ?? graphics.bytes) / 2 ** 30 + hostBudget >= vramGiB ? "weak" : "unavailable";
	}
	return "unknown";
}

export interface LocalModelDownload {
	id: string;
	phase:
		| "queued"
		| "checking"
		| "runtime"
		| "extracting"
		| "starting"
		| "pulling"
		| "verifying"
		| "registering"
		| "complete"
		| "stopping"
		| "stopped"
		| "failed";
	total?: number;
	completed?: number;
	bytesPerSecond?: number;
}

export interface LocalModelDownloads {
	turbo: boolean;
	jobs: LocalModelDownload[];
}
