import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RpcCommand, RpcResponse, SubagentSnapshot, TodoTask } from "../../../shared/rpc-types";
import {
	type OfficeTranscriptReader,
	type OfficeTranscriptView,
	readOfficeSubagentTodos,
} from "./office-task-transcripts";

const agent: SubagentSnapshot = {
	id: "review-1",
	index: 0,
	agent: "reviewer",
	status: "running",
	lastUpdate: 0,
	sessionFile: "/reviews/one.jsonl",
	assignment: "Assignment without a structured todo",
};

function roster(overrides: Partial<SubagentSnapshot> = {}) {
	return new Map([[agent.id, { ...agent, ...overrides }]]);
}

function todo(content: string, status: TodoTask["status"] = "in_progress") {
	return {
		role: "toolResult",
		toolName: "todo",
		details: { op: "init", phases: [{ name: "Review", tasks: [{ content, status }] }] },
	};
}

function page(nextByte: number, data: Record<string, unknown>): RpcResponse {
	return {
		type: "response",
		command: "get_subagent_messages",
		success: true,
		data: { nextByte, messages: [], ...data },
	};
}

let reader: OfficeTranscriptReader;
let views: Map<string, OfficeTranscriptView>;

beforeEach(() => {
	vi.useFakeTimers();
	vi.stubGlobal("window", { setTimeout, clearTimeout });
	vi.stubGlobal("document", Object.assign(new EventTarget(), { visibilityState: "visible" }));
	views = new Map();
});

afterEach(() => {
	reader?.close();
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

function start(command: (command: RpcCommand) => Promise<RpcResponse>) {
	reader = readOfficeSubagentTodos(command, (id, view) => {
		if (view) views.set(id, view);
		else views.delete(id);
	});
	reader.sync(roster());
}

function currentTasks() {
	return views.get(agent.id)?.phases.flatMap(phase => phase.tasks);
}

describe("the Office subagent todo reader", () => {
	it("uses the live byte cursor and reads again if the terminal frame arrives during a read", async () => {
		const { promise, resolve } = Promise.withResolvers<RpcResponse>();
		const command = vi
			.fn<(request: RpcCommand) => Promise<RpcResponse>>()
			.mockResolvedValueOnce(page(40, { messages: [todo("Review the diff")] }))
			.mockReturnValueOnce(promise)
			.mockResolvedValueOnce(page(100, { messages: [todo("Review the diff", "completed")] }));
		start(command);
		await vi.advanceTimersByTimeAsync(1);
		expect(currentTasks()).toEqual([{ content: "Review the diff", status: "in_progress" }]);
		for (let lastUpdate = 1; lastUpdate <= 20; lastUpdate++) reader.sync(roster({ lastUpdate }));
		await vi.advanceTimersByTimeAsync(1_000);
		expect(command).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(1_000);
		expect(command).toHaveBeenLastCalledWith(expect.objectContaining({ subagentId: agent.id, fromByte: 40 }));
		reader.sync(roster({ status: "completed" }));
		resolve(page(65, { messages: [{ ...todo("Failed edit"), isError: true }] }));
		await vi.advanceTimersByTimeAsync(1);
		expect(currentTasks()).toEqual([{ content: "Review the diff", status: "in_progress" }]);
		await vi.advanceTimersByTimeAsync(5_000);
		expect(command).toHaveBeenLastCalledWith(expect.objectContaining({ subagentId: agent.id, fromByte: 65 }));
		expect(command).toHaveBeenCalledTimes(3);
		expect(currentTasks()).toEqual([{ content: "Review the diff", status: "completed" }]);
	});

	it("uses the latest todo on the active branch and discards it if the journal resets", async () => {
		const command = vi
			.fn<(request: RpcCommand) => Promise<RpcResponse>>()
			.mockResolvedValueOnce(
				page(40, {
					entries: [
						{ type: "message", id: "a", parentId: null, message: todo("Original task") },
						{ type: "message", id: "b", parentId: "a", message: todo("Task on the abandoned branch") },
						{ type: "message", id: "c", parentId: "a", message: { role: "assistant" } },
					],
				}),
			)
			.mockResolvedValueOnce(
				page(80, {
					entries: [
						{ type: "custom", id: "d", parentId: "c", customType: "user_todo_edit", data: { phases: [] } },
					],
				}),
			)
			.mockResolvedValueOnce(
				page(120, { entries: [{ type: "message", id: "e", parentId: "d", message: todo("Old journal task") }] }),
			)
			.mockResolvedValueOnce(page(20, { reset: true, entries: [{ type: "message", id: "f", parentId: "a" }] }));
		start(command);
		await vi.advanceTimersByTimeAsync(1);
		expect(currentTasks()).toEqual([{ content: "Original task", status: "in_progress" }]);
		await vi.advanceTimersByTimeAsync(2_000);
		expect(currentTasks()).toEqual([]);
		await vi.advanceTimersByTimeAsync(2_000);
		expect(currentTasks()).toEqual([{ content: "Old journal task", status: "in_progress" }]);
		await vi.advanceTimersByTimeAsync(2_000);
		expect(currentTasks()).toEqual([]);
	});

	it("ignores an old transcript response after an agent's file changes", async () => {
		const { promise, resolve } = Promise.withResolvers<RpcResponse>();
		const command = vi
			.fn<(request: RpcCommand) => Promise<RpcResponse>>()
			.mockReturnValueOnce(promise)
			.mockResolvedValueOnce(page(35, { messages: [todo("Replacement task")] }));
		start(command);
		await vi.advanceTimersByTimeAsync(1);
		reader.sync(roster({ status: "completed", sessionFile: "/reviews/two.jsonl" }));
		resolve(page(40, { messages: [todo("Stale task")] }));
		await vi.advanceTimersByTimeAsync(1);
		expect(currentTasks()).toBeUndefined();
		await vi.advanceTimersByTimeAsync(1_000);
		expect(command).toHaveBeenLastCalledWith(
			expect.objectContaining({ sessionFile: "/reviews/two.jsonl", fromByte: 0 }),
		);
		expect(currentTasks()).toEqual([{ content: "Replacement task", status: "in_progress" }]);
	});

	it("keeps the last known tasks after a terminal transcript error and resumes from the same byte on retry", async () => {
		const command = vi
			.fn<(request: RpcCommand) => Promise<RpcResponse>>()
			.mockResolvedValueOnce(page(40, { messages: [todo("Run review")] }))
			.mockResolvedValueOnce({
				type: "response",
				command: "get_subagent_messages",
				success: false,
				error: "Transcript read failed",
			})
			.mockResolvedValueOnce(page(90, { messages: [todo("Run review", "completed")] }));
		start(command);
		await vi.advanceTimersByTimeAsync(1);
		reader.sync(roster({ status: "completed" }));
		await vi.advanceTimersByTimeAsync(1_000);
		expect(views.get(agent.id)?.error).toMatch(/transcript read failed/i);
		expect(currentTasks()).toEqual([{ content: "Run review", status: "in_progress" }]);
		reader.retry();
		await vi.advanceTimersByTimeAsync(1_000);
		expect(command).toHaveBeenLastCalledWith(expect.objectContaining({ subagentId: agent.id, fromByte: 40 }));
		expect(views.get(agent.id)?.error).toBeUndefined();
		expect(currentTasks()).toEqual([{ content: "Run review", status: "completed" }]);
	});
});
