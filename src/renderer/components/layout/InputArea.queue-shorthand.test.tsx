/** InputArea interaction contracts: prompt delivery, drafts, and run controls. */
import { parseHTML } from "linkedom";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, type Mock, vi } from "vitest";
import type { AgentMessage, RpcResponse } from "../../../shared/rpc-types";
import { I18nProvider, translate } from "../../lib/i18n";
import { IS_MAC } from "../../lib/keymap";
import { pasteMarkerText, storePaste } from "../../lib/paste-blobs";
import { useBtwStore } from "../../stores/btw";
import { useComposerStore } from "../../stores/composer";
import { useInputHistoryStore } from "../../stores/input-history";
import { useMessagesStore } from "../../stores/messages";
import { useModelStore } from "../../stores/model";
import { useQueueStore } from "../../stores/queue";
import { useSessionStore } from "../../stores/session";
import {
	SessionRuntimeProvider,
	sessionRuntime,
	setFocusedSessionRuntime,
	withSessionRuntime,
} from "../../stores/session-runtime-context";
import { useSettingsStore } from "../../stores/settings";
import { createTabRuntime, replaceTabRuntime } from "../../stores/tab-runtime";
import { useTabsStore } from "../../stores/tabs";
import { useToastStore } from "../../stores/toast";
import { useUiStore } from "../../stores/ui";
import { InputArea } from "./InputArea";

const { document, window, Event, CustomEvent, HTMLElement, Node } = parseHTML("<html><body></body></html>");
const globals = globalThis as Record<string, unknown>;
globals.document = document;
globals.window = window;
globals.Event = Event;
globals.CustomEvent = CustomEvent;
globals.HTMLElement = HTMLElement;
globals.Node = Node;
globals.IS_REACT_ACT_ENVIRONMENT = true;
globals.requestAnimationFrame = (callback: () => void) => setTimeout(callback, 0);
globals.cancelAnimationFrame = (frame: number) => clearTimeout(frame);

const elementPrototype = HTMLElement.prototype as unknown as Record<string, unknown>;
if (typeof elementPrototype.focus !== "function") elementPrototype.focus = () => {};
if (typeof elementPrototype.scrollIntoView !== "function") elementPrototype.scrollIntoView = () => {};
if (typeof elementPrototype.setPointerCapture !== "function") elementPrototype.setPointerCapture = () => {};
elementPrototype.getBoundingClientRect = () => ({
	bottom: 0,
	height: 0,
	left: 0,
	right: 0,
	top: 0,
	width: 0,
	x: 0,
	y: 0,
	toJSON: () => ({}),
});
Object.defineProperty(window, "innerHeight", { configurable: true, value: 800 });
Object.defineProperty(window, "innerWidth", { configurable: true, value: 1200 });

interface TestElement {
	value: string;
	textContent: string | null;
	remove(): void;
	dispatchEvent(event: object): boolean;
	getAttribute(name: string): string | null;
}

const ok = (data?: unknown) => ({ type: "response" as const, command: "x", success: true as const, data });

let container: TestElement;
let root: Root;
let followUp: Mock;
let steer: Mock;
let prompt: Mock;
let setThinkingLevel: Mock;
let setSetting: Mock;
let setPlanMode: Mock;

async function flush(): Promise<void> {
	await act(async () => {
		const { promise, resolve } = Promise.withResolvers<void>();
		setTimeout(resolve, 0);
		await promise;
	});
}

/** Set a controlled input's value and drive its React onChange contract. */
async function typeInto(element: TestElement, value: string): Promise<void> {
	const descriptor = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), "value");
	if (descriptor?.set) descriptor.set.call(element, value);
	else (element as unknown as { value: string }).value = value;
	const record = element as unknown as Record<string, unknown>;
	const propsKey = Object.getOwnPropertyNames(record).find(key => key.startsWith("__reactProps$"));
	const props = propsKey ? (record[propsKey] as { onChange?: (event: object) => void } | undefined) : undefined;
	if (!props?.onChange) throw new Error("textarea onChange not found");
	await act(async () => props.onChange?.({ target: element, currentTarget: element }));
}

/** The modifier flags that make a send a follow-up on this platform. */
const followUpModifier = { metaKey: IS_MAC, ctrlKey: !IS_MAC };

/** Drive the textarea's React onKeyDown with an Enter press. */
async function pressEnter(
	element: TestElement,
	modifiers: { metaKey?: boolean; ctrlKey?: boolean } = {},
): Promise<void> {
	const record = element as unknown as Record<string, unknown>;
	const propsKey = Object.getOwnPropertyNames(record).find(key => key.startsWith("__reactProps$"));
	const props = propsKey
		? (record[propsKey] as { onKeyDown?: (event: Record<string, unknown>) => void } | undefined)
		: undefined;
	if (!props?.onKeyDown) throw new Error("textarea onKeyDown not found");
	await act(async () =>
		props.onKeyDown?.({
			key: "Enter",
			shiftKey: false,
			ctrlKey: false,
			metaKey: false,
			altKey: false,
			...modifiers,
			nativeEvent: { isComposing: false },
			keyCode: 13,
			preventDefault: () => {},
		}),
	);
}
/** React's props object for a DOM node; used for events LinkeDOM cannot synthesize. */
interface ReactInputHandlers {
	onKeyDown?: (event: unknown) => void;
	onPaste?: (event: unknown) => void;
}
function reactProps(element: TestElement): ReactInputHandlers | undefined {
	const record = element as unknown as Record<string, unknown>;
	const propsKey = Object.getOwnPropertyNames(record).find(key => key.startsWith("__reactProps$"));
	return propsKey ? (record[propsKey] as ReactInputHandlers) : undefined;
}

async function pressShiftTab(element: TestElement): Promise<void> {
	const handler = reactProps(element)?.onKeyDown;
	if (!handler) throw new Error("textarea onKeyDown not found");
	const event = {
		key: "Tab",
		shiftKey: true,
		ctrlKey: false,
		metaKey: false,
		altKey: false,
		defaultPrevented: false,
		nativeEvent: { isComposing: false },
		keyCode: 9,
		preventDefault() {
			this.defaultPrevented = true;
		},
	};
	await act(async () => handler(event));
}

describe("InputArea Shift+Tab contract", () => {
	it.each([false, true])(
		"Shift+Tab toggles plan mode without changing the inspector (open: %s)",
		async panelVisible => {
			await mount();
			useUiStore.setState({ panelTab: "diff", panelVisible });
			await pressShiftTab(findTextarea());
			await flush();
			expect(setPlanMode).toHaveBeenCalledWith(true);
			expect(useUiStore.getState()).toMatchObject({ panelTab: "diff", panelVisible });
			const plan = planControl();
			expect(plan?.textContent).toBe(translate("input.plan.label"));
			await pressShiftTab(findTextarea());
			await flush();
			expect(setPlanMode).toHaveBeenLastCalledWith(false);
			expect(planControl()).toBeNull();
			expect(useUiStore.getState()).toMatchObject({ panelTab: "diff", panelVisible });
		},
	);

	it("disables active Plan from the same control that indicates it is enabled", async () => {
		await mount();
		await pressShiftTab(findTextarea());
		const plan = planControl();
		if (!plan) throw new Error("active Plan control missing");
		await click(plan);
		await flush();
		expect(setPlanMode).toHaveBeenLastCalledWith(false);
		expect(planControl()).toBeNull();
	});

	it("keeps Shift+Tab and its acknowledgement on the composer pane when another pane is focused", async () => {
		await mount(true);
		createTabRuntime("t1");
		await act(async () => {
			useTabsStore.setState({ activeTabId: "t1" });
			setFocusedSessionRuntime("t1");
			useSessionStore.setState({ status: "ready", sessionId: "other-pane" });
		});
		const result = Promise.withResolvers<RpcResponse>();
		const rpc = vi.mocked(window.omp.rpc.commandForTab);
		rpc.mockImplementation(async (_tabId, command) => (command.type === "set_plan_mode" ? result.promise : ok()));
		await pressShiftTab(findTextarea());
		expect(rpc).toHaveBeenCalledWith("t0", { type: "set_plan_mode", enabled: true }, undefined);
		await act(async () => result.resolve(ok({ enabled: true })));
		expect(planControl()?.textContent).toBe(translate("input.plan.label"));
		expect(useSessionStore.getState().planModeEnabled).toBe(false);
	});
});

function planControl(): TestElement | null {
	return document.querySelector(
		`button[aria-label="${translate("input.plan.title")}"][aria-pressed="true"]`,
	) as unknown as TestElement | null;
}

async function click(element: TestElement): Promise<void> {
	await act(async () => {
		element.dispatchEvent(new Event("click", { bubbles: true, cancelable: true }));
	});
}

async function pointerDown(element: TestElement): Promise<void> {
	await act(async () => {
		element.dispatchEvent(new Event("pointerdown", { bubbles: true, cancelable: true }));
	});
}

function buttonWithText(text: string): TestElement | undefined {
	const buttons = Array.from(document.querySelectorAll("button")) as unknown as TestElement[];
	return buttons.find(button => button.textContent?.trim().startsWith(text));
}

async function openMoreMenu(): Promise<void> {
	const more = document.querySelector(
		`button[aria-label="${translate("input.more.label")}"]`,
	) as unknown as TestElement | null;
	if (!more) throw new Error("composer options trigger missing");
	await click(more);
}

async function chooseFromMoreMenu(label: string): Promise<void> {
	await openMoreMenu();
	const items = Array.from(document.querySelectorAll('[role="menuitem"]')) as unknown as TestElement[];
	const item = items.find(candidate => candidate.textContent?.trim().startsWith(label));
	if (!item) throw new Error(`composer option missing: ${label}`);
	await click(item);
}

function setWindowWidth(width: number): void {
	Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
}

function findTextarea(): TestElement {
	const textarea = document.querySelector("textarea") as unknown as TestElement | null;
	if (!textarea) throw new Error("composer textarea not found");
	return textarea;
}

async function mount(withRuntime = false): Promise<void> {
	followUp = vi.fn(async () => ok());
	steer = vi.fn(async () => ok());
	prompt = vi.fn(async () => ok());
	setThinkingLevel = vi.fn(async (level: string) => ok({ thinkingLevel: level, thinkingConfigured: level }));
	setSetting = vi.fn(async (_path: string, value: unknown) => ok({ value, provenance: { layers: ["global"] } }));
	setPlanMode = vi.fn(async (enabled: boolean) => ok({ enabled }));
	(window as unknown as Record<string, unknown>).omp = {
		fs: { list: vi.fn(async () => ({ entries: [] })) },
		events: { onCommandsUpdate: vi.fn(() => () => {}), onConfigUpdate: vi.fn(() => () => {}) },
		prefs: { set: vi.fn(async () => ({})), get: vi.fn(async () => []) },
		rpc: {
			getAvailableCommands: vi.fn(async () => ok({ commands: [] })),
			getSettings: vi.fn(async () => ok({ values: {} })),
			getQueue: vi.fn(async () => ok({ steering: [], followUp: [] })),
			followUp,
			steer,
			prompt,
			abort: vi.fn(async () => ok()),
			setThinkingLevel,
			setSetting,
			setFastMode: vi.fn(async (enabled: boolean) => ok({ enabled, active: enabled })),
			setPlanMode,
		},
	};
	useModelStore.setState({
		thinkingLevel: "high",
		thinkingConfigured: "high",
		availableThinkingSelectors: ["off", "low", "medium", "high", "xhigh", "max"],
	});
	useSessionStore.setState({
		status: "ready",
		isStreaming: true,
		queuedMessageCount: 0,
		cwd: "/tmp",
		sessionId: "s1",
		sessionName: null,
	});
	useTabsStore.setState({
		tabs: [
			{ kind: "agent", id: "t0", cwd: "/tmp", status: "ready", unreadDone: false },
			{ kind: "agent", id: "t1", cwd: "/other", status: "ready", unreadDone: false },
		],
		activeTabId: "t0",
		bundles: new Map(),
	});
	const runtime = withRuntime ? createTabRuntime("t0") : null;
	if (runtime) {
		setFocusedSessionRuntime("t0");
		withSessionRuntime("t0", () =>
			useSessionStore.setState({ status: "ready", sessionId: "before-restart", cwd: "/tmp" }),
		);
		window.omp.rpc.commandForTab = vi.fn(async (_tabId, command) => {
			if (command.type === "prompt") return prompt(command.message, command.images);
			if (command.type === "get_queue") return ok({ steering: [], followUp: [] });
			if (command.type === "get_state")
				return ok({
					sessionId: useSessionStore.getState().sessionId,
					sessionName: null,
					sessionFile: null,
					cwd: "/tmp",
					isStreaming: false,
					isCompacting: false,
					contextUsage: null,
					messageCount: 0,
					queuedMessageCount: 0,
					planModeEnabled: false,
					todoPhases: [],
				});
			return ok({});
		});
	}
	container = document.createElement("div") as unknown as TestElement;
	document.body.appendChild(container as never);
	root = createRoot(container as unknown as Element);
	await act(async () => {
		root.render(
			<I18nProvider>
				{runtime ? (
					<SessionRuntimeProvider runtime={runtime}>
						<InputArea />
					</SessionRuntimeProvider>
				) : (
					<InputArea />
				)}
			</I18nProvider>,
		);
	});
	await flush();
}

afterEach(async () => {
	await act(async () => root.unmount());
	container.remove();
	useSessionStore.getState().reset();
	useMessagesStore.getState().reset();
	useModelStore.getState().reset();
	useComposerStore.getState().reset();
	useBtwStore.getState().reset();
	useInputHistoryStore.setState({ entries: [], navIndex: -1, navDraft: "", navContext: undefined });
	useQueueStore.getState().setFromFrame({ steering: [], followUp: [] });
	useSettingsStore.getState().reset();
	useTabsStore.getState().reset();
	useToastStore.setState({ toasts: [] });
	useUiStore.getState().closeComposerEditor();
	useUiStore.getState().closeFilePreview();
	useUiStore.setState({ keymapOverrides: {}, keymapDisabled: [] });
	setWindowWidth(1200);
	vi.restoreAllMocks();
});

it("replaces the typed secret prefix with a matching ID without submitting the draft", async () => {
	await mount(true);
	vi.useFakeTimers();
	try {
		vi.mocked(window.omp.rpc.commandForTab).mockImplementation(async (_tabId, request) =>
			ok(request.type === "get_secret_mentions" ? { ids: ["other-project", "project-key", "team-project"] } : {}),
		);
		const composer = findTextarea();
		const caret = "Use @s:pro".length;
		Object.assign(composer, { selectionStart: caret, selectionEnd: caret, setSelectionRange: vi.fn() });
		await typeInto(composer, "Use @s:pro");
		await act(async () => vi.advanceTimersByTimeAsync(120));
		expect(document.querySelector('[data-menu-active="true"]')?.textContent).toBe("@s:project-key");
		await pressEnter(composer);
		expect(composer.value).toBe("Use @s:project-key ");
		expect(prompt).not.toHaveBeenCalled();
	} finally {
		vi.useRealTimers();
	}
});

describe("InputArea side-question shortcut", () => {
	it("shows the BTW badge and sends through the originating tab's side-question store", async () => {
		await mount(true);
		const command = vi.mocked(window.omp.rpc.commandForTab);
		command.mockImplementation(async (_tabId, request) => {
			if (request.type === "btw")
				return ok({
					record: {
						id: "topic-1",
						question: request.question,
						answer: "",
						createdAt: 1,
						updatedAt: 1,
						status: "running",
					},
				});
			return ok({});
		});
		await typeInto(findTextarea(), "? Why did this fail?");
		expect(
			document.querySelector(`[title="Ask a side question, or browse this session's side questions"]`)?.textContent,
		).toContain("Side Question");
		await pressEnter(findTextarea());
		await flush();

		expect(command).toHaveBeenCalledWith("t0", { type: "btw", question: "Why did this fail?" }, 120_000);
		expect(useUiStore.getState().panelTab).toBe("btw");
		expect(useComposerStore.getState().draft).toBe("");
		expect(useBtwStore.getState().selectedId).toBe("topic-1");
		expect(prompt).not.toHaveBeenCalled();
		expect(steer).not.toHaveBeenCalled();
		expect(followUp).not.toHaveBeenCalled();
	});

	it("restores a rejected side question and retains attachments", async () => {
		await mount(true);
		const file = { name: "source.ts", mention: "@source.ts" };
		const image = {
			content: { type: "image" as const, data: "abc", mimeType: "image/png" },
			preview: "data:image/png;base64,abc",
		};
		await act(async () => {
			useComposerStore.getState().addFiles([file]);
			useComposerStore.getState().setImages([image]);
		});
		const command = vi.mocked(window.omp.rpc.commandForTab);
		command.mockResolvedValue({ type: "response", command: "btw", success: false, error: "Already running" });
		await typeInto(findTextarea(), "? Check this");
		await pressEnter(findTextarea());
		await flush();

		expect(command).toHaveBeenCalledWith("t0", { type: "btw", question: "Check this @source.ts" }, 120_000);
		expect(useComposerStore.getState().draft).toBe("? Check this");
		expect(useComposerStore.getState().files).toEqual([file]);
		expect(useComposerStore.getState().images).toEqual([image]);
		expect(useComposerStore.getState().sending).toBe(false);
		expect(useInputHistoryStore.getState().entries).toEqual([]);
	});

	it("leaves a bare ? in the composer and preserves queued question text", async () => {
		await mount();
		await typeInto(findTextarea(), "?");
		await pressEnter(findTextarea());
		expect(useComposerStore.getState().draft).toBe("?");
		expect(steer).not.toHaveBeenCalled();

		await typeInto(findTextarea(), "=> ? queued question");
		await pressEnter(findTextarea());
		await flush();
		expect(followUp).toHaveBeenCalledWith("? queued question", []);
	});
});

describe("InputArea queue shorthand submit", () => {
	it("restores an unacknowledged send after process recovery and blocks duplicate submission", async () => {
		await mount(true);
		const file = { name: "drawing 1.dwg", mention: '@"drawing 1.dwg"' };
		await act(async () => useComposerStore.getState().addFiles([file]));
		const pending = Promise.withResolvers<RpcResponse>();
		prompt.mockReturnValueOnce(pending.promise);
		await typeInto(findTextarea(), "preserve in-flight input");
		await pressEnter(findTextarea());
		await flush();
		expect(prompt).toHaveBeenCalledTimes(1);
		expect(prompt).toHaveBeenCalledWith('preserve in-flight input @"drawing 1.dwg"', []);
		await typeInto(findTextarea(), "next draft");
		const recovering = withSessionRuntime("t0", () => useComposerStore.getState());
		expect(recovering.sending).toBe(true);
		// The restart retains the task while the unsaved Core session receives a new id.
		await act(async () => {
			sessionRuntime("t0")!.recovering = true;
			useSessionStore.getState().reset();
			const replacement = replaceTabRuntime("t0");
			setFocusedSessionRuntime("t0");
			useSessionStore.setState({ status: "ready", sessionId: "recovered-session", cwd: "/tmp" });
			replacement.recovering = false;
			root.render(
				<I18nProvider>
					<SessionRuntimeProvider runtime={replacement}>
						<InputArea />
					</SessionRuntimeProvider>
				</I18nProvider>,
			);
		});
		pending.resolve({
			type: "response",
			command: "prompt",
			success: false,
			code: "rpc_delivery_unknown",
			error: "Process restarted before acknowledgement",
		});
		await flush();
		expect(useComposerStore.getState().draft).toBe("preserve in-flight input\nnext draft");
		expect(useComposerStore.getState().files).toEqual([file]);
		expect(useComposerStore.getState().submissionUncertain).toBe(true);
		expect(useComposerStore.getState().sending).toBe(false);
		await pressEnter(findTextarea());
		await flush();
		expect(prompt).toHaveBeenCalledTimes(1);
	});

	it("enables the platform spellcheck and autocorrect pipeline", async () => {
		await mount();
		const textarea = findTextarea();
		const propsKey = Object.getOwnPropertyNames(textarea).find(key => key.startsWith("__reactProps$"));
		const props = propsKey
			? ((textarea as unknown as Record<string, unknown>)[propsKey] as Record<string, unknown>)
			: undefined;
		expect(props?.spellCheck).toBe(true);
		expect(props?.autoCorrect).toBe("on");
		expect(props?.autoCapitalize).toBe("sentences");
	});

	it("routes `-> text` to followUp with the prefix stripped while streaming", async () => {
		await mount();
		await typeInto(findTextarea(), "-> ord alpha");
		await pressEnter(findTextarea());
		await flush();
		await flush();

		expect(followUp).toHaveBeenCalledTimes(1);
		expect(followUp).toHaveBeenCalledWith("ord alpha", []);
		expect(steer).not.toHaveBeenCalled();
		expect(prompt).not.toHaveBeenCalled();
	});

	it("routes `=> text` the same way while streaming", async () => {
		await mount();
		await typeInto(findTextarea(), "=> ship it");
		await pressEnter(findTextarea());
		await flush();
		await flush();

		expect(followUp).toHaveBeenCalledWith("ship it", []);
		expect(steer).not.toHaveBeenCalled();
	});

	it("preserves only the unacknowledged queue remainder and prevents retry after transport loss", async () => {
		await mount();
		followUp.mockResolvedValueOnce(ok()).mockRejectedValueOnce(new Error("transport disconnected"));
		await typeInto(findTextarea(), "=>\n1. accepted\n2. uncertain\n3. unsent");
		await pressEnter(findTextarea());
		await flush();
		await flush();
		expect(followUp).toHaveBeenCalledTimes(2);
		expect(useComposerStore.getState().draft).toBe("=>\n1. uncertain\n2. unsent");
		expect(useComposerStore.getState().submissionUncertain).toBe(true);
		await pressEnter(findTextarea());
		await flush();
		expect(followUp).toHaveBeenCalledTimes(2);
	});

	it("splits an enumerated list into one followUp per item while streaming", async () => {
		await mount();
		await typeInto(findTextarea(), "->\n1. alpha\n2. beta");
		await pressEnter(findTextarea());
		await flush();
		await flush();

		expect(followUp).toHaveBeenCalledTimes(2);
		expect(followUp).toHaveBeenNthCalledWith(1, "alpha", []);
		expect(followUp).toHaveBeenNthCalledWith(2, "beta", undefined);
		expect(steer).not.toHaveBeenCalled();
	});

	it.each(["/sampling temperature 0", "/secrets:add example-value"])(
		"preserves the entire draft without dispatching when it includes %s",
		async command => {
			await mount();
			const draft = `=>\n1. first request\n2. ${command}`;
			await typeInto(findTextarea(), draft);
			await pressEnter(findTextarea());
			await flush();
			expect(useComposerStore.getState().draft).toBe(draft);
			expect(prompt).not.toHaveBeenCalled();
			expect(followUp).not.toHaveBeenCalled();
			expect(steer).not.toHaveBeenCalled();
			expect(useInputHistoryStore.getState().entries).toEqual([]);
		},
	);

	it.each([
		{ code: "compaction_skipped", message: "Already compacted", variant: "warning" },
		{ code: "request_failed", message: "Summarizer unavailable", variant: "error" },
	])("reports $code without sending a chat turn", async ({ code, message, variant }) => {
		await mount();
		window.omp.rpc.compact = async () => ({
			type: "response",
			command: "compact",
			success: false,
			code,
			error: message,
		});
		await typeInto(findTextarea(), "/compact");
		await pressEnter(findTextarea());
		await flush();
		expect(useToastStore.getState().toasts).toContainEqual(expect.objectContaining({ message, variant }));
		expect(prompt).not.toHaveBeenCalled();
		expect(steer).not.toHaveBeenCalled();
	});

	it("starts immediately as a followUp-behavior prompt when idle", async () => {
		await mount();
		await act(async () => useSessionStore.setState({ isStreaming: false }));
		await typeInto(findTextarea(), "-> ord alpha");
		await pressEnter(findTextarea());
		await flush();
		await flush();

		expect(prompt).toHaveBeenCalledWith("ord alpha", [], "followUp");
		expect(followUp).not.toHaveBeenCalled();
		expect(steer).not.toHaveBeenCalled();
	});

	it("still steers a plain (non-shorthand) message while streaming", async () => {
		await mount();
		await typeInto(findTextarea(), "plain guidance");
		await pressEnter(findTextarea());
		await flush();
		await flush();

		expect(steer).toHaveBeenCalledWith("plain guidance", []);
		expect(followUp).not.toHaveBeenCalled();
	});

	it.each([
		{ streaming: false, modifier: {}, lane: "prompt" },
		{ streaming: false, modifier: { ctrlKey: true }, lane: "prompt" },
		{ streaming: true, modifier: {}, lane: "steer" },
		{ streaming: true, modifier: { ctrlKey: true }, lane: "followUp" },
		{ streaming: true, modifier: followUpModifier, lane: "followUp" },
	])(
		"minifies expanded pastes for $lane with streaming=$streaming and $modifier",
		async ({ streaming, modifier, lane }) => {
			await mount();
			await act(async () => useSessionStore.setState({ isStreaming: streaming }));
			const raw = '{\n  "log": "keep  spaces",\n  "id": 9007199254740993\n}';
			const blob = storePaste(raw);
			await typeInto(findTextarea(), pasteMarkerText(blob.id, blob.content));
			await pressEnter(findTextarea(), modifier);
			await flush();
			await flush();
			const target = lane === "prompt" ? prompt : lane === "steer" ? steer : followUp;
			expect(target).toHaveBeenCalledWith('{"log":"keep  spaces","id":9007199254740993}', []);
		},
	);

	it("minifies each shorthand queue item after splitting without modifying literal commands", async () => {
		await mount();
		await typeInto(findTextarea(), '->\n1. { "ok": true }\n2. /custom keep   spaces');
		await pressEnter(findTextarea());
		await flush();
		await flush();
		expect(followUp).toHaveBeenNthCalledWith(1, '{"ok":true}', []);
		expect(followUp).toHaveBeenNthCalledWith(2, "/custom keep   spaces", undefined);
	});

	it("restores the original unminified draft on a rejected send", async () => {
		await mount();
		await act(async () => useSessionStore.setState({ isStreaming: false }));
		prompt.mockResolvedValueOnce({ type: "response", command: "prompt", success: false, error: "Rejected" });
		const raw = '{\n  "keep": true\n}';
		await typeInto(findTextarea(), raw);
		await pressEnter(findTextarea());
		await flush();
		await flush();
		expect(prompt).toHaveBeenCalledWith('{"keep":true}', []);
		expect(useComposerStore.getState().draft).toBe(raw);
	});

	it("renders an idle prompt before its RPC settles and replaces the local echo on delivery", async () => {
		await mount();
		await act(async () => useSessionStore.setState({ isStreaming: false }));
		const deferred = Promise.withResolvers<RpcResponse>();
		prompt.mockReturnValueOnce(deferred.promise);
		await typeInto(findTextarea(), "slow network prompt");

		await pressEnter(findTextarea());
		await flush();

		expect(prompt).toHaveBeenCalledWith("slow network prompt", []);
		expect(useMessagesStore.getState().liveMessages).toMatchObject([
			{
				role: "user",
				content: [{ type: "text", text: "slow network prompt" }],
				optimistic: true,
			},
		]);

		const delivered: AgentMessage = {
			role: "user",
			content: [{ type: "text", text: "slow network prompt" }],
			timestamp: 2,
			entryId: "user-entry",
		};
		await act(async () =>
			useMessagesStore.getState().applyEvents([
				{ type: "message_start", message: delivered },
				{ type: "message_end", message: delivered },
			]),
		);
		expect(useMessagesStore.getState().messages).toEqual([]);
		expect(useMessagesStore.getState().liveMessages).toEqual([
			{ ...delivered, optimistic: true, optimisticDelivered: true, optimisticAfterEntryId: null },
		]);
		expect(useMessagesStore.getState().streamingMessage).toBeNull();
		await act(async () => useMessagesStore.getState().applyEvents([{ type: "agent_end", messages: [delivered] }]));
		expect(useMessagesStore.getState().messages).toEqual([delivered]);
		expect(useMessagesStore.getState().liveMessages).toEqual([]);

		deferred.resolve(ok());
		await flush();
	});

	it("does not dispatch a deferred prompt through a tab selected after Enter", async () => {
		await mount();
		await act(async () => useSessionStore.setState({ isStreaming: false }));
		await typeInto(findTextarea(), "stay in t0");
		vi.useFakeTimers();
		try {
			await pressEnter(findTextarea());
			useTabsStore.setState({ activeTabId: "t1" });
			await act(async () => {
				vi.runOnlyPendingTimers();
				await Promise.resolve();
			});
		} finally {
			vi.useRealTimers();
		}

		expect(prompt).not.toHaveBeenCalled();
	});

	it("does not dispatch or restore a deferred prompt after the tab replaces its session", async () => {
		await mount();
		await act(async () => useSessionStore.setState({ isStreaming: false }));
		await typeInto(findTextarea(), "old session message");
		vi.useFakeTimers();
		try {
			await pressEnter(findTextarea());
			await act(async () => useSessionStore.setState({ sessionId: "s2" }));
			await act(async () => {
				vi.runOnlyPendingTimers();
				await Promise.resolve();
			});
		} finally {
			vi.useRealTimers();
		}

		expect(prompt).not.toHaveBeenCalled();
		expect(useComposerStore.getState().draft).toBe("");
	});

	it("stops a multi-item queue before a later item can cross into another tab", async () => {
		await mount();
		const first = Promise.withResolvers<RpcResponse>();
		followUp.mockReturnValueOnce(first.promise);
		await typeInto(findTextarea(), "->\n1. alpha\n2. beta");
		await pressEnter(findTextarea());
		expect(followUp).toHaveBeenCalledTimes(1);

		useTabsStore.setState({ activeTabId: "t1" });
		first.resolve(ok());
		await flush();
		await flush();

		expect(followUp).toHaveBeenCalledTimes(1);
	});
});

describe("InputArea follow-up send", () => {
	const sendButton = () =>
		document.querySelector("button.omp-send-button:not(.omp-send-button--secondary)") as unknown as TestElement;
	/** Press or release the platform's follow-up modifier anywhere in the window. */
	const holdModifier = async (held: boolean) => {
		await act(async () => {
			window.dispatchEvent(
				Object.assign(new Event(held ? "keydown" : "keyup"), {
					key: IS_MAC ? "Meta" : "Control",
					altKey: false,
					metaKey: IS_MAC && held,
					ctrlKey: !IS_MAC && held,
				}),
			);
		});
	};

	it("queues a follow-up on the platform modifier with Enter or a send click while a turn runs", async () => {
		await mount();
		await typeInto(findTextarea(), "then rerun the suite");
		const keyboardHint = IS_MAC ? "Command + Enter" : "Ctrl + Enter";
		expect(sendButton().getAttribute("title")).toContain(keyboardHint);
		await pressEnter(findTextarea(), followUpModifier);
		await flush();
		await flush();
		expect(followUp).toHaveBeenCalledWith("then rerun the suite", []);

		await typeInto(findTextarea(), "and update the docs");
		await act(async () => {
			sendButton().dispatchEvent(
				Object.assign(new Event("click", { bubbles: true, cancelable: true }), {
					altKey: false,
					...followUpModifier,
				}),
			);
		});
		await flush();
		await flush();
		expect(followUp).toHaveBeenLastCalledWith("and update the docs", []);
		expect(steer).not.toHaveBeenCalled();
	});

	it("previews a follow-up while the modifier is held, until it is released or the window loses focus", async () => {
		await mount();
		await typeInto(findTextarea(), "then rerun the suite");
		expect(document.querySelector("[role='status']")).toBeNull();

		await holdModifier(true);
		expect(document.querySelector("[role='status']")?.textContent).toBe("Follow-up");
		expect(sendButton().getAttribute("aria-label")).toBe("Send as follow-up");

		await holdModifier(false);
		expect(document.querySelector("[role='status']")).toBeNull();
		expect(sendButton().getAttribute("aria-label")).toBe("Send (Enter)");

		// The release of a modifier held while leaving the window never arrives.
		await holdModifier(true);
		await act(async () => {
			window.dispatchEvent(new Event("blur"));
		});
		expect(document.querySelector("[role='status']")).toBeNull();
	});

	it("keeps a split queue preview and the two send actions in one cluster while holding the modifier", async () => {
		setWindowWidth(320);
		await mount();
		await typeInto(findTextarea(), "->\n1. first\n2. second");
		await holdModifier(true);

		const cluster = document.querySelector(".omp-composer-send-cluster");
		const preview = cluster?.querySelector('[role="status"]');
		expect(preview?.getAttribute("aria-label")).toBe(translate("input.queue.split", { count: 2 }));
		expect(document.querySelectorAll(".omp-composer-queue")).toHaveLength(1);
		expect(cluster?.querySelectorAll("button.omp-send-button")).toHaveLength(2);
		expect(sendButton().getAttribute("aria-label")).toBe(translate("input.sendFollowUp"));
	});

	it("shows no follow-up preview while idle, where every send starts a turn", async () => {
		await mount();
		await act(async () => useSessionStore.setState({ isStreaming: false }));
		await typeInto(findTextarea(), "start here");
		expect(sendButton().getAttribute("title")).toBe("Send (Enter) · New line (Shift + Enter)");

		await holdModifier(true);
		expect(document.querySelector("[role='status']")).toBeNull();
	});
});

describe("InputArea prompt history", () => {
	// ↑ recall replays text into the composer, so an entry is a promise that
	// pressing Enter again sends exactly that. Anything the sidecar never
	// accepted must stay out of the list.
	it("records a prompt once the sidecar accepts it", async () => {
		await mount();
		await act(async () => useSessionStore.setState({ isStreaming: false }));
		await typeInto(findTextarea(), "delivered prompt");
		await pressEnter(findTextarea());
		await flush();
		await flush();

		expect(prompt).toHaveBeenCalledWith("delivered prompt", []);
		expect(useInputHistoryStore.getState().entries.map(entry => entry.prompt)).toEqual(["delivered prompt"]);
	});

	it("keeps a refused prompt out of history", async () => {
		await mount();
		await act(async () => useSessionStore.setState({ isStreaming: false }));
		prompt.mockReturnValueOnce(
			Promise.resolve<RpcResponse>({ type: "response", command: "prompt", success: false, error: "busy" }),
		);
		await typeInto(findTextarea(), "refused prompt");
		await pressEnter(findTextarea());
		await flush();
		await flush();

		expect(prompt).toHaveBeenCalledTimes(1);
		expect(useInputHistoryStore.getState().entries).toEqual([]);
	});

	it("keeps a session-switch blocked by a running turn out of history", async () => {
		await mount();
		await typeInto(findTextarea(), "/new");
		await pressEnter(findTextarea());
		await flush();

		expect(prompt).not.toHaveBeenCalled();
		expect(useInputHistoryStore.getState().entries).toEqual([]);
	});

	it("does not record a shorthand whose remaining items were never dispatched", async () => {
		await mount();
		followUp.mockRejectedValueOnce(new Error("transport disconnected"));
		await typeInto(findTextarea(), "=>\n1. alpha\n2. beta");
		await pressEnter(findTextarea());
		await flush();
		await flush();

		expect(followUp).toHaveBeenCalledTimes(1);
		expect(useInputHistoryStore.getState().entries).toEqual([]);
	});

	it("opens history search from the composer's options menu", async () => {
		await mount();
		await chooseFromMoreMenu("History");
		expect(document.querySelector('[role="dialog"][aria-label="History"]')).not.toBeNull();
	});
});

describe("InputArea transcript quote", () => {
	it("inserts a quote at the caret the textarea kept after losing focus (#54)", async () => {
		await mount();
		await typeInto(findTextarea(), "First point.Second point.");
		const setSelectionRange = vi.fn();
		Object.assign(findTextarea(), { setSelectionRange });
		// Selecting the excerpt moved focus to the transcript; the blurred textarea
		// still remembers where the reply was being written.
		Object.defineProperty(findTextarea(), "selectionStart", { configurable: true, value: "First point.".length });
		(document.activeElement as unknown as { blur?: () => void } | null)?.blur?.();
		await act(async () => {
			window.dispatchEvent(new CustomEvent("omp:quote-composer", { detail: { quote: "> quoted", tabId: "t0" } }));
		});
		await flush();
		expect(useComposerStore.getState().draft).toBe("First point.\n\n> quoted\n\nSecond point.");
		const caretAfterQuote = "First point.\n\n> quoted\n\n".length;
		expect(setSelectionRange).toHaveBeenCalledWith(caretAfterQuote, caretAfterQuote);
	});

	it("ignores a quote addressed to another tab", async () => {
		await mount();
		await typeInto(findTextarea(), "draft");
		await act(async () => {
			window.dispatchEvent(new CustomEvent("omp:quote-composer", { detail: { quote: "> other", tabId: "t1" } }));
		});
		expect(useComposerStore.getState().draft).toBe("draft");
	});
});

describe("InputArea draft editor", () => {
	// ⌃G alone was undiscoverable: the full-screen editor had no visible entry
	// point, and both entries must hand it the expanded draft — a marker pasted
	// into the editor would come back as literal "[Paste #1…]" text.

	async function pressCtrlG(): Promise<void> {
		const textarea = findTextarea();
		const propsKey = Object.getOwnPropertyNames(textarea).find(key => key.startsWith("__reactProps$"));
		const props = propsKey
			? ((textarea as unknown as Record<string, unknown>)[propsKey] as {
					onKeyDown?: (event: Record<string, unknown>) => void;
				})
			: undefined;
		if (!props?.onKeyDown) throw new Error("textarea onKeyDown not found");
		await act(async () =>
			props.onKeyDown?.({
				key: "g",
				shiftKey: false,
				ctrlKey: true,
				metaKey: false,
				altKey: false,
				nativeEvent: { isComposing: false },
				preventDefault: () => {},
			}),
		);
	}

	it("opens the editor from the options menu with paste markers resolved", async () => {
		await mount();
		const blob = storePaste("alpha\nbravo");
		await typeInto(findTextarea(), `summary ${pasteMarkerText(blob.id, blob.content)}`);
		await chooseFromMoreMenu(translate("editor.title"));

		expect(useUiStore.getState().composerEditorOpen).toBe(true);
		expect(useUiStore.getState().composerEditorInitial).toBe("summary alpha\nbravo");
	});

	it("advertises the effective editor binding and omits a disabled history binding without hiding either action", async () => {
		useUiStore.setState({ keymapOverrides: { "composer.editor": ["⌃⇧E"] }, keymapDisabled: ["composer.history"] });
		await mount();
		await openMoreMenu();
		const rows = Array.from(document.querySelectorAll('[role="menuitem"]'), item => item.textContent?.trim());
		const editor = rows.find(text => text?.startsWith(translate("editor.title")));
		expect(editor).toContain("Ctrl + Shift + E");
		expect(editor).not.toContain("Ctrl + G");
		expect(rows).toContain(translate("input.history.title"));
	});

	it("opens the same expanded draft from the ⌃G chord", async () => {
		await mount();
		const blob = storePaste("alpha\nbravo");
		await typeInto(findTextarea(), `summary ${pasteMarkerText(blob.id, blob.content)}`);
		await pressCtrlG();

		expect(useUiStore.getState().composerEditorOpen).toBe(true);
		expect(useUiStore.getState().composerEditorInitial).toBe("summary alpha\nbravo");
	});
});

/** An OpenAI-family model: the only kind whose wire carries a service tier. */
const FAST_MODE_MODEL = {
	id: "gpt-6.2-sol",
	provider: "openai",
	api: "openai-responses",
	serviceTiers: ["priority", "ultrafast"],
};

describe("InputArea run settings", () => {
	async function mountCompact(): Promise<void> {
		setWindowWidth(500);
		await mount();
	}

	it("exposes the primary run controls", async () => {
		useModelStore.setState({ model: FAST_MODE_MODEL });
		await mount();

		expect(document.querySelector('[data-tour="thinking"]')?.textContent).toContain(
			translate("input.thinking.name.high"),
		);
		expect(document.querySelector('[data-tour="approvals"]')?.textContent).toContain("Full access");
		expect(buttonWithText(translate("input.modes.label"))).toBeDefined();
	});

	it("keeps the model name accessible and shows its maker rather than the gateway", async () => {
		const name = "A particularly long model display name from a custom provider, with qualifiers and dates";
		const model = { ...FAST_MODE_MODEL, id: "claude-sonnet-5-5", provider: "wisa", name };
		useModelStore.setState({ model });
		await mountCompact();
		const trigger = document.querySelector("[data-model-picker-trigger]");
		expect(trigger?.querySelector(".truncate")?.textContent).toBe(name);
		expect(trigger?.getAttribute("aria-label")).toBe(`${translate("input.model")}: ${name}`);
		expect(trigger?.getAttribute("title")).toContain(`${name} (${model.id})`);
		expect(trigger?.querySelector("svg")?.getAttribute("data-brand")).toBe("anthropic");
	});

	it("turns off requested fast mode from the menu even when the provider has not activated it", async () => {
		useModelStore.setState({ model: FAST_MODE_MODEL, fastModeEnabled: true, fastModeActive: false });
		await mount();

		await chooseFromMoreMenu(translate("input.fast.on"));
		await flush();
		expect(window.omp.rpc.setFastMode).toHaveBeenCalledWith(false);
		await openMoreMenu();
		expect(buttonWithText(translate("input.fast.off"))).toBeDefined();
	});

	it("hides the speed control for a model without a service tier", async () => {
		// An OpenAI-shaped model ID is not a capability declaration from a third-party gateway.
		useModelStore.setState({
			model: { id: "gpt-6.2-sol", provider: "third-party", api: "openai-completions" },
			fastModeEnabled: true,
		});
		await mount();

		await openMoreMenu();
		expect(buttonWithText(translate("input.fast.on"))).toBeUndefined();
		expect(buttonWithText(translate("input.speed.title"))).toBeUndefined();
		expect(document.querySelector('[data-tour="approvals"]')?.textContent).toContain("Full access");
	});

	it("shows the reasoning level in the compact composer and updates it after selection", async () => {
		await mountCompact();
		const thinking = document.querySelector('[data-tour="thinking"]') as unknown as TestElement | null;
		if (!thinking) throw new Error("thinking trigger missing");
		expect(thinking.textContent).toContain(translate("input.thinking.name.high"));
		await click(thinking);

		const range = document.querySelector('input[type="range"]') as unknown as TestElement | null;
		if (!range) throw new Error("reasoning slider missing");
		await pointerDown(range);
		await act(async () => {
			range.value = "5";
			range.dispatchEvent(new Event("input", { bubbles: true }));
			range.dispatchEvent(new Event("pointerup", { bubbles: true }));
		});
		await flush();

		expect(setThinkingLevel).toHaveBeenCalledWith("max");
		expect(useModelStore.getState().thinkingConfigured).toBe("max");
		expect(thinking.textContent).toContain(translate("input.thinking.name.max"));
	});

	it("shows the approval policy in the compact composer and updates it after selection", async () => {
		await mountCompact();
		const approval = document.querySelector('[data-tour="approvals"]') as unknown as TestElement | null;
		if (!approval) throw new Error("approval trigger missing");
		expect(approval.textContent).toContain("Full access");
		await click(approval);

		const ask = buttonWithText("Ask every time");
		if (!ask) throw new Error("approval option missing");
		await pointerDown(ask);
		await click(ask);

		expect(setSetting).toHaveBeenCalledWith("tools.approvalMode", "always-ask");
		expect(useSettingsStore.getState().approvalMode).toBe("always-ask");
		expect(approval.textContent).toContain("Ask every time");
	});

	it("only shows the compact plan toggle while active and lets it turn planning off", async () => {
		await mountCompact();
		expect(buttonWithText("Plan")).toBeUndefined();
		await pressShiftTab(findTextarea());
		await flush();
		const plan = buttonWithText("Plan");
		if (!plan) throw new Error("active plan toggle missing");
		await pointerDown(plan);
		await click(plan);
		await flush();

		expect(setPlanMode).toHaveBeenLastCalledWith(false);
		expect(useSessionStore.getState().planModeEnabled).toBe(false);
		expect(buttonWithText("Plan")).toBeUndefined();
	});

	it("opens session controls directly from the compact composer", async () => {
		await mountCompact();
		const modes = buttonWithText(translate("input.modes.label"));
		if (!modes) throw new Error("session controls trigger missing");
		await click(modes);
		expect(useUiStore.getState().modesOpen).toBe(true);
		expect(document.querySelector("[data-composer-modes-menu]")).toBeNull();
	});
});

describe("InputArea file attachments", () => {
	it("sends both original files when identical names are staged before and after a workspace move", async () => {
		await mount();
		await act(async () => {
			useComposerStore.getState().addFiles([{ name: "notes.md", path: "/tmp/notes.md", mention: "@notes.md" }]);
			useSessionStore.setState({ cwd: "/work/next" });
			useComposerStore
				.getState()
				.addFiles([{ name: "notes.md", path: "/work/next/notes.md", mention: "@notes.md" }]);
		});
		await pressEnter(findTextarea());
		await flush();
		expect(steer).toHaveBeenCalledExactlyOnceWith("@/tmp/notes.md @notes.md", []);
	});

	it("sends a file without text and clears its card after delivery", async () => {
		await mount();
		const file = { name: "测试原型 V2.5.html", mention: '@"/tmp/测试原型 V2.5.html"' };
		await act(async () => useComposerStore.getState().addFiles([file, file]));
		expect(document.querySelectorAll('button[aria-label="Remove 测试原型 V2.5.html"]')).toHaveLength(1);
		expect(useComposerStore.getState().draft).toBe("");
		await pressEnter(findTextarea());
		await flush();
		expect(steer).toHaveBeenCalledExactlyOnceWith(file.mention, []);
		expect(document.querySelector('button[aria-label="Remove 测试原型 V2.5.html"]')).toBeNull();
	});

	it("restores the card with the last queue item if that item fails after an earlier delivery", async () => {
		await mount();
		const file = { name: "details.ifc", mention: "@details.ifc" };
		await act(async () => useComposerStore.getState().addFiles([file]));
		followUp.mockResolvedValueOnce(ok()).mockResolvedValueOnce({
			type: "response",
			command: "follow_up",
			success: false,
			error: "Queue refused the item",
		});
		await typeInto(findTextarea(), "->\n1. First\n2. Last");
		await pressEnter(findTextarea());
		await flush();
		expect(followUp.mock.calls).toEqual([
			["First", []],
			["Last @details.ifc", undefined],
		]);
		expect(useComposerStore.getState().draft).toBe("=> Last");
		expect(useComposerStore.getState().files).toEqual([file]);
	});
});

describe("InputArea clipboard protection", () => {
	const clipboard = "TEST_API_TOKEN=Qxz7vp31Ct0Ur1gdHzFj24";
	const protectedText = "TEST_API_TOKEN=$$SECRET1_91TZEWX2KPG8$$";

	async function pasteText(): Promise<void> {
		const textarea = findTextarea();
		const handler = reactProps(textarea)?.onPaste;
		if (!handler) throw new Error("textarea onPaste not found");
		const caret = textarea.value.length;
		Object.assign(textarea, { selectionStart: caret, selectionEnd: caret, setSelectionRange: vi.fn() });
		await act(async () => {
			const preventDefault = vi.fn();
			handler({ currentTarget: textarea, clipboardData: { files: [], getData: () => clipboard }, preventDefault });
			expect(preventDefault).toHaveBeenCalledOnce();
		});
	}

	it("blocks sending until Core returns text safe to send and record", async () => {
		await mount();
		const result = Promise.withResolvers<RpcResponse>();
		window.omp.rpc.protectPaste = async () => result.promise;
		await typeInto(findTextarea(), "Check ");
		await pasteText();
		await pressEnter(findTextarea(), followUpModifier);
		expect(followUp).not.toHaveBeenCalled();
		expect(useComposerStore.getState().draft).toBe("Check ");

		await act(async () => result.resolve(ok({ text: protectedText })));
		expect(useComposerStore.getState().draft).toBe(`Check ${protectedText}`);
		await pressEnter(findTextarea(), followUpModifier);
		await flush();
		expect(followUp).toHaveBeenCalledExactlyOnceWith(`Check ${protectedText}`, []);
		expect(JSON.stringify(useInputHistoryStore.getState().entries)).not.toContain(clipboard);
	});

	it("does not insert the raw clipboard on failure", async () => {
		await mount();
		window.omp.rpc.protectPaste = async () => {
			throw new Error(clipboard);
		};
		await typeInto(findTextarea(), "draft");
		await pasteText();
		expect(useComposerStore.getState().draft).toBe("draft");
		await pressEnter(findTextarea(), followUpModifier);
		await flush();
		expect(followUp).toHaveBeenCalledExactlyOnceWith("draft", []);
	});

	it("does not insert a completed paste into a different session", async () => {
		await mount();
		const result = Promise.withResolvers<RpcResponse>();
		window.omp.rpc.protectPaste = async () => result.promise;
		await pasteText();
		await act(async () => {
			useSessionStore.setState({ sessionId: "replacement" });
			useComposerStore.getState().setDraft("new conversation");
			result.resolve(ok({ text: protectedText }));
		});
		expect(useComposerStore.getState().draft).toBe("new conversation");
	});
});

describe("InputArea pasted images", () => {
	it.each(["paste", "file picker"])("waits for overlapping %s images before queuing", async source => {
		const readers: DeferredFileReader[] = [];
		class DeferredFileReader {
			result = "";
			onload: (() => void) | null = null;
			onerror: (() => void) | null = null;
			readAsDataURL() {
				readers.push(this);
			}
		}
		vi.stubGlobal("FileReader", DeferredFileReader);
		try {
			await mount();
			await typeInto(findTextarea(), "inspect both screenshots");
			for (let index = 0; index < 2; index++) {
				const target =
					source === "paste"
						? findTextarea()
						: (document.querySelector('input[type="file"]') as unknown as TestElement);
				const file = { name: `screenshot-${index}.png`, type: "image/png" } as File;
				const event = {
					clipboardData: { files: [file] },
					target: { files: [file], value: "selected" },
					preventDefault: () => {},
				};
				const key = Object.getOwnPropertyNames(target).find(name => name.startsWith("__reactProps$"));
				if (!key) throw new Error("attachment input props missing");
				const props = (target as unknown as Record<string, unknown>)[key] as Record<
					string,
					(attachmentEvent: typeof event) => void
				>;
				await act(async () => props[source === "paste" ? "onPaste" : "onChange"](event));
			}
			const sendButton = document.querySelector("button.omp-send-button") as unknown as TestElement;
			expect(sendButton.getAttribute("disabled")).not.toBeNull();
			await pressEnter(findTextarea(), followUpModifier);
			await flush();
			expect(followUp).not.toHaveBeenCalled();
			expect(useComposerStore.getState().draft).toBe("inspect both screenshots");

			await act(async () => {
				readers[0].result = "data:image/png;base64,AQID";
				readers[0].onload?.();
			});
			await pressEnter(findTextarea(), followUpModifier);
			await flush();
			expect(followUp).not.toHaveBeenCalled();

			await act(async () => {
				readers[1].result = "data:image/png;base64,AQIE";
				readers[1].onload?.();
			});
			expect(sendButton.getAttribute("disabled")).toBeNull();
			await pressEnter(findTextarea(), followUpModifier);
			await flush();
			await flush();
			expect(followUp).toHaveBeenCalledExactlyOnceWith("inspect both screenshots", [
				{ type: "image", data: "AQID", mimeType: "image/png" },
				{ type: "image", data: "AQIE", mimeType: "image/png" },
			]);
			expect(steer).not.toHaveBeenCalled();
			expect(useComposerStore.getState().images).toEqual([]);
		} finally {
			vi.unstubAllGlobals();
		}
	});

	it("opens a pasted image in the right preview without removing it", async () => {
		useComposerStore.getState().setImages([
			{
				content: { type: "image", data: "abc", mimeType: "image/png" },
				preview: "data:image/png;base64,abc",
			},
		]);
		await mount();

		const image = document.querySelector('img[alt="attachment 1"]') as unknown as TestElement | null;
		expect(image?.getAttribute("role")).toBe("button");
		expect(image?.getAttribute("title")).toBe("Click to enlarge");
		if (!image) throw new Error("pasted image missing");
		await click(image);
		await flush();

		expect(useUiStore.getState().filePreviewImage?.src).toBe("data:image/png;base64,abc");
		expect(document.querySelector('img[alt="attachment 1"]')).not.toBeNull();
		expect(document.querySelector('button[title="Remove"]')).not.toBeNull();
	});
});

describe("InputArea GPT sign-in speed", () => {
	it.each([false, true])("only offers Ultrafast when the sidecar supports it (%s)", async supported => {
		await mount();
		const setFastMode = vi.fn(async () => ok({ enabled: true, active: true, ultrafast: true }));
		window.omp.rpc.setFastMode = setFastMode;
		await act(async () =>
			useModelStore.setState({
				model: {
					id: "gpt-6.2-sol",
					provider: "openai-codex",
					api: "openai-codex-responses",
					serviceTiers: ["priority", "ultrafast"],
				},
				fastModeUltrafastSupported: supported,
			}),
		);
		await openMoreMenu();
		const label = `${translate("input.speed.title")}: ${translate("input.speed.ultrafast")}`;
		const option = buttonWithText(label);
		if (!supported) {
			expect(option).toBeUndefined();
			await useModelStore.getState().setModelSpeed("ultrafast");
			expect(setFastMode).not.toHaveBeenCalled();
			return;
		}
		if (!option) throw new Error("Ultrafast unavailable in fixture");
		await click(option);
		await flush();
		expect(setFastMode).toHaveBeenCalledExactlyOnceWith(true, true);
		await openMoreMenu();
		expect(buttonWithText(label)?.textContent).toContain(translate("tools.ask.selected"));
	});
});
