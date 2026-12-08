import { describe, expect, it } from "vitest";
import type { ToolEntry } from "../../stores/tools";
import { executionActivity } from "./execution-activity";

function tool(status: ToolEntry["status"], overrides: Partial<ToolEntry> = {}): ToolEntry {
	return {
		toolName: "bash",
		args: {},
		status,
		partialResult: null,
		streamingArgs: "",
		result: null,
		isError: false,
		startTime: 1,
		endTime: status === "pending" || status === "running" ? null : 2,
		...overrides,
	};
}

function entries(...items: [string, ToolEntry][]): ReadonlyMap<string, ToolEntry> {
	return new Map(items);
}

describe("executionActivity", () => {
	it("counts running, pending, and failed work independently", () => {
		const tools = entries(
			["old-error", tool("error", { isError: true })],
			["long", tool("running")],
			["waiting", tool("pending")],
			["latest-error", tool("done", { isError: true })],
			["new", tool("running", { endTime: 10_000 })],
			["newer", tool("pending")],
		);
		expect(executionActivity([...tools.keys()], tools, false)).toEqual({
			running: 4,
			failed: 2,
			interrupted: 0,
			active: true,
			endedAt: 2,
		});
	});

	it("retains failures, interruptions, and the latest completed timestamp", () => {
		const tools = entries(
			["error", tool("error")],
			["success", tool("done")],
			["aborted", tool("aborted")],
			["later-success", tool("done", { endTime: 25_000 })],
		);
		expect(executionActivity([...tools.keys()], tools, false)).toEqual({
			running: 0,
			failed: 1,
			interrupted: 1,
			active: false,
			endedAt: 25_000,
		});
	});

	it("does not treat a done entry with isError as a completed success", () => {
		const tools = entries(
			["success", tool("done")],
			["reported-error", tool("done", { isError: true })],
			["latest-error", tool("error", { isError: true })],
		);
		expect(executionActivity([...tools.keys()], tools, true)).toEqual({
			running: 0,
			failed: 2,
			interrupted: 0,
			active: true,
			endedAt: 2,
		});
	});

	it("does not invent state for missing entries or include unrelated history", () => {
		const tools = entries(["outside-group", tool("running")]);
		expect(executionActivity(["missing", "missing"], tools, false)).toEqual({
			running: 0,
			failed: 0,
			interrupted: 0,
			active: false,
			endedAt: 0,
		});
		expect(executionActivity(["missing"], tools, true).active).toBe(true);
	});

	it("deduplicates exact keys without merging occurrence-specific provider IDs", () => {
		const tools = entries(
			["provider-id", tool("done", { toolName: "read" })],
			["provider-id:occurrence-2", tool("running", { toolName: "read" })],
			["provider-id:occurrence-3", tool("error", { toolName: "write" })],
		);
		const ids = Object.freeze([
			"missing",
			"provider-id",
			"provider-id:occurrence-2",
			"provider-id",
			"provider-id:occurrence-3",
			"provider-id:occurrence-2",
		]);
		expect(executionActivity(ids, tools, false)).toEqual({
			running: 1,
			failed: 1,
			interrupted: 0,
			active: true,
			endedAt: 2,
		});
	});

	it("ignores stale result/argument updates and leaves inputs untouched", () => {
		const old = Object.freeze(tool("running"));
		const done = Object.freeze(tool("done"));
		const tools = entries(["old", old], ["done", done]);
		const ids = Object.freeze(["old", "done"]);
		const before = executionActivity(ids, tools, false);
		const updated = new Map(tools);
		updated.set("done", {
			...done,
			get result(): unknown {
				throw new Error("result must not be inspected");
			},
			get partialResult(): unknown {
				throw new Error("partial result must not be inspected");
			},
			get streamingArgs(): string {
				throw new Error("streaming args must not be inspected");
			},
			get args(): Record<string, unknown> {
				throw new Error("arguments must not be inspected");
			},
		});
		expect(executionActivity(ids, updated, false)).toEqual(before);
		expect([...tools]).toEqual([
			["old", old],
			["done", done],
		]);
		expect(ids).toEqual(["old", "done"]);
	});
});
