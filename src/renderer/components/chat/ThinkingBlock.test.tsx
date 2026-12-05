import { parseHTML } from "linkedom";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { I18nProvider } from "../../lib/i18n";
import { useMessagesStore } from "../../stores/messages";
import { useModelStore } from "../../stores/model";
import { useSettingsStore } from "../../stores/settings";
import { useUiStore } from "../../stores/ui";
import { ThinkingBlock } from "./ThinkingBlock";

const { document, window, Event, HTMLElement, Element, Node } = parseHTML("<html><body></body></html>");

const globals = globalThis as Record<string, unknown>;
globals.document = document;
globals.window = window;
globals.Event = Event;
globals.HTMLElement = HTMLElement;
globals.Element = Element;
globals.Node = Node;
globals.IS_REACT_ACT_ENVIRONMENT = true;
globals.requestAnimationFrame = (callback: () => void) => setTimeout(callback, 0);

/** Structural stand-in for linkedom nodes, keeping tests decoupled from its types. */
interface TestElement {
	textContent: string | null;
	remove: () => void;
	querySelector: (selector: string) => TestElement | null;
	querySelectorAll: (selector: string) => TestElement[];
}

const HEADLINED_THINKING =
	"**Planning nested repository boundary insertion**\n\n**Clarifying .gitignore and commit boundaries**";

let container: TestElement;
let root: Root;

async function mount(element: ReactElement): Promise<void> {
	container = document.createElement("div") as unknown as TestElement;
	document.body.appendChild(container as never);
	root = createRoot(container as unknown as Element);
	await act(async () => {
		root.render(<I18nProvider>{element}</I18nProvider>);
	});
}

async function mountExpandedThinking(text: string): Promise<void> {
	useUiStore.getState().setThinkingExpanded(true);
	await mount(<ThinkingBlock text={text} />);
}

afterEach(async () => {
	await act(async () => {
		root.unmount();
	});
	container?.remove();
	useSettingsStore.getState().reset();
	useMessagesStore.getState().reset();
	useModelStore.getState().reset();
	useUiStore.getState().setThinkingExpanded(false);
});

describe("ThinkingBlock", () => {
	it("renders reasoning markdown instead of literal syntax (TUI parity)", async () => {
		await mountExpandedThinking(HEADLINED_THINKING);

		const strongs = Array.from(document.querySelectorAll("strong")) as unknown as TestElement[];
		expect(strongs.length).toBe(2);
		expect(strongs[0]?.textContent).toBe("Planning nested repository boundary insertion");
		expect(container.textContent).not.toContain("**Planning");
	});

	it("keeps fenced code as a code block in raw mode", async () => {
		useSettingsStore.setState({ proseOnlyThinking: false });
		await mountExpandedThinking("Plan:\n\n```ts\nconst ok = true;\n```");

		expect(container.querySelector("code.language-typescript")).not.toBeNull();
		expect(container.textContent).toContain("const ok = true;");
	});

	it("elides fenced code to an ellipsis placeholder in prose-only mode", async () => {
		useSettingsStore.setState({ proseOnlyThinking: true });
		await mountExpandedThinking("Plan:\n\n```ts\nconst ok = true;\n```\n\nThen verify.");

		expect(container.textContent).toContain("Then verify.");
		expect(container.querySelector("code.language-ts")).toBeNull();
	});

	it("opens live reasoning, collapses when an answer begins, and can be reopened", async () => {
		const message = { role: "assistant" as const, content: [] };
		useMessagesStore.getState().applyEvents([
			{ type: "message_start", message },
			{
				type: "message_update",
				message,
				assistantMessageEvent: { type: "thinking_delta", contentIndex: 0, delta: HEADLINED_THINKING },
			},
		]);
		await mount(<ThinkingBlock live />);
		const header = document.querySelector<HTMLButtonElement>(".omp-thinking-header")!;
		expect(header.getAttribute("aria-expanded")).toBe("true");
		expect(container.querySelector(".omp-thinking-body")?.textContent).toContain("Planning nested repository");
		await act(async () => {
			useMessagesStore.getState().applyEvents([
				{
					type: "message_update",
					message,
					assistantMessageEvent: { type: "text_delta", contentIndex: 1, delta: "Answer" },
				},
			]);
		});
		expect(header.getAttribute("aria-expanded")).toBe("false");
		expect(header.textContent).toContain("Thought");
		await act(async () => header.click());
		expect(header.getAttribute("aria-expanded")).toBe("true");
		expect(container.querySelector(".omp-thinking-body")?.textContent).toContain("Planning nested repository");
	});

	it("formats live reasoning markdown and keeps the caret on the unfinished text", async () => {
		useMessagesStore.setState({
			streamingThinking: `${HEADLINED_THINKING}\n\n**核对族实例数量`,
			streamingReasoning: true,
		});
		await mount(<ThinkingBlock live />);

		expect(container.querySelectorAll("strong")).toHaveLength(3);
		expect(container.querySelector("strong[data-omp-caret]")?.textContent).toBe("核对族实例数量");
		expect(container.textContent).not.toContain("**");
		expect(container.querySelector(".omp-thinking-pulse")).toBeNull();
	});

	it("uses a decorative library icon for hidden live reasoning and stops when a tool call starts", async () => {
		useSettingsStore.setState({ hideThinkingBlock: true });
		useModelStore.setState({ tokensPerSecond: 39.3 });
		useMessagesStore.setState({ streamingThinking: "Planning", streamingReasoning: true });
		await mount(<ThinkingBlock live />);
		const pulse = container.querySelector(".omp-thinking-block--pulse");
		expect(pulse).not.toBeNull();
		expect(pulse?.querySelector('svg.lucide[aria-hidden="true"]')).not.toBeNull();
		expect(pulse?.textContent).toBe("Thinking…");
		await act(async () => {
			useMessagesStore.getState().applyEvents([
				{
					type: "message_update",
					message: { role: "assistant" },
					assistantMessageEvent: { type: "toolcall_delta", contentIndex: 1, delta: "{" },
				},
			]);
		});
		expect(container.querySelector(".omp-thinking-block--pulse")).toBeNull();
	});

	it("keeps live reasoning collapsed after clicking its footer and receiving more text", async () => {
		useMessagesStore.setState({ streamingThinking: "First phase", streamingReasoning: true });
		await mount(<ThinkingBlock live />);
		const footer = document.querySelector<HTMLButtonElement>(".omp-collapse-button");
		expect(footer?.textContent).toBe("Collapse reasoning");
		await act(async () => footer!.click());
		await act(async () => useMessagesStore.setState({ streamingThinking: "First phase continues" }));
		expect(document.querySelector(".omp-thinking-header")?.getAttribute("aria-expanded")).toBe("false");
	});
});
