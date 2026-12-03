import { EventEmitter } from "node:events";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_AGENT_NOTCH_SETTINGS } from "../shared/agent-notch";
import type { NotchPanelState } from "../shared/notch-panel";
import { createNotchPanel } from "./notch-panel";

const mocks = vi.hoisted(() => ({
	listeners: new Map<string, (...args: unknown[]) => void>(),
	send: vi.fn(),
	destroy: vi.fn(),
	loadFile: vi.fn().mockResolvedValue(undefined),
	frame: {},
}));
vi.mock("electron", () => ({
	BrowserWindow: class extends EventEmitter {
		webContents = Object.assign(new EventEmitter(), {
			send: mocks.send,
			mainFrame: mocks.frame,
			setWindowOpenHandler: vi.fn(),
		});
		setBounds = vi.fn();
		setAlwaysOnTop = vi.fn();
		isDestroyed = () => false;
		showInactive = vi.fn();
		hide = vi.fn();
		destroy = mocks.destroy;
		loadFile = mocks.loadFile;
	},
	ipcMain: {
		on: (name: string, callback: (...args: unknown[]) => void) => mocks.listeners.set(name, callback),
		removeListener: (name: string) => mocks.listeners.delete(name),
	},
	screen: {
		getAllDisplays: () => [{ id: 1, workArea: { x: 0, y: 0, width: 1440, height: 900 } }],
		on: vi.fn(),
		removeListener: vi.fn(),
	},
	globalShortcut: { register: vi.fn(), unregister: vi.fn() },
	shell: { beep: vi.fn() },
}));
let panel: ReturnType<typeof createNotchPanel> | undefined;
afterEach(() => {
	panel?.dispose();
	panel = undefined;
	vi.clearAllMocks();
});
function setup(enabled = true) {
	panel = createNotchPanel({
		settings: { ...DEFAULT_AGENT_NOTCH_SETTINGS, enabled, sounds: false },
		labels: {},
		onOpen: vi.fn(),
		onDisable: vi.fn(),
	});
	return panel;
}
function state(): NotchPanelState {
	return mocks.send.mock.calls.at(-1)![1] as NotchPanelState;
}
function snapshot(session: string, status: string, fields: Record<string, unknown> = {}) {
	panel!.send({ hook_event_name: "WisaSnapshot", session_id: session, _agent: "wisa", status, ...fields });
}

describe("portable Notch session lifecycle", () => {
	it("does not load a renderer while disabled and restores the panel when enabled again", () => {
		const runtime = setup(false);
		expect(mocks.loadFile).not.toHaveBeenCalled();
		runtime.configure({ ...DEFAULT_AGENT_NOTCH_SETTINGS, enabled: true });
		snapshot("running", "working");
		expect(mocks.loadFile).toHaveBeenCalledTimes(1);
		expect(state().sessions.map(session => session.id)).toEqual(["running"]);
		runtime.configure({ ...DEFAULT_AGENT_NOTCH_SETTINGS, enabled: false });
		expect(mocks.destroy).toHaveBeenCalledTimes(1);
		runtime.configure({ ...DEFAULT_AGENT_NOTCH_SETTINGS, enabled: true });
		expect(mocks.loadFile).toHaveBeenCalledTimes(2);
		expect(state().sessions).toEqual([]);
	});

	it("distinguishes idle, completed and failed, with attention before running sessions", () => {
		setup();
		snapshot("idle", "idle");
		snapshot("done", "done");
		snapshot("running", "retrying", { running: true, started_at: 1000, provider: "gateway", model: "Claude" });
		snapshot("failed", "failed", { detail: "Rate limited" });
		expect(state().sessions.map(session => [session.id, session.phase])).toEqual([
			["failed", "failed"],
			["running", "retrying"],
			["done", "done"],
			["idle", "idle"],
		]);
		expect(state().sessions[1]).toMatchObject({
			agent: "wisa",
			provider: "gateway",
			model: "Claude",
			startedAt: 1000,
		});
		snapshot("running", "compacting", { provider: "google", model: "Gemini", started_at: 1000 });
		expect(state().sessions.find(session => session.id === "running")).toMatchObject({
			phase: "compacting",
			provider: "google",
			model: "Gemini",
			running: true,
			startedAt: 1000,
		});
		snapshot("running", "idle");
		expect(state().sessions.find(session => session.id === "running")).toMatchObject({
			phase: "idle",
			provider: "",
			model: "",
			startedAt: null,
		});
	});
	it("retains an exact pending approval across snapshots and removes it on session close", () => {
		const runtime = setup();
		const reply = vi.fn();
		snapshot("a", "working");
		runtime.send(
			{
				hook_event_name: "PermissionRequest",
				session_id: "a",
				_agent: "wisa",
				_request_id: "approval",
				tool_name: "bash",
				tool_input: { command: "pwd" },
			},
			reply,
		);
		const request = state().requests[0]!;
		snapshot("a", "failed", { detail: "Provider unavailable" });
		expect(state().sessions[0]).toMatchObject({ phase: "waiting", waiting: true });
		expect(state().requests[0]).toEqual(request);
		expect(reply).not.toHaveBeenCalled();
		runtime.send({ hook_event_name: "SessionEnd", session_id: "a", _agent: "wisa" });
		expect(state().sessions).toEqual([]);
		expect(state().requests).toEqual([]);
		expect(reply).not.toHaveBeenCalled();
	});
});
