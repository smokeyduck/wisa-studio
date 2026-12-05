import { describe, it } from "vitest";
import { coreReleaseRoot, runCoreRegression } from "./core-release-test-utils";

const codingTests = "packages/coding-agent/test";
const timeout = 20_000;

function regression(summary: string, file: string, title: RegExp, passed = 1): void {
	it(summary, () => runCoreRegression(`${codingTests}/${file}`, title, passed), timeout);
}

describe.skipIf(!coreReleaseRoot)("inherited task and session behavior of the pinned Core", () => {
	it(
		"signals running work cooperatively for a peer IRC message in wait mode",
		async () => {
			await runCoreRegression(
				"packages/agent/test/agent-loop.test.ts",
				/raises the cooperative signal for a peer IRC in wait mode so running work steps aside$/,
			);
		},
		timeout,
	);

	regression(
		"releases a parked per-call session even under the offline model guard",
		"task/parked-subagent-session-release.test.ts",
		/releases a parked keep-alive subagent's session while the agent stays revivable/,
		2,
	);
	regression(
		"includes todo tracking in the RPC-approved plan only when the tool is enabled",
		"rpc-session-actions.test.ts",
		/retries plan execution after cancellation \(todo:/,
		2,
	);
	regression(
		"caps spawn effort only for models that match task.maxEffortByModel",
		"task/executor-pass-through.test.ts",
		/task\.maxEffortByModel lowers the effort ceiling only for matching models$/,
	);
	regression(
		"applies the session's effort ceiling to the retry fallback candidate",
		"agent-session-retry-fallback.test.ts",
		/clamps a fallback selector's explicit thinking level to the session effort ceiling$/,
	);
	regression(
		"blocks subagent sends without blocking the main agent from steering a worker",
		"tools/agent-message.test.ts",
		/rejects subagent sends when task\.peerMessaging is off, but not the main agent's$/,
	);
	regression(
		"omits the peer roster and messaging guidance when worker messaging is disabled",
		"internal-urls/agent-protocol-nested.test.ts",
		/(does not list peer instances to a subagent with peer messaging off|leaves out the messaging guidance when the session cannot message other agents) \(#20963\)$/,
		2,
	);
	regression(
		"shows the advertised work directory, session and activity in the inherited peer resource",
		"internal-urls/agent-protocol-nested.test.ts",
		/shows the advertised peer working directory, persisted session, and activity in both formats$/,
	);
	regression(
		"honors a worker's memory opt-out without modifying the parent session policy",
		"task/executor-pass-through.test.ts",
		/keeps recall and memory writes unavailable to a worker whose frontmatter disables memory$/,
	);
	regression(
		"hides a skill from the listing without removing it from the loadable set",
		"skillful-toggle.test.ts",
		/drops an extension-hidden skill from the listing but keeps it loadable \(#21279\)$/,
	);
	regression(
		"keeps skill announcements consistent across hide and unhide without changing the prompt prefix",
		"sdk-autolearn-skill-notice.test.ts",
		/(announces an extension-hidden skill only once it is shown again|does not tell the model a skill it knows is gone when an extension hides it) \(#21279\)$/,
		2,
	);
	regression(
		"restores the session's original memory block when other lessons were learned in the meantime",
		"memory-snapshot-resume.test.ts",
		/sends the same memory block (after a resume when another session added a lesson|from the first build of a resumed process, before the session exists)$/,
		2,
	);
	regression(
		"tells shared-directory workers where relative paths resolve and preserves the isolated-tree instruction",
		"prompt-templates.test.ts",
		/tells a non-isolated subagent where relative paths resolve; an isolated one gets its tree$/,
	);
	regression(
		"preserves the base prompt after a miss on an unknown skill URL despite on-disk rule edits",
		"skill-url-plugin-upgrade.test.ts",
		/a miss on an unknown skill name does not rebuild the base system prompt for on-disk rule edits$/,
	);
	regression(
		"suffixes names that would collide with session entries, Windows devices, or existing worker IDs",
		"task/output-manager.test.ts",
		/(reserves each fixed entry name of the session folder, in any letter case|reserves Windows device names for a top-level id, in any letter case|keeps ids unique without regard to letter case, in the case each was asked for)$/,
		3,
	);
	regression(
		"preserves the session's local artifacts when a clone named local fails to start",
		"modes/controllers/tan-command-controller.test.ts",
		/never names the clone after the local:\/\/ root, so a failed start keeps the root's files$/,
	);
	regression(
		"normalizes worker IDs and avoids reusing a nested worker's existing transcript",
		"task/output-manager.test.ts",
		/(cleans a requested name before it tests it against the reserved names|scans the folder that holds its parent's child transcripts when nested)$/,
		2,
	);
});
