/**
 * Contract tests for the pending-model indicator: the chat must show a live
 * "waiting for model response" row between turn_start and the first streamed
 * message, because a stalled provider request (slow first event, transport
 * retry) is otherwise indistinguishable from a dead UI. Covers the
 * useRpcEvents event wiring (which events arm/clear `awaitingModelSince`) and
 * the PendingModelRow elapsed-time rendering. Rendered with react-dom/client
 * into a linkedom document (same harness as ForkHandoffDialogs.test.tsx).
 */

import { parseHTML } from "linkedom";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, type Mock, vi } from "vitest";
import type { IpcSidecarStatusPayload, IpcTabInfo } from "../../shared/ipc-types";
import type {
	AgentMessage,
	AgentSessionEvent,
	CommandOutputFrame,
	ExtensionErrorFrame,
	ModelCatalogUpdateFrame,
	PromptResultFrame,
	RpcBtwFrame,
	RpcCommand,
	RpcResponse,
	SessionInfoUpdateFrame,
	TodoPhase,
} from "../../shared/rpc-types";
import { TurnStatusRow } from "../components/chat/ChatStream";
import { StreamingText } from "../components/chat/StreamingText";
import { hydrateDisplayPreferences } from "../lib/display-preferences";
import { formatClock } from "../lib/format";
import { I18nProvider, translate } from "../lib/i18n";
import type { BtwStore } from "../stores/btw";
import { type MessagesStore, useMessagesStore } from "../stores/messages";
import { type ModelStore, useModelStore } from "../stores/model";
import { type SessionStore, useSessionStore } from "../stores/session";
import {
	SessionRuntimeProvider,
	sessionRuntime,
	sessionRuntimeStore,
	setFocusedSessionRuntime,
} from "../stores/session-runtime-context";
import { useSettingsStore } from "../stores/settings";
import { useSubagentsStore } from "../stores/subagents";
import { ensureTabRuntime } from "../stores/tab-runtime";
import { useSessionTabs, useTabsStore } from "../stores/tabs";
import { useToastStore } from "../stores/toast";
import { useTodoStore } from "../stores/todo";
import { useToolsStore } from "../stores/tools";
import { cachedTranscript, clearTranscriptCache } from "../stores/transcript-cache";
import { useTurnNoticesStore } from "../stores/turn-notices";
import { useUiStore } from "../stores/ui";
import { loadEarlierTranscript } from "./session-hydration";
import { hydrateSession, hydrateTabSession, useRpcEvents } from "./use-rpc-events";

const { document, window, Event, CustomEvent, HTMLElement, Node } = parseHTML("<html><body></body></html>");

const globals = globalThis as Record<string, unknown>;
globals.document = document;
globals.window = window;
globals.Event = Event;
// Node's own CustomEvent cannot be dispatched through linkedom's window.
globals.CustomEvent = CustomEvent;
globals.HTMLElement = HTMLElement;
globals.Node = Node;
globals.IS_REACT_ACT_ENVIRONMENT = true;
globals.requestAnimationFrame = (callback: () => void) => setTimeout(callback, 0);

const elementPrototype = HTMLElement.prototype as unknown as Record<string, unknown>;
if (typeof elementPrototype.scrollIntoView !== "function") elementPrototype.scrollIntoView = () => {};

interface TestElement {
	textContent: string | null;
	remove: () => void;
	appendChild: (child: TestElement) => void;
}

function success(data: unknown): RpcResponse {
	return { type: "response", command: "test", success: true, data };
}

type BatchHandler = (events: AgentSessionEvent[]) => void;
type CommandOutputHandler = (frame: CommandOutputFrame) => void;
type PromptResultHandler = (frame: PromptResultFrame) => void;
type ModelCatalogUpdateHandler = (frame: ModelCatalogUpdateFrame) => void;

interface MockOmp {
	tabs: {
		setActive: Mock<(tabId: string) => Promise<boolean>>;
	};
	rpc: {
		getState: Mock<() => Promise<RpcResponse>>;
		getTranscript: Mock<() => Promise<RpcResponse>>;
		getSubagents: Mock<() => Promise<RpcResponse>>;
		getGoal: Mock<() => Promise<RpcResponse>>;
		getLoopMode: Mock<() => Promise<RpcResponse>>;
		getVibeMode: Mock<() => Promise<RpcResponse>>;
		getQueue: Mock<() => Promise<RpcResponse>>;
		getSettings: Mock<(keys: string[]) => Promise<RpcResponse>>;
		setSubagentSubscription: Mock<(level: string) => Promise<RpcResponse>>;
	};
	events: {
		onBatch: Mock<(callback: BatchHandler) => () => void>;
		onSidecarStatus: Mock<() => () => void>;
		onSubagentFrame: Mock<() => () => void>;
		onModelCatalogUpdate: Mock<(callback: ModelCatalogUpdateHandler) => () => void>;
		onConfigUpdate: Mock<() => () => void>;
		onExtensionUi: Mock<() => () => void>;
		onPromptResult: Mock<(callback: PromptResultHandler) => () => void>;
		onCommandOutput: Mock<(callback: CommandOutputHandler) => () => void>;
		onSessionInfoUpdate: Mock<(callback: (frame: SessionInfoUpdateFrame) => void) => () => void>;
		onExtensionError: Mock<(callback: (frame: ExtensionErrorFrame) => void) => () => void>;
	};
	sidecar: { getStatus: Mock<() => Promise<unknown>> };
	system: { notify: Mock<(title: string, body: string) => void> };
	prefs: {
		get: Mock<(key: string) => Promise<unknown>>;
		set: Mock<(key: string, value: unknown) => Promise<void>>;
	};
}

function installMockOmp(): {
	omp: MockOmp;
	emitBatch: BatchHandler;
	emitCommandOutput: CommandOutputHandler;
	emitPromptResult: PromptResultHandler;
	emitModelCatalogUpdate: ModelCatalogUpdateHandler;
} {
	let batchHandler: BatchHandler = () => {};
	let commandOutputHandler: CommandOutputHandler = () => {};
	let promptResultHandler: PromptResultHandler = () => {};
	let modelCatalogUpdateHandler: ModelCatalogUpdateHandler = () => {};
	// Mirror the real server: get_state reports isStreaming=true mid-run, and
	// agent_start triggers refreshSessionState — a static mock would overwrite
	// the event-set flag with stale state and test a race production never has.
	let mockStreaming = false;
	const omp: MockOmp = {
		tabs: { setActive: vi.fn(async () => true) },
		rpc: {
			getState: vi.fn(async () =>
				success({
					sessionId: "s1",
					sessionName: null,
					sessionFile: null,
					cwd: "/tmp",
					isStreaming: mockStreaming,
					isCompacting: false,
					contextUsage: null,
					messageCount: 0,
					queuedMessageCount: 0,
					planModeEnabled: false,
					todoPhases: [],
				}),
			),
			getTranscript: vi.fn(async () => success({ messages: [] })),
			getSubagents: vi.fn(async () => success({ subagents: [] })),
			getGoal: vi.fn(async () => success({ enabled: false })),
			getLoopMode: vi.fn(async () => success({ enabled: false, state: "off" })),
			getVibeMode: vi.fn(async () => success({ enabled: false })),
			getQueue: vi.fn(async () => success({ steering: [], followUp: [] })),
			getSettings: vi.fn(async () => success({ values: {} })),
			setSubagentSubscription: vi.fn(async () => success({})),
		},
		events: {
			onBatch: vi.fn((callback: BatchHandler) => {
				batchHandler = callback;
				return () => {};
			}),
			onSidecarStatus: vi.fn(() => () => {}),
			onSubagentFrame: vi.fn(() => () => {}),
			onModelCatalogUpdate: vi.fn((callback: ModelCatalogUpdateHandler) => {
				modelCatalogUpdateHandler = callback;
				return () => {};
			}),
			onConfigUpdate: vi.fn(() => () => {}),
			onExtensionUi: vi.fn(() => () => {}),
			onPromptResult: vi.fn((callback: PromptResultHandler) => {
				promptResultHandler = callback;
				return () => {};
			}),
			onCommandOutput: vi.fn((callback: CommandOutputHandler) => {
				commandOutputHandler = callback;
				return () => {};
			}),
			onSessionInfoUpdate: vi.fn(() => () => {}),
			onExtensionError: vi.fn(() => () => {}),
		},
		sidecar: { getStatus: vi.fn(async () => ({ status: "ready", cwd: "/tmp" })) },
		system: { notify: vi.fn() },
		prefs: {
			get: vi.fn(async () => null),
			set: vi.fn(async () => {}),
		},
	};
	const ompWindow = window as unknown as { omp: MockOmp };
	ompWindow.omp = omp;
	const emitBatch: BatchHandler = events => {
		for (const event of events) {
			if (event.type === "agent_start") mockStreaming = true;
			if (event.type === "agent_end") mockStreaming = false;
		}
		batchHandler(events);
	};
	return {
		omp,
		emitBatch,
		emitCommandOutput: frame => commandOutputHandler(frame),
		emitPromptResult: frame => promptResultHandler(frame),
		emitModelCatalogUpdate: frame => modelCatalogUpdateHandler(frame),
	};
}

type TabBatchHandler = (events: AgentSessionEvent[], tabId: string) => void;
type TabSidecarStatusHandler = (payload: IpcSidecarStatusPayload, tabId: string) => void;
type TabBtwFrameHandler = (frame: RpcBtwFrame, tabId: string) => void;

/**
 * Tab-routed variant of the legacy harness above: the modern preload exposes
 * onTabBatch/onTabSidecarStatus envelopes and rpc.commandForTab, so events
 * arrive stamped with their originating tab.
 */
function installTabRoutedMockOmp(): {
	emitTabBatch: TabBatchHandler;
	emitTabStatus: TabSidecarStatusHandler;
	emitTabBtwFrame: TabBtwFrameHandler;
	notify: Mock<(title: string, body: string) => void>;
	commandForTab: Mock<(tabId: string, command: RpcCommand) => Promise<RpcResponse>>;
} {
	let tabBatchHandler: TabBatchHandler = () => {};
	let tabStatusHandler: TabSidecarStatusHandler = () => {};
	let tabBtwFrameHandler: TabBtwFrameHandler = () => {};
	const commandForTab = vi.fn(async (_tabId: string, command: RpcCommand): Promise<RpcResponse> => {
		switch (command.type) {
			case "get_state":
				return success({
					sessionId: "s1",
					sessionName: null,
					sessionFile: null,
					cwd: "/tmp",
					isStreaming: false,
					isCompacting: false,
					contextUsage: null,
					messageCount: 0,
					queuedMessageCount: 0,
					planModeEnabled: false,
					todoPhases: [],
				});
			case "get_transcript":
				return success({ messages: [] });
			case "get_btw_history":
				return success({ records: [] });
			case "get_subagents":
				return success({ subagents: [] });
			case "get_goal":
				return success({ enabled: false });
			case "get_loop_mode":
				return success({ enabled: false, state: "off" });
			case "get_vibe_mode":
				return success({ enabled: false });
			case "get_queue":
				return success({ steering: [], followUp: [] });
			case "get_settings":
				return success({ values: {} });
			default:
				return success({});
		}
	});
	const noopSub = vi.fn(() => () => {});
	const notify = vi.fn();
	const omp = {
		tabs: {
			list: vi.fn(async () => []),
			close: vi.fn(async () => true),
			setActive: vi.fn(async () => true),
			setView: vi.fn(async () => true),
		},
		rpc: {
			commandForTab,
			getState: vi.fn(async () => settledState({})),
			getQueue: vi.fn(async () => success({ steering: [], followUp: [] })),
		},
		events: {
			onTabBatch: vi.fn((callback: TabBatchHandler) => {
				tabBatchHandler = callback;
				return () => {};
			}),
			onTabSidecarStatus: vi.fn((callback: TabSidecarStatusHandler) => {
				tabStatusHandler = callback;
				return () => {};
			}),
			onTabBtwFrame: vi.fn((callback: TabBtwFrameHandler) => {
				tabBtwFrameHandler = callback;
				return () => {};
			}),
			onTabSubagentFrame: noopSub,
			onTabModelCatalogUpdate: noopSub,
			onTabConfigUpdate: noopSub,
			onExtensionUi: noopSub,
			onTabPromptResult: noopSub,
			onTabCommandOutput: noopSub,
			onTabSessionInfoUpdate: noopSub,
			onTabExtensionError: noopSub,
		},
		sidecar: {
			getStatus: vi.fn(async () => ({ status: "ready", cwd: "/tmp" })),
			getProxyWarnings: vi.fn(async () => []),
		},
		system: { notify, resolvePaths: vi.fn<Window["omp"]["system"]["resolvePaths"]>() },
		prefs: { get: vi.fn(async () => null), set: vi.fn(async () => {}) },
	};
	(window as unknown as { omp: typeof omp }).omp = omp;
	return {
		emitTabBatch: (events, tabId) => tabBatchHandler(events, tabId),
		emitTabStatus: (payload, tabId) => tabStatusHandler(payload, tabId),
		emitTabBtwFrame: (frame, tabId) => tabBtwFrameHandler(frame, tabId),
		notify,
		commandForTab,
	};
}

let container: TestElement;
let root: Root;

async function flush(): Promise<void> {
	await act(async () => {
		const { promise, resolve } = Promise.withResolvers<void>();
		setTimeout(resolve, 0);
		await promise;
	});
}

async function mount(element: ReactElement): Promise<void> {
	container = document.createElement("div") as unknown as TestElement;
	document.body.appendChild(container as never);
	root = createRoot(container as unknown as Element);
	await act(async () => {
		root.render(<I18nProvider>{element}</I18nProvider>);
	});
	await flush();
}

/** Renders the hook under test with no visible chrome of its own. */
function RpcEventsProbe({ heartbeatMs }: { heartbeatMs?: number } = {}) {
	useRpcEvents(heartbeatMs);
	return null;
}

function TabBootProbe() {
	useRpcEvents();
	useSessionTabs();
	return null;
}

function TranscriptSurface() {
	const active = useTabsStore(state => state.activeTabId);
	return active ? (
		<SessionRuntimeProvider runtime={ensureTabRuntime(active)}>
			<PaintedTranscript />
		</SessionRuntimeProvider>
	) : null;
}

function PaintedTranscript() {
	const messages = useMessagesStore(state => state.messages);
	return (
		<>
			<div>{messages.map(message => (typeof message.content === "string" ? message.content : "")).join("\n")}</div>
			<StreamingText />
		</>
	);
}

it("does not probe the untargeted sidecar while finding the restored route", async () => {
	const { commandForTab } = installTabRoutedMockOmp();
	const list = Promise.withResolvers<IpcTabInfo[]>();
	vi.spyOn(window.omp.tabs, "list").mockReturnValue(list.promise);
	await mount(<TabBootProbe />);
	expect(window.omp.rpc.getState).not.toHaveBeenCalled();
	expect(commandForTab).not.toHaveBeenCalled();
	list.resolve([{ tabId: "restored-route", kind: "agent", cwd: "/alpha", status: "ready", active: true }]);
	await flush();
	expect(commandForTab.mock.calls.filter(([, command]) => command.type === "get_state")).toHaveLength(1);
	expect(commandForTab.mock.calls.filter(([, command]) => command.type === "get_transcript")).toHaveLength(1);
});

it("does not let a delayed startup snapshot clear the task selected after the request", async () => {
	installTabRoutedMockOmp();
	const status = Promise.withResolvers<IpcSidecarStatusPayload>();
	vi.spyOn(window.omp.sidecar, "getStatus").mockReturnValue(status.promise);
	useTabsStore.setState({
		tabs: [
			{ id: "t0", kind: "agent", cwd: "/alpha", status: "ready", unreadDone: false },
			{ id: "t1", kind: "agent", cwd: "/beta", status: "ready", unreadDone: false },
		],
		activeTabId: "t0",
	});
	ensureTabRuntime("t0");
	ensureTabRuntime("t1");
	setFocusedSessionRuntime("t0");
	await mount(<RpcEventsProbe />);
	const other = sessionRuntimeStore<MessagesStore>("t1", "messages")!;
	other.getState().appendMessage({ role: "user", content: "Task B history", timestamp: 1 });
	useTabsStore.setState({ activeTabId: "t1" });
	setFocusedSessionRuntime("t1");
	status.resolve({ status: "starting", cwd: "/alpha" });
	await flush();
	expect(other.getState().messages).toMatchObject([{ content: "Task B history" }]);
});

it("does not roll a ready task back to starting when its older startup snapshot resolves", async () => {
	const { emitTabStatus } = installTabRoutedMockOmp();
	const status = Promise.withResolvers<IpcSidecarStatusPayload>();
	vi.spyOn(window.omp.sidecar, "getStatus").mockReturnValue(status.promise);
	useTabsStore.setState({
		tabs: [{ id: "t0", kind: "agent", cwd: "/alpha", status: "starting", unreadDone: false }],
		activeTabId: "t0",
	});
	ensureTabRuntime("t0");
	setFocusedSessionRuntime("t0");
	await mount(<RpcEventsProbe />);
	emitTabStatus({ status: "ready", cwd: "/alpha" }, "t0");
	await flush();
	const messages = sessionRuntimeStore<MessagesStore>("t0", "messages")!;
	messages.getState().appendMessage({ role: "user", content: "History loaded after ready", timestamp: 1 });
	status.resolve({ status: "starting", cwd: "/alpha" });
	await flush();
	expect(sessionRuntimeStore<SessionStore>("t0", "session")?.getState().status).toBe("ready");
	expect(messages.getState().messages).toMatchObject([{ content: "History loaded after ready" }]);
});

const assistantMessage: AgentMessage = { role: "assistant", content: [], timestamp: Date.now() };

afterEach(async () => {
	clearTranscriptCache();
	if (root) {
		await act(async () => {
			root.unmount();
		});
	}
	container?.remove();
	useTabsStore.getState().reset();
	useSessionStore.getState().reset();
	useMessagesStore.getState().reset();
	useModelStore.getState().reset();
	useToolsStore.getState().reset();
	useTodoStore.getState().reset();
	useSettingsStore.getState().reset();
	useSubagentsStore.getState().reset();
	useUiStore.setState({ displayPreferences: {} });
	useToastStore.setState({ toasts: [] });
	vi.restoreAllMocks();
});

describe("useRpcEvents thinking selection sync", () => {
	it("replaces a stale auto selector when an explicit level event omits configured", async () => {
		const { emitBatch } = installMockOmp();
		await mount(<RpcEventsProbe />);
		useModelStore.setState({ thinkingLevel: "low", thinkingConfigured: "auto" });

		await act(async () => {
			emitBatch([{ type: "thinking_level_changed", thinkingLevel: "high" }]);
		});

		expect(useModelStore.getState().thinkingLevel).toBe("high");
		expect(useModelStore.getState().thinkingConfigured).toBe("high");
	});

	it("keeps auto selected while updating its effective resolved level", async () => {
		const { emitBatch } = installMockOmp();
		await mount(<RpcEventsProbe />);
		useModelStore.setState({ thinkingLevel: "medium", thinkingConfigured: "medium" });

		await act(async () => {
			emitBatch([{ type: "thinking_level_changed", thinkingLevel: "xhigh", configured: "auto" }]);
		});

		expect(useModelStore.getState().thinkingLevel).toBe("xhigh");
		expect(useModelStore.getState().thinkingConfigured).toBe("auto");
	});
});

describe("useRpcEvents model switch sync", () => {
	it("lands a model switch whose get_state races a trailing event from the same batch", async () => {
		const { emitTabBatch, commandForTab } = installTabRoutedMockOmp();
		useTabsStore.setState({
			tabs: [{ kind: "agent", id: "t-model", cwd: "/alpha", status: "ready", unreadDone: false }],
			activeTabId: "t-model",
		});
		ensureTabRuntime("t-model");
		setFocusedSessionRuntime("t-model");
		await mount(<RpcEventsProbe />);
		await flush();

		const session = sessionRuntimeStore<SessionStore>("t-model", "session")!;
		const model = sessionRuntimeStore<ModelStore>("t-model", "model")!;
		session.getState().reset();
		model.getState().reset();
		session.setState({ sessionId: "s1", isStreaming: true });
		model.setState({ model: { provider: "old", id: "m-old" } });

		// Hold get_state open until the batch has been fully reduced, matching the
		// real 32ms batch where model_changed is followed by the switch's own
		// thinking_level_changed / tool-reconciliation notice frames.
		const state = Promise.withResolvers<RpcResponse>();
		const original = commandForTab.getMockImplementation()!;
		commandForTab.mockImplementation((tabId, command) =>
			command.type === "get_state" ? state.promise : original(tabId, command),
		);
		await act(async () => {
			emitTabBatch(
				[
					{ type: "model_changed" },
					{ type: "thinking_level_changed", thinkingLevel: "high" },
					{ type: "notice", level: "info", message: "vision mounted", source: "vision" },
				],
				"t-model",
			);
		});
		state.resolve(
			success({
				sessionId: "s1",
				sessionName: null,
				sessionFile: null,
				cwd: "/tmp",
				model: { provider: "new", id: "m-new" },
				thinkingLevel: "high",
				availableThinkingLevels: ["high"],
				isStreaming: false,
				isCompacting: false,
				contextUsage: { tokens: 100, contextWindow: 2000, percent: 5 },
				messageCount: 0,
				queuedMessageCount: 0,
				planModeEnabled: false,
				todoPhases: [],
			}),
		);
		await flush();

		// The switch itself must survive the event churn that used to invalidate
		// the whole snapshot, and the new context window comes with it.
		expect(model.getState().model).toMatchObject({ provider: "new", id: "m-new" });
		expect(model.getState().thinkingLevel).toBe("high");
		expect(session.getState().contextUsage).toMatchObject({ contextWindow: 2000 });
		// A model-scoped refresh owns the model slice only: the mid-run streaming
		// flag belongs to agent_start/agent_end, not to this snapshot.
		expect(session.getState().isStreaming).toBe(true);
	});
});

function settledState(overrides: Record<string, unknown>): RpcResponse {
	return success({
		sessionId: "s1",
		sessionName: null,
		sessionFile: null,
		cwd: "/tmp",
		isStreaming: false,
		isCompacting: false,
		messageCount: 4,
		queuedMessageCount: 0,
		planModeEnabled: false,
		todoPhases: [],
		...overrides,
	});
}

function seedReadyTab(tabId: string) {
	useTabsStore.setState({
		tabs: [{ kind: "agent", id: tabId, cwd: "/alpha", status: "ready", unreadDone: false }],
		activeTabId: tabId,
	});
	ensureTabRuntime(tabId);
	setFocusedSessionRuntime(tabId);
	const session = sessionRuntimeStore<SessionStore>(tabId, "session")!;
	session.getState().reset();
	session.setState({ sessionId: "s1", status: "ready" });
	return session;
}

describe("useRpcEvents sidebar browsing (gui#29)", () => {
	it("a turn whose start and end arrive in one batch makes a browsed tab one the user works in", async () => {
		const { emitTabBatch } = installTabRoutedMockOmp();
		seedReadyTab("t-browse");
		useTabsStore.getState().setBrowsing("t-browse", true);
		await mount(<RpcEventsProbe />);

		// Main reports no running status for such a turn: the batch is all the renderer sees.
		await act(async () => {
			emitTabBatch(
				[{ type: "agent_start" }, { type: "agent_end", messages: [] }] as AgentSessionEvent[],
				"t-browse",
			);
		});

		expect(useTabsStore.getState().tabs.find(tab => tab.id === "t-browse")?.browsing).toBeFalsy();
	});
});

it("loads the restored conversation when Core answers after its startup state read timed out", async () => {
	const { commandForTab } = installTabRoutedMockOmp();
	const session = seedReadyTab("slow-boot");
	const original = commandForTab.getMockImplementation()!;
	commandForTab.mockImplementation((id, command) => {
		if (command.type === "get_state") {
			return Promise.resolve({ type: "response", command: "get_state", success: false, error: "timed out" });
		}
		if (command.type === "get_transcript") {
			return Promise.resolve(success({ messages: [{ role: "user", content: "Restored history", timestamp: 1 }] }));
		}
		return original(id, command);
	});
	vi.spyOn(window.omp.rpc, "getState").mockResolvedValue(settledState({ sessionName: "Recovered session" }));
	await mount(<RpcEventsProbe heartbeatMs={25} />);
	const messages = sessionRuntimeStore<MessagesStore>("slow-boot", "messages")!;
	await vi.waitFor(() => {
		expect(session.getState()).toMatchObject({ status: "ready", sessionName: "Recovered session" });
		expect(messages.getState().messages).toMatchObject([{ content: "Restored history" }]);
	});
});

it("recovers the original answer after a failed transcript read even when Core was already idle", async () => {
	const { commandForTab } = installTabRoutedMockOmp();
	seedReadyTab("idle-reload");
	const original = commandForTab.getMockImplementation()!;
	const answer: AgentMessage = {
		role: "assistant",
		entryId: "before-reload",
		timestamp: 10,
		content: "Persisted answer from the restored session",
	};
	let failed = false;
	commandForTab.mockImplementation(async (tabId, command) => {
		if (command.type === "get_transcript") {
			if (failed) return success({ messages: [answer] });
			failed = true;
			return { type: "response", command: command.type, success: false, error: "transport unavailable" };
		}
		return original(tabId, command);
	});
	await mount(<RpcEventsProbe heartbeatMs={25} />);
	await vi.waitFor(() => {
		expect(sessionRuntimeStore<MessagesStore>("idle-reload", "messages")?.getState().messages).toEqual([answer]);
	});
});

describe("useRpcEvents context usage sync", () => {
	it("lands the turn's usage reading from a get_state that raced a trailing event", async () => {
		const { emitTabBatch, commandForTab } = installTabRoutedMockOmp();
		const session = seedReadyTab("t-usage");
		session.setState({ contextUsage: { tokens: 40, contextWindow: 2000, percent: 2 } });
		await mount(<RpcEventsProbe />);
		// Drain the boot hydration's command chain first: a get_state still in
		// flight would be caught by the interceptor below and apply the same
		// snapshot through the unguarded hydrate path, hiding the race.
		await act(async () => {
			const { promise, resolve } = Promise.withResolvers<void>();
			setTimeout(resolve, 60);
			await promise;
		});
		session.setState({ contextUsage: { tokens: 40, contextWindow: 2000, percent: 2 } });

		// Hold get_state open until the batch has been fully reduced: agent_end
		// queues the refresh, then the notice behind it moves eventVersion.
		const state = Promise.withResolvers<RpcResponse>();
		const original = commandForTab.getMockImplementation()!;
		commandForTab.mockImplementation((id, command) =>
			command.type === "get_state" ? state.promise : original(id, command),
		);
		await act(async () => {
			emitTabBatch(
				[{ type: "agent_end" }, { type: "notice", level: "info", message: "task finished", source: "task" }],
				"t-usage",
			);
		});
		state.resolve(settledState({ contextUsage: { tokens: 1200, contextWindow: 2000, percent: 60 } }));
		await flush();

		// The trailing event invalidates the snapshot for everything an event
		// carries — usage has no event carrier, so the turn's reading must land.
		expect(session.getState().contextUsage).toMatchObject({ tokens: 1200, percent: 60 });
	});

	it("refreshes the usage ring from the liveness probe while the session idles", async () => {
		const { emitTabStatus } = installTabRoutedMockOmp();
		const session = seedReadyTab("t-idle");
		await mount(<RpcEventsProbe heartbeatMs={25} />);
		emitTabStatus({ status: "ready", cwd: "/alpha" }, "t-idle");
		await flush();
		session.setState({ contextUsage: null });

		const getState = vi
			.spyOn(window.omp.rpc, "getState")
			.mockResolvedValue(settledState({ contextUsage: { tokens: 900, contextWindow: 1000, percent: 90 } }));
		// Idle heartbeats can probe the queue for several ticks before fetching full state.
		await act(async () => {
			await vi.waitFor(
				() => {
					expect(session.getState().contextUsage).toMatchObject({ tokens: 900 });
					expect(session.getState().statsPulse).toBeGreaterThan(0);
				},
				{ timeout: 1_000 },
			);
		});
		const pulse = session.getState().statsPulse;
		const probes = getState.mock.calls.length;
		await act(async () => {
			await vi.waitFor(() => expect(getState.mock.calls.length).toBeGreaterThan(probes), { timeout: 1_000 });
		});
		expect(session.getState().statsPulse).toBe(pulse);
		getState.mockResolvedValue(settledState({ contextUsage: { tokens: 910, contextWindow: 1000, percent: 91 } }));
		await act(async () => {
			await vi.waitFor(() => expect(session.getState().contextUsage?.tokens).toBe(910), { timeout: 1_000 });
		});
		expect(session.getState().statsPulse).toBe(pulse + 1);
	});
});

describe("useRpcEvents stale run repair", () => {
	it("settles a tab whose run ended unseen once the liveness probe reports it idle", async () => {
		installTabRoutedMockOmp();
		const session = seedReadyTab("t-stuck");
		await mount(<RpcEventsProbe heartbeatMs={25} />);
		session.setState({ isStreaming: true, awaitingModelSince: 1 });

		// The run finished while the tab was parked; no event will ever say so.
		await act(async () => {
			const { promise, resolve } = Promise.withResolvers<void>();
			setTimeout(resolve, 80);
			await promise;
		});

		expect(session.getState().isStreaming).toBe(false);
		expect(session.getState().awaitingModelSince).toBeNull();
	});

	it("drops a maintenance row whose auto_compaction_end never arrived once the probe reports idle", async () => {
		const { emitTabStatus } = installTabRoutedMockOmp();
		const session = seedReadyTab("t-compact");
		await mount(<RpcEventsProbe heartbeatMs={25} />);
		emitTabStatus({ status: "ready", cwd: "/alpha" }, "t-compact");
		await flush();

		// auto_compaction_start landed, but its end was dropped (session switch / parked tab).
		session.setState({ isCompacting: true, compactionInfo: { reason: "overflow", action: "compact" } });

		vi.spyOn(window.omp.rpc, "getState").mockResolvedValue(settledState({}));
		await act(async () => {
			const { promise, resolve } = Promise.withResolvers<void>();
			setTimeout(resolve, 80);
			await promise;
		});

		expect(session.getState().isCompacting).toBe(false);
		expect(session.getState().compactionInfo).toBeNull();
	});
});

describe("Core 19 session maintenance events", () => {
	it("tracks a background handoff without interrupting the active response", async () => {
		const { emitTabBatch } = installTabRoutedMockOmp();
		const session = seedReadyTab("handoff-tab");
		await mount(<RpcEventsProbe />);
		await act(async () => {
			emitTabBatch([{ type: "agent_start" }, { type: "manual_compaction_start", mode: "handoff" }], "handoff-tab");
		});
		expect(session.getState()).toMatchObject({
			isStreaming: true,
			isCompacting: false,
			isBackgroundCompacting: true,
			manualMaintenance: { kind: "handoff" },
		});

		await act(async () => {
			emitTabBatch([{ type: "manual_compaction_end", aborted: true }], "handoff-tab");
		});
		expect(session.getState()).toMatchObject({
			isStreaming: true,
			isCompacting: false,
			isBackgroundCompacting: false,
			manualMaintenance: null,
		});
	});

	it("preserves an overlapping automatic compaction when a handoff ends", async () => {
		const { emitTabBatch } = installTabRoutedMockOmp();
		const session = seedReadyTab("handoff-tab");
		await mount(<RpcEventsProbe />);
		await act(async () => {
			emitTabBatch(
				[
					{ type: "manual_compaction_start", mode: "handoff" },
					{ type: "auto_compaction_start", reason: "overflow", action: "context-full" },
					{ type: "manual_compaction_end", aborted: true },
				],
				"handoff-tab",
			);
		});
		expect(session.getState()).toMatchObject({
			isCompacting: true,
			isBackgroundCompacting: false,
			manualMaintenance: null,
		});
	});

	it("records the cache refresh outcome and cost in the owning tab", async () => {
		const { emitTabBatch } = installTabRoutedMockOmp();
		const session = seedReadyTab("cache-tab");
		await mount(<RpcEventsProbe />);
		const cache = { phase: "idle", method: "prewarm", provider: "anthropic", model: "claude" } as const;
		await act(async () => {
			emitTabBatch([{ type: "cache_warming_start", ...cache }], "cache-tab");
		});
		expect(session.getState().cacheWarming).toEqual(cache);
		await act(async () => {
			emitTabBatch(
				[{ type: "cache_warming_end", ...cache, outcome: "hit", usage: { cost: { total: 0.004 } } }],
				"cache-tab",
			);
		});
		expect(session.getState().cacheWarming).toEqual({ ...cache, outcome: "hit", cost: 0.004 });
	});
});

describe("useRpcEvents awaiting-model marker", () => {
	it("arms on agent/turn start and clears when the assistant message finalizes", async () => {
		const { emitBatch } = installMockOmp();
		await mount(<RpcEventsProbe />);

		expect(useSessionStore.getState().awaitingModelSince).toBeNull();

		await act(async () => {
			emitBatch([{ type: "agent_start", sessionId: "s1" }]);
		});
		expect(useSessionStore.getState().isStreaming).toBe(true);
		const armedAt = useSessionStore.getState().awaitingModelSince;
		expect(typeof armedAt).toBe("number");

		// The empty-shell phase keeps the marker: message_start fires before
		// the first token, and the status row must survive it.
		await act(async () => {
			emitBatch([{ type: "message_start", message: assistantMessage }]);
		});
		expect(useSessionStore.getState().awaitingModelSince).not.toBeNull();

		await act(async () => {
			emitBatch([{ type: "message_end", message: assistantMessage }]);
		});
		expect(useSessionStore.getState().awaitingModelSince).toBeNull();
	});

	it("re-arms per turn and clears on turn_end and agent_end", async () => {
		const { emitBatch } = installMockOmp();
		await mount(<RpcEventsProbe />);

		await act(async () => {
			emitBatch([{ type: "agent_start", sessionId: "s1" }, { type: "turn_start" }]);
		});
		expect(useSessionStore.getState().awaitingModelSince).not.toBeNull();

		// Tool execution window: running tool cards carry the activity signal.
		await act(async () => {
			emitBatch([{ type: "turn_end" }]);
		});
		expect(useSessionStore.getState().awaitingModelSince).toBeNull();
		expect(useSessionStore.getState().isStreaming).toBe(true);

		await act(async () => {
			emitBatch([{ type: "turn_start" }]);
		});
		expect(useSessionStore.getState().awaitingModelSince).not.toBeNull();

		await act(async () => {
			emitBatch([{ type: "agent_end", messages: [], isTerminal: false }]);
		});
		expect(useSessionStore.getState().isStreaming).toBe(false);
		expect(useSessionStore.getState().awaitingModelSince).toBeNull();
	});

	it("drives the retry row state and re-arms the model wait on success", async () => {
		const { emitBatch } = installMockOmp();
		await mount(<RpcEventsProbe />);

		await act(async () => {
			emitBatch([{ type: "agent_start", sessionId: "s1" }]);
		});
		expect(useSessionStore.getState().awaitingModelSince).not.toBeNull();

		// Retry delay window: not a model wait — the inline retry row owns the chat.
		await act(async () => {
			emitBatch([
				{ type: "auto_retry_start", attempt: 2, maxAttempts: 5, delayMs: 9000, errorMessage: "stream stalled" },
			]);
		});
		const retryInfo = useSessionStore.getState().retryInfo;
		expect(retryInfo?.attempt).toBe(2);
		expect(retryInfo?.maxAttempts).toBe(5);
		expect(retryInfo?.delayMs).toBe(9000);
		expect(useSessionStore.getState().awaitingModelSince).toBeNull();

		// Mirror of the TUI's #ensureWorkingLoaderWhileStreaming: a succeeded
		// retry re-arms the wait for the re-dispatched turn's first content.
		await act(async () => {
			emitBatch([{ type: "auto_retry_end", success: true, attempt: 2 }]);
		});
		expect(useSessionStore.getState().retryInfo).toBeNull();
		expect(useSessionStore.getState().awaitingModelSince).not.toBeNull();

		await act(async () => {
			emitBatch([{ type: "agent_end", messages: [], isTerminal: false }]);
		});
		expect(useSessionStore.getState().awaitingModelSince).toBeNull();
	});

	it("keeps a long quota wait visible after its notification expires", async () => {
		const now = Date.now();
		const clock = vi.spyOn(Date, "now").mockReturnValue(now);
		try {
			const { emitBatch } = installMockOmp();
			await mount(
				<>
					<RpcEventsProbe />
					<TurnStatusRow />
				</>,
			);
			const delayMs = 2 * 24 * 60 * 60 * 1000;
			await act(async () => {
				emitBatch([
					{
						type: "auto_retry_start",
						attempt: 1,
						maxAttempts: 3,
						delayMs,
						errorMessage: "Weekly quota exhausted",
					},
				]);
			});
			expect(document.body.textContent).toContain(formatClock(now + delayMs));
			expect(document.body.textContent).not.toContain("172800s");
			const notification = useToastStore.getState().toasts.find(item => item.message.includes("Weekly quota"));
			expect(notification?.expiresAt).toBeLessThan(now + 60_000);
			await act(async () => {
				clock.mockReturnValue(now + 60_000);
				useToastStore.getState().pruneExpired();
				clock.mockReturnValue(now + 61_000);
				useToastStore.getState().pruneExpired();
			});
			expect(useToastStore.getState().toasts.some(item => item.id === notification?.id)).toBe(false);
			expect(useSessionStore.getState().retryInfo?.delayMs).toBe(delayMs);
			expect(document.body.textContent).toContain("Weekly quota exhausted");
		} finally {
			clock.mockRestore();
		}
	});

	it.each(["spotlight", "smolscan", "snapcompact"])(
		"drives the %s compaction row across the maintenance window",
		async action => {
			const { emitBatch } = installMockOmp();
			await mount(<RpcEventsProbe />);

			await act(async () => {
				emitBatch([{ type: "auto_compaction_start", reason: "overflow", action }]);
			});
			expect(useSessionStore.getState().isCompacting).toBe(true);
			expect(useSessionStore.getState().compactionInfo).toEqual({ reason: "overflow", action });

			await act(async () => {
				emitBatch([{ type: "auto_compaction_end", action, result: null, aborted: false, willRetry: false }]);
			});
			expect(useSessionStore.getState().isCompacting).toBe(false);
			expect(useSessionStore.getState().compactionInfo).toBeNull();
		},
	);

	it("refreshes the originating advisor badge when catch-up starts and ends", async () => {
		const { emitTabBatch, commandForTab } = installTabRoutedMockOmp();
		ensureTabRuntime("advisor-tab");
		await mount(<RpcEventsProbe />);
		let yielded = false;
		commandForTab.mockImplementation(async (_tab, command) =>
			command.type === "get_advisor_status"
				? success({
						configured: true,
						advisors: [{ name: "reviewer", status: yielded ? "idle" : "running", yielded }],
						cost: 0,
					})
				: success({}),
		);
		await act(async () => emitTabBatch([{ type: "advisor_catchup_start", advisors: ["reviewer"] }], "advisor-tab"));
		const session = sessionRuntimeStore<SessionStore>("advisor-tab", "session");
		expect(session?.getState().advisorStatus?.advisors[0]?.yielded).toBe(false);
		yielded = true;
		await act(async () => emitTabBatch([{ type: "advisor_catchup_end" }], "advisor-tab"));
		expect(session?.getState().advisorStatus?.advisors[0]?.yielded).toBe(true);
	});

	it("keeps the marker through the user-prompt echo, clearing only on assistant message_end", async () => {
		const { emitBatch } = installMockOmp();
		await mount(<RpcEventsProbe />);

		// Wire order per agent-loop: turn_start → user echo (message_start/end)
		// → model wait → assistant stream → assistant message_end. Neither the
		// echo nor the assistant's empty-shell message_start may clear the row.
		await act(async () => {
			emitBatch([
				{ type: "agent_start", sessionId: "s1" },
				{ type: "turn_start" },
				{ type: "message_start", message: { role: "user", content: [], timestamp: Date.now() } },
				{ type: "message_end", message: { role: "user", content: [], timestamp: Date.now() } },
			]);
		});
		expect(useSessionStore.getState().awaitingModelSince).not.toBeNull();

		await act(async () => {
			emitBatch([{ type: "message_start", message: assistantMessage }]);
		});
		expect(useSessionStore.getState().awaitingModelSince).not.toBeNull();

		await act(async () => {
			emitBatch([{ type: "message_end", message: assistantMessage }]);
		});
		expect(useSessionStore.getState().awaitingModelSince).toBeNull();
	});

	it("arms the marker when attaching to an already-streaming session", async () => {
		const { omp } = installMockOmp();
		// Server reports a run already in flight at attach time — agent_start
		// was missed, so hydration must re-arm the status row (TUI guest-attach
		// parity).
		omp.rpc.getState.mockImplementation(async () =>
			success({
				sessionId: "s1",
				sessionName: null,
				sessionFile: null,
				cwd: "/tmp",
				isStreaming: true,
				isCompacting: false,
				contextUsage: null,
				messageCount: 3,
				queuedMessageCount: 0,
				planModeEnabled: false,
				todoPhases: [],
			}),
		);
		await mount(<RpcEventsProbe />);
		await flush();
		expect(useSessionStore.getState().isStreaming).toBe(true);
		expect(useSessionStore.getState().awaitingModelSince).not.toBeNull();
	});
});

describe("useRpcEvents todo lifecycle", () => {
	it("updates the active todo list immediately without waiting for agent_end", async () => {
		const { emitBatch } = installMockOmp();
		await mount(<RpcEventsProbe />);
		await flush();
		const pending: TodoPhase[] = [{ name: "Build", tasks: [{ content: "scaffold", status: "pending" }] }];

		await act(async () => {
			emitBatch([
				{
					type: "tool_execution_end",
					toolCallId: "todo-1",
					toolName: "todo",
					result: {
						content: [{ type: "text", text: "Todo list updated" }],
						details: { op: "init", phases: pending, storage: "session" },
					},
					isError: false,
				},
			]);
		});

		const state = useTodoStore.getState();
		expect(state.phases[0]?.tasks[0]?.status).toBe("pending");
	});

	it("clears the active todo list and reminder after automatic cleanup", async () => {
		const { emitBatch } = installMockOmp();
		await mount(<RpcEventsProbe />);
		useTodoStore.getState().reset();
		const pending: TodoPhase[] = [{ name: "Build", tasks: [{ content: "scaffold", status: "pending" }] }];
		const completed: TodoPhase[] = [{ name: "Build", tasks: [{ content: "scaffold", status: "completed" }] }];
		useTodoStore.getState().setPhases(pending);
		useTodoStore.getState().showReminder(completed[0]!.tasks);
		useTodoStore.getState().setPhases(completed);

		await act(async () => {
			emitBatch([{ type: "todo_auto_clear" }]);
		});

		const state = useTodoStore.getState();
		expect(state.phases).toEqual([]);
		expect(state.reminderVisible).toBe(false);
		expect(state.reminderTodos).toEqual([]);
	});
});

describe("useRpcEvents non-transcript frames", () => {
	it("keeps normal output and failures, but not redundant compaction success", async () => {
		const { emitCommandOutput } = installMockOmp();
		await mount(<RpcEventsProbe />);

		await act(async () => {
			emitCommandOutput({ type: "command_output", text: "temperature: 0, top_p: provider default, top_k: 32" });
			emitCommandOutput({ type: "command_output", text: "Compaction complete." });
			emitCommandOutput({
				type: "command_output",
				text: "Compaction complete. Tokens: 194693 -> 32316 (saved 162377).",
			});
			emitCommandOutput({ type: "command_output", text: "Compaction failed: model unavailable" });
		});

		expect(useMessagesStore.getState().messages.map(message => message.content)).toEqual([
			[{ type: "text", text: "temperature: 0, top_p: provider default, top_k: 32" }],
			[{ type: "text", text: "Compaction failed: model unavailable" }],
		]);
	});

	it("omits the redundant compaction success line but keeps failures visible", async () => {
		const { emitCommandOutput } = installMockOmp();
		await mount(<RpcEventsProbe />);
		const error = "Compaction failed: model unavailable";

		await act(async () => {
			emitCommandOutput({ type: "command_output", text: "Compaction complete." });
			emitCommandOutput({
				type: "command_output",
				text: "Compaction complete. Tokens: 71718 -> 24776 (saved 46942).",
			});
			emitCommandOutput({ type: "command_output", text: error });
		});

		expect(useMessagesStore.getState().messages).toMatchObject([
			{ role: "custom", customType: "command", content: [{ type: "text", text: error }] },
		]);
	});

	it("keeps a retried run's prompt and hands the retry row to the retried run", async () => {
		const { omp, emitBatch } = installMockOmp();
		await mount(<RpcEventsProbe />);
		const prompt: AgentMessage = { role: "user", content: "fix the build", timestamp: 100 };
		const failed: AgentMessage = {
			role: "assistant",
			content: [],
			stopReason: "error",
			errorMessage: "socket closed",
			timestamp: 101,
		};
		const reply: AgentMessage = {
			role: "assistant",
			content: [{ type: "text", text: "fixed" }],
			stopReason: "stop",
			timestamp: 102,
		};

		await act(async () => {
			emitBatch([
				{ type: "agent_start" },
				{ type: "message_end", message: prompt },
				{ type: "message_end", message: failed },
				{ type: "auto_retry_start", attempt: 1, maxAttempts: 10, delayMs: 0, errorMessage: "socket closed" },
			]);
		});
		expect(useSessionStore.getState().retryInfo).not.toBeNull();

		// The retried run starts; its saga only closes once a reply settles, or never.
		await act(async () => {
			emitBatch([{ type: "agent_start" }]);
		});
		expect(useSessionStore.getState().retryInfo).toBeNull();

		const committed = [
			{ ...prompt, entryId: "prompt-entry" },
			{ ...failed, entryId: "failed-entry" },
			{ ...reply, entryId: "reply-entry" },
		];
		omp.rpc.getTranscript.mockImplementation(async () => success({ messages: committed }));
		// The deferred agent_end belongs to the retried loop: it never lists the prompt.
		await act(async () => {
			emitBatch([
				{ type: "message_end", message: reply },
				{ type: "agent_end", messages: [{ ...reply, entryId: "reply-entry" }] },
			]);
		});
		expect(useMessagesStore.getState().messages.map(message => message.timestamp)).toEqual([100, 101, 102]);

		await flush();
		expect(useMessagesStore.getState().messages).toEqual(committed);
		expect(useMessagesStore.getState().liveMessages).toEqual([]);
	});

	it("rehydrates when a deferred prompt result reports a local-only extension command", async () => {
		const { omp, emitPromptResult } = installMockOmp();
		await mount(<RpcEventsProbe />);
		const stateCallsBefore = omp.rpc.getState.mock.calls.length;
		const transcriptCallsBefore = omp.rpc.getTranscript.mock.calls.length;

		await act(async () => {
			emitPromptResult({ type: "prompt_result", id: "extension-command", agentInvoked: false });
			await Promise.resolve();
		});
		await flush();

		expect(omp.rpc.getState.mock.calls.length).toBeGreaterThan(stateCallsBefore);
		expect(omp.rpc.getTranscript.mock.calls.length).toBeGreaterThan(transcriptCallsBefore);
	});

	it("hands a prompt the agent refused after acknowledging it back to the composer", async () => {
		// The provider behind the session's model was deleted: the prompt was
		// acknowledged, then refused with no assistant turn. The bubble used to sit
		// there as if sent, with nothing answering and no error anywhere.
		const { emitPromptResult } = installMockOmp();
		await mount(<RpcEventsProbe />);
		const unsent: AgentMessage = {
			role: "user",
			content: [{ type: "text", text: "hello after delete" }],
			timestamp: Date.now(),
			optimistic: true,
		};
		useMessagesStore.getState().appendLiveMessage(unsent);
		const refills: unknown[] = [];
		const onFill = (event: Event) => refills.push((event as CustomEvent).detail);
		window.addEventListener("omp:fill-composer", onFill);

		await act(async () => {
			emitPromptResult({
				type: "prompt_result",
				id: "q1",
				agentInvoked: false,
				status: "error",
				error: { message: "No API key found for mock.", retryable: false },
			});
			await Promise.resolve();
		});
		window.removeEventListener("omp:fill-composer", onFill);

		expect(useMessagesStore.getState().liveMessages).not.toContainEqual(unsent);
		expect(refills).toEqual([expect.objectContaining({ text: "hello after delete", prepend: true })]);
		const toast = useToastStore.getState().toasts.at(-1);
		expect(toast).toMatchObject({ variant: "error", title: translate("input.sendFailed") });
		expect(toast?.message).toContain("No API key found for mock.");
	});

	it("applies a model catalog completion frame without reopening the picker", async () => {
		const { emitModelCatalogUpdate } = installMockOmp();
		await mount(<RpcEventsProbe />);
		useModelStore.setState({ catalogRefreshPending: true, catalogGeneration: 1, availableModels: [] });

		await act(async () => {
			emitModelCatalogUpdate({
				type: "model_catalog_update",
				models: [{ provider: "custom", id: "new-model" }],
				providers: [],
				discoveryStates: [
					{ provider: "custom", status: "ok", optional: false, stale: false, models: ["new-model"] },
				],
				refreshPending: false,
				generation: 2,
			});
		});

		expect(useModelStore.getState()).toMatchObject({
			availableModels: [{ provider: "custom", id: "new-model" }],
			catalogRefreshPending: false,
			catalogGeneration: 2,
		});
	});

	it("drops session events while the selected tab and main-process route disagree", async () => {
		const { omp, emitCommandOutput } = installMockOmp();
		await mount(<RpcEventsProbe />);
		useTabsStore.setState({
			tabs: [
				{ kind: "agent", id: "t0", cwd: "/alpha", status: "ready", unreadDone: false },
				{ kind: "agent", id: "t1", cwd: "/beta", status: "ready", unreadDone: false },
			],
			activeTabId: "t0",
			bundles: new Map(),
		});
		const route = Promise.withResolvers<boolean>();
		omp.tabs.setActive.mockReturnValueOnce(route.promise);

		const switching = useTabsStore.getState().switchTab("t1");
		await act(async () => {
			emitCommandOutput({ type: "command_output", text: "belongs to t0" });
		});
		expect(useMessagesStore.getState().messages).toEqual([]);

		route.resolve(true);
		await act(async () => switching);
		await act(async () => {
			emitCommandOutput({ type: "command_output", text: "belongs to t1" });
		});

		expect(useMessagesStore.getState().messages).toContainEqual(
			expect.objectContaining({ content: [{ type: "text", text: "belongs to t1" }] }),
		);
	});
});

describe("useRpcEvents mode-state sync", () => {
	it("keeps live goal and loop updates when older hydration replies arrive later", async () => {
		const { omp, emitBatch } = installMockOmp();
		await mount(<RpcEventsProbe />);
		await flush();
		const goal = Promise.withResolvers<RpcResponse>();
		const loop = Promise.withResolvers<RpcResponse>();
		omp.rpc.getGoal.mockReturnValueOnce(goal.promise);
		omp.rpc.getLoopMode.mockReturnValueOnce(loop.promise);
		const hydration = hydrateSession();
		await act(async () =>
			emitBatch([
				{ type: "goal_updated", goal: { objective: "new objective", status: "active" } },
				{ type: "loop_mode_update", state: { enabled: true, state: "waiting", prompt: "new loop" } },
			]),
		);
		goal.resolve(success({ enabled: false }));
		loop.resolve(success({ enabled: false, state: "off" }));
		await act(async () => hydration);
		expect(useSessionStore.getState().goal?.objective).toBe("new objective");
		expect(useSessionStore.getState().loopMode).toMatchObject({ enabled: true, prompt: "new loop" });
	});

	it("hydrates loop, vibe, and project-scoped display settings into the active tab", async () => {
		const { omp } = installMockOmp();
		// Loop/vibe aren't on the get_state wire — hydration must pull the
		// dedicated RPCs so composer chips and footer badges are right at boot.
		omp.rpc.getLoopMode.mockImplementation(async () =>
			success({
				enabled: true,
				state: "running",
				prompt: "keep going",
				limit: { kind: "iterations", initial: 10, remaining: 7 },
			}),
		);
		omp.rpc.getVibeMode.mockImplementation(async () => success({ enabled: true }));
		omp.rpc.getSettings.mockImplementation(async () =>
			success({
				values: {
					"display.showTokenUsage": false,
					"tools.approvalMode": "always-ask",
				},
			}),
		);
		await mount(<RpcEventsProbe />);
		await flush();

		expect(useSessionStore.getState().loopMode).toEqual({
			enabled: true,
			state: "running",
			prompt: "keep going",
			limit: { kind: "iterations", initial: 10, remaining: 7 },
		});
		expect(useSessionStore.getState().vibeModeEnabled).toBe(true);
		expect(useSettingsStore.getState().showTokenUsage).toBe(false);
		expect(useSettingsStore.getState().approvalMode).toBe("always-ask");
	});

	it("applies loop_mode_update frames to the session store, including disable", async () => {
		const { emitBatch } = installMockOmp();
		await mount(<RpcEventsProbe />);
		await flush();
		expect(useSessionStore.getState().loopMode).toEqual({ enabled: false, state: "off" });

		await act(async () => {
			emitBatch([
				{
					type: "loop_mode_update",
					state: { enabled: true, state: "waiting", prompt: "poll the queue" },
				},
			]);
		});
		expect(useSessionStore.getState().loopMode).toEqual({
			enabled: true,
			state: "waiting",
			prompt: "poll the queue",
		});

		// Auto-disable arrives as a frame too — the chip/badge must clear.
		await act(async () => {
			emitBatch([{ type: "loop_mode_update", state: { enabled: false, state: "off" } }]);
		});
		expect(useSessionStore.getState().loopMode).toEqual({ enabled: false, state: "off" });
	});
});

describe("IRC notifications", () => {
	it("shows the agent's name without copying internal coordination into the toast", async () => {
		const { emitBatch } = installMockOmp();
		await mount(<RpcEventsProbe />);
		await act(async () => {
			emitBatch([
				{
					type: "irc_message",
					message: {
						role: "custom",
						customType: "irc:relay",
						content: "[IRC `ModelSurface` → `ComposerLayout`] Internal coordination",
						details: { from: "ModelSurface", to: "ComposerLayout", body: "Internal coordination" },
					},
				},
				{ type: "irc_message", message: { content: "Unstructured coordination" } },
			]);
		});
		expect(useToastStore.getState().toasts.map(toast => toast.message)).toEqual([
			"Agent ModelSurface replied.",
			"An agent replied.",
		]);
	});

	it("routes a known relay to its agent instead of toasting, unless agent cards are off", async () => {
		const { emitBatch } = installMockOmp();
		await mount(<RpcEventsProbe />);
		await flush();
		const id = "SoCaiVaNguon";
		useSubagentsStore.getState().setSnapshots([{ id, index: 1, agent: "task", status: "running", lastUpdate: 1 }]);
		const event: AgentSessionEvent = {
			type: "irc_message",
			message: { role: "custom", customType: "irc:relay", details: { from: id } },
		};
		await act(async () => emitBatch([event, event]));
		expect([...useSubagentsStore.getState().replyTimes.keys()]).toEqual([id]);
		expect(useToastStore.getState().toasts).toEqual([]);
		useSettingsStore.setState({ pinnedAgents: "off" });
		await act(async () => emitBatch([event]));
		expect(useToastStore.getState().toasts.map(toast => toast.message)).toEqual([`Agent ${id} replied.`]);
	});
});

describe("failure toasts", () => {
	// The transcript's retry row and error card say this in place; toasting it
	// too doubled every provider failure for the tab the user was watching.
	it("stay quiet for the tab on screen and speak for one in the background", async () => {
		const { emitBatch } = installMockOmp();
		useTabsStore.setState({
			tabs: [{ kind: "agent", id: "t0", cwd: "/alpha", status: "ready", unreadDone: false }],
			activeTabId: "t0",
			bundles: new Map(),
		});
		useToastStore.setState({ toasts: [] });
		// The test DOM has no focus model; stand one in for this test only.
		let windowFocused = true;
		Object.defineProperty(document, "hasFocus", { configurable: true, value: () => windowFocused });
		await mount(<RpcEventsProbe />);
		const failure: AgentSessionEvent[] = [
			{ type: "agent_start", sessionId: "s1" },
			{ type: "auto_retry_start", attempt: 1, maxAttempts: 3, delayMs: 5000, errorMessage: "boom" },
			{
				type: "auto_retry_end",
				success: false,
				attempt: 3,
				finalError: "429 Rate limit exceeded\n\nFallback skipped for context fit: openai/gpt-4o-mini.",
			},
			{
				type: "agent_end",
				messages: [{ role: "assistant", content: [], timestamp: 1, stopReason: "error", errorMessage: "boom" }],
			},
		];

		await act(async () => {
			emitBatch(failure);
		});
		expect(useToastStore.getState().toasts).toEqual([]);

		windowFocused = false;
		await act(async () => {
			emitBatch(failure);
		});
		const titles = useToastStore.getState().toasts.map(toast => toast.title ?? toast.message);
		expect(titles).toContain("Turn failed");
		expect(titles.some(title => title.startsWith("Retry 1/3"))).toBe(true);
		expect(titles).toContain(
			"Retry failed: Too many requests, or your quota ran out (429). The current context was too large for these fallback models: openai/gpt-4o-mini.",
		);

		Reflect.deleteProperty(document, "hasFocus");
		useTabsStore.getState().reset();
		useToastStore.setState({ toasts: [] });
	});

	it("reports a terminal retry in the active tab when Core drops its empty reply", async () => {
		const { emitBatch } = installMockOmp();
		useTabsStore.setState({
			tabs: [{ kind: "agent", id: "t0", cwd: "/alpha", status: "ready", unreadDone: false }],
			activeTabId: "t0",
			bundles: new Map(),
		});
		Object.defineProperty(document, "hasFocus", { configurable: true, value: () => true });
		try {
			await mount(<RpcEventsProbe />);
			await act(async () => {
				emitBatch([
					{ type: "agent_start", sessionId: "s1" },
					{
						type: "auto_retry_end",
						success: false,
						attempt: 3,
						finalError: "Assistant returned no final output after retry cap; try switching models",
						outputDiscarded: true,
					},
					{ type: "agent_end", messages: [] },
				]);
			});
			expect(useToastStore.getState().toasts.map(toast => toast.message)).toEqual([
				"Retry failed: Assistant returned no final output after retry cap; try switching models",
			]);
		} finally {
			Reflect.deleteProperty(document, "hasFocus");
			useTabsStore.getState().reset();
			useToastStore.setState({ toasts: [] });
		}
	});
});

describe("completed turn output", () => {
	const event: AgentSessionEvent = {
		type: "agent_end",
		isTerminal: true,
		messages: [
			{
				role: "assistant",
				stopReason: "stop",
				content: [
					{
						type: "text",
						text: "[External](https://example.test/poster.svg) [Missing](./missing.svg) [Poster](./my%20poster.svg)",
					},
				],
			},
		],
	};

	afterEach(() => {
		useUiStore.getState().closeFilePreview();
		useUiStore.getState().closePanel();
	});

	it.each(["focused", "background", "switched", "nonterminal"] as const)(
		"reveals the first resolved output only for the focused, settled turn (%s)",
		async scenario => {
			const { emitTabBatch } = installTabRoutedMockOmp();
			const result = Promise.withResolvers<Array<{ absolutePath: string; kind: "file" } | null>>();
			const resolvePaths = vi.mocked(window.omp.system.resolvePaths).mockReturnValue(result.promise);
			useTabsStore.setState({
				tabs: [
					{ id: "t0", kind: "agent", cwd: "/tmp", status: "ready", unreadDone: false },
					{ id: "t1", kind: "agent", cwd: "/tmp", status: "ready", unreadDone: false },
				],
				activeTabId: "t0",
			});
			ensureTabRuntime("t0");
			ensureTabRuntime("t1");
			setFocusedSessionRuntime("t0");
			await mount(<RpcEventsProbe />);
			await act(async () => {
				emitTabBatch(
					[{ ...event, isTerminal: scenario !== "nonterminal" }],
					scenario === "background" ? "t1" : "t0",
				);
			});
			if (scenario === "focused" || scenario === "switched") {
				expect(resolvePaths).toHaveBeenCalledWith(["./missing.svg", "./my poster.svg"], "t0", true);
			} else {
				expect(resolvePaths).not.toHaveBeenCalled();
			}
			if (scenario === "switched") useTabsStore.setState({ activeTabId: "t1" });
			await act(async () => result.resolve([null, { absolutePath: "/tmp/my poster.svg", kind: "file" }]));
			expect(useUiStore.getState().filePreviewPath).toBe(scenario === "focused" ? "/tmp/my poster.svg" : null);
		},
	);
});

describe("desktop notifications", () => {
	// The test DOM has no focus model; the notification gate asks about focus,
	// so each test stands one in and drops it again.
	function standInFocus(focused: boolean): void {
		Object.defineProperty(document, "hasFocus", { configurable: true, value: () => focused });
	}

	function seedLiveTab(): void {
		useTabsStore.setState({
			tabs: [{ kind: "agent", id: "t0", cwd: "/alpha", status: "ready", unreadDone: false }],
			activeTabId: "t0",
			bundles: new Map(),
		});
		ensureTabRuntime("t0");
		setFocusedSessionRuntime("t0");
	}

	const settledTurn: AgentSessionEvent[] = [
		{ type: "agent_start" },
		{
			type: "agent_end",
			isTerminal: true,
			messages: [{ role: "assistant", content: [], timestamp: 1, stopReason: "stop" }],
		},
	];

	afterEach(() => {
		Reflect.deleteProperty(document, "hasFocus");
		useUiStore.setState({ notifications: true, notificationsWhenFocused: false });
		useTurnNoticesStore.setState({ notices: [] });
	});

	it("stays quiet for a focused window by default and speaks once it loses focus", async () => {
		const { emitTabBatch, notify } = installTabRoutedMockOmp();
		seedLiveTab();
		standInFocus(true);
		await mount(<RpcEventsProbe />);

		await act(async () => {
			emitTabBatch(settledTurn, "t0");
		});
		expect(notify).not.toHaveBeenCalled();

		standInFocus(false);
		await act(async () => {
			emitTabBatch(settledTurn, "t0");
		});
		expect(notify).toHaveBeenCalledWith("Wisa", "Complete");
	});

	it("notifies a focused window when the preference is on", async () => {
		const { emitTabBatch, notify } = installTabRoutedMockOmp();
		seedLiveTab();
		standInFocus(true);
		useUiStore.setState({ notificationsWhenFocused: true });
		await mount(<RpcEventsProbe />);

		await act(async () => {
			emitTabBatch(settledTurn, "t0");
		});
		expect(notify).toHaveBeenCalledWith("Wisa", "Complete");
	});

	it("honours the master switch over the focused preference", async () => {
		const { emitTabBatch, notify } = installTabRoutedMockOmp();
		seedLiveTab();
		standInFocus(false);
		useUiStore.setState({ notifications: false, notificationsWhenFocused: true });
		await mount(<RpcEventsProbe />);

		await act(async () => {
			emitTabBatch(settledTurn, "t0");
		});
		expect(notify).not.toHaveBeenCalled();
		expect(useTurnNoticesStore.getState().notices).toMatchObject([{ tabId: "t0", read: false, tone: "done" }]);
	});

	it("records only confirmed terminal outcomes, and distinguishes provider failures from success", async () => {
		const { emitTabBatch, notify } = installTabRoutedMockOmp();
		seedLiveTab();
		standInFocus(false);
		await mount(<RpcEventsProbe />);

		await act(async () => {
			emitTabBatch(
				[
					{ type: "agent_end", messages: [] },
					{ type: "agent_end", messages: [{ role: "assistant", stopReason: "aborted" }] },
					{ type: "agent_end", messages: [{ role: "assistant", stopReason: "length" }] },
					{ type: "agent_end", messages: [{ role: "assistant", stopReason: "toolUse" }] },
					{ type: "agent_end", isTerminal: false, messages: [{ role: "assistant", stopReason: "stop" }] },
				],
				"t0",
			);
		});
		expect(useTurnNoticesStore.getState().notices).toEqual([]);
		expect(notify).not.toHaveBeenCalled();

		await act(async () => {
			emitTabBatch(
				[
					{
						type: "agent_end",
						messages: [{ role: "assistant", stopReason: "error", errorMessage: "Unavailable" }],
					},
				],
				"t0",
			);
			emitTabBatch(settledTurn, "t0");
		});
		expect(useTurnNoticesStore.getState().notices).toMatchObject([
			{ tone: "done", read: false },
			{ tone: "failed", detail: "Unavailable", read: false },
		]);
		expect(notify).toHaveBeenCalledTimes(1);
		expect(notify).toHaveBeenCalledWith("Wisa", "Complete");
	});
});

describe("retryPending reset on tab switch", () => {
	it("clears the auto-retry gate so the restored tab's failed turns still toast", async () => {
		const { emitBatch } = installMockOmp();
		useTabsStore.setState({
			tabs: [
				{ kind: "agent", id: "t0", cwd: "/alpha", status: "ready", unreadDone: false },
				{ kind: "agent", id: "t1", cwd: "/beta", status: "ready", unreadDone: false },
			],
			activeTabId: "t0",
			bundles: new Map(),
		});
		useToastStore.setState({ toasts: [] });
		await mount(<RpcEventsProbe />);

		// Arm the retry gate on the outgoing tab: while it is set, agent_end
		// error toasts are suppressed as mid-saga noise.
		await act(async () => {
			emitBatch([
				{ type: "agent_start", sessionId: "s1" },
				{ type: "auto_retry_start", attempt: 1, maxAttempts: 3, delayMs: 5000, errorMessage: "boom" },
			]);
		});

		// The switch parks t0 and restores t1 — restoreBundle resets the gate,
		// which is module-level and would otherwise leak across tabs.
		await act(async () => {
			await useTabsStore.getState().switchTab("t1");
		});

		await act(async () => {
			emitBatch([
				{
					type: "agent_end",
					messages: [{ role: "assistant", content: [], timestamp: 1, stopReason: "error", errorMessage: "kaput" }],
				},
			]);
		});

		// The restored tab's failure surfaces; the leaked gate would have eaten it.
		expect(useToastStore.getState().toasts.some(toast => toast.title === "Turn failed")).toBe(true);

		useTabsStore.getState().reset();
		useToastStore.setState({ toasts: [] });
	});
});

describe("TurnStatusRow", () => {
	it("keeps a prompt wait to its label and adds the elapsed time once the wait is noticeable", async () => {
		useSessionStore.setState({ awaitingModelSince: Date.now() - 2000 });
		await mount(<TurnStatusRow />);
		expect(document.body.textContent).toContain("Waiting for the model");
		expect(document.body.textContent).not.toContain("2s");

		useSessionStore.setState({ awaitingModelSince: Date.now() - 5000 });
		await mount(<TurnStatusRow />);
		expect(document.body.textContent).toContain("5s");
	});

	it("escalates to the slow-response hint after 30s", async () => {
		const startedAt = Date.now() - 35_000;
		useSessionStore.setState({ awaitingModelSince: startedAt });
		await mount(<TurnStatusRow />);
		expect(document.body.textContent).toContain("35s");
		const variant = (((Math.floor(startedAt / 1000) + 1) % 4) + 4) % 4;
		expect(document.body.textContent).toContain(
			translate(variant === 0 ? "chat.awaitingModel.slow" : `chat.awaitingModel.slow${variant}`),
		);
	});

	it("escalates to the stalled hint with a Stop action after 90s", async () => {
		useSessionStore.setState({ awaitingModelSince: Date.now() - 95_000 });
		await mount(<TurnStatusRow />);
		expect(document.body.textContent).toContain("95s");
		expect(document.body.textContent).toContain("times out");
		expect([...document.querySelectorAll("button")].some(button => button.textContent === "Stop")).toBe(true);
	});

	it("shows a manual compaction with its elapsed time, a long-wait hint and Stop", async () => {
		useSessionStore.setState({ manualMaintenance: { kind: "compact", startedAt: Date.now() - 95_000 } });
		await mount(<TurnStatusRow />);
		expect(document.body.textContent).toContain("Compacting the conversation");
		expect(document.body.textContent).toContain("1m 35s");
		expect(document.body.textContent).toContain("Long conversations can take a few minutes.");
		expect([...document.querySelectorAll("button")].some(button => button.textContent === "Stop")).toBe(true);
	});

	it("renders the retry countdown, the attempt and the failure", async () => {
		useSessionStore.setState({
			retryInfo: {
				attempt: 2,
				maxAttempts: 5,
				delayMs: 9000,
				errorMessage: "stream stalled",
				startedAt: Date.now(),
			},
		});
		await mount(<TurnStatusRow />);
		expect(document.body.textContent).toContain("Retrying in 9s");
		expect(document.body.textContent).toContain("Attempt 2 of 5");
		expect(document.body.textContent).toContain("stream stalled");
	});

	it("leaves the failure to the failed reply when the transcript already shows it", async () => {
		useMessagesStore.setState({
			messages: [
				{ role: "assistant", content: [], timestamp: 1, stopReason: "error", errorMessage: "stream stalled" },
			],
		});
		useSessionStore.setState({
			retryInfo: {
				attempt: 1,
				maxAttempts: 5,
				delayMs: 9000,
				errorMessage: "stream stalled",
				startedAt: Date.now(),
			},
		});
		await mount(<TurnStatusRow />);
		expect(document.body.textContent).toContain("Retrying in 9s");
		expect(document.body.textContent).not.toContain("stream stalled");
		useMessagesStore.setState({ messages: [] });
	});

	it("renders the in-flight retry once the delay elapses", async () => {
		useSessionStore.setState({
			retryInfo: {
				attempt: 2,
				maxAttempts: 5,
				delayMs: 9000,
				errorMessage: "stream stalled",
				startedAt: Date.now() - 10_000,
			},
		});
		await mount(<TurnStatusRow />);
		expect(document.body.textContent).toContain("Retrying now");
		expect(document.body.textContent).not.toContain("in 9s");
	});

	it("renders the compaction loader with TUI reason/action text", async () => {
		useSessionStore.setState({ compactionInfo: { reason: "overflow", action: "handoff" } });
		await mount(<TurnStatusRow />);
		expect(document.body.textContent).toContain("Context overflow detected, Auto-handoff…");
	});
});

describe("hydrateSession streaming reconcile (F-HYDRATE)", () => {
	it("shares an overlapping snapshot without losing delivered rows that race it", async () => {
		const { commandForTab, emitTabBatch } = installTabRoutedMockOmp();
		const session = seedReadyTab("t-flight");
		await mount(<RpcEventsProbe />);
		commandForTab.mockClear();
		const transcript = Promise.withResolvers<RpcResponse>();
		const original = commandForTab.getMockImplementation()!;
		commandForTab.mockImplementation((tabId, command) => {
			if (command.type === "get_transcript") return transcript.promise;
			if (command.type === "get_state") return Promise.resolve(settledState({ isStreaming: true }));
			return original(tabId, command);
		});
		const first = hydrateTabSession("t-flight");
		await flush();
		expect(session.getState().isStreaming).toBe(true);
		const messages = sessionRuntimeStore<MessagesStore>("t-flight", "messages")!;
		const delivered: AgentMessage = { role: "assistant", content: "racing commit", entryId: "new-row", timestamp: 2 };
		messages.getState().appendMessage(delivered);
		emitTabBatch([{ type: "notice", level: "info", source: "vision", message: "unrelated" }], "t-flight");
		const second = hydrateTabSession("t-flight");
		transcript.resolve(success({ messages: [] }));
		await Promise.all([first, second]);
		expect(messages.getState().messages).toEqual([delivered]);
		expect(commandForTab.mock.calls.filter(([, command]) => command.type === "get_state")).toHaveLength(1);
		expect(commandForTab.mock.calls.filter(([, command]) => command.type === "get_transcript")).toHaveLength(1);
	});

	it("projects history without waiting for deferred snapshots", async () => {
		const { commandForTab } = installTabRoutedMockOmp();
		seedReadyTab("t-priority");
		const transcript = Promise.withResolvers<RpcResponse>();
		const goal = Promise.withResolvers<RpcResponse>();
		const original = commandForTab.getMockImplementation()!;
		commandForTab.mockImplementation((tabId, command) => {
			if (command.type === "get_transcript") return transcript.promise;
			if (command.type === "get_goal") return goal.promise;
			return original(tabId, command);
		});
		const hydration = hydrateTabSession("t-priority");
		await flush();
		expect(commandForTab.mock.calls.map(([, command]) => command.type)).not.toContain("get_goal");
		expect(commandForTab.mock.calls.map(([, command]) => command.type)).not.toContain("get_subagents");
		transcript.resolve(success({ messages: [{ role: "user", content: "Ready to read" }] }));
		await hydration;
		expect(sessionRuntimeStore<MessagesStore>("t-priority", "messages")?.getState().messages).toMatchObject([
			{ content: "Ready to read" },
		]);
		await flush();
		expect(commandForTab.mock.calls.map(([, command]) => command.type)).toContain("get_goal");
		goal.resolve(success({ enabled: false }));
	});

	it("keeps replacement history and deferred snapshots off a parked tab until routing settles", async () => {
		const { commandForTab } = installTabRoutedMockOmp();
		seedReadyTab("t-parked");
		useTabsStore.setState(state => ({
			tabs: [
				{ ...state.tabs[0]!, sessionId: "s1" },
				{ id: "t-other", kind: "agent", status: "ready", cwd: "/beta", unreadDone: false },
			],
		}));
		const original = commandForTab.getMockImplementation()!;
		let replaced = false;
		commandForTab.mockImplementation((tabId, command) => {
			if (tabId === "t-parked" && replaced) {
				if (command.type === "get_state") return Promise.resolve(settledState({ sessionId: "replacement" }));
				if (command.type === "get_transcript") {
					return Promise.resolve(success({ messages: [{ role: "user", content: "Replacement history" }] }));
				}
			}
			return original(tabId, command);
		});
		await hydrateTabSession("t-parked");
		await useTabsStore.getState().switchTab("t-other");
		await flush();
		const parkedReads = () =>
			commandForTab.mock.calls.filter(([tabId]) => tabId === "t-parked").map(([, command]) => command.type);
		expect(parkedReads()).not.toContain("get_goal");
		expect(parkedReads()).not.toContain("get_subagents");
		commandForTab.mockClear();
		replaced = true;
		const route = Promise.withResolvers<boolean>();
		vi.spyOn(window.omp.tabs, "setActive").mockReturnValueOnce(route.promise);
		const status = { tabId: "t-parked", kind: "agent", cwd: "/alpha", status: "ready" } as const;
		useTabsStore.getState().applyTabStatus({ ...status, sessionId: "intermediate" });
		const switching = useTabsStore.getState().switchTab("t-parked");
		useTabsStore.getState().applyTabStatus({ ...status, sessionId: "replacement" });
		await flush();
		expect(parkedReads()).toEqual([]);
		route.resolve(true);
		await switching;
		expect(parkedReads().filter(type => type === "get_transcript")).toHaveLength(1);
		expect(sessionRuntimeStore<MessagesStore>("t-parked", "messages")?.getState().messages).toMatchObject([
			{ content: "Replacement history" },
		]);
	});

	it.each([true, false])(
		"keeps full native history across compactions and handoff with legacy collapseCompacted=%s",
		async collapseCompacted => {
			const { commandForTab } = installTabRoutedMockOmp();
			seedReadyTab("t-history");
			const transcript = Promise.withResolvers<RpcResponse>();
			const original = commandForTab.getMockImplementation()!;
			commandForTab.mockImplementation((tabId, command) => {
				if (command.type !== "get_transcript") return original(tabId, command);
				return transcript.promise.then(response => {
					if (command.folded) return success({ messages: history.slice(6) });
					return response;
				});
			});
			hydrateDisplayPreferences({ collapseCompacted });
			const first = hydrateTabSession("t-history");
			hydrateDisplayPreferences({ collapseCompacted: !collapseCompacted });
			const second = hydrateTabSession("t-history");
			const history: AgentMessage[] = [
				{ role: "user", content: "Original request", entryId: "request", timestamp: 1 },
				{ role: "assistant", content: "Original reply", entryId: "reply", timestamp: 2 },
				{ role: "compactionSummary", summary: "First compaction", content: "", entryId: "compact-1", timestamp: 3 },
				{ role: "user", content: "After first compaction", entryId: "request-2", timestamp: 4 },
				{
					role: "compactionSummary",
					summary: "Second compaction",
					content: "",
					entryId: "compact-2",
					timestamp: 5,
				},
				{ role: "assistant", content: "After second compaction", entryId: "reply-2", timestamp: 6 },
				{
					role: "compactionSummary",
					summary: "Handoff",
					method: "handoff",
					content: "",
					entryId: "handoff",
					timestamp: 7,
				},
				{ role: "user", content: "After handoff", entryId: "request-3", timestamp: 8 },
			];
			transcript.resolve(success({ messages: history }));
			await Promise.all([first, second]);
			const messages = sessionRuntimeStore<MessagesStore>("t-history", "messages")!;
			expect(messages.getState().messages).toEqual(history);
			await hydrateTabSession("t-history");
			expect(messages.getState().messages).toEqual(history);
			expect(new Set(messages.getState().messages.map(message => message.entryId)).size).toBe(history.length);
			expect(commandForTab.mock.calls.some(([, command]) => command.type === "get_transcript_page")).toBe(false);
		},
	);

	it("does not join or apply a snapshot from before an in-place session change", async () => {
		const { commandForTab } = installTabRoutedMockOmp();
		const session = seedReadyTab("t-generation");
		const oldTranscript = Promise.withResolvers<RpcResponse>();
		const newTranscript = Promise.withResolvers<RpcResponse>();
		const oldGoal = Promise.withResolvers<RpcResponse>();
		const original = commandForTab.getMockImplementation()!;
		let changed = false;
		commandForTab.mockImplementation(async (tabId, command) => {
			if (command.type === "get_transcript") return changed ? newTranscript.promise : oldTranscript.promise;
			if (command.type === "get_state" && changed) return settledState({ sessionId: "new-session" });
			if (command.type === "get_goal" && !changed) return oldGoal.promise;
			return original(tabId, command);
		});
		const oldHydration = hydrateTabSession("t-generation");
		await ensureTabRuntime("t-generation").command({ type: "switch_session", sessionPath: "/synthetic/new.jsonl" });
		changed = true;
		const newHydration = hydrateTabSession("t-generation");
		await flush();
		expect(session.getState().sessionId).toBe("s1");
		newTranscript.resolve(success({ messages: [{ role: "user", content: "new session" }] }));
		await newHydration;
		oldTranscript.resolve(success({ messages: [{ role: "user", content: "old session" }] }));
		oldGoal.resolve(success({ enabled: true, objective: "old goal" }));
		await oldHydration;
		expect(session.getState().sessionId).toBe("new-session");
		expect(sessionRuntimeStore<MessagesStore>("t-generation", "messages")?.getState().messages).toMatchObject([
			{ content: "new session" },
		]);
		expect(sessionRuntimeStore<SessionStore>("t-generation", "session")?.getState().goal).toBeNull();
	});

	it("rejects an in-flight transcript across a process restart even when the session id is unchanged", async () => {
		const { commandForTab, emitTabStatus } = installTabRoutedMockOmp();
		seedReadyTab("t-reconnect");
		await mount(<RpcEventsProbe />);
		const oldTranscript = Promise.withResolvers<RpcResponse>();
		const original = commandForTab.getMockImplementation()!;
		let restarted = false;
		commandForTab.mockImplementation((tabId, command) => {
			if (command.type === "get_transcript")
				return restarted
					? Promise.resolve(success({ messages: [{ role: "user", content: "fresh process" }] }))
					: oldTranscript.promise;
			return original(tabId, command);
		});
		useMessagesStore.setState({ streamingText: "dead process partial", streamingThinking: "old reasoning" });
		const oldHydration = hydrateTabSession("t-reconnect");
		await act(async () => {
			emitTabStatus({ status: "starting", cwd: "/alpha" }, "t-reconnect");
			restarted = true;
			emitTabStatus({ status: "ready", cwd: "/alpha" }, "t-reconnect");
		});
		await flush();
		oldTranscript.resolve(success({ messages: [{ role: "user", content: "dead process history" }] }));
		await oldHydration;
		expect(useSessionStore.getState().sessionId).toBe("s1");
		expect(useMessagesStore.getState().messages).toMatchObject([{ content: "fresh process" }]);
		expect(useMessagesStore.getState().streamingText).toBe("");
		expect(useMessagesStore.getState().streamingThinking).toBe("");
	});

	it("retains completed subtask history when switching back to the same session", async () => {
		installMockOmp();
		await hydrateSession();
		useSubagentsStore.getState().applyFrame({
			type: "subagent_lifecycle",
			payload: { id: "finished", index: 1, agent: "scout", agentSource: "bundled", status: "completed" },
		});
		await hydrateSession();
		expect(useSubagentsStore.getState().subagents.get("finished")?.status).toBe("completed");
	});

	it("discards an older hydration when a newer session finishes first", async () => {
		const { omp } = installMockOmp();
		const oldState = Promise.withResolvers<RpcResponse>();
		const oldTranscript = Promise.withResolvers<RpcResponse>();
		const oldGoal = Promise.withResolvers<RpcResponse>();
		const oldMessage: AgentMessage = {
			role: "assistant",
			content: [{ type: "text", text: "old transcript" }],
			timestamp: 1,
		};
		const newMessage: AgentMessage = {
			role: "assistant",
			content: [{ type: "text", text: "new transcript" }],
			timestamp: 2,
		};
		omp.rpc.getState.mockReturnValueOnce(oldState.promise).mockResolvedValue(
			success({
				sessionId: "new-session",
				sessionName: "New",
				sessionFile: "/new.jsonl",
				cwd: "/new",
				isStreaming: false,
				isCompacting: false,
				contextUsage: null,
				messageCount: 1,
				queuedMessageCount: 0,
				planModeEnabled: false,
				todoPhases: [],
			}),
		);
		omp.rpc.getTranscript
			.mockReturnValueOnce(oldTranscript.promise)
			.mockResolvedValue(success({ messages: [newMessage] }));
		omp.rpc.getGoal.mockReturnValueOnce(oldGoal.promise).mockResolvedValue(success({ enabled: false }));

		const olderHydration = hydrateSession();
		await hydrateSession();
		oldState.resolve(
			success({
				sessionId: "old-session",
				sessionName: "Old",
				sessionFile: "/old.jsonl",
				cwd: "/old",
				isStreaming: false,
				isCompacting: false,
				contextUsage: null,
				messageCount: 1,
				queuedMessageCount: 0,
				planModeEnabled: false,
				todoPhases: [],
			}),
		);
		oldTranscript.resolve(success({ messages: [oldMessage] }));
		oldGoal.resolve(success({ enabled: true, objective: "old goal", status: "active" }));
		await olderHydration;

		expect(useSessionStore.getState().sessionId).toBe("new-session");
		expect(useSessionStore.getState().goal).toBeNull();
		expect(useMessagesStore.getState().messages).toEqual([newMessage]);
	});

	it("paints the core transcript before slower subagent and secondary hydration settles", async () => {
		const { omp } = installMockOmp();
		const subagents = Promise.withResolvers<RpcResponse>();
		const goal = Promise.withResolvers<RpcResponse>();
		const hydrated: AgentMessage = {
			role: "assistant",
			content: [{ type: "text", text: "new session transcript" }],
			timestamp: 2,
		};
		omp.rpc.getTranscript.mockResolvedValue(success({ messages: [hydrated] }));
		omp.rpc.getSubagents.mockReturnValue(subagents.promise);
		omp.rpc.getGoal.mockReturnValue(goal.promise);
		const transcriptPainted = Promise.withResolvers<void>();
		const unsubscribe = useMessagesStore.subscribe(state => {
			if (state.messages.length === 1 && state.messages[0] === hydrated) transcriptPainted.resolve();
		});

		let settled = false;
		const hydration = hydrateSession().then(() => {
			settled = true;
		});
		await transcriptPainted.promise;
		unsubscribe();
		expect(useMessagesStore.getState().messages).toEqual([hydrated]);

		expect(settled).toBe(false);
		subagents.resolve(success({ subagents: [] }));
		goal.resolve(success({ enabled: false }));
		await hydration;
	});

	it("paints the latest window, prepends older history on demand and keeps it on refresh", async () => {
		const { commandForTab } = installTabRoutedMockOmp();
		seedReadyTab("t-page");
		const sessionFile = "/sessions/paged.jsonl";
		const hydrated: AgentMessage = {
			role: "assistant",
			content: [{ type: "text", text: "large-session reply" }],
			timestamp: 2,
			entryId: "tail",
		};
		const original = commandForTab.getMockImplementation()!;
		const earlier: AgentMessage = { role: "user", content: "Earlier request", entryId: "head", timestamp: 1 };
		commandForTab.mockImplementation(async (tabId, command) => {
			if (command.type === "get_state") return settledState({ sessionFile });
			if (command.type === "get_transcript" && command.window) {
				return command.window.beforeEntryId === "tail"
					? success({ messages: [earlier] })
					: success({ messages: [hydrated], olderThanEntryId: "tail" });
			}
			return original(tabId, command);
		});

		await hydrateTabSession("t-page");

		const state = sessionRuntimeStore<MessagesStore>("t-page", "messages")!;
		expect(state.getState()).toMatchObject({
			messages: [hydrated],
			olderThanEntryId: "tail",
			transcriptStatus: "ready",
		});
		await loadEarlierTranscript("t-page", () => {});
		expect(state.getState().messages).toEqual([earlier, hydrated]);
		expect(state.getState().olderThanEntryId).toBeUndefined();
		await hydrateTabSession("t-page");
		expect(state.getState().messages).toEqual([earlier, hydrated]);
		expect(cachedTranscript(sessionFile)).toEqual([hydrated]);
	});

	it("clears the stale streaming bubble when the hydrated tab has settled", async () => {
		const { omp } = installMockOmp();
		const optimistic: AgentMessage = {
			role: "user",
			content: "locally visible before RPC accepts it",
			timestamp: 1,
			optimistic: true,
		};
		const staleLive: AgentMessage = {
			role: "assistant",
			content: [{ type: "text", text: "stale live reply" }],
			timestamp: 1,
		};
		const finalized: AgentMessage = {
			role: "assistant",
			content: [{ type: "text", text: "settled reply" }],
			timestamp: 2,
		};
		// Zombie state: the tab's run settled in the background, so its
		// message_end/agent_end never forwarded — the restored bundle still
		// carries the mid-run slice while the transcript holds the final text.
		useMessagesStore.setState({
			messages: [],
			liveMessages: [optimistic, staleLive],
			streamingMessage: assistantMessage,
			streamingText: "partial reply",
			streamingThinking: "partial thinking",
		});
		omp.rpc.getTranscript.mockResolvedValue(success({ messages: [finalized] }));

		await hydrateSession();

		const messages = useMessagesStore.getState();
		expect(messages.streamingMessage).toBeNull();
		expect(messages.streamingText).toBe("");
		expect(messages.streamingThinking).toBe("");
		expect(messages.liveMessages).toEqual([optimistic]);
		// The finalized content arrives via the transcript merge, not the bubble.
		expect(messages.messages).toEqual([finalized]);
		// Hydrate re-asserts the per-tab subagent subscription (switch-in path).
		expect(omp.rpc.setSubagentSubscription).toHaveBeenCalledWith("progress");
	});

	it("does not clear live deliveries that arrived after an idle hydration began", async () => {
		const { omp } = installMockOmp();
		const transcript = Promise.withResolvers<RpcResponse>();
		omp.rpc.getTranscript.mockReturnValue(transcript.promise);
		const hydration = hydrateSession();
		const delivered: AgentMessage = { role: "user", content: "new run", timestamp: 3 };
		useMessagesStore.getState().applyEvents([{ type: "message_end", message: delivered }]);

		transcript.resolve(success({ messages: [] }));
		await hydration;

		expect(useMessagesStore.getState().liveMessages).toEqual([delivered]);
	});

	it("keeps the live stream while the hydrated tab is still streaming", async () => {
		const { omp } = installMockOmp();
		omp.rpc.getState.mockImplementation(async () =>
			success({
				sessionId: "s1",
				sessionName: null,
				sessionFile: null,
				cwd: "/tmp",
				isStreaming: true,
				isCompacting: false,
				contextUsage: null,
				messageCount: 3,
				queuedMessageCount: 0,
				planModeEnabled: false,
				todoPhases: [],
			}),
		);
		useMessagesStore.setState({
			streamingMessage: assistantMessage,
			streamingText: "partial reply",
			streamingThinking: "partial thinking",
		});

		await hydrateSession();

		// Mid-run attach: live deltas resume onto the restored buffers, so the
		// streaming slice must survive hydration untouched.
		const messages = useMessagesStore.getState();
		expect(messages.streamingMessage).toBe(assistantMessage);
		expect(messages.streamingText).toBe("partial reply");
		expect(messages.streamingThinking).toBe("partial thinking");
		expect(omp.rpc.setSubagentSubscription).toHaveBeenCalledWith("progress");
	});
});

describe("useRpcEvents tab-scoped routing guards", () => {
	function seedTwoTabs(): void {
		useTabsStore.setState({
			tabs: [
				{ kind: "agent", id: "t-live", cwd: "/alpha", status: "ready", unreadDone: false },
				{ kind: "agent", id: "t-dead", cwd: "/beta", status: "ready", unreadDone: false },
			],
			activeTabId: "t-live",
		});
		ensureTabRuntime("t-live");
		ensureTabRuntime("t-dead");
		setFocusedSessionRuntime("t-live");
	}

	it("keeps side questions in their originating tab, including a parked turn's completion", async () => {
		const { emitTabBtwFrame } = installTabRoutedMockOmp();
		seedTwoTabs();
		await mount(<RpcEventsProbe />);
		const record = {
			id: "side-question",
			leafId: "parent-message",
			question: "why?",
			answer: "",
			status: "running" as const,
			createdAt: 1,
			updatedAt: 1,
		};
		const parked = sessionRuntimeStore<BtwStore>("t-dead", "btw")!;
		const focused = sessionRuntimeStore<BtwStore>("t-live", "btw")!;
		await act(async () => {
			emitTabBtwFrame({ type: "btw_record", record }, "t-dead");
			emitTabBtwFrame({ type: "btw_delta", recordId: record.id, delta: "Parked reply" }, "t-dead");
			emitTabBtwFrame({ type: "btw_record", record }, "unknown-origin");
		});
		expect(parked.getState().records).toMatchObject([{ id: record.id, answer: "Parked reply" }]);
		expect(focused.getState().records).toEqual([]);

		const complete = { ...record, status: "complete" as const, answer: "Parked reply done", updatedAt: 2 };
		await act(async () => emitTabBtwFrame({ type: "btw_record", record: complete }, "t-dead"));
		expect(parked.getState().records).toEqual([complete]);
		expect(parked.getState().branchableId).toBe(record.id);

		await act(async () => {
			await useTabsStore.getState().closeTab("t-dead");
			emitTabBtwFrame({ type: "btw_record", record: complete }, "t-dead");
		});
		expect(sessionRuntime("t-dead")).toBeNull();
		expect(focused.getState().records).toEqual([]);
	});

	it("routes a known unhydrated background stream only to its own runtime and drops unknown origins", async () => {
		const { emitTabBatch } = installTabRoutedMockOmp();
		seedTwoTabs();
		await mount(<RpcEventsProbe />);
		useTabsStore.setState(state => ({
			tabs: [...state.tabs, { id: "t-cold", kind: "agent", cwd: "/cold", status: "running", unreadDone: false }],
		}));
		const shell: AgentMessage = { role: "assistant", content: [], timestamp: 10 };
		const batch: AgentSessionEvent[] = [
			{ type: "message_start", message: shell },
			{
				type: "message_update",
				message: shell,
				assistantMessageEvent: { type: "text_delta", contentIndex: 0, delta: "parked" },
			},
		];
		await act(async () => {
			emitTabBatch(batch, "t-cold");
			emitTabBatch(batch, "unknown-origin");
		});
		expect(sessionRuntimeStore<MessagesStore>("t-cold", "messages")?.getState().streamingText).toBe("parked");
		expect(sessionRuntimeStore<MessagesStore>("t-live", "messages")?.getState().streamingText).toBe("");
		expect(sessionRuntime("unknown-origin")).toBeNull();
		await act(async () => {
			emitTabBatch([{ type: "message_end", message: { ...shell, content: "parked" } }], "t-cold");
		});
		expect(sessionRuntimeStore<MessagesStore>("t-cold", "messages")?.getState().streamingText).toBe("");
		expect(sessionRuntimeStore<MessagesStore>("t-cold", "messages")?.getState().liveMessages).toHaveLength(1);
	});

	it("paints retained A history and new A events after A to B to A while its transcript is unresolved", async () => {
		const { commandForTab, emitTabBatch } = installTabRoutedMockOmp();
		seedTwoTabs();
		const a = sessionRuntimeStore<MessagesStore>("t-live", "messages")!;
		await mount(
			<>
				<RpcEventsProbe />
				<TranscriptSurface />
			</>,
		);
		await act(async () => {
			a.getState().appendMessage({ role: "user", content: "Retained A history", timestamp: 1 });
		});
		await act(async () => {
			await useTabsStore.getState().switchTab("t-dead");
		});
		commandForTab.mockClear();
		const transcript = Promise.withResolvers<RpcResponse>();
		const original = commandForTab.getMockImplementation()!;
		commandForTab.mockImplementation((tabId, command) =>
			tabId === "t-live" && (command.type === "get_transcript_page" || command.type === "get_transcript")
				? transcript.promise
				: original(tabId, command),
		);
		let switching: Promise<void>;
		await act(async () => {
			switching = useTabsStore.getState().switchTab("t-live");
		});
		expect(container.textContent).toContain("Retained A history");
		const shell: AgentMessage = { role: "assistant", content: [], timestamp: 2 };
		await act(async () => {
			emitTabBatch(
				[
					{ type: "agent_start" },
					{ type: "message_start", message: shell },
					{
						type: "message_update",
						message: shell,
						assistantMessageEvent: {
							type: "text_delta",
							contentIndex: 0,
							delta: "Fresh A continuation",
							partial: shell,
						},
					},
				],
				"t-live",
			);
			const frame = Promise.withResolvers<void>();
			setTimeout(frame.resolve, 50);
			await frame.promise;
		});
		expect(container.textContent).toContain("Fresh A continuation");
		expect(container.textContent).toContain("Retained A history");
		await act(async () => {
			const history: AgentMessage[] = Array.from({ length: 5000 }, (_, index) => ({
				role: "user",
				content: `Restored history ${index}`,
				timestamp: index + 10,
			}));
			transcript.resolve(success({ messages: history }));
			await switching!;
		});
		expect(container.textContent).toContain("Fresh A continuation");
		expect(container.textContent).toContain("Restored history 0");
		expect(container.textContent).toContain("Restored history 4999");
		expect(a.getState().messages).toHaveLength(5000);
		expect(
			commandForTab.mock.calls.filter(call => call[0] === "t-live" && call[1].type === "get_transcript"),
		).toHaveLength(1);
		expect(commandForTab.mock.calls.some(call => call[1].type === "get_transcript_page")).toBe(false);
	});

	it("refreshes automatic compaction without letting its delayed snapshot erase resumed work", async () => {
		const { emitTabBatch, commandForTab } = installTabRoutedMockOmp();
		seedTwoTabs();
		await mount(<RpcEventsProbe />);
		const preCompactionTranscript = Promise.withResolvers<RpcResponse>();
		const transcript = Promise.withResolvers<RpcResponse>();
		const original = commandForTab.getMockImplementation()!;
		let beforeCompaction = true;
		commandForTab.mockImplementation((tabId, command) => {
			if (command.type === "get_transcript")
				return beforeCompaction ? preCompactionTranscript.promise : transcript.promise;
			return original(tabId, command);
		});
		const preCompaction = hydrateTabSession("t-live");
		beforeCompaction = false;
		const shell: AgentMessage = { role: "assistant", content: [], timestamp: 100 };
		await act(async () => {
			emitTabBatch(
				[
					{ type: "auto_compaction_start", reason: "threshold", action: "compact" },
					{ type: "auto_compaction_end", action: "compact", result: {}, aborted: false, willRetry: false },
					{ type: "agent_start" },
					{ type: "message_start", message: shell },
					{
						type: "message_update",
						message: shell,
						assistantMessageEvent: {
							type: "text_delta",
							contentIndex: 0,
							delta: "Resumed reply",
							partial: shell,
						},
					},
					{
						type: "tool_execution_start",
						toolCallId: "resumed-tool",
						toolName: "read",
						args: { path: "src/current.ts" },
					},
				],
				"t-live",
			);
		});
		const compacted: AgentMessage = {
			role: "compactionSummary",
			summary: "Compacted history",
			content: "",
			entryId: "compacted",
			timestamp: 50,
		};
		transcript.resolve(success({ messages: [compacted] }));
		await flush();
		preCompactionTranscript.resolve(success({ messages: [{ role: "user", content: "Pre-compaction history" }] }));
		await preCompaction;
		expect(useMessagesStore.getState().messages).toEqual([compacted]);
		expect(useMessagesStore.getState().streamingText).toBe("Resumed reply");
		expect(useSessionStore.getState()).toMatchObject({ isStreaming: true, isCompacting: false });
		expect(useToolsStore.getState().activeTools.get("resumed-tool")?.status).toBe("running");
	});

	it("drops in-flight event batches for a closed tab instead of polluting the focused pane", async () => {
		const { emitTabBatch, notify } = installTabRoutedMockOmp();
		seedTwoTabs();
		await mount(<RpcEventsProbe />);
		await act(async () => {
			await useTabsStore.getState().closeTab("t-dead");
		});

		await act(async () => {
			emitTabBatch(
				[
					{ type: "agent_start" } as AgentSessionEvent,
					{ type: "agent_end", messages: [], isTerminal: true } as AgentSessionEvent,
				],
				"t-dead",
			);
		});

		// No ghost runtime resurrection for the closed tab…
		expect(sessionRuntime("t-dead")).toBeNull();
		// …no completion notification for a tab the user closed…
		expect(notify).not.toHaveBeenCalled();
		// …and the live pane's stores are untouched by the dead tab's frames.
		expect(sessionRuntimeStore<MessagesStore>("t-live", "messages")?.getState().messages).toHaveLength(0);
		expect(sessionRuntimeStore<SessionStore>("t-live", "session")?.getState().isStreaming).toBe(false);
	});

	it("ignores a closed tab's late 'starting' status instead of resetting the focused pane", async () => {
		const { emitTabStatus } = installTabRoutedMockOmp();
		seedTwoTabs();
		await mount(<RpcEventsProbe />);
		await flush();
		// Append AFTER boot hydration — hydrate's transcript reconcile replaces
		// the message list, so seeding earlier would not survive mount.
		const kept = {
			role: "user",
			content: [{ type: "text", text: "keep me" }],
			timestamp: 1,
		} as AgentMessage;
		sessionRuntimeStore<MessagesStore>("t-live", "messages")?.getState().appendMessage(kept);
		await act(async () => {
			await useTabsStore.getState().closeTab("t-dead");
		});

		await act(async () => {
			emitTabStatus({ status: "starting", cwd: "/beta" } as IpcSidecarStatusPayload, "t-dead");
		});

		// Without the tombstone gate this frame falls through to the focused
		// runtime and resets its stores wholesale.
		expect(sessionRuntimeStore<MessagesStore>("t-live", "messages")?.getState().messages).toContain(kept);
	});
});

describe("subagent subscription", () => {
	it("subscribes at progress so subagent token streams never reach the shared pipe", async () => {
		const { emitTabStatus, commandForTab } = installTabRoutedMockOmp();
		seedReadyTab("t-sub");
		await mount(<RpcEventsProbe />);
		// A repeated ready status must not reload the already subscribed session.
		emitTabStatus({ status: "ready", cwd: "/alpha" }, "t-sub");
		await flush();
		await flush();

		// `events` would forward a full-message snapshot per subagent token (gui#19).
		const levels = commandForTab.mock.calls.flatMap(([, command]) =>
			command.type === "set_subagent_subscription" ? [command.level] : [],
		);
		expect(levels).toEqual(["progress"]);
		expect(commandForTab.mock.calls.filter(([, command]) => command.type === "get_state")).toHaveLength(1);
		expect(commandForTab.mock.calls.filter(([, command]) => command.type === "get_transcript")).toHaveLength(1);
	});
});
