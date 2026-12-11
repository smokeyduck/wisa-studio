import { describe, it } from "vitest";
import { coreReleaseRoot, runCoreRegression } from "./core-release-test-utils";

const testRoot = "packages/coding-agent/test";

function regression(summary: string, file: string, title: RegExp, passed = 1): void {
	it(summary, () => runCoreRegression(`${testRoot}/${file}`, title, passed), 20_000);
}

describe.skipIf(!coreReleaseRoot)("inherited behavior at the pinned Core desktop boundary", () => {
	regression(
		"masks clipboard credentials, keeps ordinary filenames, and refuses stale sessions",
		"rpc-paste.test.ts",
		/replaces duplicate values with the same session-only reference|keeps ordinary file names verbatim and respects explicit opt-out|refuses a paste captured for a replaced session/,
		3,
	);
	regression(
		"honors literal paste, Escape protection, saved names and pending-choice session ownership",
		"rpc-paste.test.ts",
		/protects on Esc|pastes a declined detection|saves a named secret|protects only for the session when naming|rejects a session switch while the choice/,
		5,
	);
	regression(
		"offers saved secret IDs without exposing their values and invalidates removed IDs",
		"mentions-secrets.test.ts",
		/lists only saved IDs and refreshes the secret scope after a rename|exposes session-only references in the explicit secret scope and hides them when disabled|a metadata request started before invalidation cannot restore a removed ID/,
		3,
	);
	regression(
		"returns only current-session and saved secret IDs to the desktop composer",
		"rpc-paste.test.ts",
		/returns only saved IDs and this session's temporary IDs for secret completion$/,
	);
	regression(
		"streams redacted text and tool arguments without waiting for the end of a block",
		"secrets-provider-stream.test.ts",
		/holds split text and lookaround matches out of deltas and mutable partials|streams redacted text ahead of the block end without showing part of a secret|streams compact redacted tool JSON that the finished arguments extend/,
		3,
	);
	regression(
		"scopes rules by the launcher's agent name and keeps main as the default",
		"cli-agent-name-flag.test.ts",
		/scopes rules to the named agent instead of main|keeps main rule scoping when omitted/,
		2,
	);
	regression(
		"honors the extended prewalk judge deadline and falls back when it expires",
		"agent-session-prewalk-auto.test.ts",
		/with prewalk\.escalateTimeoutMs raised/,
		2,
	);
	regression(
		"persists large Cursor records once and reopens the transcript without replaying missing blobs",
		"session-persistence-cursor-records.test.ts",
		/stores large records once in the blob store and restores them verbatim on load|drops the payload of a turn whose record blob is gone instead of replaying the ref/,
		2,
	);
	regression(
		"uses the first approval answer even when the dialog and an extension race",
		"tools/approval-broker.test.ts",
		/settles once on the dialog's answer|an extension answer racing the dialog's is applied exactly when it was accepted|aborting rejects the request, closes the dialog and turns a late answer away/,
		3,
	);
	regression(
		"loads context at dot-prefixed workspace boundaries but not unrelated hidden ancestors",
		"discovery/claude-md.test.ts",
		/standalone CLAUDE.md discovery/,
		9,
	);
});
