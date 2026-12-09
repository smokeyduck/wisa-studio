import { parseHTML } from "linkedom";
import { act } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { I18nProvider } from "../../lib/i18n";
import { useToolsStore } from "../../stores/tools";
import { useUiStore } from "../../stores/ui";
import { GenericRenderer } from "./GenericRenderer";
import { getToolRenderer, getToolSummary } from "./index";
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

/** Canonical names from the sidecar's `tools/builtin-names.ts`, plus the
 *  CustomTools the same session registers (`generate_image`, `tts`). */
const BUILTIN_TOOL_NAMES = [
	"read",
	"bash",
	"edit",
	"ast_grep",
	"ast_edit",
	"ask",
	"debug",
	"eval",
	"github",
	"glob",
	"grep",
	"find",
	"lsp",
	"checkpoint",
	"rewind",
	"context_notes",
	"new_context",
	"security_scan",
	"task",
	"hub",
	"wait",
	"todo",
	"web_search",
	"write",
	"memory_edit",
	"retain",
	"recall",
	"reflect",
	"learn",
	"manage_skill",
	"generate_image",
	"tts",
	// Hidden tools are never user-initiated, but a transcript rebuild can carry one.
	"yield",
	"goal",
	"think",
] as const;

/**
 * Tools whose result the key/value view renders faithfully — a sentence, a
 * saved path, or prose it folds one click down. Landing here is a decision, not
 * an oversight: the coverage test below fails for any other canonical name.
 */
const GENERIC_BY_DESIGN = [
	"ask",
	"checkpoint",
	"context_notes",
	"learn",
	"manage_skill",
	"new_context",
	"rewind",
	"security_scan",
	"think",
	"tts",
	"yield",
] as const;

/**
 * Names with nothing to put in a header: `new_context` takes no arguments, and
 * the hidden scratchpad/control tools are surfaced as their own blocks rather
 * than as tool cards.
 */
const NOT_CARDED = ["new_context", "think", "yield"] as const;

/** Arguments each tool actually ships with, so the header test is not vacuous. */
const SAMPLE_ARGS: Record<string, Record<string, unknown>> = {
	ask: { question: "which layout?" },
	ast_edit: { pat: "foo($X)", out: "bar($X)", paths: "src" },
	ast_grep: { pat: "useState(...)" },
	bash: { command: "bun check" },
	checkpoint: { goal: "trace the retry path" },
	context_notes: { text: "notes body" },
	debug: { action: "continue" },
	edit: { edits: [{ path: "src/a.ts", context: "x", patch: "@@ -1 +1 @@" }] },
	eval: { code: "print(1)", language: "python" },
	find: { query: "where retries are counted", path: "packages/coding-agent" },
	generate_image: { subject: "a red fox" },
	github: { action: "pr_view" },
	glob: { pattern: "**/*.ts" },
	goal: { objective: "ship it" },
	grep: { pattern: "toolCommands" },
	hub: { op: "jobs" },
	wait: {},
	learn: { memory: "releases need a clean checkout" },
	lsp: { action: "references", symbol: "buildTool" },
	manage_skill: { action: "update", name: "release" },
	memory_edit: { op: "forget", id: "mem-1" },
	read: { path: "src/app.ts" },
	recall: { query: "release rules" },
	reflect: { query: "how do releases work?" },
	retain: { items: [{ content: "releases need a clean checkout" }] },
	rewind: { report: "the findings" },
	security_scan: { action: "start", plan_id: "p-1" },
	task: { name: "audit" },
	think: { thoughts: "check the wire shape first" },
	todo: { op: "advance", task: "write the card" },
	tts: { text: "hello" },
	web_search: { query: "bun 1.4" },
	write: { path: "src/app.ts", content: "x" },
};

const containers: HTMLElement[] = [];
const roots: Root[] = [];

async function mountCard(toolCallId: string, toolName: string, args: Record<string, unknown>): Promise<void> {
	// Cards read the shared expand-all target on mount, so expand before rendering.
	useUiStore.getState().toggleToolsExpandAll();
	const container = document.createElement("div");
	document.body.appendChild(container);
	containers.push(container);
	const root = createRoot(container);
	roots.push(root);
	await act(async () => {
		root.render(
			<I18nProvider>
				<ToolCard toolCallId={toolCallId} toolName={toolName} args={args} />
			</I18nProvider>,
		);
	});
}

function bodyText(): string {
	return containers.map(container => container.textContent ?? "").join("");
}

/** A `write xd://<tool>` call, as the tools store sees it (pinned-sidecar transport). */
function deviceCall(toolCallId: string, args: Record<string, unknown>, result: unknown): void {
	useToolsStore.getState().applyEvents([
		{ type: "tool_execution_start", toolCallId, toolName: "write", args },
		{ type: "tool_execution_end", toolCallId, toolName: "write", result, isError: false },
	]);
}

/** A `bash` call that dispatched one tool command, as the tools store sees it. */
function commandCall(toolCallId: string, command: string, result: unknown): void {
	const args = { command };
	useToolsStore.getState().applyEvents([
		{ type: "tool_execution_start", toolCallId, toolName: "bash", args },
		{ type: "tool_execution_end", toolCallId, toolName: "bash", result, isError: false },
	]);
}

afterEach(async () => {
	for (const root of roots.splice(0)) await act(async () => root.unmount());
	for (const container of containers.splice(0)) container.remove();
	useToolsStore.getState().reset();
	useUiStore.setState({ toolsExpandAll: { expanded: false, seq: 0 } });
});

describe("tool registry coverage", () => {
	it("gives every canonical tool name a rendering decision", () => {
		const undecided = BUILTIN_TOOL_NAMES.filter(
			name => getToolRenderer(name) === GenericRenderer && !(GENERIC_BY_DESIGN as readonly string[]).includes(name),
		);
		expect(undecided).toEqual([]);
	});

	it("never shows a blank collapsed header for a canonical call", () => {
		const blank = BUILTIN_TOOL_NAMES.filter(
			name =>
				!(NOT_CARDED as readonly string[]).includes(name) &&
				getToolSummary(name, SAMPLE_ARGS[name] ?? {}).trim() === "",
		);
		expect(blank).toEqual([]);
	});

	it("states what a find call looked for, not the directory it scoped to", () => {
		expect(getToolSummary("find", { query: "where retries are counted", path: "packages" })).toBe(
			"where retries are counted",
		);
	});

	it("names a live call in its own header", async () => {
		useToolsStore.getState().applyEvents([
			{
				type: "tool_execution_start",
				toolCallId: "hdr",
				toolName: "find",
				args: { query: "where retries are counted" },
			},
		]);
		await mountCard("hdr", "find", { query: "where retries are counted" });

		// The header belongs to the card: a transcript layer that has to pass it
		// in leaves live cards from ChatStream and ReadGroupCard blank.
		const headers = containers.flatMap(container =>
			[...container.querySelectorAll(".omp-tool-summary")].map(node => node.textContent),
		);
		expect(headers).toEqual(["where retries are counted"]);
	});
});

it("shows the delegated work in task details both before and after settlement", async () => {
	const toolCallId = "delegate";
	const toolName = "task";
	const args = { agent: "task" };
	const worker = {
		id: "retry",
		description: "Scope",
		assignment: "# Target\nsrc/retry.ts\n# Change\nStop retrying on 4xx",
	};
	useToolsStore.getState().applyEvents([
		{ type: "tool_execution_start", toolCallId, toolName, args },
		{
			type: "tool_execution_update",
			toolCallId,
			toolName,
			args,
			partialResult: { details: { progress: [{ ...worker, status: "running" }] } },
		},
	]);
	await mountCard(toolCallId, toolName, args);
	expect(bodyText()).toContain("Stop retrying on 4xx");
	expect(bodyText()).not.toContain("Scope");

	const result = { details: { results: [{ ...worker, exitCode: 0 }] } };
	await act(async () => {
		useToolsStore.getState().applyEvents([{ type: "tool_execution_end", toolCallId, toolName, result }]);
	});
	expect(bodyText()).toContain("Stop retrying on 4xx");
	expect(bodyText()).not.toContain("# Target");
});

describe("tool commands dispatched through bash", () => {
	it("renders the scan outcome instead of a shell run", async () => {
		const command = "security_scan --action start --plan_id p-1";
		commandCall("scan", command, {
			content: [{ type: "text", text: "Security scan scan-9 started as op-3." }],
			details: {
				exitCode: 0,
				toolCommands: [
					{
						tool: "security_scan",
						mode: "execute",
						exitCode: 0,
						args: { action: "start", plan_id: "p-1" },
						inner: { action: "start", operation: { scanId: "scan-9", phase: "reviewing", findingCount: 0 } },
					},
				],
			},
		});
		await mountCard("scan", "bash", { command, description: "Start the scan" });

		expect(bodyText()).toContain("Security scan scan-9 started as op-3.");
		expect(bodyText()).toContain("plan_id");
		// The body retains the exact command source without duplicating the shell result.
		expect(bodyText()).toContain(command);
		expect(bodyText()).not.toContain("$ ");
	});

	it("renders a plan resolution through the resolve card", async () => {
		const command = "resolve 'apply the staged rename'";
		commandCall("res", command, {
			content: [{ type: "text", text: "Applied 3 ops." }],
			details: {
				exitCode: 0,
				toolCommands: [
					{
						tool: "resolve",
						mode: "execute",
						exitCode: 0,
						args: { reason: "apply the staged rename" },
						inner: {
							action: "apply",
							label: "ast_edit: rename the flag",
							sourceToolName: "ast_edit",
							sourceResultDetails: { ops: [{}, {}, {}] },
						},
					},
				],
			},
		});
		await mountCard("res", "bash", { command });

		expect(bodyText()).toContain("Applied");
		expect(bodyText()).toContain("3 ops");
		expect(bodyText()).toContain("rename the flag");
	});

	it("does not claim a verdict for a command that never returned", async () => {
		const args = { command: "grep --pattern dispatchToolCommand" };
		useToolsStore
			.getState()
			.applyEvents([{ type: "tool_execution_start", toolCallId: "live", toolName: "bash", args }]);
		await mountCard("live", "bash", args);

		// GrepRenderer reads a missing result as zero matches.
		expect(bodyText()).not.toContain("No matches");
		expect(bodyText()).toContain("dispatchToolCommand");
	});

	it("keeps a shell run that piped the command on the bash card", async () => {
		const command = "lsp references buildTool | head -20";
		commandCall("pipe", command, {
			content: [{ type: "text", text: "src/app.ts:12" }],
			details: {
				exitCode: 0,
				toolCommands: [{ tool: "lsp", mode: "execute", exitCode: 0, args: { action: "references" }, inner: {} }],
			},
		});
		await mountCard("pipe", "bash", { command });

		expect(bodyText()).toContain(command);
		expect(bodyText()).toContain("src/app.ts:12");
	});

	it("lists every dispatched command under a shell run that bundled them", async () => {
		const command = "grep --pattern dispatch && lsp references buildTool";
		commandCall("multi", command, {
			content: [{ type: "text", text: "grep: 2 matches" }],
			details: {
				exitCode: 0,
				toolCommands: [
					{ tool: "grep", mode: "execute", exitCode: 0, args: { pattern: "dispatch" }, inner: {} },
					{
						tool: "mcp__docs_search",
						mode: "execute",
						exitCode: 2,
						args: { query: "buildTool" },
						inner: { error: "server unavailable" },
					},
				],
			},
		});
		await mountCard("multi", "bash", { command });

		expect(bodyText()).toContain(command);
		expect(bodyText()).toContain("grep");
		// An MCP command reads as `server/tool`, and its exit status is visible.
		expect(bodyText()).toContain("docs/search");
		expect(bodyText()).toContain("server unavailable");
	});

	it("still renders a device write from a pinned sidecar", async () => {
		const args = { path: "xd://security_scan", content: '{"action":"start","plan_id":"p-1"}' };
		deviceCall("scan-old", args, {
			content: [{ type: "text", text: "Security scan scan-9 started as op-3." }],
			details: {
				xdev: {
					tool: "security_scan",
					mode: "execute",
					args: { action: "start", plan_id: "p-1" },
					inner: { action: "start", operation: { scanId: "scan-9", phase: "reviewing", findingCount: 0 } },
				},
			},
		});
		await mountCard("scan-old", "write", args);

		expect(bodyText()).toContain("Security scan scan-9 started as op-3.");
		// The payload is a JSON request, not a file: a line count would be fiction.
		expect(bodyText()).not.toMatch(/\d+ lines?\b/);
	});

	it("keeps a real file write on the write card", async () => {
		const args = { path: "src/app.ts", content: "export const a = 1;" };
		useToolsStore.getState().applyEvents([
			{ type: "tool_execution_start", toolCallId: "file", toolName: "write", args },
			{
				type: "tool_execution_end",
				toolCallId: "file",
				toolName: "write",
				result: {
					content: [{ type: "text", text: "Successfully wrote 21 bytes to src/app.ts" }],
					details: {},
				},
				isError: false,
			},
		]);
		await mountCard("file", "write", args);

		expect(bodyText()).toContain("src/app.ts");
		expect(bodyText()).toContain("1 line");
	});
});

describe("LSP result cards", () => {
	it.each([
		{
			action: "diagnostics",
			output:
				"1 error(s):\n# src/example.ts\n  4:2 [error] Unknown name\n⚠ src/example.ts: tsserver is still indexing (30%); diagnostics may be incomplete, retry once it finishes",
			resultText: "Unknown name",
			note: "tsserver is still indexing (30%); diagnostics may be incomplete",
		},
		{
			action: "references",
			output:
				"1 reference(s)\nsrc/example.ts:4:2\nnote: tsserver indexes /project only and cannot load the checkout /other",
			resultText: "src/example.ts",
			note: "tsserver indexes /project only and cannot load the checkout /other",
		},
	])("keeps the server's caveat visible alongside $action", async ({ action, output, resultText, note }) => {
		const args = { action, file: "src/example.ts" };
		useToolsStore.getState().applyEvents([
			{ type: "tool_execution_start", toolCallId: "lsp-result", toolName: "lsp", args },
			{
				type: "tool_execution_end",
				toolCallId: "lsp-result",
				toolName: "lsp",
				result: { content: [{ type: "text", text: output }], details: { action, success: true } },
				isError: false,
			},
		]);
		await mountCard("lsp-result", "lsp", args);
		expect(bodyText()).toContain(resultText);
		expect(bodyText()).toContain(note);
	});
});

describe("device call headers", () => {
	it("reads as the tool that ran instead of the device url", () => {
		expect(
			getToolSummary("write", { path: "xd://lsp", content: '{"action":"references","symbol":"buildTool"}' }),
		).toBe("lsp - references buildTool");
		// A half-streamed payload decodes to nothing but still names the device.
		expect(getToolSummary("write", { path: "xd://security_scan", content: '{"act' })).toBe("security_scan");
	});
});
