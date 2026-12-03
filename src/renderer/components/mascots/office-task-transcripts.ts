import type { SubagentSnapshot, TodoPhase } from "../../../shared/rpc-types";
import { describeError } from "../../lib/errors";
import type { TabCommand } from "../../stores/session-runtime-context";
import { todoPhasesFromToolResult } from "../../stores/todo";
import { subagentActivity } from "../agents/agent-activity";

const LIVE_READ_MS = 2_000;
const READ_SPACING_MS = 200;
const EMPTY: readonly TodoPhase[] = [];

interface TranscriptEntry {
	type: string;
	id?: string;
	parentId?: string | null;
	message?: TranscriptMessage;
	customType?: string;
	data?: { phases?: unknown; sourceEntryId?: string; visibility?: string };
}

interface TranscriptMessage {
	role: string;
	toolName?: string;
	isError?: boolean;
	details?: { op?: string; phases?: unknown };
}

interface TranscriptPage {
	nextByte: number;
	reset?: boolean;
	entries?: TranscriptEntry[];
	messages: TranscriptMessage[];
}

interface TodoSnapshot {
	phases: readonly TodoPhase[];
	sourceEntryId?: string;
	dismissed?: boolean;
}

export interface OfficeTranscriptView {
	sessionFile: string;
	phases: readonly TodoPhase[];
	error?: string;
}

export interface OfficeTranscriptReader {
	sync: (agents: ReadonlyMap<string, SubagentSnapshot>) => void;
	retry: () => void;
	close: () => void;
}

interface Transcript {
	sessionFile: string;
	working: boolean;
	nextByte: number;
	due: number;
	// Keep only todo snapshot references, not messages. Parent IDs let a new
	// branch inherit its own list rather than the list from the abandoned tip.
	byEntry: Map<string, TodoSnapshot>;
	snapshot?: TodoSnapshot;
	view?: OfficeTranscriptView;
}

function todoResult(message: TranscriptMessage | undefined): TodoPhase[] | undefined {
	if (
		message?.role !== "toolResult" ||
		message.toolName !== "todo" ||
		message.isError ||
		message.details?.op === "view"
	) {
		return undefined;
	}
	return todoPhasesFromToolResult(message);
}

function applyPage(transcript: Transcript, page: TranscriptPage): readonly TodoPhase[] {
	if (page.reset) {
		transcript.byEntry.clear();
		transcript.snapshot = undefined;
	}
	if (page.entries) {
		for (const entry of page.entries) {
			if (!entry.id) continue; // Session header has no entry ID.
			let snapshot = entry.parentId ? transcript.byEntry.get(entry.parentId) : undefined;
			const phases =
				entry.type === "message"
					? todoResult(entry.message)
					: entry.type === "custom" && entry.customType === "user_todo_edit"
						? todoPhasesFromToolResult({ details: entry.data })
						: undefined;
			if (phases) snapshot = { phases, sourceEntryId: entry.id };
			if (
				snapshot &&
				entry.type === "custom" &&
				entry.customType === "todo_hud_state" &&
				entry.data &&
				entry.data.sourceEntryId === snapshot.sourceEntryId &&
				(entry.data.visibility === "dismissed" || entry.data.visibility === "revealed")
			) {
				snapshot = { ...snapshot, dismissed: entry.data.visibility === "dismissed" };
			}
			if (snapshot) transcript.byEntry.set(entry.id, snapshot);
			transcript.snapshot = snapshot;
		}
	} else {
		for (const message of page.messages) {
			const phases = todoResult(message);
			if (phases) transcript.snapshot = { phases };
		}
	}
	transcript.nextByte = page.nextByte;
	return transcript.snapshot?.dismissed ? EMPTY : (transcript.snapshot?.phases ?? EMPTY);
}

/** One paced queue for the office, regardless of how many agents are streaming. */
export function readOfficeSubagentTodos(
	command: TabCommand,
	publish: (id: string, view: OfficeTranscriptView | undefined) => void,
): OfficeTranscriptReader {
	const transcripts = new Map<string, Transcript>();
	let timer: number | undefined;
	let reading = false;
	let closed = false;
	let nextRead = 0;

	function schedule() {
		window.clearTimeout(timer);
		timer = undefined;
		if (closed || reading || document.visibilityState === "hidden") return;
		let next: [string, Transcript] | undefined;
		for (const entry of transcripts) {
			const { due } = entry[1];
			if (due < (next?.[1].due ?? Infinity)) next = entry;
		}
		if (!next) return;
		const [id, transcript] = next;
		timer = window.setTimeout(
			() => {
				timer = undefined;
				void read(id, transcript);
			},
			Math.max(0, Math.max(transcript.due, nextRead) - Date.now()),
		);
	}

	async function read(id: string, transcript: Transcript) {
		reading = true;
		transcript.due = Infinity;
		const current = () => !closed && transcripts.get(id) === transcript;
		const report = (phases: readonly TodoPhase[], error?: string) => {
			if (transcript.view?.phases === phases && transcript.view.error === error) return;
			transcript.view = { sessionFile: transcript.sessionFile, phases, error };
			publish(id, transcript.view);
		};
		try {
			const response = await command({
				type: "get_subagent_messages",
				subagentId: id,
				sessionFile: transcript.sessionFile,
				fromByte: transcript.nextByte,
			});
			if (!current()) return;
			if (!response.success) {
				report(transcript.view?.phases ?? EMPTY, describeError(response.error));
				return;
			}
			report(applyPage(transcript, response.data as TranscriptPage));
		} catch (cause) {
			if (current()) report(transcript.view?.phases ?? EMPTY, describeError(cause));
		} finally {
			reading = false;
			const now = Date.now();
			nextRead = now + READ_SPACING_MS;
			// A live → terminal transition in flight asks for one more read.
			if (transcript.working && transcript.due === Infinity) transcript.due = now + LIVE_READ_MS;
			schedule();
		}
	}

	document.addEventListener("visibilitychange", schedule);
	return {
		sync(agents: ReadonlyMap<string, SubagentSnapshot>) {
			const now = Date.now();
			let changed = false;
			for (const [id, transcript] of transcripts) {
				if (agents.get(id)?.sessionFile === transcript.sessionFile) continue;
				transcripts.delete(id);
				if (transcript.view) publish(id, undefined);
				changed = true;
			}
			for (const [id, agent] of agents) {
				if (!agent.sessionFile) continue;
				const working = subagentActivity(agent) === "working";
				const transcript = transcripts.get(id);
				if (!transcript) {
					transcripts.set(id, {
						sessionFile: agent.sessionFile,
						working,
						nextByte: 0,
						due: now,
						byEntry: new Map(),
					});
					changed = true;
				} else if (working !== transcript.working) {
					transcript.working = working;
					transcript.due = now;
					changed = true;
				}
			}
			if (changed) schedule();
		},
		retry() {
			const now = Date.now();
			for (const transcript of transcripts.values()) {
				if (transcript.view?.error) transcript.due = now;
			}
			schedule();
		},
		close() {
			closed = true;
			window.clearTimeout(timer);
			document.removeEventListener("visibilitychange", schedule);
			transcripts.clear();
		},
	};
}
