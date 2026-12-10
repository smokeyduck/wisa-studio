/**
 * Contract tests for the usage row segments added in phase B1 (plan/17 §7.3):
 * TTFT rides the message object (sibling of duration), timestamp renders as
 * HH:MM. Both must only appear when the message actually carries them.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { LOCAL_MODEL_PROVIDER } from "../../../shared/local-models";
import type { AgentMessage } from "../../../shared/rpc-types";
import { I18nProvider } from "../../lib/i18n";
import { useSettingsStore } from "../../stores/settings";
import { UsageRow } from "./UsageRow";

function render(message: AgentMessage): string {
	return renderToStaticMarkup(
		<I18nProvider>
			<UsageRow message={message} />
		</I18nProvider>,
	);
}

const baseMessage: AgentMessage = {
	role: "assistant",
	content: [{ type: "text", text: "answer" }],
	model: "kimi-k3",
	duration: 2400,
	usage: { input: 1200, output: 300, cacheRead: 0, cacheWrite: 0, cost: { total: 0.002 } },
};

// zustand SSR note: useSyncExternalStore's server snapshot is the store's
// INITIAL state, so setState is invisible to renderToStaticMarkup. The tests
// drive the store gate by temporarily mutating the initial-state object
// (restored after each test) — no module mocks.
const initial = useSettingsStore.getInitialState();

beforeEach(() => {
	initial.showTokenUsage = true;
});

afterEach(() => {
	initial.showTokenUsage = false;
});

describe("provider-reported usage", () => {
	it("keeps missing Kiro token counts unknown while showing committed credits", () => {
		const html = render({
			...baseMessage,
			usage: {
				input: 0,
				output: 0,
				cacheRead: 0,
				cacheWrite: 0,
				tokensMissing: true,
				credits: { cost: 2, committedCost: 1.25 },
				cost: { total: 0 },
			},
		});
		expect(html).toContain("Credits: 1.25");
		expect(html).toContain('title="— uncached input tokens"');
		expect(html).toContain('title="— output tokens"');
		expect(html).not.toContain("Output throughput");
		expect(html).not.toContain("Request cost");
	});
	it("shows Copilot AI credits without treating a missing billing frame as zero", () => {
		const metered = render({ ...baseMessage, usage: { input: 10, output: 20, aiu: { nano: 1250000000 } } });
		expect(metered).toContain("AIU: 1.25");
		const missing = render({ ...baseMessage, usage: { input: 10, output: 20, aiuMissing: true } });
		expect(missing).toContain("AIU: —");
		expect(missing).not.toContain("AIU: 0");
		expect(missing).not.toContain("Request cost");
	});
	it("keeps reported zero credits and ACU visible", () => {
		const html = render({ ...baseMessage, usage: { credits: { committedCost: 0, acuCost: 0 } } });
		expect(html).toContain("Credits: 0");
		expect(html).toContain("ACU: 0");
	});
	it("does not infer throughput when output tokens are absent", () => {
		const html = render({ ...baseMessage, usage: { input: 10 } });
		expect(html).toContain('title="— output tokens"');
		expect(html).not.toContain("Output throughput");
	});
});

describe("UsageRow cache segments", () => {
	it("reports fresh input, reads and writes separately on a cache hit", () => {
		const html = render({ ...baseMessage, usage: { input: 5, output: 1, cacheRead: 340446, cacheWrite: 113477 } });
		expect(html).toContain('title="5 uncached input tokens"');
		expect(html).toContain('title="Cache read: 340,446"');
		expect(html).toContain('title="Cache write: 113,477"');
	});

	it("shows zero reads when the request wrote to the cache", () => {
		const html = render({ ...baseMessage, usage: { input: 5, output: 196, cacheRead: 0, cacheWrite: 198930 } });
		expect(html).toContain('title="Cache read: 0"');
		expect(html).toContain('title="Cache write: 198,930"');
	});

	it("omits both cache segments when neither counter is positive", () => {
		const html = render(baseMessage);
		expect(html).not.toContain("Cache read:");
		expect(html).not.toContain("Cache write:");
	});
});

describe("Model Local cache status", () => {
	const localReply = { ...baseMessage, provider: LOCAL_MODEL_PROVIDER, stopReason: "stop" };

	beforeEach(() => {
		initial.showTokenUsage = false;
	});

	it("shows how much context was reused without enabling token usage", () => {
		const html = render({ ...localReply, usage: { input: 50, output: 20, cacheRead: 14_358 } });
		expect(html).toContain("Cache · Reused 14.4k tokens");
		expect(html).not.toContain("uncached input tokens");
	});

	it("shows a reported miss even though the runtime did not report a cache write", () => {
		const html = render(localReply);
		expect(html).toContain("Cache · Not reused");
		expect(html).toContain("if the same context is still cached");
	});

	it.each([
		{ ...localReply, provider: "openai" },
		{ ...localReply, stopReason: "aborted" },
		{ ...localReply, stopReason: "toolUse" },
		{ ...localReply, usage: { input: 1200, output: 20 } },
		{ ...localReply, usage: { input: 0, output: 20, cacheRead: 0 } },
	])("does not infer a local cache result without reliable reply usage (%#)", message => {
		expect(render(message)).toBe("");
	});
});

describe("UsageRow reasoning tokens", () => {
	it("shows the reasoning breakdown in the output tooltip without adding to the displayed output total", () => {
		const html = render({ ...baseMessage, usage: { input: 1200, output: 300, reasoningTokens: 240 } });
		expect(html).toContain('title="300 output tokens (240 reasoning tokens)"');
		expect(html).toContain(">300</span>");
		expect(html).not.toContain(">240<");
	});

	it.each([undefined, 0, -1, Number.NaN])("uses the total-only tooltip when reasoning is %s", reasoningTokens => {
		const html = render({ ...baseMessage, usage: { input: 1200, output: 300, reasoningTokens } });
		expect(html).toContain('title="300 output tokens"');
	});
});

describe("UsageRow TTFT and time segments", () => {
	it("renders TTFT when the message carries it", () => {
		const html = render({ ...baseMessage, ttft: 350 });
		expect(html).toContain("TTFT");
	});

	it("omits the TTFT segment when absent", () => {
		const html = render(baseMessage);
		expect(html).not.toContain("TTFT");
	});

	it("renders an HH:MM time from an ISO timestamp", () => {
		const html = render({ ...baseMessage, timestamp: "2026-08-05T14:30:00.000Z" });
		const date = new Date("2026-08-05T14:30:00.000Z");
		const expected = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
		expect(html).toContain(expected);
	});

	it("renders an HH:MM time from epoch-ms", () => {
		const ms = Date.parse("2026-08-05T14:30:00.000Z");
		const html = render({ ...baseMessage, timestamp: ms });
		const date = new Date(ms);
		const expected = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
		expect(html).toContain(expected);
	});

	it("omits the time segment when the timestamp is missing", () => {
		const html = render({ ...baseMessage, ttft: 350 });
		// No timestamp on the message: the row renders other segments but no trailing time chip.
		expect(html).not.toMatch(/>\d{2}:\d{2}</);
	});

	it("stays hidden when showTokenUsage is off (schema default)", () => {
		initial.showTokenUsage = false;
		const html = render({
			...baseMessage,
			usage: { input: 1200, output: 300, reasoningTokens: 240 },
			ttft: 350,
			timestamp: "2026-08-05T14:30:00.000Z",
		});
		expect(html).toBe("");
	});
});
