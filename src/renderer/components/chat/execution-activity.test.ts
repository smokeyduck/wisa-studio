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
	it("counts failures without treating pending or running timestamps as completed work", () => {
		const tools = entries(
			["old-error", tool("error", { isError: true })],
			["long", tool("running")],
			["waiting", tool("pending")],
			["latest-error", tool("done", { isError: true })],
			["new", tool("running", { endTime: 10_000 })],
			["newer", tool("pending")],
		);
		expect(executionActivity([...tools.keys()], tools, false)).toEqual({
			failed: 2,
			interrupted: 0,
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
			failed: 1,
			interrupted: 1,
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
			failed: 2,
			interrupted: 0,
			endedAt: 2,
			toolName: "bash",
		});
	});

	it("does not invent state for missing entries or include unrelated history", () => {
		const tools = entries(["outside-group", tool("running")]);
		expect(executionActivity(["missing", "missing"], tools, false)).toEqual({
			failed: 0,
			interrupted: 0,
			endedAt: 0,
		});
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
			failed: 1,
			interrupted: 0,
			endedAt: 2,
		});
	});

	it("uses actual tool descriptions and ignores raw commands and unrelated work", () => {
		const tools = entries(
			["running", tool("running", { args: { description: "  Check\n the   build " } })],
			["finished", tool("done", { args: { description: "Read the report" } })],
			["no-description", tool("running", { args: { command: "do-not-show", description: "\t" } })],
			["outside-group", tool("running", { args: { description: "Other turn" } })],
			["eval", tool("running", { toolName: "eval", args: { title: "Displayed separately" } })],
		);
		const ids = ["running", "finished", "no-description", "eval"];
		expect(executionActivity(ids, tools, true)).toMatchObject({
			runningToolName: "eval",
			runningDescription: "Displayed separately",
		});
		expect(executionActivity(["no-description"], tools, true)).toMatchObject({ runningToolName: "bash" });
		expect(executionActivity(["no-description"], tools, true).description).toBeUndefined();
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
