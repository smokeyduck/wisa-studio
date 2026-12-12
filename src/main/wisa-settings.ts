import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { isMap, parseDocument } from "yaml";
import { agentDir } from "./agent-paths";

/** Seed the user's writable global layer; project and runtime settings still win. */
export function ensureWisaSettings(): void {
	const directory = agentDir();
	const file = ["config.yml", "config.yaml"].map(name => join(directory, name)).find(existsSync);
	// Let Core migrate legacy settings before creating its main YAML document.
	if (!file && ["settings.json", "agent.db"].some(name => existsSync(join(directory, name)))) return;
	const target = file ?? join(directory, "config.yml");
	const doc = parseDocument(file ? readFileSync(file, "utf8") : "");
	if (doc.errors.length > 0) throw new Error(`Invalid WISA settings: ${doc.errors[0].message}`);
	if (doc.contents !== null && !isMap(doc.contents)) throw new Error("WISA settings must be a YAML mapping");
	if (doc.has("personality")) return;
	doc.set("personality", "pragmatic");
	mkdirSync(directory, { recursive: true });
	const temporary = `${target}.tmp-${process.pid}`;
	try {
		writeFileSync(temporary, String(doc), { encoding: "utf8", mode: 0o600 });
		renameSync(temporary, target);
	} finally {
		rmSync(temporary, { force: true });
	}
}
