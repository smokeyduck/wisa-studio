import { realpath, stat } from "node:fs/promises";
import { isAbsolute, relative, resolve } from "node:path";
import { parseAppPlugin } from "../src/main/app-plugin-store";

const [source, target] = Bun.argv.slice(2);
if (!source || !target) throw new Error("Usage: bun run plugin:pack <source-directory> <output.wisa-app-plugin.json>");
const directory = await realpath(source);
const manifestFile = Bun.file(resolve(directory, "manifest.json"));
if (manifestFile.size > 64 * 1024) throw new Error("Plugin manifest exceeds 64 KiB");
const manifest: unknown = await manifestFile.json();
const files: Record<string, string> = {};
let bytes = manifestFile.size;
let count = 0;
for await (const entry of new Bun.Glob("**/*.html").scan({ cwd: directory, dot: false, onlyFiles: true })) {
	if (++count > 32) throw new Error("Plugin contains more than 32 HTML entries");
	const path = await realpath(resolve(directory, entry));
	const local = relative(directory, path);
	if (isAbsolute(local) || local.split(/[\\/]/)[0] === "..")
		throw new Error("Plugin entries must stay inside the source directory");
	bytes += (await stat(path)).size;
	if (bytes > 8 * 1024 * 1024) throw new Error("Plugin source exceeds 8 MiB");
	files[entry.replaceAll("\\", "/")] = await Bun.file(path).text();
}
const plugin = parseAppPlugin({ format: "wisa-app-plugin", manifest, files });
const serialized = `${JSON.stringify(plugin, null, 2)}\n`;
if (Buffer.byteLength(serialized) > 8 * 1024 * 1024) throw new Error("Packaged Plugin exceeds 8 MiB");
const output = resolve(target);
if (output === resolve(directory, "manifest.json")) throw new Error("Output cannot replace the manifest");
await Bun.write(output, serialized);
console.log(`Packed ${plugin.manifest.id} ${plugin.manifest.version} → ${output}`);
