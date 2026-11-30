import { createHash, randomUUID } from "node:crypto";
import {
	existsSync,
	lstatSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	renameSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { dirname, join, parse, resolve } from "node:path";
import type { PluginStudioResult, PluginStudioSnapshot, StudioPlugin } from "../shared/plugin-studio";

const FILE_LIMIT = 512 * 1024;
const SOURCE_LIMIT = 2 * 1024 * 1024;
const STORE_LIMIT = 32 * 1024 * 1024;
const MANIFEST = ".claude-plugin/plugin.json";
type Files = Record<string, string>;
interface Revision {
	revision: string;
	createdAt: string;
	files: Files;
}
interface Draft {
	id: string;
	current: string;
	revisions: Revision[];
}
interface Store {
	version: 1;
	plugins: Draft[];
}

function object(value: unknown): Record<string, unknown> {
	if (
		!value ||
		typeof value !== "object" ||
		Array.isArray(value) ||
		![Object.prototype, null].includes(Object.getPrototypeOf(value))
	)
		throw new Error("Expected a plain object");
	return value as Record<string, unknown>;
}
function idInput(value: unknown): string {
	if (
		typeof value !== "string" ||
		value.length > 64 ||
		!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) ||
		["constructor", "prototype"].includes(value)
	)
		throw new Error("Plugin id must be lowercase kebab-case, maximum 64 characters");
	return value;
}
function hash(files: Files): string {
	return createHash("sha256").update(JSON.stringify(files)).digest("hex");
}
function safePath(path: string): void {
	if (
		path.length > 240 ||
		!path ||
		/[\\:%\x00-\x1f\x7f\u2044\u2215\uff0f\uff3c]/.test(path) ||
		path.normalize("NFC") !== path
	)
		throw new Error(`Unsafe file path: ${path}`);
	const parts = path.split("/");
	if (
		parts.some(
			part =>
				!part ||
				part === "." ||
				part === ".." ||
				/[. ]$/.test(part) ||
				/[<>"|?*]/.test(part) ||
				/^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(part) ||
				["__proto__", "constructor", "prototype", "node_modules", ".git"].includes(part.toLowerCase()),
		)
	)
		throw new Error(`Unsafe file path: ${path}`);
	if (
		parts.some(part =>
			/^(?:\.env(?:\.|$)|credentials?(?:\.|$)|secrets?(?:\.|$)|id_(?:rsa|ed25519)(?:\.|$))/i.test(part),
		) ||
		/\.(?:pem|key|p12|pfx)$/i.test(path)
	)
		throw new Error("Credentials must not be bundled");
}
function manifest(files: Files): Record<string, unknown> {
	if (!Object.hasOwn(files, MANIFEST)) throw new Error(`Missing ${MANIFEST}`);
	return object(JSON.parse(files[MANIFEST]));
}
function validateFiles(id: string, input: unknown): Files {
	const raw = object(input);
	const paths = Object.keys(raw).sort();
	if (!paths.length || paths.length > 128) throw new Error("Plugin must contain 1–128 files");
	const folded = new Set<string>();
	const files: Files = Object.create(null);
	let total = 0;
	for (const path of paths) {
		safePath(path);
		const lower = path.toLowerCase();
		if (folded.has(lower)) throw new Error("Case-insensitive file collision");
		folded.add(lower);
		const content = raw[path];
		if (
			typeof content !== "string" ||
			content.includes("\0") ||
			/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/.test(content)
		)
			throw new Error("Files must be valid UTF-8 text");
		const bytes = Buffer.byteLength(content);
		total += bytes;
		if (bytes > FILE_LIMIT || total > SOURCE_LIMIT)
			throw new Error("Plugin source exceeds 512 KiB per file or 2 MiB total");
		if (
			/-----BEGIN (?:[A-Z ]*PRIVATE KEY|OPENSSH PRIVATE KEY)-----|\b(?:sk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16})\b/.test(
				content,
			) ||
			/["']?(?:api[_-]?key|access[_-]?token|password|client[_-]?secret)["']?\s*[:=]\s*["'][^"'$\s][^"']{5,}["']/i.test(
				content,
			)
		)
			throw new Error("Remove embedded credentials; use environment variable references");
		files[path] = content;
	}
	for (const path of paths) {
		const parts = path.toLowerCase().split("/");
		for (let i = 1; i < parts.length; i++)
			if (folded.has(parts.slice(0, i).join("/"))) throw new Error("File/directory path collision");
	}
	const meta = manifest(files);
	if (
		meta.name !== id ||
		typeof meta.version !== "string" ||
		!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(meta.version) ||
		meta.version.length > 120 ||
		typeof meta.description !== "string" ||
		!meta.description.trim() ||
		meta.description.length > 4096
	)
		throw new Error("Manifest requires name=id, semantic version and nonempty description");
	for (const path of paths.filter(path => /(?:^|\/)package\.json$/i.test(path))) {
		const pkg = object(JSON.parse(files[path]));
		for (const key of [
			"scripts",
			"dependencies",
			"devDependencies",
			"optionalDependencies",
			"peerDependencies",
			"bundledDependencies",
			"bundleDependencies",
			"workspaces",
		])
			if (Object.hasOwn(pkg, key)) throw new Error("Package scripts and dependency installation are not supported");
		if (path === "package.json" && (pkg.name !== id || pkg.version !== meta.version))
			throw new Error("package.json name/version must match plugin manifest");
	}
	return files;
}
function executableFiles(files: Files): string[] {
	return Object.keys(files).filter(
		path => !/\.(?:md|txt|csv|svg)$/i.test(path) || /^(?:hooks|agents|commands)\//.test(path),
	);
}
/** Refuse existing symlink ancestors, including the caller-supplied directory. */
function assertNoSymlinks(path: string): void {
	let current = resolve(path);
	while (current !== parse(current).root) {
		try {
			if (lstatSync(current).isSymbolicLink()) throw new Error(`Symlink storage path refused: ${current}`);
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
		}
		current = dirname(current);
	}
}
function atomicWrite(path: string, text: string): void {
	assertNoSymlinks(path);
	const temporary = `${path}.${randomUUID()}.tmp`;
	try {
		writeFileSync(temporary, text, { flag: "wx", mode: 0o600 });
		renameSync(temporary, path);
	} finally {
		rmSync(temporary, { force: true });
	}
}

/** Native source editor only: never imports plugin code, spawns processes or installs packages. */
export class PluginStudio {
	#directory: string;
	#path: string;
	#data: Store = { version: 1, plugins: [] };
	#onChanged?: (snapshot: PluginStudioSnapshot) => void;
	constructor(directory: string, onChanged?: (snapshot: PluginStudioSnapshot) => void) {
		this.#directory = resolve(directory);
		this.#path = join(this.#directory, "plugin-studio.json");
		this.#onChanged = onChanged;
		assertNoSymlinks(this.#path);
		mkdirSync(this.#directory, { recursive: true, mode: 0o700 });
		this.#load();
	}
	#load(): void {
		assertNoSymlinks(this.#path);
		if (!existsSync(this.#path)) {
			this.#data = { version: 1, plugins: [] };
			return;
		}
		if (lstatSync(this.#path).size > STORE_LIMIT) throw new Error("Plugin Studio store exceeds 32 MiB");
		const data = object(JSON.parse(readFileSync(this.#path, "utf8")));
		if (data.version !== 1 || !Array.isArray(data.plugins) || data.plugins.length > 32)
			throw new Error("Invalid Plugin Studio store");
		const ids = new Set<string>();
		const plugins: Draft[] = data.plugins.map(value => {
			const draft = object(value);
			const id = idInput(draft.id);
			if (ids.has(id) || !Array.isArray(draft.revisions) || !draft.revisions.length || draft.revisions.length > 32)
				throw new Error("Invalid plugin revisions");
			ids.add(id);
			const revisions: Revision[] = draft.revisions.map(value => {
				const revision = object(value);
				const files = validateFiles(id, revision.files);
				if (
					revision.revision !== hash(files) ||
					typeof revision.createdAt !== "string" ||
					!Number.isFinite(Date.parse(revision.createdAt))
				)
					throw new Error("Corrupt plugin revision");
				return { revision: revision.revision as string, createdAt: revision.createdAt, files };
			});
			if (
				new Set(revisions.map(rev => rev.revision)).size !== revisions.length ||
				!revisions.some(rev => rev.revision === draft.current)
			)
				throw new Error("Invalid current plugin revision");
			return { id, current: draft.current as string, revisions };
		});
		this.#data = { version: 1, plugins };
	}
	#commit(data: Store): void {
		const text = JSON.stringify(data);
		if (Buffer.byteLength(text) > STORE_LIMIT)
			throw new Error("Plugin Studio storage limit reached (32 MiB); export/delete unused drafts");
		atomicWrite(this.#path, text);
		this.#data = data;
		this.#onChanged?.(this.snapshot());
	}
	#draft(id: unknown): Draft {
		const draft = this.#data.plugins.find(plugin => plugin.id === idInput(id));
		if (!draft) throw new Error("Plugin draft not found");
		return draft;
	}
	#revision(draft: Draft, revision?: unknown): Revision {
		const found = draft.revisions.find(item => item.revision === (revision === undefined ? draft.current : revision));
		if (!found) throw new Error("Plugin revision not found");
		return found;
	}
	#plugin(draft: Draft, revision?: unknown): StudioPlugin {
		const source = this.#revision(draft, revision);
		const meta = manifest(source.files);
		return {
			id: draft.id,
			name: meta.name as string,
			description: meta.description as string,
			revision: source.revision,
			createdAt: source.createdAt,
			files: { ...source.files },
			executableFiles: executableFiles(source.files),
			revisions: draft.revisions.map(({ revision, createdAt }) => ({ revision, createdAt })),
		};
	}
	snapshot(): PluginStudioSnapshot {
		return {
			plugins: this.#data.plugins.map(draft => {
				const { files: _files, ...plugin } = this.#plugin(draft);
				return plugin;
			}),
		};
	}
	execute(args: Record<string, unknown>): PluginStudioResult {
		// Refresh before comparing revisions: two Studio instances must not overwrite each other.
		this.#load();
		if (args.action === "list") return { snapshot: this.snapshot() };
		if (args.action === "example") {
			let id = "quick-brief";
			for (let n = 2; this.#data.plugins.some(plugin => plugin.id === id); n++) id = `quick-brief-${n}`;
			return this.execute({
				action: "save",
				id,
				files: {
					[MANIFEST]: JSON.stringify(
						{
							name: id,
							version: "1.0.0",
							description: "Summarize the current project context into a practical handoff brief.",
						},
						null,
						2,
					),
					"commands/quick-brief.md":
						"---\ndescription: Create a concise, evidence-based project handoff brief\n---\nSummarize the current conversation and project context. Read relevant files only when needed; do not modify files or run commands merely to produce this brief. Include: goal, confirmed decisions, changed files, checks actually run and their results, open risks, and the next concrete steps. Distinguish observed facts from assumptions. Do not include tokens, credentials, private message contents, or unrelated personal data. Keep the result concise and useful for the next contributor.\n",
					"README.md": `# Quick Brief\n\nAfter reviewing and applying this native plugin, run /${id}:quick-brief to produce an evidence-based project handoff. This prompt-only plugin installs no dependencies and executes no hooks. Core namespaces the command by plugin name.\n`,
				},
			});
		}
		if (args.action === "save") {
			const id = idInput(args.id);
			const previous = this.#data.plugins.find(plugin => plugin.id === id);
			if (previous ? args.expectedRevision !== previous.current : args.expectedRevision !== undefined)
				throw new Error("Revision conflict; read the current draft before saving");
			const files = validateFiles(id, args.files);
			const revision = hash(files);
			if (!previous && this.#data.plugins.length >= 32) throw new Error("Maximum 32 plugin drafts");
			const revisions = previous ? [...previous.revisions] : [];
			if (!revisions.some(item => item.revision === revision)) {
				if (revisions.length >= 32)
					throw new Error("Maximum 32 revisions per draft; export and create a new draft");
				revisions.push({ revision, createdAt: new Date().toISOString(), files });
			}
			const draft = { id, current: revision, revisions };
			this.#commit({
				version: 1,
				plugins: [...this.#data.plugins.filter(plugin => plugin.id !== id), draft].sort((a, b) =>
					a.id.localeCompare(b.id),
				),
			});
			return { snapshot: this.snapshot(), plugin: this.#plugin(draft) };
		}
		const draft = this.#draft(args.id);
		if (args.action === "read") return { snapshot: this.snapshot(), plugin: this.#plugin(draft, args.revision) };
		if (args.action === "rollback" || args.action === "delete") {
			if (args.expectedRevision !== draft.current)
				throw new Error("Revision conflict; read the current draft first");
			if (args.action === "delete") {
				this.#commit({ version: 1, plugins: this.#data.plugins.filter(plugin => plugin !== draft) });
				return { snapshot: this.snapshot() };
			}
			if (args.revision === undefined) throw new Error("Rollback requires a revision");
			const next = { ...draft, current: this.#revision(draft, args.revision).revision };
			this.#commit({ version: 1, plugins: this.#data.plugins.map(plugin => (plugin === draft ? next : plugin)) });
			return { snapshot: this.snapshot(), plugin: this.#plugin(next) };
		}
		throw new Error("Unknown Plugin Studio action");
	}
	serialize(id: unknown, revision: unknown): string {
		this.#load();
		const draft = this.#draft(id);
		return JSON.stringify(
			{ format: "wisa-plugin", version: 1, id: draft.id, files: this.#revision(draft, revision).files },
			null,
			2,
		);
	}
	importBundle(text: string): PluginStudioResult {
		if (typeof text !== "string" || Buffer.byteLength(text) > 16 * 1024 * 1024)
			throw new Error("Plugin bundle exceeds limit");
		const bundle = object(JSON.parse(text));
		if (
			bundle.format !== "wisa-plugin" ||
			bundle.version !== 1 ||
			Object.keys(bundle).some(key => !["format", "version", "id", "files"].includes(key))
		)
			throw new Error("Unsupported plugin bundle");
		this.#load();
		if (this.#data.plugins.some(plugin => plugin.id === idInput(bundle.id)))
			throw new Error("Plugin id already exists; import never overwrites drafts");
		return this.execute({ action: "save", id: bundle.id, files: bundle.files });
	}
	prepare(
		id: unknown,
		revision: unknown,
	): { source: string; marketplace: string; pluginId: string; pluginName: string } {
		this.#load();
		const draft = this.#draft(id);
		const selected = this.#revision(draft, revision);
		let marketplace = `wisa-studio-local-${createHash("sha256").update(this.#directory).digest("hex").slice(0, 12)}`;
		const source = join(this.#directory, "catalog");
		const root = join(source, "revisions");
		assertNoSymlinks(root);
		mkdirSync(root, { recursive: true, mode: 0o700 });
		const target = join(root, `${draft.id}-${selected.revision}`);
		assertNoSymlinks(target);
		const output = { ...selected.files };
		const meta = manifest(output);
		const version = `${(meta.version as string).split("+")[0]}+wisa.${selected.revision}`;
		output[MANIFEST] = `${JSON.stringify({ ...meta, version }, null, 2)}\n`;
		if (Object.hasOwn(output, "package.json"))
			output["package.json"] =
				`${JSON.stringify({ ...object(JSON.parse(output["package.json"])), version }, null, 2)}\n`;
		const catalogPath = join(source, ".claude-plugin", "marketplace.json");
		assertNoSymlinks(catalogPath);
		let published: { name: string; source: string; version: string; description: string }[] = [];
		if (existsSync(catalogPath)) {
			if (lstatSync(catalogPath).size > 1024 * 1024) throw new Error("Invalid local marketplace catalog");
			const catalog = object(JSON.parse(readFileSync(catalogPath, "utf8")));
			if (
				typeof catalog.name !== "string" ||
				!/^wisa-studio-local-[a-f0-9]{12}$/.test(catalog.name) ||
				!Array.isArray(catalog.plugins) ||
				catalog.plugins.length > 128
			)
				throw new Error("Invalid local marketplace catalog");
			// The saved identifier owns installed packs even if the Wisa profile moved.
			marketplace = catalog.name;
			const names = new Set<string>();
			published = catalog.plugins.map(value => {
				const entry = object(value);
				const name = idInput(entry.name);
				if (
					names.has(name) ||
					typeof entry.source !== "string" ||
					!new RegExp(`^\\./revisions/${name}-[a-f0-9]{64}$`).test(entry.source) ||
					typeof entry.version !== "string" ||
					typeof entry.description !== "string"
				)
					throw new Error("Invalid local marketplace entry");
				names.add(name);
				return { name, source: entry.source, version: entry.version, description: entry.description };
			});
		}
		if (existsSync(target)) {
			// Never reuse a modified prepared tree, even after app restart.
			const visit = (directory: string, prefix = ""): string[] =>
				readdirSync(directory).flatMap(name => {
					const path = join(directory, name);
					const relative = `${prefix}${name}`;
					const stat = lstatSync(path);
					if (stat.isSymbolicLink()) throw new Error("Prepared plugin contains a symlink");
					if (stat.isDirectory()) return visit(path, `${relative}/`);
					if (
						!stat.isFile() ||
						!Object.hasOwn(output, relative) ||
						stat.size > FILE_LIMIT + 4096 ||
						readFileSync(path, "utf8") !== output[relative]
					)
						throw new Error("Prepared plugin has been modified");
					return [relative];
				});
			if (visit(target).length !== Object.keys(output).length) throw new Error("Prepared plugin is incomplete");
		} else {
			const entries = readdirSync(root);
			const measure = (path: string): number => {
				const stat = lstatSync(path);
				if (stat.isSymbolicLink()) throw new Error("Prepared storage contains a symlink");
				return stat.isDirectory()
					? readdirSync(path).reduce((sum, child) => sum + measure(join(path, child)), 0)
					: stat.size;
			};
			const bytes = entries.reduce((sum, entry) => sum + measure(join(root, entry)), 0);
			if (
				entries.length >= 128 ||
				bytes + Object.values(output).reduce((sum, content) => sum + Buffer.byteLength(content), 0) >
					64 * 1024 * 1024
			)
				throw new Error("Prepared plugin storage limit reached (128 snapshots / 64 MiB)");
			const temporary = join(root, `.pending-${randomUUID()}`);
			mkdirSync(temporary, { mode: 0o700 });
			try {
				for (const [path, content] of Object.entries(output)) {
					const file = join(temporary, path);
					mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
					writeFileSync(file, content, { flag: "wx", mode: 0o600 });
				}
				renameSync(temporary, target);
			} finally {
				rmSync(temporary, { recursive: true, force: true });
			}
		}
		published = published.filter(entry => entry.name !== draft.id);
		published.push({
			name: draft.id,
			source: `./revisions/${draft.id}-${selected.revision}`,
			version,
			description: meta.description as string,
		});
		published.sort((a, b) => a.name.localeCompare(b.name));
		mkdirSync(dirname(catalogPath), { recursive: true, mode: 0o700 });
		atomicWrite(
			catalogPath,
			`${JSON.stringify({ name: marketplace, owner: { name: "Wisa Plugin Studio" }, plugins: published }, null, 2)}\n`,
		);
		return { source, marketplace, pluginId: `${draft.id}@${marketplace}`, pluginName: draft.id };
	}
}
