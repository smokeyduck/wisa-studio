import { parseHTML } from "linkedom";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { LOCAL_MODEL_PROVIDER } from "../../../shared/local-models";
import type { AgentMessage, ToolCallContent } from "../../../shared/rpc-types";
import { I18nProvider } from "../../lib/i18n";
import { useModelStore } from "../../stores/model";
import { useSessionStore } from "../../stores/session";
import { useToolsStore } from "../../stores/tools";
import {
	buildConversationAnchors,
	buildHistoryRowKeys,
	buildHistoryRows,
	buildTimelineMarkers,
	buildTranscriptRowKeys,
	claimRowEntrances,
	createRowEntranceState,
	findConversationAnchorIndex,
	hasStreamingTranscriptContent,
	isTranscriptAtLiveEdge,
	LIVE_EDGE_SLACK_PX,
	locateEntryRow,
	ProcessTurn,
	ROW_ENTRANCE_TAIL_ROWS,
	shouldRePinTranscript,
	summarizeTurnChanges,
	TurnStatusRow,
	tabAwaitsTranscript,
} from "./ChatStream";
import { foldConversationTurns, mergeSubagentRows, processExpansionKey, processTurnAnchor } from "./chat-stream-utils";
import { foldSubagentNotices } from "./completion-events";

it("streams out replies as prose without a write card while ordinary writes remain work", async () => {
	const { document, window } = parseHTML("<html><body></body></html>");
	Object.assign(window, { omp: { initialLanguagePreference: "en" } });
	vi.stubGlobal("window", window);
	vi.stubGlobal("document", document);
	vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
	const root = createRoot(document.body as unknown as HTMLElement);
	vi.useFakeTimers();
	try {
		for (const text of ["First passage", "First passage completed"]) {
			await act(() =>
				root.render(
					<I18nProvider>
						<ProcessTurn
							expanded={false}
							onExpandedChange={() => {}}
							streamingMessage={{
								role: "assistant",
								timestamp: 1,
								content: [
									{
										type: "toolCall",
										id: "reply",
										name: "write",
										arguments: { path: "out://answer.md", content: text },
									},
								],
							}}
						/>
					</I18nProvider>,
				),
			);
			await act(async () => {
				await vi.advanceTimersByTimeAsync(150);
			});
			expect(document.body.textContent).toContain(text);
			expect(document.body.textContent).not.toContain("answer.md");
		}
		await act(() =>
			root.render(
				<I18nProvider>
					<ProcessTurn
						expanded
						onExpandedChange={() => {}}
						streamingMessage={{
							role: "assistant",
							timestamp: 1,
							content: [
								{
									type: "toolCall",
									id: "file",
									name: "write",
									arguments: { path: "ordinary.txt", content: "saved" },
								},
							],
						}}
					/>
				</I18nProvider>,
			),
		);
		expect(document.body.textContent).toContain("ordinary.txt");
	} finally {
		await act(() => root.unmount());
		vi.unstubAllGlobals();
		vi.useRealTimers();
	}
});

it("explains local cache before the slow-wait threshold and offers Stop without a network diagnosis", async () => {
	const { document, window } = parseHTML("<html><body></body></html>");
	const networkStatus = vi.fn();
	Object.assign(window, { omp: { initialLanguagePreference: "en", system: { networkStatus } } });
	vi.stubGlobal("window", window);
	vi.stubGlobal("document", document);
	vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
	const oldModel = useModelStore.getState().model;
	const oldAwaitingModelSince = useSessionStore.getState().awaitingModelSince;
	useModelStore.setState({ model: { provider: LOCAL_MODEL_PROVIDER, id: "qwen3:0.6b" } });
	useSessionStore.setState({ awaitingModelSince: Date.now() - 8_000 });
	const root = createRoot(document.body as unknown as HTMLElement);
	try {
		await act(() => {
			root.render(
				<I18nProvider>
					<TurnStatusRow />
				</I18nProvider>,
			);
		});
		expect(document.body.textContent).toContain(
			"The next reply can start sooner if the same context is still cached.",
		);
		expect(document.querySelector("button")).toBeNull();
		await act(() => useSessionStore.setState({ awaitingModelSince: Date.now() - 40_000 }));
		expect(document.querySelector("[data-network-wait]")).toBeNull();
		expect(document.querySelector("button")?.textContent).toBe("Stop");
		expect(networkStatus).not.toHaveBeenCalled();
	} finally {
		await act(() => root.unmount());
		useModelStore.setState({ model: oldModel });
		useSessionStore.setState({ awaitingModelSince: oldAwaitingModelSince });
		vi.unstubAllGlobals();
	}
});

const at = "2026-08-05T04:00:00.000Z";

function assistant(content: AgentMessage["content"]): AgentMessage {
	return { role: "assistant", content, timestamp: at };
}

function toolResult(toolCallId: string, isError = false): AgentMessage {
	return {
		role: "toolResult",
		toolCallId,
		toolName: "test",
		content: [{ type: "text", text: "result" }],
		isError,
		timestamp: at,
	};
}

it("keeps a real Eval title inline from toolcall_end through committed and restored work", async () => {
	const { document, window } = parseHTML("<html><body></body></html>");
	Object.assign(window, { omp: { initialLanguagePreference: "en" } });
	vi.stubGlobal("window", window);
	vi.stubGlobal("document", document);
	vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
	const root = createRoot(document.body as unknown as HTMLElement);
	const tools = useToolsStore.getState();
	const read: ToolCallContent = { type: "toolCall", id: "read", name: "read", arguments: { path: "poster.svg" } };
	const evaluation: ToolCallContent = {
		type: "toolCall",
		id: "eval",
		name: "eval",
		arguments: { title: "Verify SVG round trip", code: "private source", language: "js" },
	};
	const start = assistant([]);
	const committed = assistant([read, evaluation]);
	const reportCall = (toolCall: ToolCallContent, contentIndex: number) =>
		tools.applyEvents([
			{
				type: "message_update",
				message: start,
				assistantMessageEvent: { type: "toolcall_end", contentIndex, toolCall, partial: start },
			},
		]);
	const render = async (streamingMessage?: AgentMessage, settled?: AgentMessage) => {
		const row = settled && buildHistoryRows([settled])[0];
		await act(() => {
			root.render(
				<I18nProvider>
					<ProcessTurn
						expanded={false}
						immediateClose
						onExpandedChange={() => {}}
						process={row?.kind === "process" ? row : undefined}
						streamingMessage={streamingMessage}
						working={!!streamingMessage}
					/>
				</I18nProvider>,
			);
		});
	};
	const title = () => document.querySelector(".omp-eval-progress .omp-tool-summary");
	try {
		tools.reset();
		reportCall(read, 0);
		await render(start);
		expect(document.querySelector(".omp-execution-group-description")?.textContent).toBe("Read poster.svg");
		expect(title()).toBeNull();

		await act(() => reportCall(evaluation, 1));
		expect(title()?.textContent).toBe("Verify SVG round trip");
		expect(document.querySelector(".omp-execution-group-description")?.textContent).toBe("Read poster.svg");
		expect(document.body.textContent).not.toContain("private source");

		await act(() => tools.applyEvents([{ type: "message_end", message: committed }]));
		await render(undefined, committed);
		expect(title()?.textContent).toBe("Verify SVG round trip");
		expect(document.querySelectorAll(".omp-tool-body")).toHaveLength(0);

		const restored = structuredClone(committed);
		await act(() => tools.hydrateMessages([restored, toolResult("read"), toolResult("eval")]));
		await render(undefined, restored);
		expect(title()?.textContent).toBe("Verify SVG round trip");
		expect(document.querySelector(".omp-eval-progress .omp-tool-card")?.getAttribute("data-tool-status")).toBe(
			"done",
		);
	} finally {
		await act(() => root.unmount());
		tools.reset();
		vi.unstubAllGlobals();
	}
});

it("keeps a subagent at its spawn when later replies and mixed job results arrive", () => {
	const prompt: AgentMessage = { role: "user", content: "Delegate the review", timestamp: 10 };
	const reply: AgentMessage = { role: "assistant", content: "Continuing the main turn", timestamp: 30 };
	const notice: AgentMessage = {
		role: "custom",
		customType: "irc:incoming",
		details: { from: "review" },
		timestamp: 36,
	};
	const delivery: AgentMessage = {
		role: "custom",
		customType: "async-result",
		timestamp: 40,
		content: "── Job review-2 ──\nReview report\n── Job shell ──\nShell output",
		details: {
			jobs: [
				{ type: "task", jobId: "review-2", agentId: "review" },
				{ type: "task", jobId: "notes" },
				{ type: "bash", jobId: "shell" },
				{ type: "task", jobId: "review", agentId: "not-in-this-transcript" },
			],
		},
	};
	const agents = new Map([
		["review", 20],
		["notes", 35],
	]);
	const completions = new Map<string, AgentMessage[]>();
	const before = mergeSubagentRows(buildHistoryRows([prompt]), new Map([["review", 20]]));
	const replies = new Map<string, number[]>();
	const messages = foldSubagentNotices([prompt, reply, notice, delivery], id => agents.has(id), completions, replies);
	expect(replies.get("review")).toEqual([36]);
	const after = mergeSubagentRows(buildHistoryRows(messages), agents);
	expect(buildHistoryRowKeys(after).slice(0, 2)).toEqual(buildHistoryRowKeys(before));
	expect(after.map(row => row.kind)).toEqual(["message", "subagent", "message", "subagent", "message"]);
	expect(messages[2]?.details).toEqual({
		jobs: [
			{ type: "bash", jobId: "shell" },
			{ type: "task", jobId: "review", agentId: "not-in-this-transcript" },
		],
	});
	expect(completions.get("review")?.[0]?.details).toEqual({
		jobs: [{ type: "task", jobId: "review-2", agentId: "review" }],
	});
	expect(completions.get("notes")?.[0]?.details).toEqual({ jobs: [{ type: "task", jobId: "notes" }] });
});

it("folds repeated coordination into each agent's existing task card without hiding the main answer", () => {
	const agents = new Map([
		["CommunityPalettes", 12],
		["CommunityMedia", 13],
	]);
	const notices: AgentMessage[] = [...agents.keys()].flatMap(from =>
		["irc:incoming", "irc:relay", "irc:autoreply", "irc:relay"].map(
			(customType, index): AgentMessage => ({
				role: "custom",
				customType,
				details: { from, message: "Private coordination" },
				content: "Private coordination",
				timestamp: 20 + index,
			}),
		),
	);
	const prompt: AgentMessage = { role: "user", content: "Check the video sources.", timestamp: 10 };
	const answer: AgentMessage = { role: "assistant", content: "Both sources are verified.", timestamp: 30 };
	const completions = new Map<string, AgentMessage[]>();
	const replies = new Map<string, number[]>();
	const messages = foldSubagentNotices([prompt, ...notices, answer], id => agents.has(id), completions, replies);
	const rows = mergeSubagentRows(buildHistoryRows(messages), agents);
	expect(rows.map(row => (row.kind === "subagent" ? row.id : row.kind))).toEqual([
		"message",
		"CommunityPalettes",
		"CommunityMedia",
		"message",
	]);
	expect(rows.at(-1)).toEqual({ kind: "message", message: answer });
	expect([...replies.keys()]).toEqual([...agents.keys()]);
	expect(messages).toEqual([prompt, answer]);
});

it("adds one row per later turn that successfully reuses the agent", () => {
	const user = (timestamp: number): AgentMessage => ({ role: "user", timestamp, content: "Review this." });
	const send = (id: string, timestamp: number, isError = false): AgentMessage => ({
		...toolResult(id, isError),
		toolName: "write",
		timestamp,
		details: { message: { op: "send", from: "Main", to: "review" } },
	});
	const agents = new Map([["review", 12]]);
	const firstTurn = [user(10), send("same-turn", 13)];
	const history = [
		...firstTurn,
		user(30),
		send("failed", 32, true),
		send("reuse", 33),
		send("second", 34),
		user(40),
		send("again", 41),
	];
	const rows = mergeSubagentRows(buildHistoryRows(history, undefined, agents), agents);
	const first = mergeSubagentRows(buildHistoryRows(firstTurn, undefined, agents), agents);
	expect(buildHistoryRowKeys(rows).slice(0, first.length)).toEqual(buildHistoryRowKeys(first));
	expect(rows.flatMap(row => (row.kind === "subagent" ? [[row.timestamp, row.reuse]] : []))).toEqual([
		[12, undefined],
		[33, "reuse"],
		[41, "again"],
	]);
});

const toolRun: AgentMessage[] = [
	assistant([
		{ type: "text", text: "I will inspect the source." },
		{ type: "toolCall", id: "call-read", name: "read", arguments: { path: "src/a.ts" } },
	]),
	toolResult("call-read"),
	assistant([{ type: "toolCall", id: "call-write", name: "write", arguments: { path: "src/a.ts" } }]),
	toolResult("call-write"),
	assistant([{ type: "text", text: "Implemented and verified." }]),
];

it("keeps narration visible while running and folds it with tools on completion", () => {
	const prompt: AgentMessage = { role: "user", id: "tool-run", content: "Inspect the source." };
	const rows = buildHistoryRows([prompt, ...toolRun]);
	const active = foldConversationTurns(rows, true);
	expect(active.map(row => row.kind)).toEqual(["message", "message", "message", "process"]);
	const settled = foldConversationTurns(rows, false);
	expect(settled).toMatchObject([
		{ kind: "message", message: prompt },
		{
			kind: "process",
			toolCallIds: ["call-read", "call-write"],
			messages: [{ content: [{ type: "text", text: "I will inspect the source." }] }, {}, {}],
		},
		{ kind: "message", message: toolRun.at(-1) },
	]);
	expect(buildHistoryRowKeys(active).at(-1)).toBe(buildHistoryRowKeys(settled)[1]);
});

it("keeps the same work anchor from the initial wait across a notice and multiple tool calls", () => {
	const prompt: AgentMessage = { role: "user", id: "with-notice", content: "Inspect and update." };
	const notice: AgentMessage = { role: "custom", customType: "test-notice", content: "Background check finished." };
	const waiting = buildTranscriptRowKeys([{ kind: "working", anchor: processTurnAnchor(prompt) }])[0];
	const active = foldConversationTurns(
		buildHistoryRows([prompt, ...toolRun.slice(0, 2), notice, ...toolRun.slice(2)]),
		true,
	);
	const work = active.findIndex(row => row.kind === "process");
	expect(active[work]).toMatchObject({ toolCallIds: ["call-read", "call-write"] });
	expect(active.filter(row => row.kind === "process")).toHaveLength(1);
	expect(active).toContainEqual({ kind: "message", message: notice });
	expect(buildTranscriptRowKeys(active)[work]).toBe(waiting);
});

it("keeps the last public update available after interruption without a final answer", () => {
	const rows = buildHistoryRows(toolRun.slice(0, -1));
	const interrupted = foldConversationTurns(rows, false);
	expect(interrupted.map(row => row.kind)).toEqual(["message", "process"]);
	expect(interrupted[1]).toMatchObject({ toolCallIds: ["call-read", "call-write"] });
});

describe("transcript process rows", () => {
	it("splits final reasoning from final text so only the answer stays outside the process row", () => {
		const rows = buildHistoryRows([
			assistant([
				{ type: "thinking", thinking: "Check the boundary first." },
				{ type: "text", text: "The public answer." },
			]),
		]);
		expect(rows.map(row => row.kind)).toEqual(["process", "message"]);

		const process = rows[0];
		const answer = rows[1];
		if (process?.kind !== "process" || answer?.kind !== "message") throw new Error("split rows missing");
		expect(process.stepCount).toBe(1);
		expect(process.messages[0]?.content).toEqual([{ type: "thinking", thinking: "Check the boundary first." }]);
		expect(answer.message.content).toEqual([{ type: "text", text: "The public answer." }]);
	});

	it("preserves public updates and leaves successful checklist updates to the panel", () => {
		const prompt: AgentMessage = { role: "user", content: "Measure backend startup.", timestamp: 1 };
		const first = assistant([
			{ type: "thinking", thinking: "Prepare a clean run." },
			{ type: "toolCall", id: "prep", name: "bash", arguments: {} },
		]);
		const progress = assistant([{ type: "text", text: "The backend is starting; I will check readiness." }]);
		const background: AgentMessage = { role: "custom", customType: "async-result", content: "Startup job finished" };
		const verify = assistant([{ type: "toolCall", id: "verify", name: "bash", arguments: {} }]);
		const answer = assistant([{ type: "text", text: "Ready in 8.16 seconds; voice generation not tested." }]);
		const checklist = assistant([
			{ type: "thinking", thinking: "Close the checklist." },
			{ type: "toolCall", id: "checklist", name: "todo", arguments: { op: "done" } },
		]);
		const success: AgentMessage = {
			...toolResult("checklist"),
			toolName: "todo",
			details: { phases: [{ name: "Checks", tasks: [{ content: "Measure startup", status: "completed" }] }] },
		};
		const followUp: AgentMessage = { role: "user", content: "Was generation tested?", timestamp: 2 };
		const secondAnswer = assistant([{ type: "text", text: "No." }]);
		const rows = buildHistoryRows([
			prompt,
			first,
			progress,
			background,
			verify,
			answer,
			checklist,
			success,
			followUp,
			secondAnswer,
		]);
		expect(rows).toMatchObject([
			{ kind: "message", message: prompt },
			{
				kind: "process",
				stepCount: 2,
				toolCallIds: ["prep"],
				messages: [first],
			},
			{ kind: "message", message: progress },
			{ kind: "message", message: background },
			{ kind: "process", stepCount: 1, toolCallIds: ["verify"], messages: [verify] },
			{ kind: "message", message: answer },
			{ kind: "message", message: followUp },
			{ kind: "message", message: secondAnswer },
		]);

		const failure = { ...success, isError: true };
		expect(buildHistoryRows([checklist, failure])).toMatchObject([{ kind: "process", toolCallIds: ["checklist"] }]);
		expect(buildHistoryRows([checklist, success])).toEqual([]);
	});

	it("keeps a public report visible when the model ends with reasoning only", () => {
		const report = assistant([{ type: "text", text: "The site checks passed." }]);
		const emptyStop = {
			...assistant([{ type: "thinking", thinking: "Nothing more to check." }]),
			stopReason: "stop",
		};
		expect(buildHistoryRows([...toolRun.slice(0, -1), report, emptyStop])).toMatchObject([
			{ kind: "message", message: { content: [{ type: "text", text: "I will inspect the source." }] } },
			{ kind: "process", toolCallIds: ["call-read", "call-write"] },
			{ kind: "message", message: report },
			{ kind: "process", messages: [emptyStop] },
		]);
	});

	it("keeps completed replies outside the work of an automatic continuation", () => {
		const first = { ...assistant([{ type: "text", text: "I fixed the two buttons." }]), stopReason: "stop" };
		const check = assistant([{ type: "toolCall", id: "verify-buttons", name: "bash", arguments: {} }]);
		const last = {
			...assistant([{ type: "text", text: "I verified the buttons in Electron." }]),
			stopReason: "stop",
		};
		expect(buildHistoryRows([first, check, toolResult("verify-buttons"), last])).toMatchObject([
			{ kind: "message", message: first },
			{ kind: "process", toolCallIds: ["verify-buttons"] },
			{ kind: "message", message: last },
		]);
	});

	it("does not hide a final answer just because a background notice arrived later", () => {
		const answer = assistant([{ type: "text", text: "The requested checks passed." }]);
		const notice: AgentMessage = { role: "custom", customType: "async-result", content: "Extra job finished" };
		expect(buildHistoryRows([answer, notice])).toEqual([
			{ kind: "message", message: answer },
			{ kind: "message", message: notice },
		]);
	});

	it("omits punctuation filler instead of allocating an invisible virtual row", () => {
		expect(
			buildHistoryRows([
				assistant([
					{ type: "thinking", thinking: "." },
					{ type: "text", text: "." },
				]),
			]),
		).toEqual([]);
	});
});

describe("full transcript rows", () => {
	it("keeps queued background job output inside its process group", () => {
		const tool = assistant([{ type: "toolCall", id: "check", name: "bash", arguments: {} }]);
		const notice: AgentMessage = { role: "custom", customType: "async-result", content: "Job completed" };
		const answer = assistant([{ type: "text", text: "Done." }]);
		const rows = buildHistoryRows([tool, notice, answer]);
		expect(rows).toMatchObject([
			{ kind: "process", messages: [tool, notice] },
			{ kind: "message", message: answer },
		]);
	});

	it("only hides the duplicate compaction command row", () => {
		const content = "Compaction complete. Tokens: 194693 -> 32316 (saved 162377).";
		const quote: AgentMessage = { role: "user", content };
		const summary: AgentMessage = { role: "compactionSummary", method: "handoff", summary: "Context" };
		const rows = buildHistoryRows([summary, { role: "custom", customType: "command", content }, quote]);
		expect(rows).toEqual([
			{ kind: "message", message: summary },
			{ kind: "message", message: quote },
		]);
	});

	it("moves an opening assistant emoji onto the preceding user message", () => {
		const rows = buildHistoryRows([
			{ role: "user", content: [{ type: "text", text: "Ship it?" }], timestamp: at },
			assistant([{ type: "text", text: "👍\nShipped." }]),
		]);

		expect(rows).toHaveLength(2);
		const user = rows[0];
		const reply = rows[1];
		if (user?.kind !== "message" || reply?.kind !== "message") throw new Error("reaction rows missing");
		expect(user.reaction).toBe("👍");
		expect(reply.message.content).toEqual([{ type: "text", text: "Shipped." }]);
	});

	it("collapses back-to-back identical failed attempts into one card that keeps the latest", () => {
		const failed = (errorMessage: string, timestamp: string): AgentMessage => ({
			role: "assistant",
			content: [],
			stopReason: "error",
			errorMessage,
			timestamp,
		});
		const latest = failed("overloaded", "2026-08-05T04:00:03.000Z");
		const rows = buildHistoryRows([
			{ role: "user", content: [{ type: "text", text: "Go" }], timestamp: at },
			failed("overloaded", at),
			failed("overloaded", "2026-08-05T04:00:02.000Z"),
			latest,
			failed("rate limited", "2026-08-05T04:00:04.000Z"),
		]);

		expect(rows.map(row => (row.kind === "message" ? [row.message.errorMessage, row.repeats] : row.kind))).toEqual([
			[undefined, undefined],
			["overloaded", 3],
			["rate limited", undefined],
		]);
		expect(rows[1]?.kind === "message" && rows[1].message).toBe(latest);
	});

	it("preserves an earlier failure after the user starts another turn", () => {
		const rows = buildHistoryRows([
			{ ...assistant([{ type: "text", text: "Partial reply" }]), errorMessage: "network disconnected" },
			{ role: "user", content: [{ type: "text", text: "Try again" }], timestamp: at },
		]);

		expect(rows).toHaveLength(2);
		const failed = rows[0];
		if (failed?.kind !== "message") throw new Error("partial reply row missing");
		expect(failed.message.errorMessage).toBe("network disconnected");
		expect(failed.message.content).toEqual([{ type: "text", text: "Partial reply" }]);
	});

	it("keeps the model's prose and folds its commands into one disclosure per phase", () => {
		const rows = buildHistoryRows(toolRun);
		expect(rows.map(row => row.kind)).toEqual(["message", "process", "message"]);

		const prose = rows[0];
		if (prose?.kind !== "message") throw new Error("narration row missing");
		expect(prose.message.content).toEqual([{ type: "text", text: "I will inspect the source." }]);

		const process = rows[1];
		if (process?.kind !== "process") throw new Error("process row missing");
		expect(process.toolNames).toEqual(["read", "write"]);

		const answer = rows[2];
		if (answer?.kind !== "message") throw new Error("final answer row missing");
		expect(answer.message.content).toEqual([{ type: "text", text: "Implemented and verified." }]);
	});

	it("renders one marker per narrated phase and aggregates continuation tool state", () => {
		const phaseRows = buildHistoryRows([
			assistant([
				{ type: "text", text: "Validate the updater." },
				{ type: "toolCall", id: "call-check", name: "bash", arguments: { command: "bun check" } },
			]),
			assistant([
				{ type: "text", text: "." },
				{ type: "toolCall", id: "call-format", name: "bash", arguments: { command: "bun format" } },
			]),
			assistant([
				{ type: "thinking", thinking: "The checks passed; launch the audit build." },
				{ type: "text", text: "Launch the audit build." },
				{ type: "toolCall", id: "call-build", name: "bash", arguments: { command: "bun run build" } },
			]),
			assistant([
				{ type: "text", text: "." },
				{ type: "toolCall", id: "call-hub", name: "hub", arguments: { name: "gui-final" } },
			]),
			assistant([
				{ type: "text", text: "." },
				{ type: "toolCall", id: "call-write", name: "write", arguments: { path: "src/app.ts" } },
			]),
			{ role: "custom", customType: "launch-completion", content: "gui-final exited with code 0", timestamp: at },
		]);

		const markers = buildTimelineMarkers(phaseRows);
		expect(markers.map(marker => marker?.state ?? null)).toEqual([null, "done", null, "done", "launch"]);
		expect(markers[1]?.toolIds).toEqual(["call-check", "call-format"]);
		expect(markers[3]?.toolIds).toEqual(["call-build", "call-hub", "call-write"]);
	});
});

describe("streaming transcript visibility", () => {
	it("hides an empty shell but shows it after the first visible delta", () => {
		const shell = assistant([]);
		expect(hasStreamingTranscriptContent(shell, false)).toBe(false);
		expect(hasStreamingTranscriptContent(shell, true)).toBe(true);
	});

	it("does not allocate a blank row for punctuation-only content", () => {
		const shell = assistant([
			{ type: "text", text: "." },
			{ type: "thinking", thinking: "…" },
		]);
		expect(hasStreamingTranscriptContent(shell, false)).toBe(false);
	});
});

describe("virtual transcript identity", () => {
	it("keeps tail following across layout slack and releases on a real scroll-up", () => {
		expect(isTranscriptAtLiveEdge({ scrollHeight: 1000, scrollTop: 800, clientHeight: 200 })).toBe(true);
		// Row re-measurement and fractional scrollTop leave a few pixels under the
		// last row; that gap must not read as "the user scrolled away".
		expect(isTranscriptAtLiveEdge({ scrollHeight: 1000, scrollTop: 790, clientHeight: 200 })).toBe(true);
		expect(
			isTranscriptAtLiveEdge({ scrollHeight: 1000, scrollTop: 800 - LIVE_EDGE_SLACK_PX, clientHeight: 200 }),
		).toBe(false);
		expect(isTranscriptAtLiveEdge({ scrollHeight: 1000, scrollTop: 600, clientHeight: 200 })).toBe(false);
	});

	it("hands the tail back only to a gesture that moved toward it", () => {
		// A tail-follow write that slips into the same frame as an upward gesture
		// leaves the viewport at the live edge. Reading that position as intent clears
		// the gesture latch, so every later append follows and the view the reader just
		// took is lost for the rest of the run.
		expect(shouldRePinTranscript(false, true)).toBe(false);
		expect(shouldRePinTranscript(null, true)).toBe(false);
		// Dragging or flicking to the very bottom re-engages when the gesture ends,
		// not from a position the system itself produced.
		expect(shouldRePinTranscript(true, true)).toBe(true);
		// Toward the tail is not yet on it.
		expect(shouldRePinTranscript(true, false)).toBe(false);
		expect(shouldRePinTranscript(false, false)).toBe(false);
	});

	it("keeps an empty wire message anchored when a tool call finalizes it", () => {
		const message: AgentMessage = {
			role: "assistant",
			content: [],
			timestamp: at,
		};

		const liveKey = buildTranscriptRowKeys([{ kind: "streaming", message }]);
		const finalized: AgentMessage = {
			...message,
			entryId: "persisted-tool",
			content: [{ type: "toolCall", id: "call-finalized", name: "read", arguments: { path: "src/a.ts" } }],
		};
		const finalizedKey = buildHistoryRowKeys(buildHistoryRows([finalized]));

		expect(liveKey).toEqual(finalizedKey);
	});

	it("keeps an explicitly opened or closed live phase separate on finalization", () => {
		const first: AgentMessage = {
			role: "assistant",
			timestamp: 1,
			content: [{ type: "thinking", thinking: "First phase" }],
		};
		const next: AgentMessage = {
			role: "assistant",
			timestamp: 2,
			content: [{ type: "thinking", thinking: "Next phase" }],
		};
		const key = processExpansionKey(next);
		expect(buildHistoryRows([first, next])).toHaveLength(1);
		for (const expanded of [true, false]) {
			const rows = buildHistoryRows([first, next], new Map([[key, expanded]]));
			expect(rows).toHaveLength(2);
			expect(buildHistoryRowKeys(rows)[1]).toBe(key);
		}
	});

	it("keeps the same process expansion key when full mode splits off preceding prose", () => {
		const live: AgentMessage = { role: "assistant", timestamp: 1, content: [] };
		const finalized: AgentMessage = {
			...live,
			content: [
				{ type: "text", text: "Inspect the source." },
				{ type: "toolCall", id: "read-source", name: "read", arguments: { path: "src/a.ts" } },
			],
		};
		const key = processExpansionKey(live);
		const rows = buildHistoryRows([finalized], new Map([[key, true]]));
		const process = rows[1];
		if (process?.kind !== "process") throw new Error("process row missing");
		expect(buildHistoryRowKeys(rows)).toEqual([key, `${key}-1`]);
		expect(processExpansionKey(process.messages[0]!)).toBe(key);
	});

	it("anchors finalization to the first row produced from the live assistant", () => {
		const cases: AgentMessage[] = [
			{
				id: "assistant-thinking",
				role: "assistant",
				content: [
					{ type: "thinking", thinking: "Inspect the boundary." },
					{ type: "text", text: "Final answer" },
				],
				timestamp: at,
			},
			{
				id: "assistant-tool",
				role: "assistant",
				content: [{ type: "toolCall", id: "call-compact", name: "read", arguments: { path: "src/a.ts" } }],
				timestamp: at,
			},
		];

		for (const message of cases) {
			const [liveKey] = buildTranscriptRowKeys([{ kind: "streaming", message }]);
			const [firstFinalizedKey] = buildHistoryRowKeys(buildHistoryRows([message]));
			expect(firstFinalizedKey).toBe(liveKey);
		}
	});

	it("keeps existing row keys stable when a new message is inserted before them", () => {
		const existingRows = buildHistoryRows([
			assistant([{ type: "text", text: "First" }]),
			assistant([{ type: "text", text: "Second" }]),
		]);
		const existingKeys = buildHistoryRowKeys(existingRows);
		const prependedRows = buildHistoryRows([
			{ role: "user", content: [{ type: "text", text: "Prompt" }], timestamp: "2026-08-05T03:59:59.000Z" },
			assistant([{ type: "text", text: "First" }]),
			assistant([{ type: "text", text: "Second" }]),
		]);
		expect(buildHistoryRowKeys(prependedRows).slice(1)).toEqual(existingKeys);
	});
});

describe("conversation navigation anchors", () => {
	it("indexes only user-authored turns and keeps their rendered row targets", () => {
		const rows = buildHistoryRows([
			{ role: "user", content: [{ type: "text", text: "  First\nquestion  " }], timestamp: 100 },
			assistant([{ type: "text", text: "First answer" }]),
			{ role: "user", content: [{ type: "text", text: "Second question" }], timestamp: 300 },
		]);
		const keys = buildHistoryRowKeys(rows);

		expect(buildConversationAnchors(rows, keys)).toEqual([
			{ key: keys[0], rowIndex: 0, preview: "First question", timestamp: 100 },
			{ key: keys[2], rowIndex: 2, preview: "Second question", timestamp: 300 },
		]);
	});

	it("selects the user turn at or immediately before the visible row", () => {
		const anchors = [
			{ key: "one", rowIndex: 2, preview: "One" },
			{ key: "two", rowIndex: 7, preview: "Two" },
			{ key: "three", rowIndex: 12, preview: "Three" },
		];

		expect(findConversationAnchorIndex(anchors, 0)).toBe(0);
		expect(findConversationAnchorIndex(anchors, 7)).toBe(1);
		expect(findConversationAnchorIndex(anchors, 11)).toBe(1);
		expect(findConversationAnchorIndex(anchors, 99)).toBe(2);
		expect(findConversationAnchorIndex([], 3)).toBe(-1);
	});

	it("bounds long prompt previews without changing their target row", () => {
		const rows = buildHistoryRows([
			{ role: "user", content: [{ type: "text", text: "SQL ".repeat(100) }], timestamp: 100 },
		]);
		const [anchor] = buildConversationAnchors(rows, buildHistoryRowKeys(rows));

		expect(anchor?.rowIndex).toBe(0);
		expect(anchor?.preview.length).toBeLessThanOrEqual(180);
		expect(anchor?.preview.endsWith("…")).toBe(true);
	});
});

describe("transcript row entrances", () => {
	function claim(
		latch: ReturnType<typeof createRowEntranceState>,
		sessionId: string,
		live: boolean,
		rowKeys: string[],
	) {
		const mounted = rowKeys.map((key, index) => ({ index, key }));
		return claimRowEntrances(latch, { sessionId, live, rowKeys, mounted });
	}

	/** A transcript long enough that its tail is a definite place. */
	function history(count: number): string[] {
		return Array.from({ length: count }, (_, index) => `r${index}`);
	}

	it("leaves a restored transcript alone, however it lands", () => {
		const latch = createRowEntranceState("session-a", []);
		const restored = history(5);
		// Opening a session restores a view, not content arriving: no cascade, even
		// though the row set grew well past its empty baseline.
		expect(claim(latch, "session-a", false, restored)).toEqual([]);
		expect(claim(latch, "session-a", true, restored)).toEqual([]);
	});

	it("claims a row appended at the tail, exactly once", () => {
		const restored = history(20);
		const latch = createRowEntranceState("session-a", restored);
		const next = [...restored, "live"];
		expect(claim(latch, "session-a", true, next)).toEqual(["live"]);
		// The same row keeps mounting as the view follows the run: no replay.
		expect(claim(latch, "session-a", true, next)).toEqual([]);
	});

	it("claims the reply even when it replaces the waiting row", () => {
		const restored = [...history(20), "pending"];
		const latch = createRowEntranceState("session-a", restored);
		// Sending trades the placeholder for the user row, so the row count never
		// grows: arrival has to be read from the tail, not from a delta.
		expect(claim(latch, "session-a", true, [...history(20), "user", "streaming"])).toEqual(["user", "streaming"]);
	});

	it("does not claim history landing above the tail", () => {
		const restored = history(20);
		const latch = createRowEntranceState("session-a", restored);
		// A page of older rows is fetched while the run is live, so `live` alone
		// cannot tell them apart from the reply.
		const older = ["older-1", "older-2"];
		const next = [...older, ...restored, "live"];
		const claims = claimRowEntrances(latch, {
			sessionId: "session-a",
			live: true,
			rowKeys: next,
			mounted: next.map((key, index) => ({ index, key })),
		});
		expect(claims).toEqual(["live"]);
	});

	it("treats a bulk jump as a restore", () => {
		const latch = createRowEntranceState("session-a", history(2));
		const page = [...history(2), ...Array.from({ length: ROW_ENTRANCE_TAIL_ROWS + 8 }, (_, i) => `hydrated-${i}`)];
		expect(claim(latch, "session-a", true, page)).toEqual([]);
		// The hydrate becomes the baseline: the next live row is the only claim.
		expect(claim(latch, "session-a", true, [...page, "live"])).toEqual(["live"]);
	});

	it("rebaselines on a session switch instead of animating the new view", () => {
		const latch = createRowEntranceState("session-a", history(20));
		const other = history(30);
		expect(claim(latch, "session-b", true, other)).toEqual([]);
		expect(claim(latch, "session-b", true, [...other, "a30"])).toEqual(["a30"]);
	});
});

describe("tabAwaitsTranscript", () => {
	it("lets a fresh tab show its start screen while the sidecar boots", () => {
		expect(tabAwaitsTranscript({})).toBe(false);
	});

	it("keeps a resuming tab on the loading state so the start screen never flashes before history", () => {
		expect(tabAwaitsTranscript({ sessionPath: "/sessions/a.jsonl" })).toBe(true);
		expect(tabAwaitsTranscript({ pendingSessionPath: "/sessions/b.jsonl" })).toBe(true);
		// An unknown tab is treated conservatively, as one with history.
		expect(tabAwaitsTranscript(undefined)).toBe(true);
	});
});

describe("summarizeTurnChanges", () => {
	const edit = (file: string, timestamp: number, adds: number, removes: number, extra = {}) => ({
		file,
		timestamp,
		adds,
		removes,
		isError: false,
		isVirtual: false,
		...extra,
	});

	it("counts the run's files once and its lines every time, ignoring what changed nothing on disk", () => {
		const summary = summarizeTurnChanges(
			[
				edit("src/a.ts", 900, 7, 7), // before this prompt: an earlier run's edit
				edit("src/a.ts", 1_000, 2, 1),
				edit("src/a.ts", 1_100, 3, 0), // same file again
				edit("src/b.ts", 1_200, 1, 4),
				edit("src/c.ts", 1_300, 9, 9, { isError: true }), // failed edit
				edit("memory://notes", 1_400, 5, 0, { isVirtual: true }), // not a file
				edit("src/d.ts", 1_500, 0, 2),
			],
			1_000,
		);
		expect(summary).toEqual({
			files: 3,
			adds: 6,
			removes: 7,
		});
		expect(summarizeTurnChanges([edit("src/a.ts", 900, 1, 1)], 1_000)).toBeNull();
	});
});

describe("locating a message to open at", () => {
	const narrated = assistant([
		{ type: "text", text: "Checking the signer." },
		{ type: "toolCall", id: "call-sign", name: "bash", arguments: { command: "codesign -v" } },
	]);
	const transcript: AgentMessage[] = [
		{ role: "user", content: "why does notarize fail", timestamp: at, entryId: "u1" },
		{ ...narrated, entryId: "a1" },
		toolResult("call-sign"),
		{ ...assistant([{ type: "text", text: "It needs the hardened runtime." }]), entryId: "a2" },
	];

	it("finds a message's own row, or the folded group that has to open to show it", () => {
		const rows = buildHistoryRows(transcript);
		expect(locateEntryRow(rows, "u1")).toEqual({ index: 0, kind: "message" });
		expect(locateEntryRow(rows, "a1")).toEqual({ index: 1, kind: "message" });
		expect(locateEntryRow(rows, "a2")).toEqual({ index: 3, kind: "message" });
	});

	it("reports a message the open branch does not contain", () => {
		expect(locateEntryRow(buildHistoryRows(transcript), "elsewhere")).toBeNull();
	});
});
