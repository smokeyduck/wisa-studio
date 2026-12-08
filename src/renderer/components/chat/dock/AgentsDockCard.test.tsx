/** Transcript subagent cards, scoped dialog, and stream-time polling. */
import { parseHTML } from "linkedom";
import { act, type ReactElement, useState } from "react";
import type { Root } from "react-dom/client";
import { afterEach, describe, expect, it, type Mock, vi } from "vitest";
import type { AgentMessage, AgentProgress, RpcCommand, RpcResponse, SubagentSnapshot } from "../../../../shared/rpc-types";
import { useSubagentStreamPoll } from "../../../hooks/use-subagent-stream-poll";
import { I18nProvider } from "../../../lib/i18n";
import { resetTabRoute } from "../../../lib/tab-routing";
import { type SessionStore, useSessionStore } from "../../../stores/session";
import {
	deleteSessionRuntime,
	SessionRuntimeProvider,
	sessionRuntimeStore,
	setFocusedSessionRuntime,
} from "../../../stores/session-runtime-context";
import { useSettingsStore } from "../../../stores/settings";
import { type SubagentsStore, useSubagentsStore } from "../../../stores/subagents";
import { createTabRuntime } from "../../../stores/tab-runtime";
import { useTabsStore } from "../../../stores/tabs";

const { document, window, Event, HTMLElement, Node } = parseHTML("<html><body></body></html>");
const globals = globalThis as Record<string, unknown>;
globals.document = document;
globals.window = window;
globals.Event = Event;
globals.HTMLElement = HTMLElement;
globals.Node = Node;
globals.IS_REACT_ACT_ENVIRONMENT = true;
globals.requestAnimationFrame = (callback: () => void) => setTimeout(callback, 0);

// Deferred until after the globals above: react-dom computes DOM support
// flags at evaluation time.
const { createRoot } = await import("react-dom/client");
const { SubagentHistoryCard, SubagentHistoryDialog } = await import("./AgentsDockCard");
const { WorkspaceDock } = await import("./WorkspaceDock");

function PollingWorkspaceDock() {
	useSubagentStreamPoll(true, 25);
	return <WorkspaceDock />;
}

const getSubagents: Mock = vi.fn(async () => ({
	type: "response",
	command: "get_subagents",
	success: true,
	data: { subagents: [] },
}));
const commandForTab = vi.fn<(tabId: string, command: RpcCommand) => Promise<RpcResponse>>();
const ompWindow = window as unknown as { omp: { rpc: { getSubagents: Mock; commandForTab?: typeof commandForTab } } };
ompWindow.omp = { rpc: { getSubagents } };

function snap(overrides: Partial<SubagentSnapshot>): SubagentSnapshot {
	return { id: "a1", index: 1, agent: "scout", status: "running", lastUpdate: Date.now(), ...overrides };
}

function progress(overrides: Partial<AgentProgress>): AgentProgress {
	return {
		index: 1,
		id: "a1",
		agent: "scout",
		agentSource: "bundled",
		status: "running",
		task: "audit",
		recentTools: [],
		recentOutput: [],
		toolCount: 0,
		requests: 1,
		tokens: 12_345,
		cost: 0.4321,
		durationMs: 60_000,
		...overrides,
	};
}

let container: HTMLElement;
let root: Root;

async function flush(): Promise<void> {
	await act(async () => {
		const { promise, resolve } = Promise.withResolvers<void>();
		setTimeout(resolve, 0);
		await promise;
	});
}

function activateTab(): void {
	useTabsStore.setState({
		tabs: [{ id: "t1", cwd: "/w", status: "ready", kind: "agent", unreadDone: false }],
		activeTabId: "t1",
		bundles: new Map(),
	});
	useSessionStore.setState({ sessionId: "s1" });
	resetTabRoute();
}

async function mount(element: ReactElement): Promise<void> {
	activateTab();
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
	Object.defineProperty(document, "hidden", { configurable: true, value: false });
	getSubagents.mockReset().mockResolvedValue({
		type: "response",
		command: "get_subagents",
		success: true,
		data: { subagents: [] },
	});
	useSubagentsStore.getState().reset();
	useSettingsStore.getState().reset();
	useSessionStore.setState({ isStreaming: false });
	useTabsStore.getState().reset();
	resetTabRoute();
	deleteSessionRuntime("tab-foreground");
	deleteSessionRuntime("tab-background");
	setFocusedSessionRuntime(null);
	commandForTab.mockReset();
	delete ompWindow.omp.rpc.commandForTab;
});

function containerText(): string {
	return container.textContent ?? "";
}

function HistoryCardWithDialog(props: InspectorFixtureProps) {
	const sessionId = useSessionStore(state => state.sessionId);
	return <SelectedCard {...props} key={sessionId} />;
}

interface InspectorFixtureProps {
	dialogHost: HTMLElement;
	completions?: readonly AgentMessage[];
}

function SelectedCard({ dialogHost, completions }: InspectorFixtureProps) {
	const [selectedId, setSelectedId] = useState<string | null>(null);
	return (
		<>
			<SubagentHistoryCard agentId="a1" full={false} onOpen={setSelectedId} />
			<SubagentHistoryDialog
				agentId={selectedId}
				completions={completions}
				dialogHost={dialogHost}
				onClose={() => setSelectedId(null)}
			/>
		</>
	);
}

describe("subagent history card", () => {
	it("keeps the card mounted and updates its status when the agent completes", async () => {
		const running = snap({
			agent: "task",
			description: "Scope",
			task: "Complete assignment thoroughly:\n\n# Change\n- Inspect session switching",
			progress: progress({ resolvedModel: "openai-codex/gpt-5.6-sol:max" }),
		});
		useSubagentsStore.getState().setSnapshots([running]);
		await mount(<SubagentHistoryCard agentId="a1" full onOpen={vi.fn()} replied />);
		const card = container.querySelector('[aria-haspopup="dialog"]');
		expect(card?.textContent).toContain("running");
		expect(card?.textContent).toContain("Inspect session switching");
		expect(card?.textContent).toContain("Agent #2");
		expect(card?.textContent).toContain("Sent a message");
		expect(card?.textContent).not.toContain("Scope");
		expect(card?.textContent).not.toContain("completed");
		expect(containerText()).toContain("openai-codex/gpt-5.6-sol:max");
		expect(containerText()).toContain("12.3k tokens");
		expect(containerText()).toContain("$0.4321");
		await act(async () => {
			useSubagentsStore.getState().setSnapshots([{ ...running, status: "completed", live: false }]);
		});
		expect(container.querySelector('[aria-haspopup="dialog"]')).toBe(card);
		expect(card?.textContent).toContain("completed");
	});

	it("credits only the route that made the initial choice, even after a model fallback", async () => {
		const previousCore = snap({
			progress: progress({
				resolvedModel: "fixture/original",
				resolvedModelRoute: "Initial route selected by native Judge",
			}),
		});
		useSubagentsStore.getState().setSnapshots([previousCore]);
		await mount(<SubagentHistoryCard agentId="a1" full={false} onOpen={vi.fn()} />);
		expect(containerText()).toContain("Automatic routing selected: fixture/original");
		expect(containerText()).not.toContain("Jev selected:");

		await act(async () => {
			useSubagentsStore.getState().setSnapshots([
				snap({
					progress: progress({
						resolvedModel: "fixture/fallback",
						resolvedModelIsFallback: true,
						modelRouting: { status: "selected", source: "jev", model: "fixture/original" },
					}),
				}),
			]);
		});
		expect(containerText()).toContain("Jev selected: fixture/original");
		expect(containerText()).toContain("fixture/fallback");
	});

	it("does not leave a model selection running on a cancelled card", async () => {
		useSubagentsStore
			.getState()
			.setSnapshots([
				snap({ status: "aborted", live: false, progress: progress({ modelRouting: { status: "selecting" } }) }),
			]);
		await mount(<SubagentHistoryCard agentId="a1" full={false} onOpen={vi.fn()} />);
		expect(containerText()).toContain("cancelled");
		expect(containerText()).not.toContain("Choosing a model…");
	});

	it("shows the reply acknowledgement once inside the task's existing facts card", async () => {
		const agent = snap({
			id: "CommunityPalettes",
			status: "completed",
			description: "Verify video sources",
			progress: progress({}),
		});
		useSubagentsStore.getState().setSnapshots([agent]);
		await mount(<SubagentHistoryCard agentId="CommunityPalettes" full={false} onOpen={vi.fn()} replied />);
		expect(containerText().match(/Sent a message/g)).toEqual(["Sent a message"]);
		expect(containerText()).toContain("Verify video sources");
		expect(containerText()).toContain("completed");
		expect(containerText()).toContain("12.3k tokens");
		expect(containerText()).toContain("$0.4321");
		expect(containerText()).not.toContain("Agent CommunityPalettes replied.");
	});

	it("loads the clicked row’s transcript from its owning tab and centers it in that chat host", async () => {
		const active = createTabRuntime("tab-foreground");
		const background = createTabRuntime("tab-background");
		setFocusedSessionRuntime(active.tabId);
		sessionRuntimeStore<SubagentsStore>(active.tabId, "subagents")
			?.getState()
			.setSnapshots([snap({ agent: "Foreground" })]);
		sessionRuntimeStore<SubagentsStore>(background.tabId, "subagents")
			?.getState()
			.setSnapshots([snap({ agent: "Background" })]);
		commandForTab.mockImplementation(async (tabId, command) => ({
			type: "response",
			command: command.type,
			success: true,
			data: { messages: [{ role: "assistant", content: `Transcript from ${tabId}` }] },
		}));
		ompWindow.omp.rpc.commandForTab = commandForTab;
		const host = document.createElement("div") as unknown as HTMLDivElement;
		document.body.appendChild(host as never);
		try {
			await mount(
				<SessionRuntimeProvider runtime={background}>
					<HistoryCardWithDialog dialogHost={host} />
				</SessionRuntimeProvider>,
			);
			expect(containerText()).toContain("Background");
			expect(containerText()).not.toContain("Foreground");
			const row = container.querySelector<HTMLButtonElement>('[aria-haspopup="dialog"]');
			if (!row) throw new Error("missing agent row");
			await act(async () => row.click());
			expect(host.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toBe("Conversation");
			expect(host.querySelector('[role="dialog"]')?.textContent).toContain("Transcript from tab-background");
			expect(commandForTab).toHaveBeenCalledWith(
				"tab-background",
				expect.objectContaining({ type: "get_subagent_messages" }),
				undefined,
			);
			const close = host.querySelector<HTMLButtonElement>('button[aria-label="Close"]');
			if (!close) throw new Error("missing transcript dialog close button");
			await act(async () => close.click());
			expect(host.querySelector('[role="dialog"]')).toBeNull();
			await act(async () => row.click());
			expect(host.querySelector('[role="dialog"]')).not.toBeNull();
			await act(async () => {
				sessionRuntimeStore<SessionStore>(background.tabId, "session")?.setState({ sessionId: "replacement" });
			});
			expect(host.querySelector('[role="dialog"]')).toBeNull();
		} finally {
			host.remove();
		}
	});

	it("shows reports before reading conversation pages and retries on their owning tab", async () => {
		const active = createTabRuntime("tab-foreground");
		const background = createTabRuntime("tab-background");
		setFocusedSessionRuntime(active.tabId);
		const sessionFile = "/w/background.jsonl";
		sessionRuntimeStore<SubagentsStore>(background.tabId, "subagents")?.getState().setSnapshots([
			snap({ description: "Review the launch", status: "completed", sessionFile }),
		]);
		ompWindow.omp.rpc.commandForTab = commandForTab;
		const reports: readonly AgentMessage[] = [
			{
				role: "custom",
				customType: "async-result",
				content:
					"<system-notice>\n── Job other-agent ──\nReport from the other agent\n── Job report-1 (Review) ──\n**Launch looks good.**\n</system-notice>",
				details: { jobs: [{ jobId: "report-1", agentId: "a1", type: "task" }] },
			},
			{
				role: "custom",
				customType: "async-result",
				content: "<system-notice>Background job finished.\nChecked the rollback steps too.\n</system-notice>",
				details: { jobs: [{ jobId: "report-2", type: "task" }] },
			},
		];
		commandForTab
			.mockResolvedValueOnce({
				type: "response",
				command: "get_subagent_messages",
				success: true,
				data: { messages: [{ role: "assistant", content: "First conversation page" }], nextByte: 128 },
			})
			.mockResolvedValueOnce({
				type: "response",
				command: "get_subagent_messages",
				success: false,
				error: "Could not read the next page",
			})
			.mockResolvedValueOnce({
				type: "response",
				command: "get_subagent_messages",
				success: true,
				data: { messages: [{ role: "assistant", content: "Retried conversation page" }], nextByte: 256 },
			});
		const host = document.createElement("div") as unknown as HTMLDivElement;
		document.body.appendChild(host as never);
		try {
			await mount(
				<SessionRuntimeProvider runtime={background}>
					<HistoryCardWithDialog completions={reports} dialogHost={host} />
				</SessionRuntimeProvider>,
			);
			const row = container.querySelector<HTMLButtonElement>('[aria-haspopup="dialog"]');
			await act(async () => row?.click());
			const dialog = host.querySelector<HTMLElement>('[role="dialog"][aria-label="Review the launch"]');
			if (!dialog) throw new Error("missing agent inspector in the owning pane");
			const clickButton = async (label: string) => {
				const button = Array.from(dialog.querySelectorAll<HTMLButtonElement>("button")).find(
					item => item.textContent === label,
				);
				if (!button) throw new Error(`missing button: ${label}`);
				await act(async () => button.click());
			};
			expect(dialog.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toBe("Report");
			expect(dialog.textContent).toContain("Launch looks good.");
			expect(dialog.textContent).toContain("Checked the rollback steps too.");
			expect(dialog.textContent).not.toContain("Report from the other agent");
			expect(dialog.textContent).not.toContain("Background job finished.");
			expect(commandForTab).not.toHaveBeenCalled();

			await clickButton("Conversation");
			expect(dialog.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toBe("Conversation");
			expect(dialog.textContent).toContain("First conversation page");
			expect(dialog.textContent).not.toContain("Launch looks good.");
			await clickButton("Load more");
			expect(dialog.querySelector('[role="alert"]')?.textContent).toContain("Could not read the next page");
			expect(dialog.textContent).toContain("First conversation page");
			await clickButton("Retry");
			expect(dialog.textContent).toContain("First conversation page");
			expect(dialog.textContent).toContain("Retried conversation page");

			await clickButton("Report");
			expect(dialog.textContent).not.toContain("Retried conversation page");
			await clickButton("Conversation");
			expect(dialog.textContent).toContain("Retried conversation page");
			expect(commandForTab.mock.calls).toEqual(
				[0, 128, 128].map(fromByte => [
					"tab-background",
					{ type: "get_subagent_messages", subagentId: "a1", sessionFile, fromByte },
					undefined,
				]),
			);
		} finally {
			host.remove();
		}
	});

	it("polls get_subagents while streaming independently of the transcript block and stops when the turn ends", async () => {
		// Real timers + a short injected cadence: vi.useFakeTimers/advanceTimers
		// are vitest-only, and this file must also pass under `bun test`.
		const sleep = (ms: number) => {
			const { promise, resolve } = Promise.withResolvers<void>();
			setTimeout(resolve, ms);
			return promise;
		};
		// A frame-less park must still reach the sidebar and drawer with the block off.
		useSettingsStore.setState({ pinnedAgents: "off" });
		useSubagentsStore.getState().setSnapshots([snap({ id: "a1", status: "running" })]);
		getSubagents.mockResolvedValue({
			type: "response",
			command: "get_subagents",
			success: true,
			data: { subagents: [snap({ id: "a1", status: "parked" })] },
		});
		activateTab();
		useSessionStore.setState({ isStreaming: true });
		container = document.createElement("div") as unknown as HTMLElement;
		document.body.appendChild(container as never);
		root = createRoot(container as unknown as Element);
		await act(async () => {
			root.render(
				<I18nProvider>
					<PollingWorkspaceDock />
				</I18nProvider>,
			);
		});
		expect(container.querySelector('section[aria-label="Agents"]')).toBeNull();
		expect(getSubagents).not.toHaveBeenCalled();

		await act(async () => {
			await sleep(60);
		});
		expect(getSubagents.mock.calls.length).toBeGreaterThanOrEqual(1);

		// Roster polling sleeps while hidden and refreshes immediately on return.
		await act(async () => {
			Object.defineProperty(document, "hidden", { configurable: true, value: true });
			document.dispatchEvent(new Event("visibilitychange"));
		});
		const callsWhileHidden = getSubagents.mock.calls.length;
		await act(async () => {
			await sleep(60);
		});
		expect(getSubagents.mock.calls.length).toBe(callsWhileHidden);
		await act(async () => {
			Object.defineProperty(document, "hidden", { configurable: true, value: false });
			document.dispatchEvent(new Event("visibilitychange"));
		});
		expect(getSubagents.mock.calls.length).toBe(callsWhileHidden + 1);

		// Turn ends → interval cleared, no further polls.
		await act(async () => {
			useSessionStore.setState({ isStreaming: false });
		});
		const callsAtStop = getSubagents.mock.calls.length;
		await act(async () => {
			await sleep(60);
		});
		expect(getSubagents.mock.calls.length).toBe(callsAtStop);
	});
});
