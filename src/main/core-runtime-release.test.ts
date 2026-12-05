import { describe, it } from "vitest";
import { coreReleaseRoot, runCoreRegression } from "./core-release-test-utils";

const testDir = "packages/coding-agent/test";
const timeout = 20_000;

function regression(summary: string, file: string, title: RegExp, passed: number): void {
	it(summary, () => runCoreRegression(`${testDir}/${file}`, title, passed), timeout);
}

const windows = process.platform === "win32";

describe.skipIf(!coreReleaseRoot)("pinned Core MCP and LSP runtime", () => {
	regression(
		"scopes MCP discovery by platform and permitted name",
		"mcp-discovery-scope.test.ts",
		/platforms: a server listed only for another OS is skipped and reported|platforms: an enable by name outranks the skip|allowedServers loads only the named servers from every source/,
		3,
	);
	regression(
		"updates the platform override without rewriting MCP entries",
		"mcp-command-toggle.test.ts",
		/enabling a server skipped on this platform records the enable|disabling a server enabled past its platforms drops the allowlist entry/,
		2,
	);
	regression(
		"keeps RPC UI MCP mounting scoped across mutations and reports user LSP policy",
		"rpc-settings-runtime-policies.test.ts",
		/rpc-ui scopes mounted MCP tools across startup and mutations and reports operator LSP settings/,
		1,
	);
	regression(
		"reopens legacy MCP listeners with and without a resume cursor",
		"mcp-host/upstream-http.test.ts",
		/opens a fresh GET for an established listener with no cursor|keeps polling a server that primes each listener with an event id and closes it|stops reopening a listener that repeatedly closes without messages/,
		3,
	);
	regression(
		"classifies a real discover-first stdio peer as modern",
		"mcp-host/upstream-probe.test.ts",
		/classifies a server that pins its era to the first request as modern/,
		1,
	);
	regression(
		"shares the modern stdio process and isolates handshake-era peers",
		"mcp-host/integration-local.test.ts",
		/two managers on one modern stdio config share a single server process|a handshake-era server runs once per calling manager/,
		2,
	);
	regression(
		"gates project LSP configuration and binary resolution per session",
		"lsp/source-policy.test.ts",
		/projectConfig: false ignores servers defined by project config files|localBinaries: false never resolves a server from a project bin directory|sessions with different policies on one cwd never share a cached config/,
		3,
	);
	regression(
		"finds the LSP root for an external file without using its local binary",
		"lsp/nested-root-config.test.ts",
		/finds the marker above a file outside the cwd but never runs that project's local binary/,
		1,
	);
	regression(
		"reports LSP indexing rather than empty successful diagnostics",
		"tools/lsp-regressions.test.ts",
		/reports a server still importing its project instead of OK, and shows the import in status/,
		1,
	);
	regression(
		"renames links without changing referents and closes the old LSP document",
		"tools/lsp-regressions.test.ts",
		/rename_file moves the final symlink itself|rename_file closes the open document when the workspace is reached through a link|rename_file moves a dangling final symlink/,
		3,
	);
	regression(
		"reports differing LSP identity inputs without exposing values",
		"daemon/lsp-identity-split.test.ts",
		/names the inputs that split a server from a reserved one of the same command, never their values/,
		1,
	);
});

describe.skipIf(!coreReleaseRoot)("pinned Core process and runtime", () => {
	it.skipIf(windows || process.getuid?.() === 0)(
		"reports OS denial of a daemon socket without starting a daemon",
		() =>
			runCoreRegression(
				`${testDir}/daemon/client.test.ts`,
				/reports a denied daemon socket without waiting for startup or launching a daemon/,
			),
		timeout,
	);
	regression(
		"backs off when a daemon fails to start",
		"daemon/client.test.ts",
		/reports a daemon that fails to start and backs off instead of respawning it per dial/,
		1,
	);
	regression(
		"arbitrates concurrent daemon startup and recognizes a live handover",
		"daemon/launch.test.ts",
		/admits one of many concurrent launchers|admits one of many launchers taking over the same stale claim|reports a fresh record naming a live process|ignores a missing, stale or dead record/,
		4,
	);
	regression(
		"retakes service leases without assigning a notification owner",
		"tools/proc-service.test.ts",
		/retakes the lease of a service adopted without an owner|gives back a retaken lease when the name now holds another ownerless service/,
		2,
	);
	it.skipIf(windows)(
		"keeps session stop hooks and omits invalid adoption advice",
		() =>
			runCoreRegression(
				`${testDir}/agent-session-leftover-processes.test.ts`,
				/does not suggest adopting leftovers as services when service launch is disabled|still runs session_stop hooks when listing the leftovers throws/,
				2,
			),
		timeout,
	);
	regression(
		"bounds a blocked RPC spool and removes pending output on close failure",
		"rpc-output-limits.test.ts",
		/rejects overflow before a UTF-8 spool exceeds its byte budget|keeps serving a reader that drains slower than output arrives|fails close when a connected reader stops draining|lets close finish for a reader that keeps draining slowly/,
		4,
	);
	regression(
		"merges lagging RPC deltas without reordering other frames",
		"rpc-output.test.ts",
		/merges streamed increments per block while the reader lags, keeping every other frame in order/,
		1,
	);
	regression(
		"holds and releases live-call power assertions according to the active RPC session",
		"rpc-live.test.ts",
		/honors sleep prevention only after connection and until explicit stop|stopping during startup does not acquire an assertion/,
		4,
	);
	regression(
		"expires a pending embedding load and retries on a fresh daemon connection",
		"mnemopi-embed-init-deadline.test.ts",
		/fails a model load whose worker never reports ready|retries a timed-out model load on a fresh daemon connection/,
		2,
	);
	it(
		"reinstalls a partial runtime after probing all required packages",
		() =>
			runCoreRegression(
				"packages/utils/test/runtime-install.test.ts",
				/probes every listed package before trusting a partial install/,
			),
		timeout,
	);
	regression(
		"passes configured Python environment names but never provider keys",
		"core/python-kernel-env.test.ts",
		/keeps configured passthrough names and prefixes, but never denylisted keys or everything via a blank prefix/,
		1,
	);
	regression(
		"overrides worker reuse per pool without changing other pools",
		"task/workpool.test.ts",
		/per-pool freshAgents overrides the setting for that pool only/,
		1,
	);
	regression(
		"bounds newest shell replay records and removes expanded values from saved traces",
		"bash-executor.test.ts",
		/bounds the replay history a persisted trace keeps|persists a trace without the values the run expanded|does not persist a trace that ran script text read at run time/,
		4,
	);
});
