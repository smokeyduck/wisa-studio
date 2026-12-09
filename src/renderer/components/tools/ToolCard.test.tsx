import { parseHTML } from "linkedom";
import type { ReactElement } from "react";
import { act } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AgentMessage } from "../../../shared/rpc-types";
import { I18nProvider } from "../../lib/i18n";
import { useToolsStore } from "../../stores/tools";
import { useUiStore } from "../../stores/ui";
import { ToolCard } from "./ToolCard";

const { document, window, Event, HTMLElement, Element, Node } = parseHTML("<html><body></body></html>");
const globals = globalThis as Record<string, unknown>;
globals.document = document;
globals.window = window;
globals.Event = Event;
globals.HTMLElement = HTMLElement;
globals.Element = Element;
globals.Node = Node;
globals.IS_REACT_ACT_ENVIRONMENT = true;

function call(id: string): AgentMessage {
	return {
		role: "assistant",
		content: [{ type: "toolCall", id, name: "read", arguments: { path: `${id}.ts` } }],
		timestamp: 1_000,
	};
}

async function renderCards(
	ids: string[],
	toolName = "read",
	args?: Record<string, unknown>,
): Promise<{ root: Root; container: HTMLElement }> {
	const container = document.createElement("div");
	document.body.appendChild(container);
	const root = createRoot(container);
	const cards: ReactElement[] = ids.map(id => (
		<ToolCard key={id} toolCallId={id} toolName={toolName} args={args ?? { path: `${id}.ts` }} />
	));
	await act(async () => {
		root.render(<I18nProvider>{cards}</I18nProvider>);
	});
	return { root, container };
}

afterEach(() => {
	useToolsStore.getState().reset();
	useUiStore.setState({ toolsExpandAll: { expanded: false, seq: 0 } });
	vi.restoreAllMocks();
});

describe("ToolCard terminal states", () => {
	it("marks a call that never returned as interrupted instead of running", async () => {
		useToolsStore.getState().hydrateMessages([call("dead")]);
		useUiStore.getState().toggleToolsExpandAll();
		const { root, container } = await renderCards(["dead"]);

		expect(container.innerHTML).toContain('data-tool-status="aborted"');
		expect(container.innerHTML).not.toContain("animate-spin");
		expect(container.innerHTML).toContain("Interrupted");
		// The specialized read renderer would claim "No content" for a result
		// that never arrived.
		expect(container.innerHTML).not.toContain("No content");

		await act(async () => root.unmount());
	});

	it("names a failed step independently of its status icon", async () => {
		useToolsStore.getState().hydrateMessages([
			call("broken"),
			{
				role: "toolResult",
				toolCallId: "broken",
				toolName: "read",
				content: [{ type: "text", text: "ENOENT" }],
				isError: true,
				timestamp: 2_000,
			},
		]);
		const { root, container } = await renderCards(["broken"]);

		expect(container.innerHTML).toContain('data-tool-error="true"');
		expect(container.querySelector(".omp-tool-status")?.textContent).toBe("Failed");

		await act(async () => root.unmount());
	});

	it("closes just the selected step from its only disclosure", async () => {
		useToolsStore.getState().hydrateMessages([call("first"), call("second")]);
		useUiStore.getState().toggleToolsExpandAll();
		const { root, container } = await renderCards(["first", "second"]);
		try {
			const headers = Array.from(container.querySelectorAll<HTMLButtonElement>(".omp-tool-header"));
			expect(headers.map(header => header.getAttribute("aria-expanded"))).toEqual(["true", "true"]);
			expect(container.querySelector(".omp-collapse-button")).toBeNull();
			await act(async () => headers[0]!.click());
			expect(headers.map(header => header.getAttribute("aria-expanded"))).toEqual(["false", "true"]);
		} finally {
			await act(async () => root.unmount());
			container.remove();
		}
	});

	it("uses a bash description as the step title and keeps the command in the opened body", async () => {
		const args = { description: "Check the build", command: "bun run build" };
		const { root, container } = await renderCards(["build"], "bash", args);
		try {
			const header = container.querySelector<HTMLButtonElement>(".omp-tool-header")!;
			expect(header.textContent).toContain(args.description);
			expect(header.textContent).not.toContain(args.command);
			expect(container.querySelector(".omp-tool-body")).toBeNull();
			await act(async () => header.click());
			expect(container.querySelector(".omp-tool-body")?.textContent).toContain(args.command);
		} finally {
			await act(async () => root.unmount());
			container.remove();
		}
	});

	it("shows the Eval title from tool events and its zero cell duration", async () => {
		const args = { title: "Read the saved report", code: "print(report)", language: "js" };
		useToolsStore.getState().hydrateMessages([
			{
				role: "assistant",
				timestamp: 1_000,
				content: [{ type: "toolCall", id: "eval-1", name: "eval", arguments: args }],
			},
			{
				role: "toolResult",
				toolCallId: "eval-1",
				toolName: "eval",
				content: [{ type: "text", text: "Report was not found" }],
				details: { cells: [{ index: 0, durationMs: 0, status: "error" }] },
				isError: true,
				timestamp: 26_100,
			},
		]);
		const { root, container } = await renderCards(["eval-1"], "eval", { code: args.code });
		try {
			const header = container.querySelector<HTMLButtonElement>(".omp-tool-header")!;
			expect(header.querySelector(".omp-tool-duration")?.textContent).toBe("0ms");
			expect(header.querySelector(".omp-tool-status")?.textContent).toBe("Failed");
			expect(header.textContent).toContain(args.title);
			expect(container.textContent).not.toContain(args.code);
			await act(async () => header.click());
			expect(container.querySelector(".omp-tool-body")?.textContent).toContain("Report was not found");
		} finally {
			await act(async () => root.unmount());
			container.remove();
		}
	});

	it("shares a single clock between live cards and keeps none for finished ones", async () => {
		useToolsStore.getState().hydrateMessages([call("dead")]);
		useToolsStore.getState().applyEvents([
			{ type: "tool_execution_start", toolCallId: "live-a", toolName: "read", args: {} },
			{ type: "tool_execution_start", toolCallId: "live-b", toolName: "read", args: {} },
		]);
		const ticker = vi.spyOn(globalThis, "setInterval");

		const finished = await renderCards(["dead"]);
		expect(ticker).not.toHaveBeenCalled();
		await act(async () => finished.root.unmount());

		const oneLive = await renderCards(["live-a"]);
		expect(ticker).toHaveBeenCalledTimes(1);

		const twoLive = await renderCards(["live-a", "live-b"]);
		expect(twoLive.container.innerHTML.match(/animate-spin/g)).toHaveLength(2);
		expect(ticker).toHaveBeenCalledTimes(1);

		await act(async () => {
			oneLive.root.unmount();
			twoLive.root.unmount();
		});
		// Every subscriber released it, so the next live card starts a fresh one.
		const relive = await renderCards(["live-a"]);
		expect(ticker).toHaveBeenCalledTimes(2);
		await act(async () => relive.root.unmount());
		ticker.mockRestore();
	});
});
