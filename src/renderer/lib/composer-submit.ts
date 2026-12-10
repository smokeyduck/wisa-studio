/**
 * Composer message submission policy. Text-mode slash commands execute
 * server-side through the prompt RPC. Builtins that require an interactive
 * surface are resolved through the same GUI affordance registry as the
 * command palette, so they can never leak into model context as literal text.
 * Session-replacing commands are blocked while a turn runs. Local-only
 * server commands rehydrate after settlement so transcript/context state
 * reflects the mutation.
 */

import type { AvailableCommand, ImageContent, RpcResponse } from "../../shared/rpc-types";
import { hydrateSession } from "../hooks/use-rpc-events";
import { useSessionStore } from "../stores/session";
import { toast } from "../stores/toast";
import { buildCurrentCommandMenu, type CommandAffordance, withGuiNativeCommands } from "./command-registry";
import { translate } from "./i18n";
import { parseComposerMode } from "./input-modes";
import { canonicalSecretsCommand, hasSecretsCommand } from "./secrets-command";
import type { TabRpc } from "./tab-rpc";

export { hasQueuedSecretsCommand, isSecretsCommand } from "./secrets-command";

export type ComposerSendMode = "prompt" | "steer" | "followUp";

/** Builtin slash commands that replace the session server-side. */
const SESSION_REPLACING_COMMANDS: Record<string, true> = { new: true, clear: true };
// The desktop requires a visible preview/start step even when Core exposes a
// directly executable text command, or command discovery has not completed.
// `drop` is a GUI alias for `delete`, no longer advertised by Core.
const GUI_CONFIRMATION_COMMANDS = new Set(["share", "live", "btw", "delete", "drop"]);
const GUI_NATIVE_COMMANDS: Record<string, true> = {
	"customize-notch": true,
	"customize-plugin": true,
	"customize-agent-pack": true,
};

export type ComposerSubmit =
	/** Session-replacing command while busy — draft stays, warning toasted. */
	| { kind: "blocked" }
	/** A nonempty `?` draft goes to the session's side-question history. */
	| { kind: "btw"; question: string }
	/** Exact `/clear` — native clear_context RPC path (lib/messages.clearSessionContext). */
	| { kind: "clear" }
	/** A GUI-native command opened/executed its affordance synchronously. */
	| { kind: "handled" }
	/** Exact `/compact` — its own RPC; a refusal ("nothing to compact") is an
	 * outcome to report, not a lost message to restore. */
	| { kind: "compact"; request: () => Promise<RpcResponse> }
	/** Dispatch this lazy request; on success call {@link settleComposerResponse}. */
	| { kind: "send"; request: () => Promise<RpcResponse>; resumes?: true };

function runGuiAffordance(affordance: CommandAffordance, args?: string): boolean {
	const reportFailure = (cause: unknown): void => {
		toast({ variant: "error", title: translate("palette.failed"), message: String(cause) });
	};
	switch (affordance.kind) {
		case "action":
			void Promise.resolve(affordance.run(args)).catch(reportFailure);
			return true;
		case "toggle":
			void Promise.resolve(affordance.set(!affordance.get())).catch(reportFailure);
			return true;
		case "picker":
		case "window":
			affordance.open();
			return true;
		case "unavailable":
			toast({ variant: "warning", message: affordance.reason || translate("unavailable.tuiOnly") });
			return false;
		case "prompt":
		case "submenu":
			toast({ variant: "warning", message: translate("unavailable.tuiOnly") });
			return false;
	}
}

function findGuiOnlyBuiltin(message: string, commands: AvailableCommand[]): AvailableCommand | undefined {
	const name = /^\/([a-z0-9-]+)/i.exec(message)?.[1]?.toLowerCase();
	if (!name) return undefined;
	const matchingCommands = commands.filter(
		command => command.name.toLowerCase() === name || command.aliases?.some(alias => alias.toLowerCase() === name),
	);
	if (GUI_NATIVE_COMMANDS[name]) {
		return { name, source: "builtin", description: name, textModeExecutable: false };
	}
	// A user/extension command wins over the builtin even if discovery lists
	// both, and aliases must retain the same ownership as their command.
	const command =
		(name === "goal"
			? matchingCommands.find(command => command.source && command.source !== "builtin")
			: undefined) ?? matchingCommands[0];
	if (
		command?.name === "computer" &&
		command.source === "builtin" &&
		/^\/[a-z0-9-]+[ \t]+status$/i.test(message.trim())
	) {
		// Core handles session-scoped on/off, but status is a read-only GUI action.
		return command;
	}
	if (name === "goal" && (!command?.source || command.source === "builtin")) {
		const subcommand = /^\/goal\s+(\S+)/i.exec(message)?.[1];
		// Preserve Core's explicitly executable management grammar. Prefer its
		// advertised grammar; older discovery omits subcommands but supports the
		// show/pause/resume/drop/budget grammar from builtin-modes.ts. `set`
		// starts a new objective, so it must use the guided interview instead.
		const management =
			subcommand !== "set" &&
			(command?.subcommands
				? command.subcommands.some(candidate => candidate.name === subcommand)
				: subcommand !== undefined && ["show", "pause", "resume", "drop", "budget"].includes(subcommand));
		if (command?.textModeExecutable === true && management) return undefined;
		return command ?? { name, source: "builtin", description: name, textModeExecutable: false };
	}
	if ((name === "model" || name === "models" || name === "switch") && (!command || command.source === "builtin")) {
		// The desktop owns the argument-free picker; Core owns selector grammar,
		// including aliases, reasoning, tier, and session-only /switch semantics.
		if (!/^\/[a-z]+\s+\S/i.test(message.trim()) || command?.textModeExecutable !== true) {
			return command ?? { name, source: "builtin", description: name };
		}
	}
	if (GUI_CONFIRMATION_COMMANDS.has(name) && (!command || command.source === "builtin")) {
		return command ?? { name, source: "builtin", description: name, textModeExecutable: false };
	}
	return command?.source === "builtin" && command.textModeExecutable === false ? command : undefined;
}

export function isGuiOnlyBuiltinCommand(message: string, commands: AvailableCommand[]): boolean {
	return findGuiOnlyBuiltin(message, commands) !== undefined;
}

function runGuiOnlyBuiltin(message: string, commands: AvailableCommand[]): boolean | undefined {
	const wireCommand = findGuiOnlyBuiltin(message, commands);
	if (!wireCommand) return undefined;
	const match = /^\/([a-z0-9-]+)(?:\s+([\s\S]*))?$/i.exec(message.trim());
	const name = match?.[1]?.toLowerCase() ?? wireCommand.name.toLowerCase();
	const args = match?.[2]?.trim() || undefined;
	const item = buildCurrentCommandMenu(commands).find(
		candidate =>
			candidate.name.toLowerCase() === wireCommand.name.toLowerCase() ||
			candidate.aliases?.some(alias => alias.toLowerCase() === name),
	);
	if (!item) {
		toast({ variant: "warning", message: translate("unavailable.tuiOnly") });
		return false;
	}
	if (args && (item.name === "model" || item.name === "switch")) {
		// A selector is never a request to open the picker. Keep the draft when
		// command discovery has not confirmed that Core can handle it locally.
		toast({
			variant: "warning",
			message: translate(wireCommand.textModeExecutable === false ? "unavailable.tuiOnly" : "common.notConnected"),
		});
		return false;
	}
	if (item.name === "computer" && item.affordance.kind === "submenu" && args?.toLowerCase() === "status") {
		const status = item.affordance.items.find(candidate => candidate.name === "computer status");
		if (status) return runGuiAffordance(status.affordance);
	}
	return runGuiAffordance(item.affordance, args);
}

export function planComposerSubmit(input: {
	message: string;
	wireMessage?: string;
	voiceLanguage?: string;
	images: ImageContent[];
	isStreaming: boolean;
	mode: ComposerSendMode;
	commands: AvailableCommand[];
	rpc?: Pick<TabRpc, "compact" | "followUp" | "prompt" | "steer" | "resume">;
}): ComposerSubmit {
	const { message, wireMessage = message, images, isStreaming, mode, rpc = window.omp.rpc } = input;
	if (hasSecretsCommand(message) || (wireMessage !== message && hasSecretsCommand(wireMessage))) {
		const local = canonicalSecretsCommand(message);
		if (!local || canonicalSecretsCommand(wireMessage) !== local || images.length > 0) {
			toast({ variant: "warning", message: translate("input.secretsUsage") });
			return { kind: "blocked" };
		}
		// Older or not-yet-discovered Core versions may send even the fixed
		// literals to a model; require this tab to advertise the local builtin.
		if (
			!input.commands.some(
				command =>
					command.name === "secrets" && command.source === "builtin" && command.textModeExecutable === true,
			)
		) {
			toast({ variant: "warning", message: translate("input.secretsUnavailable") });
			return { kind: "blocked" };
		}
		return { kind: "send", request: () => rpc.prompt(local) };
	}
	const session = useSessionStore.getState();
	if (
		images.length === 0 &&
		wireMessage === message &&
		session.continueShortcuts.includes(message) &&
		!(session.goalState?.status === "answering" && /[\p{L}\p{N}]/u.test(message))
	) {
		return { kind: "send", resumes: true, request: () => rpc.resume() };
	}
	const commands = withGuiNativeCommands(input.commands);
	const shortcut = parseComposerMode(message);
	if (shortcut?.mode === "btw") {
		return shortcut.body
			? { kind: "btw", question: parseComposerMode(wireMessage)?.body ?? shortcut.body }
			: { kind: "blocked" };
	}
	const isSlashCommand = message.startsWith("/");
	if (isSlashCommand && isStreaming) {
		const commandName = /^\/([a-z-]+)/i.exec(message)?.[1]?.toLowerCase();
		if (commandName !== undefined && SESSION_REPLACING_COMMANDS[commandName]) {
			toast({ variant: "warning", message: translate("sessionSwitch.busyBlocked") });
			return { kind: "blocked" };
		}
	}
	// Typed `/clear` (no args) takes the native clear_context RPC — forwarding it
	// as prompt text would fall through the TUI-only builtin and reach the model
	// as a literal user message.
	if (isSlashCommand && message.trim() === "/clear") {
		return { kind: "clear" };
	}
	// Manual compaction can spend minutes in provider summarization. Route the
	// exact command through its dedicated RPC so it gets the compact timeout
	// instead of timing out as an 8s prompt while still blocking the RPC queue.
	if (isSlashCommand && message.trim() === "/compact") {
		return { kind: "compact", request: () => rpc.compact() };
	}
	const guiHandled = isSlashCommand ? runGuiOnlyBuiltin(message, commands) : undefined;
	if (guiHandled !== undefined) return { kind: guiHandled ? "handled" : "blocked" };
	if (input.voiceLanguage) {
		const language = input.voiceLanguage;
		if (!isSlashCommand && isStreaming) {
			return {
				kind: "send",
				request: () =>
					mode === "followUp"
						? rpc.followUp(wireMessage, images, language)
						: rpc.steer(wireMessage, images, language),
			};
		}
		return { kind: "send", request: () => rpc.prompt(wireMessage, images, undefined, language) };
	}
	if (!isSlashCommand && isStreaming) {
		return {
			kind: "send",
			request: () => (mode === "followUp" ? rpc.followUp(wireMessage, images) : rpc.steer(wireMessage, images)),
		};
	}
	return { kind: "send", request: () => rpc.prompt(wireMessage, images) };
}

/** Post-success settle: rehydrate after local-only slash commands. */
export async function settleComposerResponse(
	response: RpcResponse,
	hydrate: () => Promise<void> = hydrateSession,
): Promise<void> {
	if (!response.success) return;
	const data: unknown = response.data;
	if (
		response.command === "compact" ||
		(data !== null && typeof data === "object" && "agentInvoked" in data && data.agentInvoked === false)
	) {
		await hydrate();
	}
}
