import * as os from "node:os";
import { dirname, join } from "node:path";
import { appProfilePaths } from "../shared/profile-paths";

const defaults = appProfilePaths(os.homedir(), true);
let directory = defaults.agentDir;
let configDirectory = defaults.configDir;

/** Selected by the application before any profile consumer starts. */
export function configureAgentProfile(agentDirectory: string, configDir = defaults.configDir): void {
	directory = agentDirectory;
	configDirectory = configDir;
}

/** Desktop configuration never inherits an enclosing omp session's profile. */
export function agentDir(): string {
	return directory;
}

export function agentConfigDir(): string {
	return configDirectory;
}

/** Sidecar TMPDIR/TMP/TEMP and its session-local artifact fallback. */
export function agentTempDir(): string {
	return join(dirname(directory), "tmp");
}
