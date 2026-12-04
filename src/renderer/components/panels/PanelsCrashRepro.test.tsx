/**
 * Reproduction: mounting the agents/diff panels against RUNNING-state stores
 * (partial tool executions, live subagents) must not crash the renderer.
 */
import { parseHTML } from "linkedom";
import { act, Profiler, type ReactElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AgentMessage, SubagentSnapshot } from "../../../shared/rpc-types";
import { I18nProvider } from "../../lib/i18n";
import { useMessagesStore } from "../../stores/messages";
import { useSubagentsStore } from "../../stores/subagents";
import { useToolsStore } from "../../stores/tools";
import { useUiStore } from "../../stores/ui";
import { SubagentHistoryCard, SubagentHistoryDialog } from "../chat/dock/AgentsDockCard";
import { DiffPanel } from "./DiffPanel";

const { document, window, Event, HTMLElement, Node } = parseHTML("<html><body></body></html>");
const globals = globalThis as Record<string, unknown>;
globals.document = document;
globals.window = window;
globals.Event = Event;
globals.HTMLElement = HTMLElement;
globals.Node = Node;
globals.IS_REACT_ACT_ENVIRONMENT = true;
globals.requestAnimationFrame = (callback: () => void) => setTimeout(callback, 0);

// Minimal omp bridge: SubagentTranscript fetches transcripts on mount.
const getSubagentMessages = vi.fn(async () => ({
	type: "response",
	command: "get_subagent_messages",
	success: true,
	data: { messages: [] as AgentMessage[] },
}));
const ompWindow = window as unknown as { omp: { rpc: { getSubagentMessages: typeof getSubagentMessages } } };
ompWindow.omp = { rpc: { getSubagentMessages } };

const elementPrototype = HTMLElement.prototype as unknown as Record<string, unknown>;
if (typeof elementPrototype.scrollIntoView !== "function") elementPrototype.scrollIntoView = () => {};

let container: HTMLElement;
let root: Root;

async function flush(): Promise<void> {
	await act(async () => {
		const { promise, resolve } = Promise.withResolvers<void>();
		setTimeout(resolve, 0);
		await promise;
	});
}

async function mount(element: ReactElement): Promise<void> {
	container = document.createElement("div") as unknown as HTMLElement;
	document.body.appendChild(container as never);
	root = createRoot(container as unknown as Element);
	await act(async () => {
		root.render(<I18nProvider>{element}</I18nProvider>);
	});
	await flush();
}

afterEach(async () => {
	if (root) {
		await act(async () => {
			root.unmount();
		});
	}
	container?.remove();
	useToolsStore.getState().reset();
	useSubagentsStore.getState().reset();
	useMessagesStore.getState().reset();
	useUiStore.getState().setDiffScope("current");
	getSubagentMessages.mockClear();
	getSubagentMessages.mockResolvedValue({
		type: "response",
		command: "get_subagent_messages",
		success: true,
		data: { messages: [] },
	});
});

describe("panels under running state", () => {
	it("DiffPanel mounts with mid-flight tool executions (no result yet)", async () => {
		useToolsStore.setState({
			activeTools: new Map([
				[
					"call_1",
					{
						toolName: "edit",
						args: { path: "src/a.ts", old_string: "a", new_string: "b" },
						status: "running" as const,
						partialResult: null,
						streamingArgs: "",
						result: null,
						isError: false,
						startTime: Date.now() - 5000,
					},
				],
				[
					"call_2",
					{
						toolName: "write",
						args: { path: "src/b.ts", content: "hello\nworld" },
						status: "pending" as const,
						partialResult: null,
						streamingArgs: '{"path":"src/b.ts"',
						result: null,
						isError: false,
						startTime: Date.now() - 3000,
					},
				],
				[
					"call_3",
					{
						toolName: "bash",
						args: { command: "ls" },
						status: "running" as const,
						partialResult: null,
						streamingArgs: "",
						result: null,
						isError: false,
						startTime: Date.now() - 1000,
					},
				],
			]) as never,
		});
		await mount(<DiffPanel />);
		expect(document.body.textContent).toBeTruthy();
	});

	it("DiffPanel refreshes session edits on settlement, not tool output or Repository updates", async () => {
		useToolsStore.setState({
			activeTools: new Map([
				[
					"call_9",
					{
						toolName: "edit",
						args: { path: "src/a.ts", old_string: "a", new_string: "b" },
						status: "done" as const,
						partialResult: null,
						streamingArgs: "",
						result: {
							content: [{ type: "text", text: "edited" }],
							details: { diff: "--- a/src/a.ts\n+++ b/src/a.ts\n@@ -1 +1 @@\n-a\n+b", path: "src/a.ts" },
						},
						isError: false,
						startTime: Date.now() - 9000,
						endTime: Date.now() - 8000,
					},
				],
			]) as never,
		});
		const onRender = vi.fn();
		await mount(
			<Profiler id="diff" onRender={onRender}>
				<DiffPanel />
			</Profiler>,
		);
		await act(async () => {
			const scope = document.querySelector('button[aria-label="Choose which changes to show"]');
			if (!scope) throw new Error("change scope picker missing");
			scope.dispatchEvent(new Event("click", { bubbles: true }));
		});
		await act(async () => {
			const edits = Array.from(document.querySelectorAll('[role="menu"] button')).find(button =>
				(button.textContent ?? "").startsWith("Session edits"),
			);
			if (!edits) throw new Error("Session edits scope missing");
			edits.dispatchEvent(new Event("click", { bubbles: true }));
		});
		// The newest file opens with its diff: name, folder, and the +/- it applied.
		const card = document.querySelector('[aria-expanded="true"]');
		expect(card?.getAttribute("title") ?? card?.textContent).toContain("a.ts");
		expect(document.body.textContent).toContain("+1");
		expect(document.body.textContent).toContain("−1");

		const { applyEvents } = useToolsStore.getState();
		const start = (toolCallId: string, toolName: string, args: Record<string, unknown>) =>
			applyEvents([{ type: "tool_execution_start", toolCallId, toolName, args }]);
		const finish = (toolCallId: string, toolName: string, result: unknown, isError = false) =>
			applyEvents([{ type: "tool_execution_end", toolCallId, toolName, result, isError }]);
		onRender.mockClear();
		await act(async () => {
			start("cmd", "bash", { command: "ls" });
			applyEvents([
				{
					type: "tool_execution_update",
					toolCallId: "cmd",
					toolName: "bash",
					args: { command: "ls" },
					partialResult: { content: [] },
				},
			]);
			start("patch", "edit", { path: "src/fail.ts" });
			finish("cmd", "bash", { content: [{ type: "text", text: "listed" }] });
		});
		expect(onRender).not.toHaveBeenCalled();
		await act(async () => {
			finish("patch", "edit", { content: [{ type: "text", text: "permission denied" }] }, true);
		});
		expect(document.body.textContent).toContain("fail.ts");
		expect(document.body.textContent).toContain("permission denied");

		await act(async () => useUiStore.getState().setDiffScope("repository"));
		await flush();
		onRender.mockClear();
		await act(async () => {
			start("write", "write", { path: "src/new.ts", content: "new contents" });
			finish("write", "write", { content: [] });
		});
		expect(onRender).not.toHaveBeenCalled();
		expect(document.body.textContent).not.toContain("new.ts");
		await act(async () => useUiStore.getState().setDiffScope("current"));
		expect(document.body.textContent).toContain("new.ts");
		await act(async () => useToolsStore.getState().reset());
		expect(document.body.textContent).not.toContain("new.ts");
		expect(document.body.textContent).not.toContain("fail.ts");
	});

	it("opens a transcript dialog for a running subagent without rendering its assignment", async () => {
		const snapshot: SubagentSnapshot = {
			id: "sub-1",
			agent: "scout",
			description: "Read-only research",
			assignment: "# Target\nRead every related source file and report the implementation details.",
			status: "started",
			index: 0,
			sessionFile: "/tmp/sub-1.jsonl",
			lastUpdate: Date.now(),
		};
		getSubagentMessages.mockResolvedValueOnce({
			type: "response",
			command: "get_subagent_messages",
			success: true,
			data: {
				messages: [{ role: "assistant", content: "Transcript loaded" }],
			},
		});
		useSubagentsStore.getState().setSnapshots([snapshot]);
		const host = document.createElement("div") as unknown as HTMLDivElement;
		document.body.appendChild(host as never);
		try {
			function Card() {
				const [agentId, setAgentId] = useState<string | null>(null);
				return (
					<>
						<SubagentHistoryCard agentId={snapshot.id} full={false} onOpen={setAgentId} />
						<SubagentHistoryDialog
							agentId={agentId}
							completions={undefined}
							dialogHost={host}
							onClose={() => setAgentId(null)}
						/>
					</>
				);
			}
			await mount(<Card />);
			expect(document.body.textContent).toContain("Read-only research");
			expect(document.body.textContent).not.toContain("# Target");
			const row = document.querySelector('button[aria-haspopup="dialog"]');
			if (!row) throw new Error("missing subagent transcript row");
			await act(async () => {
				row.dispatchEvent(new Event("click", { bubbles: true, cancelable: true }));
			});
			await flush();
			expect(getSubagentMessages).toHaveBeenCalledWith("sub-1", "/tmp/sub-1.jsonl", 0);
			expect(host.querySelector('[role="dialog"]')?.textContent).toContain("Transcript loaded");
		} finally {
			host.remove();
		}
	});
});
