import { parseHTML } from "linkedom";
import { act, type ReactNode, useState } from "react";
import type { Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { OVERLAY_EXIT_MS } from "../../hooks/use-overlay-presence";
import { I18nProvider } from "../../lib/i18n";
import { type ToolEntry, useToolsStore } from "../../stores/tools";

const { document, window, Event, HTMLElement, Node } = parseHTML("<html><body></body></html>");
Object.assign(globalThis as Record<string, unknown>, {
	document,
	window,
	Event,
	HTMLElement,
	Node,
	IS_REACT_ACT_ENVIRONMENT: true,
});

const { createRoot } = await import("react-dom/client");
const { ExecutionGroup } = await import("./ExecutionGroup");
const { ToolCard } = await import("../tools/ToolCard");

let container: HTMLElement;
let root: Root;

function toolEntry(status: ToolEntry["status"], isError = false): ToolEntry {
	return {
		toolName: "bash",
		args: {},
		status,
		partialResult: null,
		streamingArgs: "",
		result: null,
		isError,
		startTime: 1,
		endTime: status === "running" ? null : 2,
	};
}

function StatefulExecutionGroup({
	children,
	failureCount,
	live,
	initiallyExpanded,
	toolCallIds,
}: {
	children: ReactNode;
	failureCount: number;
	live: boolean;
	initiallyExpanded: boolean;
	toolCallIds: string[];
}) {
	const [expanded, setExpanded] = useState(initiallyExpanded);
	return (
		<ExecutionGroup
			expanded={expanded}
			failureCount={failureCount}
			live={live}
			onExpandedChange={setExpanded}
			stepCount={2}
			toolCallIds={toolCallIds}
		>
			{children}
		</ExecutionGroup>
	);
}

async function mount(
	toolCallIds: string[] = [],
	live = false,
	children: ReactNode = <div data-testid="details">tool details</div>,
	failureCount = 0,
	initiallyExpanded = live,
): Promise<void> {
	container = document.createElement("div") as unknown as HTMLElement;
	document.body.appendChild(container as never);
	root = createRoot(container as unknown as Element);
	await act(async () => {
		root.render(
			<I18nProvider>
				<StatefulExecutionGroup
					failureCount={failureCount}
					initiallyExpanded={initiallyExpanded}
					live={live}
					toolCallIds={toolCallIds}
				>
					{children}
				</StatefulExecutionGroup>
			</I18nProvider>,
		);
	});
}

afterEach(async () => {
	await act(async () => root?.unmount());
	container?.remove();
	useToolsStore.getState().reset();
});

describe("ExecutionGroup", () => {
	it("keeps completed work to one summary line until requested", async () => {
		await mount();
		expect(container.textContent).toContain("2 steps complete");
		expect(container.querySelector('[data-testid="details"]')).toBeNull();

		await act(async () => {
			(container.querySelector("button") as unknown as { click: () => void }).click();
		});
		expect(container.querySelector('[data-testid="details"]')).not.toBeNull();
	});

	it("keeps failed work compact while preserving its error summary and details", async () => {
		useToolsStore.setState({
			activeTools: new Map([["tool-1", toolEntry("error", true)]]),
		});
		await mount(["tool-1"]);

		expect(container.textContent).toContain("1 failed - 2 steps");
		expect(container.querySelector('[data-testid="details"]')).toBeNull();

		await act(async () => {
			(container.querySelector("button") as unknown as { click: () => void }).click();
		});
		expect(container.querySelector('[data-testid="details"]')).not.toBeNull();
	});

	it("includes failed completion events in the existing group status", async () => {
		await mount([], false, undefined, 1);
		expect(container.textContent).toContain("1 failed - 2 steps");
		expect(container.querySelector('[data-state="failed"]')).not.toBeNull();
	});

	it("keeps active work and an earlier failure visible in the same compact summary", async () => {
		useToolsStore.setState({ activeTools: new Map([["tool-1", toolEntry("running")]]) });
		await mount(["tool-1"], true, undefined, 1);
		expect(container.querySelector('[data-state="running"]')).not.toBeNull();
		expect(container.textContent).toContain("1 running, 1 failed - 2 steps");
	});

	it("shows bounded real activity after manually collapsing live details, without mounting large output", async () => {
		useToolsStore.setState({
			activeTools: new Map([
				["old", { ...toolEntry("running"), args: { command: "bun run check:types" } }],
				["done", { ...toolEntry("done"), toolName: "read", args: { path: "src/App.tsx" } }],
				[
					"broken",
					{
						...toolEntry("error", true),
						args: { command: "bun run build" },
						result: "long output".repeat(10000),
					},
				],
				["new", { ...toolEntry("running"), toolName: "grep", args: { pattern: "transcriptDetail" } }],
			]),
		});
		await mount(["old", "done", "broken", "new"], false, undefined, 0, true);
		expect(container.querySelector(".omp-execution-group-header")?.getAttribute("aria-expanded")).toBe("true");
		await act(async () => container.querySelector<HTMLButtonElement>(".omp-execution-group-header")?.click());
		await act(async () => {
			const { promise, resolve } = Promise.withResolvers<void>();
			setTimeout(resolve, OVERLAY_EXIT_MS + 40);
			await promise;
		});
		const preview = container.querySelector(".omp-execution-preview");
		expect(preview?.querySelectorAll("li")).toHaveLength(3);
		expect(preview?.textContent).toContain("bun run check:types");
		expect(preview?.textContent).toContain("bun run build");
		expect(preview?.textContent).toContain("transcriptDetail");
		expect(preview?.textContent).not.toContain("src/App.tsx");
		expect(preview?.textContent).not.toContain("long output");
		expect(preview?.querySelector('[data-status="failed"]')?.textContent).toContain("Failed");
		expect(container.querySelector('[data-testid="details"]')).toBeNull();
		await act(async () => preview?.querySelector<HTMLButtonElement>("button")?.click());
		expect(container.querySelector('[data-testid="details"]')).not.toBeNull();
		expect(container.querySelector(".omp-execution-preview")).toBeNull();
	});

	it("never reports an interrupted tool as completed and keeps its target visible", async () => {
		useToolsStore.setState({
			activeTools: new Map([["stopped", { ...toolEntry("aborted"), args: { command: "long-running-check" } }]]),
		});
		await mount(["stopped"]);
		expect(container.querySelector('[data-state="interrupted"]')).not.toBeNull();
		expect(container.querySelector('[role="status"]')?.textContent).toContain("1 interrupted");
		expect(container.textContent).not.toContain("complete");
		expect(container.querySelector('[data-status="interrupted"]')?.textContent).toContain("long-running-check");
	});

	it("keeps the reader's disclosure choice when individual tool statuses change", async () => {
		useToolsStore.setState({ activeTools: new Map([["tool-1", toolEntry("running")]]) });
		await mount(["tool-1"], false, undefined, 0, true);
		const header = () => container.querySelector<HTMLButtonElement>(".omp-execution-group-header")!;
		expect(header().getAttribute("aria-expanded")).toBe("true");
		expect(container.querySelector('[data-testid="details"]')).not.toBeNull();

		await act(async () => header().click());
		expect(header().getAttribute("aria-expanded")).toBe("false");
		await act(async () => {
			useToolsStore.setState({
				activeTools: new Map([["tool-1", { ...toolEntry("running"), args: { command: "updated command" } }]]),
			});
		});
		expect(header().getAttribute("aria-expanded")).toBe("false");
		await act(async () => header().click());
		expect(header().getAttribute("aria-expanded")).toBe("true");

		await act(async () => {
			useToolsStore.setState({ activeTools: new Map([["tool-1", toolEntry("done")]]) });
		});
		expect(header().getAttribute("aria-expanded")).toBe("true");
		expect(container.querySelector('[role="status"]')?.textContent).toContain("complete");
	});

	it.each(["error", "aborted"] as const)("reports %s without taking over the disclosure", async status => {
		useToolsStore.setState({ activeTools: new Map([["tool-1", toolEntry("running")]]) });
		await mount(["tool-1"], false, undefined, 0, true);
		expect(container.querySelector(".omp-execution-group-header")?.getAttribute("aria-expanded")).toBe("true");
		await act(async () => {
			useToolsStore.setState({ activeTools: new Map([["tool-1", toolEntry(status, status === "error")]]) });
		});
		expect(container.querySelector(".omp-execution-group-header")?.getAttribute("aria-expanded")).toBe("true");
		expect(container.querySelector(`[data-state="${status === "error" ? "failed" : "interrupted"}"]`)).not.toBeNull();
	});

	it("keeps one animated status for a live group while running child steps remain visible", async () => {
		useToolsStore.setState({
			activeTools: new Map([
				["tool-1", toolEntry("running")],
				["tool-2", toolEntry("running")],
			]),
		});
		await mount(
			["tool-1", "tool-2"],
			true,
			<>
				<ToolCard toolCallId="tool-1" toolName="edit" args={{}} runningIndicator="dot" />
				<ToolCard toolCallId="tool-2" toolName="bash" args={{ command: "bun check" }} runningIndicator="dot" />
			</>,
		);
		await act(async () => {
			for (const button of container.querySelectorAll(".omp-tool-header")) {
				(button as unknown as { click: () => void }).click();
			}
		});

		expect(container.querySelectorAll(".animate-spin, .animate-pulse, .omp-working-dot")).toHaveLength(1);
		expect(container.querySelectorAll(".omp-tool-status-icon")).toHaveLength(2);
		expect(container.querySelector('[role="status"]')?.textContent).toContain("2 running");
	});
});
