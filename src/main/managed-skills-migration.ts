import { lstat, mkdir, mkdtemp, readdir, readFile, realpath, rename, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative } from "node:path";
import { isSeq, parseDocument } from "yaml";
import { CODE_MANAGED_SKILLS_DIR, WORK_MANAGED_SKILLS_DIR } from "../shared/managed-skills";
import { agentDir } from "./agent-paths";

function absent(error: unknown): undefined {
	if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
}

function workOnly(content: string, matchesWorkspace: (path: string) => boolean): boolean {
	const header = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(content);
	if (!header) return false;
	const document = parseDocument(header[1]);
	if (document.errors.length) return false;
	const projects = document.getIn(["x-omp-provenance", "projects"], true);
	if (typeof document.getIn(["x-omp-provenance", "updated"]) !== "string") return false;
	const generator = document.getIn(["x-omp-provenance", "generator"]);
	return (
		(generator === "learn" || generator === "manage_skill") &&
		isSeq(projects) &&
		projects.items.length > 0 &&
		projects.items.every((_, index) => {
			const project = document.getIn(["x-omp-provenance", "projects", index]);
			return typeof project === "string" && isAbsolute(project) && matchesWorkspace(project);
		})
	);
}

/** Move only skills whose recorded projects are all Wisa-owned Work folders. Never follow linked stores. */
export async function migrateWorkManagedSkills(packaged: boolean, root = agentDir()): Promise<void> {
	const source = join(root, CODE_MANAGED_SKILLS_DIR);
	const marker = join(root, ".work-skills-v1");
	if (await lstat(marker).catch(absent)) return;
	const sourceStat = await lstat(source).catch(absent);
	if (!sourceStat?.isDirectory()) return;
	const workPaths = [
		join(dirname(root), "work"),
		join(dirname(dirname(dirname(root))), packaged ? ".wisa-studio" : ".wisa-studio-dev", "work"),
	];
	for (const path of [...workPaths]) {
		const canonical = await realpath(path).catch(absent);
		if (canonical && relative(path, canonical) !== "") workPaths.push(canonical);
	}
	const matchesWorkspace = (path: string) => workPaths.some(work => relative(work, path) === "");
	const destination = join(root, WORK_MANAGED_SKILLS_DIR);
	let archive: string | undefined;
	for (const entry of await readdir(source, { withFileTypes: true })) {
		if (!entry.isDirectory() || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(entry.name)) continue;
		const from = join(source, entry.name);
		const file = join(from, "SKILL.md");
		const stat = await lstat(file).catch(absent);
		if (!stat?.isFile() || stat.size > 256_000 || !workOnly(await readFile(file, "utf8"), matchesWorkspace)) continue;
		await mkdir(destination, { recursive: true, mode: 0o700 });
		if (!(await lstat(destination)).isDirectory()) throw new Error("The Work skill store is not a local directory.");
		const target = join(destination, entry.name);
		if (await lstat(target).catch(absent)) {
			archive ??= await mkdtemp(join(root, "work-skills-archive-"));
			await rename(from, join(archive, entry.name));
		} else {
			await rename(from, target);
		}
	}
	await writeFile(marker, "", { flag: "wx", mode: 0o600 });
}
