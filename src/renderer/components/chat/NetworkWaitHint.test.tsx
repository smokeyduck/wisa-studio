import { parseHTML } from "linkedom";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NETWORK_LOOKUP_PREF, type NetworkStatus } from "../../../shared/network-status";
import { I18nProvider, translate } from "../../lib/i18n";
import { en } from "../../locales/en";
import { ru } from "../../locales/ru";
import { th } from "../../locales/th";
import { vi as vietnamese } from "../../locales/vi";
import { zh } from "../../locales/zh";
import { useToastStore } from "../../stores/toast";
import { NetworkWaitHint } from "./NetworkWaitHint";

vi.mock("../../lib/motion", () => ({ prefersReducedMotion: () => true, animateSurface: () => undefined }));

const { document, window, Event, HTMLElement, Element, Node } = parseHTML("<html><body></body></html>");
Object.assign(globalThis, {
	document,
	window,
	Event,
	HTMLElement,
	Element,
	Node,
	IS_REACT_ACT_ENVIRONMENT: true,
});
Object.defineProperty(window, "getComputedStyle", { configurable: true, value: () => ({ overflow: "auto" }) });
const bridge = window as unknown as { omp: unknown };
let root: Root | undefined;
let container: HTMLElement;
let changed: (() => void) | undefined;
let online: boolean;
const unsubscribe = vi.fn();
const networkStatus = vi.fn<() => Promise<NetworkStatus>>();
const save = vi.fn<() => Promise<void>>();

beforeEach(() => {
	vi.useFakeTimers();
	online = true;
	vi.stubGlobal("navigator", {
		get onLine() {
			return online;
		},
		language: "en",
	});
	vi.stubGlobal("localStorage", { getItem: () => "en", setItem: vi.fn() });
	vi.stubGlobal(
		"fetch",
		vi.fn(() => {
			throw new Error("Renderer must not perform external requests");
		}),
	);
	networkStatus.mockReset().mockResolvedValue({ state: "unavailable" });
	save.mockReset().mockResolvedValue(undefined);
	unsubscribe.mockReset();
	bridge.omp = {
		system: {
			networkStatus,
			onNetworkStatusChanged: (callback: () => void) => {
				changed = callback;
				return unsubscribe;
			},
		},
		prefs: { get: async () => undefined, set: save },
	};
	container = document.createElement("div") as unknown as HTMLElement;
	document.body.appendChild(container as never);
	root = createRoot(container as unknown as Element);
});

afterEach(async () => {
	await act(async () => root?.unmount());
	root = undefined;
	container.remove();
	changed = undefined;
	useToastStore.setState({ toasts: [] });
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

async function render(elapsedSeconds = 30, startedAt = 3000) {
	await act(async () => {
		root?.render(
			<I18nProvider>
				<NetworkWaitHint startedAt={startedAt} elapsedSeconds={elapsedSeconds} stalled={elapsedSeconds >= 90} />
			</I18nProvider>,
		);
	});
}

async function click(label: string) {
	const button = Array.from(document.querySelectorAll("button")).find(node => node.textContent === label);
	expect(button).toBeTruthy();
	await act(async () => {
		button?.dispatchEvent(new Event("click", { bubbles: true }));
	});
}

function deferred<T>() {
	return Promise.withResolvers<T>();
}

describe("NetworkWaitHint", () => {
	it("uses a stable seeded variant per 20-second bucket and preserves watchdog guidance", async () => {
		await render(30);
		expect(container.textContent).toBe(translate("chat.awaitingModel.slow"));
		await render(39);
		expect(container.textContent).toBe(translate("chat.awaitingModel.slow"));
		await render(40);
		expect(container.textContent).toBe(translate("chat.awaitingModel.slow1"));
		await render(90);
		expect(container.textContent).toContain(translate("chat.awaitingModel.stalled"));
		expect(container.querySelector("[aria-live]")).toBeNull();
	});

	it("works with an old harness without the system API", async () => {
		bridge.omp = {};
		await render();
		expect(container.textContent).toBe(translate("chat.awaitingModel.slow"));
	});

	it("shows international network names and ASN without claiming an outage", async () => {
		networkStatus.mockResolvedValue({ state: "identified", name: "Deutsche Telekom / 日本", asn: 3320 });
		await render();
		expect(container.textContent).toContain("Deutsche Telekom / 日本");
		expect(container.textContent).toContain("AS3320");
		expect(container.querySelector("[title]")?.getAttribute("title")).toContain("VPNs/proxies");
		expect(container.querySelector("[title]")?.getAttribute("title")).toContain("not an outage diagnosis");
	});

	it("reports local offline state without a joke or lookup and refreshes on reconnect", async () => {
		online = false;
		await render(100);
		expect(container.textContent).toBe(translate("chat.network.offline"));
		expect(networkStatus).not.toHaveBeenCalled();
		online = true;
		await act(async () => {
			window.dispatchEvent(new Event("online"));
		});
		expect(networkStatus).toHaveBeenCalledTimes(1);
		await act(async () => {
			vi.advanceTimersByTime(30_000);
		});
		expect(networkStatus).toHaveBeenCalledTimes(2);
		online = false;
		await act(async () => {
			window.dispatchEvent(new Event("offline"));
		});
		expect(container.textContent).toBe(translate("chat.network.offline"));
	});

	it("also respects offline reported by the host", async () => {
		networkStatus.mockResolvedValue({ state: "offline" });
		await render(100);
		expect(container.textContent).toBe(translate("chat.network.offline"));
	});

	it("does not save or lookup on cancel; explicit confirmation saves before querying", async () => {
		networkStatus.mockResolvedValue({ state: "consent-required" });
		await render();
		await click(translate("chat.network.identify"));
		expect(document.querySelector('[role="dialog"]')?.textContent).toContain("https://ip.guide/");
		expect(document.body.textContent).toContain("public IP");
		await click(translate("common.cancel"));
		expect(save).not.toHaveBeenCalledWith(NETWORK_LOOKUP_PREF, expect.anything());
		expect(networkStatus).toHaveBeenCalledTimes(1);
		await click(translate("chat.network.identify"));
		const pendingSave = deferred<void>();
		save.mockReturnValueOnce(pendingSave.promise);
		await click(translate("chat.network.consentConfirm"));
		expect(save).toHaveBeenCalledWith(NETWORK_LOOKUP_PREF, true);
		expect(networkStatus).toHaveBeenCalledTimes(1);
		const busyButtons = Array.from(document.querySelectorAll("button")).filter(
			node => node.textContent === translate("chat.network.busy"),
		);
		expect(busyButtons.length).toBeGreaterThan(0);
		expect(busyButtons.every(node => node.hasAttribute("disabled"))).toBe(true);
		networkStatus.mockResolvedValue({ state: "identified", name: "Orange", asn: 3215 });
		await act(async () => {
			pendingSave.resolve();
		});
		expect(networkStatus).toHaveBeenCalledTimes(2);
		expect(container.textContent).toContain("Orange");
		expect(fetch).not.toHaveBeenCalled();
	});

	it("keeps consent closed to lookup on save failure and reports the error", async () => {
		networkStatus.mockResolvedValue({ state: "disabled" });
		save.mockRejectedValue(new Error("Preference write failed"));
		await render();
		await click(translate("chat.network.identify"));
		await click(translate("chat.network.consentConfirm"));
		expect(networkStatus).toHaveBeenCalledTimes(1);
		expect(document.querySelector('[role="dialog"]')).not.toBeNull();
		expect(useToastStore.getState().toasts.at(-1)?.message).toContain("Preference write failed");
	});

	it("hides a revoked name immediately and ignores an older in-flight answer", async () => {
		networkStatus.mockResolvedValue({ state: "identified", name: "Comcast", asn: 7922 });
		await render();
		const stale = deferred<NetworkStatus>();
		networkStatus.mockReturnValueOnce(stale.promise);
		await act(async () => {
			vi.advanceTimersByTime(30_000);
		});
		const revoked = deferred<NetworkStatus>();
		networkStatus.mockReturnValueOnce(revoked.promise);
		await act(async () => {
			changed?.();
		});
		expect(container.textContent).not.toContain("Comcast");
		await act(async () => {
			stale.resolve({ state: "identified", name: "Stale provider", asn: 1 });
		});
		expect(container.textContent).not.toContain("Stale provider");
		await act(async () => {
			revoked.resolve({ state: "disabled" });
		});
		expect(container.textContent).toContain(translate("chat.network.identify"));
	});

	it("cleans subscriptions, polling and pending queries on unmount", async () => {
		const pending = deferred<NetworkStatus>();
		networkStatus.mockReturnValue(pending.promise);
		await render();
		await act(async () => {
			root?.unmount();
		});
		root = undefined;
		expect(unsubscribe).toHaveBeenCalledTimes(1);
		await act(async () => {
			pending.resolve({ state: "identified", name: "Too late", asn: 1 });
			window.dispatchEvent(new Event("online"));
			vi.advanceTimersByTime(60_000);
		});
		expect(networkStatus).toHaveBeenCalledTimes(1);
		expect(container.textContent).toBe("");
	});

	it("does not query after an in-flight consent save finishes after unmount", async () => {
		networkStatus.mockResolvedValue({ state: "disabled" });
		const pendingSave = deferred<void>();
		save.mockReturnValue(pendingSave.promise);
		await render();
		await click(translate("chat.network.identify"));
		await click(translate("chat.network.consentConfirm"));
		await act(async () => {
			root?.unmount();
		});
		root = undefined;
		await act(async () => {
			pendingSave.resolve();
		});
		expect(networkStatus).toHaveBeenCalledTimes(1);
	});

	it("provides all five locales with equivalent placeholders", () => {
		const keys = Object.keys(en).filter(
			key =>
				key.startsWith("chat.network.") ||
				key.startsWith("chat.awaitingModel.slow") ||
				key.startsWith("chat.awaitingModel.network") ||
				key === "chat.awaitingModel.stalled" ||
				key.startsWith("settings.gui.networkLookup"),
		);
		for (const locale of [vietnamese, zh, ru, th]) {
			for (const key of keys) {
				expect(locale[key], key).toBeTruthy();
				expect(locale[key]?.match(/\{\w+\}/g)?.sort() ?? [], key).toEqual(en[key]?.match(/\{\w+\}/g)?.sort() ?? []);
			}
		}
	});
});
