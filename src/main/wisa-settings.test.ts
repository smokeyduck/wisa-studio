import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parse } from "yaml";
import { agentConfigDir, agentDir, configureAgentProfile } from "./agent-paths";
import { ensureWisaSettings } from "./wisa-settings";

let directory: string;
let previousDirectory: string;
let previousConfig: string;

beforeEach(() => {
	previousDirectory = agentDir();
	previousConfig = agentConfigDir();
	directory = mkdtempSync(join(tmpdir(), "wisa-settings-"));
	configureAgentProfile(directory);
});

afterEach(() => {
	configureAgentProfile(previousDirectory, previousConfig);
	rmSync(directory, { recursive: true, force: true });
});

describe("WISA communication style", () => {
	it("seeds Pragmatic once and keeps later user changes", () => {
		const file = join(directory, "config.yml");
		ensureWisaSettings();
		expect(parse(readFileSync(file, "utf8"))).toEqual({ personality: "pragmatic" });
		writeFileSync(file, "personality: friendly\n");
		ensureWisaSettings();
		expect(readFileSync(file, "utf8")).toBe("personality: friendly\n");
	});

	it.each(["default", "friendly", "pragmatic", "none"])("preserves the saved %s style byte-for-byte", style => {
		const file = join(directory, "config.yml");
		const source = `# User preference\npersonality: ${style}\nmemory:\n  backend: local\n`;
		writeFileSync(file, source);
		ensureWisaSettings();
		expect(readFileSync(file, "utf8")).toBe(source);
	});

	it.each(["config.yml", "config.yaml"])("adds only the missing style to %s", filename => {
		const file = join(directory, filename);
		writeFileSync(file, "# Keep this comment\ncompaction:\n  thresholdPercent: 40\n");
		ensureWisaSettings();
		const result = readFileSync(file, "utf8");
		expect(result).toContain("# Keep this comment");
		expect(parse(result)).toEqual({ compaction: { thresholdPercent: 40 }, personality: "pragmatic" });
		if (filename === "config.yaml") expect(existsSync(join(directory, "config.yml"))).toBe(false);
	});

	it("uses config.yml before config.yaml, like Core", () => {
		writeFileSync(join(directory, "config.yml"), "personality: none\n");
		writeFileSync(join(directory, "config.yaml"), "personality: friendly\n");
		ensureWisaSettings();
		expect(readFileSync(join(directory, "config.yml"), "utf8")).toBe("personality: none\n");
		expect(readFileSync(join(directory, "config.yaml"), "utf8")).toBe("personality: friendly\n");
	});

	it.each(["settings.json", "agent.db"])("does not hide legacy %s from Core migration", filename => {
		writeFileSync(join(directory, filename), "legacy sentinel");
		ensureWisaSettings();
		expect(existsSync(join(directory, "config.yml"))).toBe(false);
		expect(readFileSync(join(directory, filename), "utf8")).toBe("legacy sentinel");
	});

	it.each(["personality: [broken", "- not a mapping\n"])("leaves invalid YAML untouched: %s", source => {
		const file = join(directory, "config.yml");
		writeFileSync(file, source);
		expect(() => ensureWisaSettings()).toThrow();
		expect(readFileSync(file, "utf8")).toBe(source);
	});
});
