import type { SessionInfo } from "../../shared/ipc-types";

/** One display-title contract shared by the sidebar and top tab strip. */
export function sessionDisplayTitle(
	session: Pick<SessionInfo, "title" | "firstMessage" | "subagent">,
	untitled: string,
): string {
	return (
		session.title?.trim() ||
		(session.subagent ? assignmentHeadline(session.firstMessage) : session.firstMessage.trim()) ||
		untitled
	);
}

/** Sections of the agent's task format, the ones that say best what a task is first. */
const HEADLINE_SECTIONS = ["change", "target", "goal"];
const ASSIGNMENT_WRAPPER = /^complete assignment thoroughly:\s*$/i;
const SECTION_LABEL =
	/^(?:target|change|acceptance|goal|scope|phạm vi|mục tiêu|thay đổi|tiêu chí nghiệm thu|step\s+\d+)$/i;

function stripHeadlineMarkup(text: string): string {
	return text.replace(/^#{1,6}\s+|^(?:[-*+]|\d+\.)\s+/, "").trim();
}

/** Generated UI label if substantive; otherwise use the work itself. */
export function delegatedTaskHeadline(description: string | undefined, assignment = ""): string {
	const label = stripHeadlineMarkup(description?.trim() ?? "");
	return label && !SECTION_LABEL.test(label.replace(/[:：.]$/, "").trimEnd()) && !ASSIGNMENT_WRAPPER.test(label)
		? label
		: assignmentHeadline(assignment);
}

/**
 * A delegated assignment in one line. Assignments are markdown written for the
 * agent (`# Target`, `# Change`, `# Acceptance`), and a compact row only has
 * room for what the task is, not for its scaffolding.
 */
function assignmentHeadline(assignment: string): string {
	const sections = new Map<string, string>();
	let section = "";
	let first = "";
	for (const raw of assignment.split("\n")) {
		const line = raw.trim();
		if (!line || ASSIGNMENT_WRAPPER.test(line)) continue;
		const heading = /^#{1,6}\s+(.+)$/.exec(line)?.[1];
		if (heading) {
			section = heading.replace(/[:：]\s*$/, "").toLowerCase();
			if (!SECTION_LABEL.test(section)) first ||= heading;
			continue;
		}
		const body = stripHeadlineMarkup(line);
		first ||= body;
		if (section && !sections.has(section)) sections.set(section, body);
	}
	for (const name of HEADLINE_SECTIONS) {
		const body = sections.get(name);
		if (body) return body;
	}
	return first;
}

/** True once a session has user-visible conversation content. */
export function sessionHasContent(session: Pick<SessionInfo, "title" | "firstMessage" | "messageCount">): boolean {
	return session.messageCount > 0 || Boolean(session.title?.trim() || session.firstMessage.trim());
}
