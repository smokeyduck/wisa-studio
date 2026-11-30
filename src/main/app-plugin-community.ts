import simonwToolsLicense from "../../examples/plugins/simonw-tools/LICENSE?raw";
import timestampHtml from "../../examples/plugins/simonw-tools/unix-timestamp.html?raw";
import timestampManifest from "../../examples/plugins/simonw-tools/unix-timestamp.manifest.json";
import wordCounterHtml from "../../examples/plugins/simonw-tools/word-counter.html?raw";
import wordCounterManifest from "../../examples/plugins/simonw-tools/word-counter.manifest.json";
import workbenchHtml from "../../examples/plugins/workbench/index.html?raw";
import workbenchManifest from "../../examples/plugins/workbench/manifest.json";
import type { AppPluginCommunityEntry, AppPluginPackage } from "../shared/app-plugins";
import { parseAppPlugin } from "./app-plugin-store";

const simonwToolsSource = "https://github.com/simonw/tools/blob/001b9a4991ce3a47d4eb2e4ccb279411700a3aa2";
const simonwToolsLicenseText = simonwToolsLicense.replaceAll("&", "&amp;").replaceAll("<", "&lt;");

function simonwTool(entry: string, html: string, manifest: unknown): { source: AppPluginPackage; githubUrl: string } {
	const githubUrl = `${simonwToolsSource}/${entry}`;
	// Both upstream pages use light backgrounds. Preserve their contrast inside the themed host document.
	const lightHtml = html.replace("<head>", "<head><style>:root{color-scheme:light}body{color:#222}</style>");
	// Include the full license in every installed package, including offline installs.
	const licensedHtml = lightHtml.replace(
		"</body>",
		() => `<details style="max-width:48rem;margin:1rem auto;font:14px/1.5 system-ui,sans-serif">
<summary>Third-party license (Apache-2.0)</summary>
<p>Source: Simon Willison’s simonw/tools, ${entry}. Packaged by Wisa Studio.</p>
<pre style="white-space:pre-wrap;overflow-wrap:anywhere">\n${simonwToolsLicenseText}</pre>
</details></body>`,
	);
	return {
		source: parseAppPlugin({ format: "wisa-app-plugin", manifest, files: { [entry]: licensedHtml } }),
		githubUrl,
	};
}

// The GitHub links pin the original source files, independently of Wisa packaging adapters.
const catalog: readonly { source: AppPluginPackage; githubUrl: string }[] = [
	{
		source: parseAppPlugin({
			format: "wisa-app-plugin",
			manifest: workbenchManifest,
			files: { "index.html": workbenchHtml },
		}),
		githubUrl:
			"https://github.com/smokeyduck/wisa-studio/tree/aeb0f7b32bc802e0a1784d6c968669ef45005c2b/examples/plugins/workbench",
	},
	simonwTool("unix-timestamp.html", timestampHtml, timestampManifest),
	simonwTool("word-counter.html", wordCounterHtml, wordCounterManifest),
];

export function listCommunityAppPlugins(): AppPluginCommunityEntry[] {
	return catalog.map(({ source, githubUrl }) => ({ manifest: source.manifest, githubUrl }));
}

export function communityAppPlugin(id: string): AppPluginPackage {
	const item = catalog.find(({ source }) => source.manifest.id === id);
	if (!item) throw new Error("Unknown community Plugin");
	return item.source;
}
