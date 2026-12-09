import { parseHTML } from "linkedom";
import { act, type ReactNode, useState } from "react";
import type { Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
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
			liveStartedAt={10_000}
			startedAt={1}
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
	vi.useRealTimers();
});

describe("ExecutionGroup", () => {
	it("keeps completed work to one summary line until requested", async () => {
		await mount();
		expect(container.querySelector('[role="status"]')?.textContent).toBe("Worked");
		expect(container.querySelector('[data-testid="details"]')).toBeNull();

		await act(async () => {
			(container.querySelector("button") as unknown as { click: () => void }).click();
		});
		expect(container.querySelector('[data-testid="details"]')).not.toBeNull();
	});

	it("shows the localized name for a live tool without exposing its command", async () => {
		const activeTools = new Map<string, ToolEntry>([
			["shell", { ...toolEntry("running"), args: { command: "bun run check:types" } }],
			["read", { ...toolEntry("done"), toolName: "read", args: { path: "src/App.tsx" } }],
			["write", { ...toolEntry("error", true), toolName: "write", args: { path: "src/index.ts" } }],
			["plugin", { ...toolEntry("done"), toolName: "mcp__notes__lookup" }],
		]);
		useToolsStore.setState({ activeTools });
		Object.assign(window, { omp: { initialLanguagePreference: "vi" } });
		try {
			await mount(
				[...activeTools.keys()],
				true,
				[...activeTools].map(([id, { toolName, args }]) => (
					<ToolCard key={id} toolCallId={id} toolName={toolName} args={args} />
				)),
				0,
				false,
			);
			const header = container.querySelector<HTMLButtonElement>(".omp-execution-group-header");
			expect(header?.querySelector('[role="status"]')?.textContent).toBe("Đang thực hiện");
			expect(header?.querySelector(".omp-execution-group-description")?.textContent).toBe("Chạy lệnh");
			expect(header?.textContent).not.toContain("bun run check:types");
			await act(async () => header?.click());
			expect([...container.querySelectorAll(".omp-tool-name")].map(node => node.textContent)).toEqual([
				"Chạy lệnh",
				"Đọc",
				"Ghi tệp",
				"mcp__notes__lookup",
			]);
		} finally {
			Reflect.deleteProperty(window, "omp");
		}
	});

	it.each([
		["read", { path: "src/App.tsx", description: "Inspect source" }, "Đọc src/App.tsx"],
		["write", { file_path: "poster.svg", content: "private SVG body" }, "Ghi tệp poster.svg"],
		[
			"grep",
			{ pattern: "  transcriptDetail\n", replacement: "private replacement" },
			"Tìm trong nội dung transcriptDetail",
		],
	] as const)(
		"reports a collapsed %s target in Vietnamese without showing the payload",
		async (toolName, args, label) => {
			useToolsStore.setState({ activeTools: new Map([["direct", { ...toolEntry("running"), toolName, args }]]) });
			Object.assign(window, { omp: { initialLanguagePreference: "vi" } });
			try {
				await mount(["direct"], true, undefined, 0, false);
				const header = container.querySelector<HTMLButtonElement>(".omp-execution-group-header");
				expect(header?.querySelector(".omp-execution-group-description")?.textContent).toBe(label);
				expect(header?.getAttribute("aria-label")).toContain(`Đang thực hiện > ${label}`);
				expect(header?.textContent).not.toContain("private");
			} finally {
				Reflect.deleteProperty(window, "omp");
			}
		},
	);

	it("keeps failed work compact while preserving its error summary and details", async () => {
		useToolsStore.setState({
			activeTools: new Map([["tool-1", { ...toolEntry("error", true), endTime: 2_001 }]]),
		});
		await mount(["tool-1"]);

		expect(container.querySelector('[role="status"]')?.textContent).toBe("Worked for 2s · 1 failed");
		expect(container.querySelector('[data-testid="details"]')).toBeNull();

		await act(async () => {
			(container.querySelector("button") as unknown as { click: () => void }).click();
		});
		expect(container.querySelector('[data-testid="details"]')).not.toBeNull();
	});

	it("includes failed completion events in the existing group status", async () => {
		await mount([], false, undefined, 1);
		expect(container.querySelector('[role="status"]')?.textContent).toBe("Worked · 1 failed");
		expect(container.querySelector('[data-state="failed"]')).not.toBeNull();
	});

	it("keeps elapsed time and real tool purpose on the only live line without aggregating failures", async () => {
		vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
		vi.setSystemTime(10_000);
		const running = { ...toolEntry("running"), args: { description: "Verify type checks" } };
		const evalStep = { ...toolEntry("running"), toolName: "eval", args: { title: "Read the report" } };
		useToolsStore.setState({
			activeTools: new Map<string, ToolEntry>([
				["tool-1", running],
				["eval", evalStep],
			]),
		});
		await mount(["tool-1", "eval"], true, undefined, 1, false);
		const summary = container.querySelector('[role="status"]');
		const description = container.querySelector(".omp-execution-group-description");
		const elapsed = container.querySelector(".omp-execution-group-elapsed");
		expect(summary?.textContent).toBe("Working");
		expect(description?.textContent).toBe("Read the report");
		expect(elapsed?.textContent).toBe("0s");
		await act(async () => {
			vi.advanceTimersByTime(2_000);
		});
		expect(elapsed?.textContent).toBe("2s");
		await act(async () => {
			useToolsStore.setState({
				activeTools: new Map<string, ToolEntry>([
					["tool-1", running],
					["eval", { ...evalStep, status: "done" }],
				]),
			});
		});
		expect(summary?.textContent).toBe("Working");
		expect(description?.textContent).toBe("Verify type checks");
	});

	it("keeps closed work to one focusable line without mounting large output", async () => {
		useToolsStore.setState({
			activeTools: new Map([
				["old", toolEntry("running")],
				["broken", { ...toolEntry("error", true), result: "long output".repeat(10_000) }],
			]),
		});
		await mount(["old", "broken"], true, undefined, 0, true);
		expect(container.querySelector(".omp-execution-group-header")?.getAttribute("aria-expanded")).toBe("true");
		await act(async () => container.querySelector<HTMLButtonElement>(".omp-execution-group-header")?.click());
		await act(async () => new Promise(resolve => setTimeout(resolve, OVERLAY_EXIT_MS + 40)));
		expect(container.querySelector('[data-testid="details"]')).toBeNull();
		expect(container.querySelector('[role="status"]')?.textContent).toBe("Working");
		expect(container.querySelectorAll("button")).toHaveLength(1);
		expect(container.textContent).not.toContain("long output");
		await act(async () => container.querySelector<HTMLButtonElement>("button")?.click());
		expect(container.querySelector('[data-testid="details"]')).not.toBeNull();
	});

	it("never reports an interrupted tool as completed", async () => {
		useToolsStore.setState({
			activeTools: new Map([
				["stopped", { ...toolEntry("aborted", true), args: { command: "long-running-check" } }],
			]),
		});
		await mount(["stopped"]);
		expect(container.querySelector('[data-state="interrupted"]')).not.toBeNull();
		expect(container.querySelector('[role="status"]')?.textContent).toBe("Worked · 1 interrupted");
		expect(container.querySelector(".omp-shimmer-text")).toBeNull();
	});

	it("shows observed work time without counting a different phase", async () => {
		useToolsStore.setState({
			activeTools: new Map([
				["this-phase", { ...toolEntry("done"), endTime: 20_001 }],
				["other-phase", { ...toolEntry("done"), endTime: 60_001 }],
			]),
		});
		await mount(["this-phase"]);
		expect(container.querySelector('[role="status"]')?.textContent).toBe("Worked for 20s");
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
		expect(container.querySelector('[role="status"]')?.textContent).toBe("Worked");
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

		expect(container.querySelectorAll(".omp-execution-group-header .omp-shimmer-text")).toHaveLength(1);
		expect(container.querySelectorAll(".animate-spin, .animate-pulse, .omp-working-dot")).toHaveLength(0);
		expect(container.querySelectorAll(".omp-tool-status-icon")).toHaveLength(2);
		expect(container.querySelector('[role="status"]')?.textContent).toBe("Working");
	});
});
