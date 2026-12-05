/**
 * /btw store: history snapshot + streaming frames. `ask` starts a topic (or a
 * follow-up when a record id is passed), deltas append to the running answer,
 * and only a completed turn becomes branchable.
 */

import { describe, expect, it, vi } from "vitest";
import {
	type BtwHistoryRecord,
	getBtwLatestTurn,
	getBtwTurns,
	type RpcCommand,
	type RpcResponse,
} from "../../shared/rpc-types";
import { createBtwStore } from "./btw";

function record(overrides: Partial<BtwHistoryRecord> = {}): BtwHistoryRecord {
	return {
		id: "topic-1",
		leafId: "leaf-1",
		question: "why?",
		answer: "",
		status: "running",
		createdAt: 1,
		updatedAt: 1,
		...overrides,
	};
}

function ok(command: string, data?: unknown): RpcResponse {
	return { type: "response", command, success: true, data };
}

function transport(handler: (command: RpcCommand) => RpcResponse) {
	return vi.fn(async (command: RpcCommand) => handler(command));
}

describe("createBtwStore", () => {
	it("starts a topic, selects it, and clears the branchable record", async () => {
		const command = transport(cmd => (cmd.type === "btw" ? ok("btw", { record: record() }) : ok(cmd.type)));
		const store = createBtwStore(command);

		const started = await store.getState().ask("why?");

		expect(command).toHaveBeenCalledWith({ type: "btw", question: "why?" }, 120_000);
		expect(started.id).toBe("topic-1");
		expect(store.getState().records.map(entry => entry.id)).toEqual(["topic-1"]);
		expect(store.getState().selectedId).toBe("topic-1");
		expect(store.getState().branchableId).toBeNull();
	});

	it("continues an existing topic when a record id is passed", async () => {
		const command = transport(cmd => (cmd.type === "btw" ? ok("btw", { record: record() }) : ok(cmd.type)));
		const store = createBtwStore(command);

		await store.getState().ask("more", "topic-1");

		expect(command).toHaveBeenCalledWith({ type: "btw", question: "more", recordId: "topic-1" }, 120_000);
	});

	it("sends image attachments with a follow-up and keeps them in history", async () => {
		const images = [{ type: "image" as const, mimeType: "image/png", data: "iVBORw0KGgo=" }];
		const followUp = {
			question: "this image?",
			images,
			answer: "",
			status: "running" as const,
			createdAt: 2,
			updatedAt: 2,
		};
		const command = transport(cmd => ok(cmd.type, { record: record({ followUps: [followUp] }) }));
		const store = createBtwStore(command);

		await store.getState().ask("this image?", "topic-1", images);

		expect(command).toHaveBeenCalledWith(
			{ type: "btw", question: "this image?", recordId: "topic-1", images },
			120_000,
		);
		expect(getBtwLatestTurn(store.getState().records[0]!).images).toEqual(images);
	});

	it("appends streamed deltas to the running answer", async () => {
		const command = transport(cmd => (cmd.type === "btw" ? ok("btw", { record: record() }) : ok(cmd.type)));
		const store = createBtwStore(command);
		await store.getState().ask("why?");

		store.getState().applyFrame({ type: "btw_delta", recordId: "topic-1", delta: "Because " });
		store.getState().applyFrame({ type: "btw_delta", recordId: "topic-1", delta: "reasons." });

		expect(store.getState().records[0]?.answer).toBe("Because reasons.");
	});

	it("ignores deltas for unknown or already settled topics", async () => {
		const command = transport(cmd => (cmd.type === "btw" ? ok("btw", { record: record() }) : ok(cmd.type)));
		const store = createBtwStore(command);
		await store.getState().ask("why?");

		store.getState().applyFrame({ type: "btw_delta", recordId: "someone-else", delta: "leak" });
		expect(store.getState().records).toHaveLength(1);

		store.getState().applyFrame({
			type: "btw_record",
			record: record({ status: "complete", answer: "done" }),
		});
		store.getState().applyFrame({ type: "btw_delta", recordId: "topic-1", delta: " late" });
		expect(store.getState().records[0]?.answer).toBe("done");
	});

	it("does not offer branching for a completed answer without a main-session leaf", () => {
		const store = createBtwStore();
		store.getState().applyFrame({
			type: "btw_record",
			record: record({ status: "complete", answer: "done", leafId: null }),
		});
		expect(store.getState().branchableId).toBeNull();
	});

	it("makes a completed turn branchable and clears it on cancellation", async () => {
		const command = transport(cmd => (cmd.type === "btw" ? ok("btw", { record: record() }) : ok(cmd.type)));
		const store = createBtwStore(command);
		await store.getState().ask("why?");

		store.getState().applyFrame({
			type: "btw_record",
			record: record({ status: "complete", answer: "done" }),
		});
		expect(store.getState().branchableId).toBe("topic-1");

		store.getState().applyFrame({ type: "btw_record", record: record({ status: "cancelled" }) });
		expect(store.getState().branchableId).toBeNull();
	});

	it("does not restore Branch when an older topic sends to the main session", () => {
		const store = createBtwStore();
		const first = record({ status: "complete", answer: "first", inject: "ready" });
		const second = record({ id: "second-topic", createdAt: 2, updatedAt: 2 });
		store.getState().applyFrame({ type: "btw_record", record: first });
		store.getState().applyFrame({ type: "btw_record", record: second });
		expect(store.getState().branchableId).toBeNull();
		store.getState().applyFrame({
			type: "btw_record",
			record: { ...second, answer: "second", status: "complete", updatedAt: 3 },
		});
		store.getState().applyFrame({ type: "btw_record", record: { ...first, inject: "sent" } });
		expect(store.getState().branchableId).toBe(second.id);
	});

	it("loads history newest-first and keeps a selection that still exists", async () => {
		const newer = record({ id: "b", question: "newer", answer: "B", status: "complete", createdAt: 2 });
		const older = record({ id: "a", question: "older", answer: "A", status: "complete", createdAt: 1 });
		const command = transport(cmd =>
			cmd.type === "get_btw_history" ? ok("get_btw_history", { records: [newer, older] }) : ok(cmd.type),
		);
		const store = createBtwStore(command);

		await store.getState().refresh();
		expect(store.getState().records.map(entry => entry.id)).toEqual(["b", "a"]);
		expect(store.getState().selectedId).toBe("b");

		store.getState().select("a");
		await store.getState().refresh();
		expect(store.getState().selectedId).toBe("a");
	});

	it("keeps a fresher local running answer over an older snapshot", async () => {
		const command = transport(cmd => {
			if (cmd.type === "btw") return ok("btw", { record: record({ updatedAt: 1 }) });
			return ok("get_btw_history", { records: [record({ updatedAt: 1, answer: "snap" })] });
		});
		const store = createBtwStore(command);
		await store.getState().ask("why?");
		store.getState().applyFrame({ type: "btw_delta", recordId: "topic-1", delta: "live" });

		await store.getState().refresh();

		expect(store.getState().records[0]?.answer).toBe("live");
	});

	it("keeps live tool progress and the streamed answer over slower ask and history snapshots", async () => {
		const admission = Promise.withResolvers<RpcResponse>();
		const history = Promise.withResolvers<RpcResponse>();
		const store = createBtwStore(cmd => (cmd.type === "btw" ? admission.promise : history.promise));
		const asked = store.getState().ask("why?");
		const refreshed = store.getState().refresh();
		const started = record({ activity: [{ tool: "web_search", status: "running" }], updatedAt: 2 });
		const progressed = record({ activity: [{ tool: "web_search", status: "complete" }], updatedAt: 3 });

		store.getState().applyFrame({ type: "btw_record", record: started });
		store.getState().applyFrame({ type: "btw_delta", recordId: "topic-1", delta: "One result" });
		store.getState().applyFrame({ type: "btw_record", record: progressed });
		admission.resolve(ok("btw", { record: record() }));
		history.resolve(ok("get_btw_history", { records: [started] }));
		await Promise.all([asked, refreshed]);

		expect(store.getState().records[0]).toEqual({ ...progressed, answer: "One result" });
		const settled = record({ answer: "One result.", status: "complete", updatedAt: 4 });
		store.getState().applyFrame({ type: "btw_record", record: settled });
		store.getState().applyFrame({ type: "btw_record", record: progressed });
		expect(store.getState().records[0]).toEqual(settled);

		const followUp = { question: "more?", answer: "", status: "running", createdAt: 5, updatedAt: 5 } as const;
		store.getState().applyFrame({ type: "btw_record", record: { ...settled, followUps: [followUp] } });
		store.getState().applyFrame({ type: "btw_record", record: progressed });
		expect(store.getState().records[0]?.activity).toBeUndefined();
		expect(getBtwLatestTurn(store.getState().records[0]!)).toEqual(followUp);
	});

	it("keeps the Core draft and sent state across a stale history response", async () => {
		const ready = record({ status: "complete", answer: "done", inject: "ready" });
		const history = Promise.withResolvers<RpcResponse>();
		const store = createBtwStore(() => history.promise);
		store.getState().applyFrame({ type: "btw_record", record: ready, inject: "Normalized draft" });
		const refreshed = store.getState().refresh();
		store.getState().applyFrame({ type: "btw_record", record: { ...ready, inject: "sent" } });
		history.resolve(ok("get_btw_history", { records: [ready] }));
		await refreshed;
		expect(store.getState().records[0]).toMatchObject({ inject: "sent", injectDraft: "Normalized draft" });
	});

	it("ignores a draft from an older turn and clears drafts when the session resets", () => {
		const store = createBtwStore();
		const first = record({ status: "complete", inject: "ready" });
		const other = record({ id: "other-topic", status: "complete", inject: "ready" });
		const followUp = {
			...first,
			followUps: [{ question: "again?", answer: "more", status: "complete" as const, createdAt: 2, updatedAt: 3 }],
		};
		store.getState().applyFrame({ type: "btw_record", record: first, inject: "First draft" });
		store.getState().applyFrame({ type: "btw_record", record: other, inject: "Other draft" });
		store.getState().applyFrame({ type: "btw_record", record: followUp });
		store.getState().applyFrame({ type: "btw_record", record: first, inject: "First draft" });
		expect(store.getState().records.find(topic => topic.id === first.id)?.injectDraft).toBeNull();
		expect(store.getState().records.find(topic => topic.id === other.id)?.injectDraft).toBe("Other draft");

		store.getState().reset();
		store.getState().applyFrame({ type: "btw_record", record: other });
		expect(store.getState().records.find(topic => topic.id === other.id)?.injectDraft).toBeNull();
	});

	it("keeps a locally running topic that an older snapshot omits", async () => {
		const command = transport(cmd =>
			cmd.type === "btw" ? ok("btw", { record: record() }) : ok("get_btw_history", { records: [] }),
		);
		const store = createBtwStore(command);
		await store.getState().ask("why?");

		await store.getState().refresh();

		expect(store.getState().records.map(entry => entry.id)).toEqual(["topic-1"]);
	});

	it("does not regress a completed topic from a stale running snapshot", async () => {
		const command = transport(cmd => {
			if (cmd.type === "btw") return ok("btw", { record: record({ updatedAt: 1 }) });
			return ok("get_btw_history", { records: [record({ updatedAt: 1 })] });
		});
		const store = createBtwStore(command);
		await store.getState().ask("why?");
		store.getState().applyFrame({
			type: "btw_record",
			record: record({ status: "complete", answer: "done", updatedAt: 2 }),
		});

		await store.getState().refresh();

		expect(store.getState().records[0]?.status).toBe("complete");
		expect(store.getState().records[0]?.answer).toBe("done");
	});

	it("keeps a completed local topic missing from the snapshot", async () => {
		const command = transport(cmd =>
			cmd.type === "btw" ? ok("btw", { record: record() }) : ok("get_btw_history", { records: [] }),
		);
		const store = createBtwStore(command);
		await store.getState().ask("why?");
		store.getState().applyFrame({
			type: "btw_record",
			record: record({ status: "complete", answer: "done" }),
		});

		await store.getState().refresh();

		expect(store.getState().records.map(entry => entry.id)).toEqual(["topic-1"]);
		expect(store.getState().records[0]?.status).toBe("complete");
	});

	it("takes the new follow-up turn from a late btw response", async () => {
		let call = 0;
		const command = transport(cmd => {
			if (cmd.type !== "btw") return ok(cmd.type);
			call++;
			if (call === 1) return ok("btw", { record: record({ status: "complete", answer: "first" }) });
			return ok("btw", {
				record: record({
					status: "complete",
					answer: "first",
					followUps: [{ question: "more", answer: "", status: "running", createdAt: 2, updatedAt: 2 }],
				}),
			});
		});
		const store = createBtwStore(command);
		await store.getState().ask("why?");
		await store.getState().ask("more", "topic-1");

		const merged = store.getState().records[0]!;
		expect(merged.followUps?.[0]?.question).toBe("more");
		expect(getBtwLatestTurn(merged).status).toBe("running");
	});

	it("preserves branch eligibility if the terminal frame beats the ask response", async () => {
		const admission = Promise.withResolvers<RpcResponse>();
		const store = createBtwStore(() => admission.promise);
		const started = store.getState().ask("why?");
		const completed = record({ status: "complete", answer: "done", updatedAt: 2 });
		store.getState().applyFrame({ type: "btw_record", record: completed });
		admission.resolve(ok("btw", { record: record() }));

		await expect(started).resolves.toEqual(completed);
		expect(store.getState().branchableId).toBe(completed.id);
	});

	it("ignores an old ask response without clearing the new session's pending ask", async () => {
		const previous = Promise.withResolvers<RpcResponse>();
		const next = Promise.withResolvers<RpcResponse>();
		const command = vi
			.fn<() => Promise<RpcResponse>>()
			.mockReturnValueOnce(previous.promise)
			.mockReturnValueOnce(next.promise);
		const store = createBtwStore(command);
		const stale = store.getState().ask("old question");
		store.getState().reset();
		const current = store.getState().ask("new question");
		previous.resolve(ok("btw", { record: record({ question: "old question" }) }));

		await expect(stale).rejects.toThrow("The session changed while starting the side question");
		expect(store.getState()).toMatchObject({ records: [], pending: true });

		const currentRecord = record({ id: "new-topic", question: "new question" });
		next.resolve(ok("btw", { record: currentRecord }));
		await expect(current).resolves.toEqual(currentRecord);
		expect(store.getState()).toMatchObject({ records: [currentRecord], pending: false });
	});

	it("does not reload the replacement session in response to an old cancellation", async () => {
		const response = Promise.withResolvers<RpcResponse>();
		const command = vi.fn(() => response.promise);
		const store = createBtwStore(command);
		const cancel = store.getState().cancel("topic-1");
		store.getState().reset();
		response.resolve(ok("btw_cancel", { cancelled: false }));

		await cancel;
		expect(command.mock.calls).toEqual([[{ type: "btw_cancel", recordId: "topic-1" }]]);
	});

	it("does not reselect a topic after starting a new question", async () => {
		const command = transport(cmd =>
			cmd.type === "btw" ? ok(cmd.type, { record: record() }) : ok(cmd.type, { records: [record()] }),
		);
		const store = createBtwStore(command);
		await store.getState().ask("why?");
		store.getState().select(null);

		store.getState().applyFrame({ type: "btw_record", record: record({ answer: "more", updatedAt: 2 }) });
		await store.getState().refresh();

		expect(store.getState().selectedId).toBeNull();
	});

	it("re-reads history when the sidecar has nothing to cancel", async () => {
		const command = transport(cmd => {
			if (cmd.type === "btw") return ok("btw", { record: record() });
			if (cmd.type === "btw_cancel") return ok("btw_cancel", { cancelled: false });
			if (cmd.type === "get_btw_history")
				return ok("get_btw_history", { records: [record({ status: "complete", answer: "done" })] });
			return ok(cmd.type);
		});
		const store = createBtwStore(command);
		await store.getState().ask("why?");

		await store.getState().cancel("topic-1");

		expect(command).toHaveBeenCalledWith({ type: "get_btw_history" }, 30_000);
		expect(store.getState().records[0]?.status).toBe("complete");
	});

	it("surfaces a failed history load and reset clears the state", async () => {
		const command = transport(cmd =>
			cmd.type === "get_btw_history"
				? { type: "response", command: "get_btw_history", success: false, error: "disk unavailable" }
				: ok(cmd.type),
		);
		const store = createBtwStore(command);

		await store.getState().refresh();
		expect(store.getState().error).toContain("disk unavailable");
		expect(store.getState().loading).toBe(false);

		store.getState().select("topic-1");
		store.getState().reset();
		expect(store.getState()).toMatchObject({ records: [], selectedId: null, error: null, pending: false });
	});
});

describe("btw record helpers", () => {
	it("lists the root turn before follow-ups", () => {
		const root = record({ answer: "first" });
		const withFollowUps = record({
			answer: "first",
			followUps: [
				{ question: "more", answer: "second", status: "complete", createdAt: 2, updatedAt: 2 },
				{ question: "even more", answer: "  ", status: "cancelled", createdAt: 3, updatedAt: 3 },
			],
		});

		expect(getBtwTurns(root).map(turn => turn.question)).toEqual(["why?"]);
		expect(getBtwTurns(withFollowUps).map(turn => turn.question)).toEqual(["why?", "more", "even more"]);
	});
});
