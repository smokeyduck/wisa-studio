import * as path from "node:path";
import { $ } from "bun";

const guiRoot = path.resolve(import.meta.dir, "../..");
const generatedPath = path.join(guiRoot, "src/shared/provider-endpoint-types.generated.ts");
const coreRules = "packages/catalog/src/compat/rules.json";
const regenerate = "bun scripts/protocol/provider-endpoint-types.ts";

// Core's PROVIDER_ENDPOINT_TYPES is Object.keys(endpointTypes()), which reads this compiled catalog.
async function generatedSource(root: string): Promise<string> {
	const { commit } = (await Bun.file(path.join(guiRoot, "sidecar-source.json")).json()) as { commit: string };
	const { endpointTypes } = (await $`git -C ${root} show ${`${commit}:${coreRules}`}`.json()) as {
		endpointTypes: Record<string, string>;
	};
	const rows = Object.keys(endpointTypes)
		.map(id => `\t${JSON.stringify(id)},`)
		.join("\n");
	return `// Generated from the pinned Core catalog's endpointTypes (${regenerate}).\nexport const CUSTOM_PROVIDER_ENDPOINT_TYPES = [\n${rows}\n] as const;\n`;
}

export async function checkProviderEndpointTypes(root: string): Promise<void> {
	const current = (await Bun.file(generatedPath).text()).replaceAll("\r\n", "\n");
	if (current !== (await generatedSource(root))) {
		throw new Error(`Provider endpoint types differ from pinned Core. Regenerate with ${regenerate}.`);
	}
}

if (import.meta.main) {
	const root = process.env.WISA_CORE_ROOT ?? path.resolve(guiRoot, "../..");
	if (!path.isAbsolute(root)) throw new Error("WISA_CORE_ROOT must be an absolute path.");
	if (process.argv.includes("--check")) await checkProviderEndpointTypes(root);
	else await Bun.write(generatedPath, await generatedSource(root));
}
