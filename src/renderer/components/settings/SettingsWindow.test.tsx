/** Settings navigation, schema bucketing, and workspace handoff contracts. */

import { parseHTML } from "linkedom";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RpcCommand, RpcResponse, SettingEntry } from "../../../shared/rpc-types";
import { I18nProvider } from "../../lib/i18n";
import { createTabRpc } from "../../lib/tab-rpc";
import { useSessionStore } from "../../stores/session";
import { useToastStore } from "../../stores/toast";
import { useUiStore } from "../../stores/ui";
import { Toggle } from "./editors/Toggle";
import { CapabilitiesHome } from "./pages/CapabilitiesHome";
import {
	groupSchemaEntries,
	isSettingVisibleInGui,
	resolveSettingsTarget,
	SchemaTabContent,
	SettingsConnectionNotice,
	SettingsWindow,
} from "./SettingsWindow";
import { buildSettingsNavGroups, isAgentSchemaTab } from "./settings-window-model";

function entry(partial: Partial<SettingEntry> & { path: string }): SettingEntry {
	return { type: "boolean", value: false, default: false, ...partial };
}

afterEach(() => {
	useUiStore.setState({ settingsOpen: false, settingsTab: "gui", settingsQuery: "" });
});

describe("Toggle", () => {
	it("uses the entire row as one switch without overlaying save text", () => {
		const html = renderToStaticMarkup(
			<I18nProvider>
				<Toggle
					checked={false}
					description="Applies immediately."
					label="Advisor for Subagents"
					onChange={() => {}}
				/>
			</I18nProvider>,
		);

		expect(html.startsWith("<button")).toBe(true);
		expect(html.match(/<button/g)).toHaveLength(1);
		expect(html).toContain('role="switch"');
		expect(html).toContain('aria-checked="false"');
		expect(html).not.toContain("Saved");
	});
});

describe("CapabilitiesHome", () => {
	it("leads with OMP-specific workflows and exposes a direct action for each", () => {
		const noop = () => {};
		const html = renderToStaticMarkup(
			<I18nProvider>
				<CapabilitiesHome
					advisorActive={false}
					advisorEnabled
					memoryBackend="local"
					onConfigureAdvisor={noop}
					onConfigureTtsr={noop}
					onOpenAgents={noop}
					onOpenGoal={noop}
					onOpenLoop={noop}
					onOpenMemory={noop}
					onOpenModelRoles={noop}
					onOpenTools={noop}
					onOpenCommandCenter={noop}
					onOpenTarget={noop}
					ready
					ttsrEnabled
				/>
			</I18nProvider>,
		);

		expect(html).toContain("Start with what makes WISA different");
		expect(html.indexOf("Mid-stream correction - TTSR")).toBeLessThan(html.indexOf("Parallel subagents"));
		expect(html).toContain("Configure rules");
		expect(html).toContain("Open Agent Hub");
		expect(html).toContain("Configure model roles");
		expect(html).toContain("Advisor settings");
		expect(html).toContain("Goal mode");
		expect(html).toContain("Loop mode");
		expect(html).toContain("Configure memory");
		expect(html).toContain("Configure tool access");
		expect(html).toContain("Backend: local");
		expect(html).toContain("Switch Model");
		expect(html).toContain("MCP Servers");
		expect(html).toContain("Collab Session");
		expect(html).toContain("Debug Tools");
		expect(html).toContain("Side Question");
		expect(html).toContain("Export HTML");
		expect(html).toContain("Updates");
	});

	// (The pending-toggle lock test was removed with the toggle buttons —
	// capability cards are now discovery + navigation only; the values live in
	// their schema tabs.)
});

describe("groupSchemaEntries", () => {
	const entries: SettingEntry[] = [
		entry({ path: "a.loose", tab: "appearance" }),
		entry({ path: "a.theme", tab: "appearance", group: "Theme" }),
		entry({ path: "a.display", tab: "appearance", group: "Display" }),
		entry({ path: "a.status", tab: "appearance", group: "Status Line" }),
		entry({ path: "a.mystery", tab: "appearance", group: "Undeclared" }),
		entry({ path: "m.other", tab: "model", group: "Thinking" }),
	];

	it("filters to the requested tab only", () => {
		const { tabEntries } = groupSchemaEntries(entries, "appearance", []);
		expect(tabEntries.map(e => e.path)).not.toContain("m.other");
		expect(tabEntries).toHaveLength(5);
	});

	it("orders groups by the declared TAB_GROUPS order and appends undeclared groups", () => {
		const { orderedGroups } = groupSchemaEntries(entries, "appearance", [
			"Theme",
			"Status Line",
			"Display",
			"Images",
		]);
		expect(orderedGroups.map(group => group.name)).toEqual(["Theme", "Status Line", "Display", "Undeclared"]);
	});

	it("separates ungrouped entries and omits empty declared groups", () => {
		const { ungrouped, orderedGroups } = groupSchemaEntries(entries, "appearance", ["Images", "Theme"]);
		expect(ungrouped.map(e => e.path)).toEqual(["a.loose"]);
		expect(orderedGroups.map(group => group.name)).not.toContain("Images");
	});
});

describe("GUI settings visibility", () => {
	const sharedEntry = entry({
		path: "compaction.enabled",
		tab: "appearance",
		group: "Theme",
		label: "Auto Compaction",
	});
	const terminalEntry = entry({
		path: "statusLine.separator",
		tab: "appearance",
		group: "Status Line",
		label: "Status Line Separator",
		tuiOnly: true,
	});

	it("rejects settings whose only consumer is the terminal or ACP host", () => {
		expect(isSettingVisibleInGui(sharedEntry, {})).toBe(true);
		expect(isSettingVisibleInGui(terminalEntry, {})).toBe(false);
		const unsupported = [
			"tui.resizeScrollback",
			"statusLine.preset",
			"display.showTurnTime",
			"theme.dark",
			"theme.light",
			"tui.tight",
			"tui.spinnerInterval",
			"tui.maxFps",
			"colorBlindMode",
			"display.showTokenUsage",
			"display.collapseCompacted",
			"display.stepSummaries",
			"composer.predictionTimeoutMs",
			"terminal.showProgress",
			"spelling.typoDetection",
			"spelling.autocomplete",
			"spelling.autocorrect",
			"tui.vimModeDisplay",
			"tui.mouse",
			"tui.maxInlineImageColumns",
			"tui.maxInlineImageRows",
			"tui.maxInlineImages",
			"statusLine.leftSegments",
			"statusLine.rightSegments",
			"statusLine.segmentOptions",
			"composer.predictions",
			"composer.predictionAlternatives",
			"terminal.programStatus",
			"input.bareExitOnEmptySession",
			"input.bareSlashCommands",
			"input.confirmExit",
			"input.confirmClear",
			"tui.titlePrefix",
			"mcp.acpServers",
			"expandThinkingBlocks",
			"display.subagentLivePreview",
			"tui.renderSvg",
			"tui.autoGraph",
			"speech.mode",
		].map(path => entry({ path, tab: "terminal-display" }));
		expect(unsupported.filter(item => isSettingVisibleInGui(item, {}))).toEqual([]);
		const groups = buildSettingsNavGroups({
			tabs: [{ id: "terminal-display", label: "Terminal display" }],
			entries: unsupported,
		});
		expect(groups.flatMap(group => group.items).some(item => item.id === "terminal-display")).toBe(false);
	});

	it("keeps an unknown schema tab behind the sidecar connection gate", () => {
		expect(isAgentSchemaTab("model", null)).toBe(true);
		expect(isAgentSchemaTab("model", { tabs: [{ id: "model" }] })).toBe(true);
		expect(isAgentSchemaTab("gui", null)).toBe(false);
		expect(isAgentSchemaTab("skills", null)).toBe(false);
		expect(isAgentSchemaTab("app-help", null)).toBe(false);
		expect(isAgentSchemaTab("notch", null)).toBe(false);
		expect(isAgentSchemaTab("about", null)).toBe(false);
	});

	it("registers App & help and one shortcut editor without turning capabilities into a Settings page", () => {
		const pages = buildSettingsNavGroups(null).flatMap(group => group.items.map(item => item.id));
		expect(pages).toContain("app-help");
		expect(pages.filter(id => id === "shortcuts")).toHaveLength(1);
		expect(pages.filter(id => id === "notch")).toHaveLength(1);
		expect(pages).not.toContain("capabilities");
		expect(pages.at(-1)).toBe("about");
		const futurePages = buildSettingsNavGroups({
			tabs: [{ id: "future", label: "Future agent settings" }],
			entries: [{ path: "future.enabled", tab: "future" }],
		}).flatMap(group => group.items.map(item => item.id));
		expect(futurePages.indexOf("future")).toBeLessThan(futurePages.indexOf("about"));
	});

	it("explains why cached schema controls are locked while the sidecar is down", () => {
		const html = renderToStaticMarkup(
			<I18nProvider>
				<SettingsConnectionNotice
					busy={false}
					error="connection lost"
					hasCachedSchema
					onRetry={() => {}}
					status="error"
				/>
			</I18nProvider>,
		);
		expect(html).toContain('data-settings-connection-notice="true"');
		expect(html).toContain("Agent settings are unavailable");
		expect(html).toContain("Cached values are shown for navigation only");
		expect(html).toContain('type="button"');
	});

	it("says why the agent is down in words, keeping its exit text for the tooltip", () => {
		const html = renderToStaticMarkup(
			<I18nProvider>
				<SettingsConnectionNotice
					busy={false}
					error="Exit code 3 — dyld: Library not loaded"
					hasCachedSchema={false}
					onRetry={() => {}}
					status="error"
				/>
			</I18nProvider>,
		);
		expect(html).toContain("The agent stopped");
		expect(html.replace(/title="[^"]*"/g, "")).not.toContain("Exit code");
	});

	it("omits TUI-only rows and groups from a schema tab", () => {
		const html = renderToStaticMarkup(
			<I18nProvider>
				<SchemaTabContent
					entries={[sharedEntry, terminalEntry]}
					groups={["Theme", "Status Line"]}
					onCommitted={() => {}}
					tabId="appearance"
					values={{}}
				/>
			</I18nProvider>,
		);
		expect(html).toContain("Auto Compaction");
		expect(html).not.toContain("Status Line Separator");
		expect(html).not.toContain(">Status Line</h3>");
	});

	it("keeps conditional Vim and Plan autosave rows aligned with their enabling settings", () => {
		const vim = entry({ path: "tui.vimModeIndicator", condition: "vimModeEnabled", tab: "experience" });
		const autosave = entry({ path: "plan.autosaveDir", condition: "planAutosaveEnabled", tab: "tasks" });
		expect(isSettingVisibleInGui(vim, { "tui.vimMode": false })).toBe(false);
		expect(isSettingVisibleInGui(vim, { "tui.vimMode": true })).toBe(true);
		expect(isSettingVisibleInGui(autosave, { "plan.enabled": true, "plan.autosave": false })).toBe(false);
		expect(isSettingVisibleInGui(autosave, { "plan.enabled": true, "plan.autosave": true })).toBe(true);
	});

	it("renders fixed ordered arrays as choices instead of an arbitrary text field", () => {
		const methodOrder = entry({
			path: "compaction.methodOrder",
			type: "array",
			value: ["remote", "soft"],
			default: ["remote", "soft"],
			tab: "context",
			group: "Compaction",
			ordered: true,
			options: [
				{ value: "remote", label: "OpenAI server compaction" },
				{ value: "soft", label: "Soft compaction" },
				{ value: "shake", label: "Shake" },
			],
		});
		const html = renderToStaticMarkup(
			<I18nProvider>
				<SchemaTabContent
					entries={[methodOrder]}
					groups={["Compaction"]}
					onCommitted={() => {}}
					tabId="context"
					values={{ "compaction.methodOrder": ["remote", "soft"] }}
				/>
			</I18nProvider>,
		);

		expect(html).toContain("<select");
		expect(html).toContain('value="shake"');
		expect(html).toContain(">OpenAI server compaction<");
		expect(html).toContain(">Soft compaction<");
		expect(html).not.toContain('value="remote"');
		expect(html).not.toContain('value="soft"');
		expect(html).not.toContain("<input");
	});

	it("keeps empty image broker maps on the nested JSON editor", () => {
		const options = entry({
			path: "images.urls.options",
			type: "record",
			value: {},
			default: {},
			tab: "model",
			group: "Vision",
		});
		const html = renderToStaticMarkup(
			<I18nProvider>
				<SchemaTabContent
					entries={[options]}
					groups={["Vision"]}
					onCommitted={() => {}}
					tabId="model"
					values={{ "images.urls.options": {} }}
				/>
			</I18nProvider>,
		);

		expect(html).toContain("<textarea");
		expect(html).toContain("{}");
		expect(html).not.toContain("<input");
	});
});

describe("Settings with Core-shaped RPC responses", () => {
	let cleanup: (() => Promise<void>) | undefined;
	afterEach(async () => {
		await cleanup?.();
		cleanup = undefined;
	});

	async function openSettings(
		entries: SettingEntry[],
		tab: string,
		options?: { language?: string; query?: string; rejectedWrite?: { value: unknown; error: string } },
	) {
		const { document, window, HTMLElement, Event } = parseHTML("<html><body></body></html>");
		const values = Object.fromEntries(entries.map(({ path, value }) => [path, value]));
		const tabs = [...new Set(entries.flatMap(({ tab }) => (tab ? [tab] : [])))].map(id => ({
			id,
			label: id,
			groups: [...new Set(entries.flatMap(({ tab, group }) => (tab === id && group ? [group] : [])))],
		}));
		const command = vi.fn(async (request: RpcCommand): Promise<RpcResponse> => {
			const ok = (data: unknown): RpcResponse => ({ type: "response", command: request.type, success: true, data });
			switch (request.type) {
				case "get_settings_schema":
					return ok({ entries, tabs });
				case "get_settings":
					return ok({ values: { ...values } });
				case "set_setting": {
					if (options?.rejectedWrite && request.value === options.rejectedWrite.value) {
						return {
							type: "response",
							command: request.type,
							success: false,
							error: options.rejectedWrite.error,
						};
					}
					values[request.path] = request.value;
					return ok({ value: request.value, provenance: { layers: ["global"], globalValue: request.value } });
				}
				default:
					throw new Error(`Unexpected settings command ${request.type}`);
			}
		});
		vi.stubGlobal("document", document);
		vi.stubGlobal(
			"window",
			Object.assign(window, {
				omp: {
					initialLanguage: options?.language ?? "en",
					prefs: { get: async () => undefined },
					events: { onConfigUpdate: () => () => {} },
					rpc: createTabRpc(request => command(request)),
				},
			}),
		);
		vi.stubGlobal("HTMLElement", HTMLElement);
		vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
		const scrollIntoView = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollIntoView");
		Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value: () => {} });
		const status = useSessionStore.getState().status;
		const toasts = useToastStore.getState().toasts;
		const root = createRoot(document.body as unknown as Element);
		cleanup = async () => {
			await act(async () => root.unmount());
			useSessionStore.setState({ status });
			useToastStore.setState({ toasts });
			if (scrollIntoView) Object.defineProperty(HTMLElement.prototype, "scrollIntoView", scrollIntoView);
			else Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
			vi.unstubAllGlobals();
		};
		await act(async () => {
			useSessionStore.setState({ status: "ready" });
			useUiStore.getState().openSettings(tab, options?.query);
			root.render(
				<I18nProvider>
					<SettingsWindow />
				</I18nProvider>,
			);
		});
		const row = (path: string) => {
			const result = document.getElementById(`setting-${path}`);
			if (!result) throw new Error(`Missing settings row: ${path}`);
			return result;
		};
		return {
			command,
			document,
			row,
			click: async (element: { dispatchEvent(event: Event): unknown } | null | undefined) => {
				if (!element) throw new Error("Missing Settings control");
				await act(async () => element.dispatchEvent(new Event("click", { bubbles: true })));
			},
			blur: async (element: { dispatchEvent(event: Event): unknown }) => {
				await act(async () => element.dispatchEvent(new Event("focusout", { bubbles: true })));
			},
			reopen: async (nextTab = tab) => {
				await act(async () => useUiStore.getState().closeSettings());
				await act(async () => useUiStore.getState().openSettings(nextTab));
			},
		};
	}

	// Linkedom input events do not reach React's controlled onChange handler.
	async function change(control: object, value: string) {
		const key = Object.getOwnPropertyNames(control).find(name => name.startsWith("__reactProps$"));
		const props = key
			? (Reflect.get(control, key) as { onChange?: (event: { target: { value: string } }) => void })
			: undefined;
		if (!props?.onChange) throw new Error("Missing Settings change handler");
		await act(async () => props.onChange?.({ target: { value } }));
	}

	it("finds owner notifications by what they do and remembers when the user turns them off", async () => {
		const path = "launch.ownerNotifications";
		const settings = await openSettings([entry({ path, value: true, default: true, advanced: true })], "advanced", {
			query: "owning session",
		});
		const result = [...settings.document.querySelectorAll("button")].find(button =>
			button.textContent?.includes(path),
		);
		await settings.click(result);
		const row = settings.row(path);
		expect(row.textContent).toContain("status and logs remain in proc://");
		expect(row.textContent).toContain("explicit notify pattern still send notifications");
		await settings.click(row.querySelector('[role="switch"][aria-checked="true"]'));
		expect(settings.command).toHaveBeenCalledWith(
			expect.objectContaining({ type: "set_setting", path, value: false }),
		);
		await settings.reopen();
		expect(settings.row(path).querySelector('[role="switch"]')?.getAttribute("aria-checked")).toBe("false");
	});

	it("keeps the timeout numeric and shows Core's rejection instead of claiming the rejected value is saved", async () => {
		const path = "prewalk.escalateTimeoutMs";
		const error = "prewalk.escalateTimeoutMs must be a positive safe integer";
		const settings = await openSettings(
			[entry({ path, type: "number", tab: "model", group: "Prewalk", value: 1000, default: 1000 })],
			"model",
			{ rejectedWrite: { value: 0, error } },
		);
		const input = settings.row(path).querySelector('input[type="number"]');
		if (!input) throw new Error("Missing numeric timeout");
		await change(input, "2500");
		await settings.blur(input);
		expect(settings.command).toHaveBeenCalledWith(
			expect.objectContaining({ type: "set_setting", path, value: 2500 }),
		);
		await change(input, "0");
		await settings.blur(input);
		expect(settings.row(path).querySelector('[role="alert"]')?.textContent).toBe(error);
		await settings.reopen();
		expect(settings.row(path).querySelector("input")?.value).toBe("2500");
	});

	it.each([
		["lsp.projectConfig", "files", "LSP", true, "lspProjectConfigNotProject"],
		["lsp.localBinaries", "files", "LSP", true, "lspLocalBinariesNotProject"],
		["lsp.workspaceDiagnostics", "files", "LSP", true, "lspWorkspaceDiagnosticsNotProject"],
		["task.peerMessaging", "tasks", "Subagents", true, undefined],
		["thinkingProgressUpdates", "model", "Thinking", false, undefined],
		["providers.anthropic.cacheKeepalive", "model", "Retry & Fallback", false, undefined],
	] as const)(
		"edits the effective %s switch in its settings group",
		async (path, tab, group, defaultValue, condition) => {
			// Candidate RPC exposes the operator value and drops project provenance for LSP.
			const initial = condition ? false : defaultValue;
			const settings = await openSettings(
				[
					entry({
						path,
						tab,
						group,
						condition,
						default: defaultValue,
						value: initial,
						provenance: condition ? { layers: ["global"], globalValue: initial } : { layers: [] },
					}),
				],
				tab,
			);
			const selector = `[role="switch"][aria-checked="${initial}"]`;
			await settings.click(settings.row(path).querySelector(selector));
			expect(settings.command).toHaveBeenCalledWith(
				expect.objectContaining({ type: "set_setting", path, value: !initial }),
			);
			expect(settings.row(path).querySelector('[role="switch"]')?.getAttribute("aria-checked")).toBe(
				String(!initial),
			);
		},
	);

	it.each([
		["mcp.allowedServers", "documentation", "notes"],
		["eval.envPassthrough.names", "PROJECT_MODE", "PROJECT_REGION"],
		["eval.envPassthrough.prefixes", "DEMO_", "BUILD_"],
	] as const)(
		"edits %s as an array and saves an empty list when the final chip is removed",
		async (path, first, second) => {
			const settings = await openSettings(
				[
					entry({ path, type: "array", value: [first], default: [], advanced: true }),
					entry({ path: "mcp.acpServers", type: "array", value: ["AcP-Test"], default: [], advanced: true }),
				],
				"advanced",
			);
			const row = settings.row(path);
			if (path === "mcp.allowedServers") {
				expect(row.textContent).toContain("Leave the list empty to load all configured servers");
			}
			expect(settings.document.getElementById("setting-mcp.acpServers")).toBeNull();
			const input = row.querySelector("input");
			if (!input) throw new Error("Missing array chip editor");
			await change(input, second);
			await settings.blur(input);
			expect(settings.command).toHaveBeenCalledWith(
				expect.objectContaining({ type: "set_setting", path, value: [first, second] }),
			);
			await settings.click(row.querySelector(`button[aria-label="Remove ${first}"]`));
			expect(row.textContent).not.toContain(first);
			await settings.click(row.querySelector(`button[aria-label="Remove ${second}"]`));
			expect(settings.command).toHaveBeenLastCalledWith(
				expect.objectContaining({ type: "set_setting", path, value: [] }),
			);
			await settings.reopen();
			expect(settings.row(path).querySelector('button[aria-label^="Remove "]')).toBeNull();
		},
	);

	it("saves a model-specific subagent effort without dropping the other ceiling", async () => {
		const path = "task.maxEffortByModel";
		const settings = await openSettings(
			[
				entry({
					path,
					type: "record",
					value: { "example/small": "low", "example/medium": "high" },
					default: {},
					advanced: true,
				}),
			],
			"advanced",
		);
		const input = settings.row(path).querySelector<HTMLInputElement>('input[value="high"]');
		if (!input) throw new Error("Missing effort value cell");
		input.value = "medium";
		await settings.blur(input);
		expect(settings.command).toHaveBeenCalledWith(
			expect.objectContaining({
				type: "set_setting",
				path,
				value: { "example/small": "low", "example/medium": "medium" },
			}),
		);
		await settings.reopen();
		expect(settings.row(path).querySelector('input[value="medium"]')).not.toBeNull();
	});

	it.each([
		{ path: "live.sleepPrevention", group: "Services", modes: ["off", "idle", "display"], next: "display" },
		{ path: "secrets.enabled", group: "Privacy", modes: ["auto", "on", "off"], next: "on" },
	])("preserves distinct $path modes in the provider settings", async ({ path, group, modes, next }) => {
		const settings = await openSettings(
			[
				entry({
					path,
					type: "enum",
					tab: "providers",
					group,
					value: modes[0],
					default: modes[0],
					options: modes.map(value => ({ value, label: value })),
					restartRequired: path === "secrets.enabled",
				}),
			],
			"providers",
			{ language: "vi" },
		);
		const row = settings.row(path);
		if (path === "secrets.enabled") {
			expect(row.textContent).toContain("auto: che bí mật được dán hoặc được tham chiếu bằng @s:");
			expect(row.textContent).toContain("off: tắt bảo vệ");
		}
		const select = row.querySelector("select");
		if (!select) throw new Error("Missing settings mode selector");
		expect([...select.querySelectorAll("option")].map(option => option.value)).toEqual(modes);
		await change(select, next);
		expect(settings.command).toHaveBeenCalledWith(
			expect.objectContaining({ type: "set_setting", path, value: next }),
		);
		await settings.reopen();
		expect(settings.row(path).querySelector("select")?.value).toBe(next);
	});
});

describe("SchemaTabContent zh translations", () => {
	const zhEntries: SettingEntry[] = [
		entry({
			path: "compaction.enabled",
			tab: "appearance",
			group: "Theme",
			label: "Auto Compaction",
			description: "Compact when context grows",
		}),
		entry({
			path: "zz.mystery",
			tab: "appearance",
			group: "Undeclared",
			label: "Mystery Setting",
			description: "An English-only setting",
		}),
	];

	function renderTab(): string {
		return renderToStaticMarkup(
			<I18nProvider>
				<SchemaTabContent
					entries={zhEntries}
					groups={["Theme"]}
					onCommitted={() => {}}
					tabId="appearance"
					values={{}}
				/>
			</I18nProvider>,
		);
	}

	it("renders group titles and setting text in Chinese when lang is zh, with English fallback", () => {
		const original = Object.getOwnPropertyDescriptor(globalThis, "navigator");
		Object.defineProperty(globalThis, "navigator", { configurable: true, value: { language: "zh-CN" } });
		try {
			const html = renderTab();
			expect(html).toContain(">主题</h3>"); // translated group title
			expect(html).toContain("自动压缩"); // translated label
			expect(html).toContain("上下文过大时自动压缩"); // translated description
			expect(html).toContain(">Undeclared</h3>"); // group without a translation stays English
			expect(html).toContain("Mystery Setting"); // setting without a translation stays English
			expect(html).toContain("An English-only setting");
			expect(html).not.toContain("Auto Compaction");
		} finally {
			if (original) Object.defineProperty(globalThis, "navigator", original);
		}
	});

	it("explains in Chinese that disabling Todo Reminders also stops mid-run nudges", () => {
		const original = Object.getOwnPropertyDescriptor(globalThis, "navigator");
		Object.defineProperty(globalThis, "navigator", { configurable: true, value: { language: "zh-CN" } });
		try {
			const html = renderToStaticMarkup(
				<I18nProvider>
					<SchemaTabContent
						entries={[
							entry({ path: "todo.reminders", tab: "tools", group: "Todos" }),
							entry({ path: "todo.midRunNudges", tab: "tools", group: "Todos", type: "enum" }),
						]}
						groups={["Todos"]}
						onCommitted={() => {}}
						tabId="tools"
						values={{}}
					/>
				</I18nProvider>,
			);
			expect(html).toContain("关闭后也不再发送运行中提醒");
			expect(html).toContain("需要开启待办提醒");
		} finally {
			if (original) Object.defineProperty(globalThis, "navigator", original);
		}
	});

	it("explains in Chinese that Gemini's tool-call reminder continues the same request", () => {
		const original = Object.getOwnPropertyDescriptor(globalThis, "navigator");
		Object.defineProperty(globalThis, "navigator", { configurable: true, value: { language: "zh-CN" } });
		try {
			const html = renderToStaticMarkup(
				<I18nProvider>
					<SchemaTabContent
						entries={[entry({ path: "model.loopGuard.toolCallReminder", tab: "model", group: "Thinking" })]}
						groups={["Thinking"]}
						onCommitted={() => {}}
						tabId="model"
						values={{}}
					/>
				</I18nProvider>,
			);
			expect(html).toContain("提醒模型调用工具并继续同一个请求");
		} finally {
			if (original) Object.defineProperty(globalThis, "navigator", original);
		}
	});

	it("renders the schema's English text when lang is en", () => {
		const html = renderTab();
		expect(html).toContain(">Theme</h3>");
		expect(html).toContain("Auto Compaction");
		expect(html).toContain("Compact when context grows");
	});
});

describe("SettingsWindow", () => {
	it("dismisses only the active layer and returns keyboard focus to the Settings opener", async () => {
		const { document, window, Event, HTMLElement } = parseHTML(
			'<html><body><button id="opener">Settings</button><div id="app"></div></body></html>',
		);
		vi.stubGlobal("document", document);
		vi.stubGlobal(
			"window",
			Object.assign(window, {
				matchMedia: () => ({ matches: true }),
				omp: {
					initialLanguage: "en",
					prefs: { get: async () => undefined },
					events: { onConfigUpdate: () => () => {} },
				},
			}),
		);
		vi.stubGlobal("HTMLElement", HTMLElement);
		vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
		const opener = document.querySelector<HTMLElement>("#opener");
		const root = createRoot(document.querySelector("#app") as unknown as Element);
		let focused = opener;
		Object.defineProperty(document, "activeElement", { get: () => focused });
		const focus = vi.spyOn(HTMLElement.prototype, "focus").mockImplementation(function (this: HTMLElement) {
			if (this.isConnected) focused = this;
		});
		const click = (target: Element | null) => {
			if (!target) throw new Error("Missing settings control");
			return act(async () => target.dispatchEvent(new Event("click", { bubbles: true })));
		};
		const pressEscape = () => {
			const event = new Event("keydown", { bubbles: true, cancelable: true });
			Object.defineProperty(event, "key", { value: "Escape" });
			return act(async () => document.dispatchEvent(event));
		};
		try {
			await act(async () => {
				useUiStore.getState().openSettings();
				root.render(
					<I18nProvider>
						<SettingsWindow />
					</I18nProvider>,
				);
			});
			const panel = document.querySelector('.omp-settings-window[role="dialog"]');
			const backdrop = document.querySelector(".omp-settings-backdrop");
			const search = panel?.querySelector('input[aria-label="Search settings…"]');
			expect(search).not.toBeNull();
			expect(focused).toBe(search);
			await click(panel?.querySelector("h1") ?? null);
			expect(panel?.isConnected).toBe(true);

			const annotation = document.createElement("textarea");
			annotation.setAttribute("data-annotation-popup", "");
			document.body.appendChild(annotation);
			annotation.focus();
			await act(async () => annotation.dispatchEvent(new Event("focusin", { bubbles: true })));
			expect(focused).toBe(annotation);
			for (const key of ["Tab", "Escape", "k"]) {
				const event = new Event("keydown", { bubbles: true, cancelable: true });
				Object.defineProperties(event, {
					key: { value: key },
					ctrlKey: { value: key === "k" },
				});
				await act(async () => annotation.dispatchEvent(event));
				expect(event.defaultPrevented).toBe(false);
				expect(focused).toBe(annotation);
				expect(panel?.isConnected).toBe(true);
			}
			annotation.remove();
			opener?.focus();
			await act(async () => opener?.dispatchEvent(new Event("focusin", { bubbles: true })));
			expect(focused).toBe(search);

			const reset = [...(panel?.querySelectorAll("button") ?? [])].find(
				button => button.textContent?.trim() === "Reset to defaults",
			);
			if (!reset) throw new Error("Missing Settings reset button");
			reset.focus();
			await click(reset);
			const confirmation = [...document.querySelectorAll('[role="dialog"]')].find(dialog => dialog !== panel);
			expect(confirmation).toBeDefined();
			await click(confirmation?.querySelector("h3") ?? confirmation ?? null);
			await click(backdrop);
			expect(confirmation?.isConnected).toBe(true);
			expect(panel?.isConnected).toBe(true);
			await pressEscape();
			expect(confirmation?.isConnected).toBe(false);
			expect(panel?.isConnected).toBe(true);
			expect(focused).toBe(reset);

			await click(backdrop);
			expect(panel?.isConnected).toBe(false);
			expect(focused).toBe(opener);
			await act(async () => useUiStore.getState().openSettings());
			await pressEscape();
			expect(document.querySelector('.omp-settings-window[role="dialog"]')).toBeNull();
			expect(focused).toBe(opener);
		} finally {
			await act(async () => root.unmount());
			focus.mockRestore();
			vi.unstubAllGlobals();
		}
	});

	it("opens and reopens Settings without a conversation detail option or preference writes", async () => {
		const { document, window, HTMLElement } = parseHTML("<html><body></body></html>");
		const prefsSet = vi.fn(async (_key: string, _value: unknown) => undefined);
		vi.stubGlobal("document", document);
		vi.stubGlobal(
			"window",
			Object.assign(window, {
				omp: {
					initialLanguage: "en",
					prefs: { get: async () => undefined, set: prefsSet },
					events: { onConfigUpdate: () => () => {} },
				},
			}),
		);
		vi.stubGlobal("HTMLElement", HTMLElement);
		vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
		const root = createRoot(document.body as unknown as Element);
		try {
			await act(async () => {
				useUiStore.getState().openSettings();
				root.render(
					<I18nProvider>
						<SettingsWindow />
					</I18nProvider>,
				);
			});
			expect(document.querySelector('[role="dialog"][aria-label="Settings"]')).not.toBeNull();
			expect(document.querySelector("#setting-gui-thinkingExpanded")).not.toBeNull();
			expect(document.querySelector("#setting-gui-transcriptDetail")).toBeNull();
			expect(document.querySelector('input[name="transcriptDetail"]')).toBeNull();
			expect(document.body.textContent).not.toContain("Conversation detail");
			expect(prefsSet).not.toHaveBeenCalled();
			await act(async () => useUiStore.getState().closeSettings());
			expect(document.querySelector('[role="dialog"]')).toBeNull();
			await act(async () => useUiStore.getState().openSettings());
			expect(document.querySelector('[role="dialog"][aria-label="Settings"]')).not.toBeNull();
			expect(document.querySelector('input[name="transcriptDetail"]')).toBeNull();
			expect(prefsSet).not.toHaveBeenCalled();
		} finally {
			await act(async () => root.unmount());
			vi.unstubAllGlobals();
		}
	});

	it("finds App & help and closes Settings when opening each external destination", async () => {
		const { document, window, HTMLElement, Event } = parseHTML("<html><body></body></html>");
		vi.stubGlobal("document", document);
		vi.stubGlobal(
			"window",
			Object.assign(window, {
				omp: {
					initialLanguage: "en",
					prefs: { get: async () => undefined },
					events: { onConfigUpdate: () => () => {} },
				},
			}),
		);
		vi.stubGlobal("HTMLElement", HTMLElement);
		vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
		const root = createRoot(document.body as unknown as Element);
		const clickButton = async (label: string) => {
			const button = [...document.querySelectorAll("button")].find(item =>
				item.textContent?.trim().startsWith(label),
			);
			if (!button) throw new Error(`No Settings button starting with ${label}`);
			await act(async () => {
				button.dispatchEvent(new Event("click", { bubbles: true }));
			});
		};
		try {
			await act(async () => {
				root.render(
					<I18nProvider>
						<SettingsWindow />
					</I18nProvider>,
				);
			});
			const destinations = [
				["WISA Capabilities", { workspacePage: "capabilities" }],
				["Providers & login", { workspacePage: "providersOpen", providersOpen: true }],
				["Feedback", { feedbackOpen: true }],
			] as const;
			for (const [label, destination] of destinations) {
				await act(async () => useUiStore.getState().openSettings());
				await clickButton("App & help");
				expect(document.querySelector("h1")?.textContent).toBe("App & help");
				await clickButton(label);
				expect(useUiStore.getState()).toMatchObject({ settingsOpen: false, ...destination });
				expect(document.querySelector('[role="dialog"][aria-label="Settings"]')).toBeNull();
			}
		} finally {
			await act(async () => root.unmount());
			useUiStore.getState().returnToConversation();
			useUiStore.getState().closeFeedback();
			vi.unstubAllGlobals();
		}
	});

	it("opens author profiles and the coffee contact without an agent connection", async () => {
		const { document, window, HTMLElement, Event } = parseHTML("<html><body></body></html>");
		const openExternal = vi.fn(async (_url: string) => undefined);
		vi.stubGlobal("document", document);
		vi.stubGlobal(
			"window",
			Object.assign(window, {
				omp: {
					initialLanguage: "en",
					prefs: { get: async () => undefined },
					events: { onConfigUpdate: () => () => {} },
					system: { openExternal },
				},
			}),
		);
		vi.stubGlobal("HTMLElement", HTMLElement);
		vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
		const root = createRoot(document.body as unknown as Element);
		try {
			await act(async () => {
				useUiStore.getState().openSettings("about");
				root.render(
					<I18nProvider>
						<SettingsWindow />
					</I18nProvider>,
				);
			});
			expect(document.querySelector("h1")?.textContent).toBe("About & author");
			expect(document.querySelector("#setting-gui-about")?.textContent).toContain("Hưng (smokeyduck)");
			expect(document.querySelector("#setting-gui-about")?.textContent).toContain("founder of Công Ty TNHH WinSell");
			expect(document.querySelector('[data-settings-connection-notice="true"]')).toBeNull();
			expect(openExternal).not.toHaveBeenCalled();
			for (const [label, url] of [
				["GitHub profile", "https://github.com/smokeyduck"],
				["Facebook profile", "https://www.facebook.com/quochung.truong.1910"],
				["WISA on GitHub", "https://github.com/smokeyduck/wisa-studio"],
				["Message me on Facebook", "https://www.facebook.com/quochung.truong.1910"],
			]) {
				const button = [...document.querySelectorAll("button")].find(
					item => (item.getAttribute("aria-label") ?? item.textContent) === label,
				);
				if (!button) throw new Error(`Missing author link: ${label}`);
				await act(async () => {
					button.dispatchEvent(new Event("click", { bubbles: true }));
				});
				expect(openExternal).toHaveBeenLastCalledWith(url);
				expect(useUiStore.getState().settingsOpen).toBe(true);
			}
		} finally {
			await act(async () => root.unmount());
			vi.unstubAllGlobals();
		}
	});

	it("routes the appearance and interaction pages to the General destination", () => {
		expect(resolveSettingsTarget("appearance")).toEqual({ tab: "gui" });
		expect(resolveSettingsTarget("interaction")).toEqual({ tab: "gui" });
		const schema = {
			tabs: [
				{ id: "appearance", label: "Appearance" },
				{ id: "interaction", label: "Interaction" },
			],
			entries: [
				entry({ path: "display.pinnedAgents", tab: "appearance" }),
				entry({ path: "autoResume", tab: "interaction" }),
			],
		};
		const ids = buildSettingsNavGroups(schema).flatMap(group => group.items.map(item => item.id));
		expect(ids).toContain("gui");
		expect(ids).not.toContain("appearance");
		expect(ids).not.toContain("interaction");
	});

	it("normalizes resource deep links to one stable left-nav destination", () => {
		expect(resolveSettingsTarget("resources:marketplaces")).toEqual({
			tab: "resources",
			resourceTab: "marketplaces",
		});
		expect(resolveSettingsTarget("resources:unknown")).toEqual({ tab: "resources", resourceTab: "catalog" });
	});

	it("supports deep-linking the first-class Skills page from commands", () => {
		useUiStore.getState().openSettings("skills");
		expect(useUiStore.getState()).toMatchObject({ settingsOpen: true, settingsTab: "skills" });
	});

	it("preserves resource subroutes for the Settings inventory page", () => {
		useUiStore.getState().openSettings("resources:marketplaces");
		expect(useUiStore.getState()).toMatchObject({
			settingsOpen: true,
			settingsTab: "resources:marketplaces",
		});
	});

	it("keeps the current page when ⌘, lands on an already-open window", () => {
		useUiStore.getState().openSettings("mcp");
		// No explicit target: reopening must not bounce the user to the first tab.
		useUiStore.getState().openSettings();
		expect(useUiStore.getState()).toMatchObject({ settingsOpen: true, settingsTab: "mcp" });
		// A cold open starts at the GUI preferences page.
		useUiStore.getState().closeSettings();
		useUiStore.getState().openSettings();
		expect(useUiStore.getState()).toMatchObject({ settingsOpen: true, settingsTab: "gui" });
	});

	it("renders nothing when closed", () => {
		expect(
			renderToStaticMarkup(
				<I18nProvider>
					<SettingsWindow />
				</I18nProvider>,
			),
		).toBe("");
	});
});
