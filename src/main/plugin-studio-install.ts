import type { StudioPlugin } from "../shared/plugin-studio";
import type {
	RpcCommand,
	RpcMarketplacesResult,
	RpcPluginsResult,
	RpcResponse,
	RpcSessionState,
} from "../shared/rpc-types";
import type { PluginStudio } from "./plugin-studio";

interface InstallContext {
	command(command: RpcCommand): Promise<RpcResponse>;
	isCurrent(): boolean;
	confirm(plugin: StudioPlugin): Promise<boolean>;
}

/** Only trusted UI can reach this service; authoring tools never install or execute drafts. */
export class PluginStudioInstaller {
	#busy = false;

	async apply(studio: PluginStudio, args: Record<string, unknown>, context: InstallContext) {
		if (this.#busy) throw new Error("A Plugin Studio installation is already in progress");
		this.#busy = true;
		try {
			const checked = async (command: RpcCommand): Promise<unknown> => {
				if (!context.isCurrent()) throw new Error("Plugin installation session changed");
				const response = await context.command(command);
				if (!context.isCurrent()) throw new Error("Plugin installation session changed");
				if (!response.success) throw new Error(response.error ?? "Plugin operation failed");
				const data = response.data as { ok?: boolean; error?: string } | undefined;
				if (data?.ok === false) throw new Error(data.error ?? "Plugin operation failed");
				return response.data;
			};
			const idle = async (sessionId?: string) => {
				const state = (await checked({ type: "get_state" })) as RpcSessionState | undefined;
				if (
					!state?.sessionId ||
					state.kind === "chat" ||
					state.isStreaming !== false ||
					state.isCompacting !== false ||
					state.isBackgroundCompacting ||
					state.queuedMessageCount > 0 ||
					state.hasPendingAsyncWork ||
					(sessionId && state.sessionId !== sessionId)
				) {
					throw new Error("Wait for an idle Agent session before applying a plugin");
				}
				return state.sessionId;
			};
			if (typeof args.revision !== "string") throw new Error("Select the exact plugin revision to apply");
			const plugin = studio.execute({ action: "read", id: args.id, revision: args.revision }).plugin;
			if (!plugin) throw new Error("Plugin revision not found");
			const sessionId = await idle();
			if (!(await context.confirm(plugin))) return { cancelled: true };
			await idle(sessionId);
			const prepared = studio.prepare(plugin.id, plugin.revision);
			const result = (await checked({ type: "get_marketplaces" })) as RpcMarketplacesResult | undefined;
			if (!Array.isArray(result?.marketplaces)) throw new Error("Could not inspect native marketplaces");
			const existing = result.marketplaces.find(
				item => item.name.toLowerCase() === prepared.marketplace.toLowerCase(),
			);
			if (existing && (existing.name !== prepared.marketplace || existing.source !== prepared.source)) {
				throw new Error("Plugin Studio marketplace conflicts with another source");
			}
			const plugins = (await checked({ type: "get_plugins" })) as RpcPluginsResult | undefined;
			if (!Array.isArray(plugins?.plugins)) throw new Error("Could not inspect installed native plugins");
			const previous = plugins.plugins.find(item => (item.id ?? item.name) === prepared.pluginId);
			if (previous?.shadowedBy || previous?.scope === "project")
				throw new Error("This plugin is overridden by a project installation; manage it in Plugins first");
			await idle(sessionId);
			await checked(
				existing
					? { type: "marketplace_action", action: "update", marketplace: prepared.marketplace }
					: { type: "marketplace_action", action: "add", source: prepared.source },
			);
			await idle(sessionId);
			const installed = (await checked({
				type: "marketplace_action",
				action: previous ? "upgrade" : "install",
				marketplace: prepared.marketplace,
				plugin: prepared.pluginName,
			})) as { activation?: string } | undefined;
			let activation = installed?.activation;
			if (previous?.enabled === false) {
				const enabled = (await checked({
					type: "set_plugin_enabled",
					pluginId: prepared.pluginId,
					enabled: true,
					scope: "user",
				})) as { activation?: string } | undefined;
				if (enabled?.activation === "restart-required") activation = enabled.activation;
			}
			return { pluginId: prepared.pluginId, activation };
		} finally {
			this.#busy = false;
		}
	}
}
