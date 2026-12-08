/**
 * Wiring tests for the one-shot action nativization: /prewalk (toggle),
 * /fresh, /shake elide|images|thinking, /reload-plugins, /queue (composer prefill) and
 * /force (dialog picker) must drive their RPC/native affordance — never
 * inject "/cmd" prompt text — and surface the result as a toast or dialog.
 * Exercises buildCommandMenu directly with a mocked window.omp.rpc.
 */
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from "vitest";
import { useAppPluginsStore } from "../stores/app-plugins";
import { usePluginStudioStore } from "../stores/plugin-studio";
import { createSessionStore, useSessionStore } from "../stores/session";
import {
	deleteSessionRuntime,
	registerSessionRuntime,
	setFocusedSessionRuntime,
} from "../stores/session-runtime-context";
import { useToastStore } from "../stores/toast";
import { useUiStore } from "../stores/ui";
import {
	buildCommandMenu,
	type CommandAffordance,
	type CommandRegistryContext,
	commandArgPrefill,
} from "./command-registry";
import { translate } from "./i18n";

const ok = (data?: unknown) => ({ type: "response" as const, command: "x", success: true as const, data });

const baseCtx: CommandRegistryContext = {
	t: translate,
	tabKind: "agent",
	isStreaming: false,
	fastModeEnabled: false,
	setFastMode: async () => {},
	autoCompaction: false,
	autoRetry: false,
	steeringMode: "all",
	followUpMode: "all",
	interruptMode: "immediate",
	planModeEnabled: false,
	prewalkArmed: false,
	availableCommands: [],
	openModelPicker: () => {},
	openSettings: () => {},
	openUsage: () => {},
	openProviders: () => {},
	openCommandPalette: () => {},
	openModelRoles: () => {},
	openStatsDashboard: () => {},
	openFeedback: () => {},
	openRenameDialog: () => {},
	openSessionPicker: () => {},
	openBranchPicker: () => {},
	openSessionTree: () => {},
	openSessionInfo: () => {},
	openModelCompare: () => {},
	openBenchmark: () => {},
	openHandoffDialog: () => {},
	openExtensions: () => {},
	openInventory: () => {},
	openThemePicker: () => {},
	openModes: () => {},
	openAgentHub: () => {},
	openMemory: () => {},
	openPrCenter: () => {},
	openPlugins: () => {},
	openHotkeys: () => {},
	openImportDialog: () => {},
	openProviderConfig: () => {},
	focusTodoRibbon: () => {},
	retryTurn: async () => {},
	retryLastTurn: async () => {},
	forkSession: async () => {},
	hydrateSession: async () => {},
	rpc: {
		setAutoCompaction: async () => ok(),
		setAutoRetry: async () => ok(),
		setSteeringMode: async () => {},
		setFollowUpMode: async () => {},
		setInterruptMode: async () => {},
		compact: async () => ok(),
		newSession: async () => {},
		handoff: async () => {},
		prompt: async () => {},
		setPlanMode: async () => ok(),
		setPrewalk: async () => ok({ enabled: true }),
		exportHtml: async () => {},
		setSessionName: async () => {},
		cycleModel: async () => {},
		cycleThinkingLevel: async () => {},
	},
};

const lastToast = () => useToastStore.getState().toasts.at(-1);

let rpc: Record<string, Mock>;
let confirmMock: Mock;
let dispatchMock: Mock;
let sidecarRestart: Mock;
let hydrateSession: Mock;
let ctx: CommandRegistryContext;

beforeEach(() => {
	rpc = {
		setPrewalk: vi.fn(async () => ok({ enabled: true })),
		fresh: vi.fn(async () => ok({})),
		shakeContext: vi.fn(async () => ok({ removed: "Shook 2 tool results (~1200 tokens freed)." })),
		reloadPlugins: vi.fn(async () => ok({ plugins: 3, skills: 5, commands: 42 })),
		dropSession: vi.fn(async () => ok({ cancelled: true })),
		guidedGoal: vi.fn(async () => ok({ started: true })),
	};
	confirmMock = vi.fn(() => true);
	dispatchMock = vi.fn();
	sidecarRestart = vi.fn(async () => {});
	(globalThis as Record<string, unknown>).window = {
		omp: { rpc, sidecar: { restart: sidecarRestart } },
		confirm: confirmMock,
		dispatchEvent: dispatchMock,
	};
	hydrateSession = vi.fn(async () => {});
	ctx = { ...baseCtx, hydrateSession, rpc: { ...baseCtx.rpc, setPrewalk: rpc.setPrewalk } };
	useToastStore.setState({ toasts: [] });
	useSessionStore.setState({ isStreaming: false, isCompacting: false, prewalkArmed: false });
	useUiStore.setState({ forceToolOpen: false, confirmSessionDelete: true });
});

afterEach(() => {
	delete (globalThis as Record<string, unknown>).window;
});

const wired = (name: string): CommandAffordance => {
	const items = buildCommandMenu(ctx);
	const [top, sub] = name.split(" ");
	const topItem = items.find(item => item.name === top);
	if (!topItem) throw new Error(`missing menu item: ${top}`);
	if (sub === undefined) return topItem.affordance;
	if (topItem.affordance.kind !== "submenu") throw new Error(`${top} is not a submenu`);
	const item = topItem.affordance.items.find(candidate => candidate.name === name);
	if (!item) throw new Error(`missing submenu item: ${name}`);
	return item.affordance;
};

it("offers provider unpin as the Core session command, distinct from sidebar pinning", () => {
	expect(wired("session unpin")).toMatchObject({ kind: "prompt", text: "/session unpin" });
});

describe("one-shot action wiring", () => {
	it("reports a skipped manual compaction without claiming the transcript changed", async () => {
		const error = "Nothing to compact (session too small)";
		ctx.rpc.compact = async () => ({
			type: "response",
			command: "compact",
			success: false,
			code: "compaction_skipped",
			error,
		});
		const affordance = wired("compact");
		if (affordance.kind !== "action") throw new Error("compact is not an action");
		await affordance.run();
		expect(lastToast()).toMatchObject({ variant: "warning", message: error });
		expect(hydrateSession).not.toHaveBeenCalled();
	});

	it("binds notch customization to its originating tab and handles off without injecting prompt text", async () => {
		const customize = vi.fn(async (_tabId: string, enabled: boolean) => ({ enabled }));
		Object.assign(window.omp, { notchApps: { customize } });
		registerSessionRuntime({ tabId: "notch-origin", command: vi.fn(async () => ok()), stores: new Map() });
		registerSessionRuntime({ tabId: "notch-other", command: vi.fn(async () => ok()), stores: new Map() });
		try {
			setFocusedSessionRuntime("notch-origin");
			const affordance = wired("customize-notch");
			if (affordance.kind !== "action") throw new Error("customize-notch is not an action");
			setFocusedSessionRuntime("notch-other");
			await affordance.run();
			await affordance.run("off");
			expect(customize.mock.calls).toEqual([
				["notch-origin", true],
				["notch-origin", false],
			]);
			await expect(affordance.run("invalid")).rejects.toThrow(translate("notch.customizeUsage"));
		} finally {
			deleteSessionRuntime("notch-origin");
			deleteSessionRuntime("notch-other");
		}
	});
	it.each([true, false])(
		"routes app Plugin=%s ideas to the original session and rejects replaced sessions",
		async appPlugin => {
			const customize = vi.fn(async (_tabId: string, enabled: boolean) => ({ enabled }));
			const unrelated = vi.fn();
			Object.assign(
				window.omp,
				appPlugin
					? { appPlugins: { customize }, pluginStudio: { customize: unrelated } }
					: { pluginStudio: { customize }, appPlugins: { customize: unrelated } },
			);
			const originCommand = vi.fn(async () => ok());
			const otherCommand = vi.fn(async () => ok());
			const origin = registerSessionRuntime({
				tabId: "plugin-origin",
				command: originCommand,
				stores: new Map(),
				sessionGeneration: 0,
			});
			registerSessionRuntime({ tabId: "plugin-other", command: otherCommand, stores: new Map() });
			try {
				setFocusedSessionRuntime("plugin-origin");
				const action = wired(appPlugin ? "customize-plugin" : "customize-agent-pack");
				if (action.kind !== "action") throw new Error("Missing plugin action");
				setFocusedSessionRuntime("plugin-other");
				await action.run("on");
				if (appPlugin) expect(useAppPluginsStore.getState().managerTabId).toBe("plugin-origin");
				else expect(usePluginStudioStore.getState().tabId).toBe("plugin-origin");
				await action.run("off");
				expect(customize).toHaveBeenLastCalledWith("plugin-origin", false);
				await action.run("Create a project brief");
				expect(originCommand).toHaveBeenCalledWith(
					expect.objectContaining({ type: "prompt", message: expect.stringContaining("Create a project brief") }),
					undefined,
				);
				expect(otherCommand).not.toHaveBeenCalled();
				expect(unrelated).not.toHaveBeenCalled();
				const pending = Promise.withResolvers<{ enabled: boolean }>();
				customize.mockImplementationOnce(() => pending.promise);
				const running = action.run("Must not reach the replacement session");
				origin.sessionGeneration = 1;
				pending.resolve({ enabled: true });
				await expect(running).rejects.toThrow();
				expect(originCommand).toHaveBeenCalledTimes(1);
			} finally {
				deleteSessionRuntime("plugin-origin");
				deleteSessionRuntime("plugin-other");
				usePluginStudioStore.getState().close();
				useAppPluginsStore.getState().close();
			}
		},
	);
	it.each(["customize-plugin", "customize-agent-pack"])("disables /%s in chat sessions", name => {
		ctx = { ...ctx, tabKind: "chat" };
		expect(wired(name).kind).toBe("unavailable");
	});
	it("rejects a changed session id after the App Plugin grant returns", async () => {
		const pending = Promise.withResolvers<{ enabled: boolean }>();
		const customize = vi.fn(() => pending.promise);
		Object.assign(window.omp, { appPlugins: { customize } });
		const command = vi.fn(async () => ok());
		const session = createSessionStore();
		session.setState({ sessionId: "before" });
		registerSessionRuntime({ tabId: "plugin-id", command, stores: new Map([["session", session]]) });
		try {
			setFocusedSessionRuntime("plugin-id");
			const action = wired("customize-plugin");
			if (action.kind !== "action") throw new Error("Missing action");
			const running = action.run("Do not deliver to replacement");
			session.setState({ sessionId: "after" });
			pending.resolve({ enabled: true });
			await expect(running).rejects.toThrow();
			expect(command).not.toHaveBeenCalled();
		} finally {
			deleteSessionRuntime("plugin-id");
		}
	});
	it("offers /goal as an optional-argument action that opens the goal sidebar without starting an interview", async () => {
		const openModes = vi.fn();
		ctx = { ...ctx, openModes };
		const item = buildCommandMenu(ctx).find(candidate => candidate.name === "goal");
		if (item?.affordance.kind !== "action") throw new Error("goal is not an action");
		expect(commandArgPrefill(item)).toBeNull();
		await item.affordance.run();
		expect(openModes).toHaveBeenCalledWith("goal");
		expect(rpc.guidedGoal).not.toHaveBeenCalled();
	});

	it("binds goal interview objectives to the originating session, not the subsequently focused tab", async () => {
		const originCommand = vi.fn(async () => ok({ started: true }));
		const otherCommand = vi.fn(async () => ok({ started: true }));
		registerSessionRuntime({ tabId: "goal-origin", command: originCommand, stores: new Map() });
		registerSessionRuntime({ tabId: "goal-other", command: otherCommand, stores: new Map() });
		try {
			setFocusedSessionRuntime("goal-origin");
			const affordance = wired("goal");
			if (affordance.kind !== "action") throw new Error("goal is not an action");
			setFocusedSessionRuntime("goal-other");
			await affordance.run("ship reliable sync");
			expect(originCommand).toHaveBeenCalledWith({ type: "guided_goal", initial: "ship reliable sync" }, undefined);
			expect(otherCommand).not.toHaveBeenCalled();
			expect(rpc.guidedGoal).not.toHaveBeenCalled();
		} finally {
			deleteSessionRuntime("goal-origin");
			deleteSessionRuntime("goal-other");
		}
	});

	it("does not replace extension /goal palette rows with the builtin action", () => {
		ctx = {
			...ctx,
			availableCommands: [
				{ name: "goal", source: "builtin", description: "Core goal", textModeExecutable: true },
				{ name: "goal", source: "extension", description: "Extension objective", textModeExecutable: true },
			],
		};
		const item = buildCommandMenu(ctx).find(candidate => candidate.name === "goal");
		expect(item?.description).toBe("Extension objective");
		expect(item?.affordance).toEqual({ kind: "prompt", text: "/goal", argUsage: undefined });
	});

	it("does not restore Fast from the sidecar's static command list for an unsupported route", () => {
		const commands = buildCommandMenu({
			...ctx,
			fastModeEnabled: null,
			availableCommands: [{ name: "fast", source: "builtin", description: "Toggle Fast" }],
		});
		expect(commands.some(item => item.name === "fast")).toBe(false);
	});

	it("dispatches the supported Fast toggle through the model-speed action", async () => {
		const setFastMode = vi.fn(async () => {});
		ctx = { ...ctx, fastModeEnabled: false, setFastMode };
		const affordance = wired("fast");
		if (affordance.kind !== "toggle") throw new Error("expected toggle");
		expect(affordance.get()).toBe(false);
		await affordance.set(true);
		expect(setFastMode).toHaveBeenCalledWith(true);
	});

	it("prewalk toggle arms via set_prewalk and mirrors the server state into the store", async () => {
		const affordance = wired("prewalk");
		if (affordance.kind !== "toggle") throw new Error("expected toggle");
		expect(affordance.get()).toBe(false);
		await affordance.set(true);
		expect(rpc.setPrewalk).toHaveBeenCalledWith(true);
		expect(useSessionStore.getState().prewalkArmed).toBe(true);
	});

	it("shake elide confirms, calls shake_context, and toasts the removed summary", async () => {
		const affordance = wired("shake elide");
		if (affordance.kind !== "action") throw new Error("expected action");
		await affordance.run();
		expect(confirmMock).toHaveBeenCalled();
		expect(rpc.shakeContext).toHaveBeenCalledWith("elide");
		expect(lastToast()?.variant).toBe("success");
		expect(lastToast()?.message).toContain("Shook 2 tool results");
	});

	it.each(["isStreaming", "isCompacting", "isBackgroundCompacting"] as const)(
		"does not rewrite history with /shake elide while %s",
		async key => {
			useSessionStore.setState({ [key]: true });
			const affordance = wired("shake elide");
			if (affordance.kind !== "action") throw new Error("expected action");
			await affordance.run();
			expect(confirmMock).not.toHaveBeenCalled();
			expect(rpc.shakeContext).not.toHaveBeenCalled();
			expect(lastToast()?.message).toBe(translate("sessionSwitch.busyBlocked"));
			useSessionStore.setState({ [key]: false });
		},
	);

	it("shake images does nothing when the confirm is declined", async () => {
		confirmMock.mockReturnValueOnce(false);
		const affordance = wired("shake images");
		if (affordance.kind !== "action") throw new Error("expected action");
		await affordance.run();
		expect(rpc.shakeContext).not.toHaveBeenCalled();
	});

	it("shake thinking uses the structured context RPC", async () => {
		const affordance = wired("shake thinking");
		if (affordance.kind !== "action") throw new Error("expected action");
		await affordance.run();
		expect(rpc.shakeContext).toHaveBeenCalledWith("thinking");
		expect(lastToast()?.variant).toBe("success");
	});

	it("delete asks first unless the confirmation setting is off (#57)", async () => {
		const affordance = wired("delete");
		if (affordance.kind !== "action") throw new Error("expected action");
		confirmMock.mockReturnValueOnce(false);
		await affordance.run();
		expect(confirmMock).toHaveBeenCalledTimes(1);
		expect(rpc.dropSession).not.toHaveBeenCalled();

		useUiStore.setState({ confirmSessionDelete: false });
		await affordance.run();
		expect(confirmMock).toHaveBeenCalledTimes(1);
		expect(rpc.dropSession).toHaveBeenCalledTimes(1);
	});

	it("fresh calls the fresh RPC and toasts success", async () => {
		const affordance = wired("fresh");
		if (affordance.kind !== "action") throw new Error("expected action");
		await affordance.run();
		expect(rpc.fresh).toHaveBeenCalled();
		expect(lastToast()?.variant).toBe("success");
	});

	it("fresh is blocked while streaming with the busy warning, no RPC", async () => {
		useSessionStore.setState({ isStreaming: true });
		const affordance = wired("fresh");
		if (affordance.kind !== "action") throw new Error("expected action");
		await affordance.run();
		expect(rpc.fresh).not.toHaveBeenCalled();
		expect(lastToast()?.variant).toBe("warning");
	});

	it("fresh surfaces the server busy refusal as a warning toast", async () => {
		rpc.fresh.mockResolvedValueOnce({
			type: "response",
			command: "fresh",
			success: false,
			error: "Session is busy (streaming or foreground execution in flight)",
		});
		const affordance = wired("fresh");
		if (affordance.kind !== "action") throw new Error("expected action");
		await affordance.run();
		expect(lastToast()?.variant).toBe("warning");
	});

	it("reload-plugins toasts the counts and rehydrates the inventory", async () => {
		const affordance = wired("reload-plugins");
		if (affordance.kind !== "action") throw new Error("expected action");
		await affordance.run();
		expect(rpc.reloadPlugins).toHaveBeenCalled();
		expect(lastToast()?.variant).toBe("success");
		expect(lastToast()?.message).toContain("3");
		expect(lastToast()?.message).toContain("5");
		expect(lastToast()?.message).toContain("42");
		expect(hydrateSession).toHaveBeenCalled();
	});

	it("reload-plugins failure toasts the error and skips the rehydrate", async () => {
		rpc.reloadPlugins.mockResolvedValueOnce({
			type: "response",
			command: "reload_plugins",
			success: false,
			error: "boom",
		});
		const affordance = wired("reload-plugins");
		if (affordance.kind !== "action") throw new Error("expected action");
		await affordance.run();
		expect(lastToast()?.variant).toBe("error");
		expect(hydrateSession).not.toHaveBeenCalled();
	});

	it("queue dispatches the composer prefill with the yield-queue shorthand", async () => {
		const affordance = wired("queue");
		if (affordance.kind !== "action") throw new Error("expected action");
		await affordance.run();
		expect(dispatchMock).toHaveBeenCalledTimes(1);
		const event = dispatchMock.mock.calls[0]?.[0] as CustomEvent<{ text?: string }>;
		expect(event.type).toBe("omp:fill-composer");
		expect(event.detail.text).toBe("-> ");
	});

	it("force opens the ForceToolDialog via the ui store", () => {
		const affordance = wired("force");
		if (affordance.kind !== "picker") throw new Error("expected picker");
		affordance.open();
		expect(useUiStore.getState().forceToolOpen).toBe(true);
	});
	it("restart forwards the active session origin to the sidecar", async () => {
		useSessionStore.setState({ sessionFile: "/tmp/session.json" });
		const affordance = wired("restart");
		if (affordance.kind !== "action") throw new Error("expected action");
		await affordance.run();
		expect(sidecarRestart).toHaveBeenCalledWith({ tabId: undefined, sessionPath: "/tmp/session.json" });
	});

	it("restart is blocked while a turn is running", async () => {
		useSessionStore.setState({ isStreaming: true });
		const affordance = wired("restart");
		if (affordance.kind !== "action") throw new Error("expected action");
		await affordance.run();
		expect(sidecarRestart).not.toHaveBeenCalled();
		expect(lastToast()?.variant).toBe("warning");
	});
});
