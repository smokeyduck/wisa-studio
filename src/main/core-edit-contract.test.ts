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

				expect(await fixture.disk(name)).toBe(changed);

	it.each([
		{ name: "empty file", source: "", expected: "filled" },
		{ name: "trailing blank row", source: "header\n", expected: "header\nfilled" },

			});

	it.each([
		{ label: "quotes the old body", quoted: ["  return 1;", "}"] },
		{ label: "restates its action", quoted: [] },
					"}",
					"",
			});
});
