import { access } from "node:fs/promises";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";

// Use the candidate's exported tool classes, not an npm copy or a mock of its native parser.
const [coreRoot] = process.argv.slice(2);
const addon = `pi_natives.${process.platform}-${process.arch}.node`;
await access(join(coreRoot, "packages", "natives", "native", addon));

const source = join(coreRoot, "packages", "coding-agent", "src");
const load = module => import(pathToFileURL(join(source, module)).href);
const [{ Settings }, { ReadTool }, { EditTool }] = await Promise.all([
	load("config/settings.ts"),
	load("tools/read.ts"),
	load("edit/index.ts"),
]);
const cwd = process.cwd();
const session = {
	cwd,
	hasUI: false,
	getSessionFile: () => join(cwd, "session.jsonl"),
	getSessionSpawns: () => "*",
	getArtifactsDir: () => join(cwd, "artifacts"),
	settings: Settings.isolated({
		"edit.mode": "hashline",
		"edit.enforceSeenLines": true,
		"edit.fuzzyMatch": true,
		"tools.outputMaxColumns": 256,
	}),
};
const read = new ReadTool(session);
const edits = {
	hashline: new EditTool(session, "hashline"),
	replace: new EditTool(session, "replace"),
	sloppy: new EditTool(session, "sloppy"),
};
let id = 0;
for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
	const { tool, args } = JSON.parse(line);
	const result = await (tool === "read" ? read : edits[tool]).execute(`edit-contract-${++id}`, args);
	const text = result.content.filter(block => block.type === "text").map(block => block.text).join("\n");
	process.stdout.write(`${JSON.stringify({ text, isError: result.isError === true })}\n`);
}
