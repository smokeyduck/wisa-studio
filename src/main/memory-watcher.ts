/**
 * Watches what omp learns outside any one window: auto-learned skills
 * (the Code and Work managed stores) and per-project memory (agent/memories),
 * both within the selected WISA profile. Either can change from a background capture, so
 * the renderer is told instead of polling. Bursts
 * (a consolidation rewrites several files) collapse into one notice.
 */
import { join, relative, sep } from "node:path";
import { type FSWatcher, watch } from "chokidar";
import type { IpcMemoryChange } from "../shared/ipc-types";
import { CODE_MANAGED_SKILLS_DIR, WORK_MANAGED_SKILLS_DIR } from "../shared/managed-skills";
import { agentDir } from "./agent-paths";

const SETTLE_MS = 400;

export class MemoryWatcher {
	readonly #skillsDirs: string[];
	readonly #memoriesDir: string;
	#watcher: FSWatcher | null = null;
	#timer: NodeJS.Timeout | null = null;
	#skills = false;
	#memoryRoots = new Set<string>();

	onChange: ((change: IpcMemoryChange) => void) | null = null;

	constructor(root: string = agentDir()) {
		this.#skillsDirs = [join(root, CODE_MANAGED_SKILLS_DIR), join(root, WORK_MANAGED_SKILLS_DIR)];
		this.#memoriesDir = join(root, "memories");
	}

	start(): void {
		// Chokidar watches a missing folder's parent and picks it up once created.
		this.#watcher = watch([...this.#skillsDirs, this.#memoriesDir], { ignoreInitial: true, depth: 3 });
		this.#watcher.on("all", (_event, path) => this.#note(path));
	}

	stop(): void {
		void this.#watcher?.close();
		this.#watcher = null;
		if (this.#timer) clearTimeout(this.#timer);
		this.#timer = null;
	}

	#note(path: string): void {
		if (this.#skillsDirs.some(dir => path === dir || path.startsWith(dir + sep))) {
			this.#skills = true;
		} else {
			const root = relative(this.#memoriesDir, path).split(sep)[0];
			if (root && !root.startsWith("..")) this.#memoryRoots.add(root);
		}
		if (this.#timer) clearTimeout(this.#timer);
		this.#timer = setTimeout(() => this.#flush(), SETTLE_MS);
	}

	#flush(): void {
		this.#timer = null;
		const change: IpcMemoryChange = { skills: this.#skills, memoryRoots: [...this.#memoryRoots] };
		this.#skills = false;
		this.#memoryRoots.clear();
		if (change.skills || change.memoryRoots.length > 0) this.onChange?.(change);
	}
}
