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
		expect(row).toContain("at 52.4k");
		expect(command).not.toHaveBeenCalled();
		await openPopover();
		expect(radio("20%")?.getAttribute("aria-checked")).toBe("true");
		expect(radio("Auto")?.getAttribute("aria-checked")).toBe("false");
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

	it("writes a threshold change on its own, without touching the strategy", async () => {
		await mount(kimi);
		await openPopover();

		await act(async () => radio("80%")?.click());

		expect(command.mock.calls).toEqual([
			[{ type: "set_session_compaction", sessionId: "s1", values: { "compaction.thresholdPercent": 80 } }],
		]);
		// 80% of 262,144.
		expect(container.textContent).toContain("at 209.7k");
		expect(radio("80%")?.getAttribute("aria-checked")).toBe("true");
		expect(radio("20%")?.getAttribute("aria-checked")).toBe("false");
	});

	it("recommends 80% for a 32K local session on Auto without changing the setting on read", async () => {
		values = { "compaction.thresholdPercent": -2 };
		await mount({ ...kimi, id: "mimo-v2.6:9b-q4_K_M", provider: "wisa-local", contextWindow: 32_768 });
		expect(container.textContent).toContain("at 16.4k");
		await openPopover();
		expect(document.body.textContent).toContain("choose 80% to leave more room");
		expect(command).not.toHaveBeenCalled();
		await act(async () => radio("80%")?.click());
		expect(container.textContent).toContain("at 26.2k");
		expect(document.body.textContent).not.toContain("choose 80% to leave more room");
	});

	it("says so, rather than naming a method, when nothing can run for the model", async () => {
		values = { "compaction.methodOrder": ["remote"] };
		await mount({ ...kimi, input: ["text"] });
		await openPopover();

		expect(container.textContent).toContain("No runnable method");
		expect(command).not.toHaveBeenCalled();
	});

	it("keeps an existing reserve-only threshold without treating it as the new Auto policy", async () => {
		values = { "compaction.thresholdPercent": -1 };
		await mount(kimi);
		await openPopover();
		expect(radio("Reserve-based")?.getAttribute("aria-checked")).toBe("true");
		expect(radio("Auto")?.getAttribute("aria-checked")).toBe("false");
		expect(container.textContent).toContain("at 222.8k");
		expect(command).not.toHaveBeenCalled();
	});

	it("hides the retired 10% preset without rewriting it and can switch the session to Auto", async () => {
		values = { "compaction.thresholdPercent": 10, "compaction.keepRecentTokens": 40_000 };
		await mount({ ...gpt, contextWindow: 1_000_000 });
		await openPopover();
		expect(container.textContent).toContain("at 100.0k");
		expect(radio("10%")).toBeUndefined();
		expect(command).not.toHaveBeenCalled();
		await act(async () => radio("Auto")?.click());
		expect(command.mock.calls).toEqual([
			[{ type: "set_session_compaction", sessionId: "s1", values: { "compaction.thresholdPercent": -2 } }],
		]);
		expect(container.textContent).toContain("at 200.0k");
		expect(values["compaction.keepRecentTokens"]).toBe(40_000);
		expect(values["compaction.methodOrder"]).toBeUndefined();
	});

	it.each([{ "compaction.thresholdTokens": 90_000 }, { "compaction.modelThresholds": { "openai/*": "f90000" } }])(
		"shows the actual fixed/model limit and does not offer an ineffective percentage preset",
		async settings => {
			values = settings;
			await mount(gpt);
			await openPopover();
			expect(container.textContent).toContain("at 90.0k");
			expect(radio("80%")?.hasAttribute("disabled")).toBe(true);
			expect(document.body.textContent).toContain("fixed token limit or per-model rule");
			expect(command).not.toHaveBeenCalled();
		},
	);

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
