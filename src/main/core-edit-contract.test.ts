import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { beforeAll, describe, expect, it } from "vitest";

const exec = promisify(execFile);
const worker = fileURLToPath(new URL("./core-edit-contract-worker.mjs", import.meta.url));
const coreRoot = process.env.WISA_CORE_ROOT;
const workerTimeout = 7000;
const testTimeout = workerTimeout + 2000;
let verifiedCoreRoot: string;

type Tool = "read" | "hashline" | "replace" | "sloppy";
interface ToolResult {
	text: string;
	isError: boolean;
}
interface Fixture {
	call: (tool: Tool, args: Record<string, unknown>) => Promise<ToolResult>;
	write: (path: string, content: string) => Promise<void>;
	disk: (path: string) => Promise<string>;
}

async function withFixture(run: (fixture: Fixture) => Promise<void>): Promise<void> {
	const cwd = await mkdtemp(join(tmpdir(), "wisa-edit-contract-"));
	try {
		const inherited = Object.fromEntries(
			["PATH", "SystemRoot", "WINDIR", "COMSPEC", "PATHEXT", "LD_LIBRARY_PATH"]
				.filter(name => process.env[name] !== undefined)
				.map(name => [name, process.env[name]]),
		);
		const child = spawn("bun", ["--no-env-file", worker, verifiedCoreRoot], {
			cwd,
			env: {
				...inherited,
				HOME: cwd,
				USERPROFILE: cwd,
				PI_CODING_AGENT_DIR: join(cwd, "agent"),
				PI_NATIVES_DIR: join(cwd, "native-cache"),
			},
			stdio: ["pipe", "pipe", "pipe"],
			timeout: workerTimeout,
			killSignal: "SIGKILL",
			windowsHide: true,
		});
		let stderr = "";
		child.stderr.setEncoding("utf8").on("data", chunk => {
			stderr += chunk;
		});
		const closed = once(child, "close").then(
			([code, signal]) => `${code ?? signal}`,
			(error: Error) => error.message,
		);
		const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
		const replies = lines[Symbol.asyncIterator]();
		try {
			await run({
				call: async (tool, args) => {
					const { promise: sent, resolve, reject } = Promise.withResolvers<void>();
					child.stdin.write(`${JSON.stringify({ tool, args })}\n`, error => (error ? reject(error) : resolve()));
					const [reply] = await Promise.all([replies.next(), sent]);
					if (reply.done) throw new Error(`Core edit worker exited (${await closed}): ${stderr}`);
					return JSON.parse(reply.value) as ToolResult;
				},
				write: (path, content) => writeFile(join(cwd, path), content),
				disk: path => readFile(join(cwd, path), "utf8"),
			});
			child.stdin.end();
			expect(await closed, stderr).toBe("0");
		} finally {
			lines.close();
			child.kill("SIGKILL");
			await closed;
		}
	} finally {
		await rm(cwd, { recursive: true, force: true });
	}
}

async function readAnchor(fixture: Fixture, path: string): Promise<string> {
	const result = await fixture.call("read", { path });
	const header = result.text.split("\n", 1)[0];
	expect(result.isError, result.text).toBe(false);
	expect(header).toMatch(/^\[[^\]\n]+#[0-9A-F]{4}\]$/);
	return header;
}

function patch(fixture: Fixture, input: string): Promise<ToolResult> {
	return fixture.call("hashline", { input });
}

function put(header: string, first: number, last: number, text: string): string {
	return `${header}\nPUT ${first}.=${last}:\n+${text}\n`;
}

function applied(result: ToolResult): void {
	expect(result.isError, result.text).toBe(false);
}

function rejected(result: ToolResult, message: string): void {
	expect(result.isError, result.text).toBe(true);
	expect(result.text).toContain(message);
}

describe.skipIf(coreRoot === undefined)("pinned Core edit tool", () => {
	beforeAll(async () => {
		if (!coreRoot || !isAbsolute(coreRoot)) {
			throw new Error("Core edit proof requires WISA_CORE_ROOT pointing at the absolute pinned Core checkout.");
		}
		const pin = JSON.parse(await readFile(new URL("../../sidecar-source.json", import.meta.url), "utf8"));
		const target = process.env.WISA_RELEASE_CORE_SHA ?? pin.commit;
		const { stdout } = await exec("git", ["-C", coreRoot, "rev-parse", "HEAD"]);
		expect(stdout.trim()).toBe(target);
		verifiedCoreRoot = coreRoot;
	});

	it(
		"keeps repeated file sections independent, rejecting orphan payloads and applying valid hunks",
		async () => {
			await withFixture(async fixture => {
				const name = "notes.txt";
				const source = "title\nold top\nseparator\nold bottom\nend\n";
				await fixture.write(name, source);
				const header = await readAnchor(fixture, name);
				const first = put(header, 2, 2, "new top");
				rejected(await patch(fixture, `${first}${header}\n+orphan\n`), "payload line has no preceding hunk header");
				expect(await fixture.disk(name)).toBe(source);

				applied(await patch(fixture, `${first}${put(header, 4, 4, "new bottom")}`));
				expect(await fixture.disk(name)).toBe("title\nnew top\nseparator\nnew bottom\nend\n");
			});
		},
		testTimeout,
	);

	it.each([false, true])(
		"requests only the missing range with raw mode only for a wide row (%s)",
		async wide => {
			await withFixture(async fixture => {
				const name = "listing.txt";
				const rows = Array.from({ length: 50 }, (_, index) => `row ${index + 1}`);
				if (wide) rows[29] = `${"x".repeat(300)} end of wide row`;
				const source = `${rows.join("\n")}\n`;
				await fixture.write(name, source);
				const firstRead = await fixture.call("read", { path: `${name}:1-1` });
				applied(firstRead);
				expect(firstRead.text).toContain("4:row 4");
				expect(firstRead.text).not.toContain("5:row 5");
				const header = firstRead.text.split("\n", 1)[0];
				const input = put(header, 2, 50, "new body");
				const result = await patch(fixture, input);
				const selector = `${name}:5-50${wide ? ":raw" : ""}`;
				rejected(result, "anchors to lines 5-50");
				expect(result.text).toContain(`\`${selector}\``);
				if (!wide) expect(result.text).not.toContain(":raw");
				expect(await fixture.disk(name)).toBe(source);

				const reread = await fixture.call("read", { path: selector });
				applied(reread);
				expect(reread.text).toContain(rows[29]);
				applied(await patch(fixture, input));
				expect(await fixture.disk(name)).toBe("row 1\nnew body\n");
			});
		},
		testTimeout,
	);

	it.each([
		{
			label: "shifted and rewritten",
			alter: (source: string) =>
				`New top\nMonday\nTuesday\nWednesday\nThursday\n${source}`.replace(
					"item 20: original",
					"item 20: revised elsewhere",
				),
			diagnostic: /Changed since #[0-9A-F]{4}: line 20 \(nearest current row 25\)/,
			visibleLine: "25:item 20: revised elsewhere",
			retryLine: 25,
			previous: "item 20: revised elsewhere",
		},
		{
			label: "moved without a rewrite",
			alter: (source: string) =>
				`New top\n${source}`
					.replace("item 19: original", "item 19: revised elsewhere")
					.replace("item 21: original", "item 21: revised elsewhere"),
			diagnostic: /Lines moved since #[0-9A-F]{4}: 20→21/,
			visibleLine: "*21:item 20: original",
			retryLine: 21,
			previous: "item 20: original",
		},
		{
			label: "rewritten in place",
			alter: (source: string) => source.replace("item 20: original", "item 20: revised elsewhere"),
			diagnostic: /Changed since #[0-9A-F]{4}: line 20 \(nearest current row 20\)/,
			visibleLine: "20:item 20: revised elsewhere",
			retryLine: 20,
			previous: "item 20: revised elsewhere",
		},
		{
			label: "removed",
			alter: (source: string) => source.replace("item 20: original\n", ""),
			diagnostic: /Removed since #[0-9A-F]{4}: line 20 \(nearest current row 20\)/,
			visibleLine: "20:item 21: original",
			retryLine: null,
			previous: "",
		},
	])(
		"reports where a stale row was $label and guards retries under the new tag",
		async evidence => {
			await withFixture(async fixture => {
				const name = "details.txt";
				const original = `${Array.from({ length: 30 }, (_, index) => `item ${index + 1}: original`).join("\n")}\n`;
				await fixture.write(name, original);
				const old = await readAnchor(fixture, name);
				const changed = evidence.alter(original);
				await fixture.write(name, changed);

				const stale = await patch(fixture, put(old, 20, 20, "item 20: final"));
				rejected(stale, "file changed between read and edit");
				expect(stale.text).toMatch(evidence.diagnostic);
				expect(stale.text).toContain(evidence.visibleLine);
				expect(await fixture.disk(name)).toBe(changed);

				const currentTag = /current file hashes to #([0-9A-F]{4})/.exec(stale.text)?.[1];
				expect(currentTag).toBeDefined();
				const current = `[${name}#${currentTag}]`;
				if (evidence.retryLine !== 20) {
					rejected(await patch(fixture, put(current, 20, 20, "item 20: final")), "never displayed");
					expect(await fixture.disk(name)).toBe(changed);
				}
				if (evidence.retryLine !== null) {
					applied(await patch(fixture, put(current, evidence.retryLine, evidence.retryLine, "item 20: final")));
					expect(await fixture.disk(name)).toBe(changed.replace(evidence.previous, "item 20: final"));
				}
			});
		},
		testTimeout,
	);

	it.each([
		{ name: "empty file", source: "", expected: "filled" },
		{ name: "trailing blank row", source: "header\n", expected: "header\nfilled" },
	])(
		"terminates fuzzy replace-all on a $name without changing other bytes",
		async ({ source, expected }) => {
			await withFixture(async fixture => {
				const path = "lines.txt";
				await fixture.write(path, source);
				applied(await fixture.call("replace", { path, old_string: "\t", new_string: "filled", replace_all: true }));
				expect(await fixture.disk(path)).toBe(expected);
			});
		},
		testTimeout,
	);

	it(
		"does not paste an earlier cut when a newer cut was rejected",
		async () => {
			await withFixture(async fixture => {
				const name = "notes.ts";
				const source = "function first() {}\nfunction second() {}\nfunction last() {}\nconst mark = 1;\n";
				await fixture.write(name, source);
				const result = await fixture.call("sloppy", {
					input: [
						`*** Edit File: ${name}`,
						"*** Cut Block: function first()",
						"*** Find",
						"const mark = 1;",
						"*** Replace",
						"const mark = 2;",
						"*** Find",
						"*** Cut",
						"*** Paste After Block: function last()",
					].join("\n"),
				});
				applied(result);
				expect(result.text).toContain("nothing is cut");
				expect(await fixture.disk(name)).toBe(source.replace("mark = 1", "mark = 2"));
			});
		},
		testTimeout,
	);

	it.each([
		{ label: "quotes the old body", quoted: ["  return 1;", "}"] },
		{ label: "restates its action", quoted: [] },
	])(
		"applies CRLF Replace Block payload when it $label",
		async ({ quoted }) => {
			await withFixture(async fixture => {
				const name = "function.ts";
				const source = "function total() {\n  return 1;\n}\nfunction other() {\n  return 7;\n}\n";
				await fixture.write(name, source);
				const result = await fixture.call("sloppy", {
					input: [
						`*** Edit File: ${name}`,
						"*** Replace Block: function total() {",
						...quoted,
						"*** Replace",
						"function total() {",
						"  return 2;",
						"}",
						"",
					].join("\r\n"),
				});
				applied(result);
				if (quoted.length) expect(result.text).toContain("between *** Replace Block and *** Replace as a *** Find");
				expect(await fixture.disk(name)).toBe(source.replace("return 1", "return 2"));
			});
		},
		testTimeout,
	);

	it.each([false, true])(
		"only checks syntax below the parse-size cap (large=%s)",
		async large => {
			await withFixture(async fixture => {
				const name = "fixture.rs";
				const source = [
					"mod testing {",
					"   struct MemStream;",
					"",
					"   impl Stream for MemStream {",
					"      fn clone_box(&self) -> u32 {",
					"         1",
					"      }",
					"   }",
					"}",
					large ? `// ${"x".repeat(4 * 1024 * 1024)}` : "// tail",
					"",
				].join("\n");
				await fixture.write(name, source);
				const read = await fixture.call("read", { path: `${name}:5-5` });
				applied(read);
				const header = read.text.split("\n", 1)[0];
				const result = await patch(fixture, `${header}\nPUT >5:\n+   Some(1) => {\n+   }\n`);
				applied(result);
				if (large) expect(result.text).not.toContain("reports a syntax error");
				else expect(result.text).toContain("reports a syntax error");
				expect(await fixture.disk(name)).toBe(source.replace("         1", "   Some(1) => {\n   }\n         1"));
			});
		},
		testTimeout,
	);
});
