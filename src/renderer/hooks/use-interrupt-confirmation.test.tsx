import { parseHTML } from "linkedom";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RpcCommand, RpcResponse } from "../../shared/rpc-types";
import { abortActiveTurn } from "../lib/messages";
import { resetTabRoute } from "../lib/tab-routing";
import { focusedTabRpc } from "../lib/tab-rpc";
import type { SessionStore } from "../stores/session";
import {
	deleteSessionRuntime,
	sessionRuntime,
	sessionRuntimeStore,
	setFocusedSessionRuntime,
} from "../stores/session-runtime-context";
import type { SettingsStore } from "../stores/settings";
import { createTabRuntime } from "../stores/tab-runtime";
import { type InterruptConfirmationControls, useInterruptConfirmation } from "./use-interrupt-confirmation";

const { window, document } = parseHTML("<html><body></body></html>");
Object.assign(globalThis, { window, document, IS_REACT_ACT_ENVIRONMENT: true });

const commandForTab = vi.fn(
	async (_tabId: string, command: RpcCommand): Promise<RpcResponse> => ({
		type: "response",
		command: command.type,
		success: true,
	}),
);
Object.assign(window, { omp: { rpc: { commandForTab } } });

let root: Root;
let controls: InterruptConfirmationControls;

function setupTab(tabId: string, confirmInterrupt: boolean) {
	createTabRuntime(tabId);
	const session = sessionRuntimeStore<SessionStore>(tabId, "session")!;
	session.setState({ sessionId: `${tabId}-session`, isStreaming: true, status: "ready" });
	sessionRuntimeStore<SettingsStore>(tabId, "settings")!.setState({ confirmInterrupt });
	return session;
}

beforeEach(async () => {
	resetTabRoute();
	commandForTab.mockClear();
	root = createRoot(document.body as unknown as HTMLElement);
	function Harness() {
		controls = useInterruptConfirmation();
		return null;
	}
	await act(async () => root.render(<Harness />));
});

afterEach(async () => {
	await act(async () => root.unmount());
	deleteSessionRuntime("foreground");
	deleteSessionRuntime("background");
});

describe("Escape interrupt confirmation", () => {
	it("asks only in the focused tab when its policy is enabled and only stops on a positive answer", async () => {
		setupTab("foreground", true);
		setupTab("background", false);
		setFocusedSessionRuntime("background");
		await act(async () => controls.interruptByEscape());
		expect(commandForTab).toHaveBeenCalledExactlyOnceWith("background", { type: "abort" }, undefined);
		expect(controls.confirmation).toBeNull();
		commandForTab.mockClear();

		setFocusedSessionRuntime("foreground");
		await act(async () => controls.interruptByEscape());
		expect(commandForTab).not.toHaveBeenCalled();
		await act(async () => controls.confirmation!.cancel());
		expect(commandForTab).not.toHaveBeenCalled();

		await act(async () => controls.interruptByEscape());
		const confirm = controls.confirmation!.confirm;
		await act(async () => {
			confirm();
			confirm();
		});
		expect(commandForTab).toHaveBeenCalledExactlyOnceWith("foreground", { type: "abort" }, undefined);
	});

	it("dismisses the question after agent_end even when the next turn starts in the same batch", async () => {
		const session = setupTab("foreground", true);
		setFocusedSessionRuntime("foreground");
		await act(async () => controls.interruptByEscape());
		const confirm = controls.confirmation!.confirm;
		await act(async () => {
			session.setState({ isStreaming: false });
			session.setState({ isStreaming: true });
			confirm();
		});
		expect(controls.confirmation).toBeNull();
		expect(commandForTab).not.toHaveBeenCalled();
	});

	it("invalidates a prior confirmation when the user changes tab or the session changes in place", async () => {
		const session = setupTab("foreground", true);
		setupTab("background", true);
		setFocusedSessionRuntime("foreground");
		await act(async () => controls.interruptByEscape());
		const oldTabAnswer = controls.confirmation!.confirm;
		await act(async () => {
			setFocusedSessionRuntime("background");
			setFocusedSessionRuntime("foreground");
			oldTabAnswer();
		});
		expect(controls.confirmation).toBeNull();

		await act(async () => controls.interruptByEscape());
		const oldSessionAnswer = controls.confirmation!.confirm;
		await act(async () => {
			session.setState({ sessionId: "new-session", isStreaming: true });
			oldSessionAnswer();
		});
		expect(controls.confirmation).toBeNull();
		expect(commandForTab).not.toHaveBeenCalled();
	});

	it("does not stop a replacement session before its new state has arrived", async () => {
		setupTab("foreground", true);
		setFocusedSessionRuntime("foreground");
		await act(async () => controls.interruptByEscape());
		const oldAnswer = controls.confirmation!.confirm;
		await act(async () => {
			const switching = sessionRuntime("foreground")!.command({ type: "new_session" });
			oldAnswer();
			await switching;
		});
		expect(controls.confirmation).toBeNull();
		expect(commandForTab).toHaveBeenCalledExactlyOnceWith("foreground", { type: "new_session" }, undefined);
	});

	it("keeps the direct Stop action immediate", async () => {
		setupTab("foreground", true);
		setFocusedSessionRuntime("foreground");
		await abortActiveTurn(focusedTabRpc(), "foreground");
		expect(commandForTab).toHaveBeenCalledExactlyOnceWith("foreground", { type: "abort" }, undefined);
		expect(controls.confirmation).toBeNull();
	});
});
