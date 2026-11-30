import { join } from "node:path";

export const WISA_PROJECT_CONFIG_DIR = ".wisa";

export function appProfilePaths(home: string, packaged: boolean) {
	const configDir = join(WISA_PROJECT_CONFIG_DIR, packaged ? "studio" : "dev");
	const root = join(home, configDir);
	return { root, configDir, userData: join(root, "desktop"), agentDir: join(root, "agent") };
}
