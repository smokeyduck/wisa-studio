import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { stringify } from "yaml";
import { CODE_MANAGED_SKILLS_DIR, WORK_MANAGED_SKILLS_DIR } from "../shared/managed-skills";
import { appProfilePaths } from "../shared/profile-paths";
import { migrateWorkManagedSkills } from "./managed-skills-migration";

let home: string;
let agent: string;
let work: string;
let codeStore: string;
let workStore: string;

beforeEach(async () => {
	home = await mkdtemp(join(tmpdir(), "wisa-work-skill-migration-"));
	agent = appProfilePaths(home, false).agentDir;
	work = join(dirname(agent), "work");
	codeStore = join(agent, CODE_MANAGED_SKILLS_DIR);
	workStore = join(agent, WORK_MANAGED_SKILLS_DIR);
});
afterEach(() => rm(home, { recursive: true, force: true }));

async function seed(store: string, name: string, projects?: string[], body = `# ${name}`) {
	const dir = join(store, name);
	await mkdir(dir, { recursive: true });
	const content = `---\n${stringify({
		name,
		description: `Instructions for ${name}.`,
		...(projects && { "x-omp-provenance": { generator: "learn", updated: new Date(0).toISOString(), projects } }),
	})}---\n\n${body}\n`;
	await writeFile(join(dir, "SKILL.md"), content);
	return content;
}

it("moves only Work provenance and preserves authored, code, relative and mixed origins", async () => {
	const olderWork = join(home, ".wisa-studio-dev", "work");
	const project = join(home, "repo");
	const moved = await seed(codeStore, "work-only", [olderWork, work]);
	await writeFile(join(codeStore, "work-only", "reference.txt"), "Keep attachments");
	await seed(codeStore, "code-only", [project]);
	await seed(codeStore, "mixed", [project, work]);
	await seed(codeStore, "work-subfolder", [join(work, "project")]);
	await seed(codeStore, "unattributed");
	await seed(codeStore, "relative-origin", ["work"]);
	await seed(join(agent, "skills"), "authored", [work]);

	await migrateWorkManagedSkills(false, agent);
	await migrateWorkManagedSkills(false, agent);

	expect((await readdir(codeStore)).sort()).toEqual([
		"code-only",
		"mixed",
		"relative-origin",
		"unattributed",
		"work-subfolder",
	]);
	expect(await readFile(join(workStore, "work-only", "SKILL.md"), "utf8")).toBe(moved);
	expect(await readFile(join(workStore, "work-only", "reference.txt"), "utf8")).toBe("Keep attachments");
	expect(await readdir(join(agent, "skills"))).toEqual(["authored"]);
});

it("keeps a same-name Work version and archives the former shared copy without loading it in Code", async () => {
	const oldContent = await seed(codeStore, "duplicate", [work]);
	const newer = await seed(workStore, "duplicate", [work], "# Newer Work copy");
	await migrateWorkManagedSkills(false, agent);
	expect(await readdir(codeStore)).toEqual([]);
	expect(await readFile(join(workStore, "duplicate", "SKILL.md"), "utf8")).toBe(newer);
	const archive = (await readdir(agent)).find(name => name.startsWith("work-skills-archive-"));
	expect(archive).toBeDefined();
	expect(await readFile(join(agent, archive!, "duplicate", "SKILL.md"), "utf8")).toBe(oldContent);
});

it("does not mutate a linked shared store or its target", async () => {
	const external = join(home, "shared-skills");
	const content = await seed(external, "shared", [work]);
	await mkdir(agent, { recursive: true });
	await symlink(external, codeStore, process.platform === "win32" ? "junction" : "dir");
	await migrateWorkManagedSkills(false, agent);
	expect(await readdir(agent)).toEqual([CODE_MANAGED_SKILLS_DIR]);
	expect(await readFile(join(external, "shared", "SKILL.md"), "utf8")).toBe(content);
});
