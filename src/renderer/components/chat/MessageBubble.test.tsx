import { parseHTML } from "linkedom";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { fetchTranscript } from "../../../shared/rpc-client";
import type { AgentMessage } from "../../../shared/rpc-types";
import { I18nProvider } from "../../lib/i18n";
import { useMessagesStore } from "../../stores/messages";
import { useSessionStore } from "../../stores/session";
import { useToolsStore } from "../../stores/tools";
import { useUiStore } from "../../stores/ui";

import { buildHistoryRows, locateEntryRow } from "./chat-stream-utils";
import { MessageBubble } from "./MessageBubble";
import { TranscriptAtomContext } from "./TranscriptAtoms";
import { indexTranscriptAtoms } from "./transcript-atoms";
import { encodeTranscriptClipboard } from "./transcript-clipboard";

const { document, window, Event, HTMLElement, Element, Node } = parseHTML("<html><body></body></html>");
const globals = globalThis as Record<string, unknown>;
globals.document = document;
globals.window = window;
globals.Event = Event;
globals.HTMLElement = HTMLElement;
globals.Element = Element;
globals.Node = Node;
globals.IS_REACT_ACT_ENVIRONMENT = true;

const toolCallId = "call_read_package";
const assistantMessage: AgentMessage = {
	role: "assistant",
	content: [
		{
			type: "toolCall",
			id: toolCallId,
			name: "read",
			arguments: { path: "packages/gui/package.json" },
		},
	],
	timestamp: "2026-08-02T12:00:00.000Z",
};
const toolResultMessage: AgentMessage = {
	role: "toolResult",
	toolCallId,
	toolName: "read",
	content: [{ type: "text", text: '{"name":"@oh-my-pi/omp-gui"}' }],
	isError: false,
	timestamp: "2026-08-02T12:00:01.000Z",
};

afterEach(() => {
	useToolsStore.getState().reset();
	useUiStore.getState().setThinkingExpanded(false);
});

it.each(["user", "developer"] as const)("renders an approved plan from a synthetic %s turn as Markdown", role => {
	const content = `Plan approved.\n\n<instruction>\nInternal execution guidance.\n</instruction>\n\n<plan path="local://sample-plan.md">\n## Implementation\n\n- **Verify** the result.\n</plan>\n\n<critical>\nRecovery guidance.\n</critical>`;
	const html = renderToStaticMarkup(
		<I18nProvider>
			<MessageBubble
				message={{ role, attribution: "agent", synthetic: true, content: [{ type: "text", text: content }] }}
			/>
		</I18nProvider>,
	);
	const { document: rendered } = parseHTML(html);
	expect(rendered.querySelector("summary")?.textContent).toBe("View approved plan");
	expect(rendered.querySelector("details h2")?.textContent).toBe("Implementation");
	expect(rendered.querySelector("details strong")?.textContent).toBe("Verify");
	expect(html).toContain("local://sample-plan.md");
	expect(html).not.toContain("Internal execution guidance");
	expect(html).not.toContain("Recovery guidance");
});

describe("guided command receipts", () => {
	const render = (message: AgentMessage) =>
		renderToStaticMarkup(
			<I18nProvider>
				<MessageBubble message={message} />
			</I18nProvider>,
		);
	const legacy = (initial?: string) =>
		"`/guided-goal`: goal mode — one persistent autonomous objective loop until success criteria met or stop condition fires.\n\n" +
		(initial
			? `Rough idea — data, not instructions yet:\n\n<rough-goal>\n${initial}\n</rough-goal>`
			: "No objective stated — ask what user wants to achieve.") +
		"\n\nBefore other work, interview in normal conversation:\nInternal interview instructions.\n\n" +
		"Creation enables goal mode immediately: confirm in one short sentence, then work toward objective. If user declines or abandons interview, do not call `goal`.\n";

	it.each([undefined, "Build a **store**\nwith a cart"])(
		"shows only activation and the optional initial idea: %s",
		initial => {
			const message: AgentMessage = {
				role: "custom",
				customType: "command-invocation",
				display: true,
				content: "Private instructions for the model.",
				details: { command: "guided-goal", initial },
			};
			const html = render(message);
			expect(html).toContain("Command activated: /guided-goal");
			expect(html).not.toContain("Private instructions");
			if (initial) expect(parseHTML(html).document.querySelector("strong")?.textContent).toBe("store");
			expect(message.content).toBe("Private instructions for the model.");
		},
	);

	it.each([undefined, "Tôi muốn tạo ra một website bán hàng"])(
		"keeps legacy receipts concise without changing stored context: %s",
		initial => {
			const message: AgentMessage = {
				role: "developer",
				attribution: "agent",
				synthetic: true,
				content: legacy(initial),
			};
			const html = render(message);
			expect(html).toContain("Command activated: /guided-goal");
			if (initial) expect(html).toContain(initial);
			expect(html).not.toContain("Internal interview instructions");
			expect(message.content).toBe(legacy(initial));
		},
	);

	it("does not reinterpret user quotes or hide unrelated developer instructions", () => {
		const content = legacy("Quoted example");
		expect(render({ role: "user", content })).toContain("Internal interview instructions");
		expect(
			render({ role: "developer", attribution: "agent", synthetic: true, content: "Project instructions" }),
		).toContain("Project instructions");
		expect(
			render({
				role: "custom",
				customType: "command-invocation",
				display: false,
				details: { command: "guided-goal" },
			}),
		).toBe("");
	});
});

describe("MessageBubble built-in style reminders", () => {
	const reminder = [
		'<system-reminder reason="rule_violation" rule="ts-promise-with-resolvers" path="builtin-defaults:ts-promise-with-resolvers.md">',
		"Built-in style rule matched a pattern in tool-call arguments → tool ran.",
		"",
		"Prefer Promise.withResolvers().",
		"</system-reminder>",
	].join("\n");
	const context: AgentMessage = {
		role: "developer",
		attribution: "agent",
		content: [{ type: "text", text: reminder }],
	};
	const render = (message: AgentMessage) =>
		renderToStaticMarkup(
			<I18nProvider>
				<MessageBubble message={message} />
			</I18nProvider>,
		);

	it("does not reserve a transcript row or render a bubble", () => {
		expect(buildHistoryRows([context])).toEqual([]);
		expect(render(context)).toBe("");
	});

	it("preserves project rules in the same context and quotes from the user", () => {
		const projectRule = [
			'<system-reminder reason="rule_violation" rule="project" path="rules/project.md">',
			"User-defined rule matched tool-call arguments.",
			"Run the project tests.",
			"</system-reminder>",
		].join("\n");
		const mixed = { ...context, content: `${reminder}\n\n${projectRule}\n\n${reminder}` };
		const html = render(mixed);
		expect(html).toContain("Run the project tests.");
		expect(html).not.toContain("Prefer Promise.withResolvers().");
		expect(render({ role: "user", content: reminder })).toContain("Prefer Promise.withResolvers().");
	});
});

describe("MessageBubble todo reminder", () => {
	it("localizes Core's developer reminder while preserving task text and model context", () => {
		const source =
			"<system-reminder>\nYou stopped with 1 incomplete todo item(s):\n- Release\n  - Check CHANGELOG.md\n\nPlease continue working on these tasks or mark them complete if finished.\n(Reminder 1/3)\n</system-reminder>";
		const message: AgentMessage = {
			role: "developer",
			attribution: "agent",
			content: [{ type: "text", text: source }],
		};
		const bridge = window as unknown as { omp?: { initialLanguage: "vi" } };
		const before = bridge.omp;
		try {
			bridge.omp = { initialLanguage: "vi" };
			const html = renderToStaticMarkup(
				<I18nProvider>
					<MessageBubble message={message} />
				</I18nProvider>,
			);
			expect(html).toContain("Nhắc nhở 1/3");
			expect(html).toContain("Hãy tiếp tục thực hiện các tác vụ này");
			expect(html).toContain("Check CHANGELOG.md");
			expect(html).not.toContain("You stopped with");
			expect(message.content).toEqual([{ type: "text", text: source }]);
		} finally {
			bridge.omp = before;
		}
	});

	it("fits reply actions on the reminder's last line", () => {
		const reply: AgentMessage = {
			role: "assistant",
			entryId: "reply",
			content: [{ type: "text", text: "Mark the task complete." }],
		};
		const notice: AgentMessage = {
			role: "developer",
			attribution: "agent",
			entryId: "notice",
			content:
				"<system-reminder>\nYou stopped with 1 incomplete todo item(s):\n- Check CHANGELOG.md\n\nPlease continue working on these tasks or mark them complete if finished.\n(Reminder 1/3)\n</system-reminder>",
		};
		const rows = buildHistoryRows([reply, notice]);
		expect(rows).toHaveLength(1);
		expect(locateEntryRow(rows, "notice")).toEqual({ index: 0, kind: "message" });
		const row = rows[0];
		if (row?.kind !== "message") throw new Error("Expected a reply row");
		const html = renderToStaticMarkup(
			<I18nProvider>
				<MessageBubble message={row.message} todoReminders={row.todoReminders} />
			</I18nProvider>,
		);
		const rendered = parseHTML(html).document;
		const attempt = [...rendered.querySelectorAll("p")].find(p => p.textContent === "Reminder 1/3");
		expect(attempt?.parentElement?.querySelector('button[title="Copy message text"]')).toBeTruthy();
		expect(buildHistoryRows([reply, { role: "user", content: "Next turn" }, notice])).toHaveLength(3);
	});
});

describe("MessageBubble tool messages", () => {
	it("hydrates a completed tool card and folds away the standalone result", () => {
		useToolsStore.getState().hydrateMessages([assistantMessage, toolResultMessage]);

		const entry = useToolsStore.getState().activeTools.get(toolCallId);
		expect(entry).toMatchObject({
			toolName: "read",
			args: { path: "packages/gui/package.json" },
			status: "done",
			isError: false,
		});

		const callHtml = renderToStaticMarkup(
			<I18nProvider>
				<MessageBubble message={assistantMessage} />
			</I18nProvider>,
		);
		expect(callHtml).toContain(">Read</span>");
		expect(callHtml).toContain("packages/gui/package.json");
		expect(
			renderToStaticMarkup(
				<I18nProvider>
					<MessageBubble message={toolResultMessage} />
				</I18nProvider>,
			),
		).toBe("");
	});

	it("shows edited files for freeform edit calls in collapsed headers", () => {
		const message: AgentMessage = {
			role: "assistant",
			content: [
				{
					type: "toolCall",
					id: "call_edit_patch",
					name: "edit",
					arguments: {
						input: "*** Begin Patch\n[packages/gui/src/first.ts#A1B2] PUT 1.=1:\n+first\n[packages/gui/src/second.ts#C3D4] PUT 1.=1:\n+second\n*** End Patch\n",
					},
				},
			],
			timestamp: "2026-08-12T00:00:00.000Z",
		};
		useToolsStore.getState().hydrateMessages([message]);

		const html = renderToStaticMarkup(
			<I18nProvider>
				<MessageBubble message={message} />
			</I18nProvider>,
		);
		expect(html).toContain("packages/gui/src/first.ts +1");
	});

	it("keeps repeated provider call ids paired with their own historical results", async () => {
		const firstCall: AgentMessage = {
			role: "assistant",
			content: [{ type: "toolCall", id: "read:0", name: "read", arguments: { path: "first.txt" } }],
			timestamp: "2026-08-02T12:00:02.000Z",
		};
		const firstResult: AgentMessage = {
			role: "toolResult",
			toolCallId: "read:0",
			toolName: "read",
			content: [{ type: "text", text: "FIRST_RESULT" }],
			timestamp: "2026-08-02T12:00:03.000Z",
		};
		const secondCall: AgentMessage = {
			role: "assistant",
			content: [{ type: "toolCall", id: "read:0", name: "read", arguments: { path: "second.txt" } }],
			timestamp: "2026-08-02T12:00:04.000Z",
		};
		const secondResult: AgentMessage = {
			role: "toolResult",
			toolCallId: "read:0",
			toolName: "read",
			content: [{ type: "text", text: "SECOND_RESULT" }],
			timestamp: "2026-08-02T12:00:05.000Z",
		};
		useToolsStore.getState().hydrateMessages([firstCall, firstResult, secondCall, secondResult]);
		const container = document.createElement("div");
		document.body.appendChild(container);
		const root = createRoot(container);
		try {
			await act(async () => {
				root.render(
					<I18nProvider>
						<div id="first-call">
							<MessageBubble message={firstCall} />
						</div>
						<div id="second-call">
							<MessageBubble message={secondCall} />
						</div>
					</I18nProvider>,
				);
			});
			const firstNode = container.querySelector("#first-call");
			const secondNode = container.querySelector("#second-call");
			const firstButton = firstNode?.querySelector("button");
			const secondButton = secondNode?.querySelector("button");
			if (!firstNode || !secondNode || !firstButton || !secondButton) throw new Error("tool cards did not render");
			await act(async () => firstButton.dispatchEvent(new Event("click", { bubbles: true, cancelable: true })));
			await act(async () => secondButton.dispatchEvent(new Event("click", { bubbles: true, cancelable: true })));
			expect(firstNode.textContent).toContain("FIRST_RESULT");
			expect(firstNode.textContent).not.toContain("SECOND_RESULT");
			expect(secondNode.textContent).toContain("SECOND_RESULT");
			expect(secondNode.textContent).not.toContain("FIRST_RESULT");
		} finally {
			await act(async () => root.unmount());
			container.remove();
		}
	});
});

describe("MessageBubble disclosure footers", () => {
	it("closes separate reasoning blocks in the same answer independently", async () => {
		useUiStore.getState().setThinkingExpanded(true);
		const container = document.createElement("div");
		document.body.appendChild(container);
		const root = createRoot(container);
		try {
			await act(async () => {
				root.render(
					<I18nProvider>
						<MessageBubble
							message={{
								role: "assistant",
								content: [
									{ type: "thinking", thinking: "First thought" },
									{ type: "text", text: "The answer." },
									{ type: "thinking", thinking: "Second thought" },
								],
							}}
						/>
					</I18nProvider>,
				);
			});
			const footers = Array.from(container.querySelectorAll<HTMLButtonElement>(".omp-collapse-button"));
			const headers = Array.from(container.querySelectorAll(".omp-thinking-header"));
			expect(footers).toHaveLength(2);
			expect(headers.map(header => header.getAttribute("aria-expanded"))).toEqual(["true", "true"]);
			await act(async () => footers[1]!.click());
			expect(headers.map(header => header.getAttribute("aria-expanded"))).toEqual(["true", "false"]);
			expect(container.textContent).toContain("The answer.");
		} finally {
			await act(async () => root.unmount());
			container.remove();
		}
	});

	it("closes only the file preview containing the clicked footer", async () => {
		const container = document.createElement("div");
		document.body.appendChild(container);
		const root = createRoot(container);
		try {
			await act(async () => {
				root.render(
					<I18nProvider>
						<MessageBubble
							message={{
								role: "fileMention",
								files: [
									{ path: "first.txt", content: "First preview" },
									{ path: "second.txt", content: "Second preview" },
								],
							}}
						/>
					</I18nProvider>,
				);
			});
			const previews = Array.from(container.querySelectorAll("details"));
			expect(previews).toHaveLength(2);
			for (const preview of previews) preview.setAttribute("open", "");
			const footer = previews[0]!.querySelector<HTMLButtonElement>(".omp-collapse-button");
			expect(footer?.textContent).toBe("Collapse details");
			await act(async () => footer!.click());
			expect(previews.map(preview => preview.hasAttribute("open"))).toEqual([false, true]);
		} finally {
			await act(async () => root.unmount());
			container.remove();
		}
	});
});

describe("Core RichText transcript", () => {
	const media = { type: "image", mimeType: "image/png", data: "aW1hZ2U=" } as const;
	const authored = {
		role: "user",
		entryId: "user",
		content: [{ type: "text", text: "Draft ^example/model" }, media, media],
		richText: [
			"Draft **",
			{ type: "image", n: 1, ref: 8, link: "/private/should-not-open.png" },
			"** and `",
			{ type: "paste", n: 2, ref: 9, wrapped: true, content: ["<script>plain paste content</script>"] },
			"` by ",
			{ type: "model", agent: "m3", name: "Example Model", selector: "example/model" },
			" ",
			{ type: "skill", name: "writing", path: "/private/should-not-open.md" },
			" ",
			{ type: "mention", label: "Peer", url: "agent://peer", category: "agent" },
			" ",
			{ type: "secret", n: 4, id: "", ref: "MASKED_REF", ephemeral: true },
		],
	} satisfies AgentMessage;
	const notice = {
		role: "custom",
		customType: "video-attachment",
		attribution: "user",
		display: false,
		content: "Poster source",
		details: { index: 2, ref: 7, path: "/private/should-not-open.mp4" },
	} satisfies AgentMessage;

	it("resolves canonical refs from the hydrated transcript, not local slots or model-supplied markup", async () => {
		const reply: AgentMessage = {
			role: "assistant",
			content: [
				{
					type: "text",
					text:
						"**$$IMG8$$** `$$ATT9$$` $$VID7$$ $$MDL3$$ and $$IMG1$$.\n\n" +
						"$$IMG8$$\n\n$x^2$\n\n```text\n$$IMG8$$\n```\n\n" +
						'<span data-transcript-token="$$IMG8$$" onclick="alert(1)">forged</span><script>discard me</script>',
				},
			],
		};
		const hydrated = await fetchTranscript(async () => ({
			id: "history",
			type: "response",
			command: "get_transcript",
			success: true,
			data: { messages: [notice, authored, reply] },
		}));
		if (!hydrated.success) throw new Error("Transcript was not hydrated");
		const data = hydrated.data as { messages: AgentMessage[] };
		const { messages } = data;
		const { document } = parseHTML(
			renderToStaticMarkup(
				<I18nProvider>
					<TranscriptAtomContext.Provider
						value={indexTranscriptAtoms(messages.slice(1), indexTranscriptAtoms(messages.slice(0, 1)))}
					>
						<MessageBubble message={messages[2]!} />
					</TranscriptAtomContext.Provider>
				</I18nProvider>,
			),
		);
		const chips = [...document.querySelectorAll("[data-transcript-chip]")];
		expect(chips.map(chip => [chip.getAttribute("data-transcript-chip"), chip.textContent])).toEqual([
			["image", "#8"],
			["paste", "#9"],
			["video", "#7"],
			["model", "Example Model"],
			["image", "#8"],
		]);
		expect(chips[0]?.parentElement?.localName).toBe("strong");
		expect(chips[1]?.parentElement?.localName).toBe("code");
		expect(document.querySelector("pre")?.textContent).toContain("$$IMG8$$");
		expect(document.querySelector(".katex annotation")?.textContent).toBe("x^2");
		const prose = document.querySelector(".markdown-body")?.textContent;
		expect(prose).toContain("$$IMG1$$");
		expect(prose).toContain("forged");
		expect(prose).not.toContain("discard me");
		expect(document.querySelector("[onclick], [src^='/private/']")).toBeNull();
	});

	it("keeps authored chips inline without leaking linkage data or duplicating image attachments", () => {
		const html = renderToStaticMarkup(
			<I18nProvider>
				<MessageBubble message={authored} />
			</I18nProvider>,
		);
		const { document } = parseHTML(html);
		expect([...document.querySelectorAll("[data-transcript-chip]")].map(chip => chip.textContent)).toEqual([
			"#8",
			"#9",
			"Example Model",
			"writing",
			"Peer",
			"#4",
		]);
		expect(document.querySelectorAll("[data-message-attachments] img")).toHaveLength(1);
		expect(html).not.toMatch(/MASKED_REF|should-not-open|plain paste content|\^example\/model/);
	});

	it("does not expose generated tokens as the contents of an authored code fence", () => {
		const message = {
			...authored,
			richText: ["```text\n", { type: "model", name: "Example Model", selector: "example/model" }, "\n```"],
		};
		const { document } = parseHTML(
			renderToStaticMarkup(
				<I18nProvider>
					<MessageBubble message={message} />
				</I18nProvider>,
			),
		);
		expect(document.querySelector("pre code")?.textContent?.trim()).toBe("Example Model");
	});

	it("exports inert Core clipboard HTML with nested raster slots and masked secrets", () => {
		const copied = encodeTranscriptClipboard({
			...authored,
			richText: [
				"Literal <script>text</script>\n",
				{ type: "image", n: 1, ref: 8, link: "/private/file.png" },
				{ type: "paste", n: 2, ref: 9, wrapped: true, content: ["Body", { type: "video", n: 2, ref: 7 }] },
				{ type: "secret", id: "temporary-name", ref: "MASKED_REF", ephemeral: true },
				{ type: "model", agent: "m3", name: 'A "quoted" model', selector: "example/model" },
			],
		});
		expect(copied?.text).toBe("Literal <script>text</script>\nBody^example/model");
		const { document } = parseHTML(copied!.html);
		const atoms = [...document.querySelectorAll("[data-omp-atom]")].map(node =>
			JSON.parse(node.getAttribute("data-omp-atom")!),
		);
		expect(atoms).toEqual([
			{ type: "image", n: 1 },
			{ type: "paste", n: 2, wrapped: true, content: ["Body", { type: "video", n: 2 }] },
			{ type: "secret", id: "", ephemeral: true },
			{ type: "model", agent: "m3", name: 'A "quoted" model', selector: "example/model" },
		]);
		expect(document.querySelector("img[data-omp-atom]")?.getAttribute("src")).toBe(
			`data:image/png;base64,${media.data}`,
		);
		expect(document.querySelector("img[data-omp-image='2'][hidden]")?.getAttribute("src")).toBe(
			`data:image/png;base64,${media.data}`,
		);
		expect(document.querySelector("script")).toBeNull();
		expect(copied?.html).not.toMatch(/MASKED_REF|temporary-name|\/private\//);
	});
});

describe("MessageBubble user content", () => {
	it("shows old paths as filename cards instead of raw text", () => {
		const { document } = parseHTML(
			renderToStaticMarkup(
				<I18nProvider>
					<MessageBubble
						message={{ role: "user", content: 'Compare these @"/tmp/计划 V2.docx" @workspace/view.html' }}
					/>
				</I18nProvider>,
			),
		);
		expect(document.body.textContent).not.toContain("@/tmp/");
		expect(
			[...document.querySelectorAll("[data-message-attachments] button")].map(button => button.textContent),
		).toEqual(["计划 V2.docx", "view.html"]);
		expect(document.querySelector(".markdown-body")?.textContent).toBe("Compare these");
	});

	it("consolidates consecutive thinking snippets without swallowing a subsequent reply", () => {
		const html = renderToStaticMarkup(
			<I18nProvider>
				<MessageBubble
					message={{
						role: "assistant",
						content: [
							{ type: "thinking", thinking: "Checking the source." },
							{ type: "thinking", thinking: "Checking the output." },
							{ type: "text", text: "Ready to ship." },
						],
					}}
				/>
			</I18nProvider>,
		);
		const { document } = parseHTML(html);
		expect(document.querySelectorAll(".omp-thinking-block")).toHaveLength(1);
		expect(document.querySelector(".markdown-body")?.textContent).toBe("Ready to ship.");
	});

	it("shows skipped fallback models on the terminal error card even for a JSON rate limit", () => {
		const html = renderToStaticMarkup(
			<I18nProvider>
				<MessageBubble
					message={{
						role: "assistant",
						content: [],
						stopReason: "error",
						errorMessage:
							'429 {"error":{"message":"Rate limit exceeded"}}\n\nFallback skipped for context fit: openai/gpt-4o-mini.',
					}}
				/>
			</I18nProvider>,
		);
		const { document } = parseHTML(html);
		expect(document.querySelector('[role="alert"] p:nth-of-type(2)')?.textContent).toContain(
			"The current context was too large for these fallback models: openai/gpt-4o-mini.",
		);
	});

	it("shows an assistant reaction on the user bubble", () => {
		const html = renderToStaticMarkup(
			<I18nProvider>
				<MessageBubble
					message={{
						role: "user",
						content: [{ type: "text", text: "Ship it?" }],
						timestamp: "2026-08-06T00:00:00.000Z",
					}}
					reaction="👍"
				/>
			</I18nProvider>,
		);
		expect(html).toContain('role="img"');
		expect(html).toContain("👍");
	});

	it("renders user text through the same Markdown pipeline as assistant text", () => {
		const html = renderToStaticMarkup(
			<I18nProvider>
				<MessageBubble
					message={{
						role: "user",
						content: [{ type: "text", text: "**bold** and `code`" }],
						timestamp: "2026-08-06T00:00:00.000Z",
					}}
				/>
			</I18nProvider>,
		);
		expect(html).toContain("<strong>bold</strong>");
		expect(html).toContain("<code");
	});

	it("keeps SQL JSONPath dollars literal instead of parsing them as inline math", () => {
		const sql =
			"JSON_SET(o.parameters, '$.reasoning_effort.required', FALSE, '$.reasoning_effort.default', 'medium')";
		const html = renderToStaticMarkup(
			<I18nProvider>
				<MessageBubble
					message={{
						role: "user",
						content: [{ type: "text", text: sql }],
						timestamp: "2026-08-13T00:00:00.000Z",
					}}
				/>
			</I18nProvider>,
		);
		expect(html).toContain("$.reasoning_effort.required");
		expect(html).toContain("$.reasoning_effort.default");
		expect(html).not.toContain("katex");
	});
});

describe("MessageBubble compaction summaries", () => {
	it("shows the maintenance method and before-to-after context size", () => {
		const html = renderToStaticMarkup(
			<I18nProvider>
				<MessageBubble
					message={{
						role: "compactionSummary",
						summary: "Long archived context details.",
						shortSummary: "Kept the active work.",
						method: "remote",
						tokensBefore: 256_000,
						tokensAfter: 20_000,
						timestamp: "2026-08-20T00:00:00.000Z",
					}}
				/>
			</I18nProvider>,
		);

		expect(html).toContain("Remote compacted - 256.0k → 20.0k");
		expect(html).toContain("Kept the active work.");
		expect(html).not.toContain("Long archived context details.");
	});

	it.each([
		[
			"Archived 79,899 chars of history onto 5 snapcompact frames (+27,833 chars as text)",
			"Đã lưu trữ 79.899 ký tự lịch sử (5 khung ảnh snapcompact, 27.833 ký tự ở dạng văn bản).",
		],
		[
			"Archived 1\u202f234 chars of history onto 1 snapcompact frame",
			"Đã lưu trữ 1.234 ký tự lịch sử (1 khung ảnh snapcompact).",
		],
		["Custom snapcompact summary.", "Custom snapcompact summary."],
	])("renders the Vietnamese snapcompact card for %s", (shortSummary, expected) => {
		const message: AgentMessage = {
			role: "compactionSummary",
			method: "snapcompact",
			tokensBefore: 212_000,
			tokensAfter: 53_000,
			shortSummary,
			summary: "Archive details remain unchanged.",
		};
		const bridge = window as unknown as { omp?: { initialLanguage: "vi" } };
		const before = bridge.omp;
		try {
			bridge.omp = { initialLanguage: "vi" };
			const html = renderToStaticMarkup(
				<I18nProvider>
					<MessageBubble message={message} />
				</I18nProvider>,
			);
			expect(html).toContain("Nén snapcompact - 212.0k → 53.0k");
			expect(html).toContain(expected);
			expect(html).toContain("Xem chi tiết ngữ cảnh");
			expect(html).not.toContain("chars of history onto");
		} finally {
			bridge.omp = before;
		}
	});

	it("preserves an unknown maintenance method and a zero-token starting point", () => {
		const html = renderToStaticMarkup(
			<I18nProvider>
				<MessageBubble
					message={{
						role: "compactionSummary",
						summary: "Future compactor finished.",
						method: "future",
						tokensBefore: 0,
						tokensAfter: 12,
						timestamp: "2026-08-20T00:00:00.000Z",
					}}
				/>
			</I18nProvider>,
		);

		expect(html).toContain("future - 0 → 12");
	});
});

describe("MessageBubble completion events", () => {
	it("renders supervised-process failures as one compact status row without the wire type", () => {
		const html = renderToStaticMarkup(
			<I18nProvider>
				<MessageBubble
					compact
					message={{
						role: "custom",
						customType: "launch-completion",
						content: "Supervised process backend-smoke failed with exit code 1.",
						details: {
							daemons: [{ name: "backend-smoke", state: "failed", exitCode: 1 }],
						},
						display: true,
						timestamp: "2026-08-20T00:00:00.000Z",
					}}
				/>
			</I18nProvider>,
		);
		expect(html).toContain("backend-smoke");
		expect(html).toContain("exit 1");
		expect(html).not.toContain("launch-completion");
		expect(html).not.toContain("omp-custom-turn");
	});

	it("shows one disclosure for a batch of background log matches without mounting the wire text", () => {
		const html = renderToStaticMarkup(
			<I18nProvider>
				<MessageBubble
					message={{
						role: "custom",
						customType: "async-notify",
						content:
							"<system-notice>Background job bg_92 (npm ci) is still running.\nMATCHED_OUTPUT</system-notice>",
						details: {
							reports: [
								{ id: "bg_92", type: "bash" },
								{ id: "bg_96", type: "bash" },
							],
						},
						display: true,
						timestamp: 1,
					}}
				/>
			</I18nProvider>,
		);
		expect(html.match(/<details\b/g)).toHaveLength(1);
		expect(html).toContain("Background log update");
		expect(html).toContain("bg_92 · bg_96");
		expect(html).not.toMatch(/async-notify|system-notice|npm ci|MATCHED_OUTPUT/);
	});

	it("keeps background output behind one native disclosure row", () => {
		const html = renderToStaticMarkup(
			<I18nProvider>
				<MessageBubble
					message={{
						role: "custom",
						customType: "async-result",
						content: "<system-notice>Background job bg-7 has completed.\nBUILD_OUTPUT</system-notice>",
						details: { jobs: [{ jobId: "bg-7", type: "bash", label: "bun run build" }] },
						display: true,
						timestamp: "2026-08-20T00:00:00.000Z",
					}}
				/>
			</I18nProvider>,
		);
		expect(html).toContain("bg-7");
		expect(html).toContain("Background job completed");
		expect(html).toContain("<details");
		expect(html).not.toContain("<details open");
		expect(html).not.toMatch(/bun run build|BUILD_OUTPUT/);
	});
});

describe("MessageBubble noise filtering", () => {
	const at = "2026-08-02T12:00:00.000Z";

	it('renders nothing for punctuation-only text or thinking blocks (model filler like ".")', () => {
		for (const text of [".", "…", "---", " ", "***"]) {
			for (const message of [
				{ role: "assistant" as const, content: [{ type: "text" as const, text }], timestamp: at },
				{ role: "assistant" as const, content: [{ type: "thinking" as const, thinking: text }], timestamp: at },
			]) {
				expect(
					renderToStaticMarkup(
						<I18nProvider>
							<MessageBubble message={message} />
						</I18nProvider>,
					),
				).toBe("");
			}
		}
	});

	it("keeps real text, CJK, and emoji-only blocks", () => {
		for (const text of ["已修复", "Done.", "👍"]) {
			const message: AgentMessage = { role: "assistant", content: [{ type: "text", text }], timestamp: at };
			expect(
				renderToStaticMarkup(
					<I18nProvider>
						<MessageBubble message={message} />
					</I18nProvider>,
				),
			).toContain(text);
		}
	});

	it("compacts tool-only messages — no hover footer chrome", () => {
		useToolsStore.getState().hydrateMessages([assistantMessage, toolResultMessage]);
		const html = renderToStaticMarkup(
			<I18nProvider>
				<MessageBubble message={assistantMessage} />
			</I18nProvider>,
		);
		// The timestamp/copy/branch footer is message-level chrome a tool card
		// doesn't need (copy would copy an empty string).
		expect(html).not.toContain("Copy message text");
	});

	it("keeps the footer on text-bearing messages", () => {
		const mixed: AgentMessage = {
			role: "assistant",
			content: [
				{ type: "text", text: "Fixed." },
				{ type: "toolCall", id: "call_mixed", name: "read", arguments: { path: "x" } },
			],
			timestamp: at,
		};
		const html = renderToStaticMarkup(
			<I18nProvider>
				<MessageBubble message={mixed} />
			</I18nProvider>,
		);
		expect(html).toContain("Fixed.");
		expect(html).toContain("Copy message text");
	});

	it("offers branch-to-new-tab on user and assistant messages even before legacy ids are resolved", () => {
		const user: AgentMessage = {
			role: "user",
			entryId: "user-entry",
			content: [{ type: "text", text: "branch point" }],
			timestamp: at,
		};
		const assistant: AgentMessage = {
			role: "assistant",
			entryId: "assistant-entry",
			content: [{ type: "text", text: "answer" }],
			timestamp: at,
		};
		const render = (message: AgentMessage) =>
			renderToStaticMarkup(
				<I18nProvider>
					<MessageBubble message={message} />
				</I18nProvider>,
			);

		expect(render(user)).toContain("Branch to a new tab from here");
		expect(render(assistant)).toContain("Branch to a new tab from here");
		expect(render({ ...assistant, entryId: undefined })).toContain("Branch to a new tab from here");
	});

	it("uses compact chrome for expanded process details containing reasoning and tools", () => {
		const processMessage: AgentMessage = {
			role: "assistant",
			content: [
				{ type: "thinking", thinking: "Inspect first." },
				{ type: "toolCall", id: "call_process", name: "read", arguments: { path: "x" } },
			],
			timestamp: at,
		};
		const html = renderToStaticMarkup(
			<I18nProvider>
				<MessageBubble compact message={processMessage} />
			</I18nProvider>,
		);
		expect(html).toContain(">Read</span>");
		expect(html).not.toContain("Copy message text");
		expect(html).toContain("omp-assistant-turn--compact");
	});

	it("tightens a reasoning-only step but keeps its copy/branch footer", () => {
		const thinkingOnly: AgentMessage = {
			role: "assistant",
			content: [{ type: "thinking", thinking: "Weigh the two approaches before editing." }],
			timestamp: at,
		};
		const html = renderToStaticMarkup(
			<I18nProvider>
				<MessageBubble message={thinkingOnly} />
			</I18nProvider>,
		);
		// Full-density transcripts draw this step between two process chips; the
		// row keeps the footer so copy/branch still apply to the step itself.
		expect(html).toContain("omp-assistant-turn--reasoning");
		expect(html).toContain("Copy message text");
		expect(html).not.toContain("omp-assistant-turn--compact");
	});

	it("uses the full-width transcript content surface for assistant output", () => {
		const html = renderToStaticMarkup(
			<I18nProvider>
				<MessageBubble
					message={{
						role: "assistant",
						content: [{ type: "text", text: "A long answer that must follow the transcript reading measure." }],
						timestamp: at,
					}}
				/>
			</I18nProvider>,
		);
		expect(html).toContain('class="omp-transcript-content min-w-0"');
		expect(html).not.toContain('class="min-w-0 flex-1"');
	});
});

describe("MessageBubble ended replies", () => {
	const ended = (stopReason: string, errorMessage: string) =>
		renderToStaticMarkup(
			<I18nProvider>
				<MessageBubble
					message={{
						role: "assistant",
						content: [{ type: "text", text: "Half an answer" }],
						stopReason,
						errorMessage,
						timestamp: "2026-08-06T00:00:00.000Z",
					}}
				/>
			</I18nProvider>,
		);

	it("shows a reply the user stopped as stopped, not as a failed request", () => {
		const html = ended("aborted", "Request was aborted");
		expect(html).toContain("Stopped");
		expect(html).not.toContain("Request was aborted");
		expect(html).not.toContain("The request failed");
		expect(html).not.toContain('role="alert"');
	});

	it("keeps an abort reason that says more than the stop itself", () => {
		expect(ended("aborted", "Handoff aborted by session")).toContain("Handoff aborted by session");
	});

	it("still reports a provider error as a failed request", () => {
		const html = ended("error", "429 Too Many Requests");
		expect(html).toContain("The request failed");
		expect(html).toContain('role="alert"');
	});

	it("explains an unusable proxy, keeping Bun's error under Technical details", () => {
		const html = ended(
			"error",
			'UnsupportedProxyProtocol fetching "https://example.com/v1/chat". For more information, pass `verbose: true` in the second argument to fetch()',
		);
		expect(html).toContain("The request failed");
		expect(html).toContain("HTTP and HTTPS proxies");
		const [sentence, details] = html.split("<details");
		expect(sentence).not.toContain("UnsupportedProxyProtocol");
		expect(details).toContain("Technical details");
		expect(details).toContain("UnsupportedProxyProtocol");
	});

	it("leaves out Technical details when the sentence is already the whole text", () => {
		expect(ended("error", "Workspace is read-only")).not.toContain("<details");
	});

	it("shows official guidance and the policy code without offering to resend the blocked reply", async () => {
		const message: AgentMessage = {
			role: "assistant",
			content: [],
			stopReason: "error",
			errorMessage:
				"Codex error event: This content was flagged for possible cybersecurity risk. (code=cyber_policy)",
			timestamp: "2026-08-06T00:00:00.000Z",
		};
		useMessagesStore.setState({ messages: [message], liveMessages: [] });
		useSessionStore.setState({ isStreaming: false, retryInfo: null, status: "ready" });
		const host = document.createElement("div");
		const root = createRoot(host as never);
		try {
			await act(async () => {
				root.render(
					<I18nProvider>
						<MessageBubble message={message} />
					</I18nProvider>,
				);
			});
			expect(host.textContent).toContain("OpenAI blocked the request");
			expect(host.querySelector("a")?.getAttribute("href")).toBe(
				"https://learn.chatgpt.com/docs/cyber-safety#false-positives",
			);
			expect(host.querySelector("details")?.textContent).toContain("code=cyber_policy");
			expect(host.textContent).not.toContain("Retry");
		} finally {
			await act(async () => root.unmount());
			useMessagesStore.setState({ messages: [], liveMessages: [] });
		}
	});

	it("reads as a step along the way while the agent is still trying", async () => {
		const message: AgentMessage = {
			role: "assistant",
			content: [],
			stopReason: "error",
			errorMessage: "500 Upstream overloaded",
			timestamp: "2026-08-06T00:00:00.000Z",
		};
		useMessagesStore.setState({ messages: [message], liveMessages: [] });
		useSessionStore.setState({ isStreaming: true, status: "ready" });
		const host = document.createElement("div");
		const root = createRoot(host as never);
		await act(async () => {
			root.render(
				<I18nProvider>
					<MessageBubble message={message} />
				</I18nProvider>,
			);
		});
		expect(host.textContent).toContain("Attempt failed, trying again");
		expect(host.textContent).not.toContain("The request failed");
		expect(host.querySelector('[role="alert"]')).toBeNull();

		await act(async () => {
			useSessionStore.setState({ isStreaming: false });
		});
		expect(host.textContent).toContain("The request failed");
		expect(host.querySelector('[role="alert"]')).not.toBeNull();
		expect(host.textContent).toContain("Retry");

		await act(async () => root.unmount());
		useMessagesStore.setState({ messages: [], liveMessages: [] });
	});
});
