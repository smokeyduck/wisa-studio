/**
 * Overview drawer against the live MCP snapshot: connection state and available
 * tools stay current, live work folds overflow away, and a tool-free chat tab
 * does not request Git or MCP state.
 */

import { parseHTML } from "linkedom";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BtwHistoryRecord, RpcResponse, SubagentSnapshot } from "../../../shared/rpc-types";
import { I18nProvider } from "../../lib/i18n";
import { useBtwStore } from "../../stores/btw";
import { useMcpStore } from "../../stores/mcp";
import { useModelStore } from "../../stores/model";
import { useSessionStore } from "../../stores/session";
import { useSubagentsStore } from "../../stores/subagents";
import { useTabsStore } from "../../stores/tabs";
import { useTodoStore } from "../../stores/todo";
import { useUiStore } from "../../stores/ui";
import { ExtensionSettingsPage } from "./ExtensionsPanel";
import { OverviewPanel } from "./OverviewPanel";

const { document, window, Event, HTMLElement, Element, Node } = parseHTML("<html><body></body></html>");
Object.assign(globalThis as Record<string, unknown>, {
	document,
	window,
	Event,
	HTMLElement,
	Element,
	Node,
	IS_REACT_ACT_ENVIRONMENT: true,
});

const ok = (command: string, data: unknown): RpcResponse => ({ type: "response", command, success: true, data });

const defaultSessionStats = async () =>
	ok("get_session_stats", {
		sessionId: "s1",
		tokens: { input: 100, cacheRead: 300, cacheWrite: 100, output: 20 },
	});

const rpc = {
	getContextReport: vi.fn(async () => ok("get_context_report", { contextWindow: 0, model: "" })),
	getSettings: vi.fn(async () => ok("get_settings", { values: {} })),
	getSessionStats: vi.fn(defaultSessionStats),
	getGitStatus: vi.fn(async () =>
		ok("get_git_status", { isRepo: true, branch: "main", staged: 0, unstaged: 0, untracked: 0 }),
	),
	getGitChanges: vi.fn(async () => ok("get_git_changes", { isRepo: true, files: [] })),
	getMcpServers: vi.fn(async () =>
		ok("get_mcp_servers", {
			servers: [
				{
					name: "github",
					transport: "http",
					status: "connected",
					toolCount: 12,
					enabled: true,
					authed: true,
					lastError: "Old failure",
					authState: "required",
				},
				{
					name: "slack",
					transport: "http",
					status: "disconnected",
					toolCount: 0,
					enabled: true,
					authed: false,
					lastError: "401 Unauthorized",
				},
				{ name: "local", transport: "stdio", status: "disconnected", toolCount: 0, enabled: false, authed: false },
			],
		}),
	),
};
const configListeners = new Set<() => void>();
const openPath = vi.fn(async () => ({ ok: true }));
(window as unknown as Record<string, unknown>).omp = {
	rpc,
	system: { openPath },
	events: {
		onConfigUpdate: (callback: () => void) => {
			configListeners.add(callback);
			return () => configListeners.delete(callback);
		},
	},
};

let container: InstanceType<typeof HTMLElement>;
let root: Root;

async function mount(kind: "agent" | "chat", settings = false): Promise<void> {
	useTabsStore.setState({
		tabs: [{ id: "t0", cwd: "/work", status: "ready", kind, unreadDone: false }],
		activeTabId: "t0",
		bundles: new Map(),
	});
	useSessionStore.setState({ status: "ready", cwd: "/Users/someone/work", sessionId: "s1" });
	container = document.createElement("div");
	document.body.appendChild(container);
	root = createRoot(container as unknown as Element);
	await act(async () => {
		root.render(
			<I18nProvider>
				<OverviewPanel />
				{settings && <ExtensionSettingsPage tabId="mcp" query="" />}
			</I18nProvider>,
		);
	});
	await act(async () => {
		await Promise.resolve();
		await Promise.resolve();
	});
}

const card = (name: string) => container.querySelector(`section[aria-label="${name}"]`);
const rows = (name: string) => [...(card(name)?.querySelectorAll("li") ?? [])].map(row => row.textContent);

function agent(id: string, index: number, status: string): SubagentSnapshot {
	return { id, index, agent: "explore", description: `task ${id}`, status, lastUpdate: 1 };
}

afterEach(async () => {
	await act(async () => root?.unmount());
	container?.remove();
	vi.clearAllMocks();
	rpc.getMcpServers.mockReset();
	rpc.getSessionStats.mockReset().mockImplementation(defaultSessionStats);
	useTabsStore.getState().reset();
	useSessionStore.getState().reset();
	useModelStore.getState().reset();
	useMcpStore.getState().reset();
	useSubagentsStore.getState().reset();
	useTodoStore.getState().reset();
	useBtwStore.getState().reset();
	useUiStore.setState({ panelTab: "overview", panelVisible: false, settingsOpen: false, settingsTab: "gui" });
	vi.useRealTimers();
});

describe("OverviewPanel", () => {
	it("shows live connections instead of stale errors and omits the removed Changes card", async () => {
		await mount("agent");
		expect(card("Changes")).toBeNull();
		expect(rpc.getGitChanges).not.toHaveBeenCalled();
		expect(rows("MCP servers")).toEqual(["github12 toolsConnected", "slackError", "localOff"]);
	});

	it("reports a skipped MCP server in Overview and Settings without showing a connection error", async () => {
		const reason = "configured for another test platform";
		rpc.getMcpServers.mockResolvedValueOnce(
			ok("get_mcp_servers", {
				servers: [
					{
						name: "elsewhere",
						transport: "stdio",
						status: "disconnected",
						toolCount: 0,
						enabled: true,
						authed: false,
						platformSkipReason: reason,
					},
				],
			}),
		);
		await mount("agent", true);
		expect(rows("MCP servers")).toEqual(["elsewhereOther platforms"]);
		expect(card("MCP servers")?.querySelector("li")?.getAttribute("title")).toBe(reason);
		expect(card("Configured servers")?.textContent).toContain("Other platforms");
		expect(card("Configured servers")?.textContent).toContain(reason);
	});

	it("keeps all MCP rows and error details available when the list overflows", async () => {
		const servers = Array.from({ length: 24 }, (_, index) => ({
			name: `server-${index}`,
			transport: "http",
			status: index === 23 ? "disconnected" : "connected",
			toolCount: index + 1,
			enabled: true,
			authed: true,
			...(index === 23 ? { lastError: "Please enable workspace research for server-23" } : {}),
		}));
		rpc.getMcpServers.mockResolvedValueOnce(ok("get_mcp_servers", { servers }));
		await mount("agent");
		expect(rows("MCP servers")).toHaveLength(24);
		expect(rows("MCP servers")[23]).toBe("server-23Error");
		expect(card("MCP servers")?.querySelectorAll("li")[23]?.getAttribute("title")).toBe(
			"Please enable workspace research for server-23",
		);
	});

	it("keeps Overview and Settings synchronized through disconnects, read failures, and recovery", async () => {
		vi.useFakeTimers();
		await mount("agent", true);
		expect(rpc.getMcpServers).toHaveBeenCalledTimes(1);
		const configured = card("Configured servers");
		expect(configured?.textContent).toContain("12 tools");
		rpc.getMcpServers.mockResolvedValue(
			ok("get_mcp_servers", {
				servers: [
					{
						name: "github",
						transport: "http",
						status: "disconnected",
						toolCount: 283,
						enabled: true,
						authed: true,
					},
				],
			}),
		);
		await act(async () => {
			for (const listener of configListeners) listener();
		});
		expect(rows("MCP servers")).toEqual(["githubDisconnected"]);
		expect(configured?.textContent).toContain("0 tools");
		expect(configured?.textContent).not.toContain("283 tools");
		rpc.getMcpServers.mockRejectedValue(new Error("Read failed"));
		await act(async () => {
			await vi.advanceTimersByTimeAsync(1000);
		});
		expect(card("MCP servers")?.textContent).toContain("Could not load MCP servers");
		expect(configured?.textContent).not.toContain("Connected");
		rpc.getMcpServers.mockReset();
		await act(async () => {
			await vi.advanceTimersByTimeAsync(1000);
		});
		expect(rows("MCP servers")[0]).toBe("github12 toolsConnected");
		expect(configured?.textContent).toContain("12 tools");
	});

	it("opens separate Settings targets for Plugins and MCP", async () => {
		await mount("agent");
		const managePlugins = [...(card("Agent Packs")?.querySelectorAll("button") ?? [])].find(
			button => button.textContent === "Manage Agent Packs",
		);
		const manageMcp = [...(card("MCP servers")?.querySelectorAll("button") ?? [])].find(
			button => button.textContent === "Manage MCP",
		);
		expect(managePlugins).toBeDefined();
		expect(manageMcp).toBeDefined();
		await act(async () => managePlugins?.click());
		expect(useUiStore.getState()).toMatchObject({ settingsOpen: true, settingsTab: "resources:catalog" });
		await act(async () => manageMcp?.click());
		expect(useUiStore.getState()).toMatchObject({ settingsOpen: true, settingsTab: "mcp" });
	});

	it("leaves the git and MCP cards out of a tool-free chat tab without reading them", async () => {
		await mount("chat");

		const titles = [...container.querySelectorAll("section")].map(section => section.getAttribute("aria-label"));
		expect(titles).toEqual(["Context", "Workspace", "Running"]);
		expect(rpc.getGitChanges).not.toHaveBeenCalled();
		expect(rpc.getGitStatus).not.toHaveBeenCalled();
		expect(rpc.getMcpServers).not.toHaveBeenCalled();
	});

	it("opens the exact session folder in the default file manager and disables the action without a folder", async () => {
		await mount("chat");
		const button = card("Workspace")?.querySelector<HTMLButtonElement>('button[aria-label="Open folder"]');
		await act(async () => button?.click());
		expect(openPath).toHaveBeenCalledWith("/Users/someone/work");
		await act(async () => useSessionStore.setState({ cwd: "" }));
		expect(button?.disabled).toBe(true);
	});

	it("separates the selected model from journal usage, keeps same-id providers distinct and clears usage on switch", async () => {
		useModelStore.setState({
			model: { provider: "chosen", id: "unused", name: "Selected only" },
			availableModels: [{ provider: "first", id: "used", name: "Previous model" }],
		});
		rpc.getSessionStats.mockResolvedValue(
			ok("get_session_stats", {
				sessionId: "s1",
				tokens: {},
				usedModels: [
					{ provider: "first", model: "used" },
					{ provider: "second", model: "used" },
				],
			}),
		);
		await mount("chat");
		const workspace = card("Workspace");
		expect(workspace?.querySelector('[aria-label="Primary model"]')?.textContent).toContain("Selected only");
		const usage = workspace?.querySelector('[aria-label="Used in this session"]');
		expect(usage?.textContent).not.toContain("Selected only");
		expect(usage?.querySelectorAll("li")[0]?.textContent).toBe("Previous modelfirst");
		expect(usage?.querySelectorAll("li")[1]?.textContent).toBe("Usedsecond");
		expect([...(usage?.querySelectorAll("li") ?? [])].map(row => row.getAttribute("title"))).toEqual([
			"first/used",
			"second/used",
		]);
		rpc.getSessionStats.mockResolvedValue(ok("get_session_stats", { sessionId: "s2", tokens: {}, usedModels: [] }));
		await act(async () => useSessionStore.setState({ sessionId: "s2" }));
		expect(usage?.textContent).toContain("No models used yet");
		expect(usage?.textContent).not.toContain("Previous model");
	});

	it.each([
		{ name: undefined, expected: "DeepSeek V4.1 Flash" },
		{ name: "deepseek-v4.1-flash", expected: "DeepSeek V4.1 Flash" },
		{ name: "DeepSeek Flash (catalog)", expected: "DeepSeek Flash (catalog)" },
	])("labels the primary model with $expected when its catalog name is $name", async ({ name, expected }) => {
		useModelStore.setState({ model: { provider: "deepseek", id: "deepseek-v4.1-flash", name } });
		await mount("chat");
		const primary = card("Workspace")?.querySelector('[aria-label="Primary model"] .omp-workspace-model');
		expect(primary?.querySelector("span")?.textContent).toBe(expected);
		expect(primary?.getAttribute("title")).toBe("deepseek/deepseek-v4.1-flash");
		expect(primary?.querySelector(".omp-workspace-provider")?.textContent).toBe("deepseek");
	});

	it("prettifies used models with missing or echoed catalog names and models absent from the catalog", async () => {
		useModelStore.setState({
			availableModels: [
				{ provider: "echo", id: "deepseek-v4.1-flash", name: "deepseek-v4.1-flash" },
				{ provider: "unnamed", id: "minimax-m3.1-flash" },
				{ provider: "other", id: "qwen3-vl", name: "Wrong provider's name" },
			],
		});
		rpc.getSessionStats.mockResolvedValue(
			ok("get_session_stats", {
				sessionId: "s1",
				tokens: {},
				usedModels: [
					{ provider: "echo", model: "deepseek-v4.1-flash" },
					{ provider: "unnamed", model: "minimax-m3.1-flash" },
					{ provider: "missing", model: "qwen3-vl" },
				],
			}),
		);
		await mount("chat");
		const used = [...(card("Workspace")?.querySelectorAll('[aria-label="Used in this session"] li') ?? [])];
		expect(used.map(row => row.querySelector("span")?.textContent)).toEqual([
			"DeepSeek V4.1 Flash",
			"MiniMax M3.1 Flash",
			"Qwen3 VL",
		]);
		expect(used.map(row => row.getAttribute("title"))).toEqual([
			"echo/deepseek-v4.1-flash",
			"unnamed/minimax-m3.1-flash",
			"missing/qwen3-vl",
		]);
	});

	it("counts live work, folds extra subagents away, and opens a running side question", async () => {
		useSubagentsStore.setState({
			subagents: new Map(
				["a", "b", "c", "d"]
					.map((id, index) => agent(id, index, "running"))
					.concat(agent("done", 9, "completed"))
					.map(snapshot => [snapshot.id, snapshot]),
			),
		});
		useTodoStore.getState().setPhases([
			{
				name: "Build",
				tasks: [
					{ content: "Write the store", status: "completed" },
					{ content: "Render the cards", status: "in_progress" },
					{ content: "Ship it", status: "pending" },
				],
			},
		]);
		const running: BtwHistoryRecord = {
			id: "q1",
			leafId: null,
			question: "why is the sky blue?",
			answer: "",
			status: "running",
			createdAt: 1,
			updatedAt: 1,
		};
		useBtwStore.setState({ records: [running] });
		await mount("chat");

		const text = card("Running")?.textContent ?? "";
		expect(text).toContain("4 subagents running");
		expect(text).toContain("+1 more");
		expect(text).not.toContain("task done");
		expect(text).toContain("Todos 1/3 done");
		expect(text).toContain("Render the cards");

		const question = [...(card("Running")?.querySelectorAll("button") ?? [])].find(b =>
			b.textContent?.includes("why is the sky blue?"),
		);
		await act(async () => question?.click());
		expect(useUiStore.getState()).toMatchObject({ panelTab: "btw", panelVisible: true });
		expect(useBtwStore.getState().selectedId).toBe("q1");
	});

	it("shows cache shares even before a context capacity reading exists and clears them on session switch", async () => {
		await mount("chat");
		const context = card("Context");
		expect(context?.textContent).toContain("No context reading yet");
		expect(context?.querySelector("[data-session-cache]")?.textContent).toContain("60.0%");
		expect(context?.querySelector("[data-session-cache]")?.textContent).toContain("20.0%");
		rpc.getSessionStats.mockImplementationOnce(() => new Promise(() => {}));
		await act(async () => useSessionStore.setState({ sessionId: "s2" }));
		expect(context?.querySelector("[data-session-cache]")?.textContent).not.toContain("60.0%");
		expect(context?.querySelector("[data-session-cache]")?.textContent).not.toContain("20.0%");
	});

	it("keeps the journal hit rate visible when Core cannot confirm the write count", async () => {
		rpc.getSessionStats.mockResolvedValueOnce(
			ok("get_session_stats", {
				sessionId: "s1",
				tokens: { input: 100, cacheRead: 300, cacheWrite: 100, output: 20 },
				history: { input: 150, cacheRead: 350, cacheWrite: 0, output: 200 },
			}),
		);
		await mount("chat");
		const cache = card("Context")?.querySelector("[data-session-cache]");
		expect(cache?.textContent).toContain("70.0%");
		expect(cache?.textContent).toContain("Not confirmed");
		expect(cache?.textContent).not.toMatch(/(?<!\d)0\.0%/);
	});

	it("shows actual todo progress and a bounded timeline around the current task", async () => {
		useSessionStore.setState({ isStreaming: true });
		useTodoStore.getState().setPhases([
			{
				name: "Implement",
				tasks: Array.from({ length: 8 }, (_, index) => ({
					content: `Step ${index + 1}`,
					status: index < 4 ? "completed" : index === 4 ? "in_progress" : "pending",
				})),
			},
		]);
		await mount("chat");
		const running = card("Running");
		expect(running?.querySelector(".omp-overview-run-hero")?.getAttribute("data-state")).toBe("working");
		expect(running?.querySelector("progress")?.getAttribute("value")).toBe("4");
		expect(running?.querySelector("progress")?.getAttribute("max")).toBe("8");
		expect(running?.textContent).toContain("50%");
		expect(running?.querySelectorAll(".omp-overview-run-timeline > li")).toHaveLength(3);
		expect(running?.querySelector(".omp-overview-run-timeline")?.textContent).toBe(
			"ImplementStep 4ImplementStep 5ImplementStep 6",
		);
		expect(running?.querySelector('[data-state="working"] .omp-overview-run-task')?.textContent).toContain("Step 5");
		await act(async () => useSessionStore.setState({ isStreaming: false }));
		expect(running?.querySelector(".omp-overview-run-hero")?.getAttribute("data-state")).toBe("idle");
		expect(running?.querySelectorAll('.omp-overview-run-timeline > li[data-state="working"]')).toHaveLength(0);
	});

	it("does not turn a saved in-progress task into running work and distinguishes completed todos", async () => {
		useTodoStore.getState().setPhases([{ name: "Build", tasks: [{ content: "Saved task", status: "in_progress" }] }]);
		await mount("chat");
		const running = card("Running");
		expect(running?.querySelector(".omp-overview-run-hero")?.getAttribute("data-state")).toBe("idle");
		expect(running?.textContent).toContain("Nothing running");
		expect(running?.querySelector(".omp-overview-run-timeline > li")?.getAttribute("data-state")).toBe("pending");
		await act(async () =>
			useTodoStore
				.getState()
				.setPhases([{ name: "Build", tasks: [{ content: "Saved task", status: "completed" }] }]),
		);
		expect(running?.querySelector(".omp-overview-run-hero")?.getAttribute("data-state")).toBe("completed");
		expect(running?.querySelector("progress")?.getAttribute("value")).toBe("1");
		expect(running?.textContent).toContain("100%");
		expect(running?.textContent).not.toContain("Agent is working");
	});

	it("prioritizes compaction and counts overflow side questions without rendering completed ones", async () => {
		useSessionStore.setState({ isCompacting: true });
		useBtwStore.setState({
			records: Array.from({ length: 5 }, (_, index) => ({
				id: `q${index}`,
				leafId: null,
				question: `Question ${index}`,
				answer: "",
				status: index === 4 ? "complete" : "running",
				createdAt: 1,
				updatedAt: 1,
			})),
		});
		await mount("chat");
		const running = card("Running");
		expect(running?.querySelector(".omp-overview-run-headline")?.textContent).toBe("Compacting context");
		expect(running?.querySelectorAll(".omp-overview-run-question")).toHaveLength(3);
		expect(running?.querySelector(".omp-overview-run-count")?.textContent).toBe("4");
		expect(running?.textContent).toContain("+1 more");
		expect(running?.textContent).not.toContain("Question 4");
	});
});
