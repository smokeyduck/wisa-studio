import { parseHTML } from "linkedom";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { RpcCommand, RpcResponse, RpcTerminalShell } from "../../../shared/rpc-types";
import { I18nProvider } from "../../lib/i18n";
import { useTabsStore } from "../../stores/tabs";
import { useTerminalsStore } from "../../stores/terminals";
import { TerminalPanel } from "./TerminalPanel";

// The terminal store loads xterm even if this fixture never opens a viewport.
vi.hoisted(() => {
	(globalThis as Record<string, unknown>).self = globalThis;
});

const { document, window, Event, HTMLElement, Node } = parseHTML("<html><body></body></html>");
const ok = (command: string, data?: unknown): RpcResponse => ({ type: "response", command, success: true, data });
const profiles: RpcTerminalShell[] = [
	{ id: "pwsh", path: "C:\\Program Files\\PowerShell\\7\\pwsh.exe" },
	{ id: "powershell", path: "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe" },
	{ id: "cmd", path: "C:\\Windows\\System32\\cmd.exe" },
];
let host: HTMLElement;
let root: Root;

beforeEach(() => {
	vi.stubGlobal("document", document);
	vi.stubGlobal("window", window);
	vi.stubGlobal("Event", Event);
	vi.stubGlobal("HTMLElement", HTMLElement);
	vi.stubGlobal("Node", Node);
	vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
	host = document.createElement("div") as unknown as HTMLElement;
	document.body.appendChild(host as never);
	root = createRoot(host);
});

afterEach(async () => {
	await act(async () => root.unmount());
	host.remove();
	useTabsStore.getState().reset();
	useTerminalsStore.setState({ byTab: {}, reveal: null });
	vi.unstubAllGlobals();
});

function setStatus(status: "starting" | "ready") {
	useTabsStore.setState({
		tabs: [{ id: "agent-tab", cwd: "C:\\work", status, kind: "agent", unreadDone: false }],
		activeTabId: "agent-tab",
		bundles: new Map(),
	});
}

async function mount(discover: () => Promise<RpcResponse>, status: "starting" | "ready" = "ready") {
	const commandForTab = vi.fn(async (_tabId: string, command: RpcCommand) => {
		if (command.type === "terminal_shells") return discover();
		if (command.type === "terminal_list") return ok(command.type, { terminals: [] });
		return ok(command.type);
	});
	Object.assign(window, {
		omp: {
			initialLanguagePreference: "en",
			rpc: { commandForTab },
			prefs: { get: async () => undefined, set: async () => {} },
		},
	});
	setStatus(status);
	await act(async () => {
		root.render(
			<I18nProvider>
				<TerminalPanel />
			</I18nProvider>,
		);
	});
	const picker = host.querySelector("select");
	const newShell = host.querySelector<HTMLButtonElement>('button[aria-label="New shell"]');
	if (!picker || !newShell) throw new Error("Missing Terminal shell controls");
	return { picker, newShell, commandForTab };
}

async function clickNewShell(button: HTMLButtonElement) {
	await act(async () => button.dispatchEvent(new Event("click", { bubbles: true })));
}

it("shows the discovered Windows profiles without Git Bash and opens the exact cmd executable selected", async () => {
	const { picker, newShell, commandForTab } = await mount(
		async () => ok("terminal_shells", { shells: profiles }),
		"starting",
	);
	expect(newShell.disabled).toBe(true);
	await act(async () => setStatus("ready"));
	expect(host.textContent).toContain("No terminal open");
	expect([...picker.options].map(option => option.textContent)).toEqual([
		"System default",
		"PowerShell",
		"Windows PowerShell",
		"Command Prompt (cmd)",
	]);
	const cmd = picker.options[3];
	cmd.selected = true;
	await act(async () => picker.dispatchEvent(new Event("change", { bubbles: true })));
	await clickNewShell(newShell);
	expect(commandForTab).toHaveBeenCalledWith("agent-tab", { type: "terminal_open", shellPath: profiles[2].path });
});

it("keeps the system default visible and usable when Core returns no profiles", async () => {
	const { picker, newShell, commandForTab } = await mount(async () => ok("terminal_shells", { shells: [] }));
	expect(picker.value).toBe("");
	expect(picker.options[0].textContent).toBe("System default");
	expect(newShell.textContent).toBe("New shell");
	expect(newShell.disabled).toBe(false);
	await clickNewShell(newShell);
	expect(commandForTab).toHaveBeenCalledWith("agent-tab", { type: "terminal_open" });
});

it.each(["Core response", "IPC rejection"])(
	"keeps the default usable and reports a discovery failure: %s",
	async kind => {
		const discovery = Promise.withResolvers<RpcResponse>();
		const { newShell, commandForTab } = await mount(() => discovery.promise);
		expect(newShell.disabled).toBe(false);
		await clickNewShell(newShell);
		expect(commandForTab).toHaveBeenCalledWith("agent-tab", { type: "terminal_open" });
		const error = "Windows shell discovery did not complete";
		await act(async () => {
			if (kind === "IPC rejection") discovery.reject(new Error(error));
			else discovery.resolve({ type: "response", command: "terminal_shells", success: false, error });
		});
		expect(host.querySelector('[role="status"]')?.textContent).toBe(`Couldn't list available shells: ${error}`);
		expect(newShell.disabled).toBe(false);
	},
);
