import { parseHTML } from "linkedom";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, type Mock, vi } from "vitest";
import type { ExtensionUIRequest, ExtensionUIResponse, RpcCommand, RpcResponse } from "../../../shared/rpc-types";
import { I18nProvider } from "../../lib/i18n";
import type { ComposerStore } from "../../stores/composer";
import { type ExtensionUiStore, useExtensionUiStore } from "../../stores/extension-ui";
import type { SessionStore } from "../../stores/session";
import {
	deleteSessionRuntime,
	SessionRuntimeProvider,
	sessionRuntime,
	sessionRuntimeStore,
	setFocusedSessionRuntime,
} from "../../stores/session-runtime-context";
import type { SettingsStore } from "../../stores/settings";
import { createTabRuntime } from "../../stores/tab-runtime";
import { ComposerQuestions, ExtensionDialog } from "./ExtensionDialog";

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

const elementPrototype = HTMLElement.prototype as unknown as Record<string, unknown>;
if (typeof elementPrototype.focus !== "function") elementPrototype.focus = () => {};

interface TestElement {
	textContent: string | null;
	remove(): void;
	dispatchEvent(event: object): boolean;
}

let container: TestElement;
let root: Root;
let respondExtensionUi: Mock<(response: ExtensionUIResponse) => void>;

async function flush(): Promise<void> {
	await act(async () => {
		const { promise, resolve } = Promise.withResolvers<void>();
		setTimeout(resolve, 0);
		await promise;
	});
}

async function mount(): Promise<void> {
	respondExtensionUi = vi.fn();
	const ompWindow = window as unknown as {
		omp: {
			ui: { respondExtensionUi: typeof respondExtensionUi };
			rpc: { commandForTab: (tabId: string, command: RpcCommand) => Promise<RpcResponse> };
		};
	};
	ompWindow.omp = {
		ui: { respondExtensionUi },
		rpc: {
			commandForTab: vi.fn(
				async (_tabId: string, command: RpcCommand): Promise<RpcResponse> => ({
					type: "response",
					command: command.type,
					success: true,
					data: {},
				}),
			),
		},
	};
	container = document.createElement("div") as unknown as TestElement;
	document.body.appendChild(container as never);
	root = createRoot(container as unknown as Element);
	await act(async () => {
		root.render(
			<I18nProvider>
				<ExtensionDialog />
				<ComposerQuestions>
					<textarea data-composer-draft defaultValue="Existing draft" />
				</ComposerQuestions>
			</I18nProvider>,
		);
	});
}

function buttonWithText(text: string): TestElement | undefined {
	const buttons = Array.from(document.querySelectorAll("button")) as unknown as TestElement[];
	return buttons.find(button => button.textContent?.includes(text));
}

async function click(element: TestElement): Promise<void> {
	await act(async () => {
		element.dispatchEvent(new Event("click", { bubbles: true, cancelable: true }));
	});
	await flush();
}

async function pressKey(
	target: TestElement,
	key: string,
	options: Partial<Pick<KeyboardEvent, "ctrlKey" | "repeat" | "isComposing">> = {},
): Promise<boolean> {
	const event = new Event("keydown", { bubbles: true, cancelable: true });
	Object.assign(event, { key, ...options });
	await act(async () => {
		target.dispatchEvent(event);
	});
	return event.defaultPrevented;
}

/** Set a controlled input's value and drive its React onChange contract. */
async function typeInto(element: TestElement, value: string): Promise<void> {
	const record = element as unknown as Record<string, unknown>;
	record.value = value;
	const propsKey = Object.getOwnPropertyNames(record).find(key => key.startsWith("__reactProps$"));
	const props = propsKey ? (record[propsKey] as { onChange?: (event: object) => void } | undefined) : undefined;
	await act(async () => props?.onChange?.({ target: element, currentTarget: element }));
}

async function submit(form: TestElement): Promise<void> {
	await act(async () => {
		form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
	});
	await flush();
}

const PASTE_TITLE = "Paste the authorization code (or full redirect URL):";

async function push(...requests: ExtensionUIRequest[]): Promise<void> {
	await act(async () => {
		for (const request of requests) useExtensionUiStore.getState().pushRequest(request);
	});
	await flush();
}

/** What `login` sends for a paste-code provider: the browser step, then its paste prompt. */
async function showSignIn(): Promise<void> {
	await push(
		{
			type: "extension_ui_request",
			id: "url-1",
			method: "open_url",
			url: "https://claude.ai/oauth/authorize?state=s",
		},
		{
			type: "extension_ui_request",
			id: "code-1",
			method: "input",
			title: PASTE_TITLE,
			authCodeFor: "url-1",
		},
	);
}

const KEY_TITLE = "Paste your DeepSeek API key";

/** What `login` sends for an API-key provider: the page with the key, then the prompt the sign-in waits on. */
async function showKeySignIn(fields: { allowEmpty?: boolean } = {}): Promise<void> {
	await push(
		{
			type: "extension_ui_request",
			id: "url-1",
			method: "open_url",
			url: "https://platform.deepseek.com/api_keys",
			instructions: "Create or copy your API key from the DeepSeek dashboard",
		},
		{
			type: "extension_ui_request",
			id: "key-1",
			method: "input",
			title: KEY_TITLE,
			placeholder: "sk-...",
			loginPromptFor: "url-1",
			...fields,
		},
	);
}

function showAskDialog(): void {
	useExtensionUiStore.getState().pushRequest({
		type: "extension_ui_request",
		id: "ask-1",
		method: "askDialog",
		questions: [
			{
				id: "deploy",
				question: "Where should this deploy?",
				options: [
					{ label: "Staging", description: "Safe environment" },
					{ label: "Production", preview: "Deploys to **all users**." },
				],
				recommended: 0,
			},
		],
	});
}

afterEach(async () => {
	if (root) {
		await act(async () => {
			root.unmount();
		});
	}
	container?.remove();
	useExtensionUiStore.getState().clearAll();
	deleteSessionRuntime("tab-bg");
	deleteSessionRuntime("tab-fg");
	setFocusedSessionRuntime(null);
	vi.useRealTimers();
	vi.restoreAllMocks();
	document.title = "";
});

describe("ExtensionDialog select", () => {
	it("shows positional descriptions without including them in the returned choice", async () => {
		await mount();
		await act(async () => {
			useExtensionUiStore.getState().pushRequest({
				type: "extension_ui_request",
				id: "select-details",
				method: "select",
				title: "Choose a connection",
				options: ["API key", "Subscription"],
				optionDetails: [{}, { description: "Sign in with your existing subscription" }],
			});
		});
		const apiKey = buttonWithText("API key");
		const subscription = buttonWithText("Subscription");
		if (!apiKey || !subscription) throw new Error("missing connection choices");
		expect(apiKey.textContent).not.toContain("existing subscription");
		expect(subscription.textContent).toContain("Sign in with your existing subscription");
		await click(subscription);
		expect(respondExtensionUi).toHaveBeenCalledWith({
			type: "extension_ui_response",
			id: "select-details",
			value: "Subscription",
		});
	});

	it("returns the explicit literal-paste choice without exposing clipboard contents", async () => {
		await mount();
		await push({
			type: "extension_ui_request",
			id: "paste-choice",
			method: "select",
			title: "Secret detected (API token, 22 chars)",
			options: ["Protect for this session", "Save as named secret", "Not a secret"],
		});
		const plain = buttonWithText("Not a secret");
		if (!plain) throw new Error("missing literal paste choice");
		await click(plain);
		expect(respondExtensionUi).toHaveBeenCalledWith({
			type: "extension_ui_response",
			id: "paste-choice",
			value: "Not a secret",
		});
	});

	it("cancels the secret choice on Escape so Core applies session-only protection", async () => {
		await mount();
		await push({
			type: "extension_ui_request",
			id: "paste-escape",
			method: "select",
			title: "Secret detected (API token, 22 chars)",
			options: ["Protect for this session", "Save as named secret", "Not a secret"],
		});
		const protect = buttonWithText("Protect for this session");
		if (!protect) throw new Error("missing session protection choice");
		await pressKey(protect, "Escape");
		await flush();
		expect(respondExtensionUi).toHaveBeenCalledWith({
			type: "extension_ui_response",
			id: "paste-escape",
			cancelled: true,
		});
	});
});

it("masks secret input and returns its value only in the targeted UI response", async () => {
	await mount();
	await push({ type: "extension_ui_request", id: "secret", method: "input", title: "Secret value", secret: true });
	const input = document.querySelector('input[aria-label="Secret value"]');
	const form = input?.closest("form");
	expect(input?.getAttribute("type")).toBe("password");
	expect(input?.getAttribute("autocomplete") ?? input?.getAttribute("autoComplete")).toBe("off");
	if (!input || !form) throw new Error("missing secret input");
	await typeInto(input as unknown as TestElement, "synthetic-private-value");
	expect(document.body.textContent).not.toContain("synthetic-private-value");
	await submit(form as unknown as TestElement);
	expect(respondExtensionUi).toHaveBeenCalledExactlyOnceWith({
		type: "extension_ui_response",
		id: "secret",
		value: "synthetic-private-value",
	});
	expect(document.querySelector('input[aria-label="Secret value"]')).toBeNull();
});

describe("ExtensionDialog form", () => {
	const spans = (text: string) => [{ text }];
	const showForm = async () => {
		await act(async () => {
			useExtensionUiStore.getState().pushRequest({
				type: "extension_ui_request",
				id: "form-1",
				method: "form",
				sections: [
					{
						title: spans("Deploy"),
						blocks: [
							{ kind: "text", spans: spans("Where to?"), heading: false },
							{
								kind: "field",
								field: {
									kind: "choice",
									name: "target",
									multi: false,
									select: false,
									other: false,
									label: [],
									required: true,
									options: [
										{ value: "prod", label: spans("Production"), checked: false, disabled: false },
										{ value: "stage", label: spans("Staging"), checked: false, disabled: false },
									],
								},
							},
							{
								kind: "field",
								field: {
									kind: "text",
									name: "api_key",
									type: "password",
									multiline: false,
									label: spans("API key"),
									value: "prefilled",
									placeholder: "",
									required: false,
									rows: 1,
								},
							},
						],
					},
				],
			});
		});
	};
	const submitForm = async () => {
		const form = document.querySelector("form") as unknown as TestElement | null;
		if (!form) throw new Error("missing form");
		await act(async () => {
			form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
		});
	};

	it("shows one field at a time, retains edits on Back, and submits all named answers once", async () => {
		await mount();
		await showForm();
		const body = () => document.body.textContent ?? "";
		expect(body()).toContain("Question 1 / 2");
		expect(body()).toContain("Where to?");
		expect(body()).not.toContain("API key");
		await click(buttonWithText("Staging")!);
		await submitForm();
		expect(respondExtensionUi).not.toHaveBeenCalled();
		expect(body()).toContain("Question 2 / 2");
		expect(body()).not.toContain("Where to?");
		await typeInto(document.querySelector('input[type="password"]') as unknown as TestElement, "edited");
		await click(buttonWithText("Back")!);
		expect(document.querySelector('button[aria-pressed="true"]')?.textContent).toBe("Staging");
		await click(buttonWithText("Production")!);
		await submitForm();
		await submitForm();
		expect(respondExtensionUi).toHaveBeenCalledExactlyOnceWith({
			type: "extension_ui_response",
			id: "form-1",
			formData: { target: "prod", api_key: "edited" },
		});
	});

	it("keeps the form open until a required choice is made", async () => {
		await mount();
		await showForm();
		await submitForm();
		expect(respondExtensionUi).not.toHaveBeenCalled();
		expect(document.body.textContent).toContain("Required");
	});
});

describe("ExtensionDialog askDialog", () => {
	it("replaces the composer without unmounting or clearing its draft", async () => {
		await mount();
		const draft = document.querySelector<HTMLTextAreaElement>("[data-composer-draft]");
		if (!draft) throw new Error("missing composer draft");
		draft.value = "Unsent message";
		expect(draft.parentElement?.hasAttribute("hidden")).toBe(false);

		await act(async () => showAskDialog());
		expect(document.querySelector("[data-inline-question]")).not.toBeNull();
		expect(draft.parentElement?.hasAttribute("hidden")).toBe(true);
		expect(document.querySelector("[data-composer-draft]")).toBe(draft);

		const chat = buttonWithText("Chat about this");
		if (!chat) throw new Error("missing Chat about this button");
		await click(chat);
		expect(document.querySelector("[data-inline-question]")).toBeNull();
		expect(draft.parentElement?.hasAttribute("hidden")).toBe(false);
		expect(draft.value).toBe("Unsent message");
	});

	it("returns the wire submit discriminator and renders the selected option preview", async () => {
		await mount();
		await act(async () => showAskDialog());

		const production = buttonWithText("Production");
		if (!production) throw new Error("missing Production option");
		await click(production);
		expect(document.body.textContent).toContain("Deploys to all users.");

		const form = document.querySelector("form") as unknown as TestElement | null;
		if (!form) throw new Error("missing ask form");
		await act(async () => {
			form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
		});
		await flush();

		expect(respondExtensionUi).toHaveBeenCalledWith({
			type: "extension_ui_response",
			id: "ask-1",
			askDialog: {
				kind: "submit",
				results: [
					{
						id: "deploy",
						question: "Where should this deploy?",
						options: ["Staging", "Production"],
						multi: false,
						selectedOptions: ["Production"],
					},
				],
			},
		});
	});

	it("returns the chat redirect discriminator", async () => {
		await mount();
		await act(async () => showAskDialog());

		const chat = buttonWithText("Chat about this");
		if (!chat) throw new Error("missing Chat about this button");
		await click(chat);

		expect(respondExtensionUi).toHaveBeenCalledWith({
			type: "extension_ui_response",
			id: "ask-1",
			askDialog: { kind: "chat" },
		});
	});
});

describe("ExtensionDialog non-dialog mutations", () => {
	it("hides transient extension status and renders widget ANSI without control codes", async () => {
		await mount();
		await act(async () => {
			useExtensionUiStore.getState().pushRequest({
				type: "extension_ui_request",
				id: "status-ansi",
				method: "setStatus",
				statusKey: "mode",
				statusText: "\x1b[38;5;39m●\x1b[39m ponytail: \x1b[1mFULL\x1b[0m",
			});
			useExtensionUiStore.getState().pushRequest({
				type: "extension_ui_request",
				id: "widget-ansi",
				method: "setWidget",
				widgetKey: "progress",
				widgetLines: ["\x1b[32mPASS\x1b[0m"],
			});
		});

		expect(document.body.textContent).not.toContain("ponytail");
		expect(document.body.textContent).toContain("PASS");
		expect(document.body.textContent).not.toContain("[32m");
	});

	it("fills the composer for set_editor_text and applies extension window titles", async () => {
		await mount();
		let editorDetail: { text?: string; images?: unknown[]; prepend?: boolean } | undefined;
		window.addEventListener(
			"omp:fill-composer",
			(event: Event) => {
				editorDetail = (event as CustomEvent<{ text?: string; images?: unknown[]; prepend?: boolean }>).detail;
			},
			{ once: true },
		);

		await act(async () => {
			useExtensionUiStore.getState().pushRequest({
				type: "extension_ui_request",
				id: "editor-1",
				method: "set_editor_text",
				text: "restored draft",
				images: [{ type: "image", data: "aW1hZ2U=", mimeType: "image/png" }],
				prepend: true,
			});
			useExtensionUiStore.getState().pushRequest({
				type: "extension_ui_request",
				id: "title-1",
				method: "setTitle",
				title: "Extension task",
			});
		});
		await flush();

		expect(editorDetail).toEqual({
			text: "restored draft",
			images: [{ type: "image", data: "aW1hZ2U=", mimeType: "image/png" }],
			prepend: true,
		});
		expect(document.title).toBe("Extension task");
		expect(useExtensionUiStore.getState().pendingRequests).toEqual([]);
	});
});

describe("ExtensionDialog cross-tab requests", () => {
	it("expires only the due background question and keeps the later deadline after removal", async () => {
		createTabRuntime("tab-fg");
		createTabRuntime("tab-bg");
		setFocusedSessionRuntime("tab-fg");
		const bg = sessionRuntimeStore<ExtensionUiStore>("tab-bg", "extensionUi")!;
		await mount();
		vi.useFakeTimers();
		await act(async () => {
			for (const [id, timeout] of [
				["first", 100],
				["later", 250],
			] as const) {
				bg.getState().pushRequest({
					type: "extension_ui_request",
					id,
					method: "input",
					title: id,
					timeout,
				});
			}
		});
		await act(async () => vi.advanceTimersByTime(99));
		expect(respondExtensionUi).not.toHaveBeenCalled();
		await act(async () => vi.advanceTimersByTime(1));
		expect(respondExtensionUi).toHaveBeenCalledExactlyOnceWith({
			type: "extension_ui_response",
			id: "first",
			cancelled: true,
			timedOut: true,
		});
		expect(bg.getState().pendingRequests.map(req => req.id)).toEqual(["later"]);
		await act(async () => vi.advanceTimersByTime(150));
		expect(respondExtensionUi).toHaveBeenCalledTimes(2);
		expect(respondExtensionUi).toHaveBeenLastCalledWith({
			type: "extension_ui_response",
			id: "later",
			cancelled: true,
			timedOut: true,
		});
		expect(bg.getState().pendingRequests).toEqual([]);
	});

	it("uses the pending approval’s tab policy and answers the exact cached one-time choice", async () => {
		createTabRuntime("tab-fg");
		createTabRuntime("tab-bg");
		setFocusedSessionRuntime("tab-fg");
		const bg = sessionRuntimeStore<ExtensionUiStore>("tab-bg", "extensionUi")!;
		const bgSettings = sessionRuntimeStore<SettingsStore>("tab-bg", "settings")!;
		const clock = vi.spyOn(performance, "now").mockReturnValue(1_000);
		await mount();
		await act(async () => {
			bg.getState().pushRequest({
				type: "extension_ui_request",
				id: "bg-approval",
				method: "select",
				title: "Allow tool: bash\nCommand: git status",
				options: ["Approve", "Always Approve", "Approve Once", "Deny"],
			});
			bgSettings.setState({ approvalKeys: "strict" });
		});
		const approve = buttonWithText("Approve once")!;
		expect(document.querySelector('[role="dialog"]')?.textContent).toContain("Command: git status");
		expect(await pressKey(approve, "Enter")).toBe(true);
		expect(await pressKey(approve, " ")).toBe(true);
		expect(await pressKey(approve, "Enter", { ctrlKey: true })).toBe(true);
		expect(respondExtensionUi).not.toHaveBeenCalled();

		clock.mockReturnValue(1_600);
		await pressKey(approve, "Enter", { ctrlKey: true, repeat: true });
		await pressKey(approve, "Enter", { ctrlKey: true, isComposing: true });
		expect(respondExtensionUi).not.toHaveBeenCalled();

		// Live changes from the request's owner, not the focused tab, change Enter handling.
		await act(async () => bgSettings.setState({ approvalKeys: "default" }));
		expect(await pressKey(approve, "Enter")).toBe(false);
		await act(async () => bgSettings.setState({ approvalKeys: "strict" }));
		expect(await pressKey(document.body as unknown as TestElement, "Enter", { ctrlKey: true })).toBe(true);
		expect(respondExtensionUi).not.toHaveBeenCalled();

		await pressKey(approve, "Enter", { ctrlKey: true });
		expect(respondExtensionUi).toHaveBeenCalledExactlyOnceWith({
			type: "extension_ui_response",
			id: "bg-approval",
			value: "Approve Once",
		});
		expect(bg.getState().pendingRequests).toEqual([]);
	});

	it("keeps background questions out of the active chat and restores their draft on remount", async () => {
		createTabRuntime("tab-fg");
		createTabRuntime("tab-bg");
		setFocusedSessionRuntime("tab-fg");
		const bg = sessionRuntimeStore<ExtensionUiStore>("tab-bg", "extensionUi");
		if (!bg) throw new Error("missing background store");
		await mount();
		await act(async () =>
			bg.getState().pushRequest({
				type: "extension_ui_request",
				id: "bg-question",
				method: "input",
				title: "Owning question",
			}),
		);
		expect(document.body.textContent).not.toContain("Owning question");
		const runtime = sessionRuntime("tab-bg");
		if (!runtime) throw new Error("missing runtime");
		const owningPane = (
			<I18nProvider>
				<ExtensionDialog />
				<SessionRuntimeProvider runtime={runtime}>
					<ComposerQuestions>
						<textarea aria-label="Composer" />
					</ComposerQuestions>
				</SessionRuntimeProvider>
			</I18nProvider>
		);
		await act(async () => {
			setFocusedSessionRuntime("tab-bg");
			root.render(owningPane);
		});
		expect(document.querySelector("[data-inline-question]")).not.toBeNull();
		expect(document.querySelector('[role="dialog"]')).toBeNull();
		await typeInto(document.querySelector("input") as unknown as TestElement, "keep draft");
		await act(async () => {
			root.render(
				<I18nProvider>
					<ExtensionDialog />
				</I18nProvider>,
			);
		});
		await act(async () => {
			root.render(owningPane);
		});
		expect(document.querySelector("input")?.getAttribute("value")).toBe("keep draft");
		await submit(document.querySelector("form") as unknown as TestElement);
		expect(respondExtensionUi).toHaveBeenCalledWith({
			type: "extension_ui_response",
			id: "bg-question",
			value: "keep draft",
		});
		expect(bg.getState().pendingRequests).toEqual([]);
	});
	it("surfaces a blocking request queued in a background tab and clears it from the owning store", async () => {
		createTabRuntime("tab-fg");
		createTabRuntime("tab-bg");
		setFocusedSessionRuntime("tab-fg");
		const bgStore = sessionRuntimeStore<ExtensionUiStore>("tab-bg", "extensionUi");
		if (!bgStore) throw new Error("missing background extensionUi store");

		await mount();
		await act(async () => {
			bgStore.getState().pushRequest({
				type: "extension_ui_request",
				id: "bg-confirm",
				method: "confirm",
				title: "Background approval",
				message: "Allow the background agent?",
			});
		});
		await flush();

		// The dialog renders globally even though the request lives in the
		// non-focused tab's store.
		expect(document.body.textContent).toContain("Allow the background agent?");
		const approve = buttonWithText("Approve");
		if (!approve) throw new Error("missing Approve button");
		await click(approve);

		expect(respondExtensionUi).toHaveBeenCalledWith({
			type: "extension_ui_response",
			id: "bg-confirm",
			confirmed: true,
		});
		expect(bgStore.getState().pendingRequests).toEqual([]);
	});

	it("does not fill the focused composer for a background tab's set_editor_text", async () => {
		createTabRuntime("tab-fg");
		createTabRuntime("tab-bg");
		setFocusedSessionRuntime("tab-fg");
		const bgStore = sessionRuntimeStore<ExtensionUiStore>("tab-bg", "extensionUi");
		if (!bgStore) throw new Error("missing background extensionUi store");

		await mount();
		let editorFired = false;
		window.addEventListener("omp:fill-composer", () => {
			editorFired = true;
		});

		await act(async () => {
			bgStore.getState().pushRequest({
				type: "extension_ui_request",
				id: "bg-editor",
				method: "set_editor_text",
				text: "dropped prompt from background tab",
			});
		});
		await flush();

		// The request stays queued in its own tab until that tab is focused —
		// consuming it here would drop the text into the wrong composer.
		expect(editorFired).toBe(false);
		expect(bgStore.getState().pendingRequests.map(request => request.id)).toEqual(["bg-editor"]);
	});
});

describe("approval draft and run lifetime", () => {
	async function openApproval(draft = "Use a safer command") {
		createTabRuntime("tab-fg");
		createTabRuntime("tab-bg");
		setFocusedSessionRuntime("tab-fg");
		const composer = sessionRuntimeStore<ComposerStore>("tab-bg", "composer")!;
		const session = sessionRuntimeStore<SessionStore>("tab-bg", "session")!;
		const requests = sessionRuntimeStore<ExtensionUiStore>("tab-bg", "extensionUi")!;
		composer.getState().setDraft(draft);
		session.setState({ status: "ready", isStreaming: true, sessionId: "approval-session" });
		await mount();
		await act(async () =>
			requests.getState().pushRequest({
				type: "extension_ui_request",
				id: "draft-approval",
				method: "select",
				title: "Allow tool: bash\nCommand: echo test",
				options: ["Approve Once", "Deny"],
			}),
		);
		return { composer, requests };
	}

	async function draftKey(key: string) {
		const element = document.querySelector('[role="dialog"] textarea')!;
		const record = element as unknown as Record<string, unknown>;
		const propsKey = Object.keys(record).find(name => name.startsWith("__reactProps$"))!;
		const props = record[propsKey] as { onKeyDown: (event: object) => void };
		await act(async () =>
			props.onKeyDown({
				key,
				nativeEvent: { isComposing: false },
				preventDefault() {},
			}),
		);
	}

	it("navigates approval choices while preserving an edited draft", async () => {
		const clock = vi.spyOn(performance, "now").mockReturnValue(1_000);
		const { composer } = await openApproval();
		clock.mockReturnValue(1_600);
		await draftKey("ArrowDown");
		await typeInto(document.querySelector('[role="dialog"] textarea') as unknown as TestElement, "Edited guidance");
		await draftKey("Enter");
		expect(respondExtensionUi).toHaveBeenCalledExactlyOnceWith({
			type: "extension_ui_response",
			id: "draft-approval",
			value: "Approve Once",
		});
		expect(composer.getState().draft).toBe("Edited guidance");
		expect(window.omp.rpc.commandForTab).not.toHaveBeenCalled();
	});

	it("returns to Deny with arrows and sends the draft with Enter", async () => {
		await openApproval();
		await draftKey("ArrowDown");
		await draftKey("ArrowUp");
		await draftKey("Enter");
		await flush();
		expect(window.omp.rpc.commandForTab).toHaveBeenCalledWith(
			"tab-bg",
			expect.objectContaining({
				type: "steer",
				message: "Use a safer command",
			}),
			undefined,
		);
		expect(respondExtensionUi).toHaveBeenCalledExactlyOnceWith({
			type: "extension_ui_response",
			id: "draft-approval",
			value: "Deny",
		});
	});

	it("preserves the draft and pending approval when steering is refused", async () => {
		const { composer, requests } = await openApproval();
		vi.mocked(window.omp.rpc.commandForTab).mockResolvedValueOnce({
			type: "response",
			command: "steer",
			success: false,
			error: "Steering refused",
		});
		await click(buttonWithText("Deny and send guidance")!);
		await flush();
		expect(respondExtensionUi).not.toHaveBeenCalled();
		expect(composer.getState().draft).toBe("Use a safer command");
		expect(composer.getState().sending).toBe(false);
		expect(requests.getState().pendingRequests.map(request => request.id)).toEqual(["draft-approval"]);
	});

	it("approves without sending or losing the owning background draft", async () => {
		const { composer } = await openApproval();
		await click(buttonWithText("Approve")!);
		expect(respondExtensionUi).toHaveBeenCalledExactlyOnceWith({
			type: "extension_ui_response",
			id: "draft-approval",
			value: "Approve Once",
		});
		expect(window.omp.rpc.commandForTab).not.toHaveBeenCalled();
		expect(composer.getState().draft).toBe("Use a safer command");
	});

	it("denies with guidance through the owning tab's steer RPC", async () => {
		const { composer } = await openApproval();
		await click(buttonWithText("Deny and send guidance")!);
		await flush();
		expect(window.omp.rpc.commandForTab).toHaveBeenCalledWith(
			"tab-bg",
			expect.objectContaining({
				type: "steer",
				message: "Use a safer command",
			}),
			undefined,
		);
		expect(respondExtensionUi).toHaveBeenCalledExactlyOnceWith({
			type: "extension_ui_response",
			id: "draft-approval",
			value: "Deny",
		});
		expect(composer.getState().draft).toBe("");
	});

	it("closes a cancelled run's rendered approval without answering or losing its draft", async () => {
		const { composer, requests } = await openApproval();
		expect(document.querySelector('[role="dialog"]')?.textContent).toContain("Command: echo test");
		await act(async () =>
			requests.getState().pushRequest({
				type: "extension_ui_request",
				id: "run-ended",
				method: "cancel",
				targetId: "draft-approval",
			}),
		);
		expect(document.querySelector('[role="dialog"]')).toBeNull();
		expect(respondExtensionUi).not.toHaveBeenCalled();
		expect(window.omp.rpc.commandForTab).not.toHaveBeenCalled();
		expect(composer.getState().draft).toBe("Use a safer command");
	});
});

describe("ExtensionDialog sign-in browser step", () => {
	it("takes a pasted code inside the browser dialog instead of a second dialog after it", async () => {
		await mount();
		await showSignIn();

		// One dialog, nothing to confirm: the paste prompt is not queued behind a Done.
		expect(document.body.textContent).not.toContain(PASTE_TITLE);
		expect(buttonWithText("Done")).toBeUndefined();

		const toggle = buttonWithText("Paste the code");
		if (!toggle) throw new Error("paste toggle missing");
		await click(toggle);
		await typeInto(document.querySelector("input") as unknown as TestElement, " pasted-code#s ");
		await submit(document.querySelector("form") as unknown as TestElement);

		expect(respondExtensionUi.mock.calls).toEqual([
			[{ type: "extension_ui_response", id: "code-1", value: "pasted-code#s" }],
		]);
		expect(buttonWithText("Checking")).toBeDefined();

		// The agent could not use the value and asks again in the same dialog.
		await push({
			type: "extension_ui_request",
			id: "code-2",
			method: "input",
			title: PASTE_TITLE,
			authCodeFor: "url-1",
		});
		expect(document.body.textContent).toContain("That code didn't work");
		expect(buttonWithText("Use Code")).toBeDefined();

		// Signed in: the agent closes both requests and the dialog goes away.
		await push(
			{ type: "extension_ui_request", id: "close-1", method: "cancel", targetId: "code-2" },
			{ type: "extension_ui_request", id: "close-2", method: "cancel", targetId: "url-1" },
		);
		expect(document.querySelector("form")).toBeNull();
		expect(buttonWithText("Open in Browser")).toBeUndefined();
	});

	it("cancels the paste prompt with the browser step so it never opens on its own", async () => {
		await mount();
		await showSignIn();

		const cancel = buttonWithText("Cancel");
		if (!cancel) throw new Error("cancel button missing");
		await click(cancel);

		expect(
			respondExtensionUi.mock.calls.map(([response]) => response).sort((a, b) => a.id.localeCompare(b.id)),
		).toEqual([
			{ type: "extension_ui_response", id: "code-1", cancelled: true },
			{ type: "extension_ui_response", id: "url-1", cancelled: true },
		]);
		expect(document.body.textContent).not.toContain(PASTE_TITLE);
	});

	it("shows a paste prompt on its own once its browser dialog is gone", async () => {
		await mount();
		await push({
			type: "extension_ui_request",
			id: "code-1",
			method: "input",
			title: PASTE_TITLE,
			authCodeFor: "url-gone",
		});

		expect(document.body.textContent).toContain(PASTE_TITLE);
	});

	it("asks for an API key inside the sign-in dialog instead of queueing it behind that dialog", async () => {
		await mount();
		await showKeySignIn();

		// Open from the start and masked: nothing in the browser can finish this sign-in.
		expect(document.body.textContent).toContain(KEY_TITLE);
		expect(document.querySelector("input")?.getAttribute("type")).toBe("password");
		await click(document.querySelector('button[aria-label="Reveal value"]') as unknown as TestElement);
		expect(document.querySelector("input")?.getAttribute("type")).toBe("text");

		await typeInto(document.querySelector("input") as unknown as TestElement, " sk-test ");
		await submit(document.querySelector("form") as unknown as TestElement);

		expect(respondExtensionUi.mock.calls).toEqual([
			[{ type: "extension_ui_response", id: "key-1", value: "sk-test" }],
		]);
		expect(buttonWithText("Checking")).toBeDefined();

		// Signed in: the agent closes the browser step and the dialog goes away.
		await push({ type: "extension_ui_request", id: "close-1", method: "cancel", targetId: "url-1" });
		expect(document.querySelector("form")).toBeNull();
	});

	it("moves on to the sign-in's next question without calling the last answer wrong", async () => {
		await mount();
		await showKeySignIn();
		await typeInto(document.querySelector("input") as unknown as TestElement, "token");
		await submit(document.querySelector("form") as unknown as TestElement);

		await push({
			type: "extension_ui_request",
			id: "account-1",
			method: "input",
			title: "Enter your Cloudflare account ID",
			loginPromptFor: "url-1",
		});

		expect(document.body.textContent).toContain("Enter your Cloudflare account ID");
		expect(document.body.textContent).not.toContain("didn't work");
		expect(buttonWithText("Continue")).toBeDefined();
	});

	it.each([
		["refuses a blank key", false, []],
		["sends a blank answer the sign-in allows", true, [[{ type: "extension_ui_response", id: "key-1", value: "" }]]],
	])("%s", async (_name, allowEmpty, expected) => {
		await mount();
		await showKeySignIn({ allowEmpty });

		await submit(document.querySelector("form") as unknown as TestElement);

		expect(respondExtensionUi.mock.calls).toEqual(expected);
	});
});
