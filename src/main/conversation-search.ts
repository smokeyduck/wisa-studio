import { join } from "node:path";
import { Worker } from "node:worker_threads";
import type { ConversationSearchResponse } from "../shared/ipc-types";

export interface ConversationSearchWorkerData {
	dbPath: string;
	sessionsDir: string;
}

export interface ConversationSearchRequest {
	id: number;
	query: string;
	cwd: string | null;
}

export type ConversationSearchReply =
	| { type: "result"; id: number; response: ConversationSearchResponse }
	| { type: "unavailable"; id: number }
	| { type: "error"; id: number; error: string }
	| { type: "diagnostic"; error: string };

interface PendingSearch {
	resolve: (value: ConversationSearchResponse) => void;
	reject: (error: Error) => void;
}

const UNAVAILABLE: ConversationSearchResponse = { results: [], indexed: 0, indexing: null, unavailable: true };

/** Own one index per profile, on demand, without running SQLite or JSONL parsing on Electron Main. */
export class ConversationSearch {
	readonly #data: ConversationSearchWorkerData;
	readonly #onError: (error: unknown) => void;
	readonly #pending = new Map<number, PendingSearch>();
	#worker: Worker | undefined;
	#nextId = 0;
	#closed = false;

	constructor(data: ConversationSearchWorkerData, onError: (error: unknown) => void) {
		this.#data = data;
		this.#onError = onError;
	}

	search(query: string, cwd: string | null): Promise<ConversationSearchResponse> {
		if (this.#closed) return Promise.resolve(UNAVAILABLE);
		let worker: Worker;
		try {
			worker = this.#worker ??= this.#start();
		} catch (error) {
			this.#onError(error);
			return Promise.resolve(UNAVAILABLE);
		}
		const id = ++this.#nextId;
		return new Promise((resolve, reject) => {
			this.#pending.set(id, { resolve, reject });
			try {
				worker.postMessage({ id, query, cwd } satisfies ConversationSearchRequest);
			} catch (error) {
				this.#pending.delete(id);
				throw error;
			}
		});
	}

	#start(): Worker {
		const worker = new Worker(join(import.meta.dirname, "conversation-search-worker.js"), {
			name: "conversation-search",
			workerData: this.#data,
		});
		worker.on("message", (message: ConversationSearchReply) => {
			if (this.#worker !== worker) return;
			if (message.type === "diagnostic") {
				this.#onError(new Error(message.error));
				return;
			}
			const pending = this.#pending.get(message.id);
			if (!pending) return;
			this.#pending.delete(message.id);
			if (message.type === "error") pending.reject(new Error(message.error));
			else pending.resolve(message.type === "result" ? message.response : UNAVAILABLE);
		});
		const onExit = (error: Error) => {
			if (this.#worker !== worker) return;
			this.#onError(error);
			this.#detach();
		};
		worker.once("error", onExit);
		worker.once("exit", code => onExit(new Error(`Conversation search worker exited (${code})`)));
		return worker;
	}

	#detach(): Worker | undefined {
		const worker = this.#worker;
		this.#worker = undefined;
		for (const pending of this.#pending.values()) pending.resolve(UNAVAILABLE);
		this.#pending.clear();
		return worker;
	}

	close(): void {
		this.#closed = true;
		void this.#detach()?.terminate().catch(this.#onError);
	}
}
