import { randomUUID } from "node:crypto";
import {
	closeSync,
	existsSync,
	mkdirSync,
	openSync,
	readFileSync,
	renameSync,
	statSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";
import {
	APP_PLUGIN_EXAMPLE,
	type AppPluginAuthoringResult,
	type AppPluginDraft,
	type AppPluginDraftSnapshot,
} from "../shared/app-plugin-authoring";
import { exact, jsonBytes, packageRevision, parseAppPlugin, pluginId, record } from "./app-plugin-store";

const DRAFT_LIMIT = 64 * 1024 * 1024;
/** Source-only, immutable revisions. The head for each ID is the last saved revision. */
export class AppPluginAuthoring {
	#revisions?: AppPluginDraft[];
	readonly #path: string;
	constructor(
		private readonly directory: string,
		private readonly changed: (snapshot: AppPluginDraftSnapshot) => void = () => {},
	) {
		this.#path = join(directory, "drafts.json");
	}
	#load(): AppPluginDraft[] {
		if (this.#revisions) return this.#revisions;
		if (!existsSync(this.#path)) {
			this.#revisions = [];
			return this.#revisions;
		}
		if (statSync(this.#path).size > DRAFT_LIMIT) throw new Error("Plugin draft store size limit");
		const data = record(JSON.parse(readFileSync(this.#path, "utf8")));
		exact(data, ["version", "revisions"]);
		if (data.version !== 1 || !Array.isArray(data.revisions))
			throw new Error("Invalid Plugin draft store; original preserved");
		const revisions = data.revisions.map(value => {
			const row = record(value);
			exact(row, ["source", "revision", "createdAt"]);
			const source = parseAppPlugin(row.source);
			if (
				row.revision !== packageRevision(source) ||
				typeof row.createdAt !== "string" ||
				!Number.isFinite(Date.parse(row.createdAt))
			)
				throw new Error("Invalid Plugin draft revision; original preserved");
			return { source, revision: row.revision, createdAt: row.createdAt } as AppPluginDraft;
		});
		this.#revisions = revisions;
		return this.#revisions;
	}
	snapshot(): AppPluginDraftSnapshot {
		const heads = new Map<string, AppPluginDraft>();
		for (const draft of this.#load()) heads.set(draft.source.manifest.id, draft);
		return {
			drafts: [...heads.values()].map(draft => ({
				manifest: structuredClone(draft.source.manifest),
				revision: draft.revision,
				createdAt: draft.createdAt,
			})),
		};
	}
	read(id: unknown, expectedRevision?: unknown): AppPluginDraft {
		const target = pluginId(id);
		const draft = this.#load().findLast(item => item.source.manifest.id === target);
		if (!draft) throw new Error("Plugin draft not found");
		if (expectedRevision !== undefined && expectedRevision !== draft.revision)
			throw new Error("Plugin draft revision changed; read source again");
		return structuredClone(draft);
	}
	execute(args: Record<string, unknown>, signal?: AbortSignal): AppPluginAuthoringResult {
		signal?.throwIfAborted();
		const input = record(args);
		if (input.action === "list") {
			exact(input, ["action"]);
			return { snapshot: this.snapshot() };
		}
		if (input.action === "read") {
			exact(input, ["action", "id"]);
			return { snapshot: this.snapshot(), draft: this.read(input.id) };
		}
		if (input.action === "example") {
			exact(input, ["action"]);
			const source = parseAppPlugin(APP_PLUGIN_EXAMPLE);
			const existing = this.#load().findLast(item => item.source.manifest.id === source.manifest.id);
			return existing
				? { snapshot: this.snapshot(), draft: structuredClone(existing) }
				: this.execute({ action: "save", package: source }, signal);
		}
		if (input.action !== "save")
			throw new Error("Plugin authoring tools cannot install, export, import, enable or delete Plugins");
		exact(input, ["action", "package", "expectedRevision"]);
		const source = parseAppPlugin(input.package);
		const revisions = this.#load();
		const previous = revisions.findLast(item => item.source.manifest.id === source.manifest.id);
		if (previous ? input.expectedRevision !== previous.revision : input.expectedRevision !== undefined)
			throw new Error("Plugin draft revision changed; read source again");
		const revision = packageRevision(source);
		if (previous?.revision === revision) return { snapshot: this.snapshot(), draft: structuredClone(previous) };
		if (!previous && this.snapshot().drafts.length >= 32) throw new Error("Plugin draft limit");
		const draft = { source, revision, createdAt: new Date().toISOString() };
		const next = [...revisions, draft];
		const encoded = jsonBytes({ version: 1, revisions: next }, DRAFT_LIMIT);
		mkdirSync(this.directory, { recursive: true, mode: 0o700 });
		const temporary = `${this.#path}.${randomUUID()}.tmp`;
		try {
			const fd = openSync(temporary, "wx", 0o600);
			try {
				writeFileSync(fd, encoded, "utf8");
			} finally {
				closeSync(fd);
			}
			signal?.throwIfAborted();
			renameSync(temporary, this.#path);
			this.#revisions = next;
		} finally {
			if (existsSync(temporary)) unlinkSync(temporary);
		}
		const snapshot = this.snapshot();
		this.changed(snapshot);
		return { snapshot, draft: structuredClone(draft) };
	}
}
