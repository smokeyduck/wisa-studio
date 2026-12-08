import { parseHTML } from "linkedom";
import { act } from "react";
import type { Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ModelInfo, RpcCommand, RpcResponse } from "../../../shared/rpc-types";
import { OVERLAY_EXIT_MS } from "../../hooks/use-overlay-presence";
import { I18nProvider } from "../../lib/i18n";
import { useModelStore } from "../../stores/model";
import { useSessionStore } from "../../stores/session";
import { useSettingsStore } from "../../stores/settings";
import { useUiStore } from "../../stores/ui";

const { document, window, Event, HTMLElement, Element, Node, PointerEvent } = parseHTML("<html><body></body></html>");
Object.assign(globalThis as Record<string, unknown>, {
	document,
	window,
	Event,
	HTMLElement,
	Element,
	Node,
	PointerEvent,
	IS_REACT_ACT_ENVIRONMENT: true,
});

/** The agent's live settings, as `get_settings` returns them. */
let values: Record<string, unknown> = {};
const ok = (data?: unknown): RpcResponse => ({ type: "response", command: "x", success: true, data });
const getSettings = vi.fn(async () => ok({ values }));
const command = vi.fn(async (request: RpcCommand) => {
	if (request.type !== "set_session_compaction") throw new Error(`Unexpected RPC: ${request.type}`);
	values = { ...values, ...request.values };
	return ok();
});
(window as unknown as { omp: unknown }).omp = {
	rpc: { command, getSettings },
	events: { onConfigUpdate: () => () => {} },
};

const { createRoot } = await import("react-dom/client");
const { ContextStrategyBar } = await import("./ContextStrategyBar");

let container: HTMLElement;
let root: Root;

/** A vision model on the OpenAI-compatible API: no server compaction, so the defaults archive to images. */
const kimi: ModelInfo = {
	provider: "kimi-code",
	id: "k3-256k",
	name: "Kimi K3 256K",
	api: "openai-completions",
	input: ["text", "image"],
	contextWindow: 262_144,
};
const gpt: ModelInfo = {
	provider: "openai",
	id: "gpt-5.5",
	name: "GPT-5.5",
	api: "openai-responses",
	input: ["text", "image"],
	contextWindow: 400_000,
};

async function mount(model: ModelInfo): Promise<void> {
	useModelStore.setState({ model });
	useSessionStore.setState({ status: "ready", sessionId: "s1" });
	container = document.createElement("div") as unknown as HTMLElement;
	document.body.appendChild(container as never);
	root = createRoot(container as unknown as Element);
	await act(async () => {
		root.render(
			<I18nProvider>
				<ContextStrategyBar />
			</I18nProvider>,
		);
	});
}

async function openPopover(): Promise<void> {
	const trigger = container.querySelector("button[aria-haspopup='dialog']") as unknown as HTMLElement;
	await act(async () => trigger.click());
}

const radio = (name: string) =>
	[...document.querySelectorAll("[role='radio']")].find(node => node.textContent?.includes(name)) as unknown as
		| HTMLElement
		| undefined;

afterEach(async () => {
	await act(async () => root?.unmount());
	container?.remove();
	for (const node of [...document.querySelectorAll("[role='dialog']")]) node.remove();
	values = {};
	vi.clearAllMocks();
	useModelStore.getState().reset();
	useSessionStore.getState().reset();
	useSettingsStore.getState().reset();
	useUiStore.getState().closeSessionOverlays();
});

describe("ContextStrategyBar", () => {
	it("shows the strategy and the method this model will really run", async () => {
		await mount(kimi);

		const row = container.textContent ?? "";
		expect(row).toContain("Balanced");
		// Core's default order chooses Snapcompact on a vision route without server compaction.
		expect(row).toContain("Image archive");
		expect(row).toContain("at 222.8k");
		expect(command).not.toHaveBeenCalled();
		await openPopover();
		expect(radio("Balanced")?.getAttribute("aria-checked")).toBe("true");
		expect(radio("Auto")?.getAttribute("aria-checked")).toBe("true");
	});

	it("shows a text handoff when a Chat Completions route strips declared images", async () => {
		await mount({ ...kimi, compat: { stripImageInput: true } });
		await openPopover();

		const summary = document.querySelector("[role='dialog']")?.textContent ?? "";
		expect(summary).toContain("Text only");
		expect(summary).not.toContain("Image input declared");
		expect(container.textContent).toContain("Handoff");
		expect(container.textContent).not.toContain("Image archive");
	});

	it("names the method for a server-compacting model", async () => {
		await mount(gpt);

		expect(container.textContent).toContain("Server compaction");
	});

	it("reserves its row without content until the sidecar is ready", async () => {
		useModelStore.setState({ model: kimi });
		useSessionStore.setState({ status: "starting" });
		container = document.createElement("div") as unknown as HTMLElement;
		document.body.appendChild(container as never);
		root = createRoot(container as unknown as Element);
		await act(async () => {
			root.render(
				<I18nProvider>
					<ContextStrategyBar />
				</I18nProvider>,
			);
		});

		expect(container.textContent).toBe("");
		expect(container.querySelector("[aria-hidden='true']")).not.toBeNull();
		expect(getSettings).not.toHaveBeenCalled();
	});

	it("applies a strategy as the three settings that define it, and the row follows", async () => {
		await mount(kimi);
		await openPopover();

		await act(async () => radio("Preserve detail")?.click());

		expect(command.mock.calls).toEqual([
			[
				{
					type: "set_session_compaction",
					sessionId: "s1",
					values: {
						"compaction.methodOrder": ["snapcompact", "shake", "handoff", "soft"],
						"compaction.keepRecentTokens": 40_000,
						"compaction.experimentalContextManagement": false,
					},
				},
			],
		]);
		expect(container.textContent).toContain("Preserve detail");
		expect(container.textContent).toContain("Image archive");
	});

	it("restores Core's Balanced order without rewriting an explicit threshold", async () => {
		values = {
			"compaction.methodOrder": ["remote", "handoff", "shake", "soft"],
			"compaction.thresholdPercent": 20,
		};
		await mount(kimi);
		await openPopover();
		expect(command).not.toHaveBeenCalled();
		expect(radio("Balanced")?.textContent).toContain("Default");
		await act(async () => radio("Balanced")?.click());
		expect(command.mock.calls).toEqual([
			[
				{
					type: "set_session_compaction",
					sessionId: "s1",
					values: {
						"compaction.methodOrder": ["remote", "snapcompact", "handoff", "shake", "soft"],
						"compaction.keepRecentTokens": 20_000,
						"compaction.experimentalContextManagement": false,
					},
				},
			],
		]);
		expect(container.textContent).toContain("Balanced");
		expect(container.textContent).toContain("Image archive");
		expect(container.textContent).toContain("at 52.4k");
	});

	it("disables image-preserving mode when the route cannot send images", async () => {
		await mount({ ...kimi, compat: { stripImageInput: true } });
		await openPopover();
		expect(radio("Preserve detail")?.hasAttribute("disabled")).toBe(true);
		expect(radio("Balanced")?.hasAttribute("disabled")).toBe(false);
		expect(command).not.toHaveBeenCalled();
	});

	it("does not claim server compaction on an unconfigured compatible gateway", async () => {
		values = { "compaction.methodOrder": ["remote", "handoff", "shake", "soft"] };
		await mount({ ...gpt, provider: "gateway" });
		expect(container.textContent).toContain("Handoff");
		expect(container.textContent).not.toContain("Server compaction");
	});

	it("labels a setup that matches no strategy as custom instead of picking one", async () => {
		values = { "compaction.methodOrder": ["handoff"], "compaction.keepRecentTokens": 25_000 };
		await mount(kimi);

		expect(container.textContent).toContain("Custom");
		await openPopover();
		expect(radio("Custom")?.getAttribute("aria-checked")).toBe("true");
		// Custom is a description of the current state, not something to click into.
		expect(command).not.toHaveBeenCalled();
	});

	it("keeps recent history independently of Core's threshold settings", async () => {
		values = { "compaction.thresholdPercent": 10 };
		await mount(kimi);
		await openPopover();
		expect(radio("10%")?.getAttribute("aria-checked")).toBe("true");
		await act(async () => radio("40.0k")?.click());
		expect(command.mock.calls).toEqual([
			[{ type: "set_session_compaction", sessionId: "s1", values: { "compaction.keepRecentTokens": 40_000 } }],
		]);
		expect(container.textContent).toContain("at 26.2k");
	});

	it("says so, rather than naming a method, when nothing can run for the model", async () => {
		values = { "compaction.methodOrder": ["remote"] };
		await mount({ ...kimi, input: ["text"] });
		await openPopover();

		expect(container.textContent).toContain("No runnable method");
		expect(command).not.toHaveBeenCalled();
	});

	it("can select reserve-based Auto without reinterpreting an existing Adaptive threshold", async () => {
		values = { "compaction.thresholdPercent": -2 };
		await mount({ ...kimi, contextWindow: 1_050_000 });
		await openPopover();
		expect(radio("Adaptive")?.getAttribute("aria-checked")).toBe("true");
		expect(container.textContent).toContain("at 210.0k");
		await act(async () => radio("Auto")?.click());
		expect(command.mock.calls).toEqual([
			[{ type: "set_session_compaction", sessionId: "s1", values: { "compaction.thresholdPercent": -1 } }],
		]);
		expect(radio("Auto")?.getAttribute("aria-checked")).toBe("true");
		expect(container.textContent).toContain("at 690.0k");
	});

	it.each([
		{ "compaction.thresholdTokens": 90_000 },
		{ "compaction.modelThresholds": { "openai/*": "f90000" } },
		{ "compaction.modelThresholds": { "openai/*": "22.5%" } },
	])("shows the effective limit and disables percentages when settings take precedence", async settings => {
		values = settings;
		await mount(gpt);
		await openPopover();
		expect(container.textContent).toContain("at 90.0k");
		expect(radio("40%")?.hasAttribute("disabled")).toBe(true);
		expect(radio("20%")?.getAttribute("aria-checked")).toBe("false");
		expect(document.body.textContent).toContain("Change it in All compaction settings");
		expect(command).not.toHaveBeenCalled();
	});

	it("keeps percentages editable when a numeric model rule supplies only the base", async () => {
		values = {
			"compaction.thresholdTokens": 90_000,
			"compaction.modelThresholds": { "openai/*": 200_000 },
			"compaction.thresholdPercent": 20,
		};
		await mount(gpt);
		await openPopover();
		expect(container.textContent).toContain("at 40.0k");
		expect(radio("40%")?.hasAttribute("disabled")).toBe(false);
		await act(async () => radio("40%")?.click());
		expect(command.mock.calls).toEqual([
			[{ type: "set_session_compaction", sessionId: "s1", values: { "compaction.thresholdPercent": 40 } }],
		]);
		expect(radio("40%")?.getAttribute("aria-checked")).toBe("true");
		expect(container.textContent).toContain("at 80.0k");
	});

	it("does not invent a budget for an unknown window", async () => {
		await mount({ ...gpt, contextWindow: undefined });
		await openPopover();
		expect(document.body.textContent).toContain("Window size unknown");
		expect(command).not.toHaveBeenCalled();
	});

	it("names the vendor, capitalised, in the popover's model summary", async () => {
		await mount({ ...kimi, provider: "wisa" });
		await openPopover();

		const summary = document.querySelector("[role='dialog']")?.textContent ?? "";
		expect(summary).toContain("Wisa");
		expect(summary).not.toContain("wisa");
	});

	it("closes on Escape and unmounts after its exit animation", async () => {
		await mount(kimi);
		await openPopover();
		expect(document.querySelector("[role='dialog']")).not.toBeNull();

		await act(async () => {
			document.dispatchEvent(Object.assign(new Event("keydown", { bubbles: true }), { key: "Escape" }));
		});
		await act(async () => {
			await new Promise(resolve => setTimeout(resolve, OVERLAY_EXIT_MS + 20));
		});
		expect(document.querySelector("[role='dialog']")).toBeNull();
	});
});
