import { parseHTML } from "linkedom";
import { act, type ButtonHTMLAttributes, type ReactNode } from "react";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PluginStudioResult, PluginStudioSnapshot, StudioPlugin } from "../../../shared/plugin-studio";
import { I18nProvider } from "../../lib/i18n";
import { usePluginStudioStore } from "../../stores/plugin-studio";
import type { SessionStore } from "../../stores/session";
import { deleteSessionRuntime, sessionRuntimeStore } from "../../stores/session-runtime-context";
import { useTabsStore } from "../../stores/tabs";
import { PluginStudio } from "./PluginStudio";

vi.mock("../common", () => ({
	Modal: ({ open, children }: { open: boolean; children: ReactNode }) =>
		open ? <div role="dialog">{children}</div> : null,
	Button: ({ children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) => <button {...props}>{children}</button>,
	Spinner: () => <span />,
	ConfirmDialog: () => null,
}));

const activation = vi.hoisted(() => ({ capture: vi.fn(), handle: vi.fn() }));
vi.mock("../../lib/plugin-activation", () => ({
	capturePluginActivationOrigin: activation.capture,
	handlePluginActivation: activation.handle,
}));

const { document, window, Event, HTMLElement, Node, Element } = parseHTML("<html><body></body></html>");
Object.assign(globalThis, { document, window, Event, HTMLElement, Node, Element, IS_REACT_ACT_ENVIRONMENT: true });
// React DOM must observe the test DOM at module initialization, after these globals are installed.
const { createRoot } = await import("react-dom/client");

const draft = (revision: string): StudioPlugin => ({
	id: "quick-brief",
	name: "Quick brief",
	description: "A brief",
	revision,
	createdAt: "2026-11-29T00:00:00Z",
	files: { "commands/brief.md": `<script>untrusted-${revision}</script>` },
	executableFiles: [],
	revisions: [
		{ revision: "v1", createdAt: "2026-11-28T00:00:00Z" },
		{ revision: "v2", createdAt: "2026-11-29T00:00:00Z" },
	],
});
const snapshot = (plugin: StudioPlugin): PluginStudioSnapshot => ({ plugins: [plugin] });
let root: Root | undefined;
let changed: ((snapshot: PluginStudioSnapshot) => void) | undefined;
let command = vi.fn<(tabId: string, args: Record<string, unknown>) => Promise<PluginStudioResult>>();

async function flush() {
	await act(async () => {
		for (let i = 0; i < 4; i++) await Promise.resolve();
	});
}
function props(element: object): Record<string, (event?: unknown) => void> {
	const key = Object.getOwnPropertyNames(element).find(name => name.startsWith("__reactProps$"));
	const record = element as Record<string, unknown>;
	return key ? (record[key] as Record<string, (event?: unknown) => void>) : {};
}
function button(label: string): HTMLButtonElement {
	const found = [...document.querySelectorAll("button")].find(item => item.textContent === label);
	if (!found) throw new Error(`Missing button: ${label}`);
	return found as unknown as HTMLButtonElement;
}
async function mount() {
	const container = document.createElement("div");
	document.body.append(container);
	root = createRoot(container as unknown as globalThis.Element);
	await act(async () => {
		root?.render(
			<I18nProvider>
				<PluginStudio />
			</I18nProvider>,
		);
	});
	await flush();
}

beforeEach(() => {
	changed = undefined;
	useTabsStore.setState({
		tabs: [{ id: "t1", cwd: "/w", status: "ready", kind: "agent", unreadDone: false }],
		activeTabId: "t1",
	});
	deleteSessionRuntime("t1");
	usePluginStudioStore.getState().show("t1");
	command = vi.fn(async (_tabId: string, args: Record<string, unknown>) => ({
		snapshot: snapshot(draft("v1")),
		...(args.action === "read" ? { plugin: draft(String(args.revision)) } : {}),
	}));
	const bridgeWindow = window as unknown as { omp: unknown };
	bridgeWindow.omp = {
		pluginStudio: {
			command,
			onChanged: (callback: typeof changed) => {
				changed = callback;
				return () => {
					changed = undefined;
				};
			},
		},
	};
	activation.capture.mockReturnValue({ tabId: "t1", sessionId: "s1" });
	activation.handle.mockReset();
});
afterEach(async () => {
	await act(async () => {
		root?.unmount();
	});
	root = undefined;
	usePluginStudioStore.getState().close();
	deleteSessionRuntime("t1");
	document.body.innerHTML = "";
});

describe("PluginStudio", () => {
	it("renders source as text and exports the reviewed immutable revision", async () => {
		await mount();
		expect(document.querySelector("pre")?.textContent).toBe("<script>untrusted-v1</script>");
		expect(document.querySelector("script")).toBeNull();
		await act(async () => {
			props(button("Export package")).onClick();
		});
		expect(command).toHaveBeenCalledWith("t1", { action: "export", id: "quick-brief", revision: "v1" });
	});

	it("discards an older read when a changed snapshot advances the draft", async () => {
		const stale = Promise.withResolvers<PluginStudioResult>();
		command.mockImplementation(async (_tabId, args) =>
			args.action === "read" && args.revision === "v1"
				? stale.promise
				: { snapshot: snapshot(draft("v2")), ...(args.action === "read" ? { plugin: draft("v2") } : {}) },
		);
		// Start with v1; the newer onChanged must supersede the pending source request.
		command.mockImplementationOnce(async () => ({ snapshot: snapshot(draft("v1")) }));
		await mount();
		await act(async () => {
			changed?.(snapshot(draft("v2")));
		});
		await flush();
		expect(document.querySelector("pre")?.textContent).toContain("untrusted-v2");
		await act(async () => {
			stale.resolve({ snapshot: snapshot(draft("v1")), plugin: draft("v1") });
		});
		await flush();
		expect(document.querySelector("pre")?.textContent).toContain("untrusted-v2");
	});

	it("blocks apply during a turn or when another tab is active", async () => {
		await mount();
		const session = sessionRuntimeStore<SessionStore>("t1", "session")!;
		await act(async () => {
			session.setState({ isStreaming: true });
		});
		expect(button("Apply this version").disabled).toBe(true);
		await act(async () => {
			session.setState({ isStreaming: false });
			useTabsStore.setState({ activeTabId: "t2" });
		});
		expect(button("Apply this version").disabled).toBe(true);
		await act(async () => {
			props(button("Apply this version")).onClick();
		});
		expect(command.mock.calls.some(([, args]) => args.action === "apply")).toBe(false);
	});

	it("locks duplicate apply clicks and retains the captured activation origin", async () => {
		const pending = Promise.withResolvers<PluginStudioResult>();
		await mount();
		command.mockImplementation(async (_tabId, args) =>
			args.action === "apply" ? pending.promise : { snapshot: snapshot(draft("v1")) },
		);
		await act(async () => {
			const click = props(button("Apply this version")).onClick;
			click();
			click();
		});
		expect(command.mock.calls.filter(([, args]) => args.action === "apply")).toHaveLength(1);
		await act(async () => {
			useTabsStore.setState({ activeTabId: "t2" });
			pending.resolve({
				snapshot: snapshot(draft("v1")),
				pluginId: "quick-brief@studio",
				activation: "restart-required",
			});
		});
		await flush();
		expect(activation.handle).toHaveBeenCalledWith(
			"restart-required",
			{ pluginId: "quick-brief@studio", expected: "enabled" },
			{ tabId: "t1", sessionId: "s1" },
		);
	});
});
