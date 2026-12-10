import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { inspectCoreDelta, reviewDelta } from "./check-core-release.mjs";

const agent = "packages/coding-agent/src/";
const rpc = `${agent}modes/rpc/rpc-types.ts`;
const events = `${agent}session/agent-session-events.ts`;
const slash = `${agent}slash-commands/builtin-session.ts`;
const settings = `${agent}config/model-settings.ts`;
const tools = `${agent}tools/builtin-names.ts`;
const implementation = "packages/agent/src/session.ts";
const testFile = "src/shared/session.test.ts";
const sourceFile = "src/shared/session.ts";

function fixture(
	run: (repo: { root: string; write: (file: string, text: string) => void; commit: () => string }) => void,
) {
	const root = mkdtempSync(path.join(tmpdir(), "wisa-core-review-"));
	const git = (...args: string[]) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
	try {
		git("init", "-q");
		git("config", "user.name", "Core compatibility fixture");
		git("config", "user.email", "core-fixture@example.invalid");
		git("config", "commit.gpgsign", "false");
		run({
			root,
			write(file, text) {
				const full = path.join(root, file);
				mkdirSync(path.dirname(full), { recursive: true });
				writeFileSync(full, text);
			},
			commit() {
				git("add", ".");
				git("-c", "core.hooksPath=.", "commit", "-qm", "fixture");
				return git("rev-parse", "HEAD");
			},
		});
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
}

const describeChange = (name: string) => `\t| { type: "${name}" }\n`;

describe("Core release compatibility", () => {
	it("reports added and removed public signals and otherwise unclassified code, from commits not the worktree", () => {
		fixture(({ root, write, commit }) => {
			write(rpc, describeChange("old_session"));
			write(implementation, "return oldBehavior();\n");
			const base = commit();
			write(rpc, `${describeChange("open_session")}${describeChange("session_status")}`);
			write(events, describeChange("session_restored"));
			write(slash, '\tname: "sessions",\n');
			write(settings, '\tid: "session.keepDrafts",\n');
			write(tools, 'export const BUILTIN_TOOL_NAMES = [\n\t"inspect_session",\n] as const;\n');
			write("CHANGELOG.md", "- Restores drafts after reconnecting.\n");
			write(implementation, "return newBehavior();\n");
			const target = commit();
			write(rpc, describeChange("not_committed"));

			const items = inspectCoreDelta(root, base, target, describeChange("session_status"));
			expect(items).toEqual(
				expect.arrayContaining([
					expect.objectContaining({
						area: "rpc-and-events",
						change: "removed",
						line: expect.stringContaining("old_session"),
					}),
					expect.objectContaining({
						change: "added",
						guiDeclaration: "not-declared",
						line: expect.stringContaining("open_session"),
					}),
					expect.objectContaining({ guiDeclaration: "declared", line: expect.stringContaining("session_status") }),
					expect.objectContaining({ paths: [events], line: expect.stringContaining("session_restored") }),
					expect.objectContaining({ area: "slash-commands", line: 'name: "sessions",' }),
					expect.objectContaining({ area: "settings", line: 'id: "session.keepDrafts",' }),
					expect.objectContaining({ area: "tools-and-extensions", line: '"inspect_session",' }),
					expect.objectContaining({ area: "release-notes", line: "- Restores drafts after reconnecting." }),
					expect.objectContaining({ kind: "area", area: "session-and-agent", paths: [implementation] }),
				]),
			);
			expect(JSON.stringify(items)).not.toContain("not_committed");
			expect(inspectCoreDelta(root, target, target)).toEqual([]);
		});
	}, 20_000);

	it("refuses to reuse a review for a different Core pin, skip a signal, or substitute missing proof", () => {
		fixture(({ root, write, commit }) => {
			write(rpc, describeChange("first"));
			const base = commit();
			write(rpc, `${describeChange("first")}${describeChange("second")}`);
			const target = commit();
			const items = inspectCoreDelta(root, base, target);
			const signal = items.find((item: { kind: string }) => item.kind === "signal")!;
			const isFile = (file: string) => file === testFile || file === sourceFile;
			const areaDecision = {
				status: "core",
				reason: "Core retains the session independently of the host",
				tests: [testFile],
			};
			const decisions = { "area:rpc-and-events": areaDecision };
			const review = { base, target, decisions };
			expect(reviewDelta(items, { ...review, target: base }, base, target, isFile).errors).toEqual([
				expect.stringContaining("must contain decisions for exactly"),
			]);
			expect(reviewDelta(items, review, base, target, isFile).errors).toEqual([
				`${signal.id}: missing decision and rationale`,
			]);
			const withSignal = (status: string, source: string[], tests: string[]) => ({
				...review,
				decisions: {
					...decisions,
					[signal.id]: { status, reason: "Session can be opened in the picker", source, tests },
				},
			});
			expect(reviewDelta(items, withSignal("missing", [], []), base, target, isFile).errors).toContain(
				`${signal.id}: unresolved status`,
			);
			expect(
				reviewDelta(items, withSignal("desktop", [testFile], ["src/../outside.test.ts"]), base, target, () => true)
					.errors,
			).toEqual([
				`${signal.id}: desktop support needs existing application source paths`,
				`${signal.id}: support needs existing focused Vitest files under src/`,
			]);
			expect(
				reviewDelta(
					items,
					withSignal("desktop", [sourceFile], ["src/shared/missing.test.ts"]),
					base,
					target,
					isFile,
				).errors,
			).toContain(`${signal.id}: support needs existing focused Vitest files under src/`);
			expect(reviewDelta(items, withSignal("desktop", [sourceFile], [testFile]), base, target, isFile)).toEqual({
				errors: [],
				proofs: [testFile],
			});
		});
	});
});
