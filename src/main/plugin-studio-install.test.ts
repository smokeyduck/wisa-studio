import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RpcCommand, RpcResponse } from "../shared/rpc-types";
import { PluginStudio } from "./plugin-studio";
import { PluginStudioInstaller } from "./plugin-studio-install";

const directories: string[] = [];
function setup() {
	const directory = mkdtempSync(join(realpathSync(tmpdir()), "wisa-plugin-install-"));
	directories.push(directory);
	const studio = new PluginStudio(directory);
	const plugin = studio.execute({ action: "example" }).plugin!;
	let state = { sessionId: "s1", isStreaming: false, isCompacting: false, queuedMessageCount: 0 };
	const command = vi.fn(
		async (request: RpcCommand): Promise<RpcResponse> => ({
			type: "response",
			command: request.type,
			success: true,
			data:
				request.type === "get_state"
					? state
					: request.type === "get_marketplaces"
						? { marketplaces: [] }
						: request.type === "get_plugins"
							? { plugins: [] }
							: { ok: true, activation: "applied" },
		}),
	);
	const confirm = vi.fn(async () => true);
	const context = { command, confirm, isCurrent: () => true };
	return {
		directory,
		studio,
		plugin,
		command,
		confirm,
		context,
		setState: (next: typeof state) => {
			state = next;
		},
		installer: new PluginStudioInstaller(),
		args: { id: plugin.id, revision: plugin.revision },
	};
}
afterEach(() => {
	for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

describe("Plugin Studio trusted installation", () => {
	it("does not publish or install a draft when confirmation is cancelled", async () => {
		const f = setup();
		f.confirm.mockResolvedValue(false);
		expect(await f.installer.apply(f.studio, f.args, f.context)).toEqual({ cancelled: true });
		expect(existsSync(join(f.directory, "catalog"))).toBe(false);
		expect(f.command.mock.calls.some(([request]) => request.type === "marketplace_action")).toBe(false);
	});
	it("installs exactly the reviewed revision even if the author advances the draft during confirmation", async () => {
		const f = setup();
		f.confirm.mockImplementation(async () => {
			f.studio.execute({
				action: "save",
				id: f.plugin.id,
				expectedRevision: f.plugin.revision,
				files: { ...f.plugin.files, "commands/quick-brief.md": "Different unreviewed instructions" },
			});
			return true;
		});
		const result = await f.installer.apply(f.studio, f.args, f.context);
		expect(result.activation).toBe("applied");
		expect(result.pluginId).toMatch(/^quick-brief@wisa-studio-local-/);
		const catalog = JSON.parse(
			readFileSync(join(f.directory, "catalog", ".claude-plugin", "marketplace.json"), "utf8"),
		);
		expect(
			readFileSync(join(f.directory, "catalog", catalog.plugins[0].source, "commands/quick-brief.md"), "utf8"),
		).toBe(f.plugin.files["commands/quick-brief.md"]);
		expect(f.studio.snapshot().plugins[0].revision).not.toBe(f.plugin.revision);
	});
	it("refuses a replacement session after confirmation without publishing the source", async () => {
		const f = setup();
		f.confirm.mockImplementation(async () => {
			f.setState({ sessionId: "s2", isStreaming: false, isCompacting: false, queuedMessageCount: 0 });
			return true;
		});
		await expect(f.installer.apply(f.studio, f.args, f.context)).rejects.toThrow("idle Agent");
		expect(existsSync(join(f.directory, "catalog"))).toBe(false);
	});
	it.each([
		{ isStreaming: true },
		{ isCompacting: true },
		{ isBackgroundCompacting: true },
		{ queuedMessageCount: 1 },
		{ hasPendingAsyncWork: true },
		{ kind: "chat" },
	])("rejects nonidle or tool-free state %j before confirmation", async fields => {
		const f = setup();
		f.command.mockResolvedValue({
			type: "response",
			command: "get_state",
			success: true,
			data: { sessionId: "s1", isStreaming: false, isCompacting: false, queuedMessageCount: 0, ...fields },
		});
		await expect(f.installer.apply(f.studio, f.args, f.context)).rejects.toThrow("idle Agent");
		expect(f.confirm).not.toHaveBeenCalled();
		expect(existsSync(join(f.directory, "catalog"))).toBe(false);
	});
	it("keeps failures visible and releases the install lock after a rejected operation", async () => {
		const f = setup();
		f.command.mockResolvedValueOnce({
			type: "response",
			command: "get_state",
			success: false,
			error: "Agent disconnected",
		});
		await expect(f.installer.apply(f.studio, f.args, f.context)).rejects.toThrow("Agent disconnected");
		f.confirm.mockResolvedValue(false);
		expect(await f.installer.apply(f.studio, f.args, f.context)).toEqual({ cancelled: true });
	});
	it("prevents concurrent applies while the first confirmation is pending", async () => {
		const f = setup();
		const pending = Promise.withResolvers<boolean>();
		const entered = Promise.withResolvers<void>();
		f.confirm.mockImplementation(async () => {
			entered.resolve();
			return pending.promise;
		});
		const first = f.installer.apply(f.studio, f.args, f.context);
		await entered.promise;
		await expect(f.installer.apply(f.studio, f.args, f.context)).rejects.toThrow("already in progress");
		pending.resolve(false);
		expect(await first).toEqual({ cancelled: true });
	});
});
