import { afterEach, describe, expect, it } from "vitest";
import { useExtensionUiStore, watchSignInRequests } from "./extension-ui";
import { deleteSessionRuntime, sessionRuntimeStore } from "./session-runtime-context";
import { createTabRuntime } from "./tab-runtime";

afterEach(() => useExtensionUiStore.getState().clearAll());

describe("watchSignInRequests", () => {
	it("removes only the sign-in dialogs that appeared during the watched sign-in", () => {
		const store = useExtensionUiStore.getState();
		// Already open before this sign-in starts: another flow's (MCP re-authorization) browser step.
		store.pushRequest({
			type: "extension_ui_request",
			id: "mcp",
			method: "open_url",
			url: "https://example.test/mcp",
		});

		const dismiss = watchSignInRequests();
		store.pushRequest({
			type: "extension_ui_request",
			id: "open",
			method: "open_url",
			url: "https://example.test/auth",
		});
		store.pushRequest({
			type: "extension_ui_request",
			id: "code",
			method: "input",
			title: "Code",
			authCodeFor: "open",
		});
		store.pushRequest({
			type: "extension_ui_request",
			id: "key",
			method: "input",
			title: "API key",
			loginPromptFor: "open",
		});
		store.pushRequest({ type: "extension_ui_request", id: "plain", method: "input", title: "Name the branch" });
		dismiss();

		expect(useExtensionUiStore.getState().pendingRequests.map(request => request.id)).toEqual(["mcp", "plain"]);
	});

	it("does not close a browser request started in a different tab during sign-in", () => {
		createTabRuntime("sign-in-owner");
		createTabRuntime("sign-in-other");
		try {
			const owner = sessionRuntimeStore<ReturnType<typeof useExtensionUiStore.getState>>(
				"sign-in-owner",
				"extensionUi",
			)!;
			const other = sessionRuntimeStore<ReturnType<typeof useExtensionUiStore.getState>>(
				"sign-in-other",
				"extensionUi",
			)!;
			const dismiss = watchSignInRequests("sign-in-owner");
			owner.getState().pushRequest({
				type: "extension_ui_request",
				id: "provider",
				method: "open_url",
				url: "https://example.test/provider",
			});
			other.getState().pushRequest({
				type: "extension_ui_request",
				id: "mcp",
				method: "open_url",
				url: "https://example.test/mcp",
			});
			dismiss();
			expect(owner.getState().pendingRequests).toEqual([]);
			expect(other.getState().pendingRequests.map(request => request.id)).toEqual(["mcp"]);
		} finally {
			deleteSessionRuntime("sign-in-owner");
			deleteSessionRuntime("sign-in-other");
		}
	});
});
