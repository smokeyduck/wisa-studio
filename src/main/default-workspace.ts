import * as fs from "node:fs";
import * as path from "node:path";
import { agentDir } from "./agent-paths";

/**
 * The instruction file the GUI seeds into the Work workspace. Work sessions run
 * the same agent as project sessions; what makes them different is the folder
 * they run in, and the agent can only tell the difference if something says so.
 * Without it the agent guesses: it looks for a repo, a build, tests — and
 * explains that none exist, in a workspace whose whole point is that there is
 * nothing to check out.
 *
 * Refresh only the unedited seed; a user's own instructions take precedence.
 */
const LEGACY_WORK_AGENTS_MD = `# Work workspace

This folder is WISA STUDIO's own workspace for Work sessions, not a project.

- There is no repository here and nothing to clone: do not look for git history,
  a build, tests or a lint setup, and do not try to create them.
- Do the task itself - drafting, planning, research, writing, analysis. If file
  writing is available and necessary, keep the results here; otherwise answer
  in the conversation.
- A request that needs a codebase (reading, changing or running someone's
  project) belongs in a Code session with that project's folder open. Say so
  instead of working around it.

Files you create here persist; the folder is yours.
`;

const WORK_AGENTS_MD = `# Work workspace

This is WISA's default folder for drafting, research, planning and everyday work. It is not a repository or a file-access boundary.

- For requested files, use \`read\` with their absolute paths, including outside this folder. Follow tool approvals and OS permissions. Try the tool before claiming access is unavailable; report the actual error if blocked.
- To open a page, navigate, click or take a screenshot, use \`browser_use\` and start with \`{ "action": "tools" }\`. Web search is for finding sources; it does not replace the built-in browser.
- Save new deliverables here unless the user names another destination. For project builds, tests and repository changes, choose the project folder before starting.
`;

const PREVIOUS_WORK_AGENTS_MD = WORK_AGENTS_MD.replace("WISA's", "Wisa Studio's").replace(
	"For project builds, tests and repository changes, choose the project folder before starting.",
	"Use a Code session for project builds, tests and repository changes.",
);

export function defaultWorkspacePath(): string {
	return path.resolve(agentDir(), "..", "work");
}

/** GUI-owned workspace for the Work tool profile. Sessions here keep their agent kind. */
export function ensureDefaultWorkspace(): string {
	const cwd = defaultWorkspacePath();
	fs.mkdirSync(cwd, { recursive: true });
	const agentsMd = path.join(cwd, "AGENTS.md");
	try {
		const current = fs.readFileSync(agentsMd, "utf8");
		if (current === LEGACY_WORK_AGENTS_MD || current === PREVIOUS_WORK_AGENTS_MD) {
			fs.writeFileSync(agentsMd, WORK_AGENTS_MD);
		}
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") {
			try {
				fs.writeFileSync(agentsMd, WORK_AGENTS_MD, { flag: "wx" });
			} catch {
				// A file created concurrently or an unwritable workspace need no seed.
			}
		}
	}
	return cwd;
}
