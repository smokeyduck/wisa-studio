import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import corePin from "../../sidecar-source.json";
import { EditRenderer } from "../renderer/components/tools/EditRenderer";
import { FindRenderer } from "../renderer/components/tools/FindRenderer";
import { I18nProvider } from "../renderer/lib/i18n";
import { coreReleaseRoot, runCoreRegression } from "./core-release-test-utils";

const exec = promisify(execFile);
const codingTests = "packages/coding-agent/test";
const worker = fileURLToPath(new URL("./core-edit-contract-worker.mjs", import.meta.url));
const timeout = 20_000;
// This asset name pins the uncompressed digest that Core's native loader verifies.
const csharpGrammarAsset = "csharp-f265130d20fe62d3.wasm.zst";
let csharpGrammar: Promise<Uint8Array> | undefined;

async function loadCSharpGrammar(): Promise<Uint8Array> {
	const local = process.env.WISA_TEST_CSHARP_GRAMMAR_ZST;
	if (local) return readFile(local);
	const source = `https://github.com/stencil-hq/wasm-grammars/releases/download/v1/${csharpGrammarAsset}`;
	const response = await fetch(source, { signal: AbortSignal.timeout(8_000) });
	if (!response.ok) throw new Error(`Cannot download pinned C# grammar: HTTP ${response.status}`);
	return new Uint8Array(await response.arrayBuffer());
}
const systemEnv = Object.fromEntries(
	Object.entries(process.env).filter(([key]) => /^(PATH|SYSTEMROOT|WINDIR|COMSPEC|PATHEXT|LANG)$/i.test(key)),
);
let coreRoot: string;

interface Reply {
	text: string;
	isError: boolean;
}

async function withTemp(run: (cwd: string) => Promise<void>): Promise<void> {
	const cwd = await mkdtemp(join(tmpdir(), "wisa-core-edit-release-"));
	try {
		await run(cwd);
	} finally {
		await rm(cwd, { recursive: true, force: true });
	}
}

async function withHashline(
	path: string,
	source: string,
	run: (edit: (patch: string) => Promise<Reply>, disk: () => Promise<string>, listing: string) => Promise<void>,
): Promise<void> {
	await withTemp(async cwd => {
		const file = join(cwd, path);
		await writeFile(file, source);
		const child = spawn("bun", ["--no-env-file", worker, coreRoot], {
			cwd,
			env: { ...systemEnv, HOME: cwd, USERPROFILE: cwd, PI_CODING_AGENT_DIR: join(cwd, "agent") },
			timeout: 8_000,
			killSignal: "SIGKILL",
		});
		const closed = once(child, "close");
		const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
		const replies = lines[Symbol.asyncIterator]();
		let stderr = "";
		child.stderr.setEncoding("utf8").on("data", chunk => {
			stderr += chunk;
		});
		try {
			async function call(tool: "read" | "hashline", args: Record<string, unknown>): Promise<Reply> {
				const { promise: sent, resolve, reject } = Promise.withResolvers<void>();
				child.stdin.write(`${JSON.stringify({ tool, args })}\n`, error => (error ? reject(error) : resolve()));
				const [reply] = await Promise.all([replies.next(), sent]);
				if (reply.done) throw new Error(`Core edit exited (${(await closed).join(", ")}): ${stderr}`);
				return JSON.parse(reply.value) as Reply;
			}
			const read = await call("read", { path });
			expect(read.isError, read.text).toBe(false);
			const header = read.text.split("\n", 1)[0];
			expect(header).toMatch(/^\[[^\]]+#[0-9A-F]{4}\]$/);
			await run(
				patch => call("hashline", { input: `${header}\n${patch}\n` }),
				() => readFile(file, "utf8"),
				read.text,
			);
			child.stdin.end();
			expect(await closed, stderr).toEqual([0, null]);
		} finally {
			lines.close();
			child.kill("SIGKILL");
			await closed;
		}
	});
}

describe.skipIf(!coreReleaseRoot)("edit, tool output and Git tags on the pinned Core", () => {
	beforeAll(async () => {
		if (!coreReleaseRoot || !isAbsolute(coreReleaseRoot)) throw new Error("WISA_CORE_ROOT must be absolute");
		const { stdout } = await exec("git", ["-C", coreReleaseRoot, "rev-parse", "HEAD"], { env: systemEnv });
		expect(stdout.trim()).toBe(process.env.WISA_RELEASE_CORE_SHA ?? corePin.commit);
		coreRoot = coreReleaseRoot;
	});

	it(
		"rejects a malformed op header as an op, without changing the file",
		async () => {
			await withHashline("notes.txt", "heading\noriginal\n", async (edit, disk) => {
				const error = await edit("PUT 2*=2:\n+replacement");
				expect(error.isError).toBe(true);
				expect(error.text).toContain("is not a valid op or file header");
				expect(error.text).toContain("`PUT N*:`");
				expect(error.text).not.toContain("payload line has no preceding hunk header");
				expect(await disk()).toBe("heading\noriginal\n");
			});
		},
		timeout,
	);

	it.each([
		["cpp", "/// Original", "class C {\n    int value;\n};\n", "class D {};\n"],
		["ts", "/** Original */", "function run() {\n    return 1;\n}\n", "function keep() {}\n"],
		["java", "/** Original */", "class C {\n    int value;\n}\n", "class D {}\n"],
	])(
		"replaces the complete %s declaration when anchored at its first doc comment",
		async (ext, comment, block, tail) => {
			await withHashline(`source.${ext}`, `${comment}\n${block}\n${tail}`, async (edit, disk) => {
				const replacement = block.replace(/\b(?:C|run)\b/, "Revised");
				const lines = `${comment.replace("Original", "Updated")}\n${replacement}`.trimEnd().split("\n");
				const result = await edit(`PUT 1*:\n${lines.map(line => `+${line}`).join("\n")}`);
				expect(result.isError, result.text).toBe(false);
				expect(await disk()).toBe(`${lines.join("\n")}\n\n${tail}`);
			});
		},
		timeout,
	);

	it.each([
		{ delivery: "direct", streaming: false },
		{ delivery: "streamed after a cold partial preview", streaming: true },
	])(
		"loads a verified C# grammar for $delivery block edits",
		async ({ streaming }) => {
			await withTemp(async cwd => {
				const grammarFile = join(cwd, csharpGrammarAsset);
				csharpGrammar ??= loadCSharpGrammar();
				await writeFile(grammarFile, await csharpGrammar);
				const coreSource = join(coreRoot, "packages/coding-agent/src");
				const moduleUrl = (file: string) => JSON.stringify(pathToFileURL(join(coreSource, file)).href);
				const script = `
				import assert from "node:assert/strict";
				import { join } from "node:path";
				import { Settings } from ${moduleUrl("config/settings.ts")};
				import { EditTool } from ${moduleUrl("edit/index.ts")};
				import { ReadTool } from ${moduleUrl("tools/read.ts")};
				const cwd = process.cwd();
				let requests = 0;
				const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch(request) {
					if (new URL(request.url).pathname !== ${JSON.stringify(`/v1/${csharpGrammarAsset}`)}) {
						return new Response(null, { status: 404 });
					}
					requests++;
					return new Response(Bun.file(process.env.WISA_TEST_CSHARP_GRAMMAR_ZST));
				} });
				process.env.PI_GRAMMARS_URL = server.url.href;
				const session = {
					cwd, hasUI: false, enableLsp: false,
					getSessionFile: () => join(cwd, "session.jsonl"),
					getSessionSpawns: () => "*",
					getArtifactsDir: () => join(cwd, "artifacts"),
					settings: Settings.isolated({ "edit.mode": "hashline", "edit.enforceSeenLines": true }),
				};
				const path = "report.cs";
				const original = "/// Original\\nclass Report {\\n    int Value = 1;\\n}\\n";
				const neighboring = "\\nclass Keep {}\\n";
				const scratch = "scratch.txt";
				await Promise.all([Bun.write(path, original + neighboring), Bun.write(scratch, "Before\\n")]);
				const read = new ReadTool(session);
				const [header, scratchHeader] = await Promise.all([path, scratch].map(async path => {
					const result = await read.execute(path, { path });
					return result.content.find(part => part.type === "text").text.split("\\n", 1)[0];
				}));
				const replacement = "/// Updated\\nclass Revised {\\n    int Value = 2;\\n}";
				// The native engine hides a streaming error on the last section until it settles.
				const args = {
					input: header + "\\nPUT 1*:\\n" + replacement.replace(/^/gm, "+") + "\\n"
						+ scratchHeader + "\\nPUT 1.=1:\\n+After\\n",
				};
				const tool = new EditTool(session, "hashline");
				try {
					if (${streaming}) {
						const cold = Promise.withResolvers();
						const final = Promise.withResolvers();
						const stream = tool.openArgStream({ toolCallId: "edit", toolName: "edit", customWireName: "edit", emit(batch) {
							const preview = batch.files.find(file => file.path === path);
							if (!batch.streaming) final.resolve(preview);
							else if (preview) cold.resolve(preview);
						} });
						stream.push(args.input);
						assert.match((await cold.promise).error, /^No changes would be made/);
						assert.equal(requests, 0);
						stream.end(args);
						const preview = await final.promise;
						assert.match(preview.diff ?? preview.error, /class Revised/);
						assert.equal(await Bun.file(path).text(), original + neighboring);
					}
					const result = await tool.execute("edit", args);
					assert.ok(!result.isError, JSON.stringify(result.content));
					assert.equal(await Bun.file(path).text(), replacement + "\\n" + neighboring);
					assert.equal(await Bun.file(scratch).text(), "After\\n");
					assert.equal(requests, 1);
				} finally {
					server.stop(true);
				}
			`;
				await exec("bun", ["--no-env-file", "-e", script], {
					cwd,
					env: {
						...systemEnv,
						HOME: cwd,
						USERPROFILE: cwd,
						PI_CODING_AGENT_DIR: join(cwd, "agent"),
						PI_NATIVES_DIR: join(cwd, "natives"),
						WISA_TEST_CSHARP_GRAMMAR_ZST: grammarFile,
					},
					timeout: 8_000,
					killSignal: "SIGKILL",
				});
			});
		},
		timeout,
	);

	it(
		"keeps an existing cell's ID and decimal metadata when saving a new notebook cell",
		async () => {
			const source =
				'{"cells":[{"id":"retained","cell_type":"markdown","metadata":{"fit_coefficient":1e-23},"source":["Before"]}],"metadata":{},"nbformat":4,"nbformat_minor":5}\n';
			await withHashline("report.ipynb", source, async (edit, disk, listing) => {
				expect(listing).toContain("2:Before");
				const result = await edit("PUT >2:\n+# %% [markdown]\n+After");
				expect(result.isError, result.text).toBe(false);
				const saved = JSON.parse(await disk());
				expect(saved).toMatchObject({ nbformat: 4, nbformat_minor: 5 });
				expect(saved.cells).toHaveLength(2);
				expect(saved.cells[0]).toMatchObject({ id: "retained", metadata: { fit_coefficient: 1e-23 } });
				expect(saved.cells[1]).toMatchObject({ cell_type: "markdown", source: ["After"] });
				expect(saved.cells[1].id).toMatch(/^[a-zA-Z0-9_-]{1,64}$/);
				expect(saved.cells[1].id).not.toBe("retained");
			});
		},
		timeout,
	);

	it(
		"lists and sorts mixed loose and packed Git tags naturally without opening a terminal",
		async () => {
			await withTemp(async cwd => {
				const directory = join(cwd, "refs", "tags", "release");
				await mkdir(directory, { recursive: true });
				const hash = "1".repeat(40);
				await Promise.all([
					writeFile(join(directory, "v1.9"), `${hash}\n`),
					writeFile(
						join(cwd, "packed-refs"),
						`# pack-refs\n${hash} refs/tags/release/v1.10\n${hash} refs/tags/release/v1.9\n${hash} refs/heads/main\n`,
					),
				]);
				const source = pathToFileURL(join(coreRoot, "packages/coding-agent/src/internal-urls/git-protocol.ts"));
				const script = `
				import { listGitTags } from ${JSON.stringify(source.href)};
				const tags = await listGitTags({ info: () => ({ commonDir: process.cwd() }) });
				process.stdout.write(JSON.stringify(tags));
			`;
				const { stdout } = await exec("bun", ["--no-env-file", "-e", script], {
					cwd,
					env: { ...systemEnv, HOME: cwd, USERPROFILE: cwd },
					timeout: 8_000,
					killSignal: "SIGKILL",
				});
				expect(JSON.parse(stdout)).toEqual(["release/v1.10", "release/v1.9"]);
			});
		},
		timeout,
	);

	it(
		"previews and writes final arguments, not missing or obsolete edit deltas",
		() =>
			runCoreRegression(
				`${codingTests}/streaming-edit-abort.test.ts`,
				/previews and writes the authoritative edit for/,
				3,
			),
		timeout,
	);

	it(
		"explains the exact task label and bounds the list of open tasks for a bad todo target",
		() =>
			runCoreRegression(
				`${codingTests}/tools/todo.test.ts`,
				/answers a numeric index miss with the label format and a capped list of open tasks/,
			),
		timeout,
	);

	it(
		"preserves the clipped previews that the agent actually saw when resuming recall",
		() =>
			runCoreRegression(
				`${codingTests}/memory-recall-resume.test.ts`,
				/compares and quotes memories as the recall block shows them, clipped/,
			),
		timeout,
	);

	it(
		"uses the Core shaping budget for large ordinary results and preserves the whole saved artifact",
		() =>
			runCoreRegression(
				`${codingTests}/spotlight/shape.test.ts`,
				/cuts a long result to the top-ranked lines and traces why each shows/,
			),
		timeout,
	);
});

describe("desktop tool previews", () => {
	it("shows the generic arguments for a malformed edit batch instead of a pending edit", () => {
		const html = renderToStaticMarkup(
			createElement(
				I18nProvider,
				null,
				createElement(EditRenderer, {
					args: { path: "example.ts", edits: "invalid edit batch" },
					result: null,
					isPartial: true,
				}),
			),
		);
		expect(html).toContain("invalid edit batch");
		expect(html).not.toContain("Editing…");
	});

	it.each([
		{ keywords: "invalid keyword list", expected: null },
		{ keywords: ["retry", null, 42], expected: "keywords: retry" },
	])("continues to show the find query with malformed keywords ($keywords)", ({ keywords, expected }) => {
		const html = renderToStaticMarkup(
			createElement(
				I18nProvider,
				null,
				createElement(FindRenderer, {
					args: { query: "network timeouts", grep_keywords: keywords },
					result: null,
					isPartial: true,
				}),
			),
		);
		expect(html).toContain("network timeouts");
		if (expected) expect(html).toContain(expected);
		else expect(html).not.toContain("invalid keyword list");
	});
});
