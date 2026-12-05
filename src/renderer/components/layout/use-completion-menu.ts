/**
 * useCompletionMenu: derives the completion menu from the draft around the
 * caret. Provider chain (TUI getSuggestions order): slash-arg → github-ref →
 * slash names → @mention → emoji. First provider with items wins; async
 * providers (emoji buckets, dynamic arg RPC) resolve through a cancel token
 * + debounce. Extracted verbatim from InputArea.
 */

import { useEffect, useState } from "react";
import type { SessionKind } from "../../../shared/ipc-types";
import type { AvailableCommand, AvailableModelsResult, ModelInfo } from "../../../shared/rpc-types";
import { isCommandAvailable } from "../../lib/command-availability";
import { getEmojiSuggestions } from "../../lib/emoji";
import { useT } from "../../lib/i18n";
import { useTabRpc } from "../../lib/tab-rpc";
import { useModelStore } from "../../stores/model";
import {
	fuzzyScore,
	MAX_MENTION_FILE_ITEMS,
	MAX_MENU_ITEMS,
	MENTION_SCHEMES,
	SLASH_ARG_RE,
	SLASH_NAME_RE,
} from "./input-area-utils";

export interface CompletionItem {
	value: string;
	label: string;
	description?: string;
	hint?: string;
	/** Section the item sits under in the menu (slash commands: their source). */
	group?: string;
}

function rankSecretId(id: string, query: string): number {
	return id === query ? 0 : id.startsWith(query) ? 1 : 2;
}

/** Order the `/` menu sections appear in; sources not listed sort last. */
export const COMMAND_GROUP_ORDER = ["builtin", "skill", "extension", "custom", "mcp_prompt", "file"] as const;

function commandDescription(
	command: AvailableCommand,
	t: ReturnType<typeof useT>,
	subcommand?: NonNullable<AvailableCommand["subcommands"]>[number],
): string | undefined {
	const fallback = subcommand ? subcommand.description : command.description;
	if (command.source !== "builtin") return fallback;
	const name = command.name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
	const key = !subcommand
		? `cmd.${name}.desc`
		: name === "effort"
			? `input.thinking.level.${subcommand.name}`
			: `cmd.${name}.sub.${subcommand.name.replaceAll(" ", "-")}.desc`;
	const localized = t(key);
	return localized === key ? fallback : localized;
}

/**
 * Slash-command menu rows: every available command (no cap, the menu scrolls),
 * name-prefix matches before substring matches, then grouped by source so the
 * built-ins, skills and extension commands read as separate sections.
 */
export function slashCommandItems(
	commands: AvailableCommand[],
	query: string,
	tabKind: SessionKind,
	t: ReturnType<typeof useT>,
): CompletionItem[] {
	const lower = query.toLowerCase();
	const rank = (command: AvailableCommand): number | null => {
		if (!lower) return 2;
		const names = [command.name, ...(command.aliases ?? [])].map(name => name.toLowerCase());
		if (names.some(name => name.startsWith(lower))) return 0;
		return names.some(name => name.includes(lower)) ? 1 : null;
	};
	const groupIndex = (command: AvailableCommand): number => {
		const index = COMMAND_GROUP_ORDER.indexOf((command.source ?? "builtin") as (typeof COMMAND_GROUP_ORDER)[number]);
		return index === -1 ? COMMAND_GROUP_ORDER.length : index;
	};
	const ranked: { command: AvailableCommand; rank: number; group: number }[] = [];
	for (const command of commands) {
		// Every surface shares one availability rule: never offer a command
		// that does nothing in this tab kind.
		if (!isCommandAvailable(tabKind, command.name)) continue;
		const matched = rank(command);
		if (matched !== null) ranked.push({ command, rank: matched, group: groupIndex(command) });
	}
	ranked.sort(
		(a, b) =>
			(lower ? a.rank - b.rank || a.group - b.group : a.group - b.group) ||
			a.command.name.localeCompare(b.command.name),
	);
	return ranked.map(({ command }) => ({
		value: `/${command.name} `,
		label: `/${command.name}`,
		description: commandDescription(command, t),
		hint: command.input?.hint,
		group: command.source ?? "builtin",
	}));
}

/** Completion menu state: the winning provider's items + replace range. */
export interface CompletionMenu {
	source: "slash-arg" | "github-ref" | "command" | "mention" | "model" | "emoji";
	rangeStart: number;
	rangeEnd: number;
	items: CompletionItem[];
	index: number;
}

/** Replace only the provider's prefix; never consume text after the live caret. */
export function applyCompletion(text: string, cursor: number, menu: CompletionMenu, item: CompletionItem) {
	if (cursor !== menu.rangeEnd) return null;
	return {
		text: `${text.slice(0, menu.rangeStart)}${item.value}${text.slice(cursor)}`,
		caret: menu.rangeStart + item.value.length,
	};
}

export function useCompletionMenu({
	text,
	filePaths,
	commands,
	emojiAutocomplete,
	tabKind,
	sessionId,
	textareaRef,
	setMenu,
}: {
	text: string;
	filePaths: string[];
	commands: AvailableCommand[];
	emojiAutocomplete: boolean;
	tabKind: SessionKind;
	sessionId: string;
	textareaRef: React.RefObject<HTMLTextAreaElement | null>;
	setMenu: (menu: CompletionMenu | null) => void;
}) {
	const t = useT();
	const rpc = useTabRpc();
	const models = useModelStore(state => state.availableModels);
	const isChat = tabKind === "chat";
	const [selection, setSelection] = useState("");
	useEffect(() => {
		const el = textareaRef.current;
		if (!el) return;
		const update = () => setSelection(`${el.selectionStart}:${el.selectionEnd}`);
		el.addEventListener("select", update);
		el.addEventListener("keyup", update);
		el.addEventListener("click", update);
		return () => {
			el.removeEventListener("select", update);
			el.removeEventListener("keyup", update);
			el.removeEventListener("click", update);
		};
	}, [textareaRef]);
	// Derive the completion menu from the draft around the caret. Provider
	// chain (TUI getSuggestions order): slash-arg → github-ref → slash names →
	// @mention → emoji. First provider with items wins; async providers (emoji
	// buckets, dynamic arg RPC) resolve through a cancel token + debounce.
	// biome-ignore lint/correctness/useExhaustiveDependencies: `selection` is the caret mirror; the effect reads `el.selectionStart` directly and re-runs on that state change.
	useEffect(() => {
		const el = textareaRef.current;
		if (!el) {
			setMenu(null);
			return;
		}
		let cancelled = false;
		let timer: number | undefined;
		const cursor = el.selectionStart ?? text.length;
		const before = text.slice(0, cursor);
		const apply = (result: Omit<CompletionMenu, "index" | "rangeEnd"> | null) => {
			if (cancelled || (el.selectionStart ?? text.length) !== cursor) return;
			setMenu(result && result.items.length > 0 ? { ...result, rangeEnd: cursor, index: 0 } : null);
		};
		if (el.selectionEnd !== cursor) {
			apply(null);
			return;
		}

		// 1. Exact slash commands with static subcommands can complete before a space.
		const argMatch = SLASH_ARG_RE.exec(before);
		if (argMatch) {
			const name = (argMatch[1] ?? "").toLowerCase();
			const command = commands.find(
				candidate =>
					candidate.name.toLowerCase() === name || candidate.aliases?.some(alias => alias.toLowerCase() === name),
			);
			const prefix = argMatch[2] ?? "";
			if (
				command &&
				(prefix || (cursor === text.length && command.subcommands?.length && command.allowArgs !== false))
			) {
				if (command.allowArgs === false || !isCommandAvailable(tabKind, command.name)) {
					apply(null);
					return;
				}
				const rangeStart = cursor - prefix.length;
				const subcommands = command.subcommands;
				if (subcommands?.length && !prefix.includes(" ")) {
					const lower = prefix.toLowerCase();
					// A fully typed subcommand is ready to submit, not to re-complete.
					if (subcommands.some(sub => sub.name === lower)) {
						apply(null);
						return;
					}
					const separator = argMatch[2] === undefined ? " " : "";
					const items = subcommands
						.filter(sub => sub.name.startsWith(lower))
						.map(sub => ({
							value: `${separator}${sub.name} `,
							label: sub.name,
							description: commandDescription(command, t, sub),
							hint: sub.usage,
						}));
					if (items.length > 0) {
						apply({ source: "slash-arg", rangeStart, items });
						return;
					}
				}
				if (prefix && command.hasDynamicArgCompletion) {
					timer = window.setTimeout(() => {
						void rpc.getCommandArgCompletions(command.name, prefix).then(response => {
							if (!response.success) {
								apply(null);
								return;
							}
							const data = response.data as { items?: CompletionItem[] } | undefined;
							apply(data?.items?.length ? { source: "slash-arg", rangeStart, items: data.items } : null);
						});
					}, 120);
					return () => {
						cancelled = true;
						clearTimeout(timer);
					};
				}
				apply(null);
				return;
			}
		}

		// 2. GitHub #ref: standalone #<positive-int> at a token boundary (no network).
		const refMatch = /(?:^|[\s"'`(<=])(?:(pr|pull|issue)(\s+))?#([1-9]\d*)$/i.exec(before);
		if (refMatch) {
			const qualifier = refMatch[1]?.toLowerCase();
			const number = refMatch[3] ?? "";
			const rangeStart = cursor - number.length - 1; // include the '#'
			const items =
				qualifier === "pr" || qualifier === "pull"
					? [{ value: `pr://${number} `, label: `pr://${number}` }]
					: qualifier === "issue"
						? [{ value: `issue://${number} `, label: `issue://${number}` }]
						: [
								{
									value: `pr://${number} `,
									label: `pr://${number}`,
									description: t("input.githubPullRequest"),
								},
								{
									value: `issue://${number} `,
									label: `issue://${number}`,
									description: t("input.githubIssue"),
								},
							];
			apply({ source: "github-ref", rangeStart, items });
			return () => {
				cancelled = true;
			};
		}

		// 3. Slash command NAMES at a word boundary.
		const cmdMatch = SLASH_NAME_RE.exec(before);
		if (cmdMatch) {
			const query = (cmdMatch[2] ?? "").toLowerCase();
			const items = slashCommandItems(commands, query, tabKind, t);
			apply({ source: "command", rangeStart: cursor - query.length - 1, items });
			return () => {
				cancelled = true;
			};
		}

		// Only explicit secret references request vault metadata. The typed draft never crosses IPC here.
		const secretMatch = /(?:^|[\s"'`(<=])(@s:([a-z0-9._-]{0,64}))$/i.exec(before);
		if (secretMatch) {
			apply(null);
			if (!sessionId) return;
			const query = secretMatch[2].toLowerCase();
			const rangeStart = cursor - secretMatch[1].length;
			timer = window.setTimeout(() => {
				void rpc
					.command({ type: "get_secret_mentions", sessionId })
					.then(response => {
						if (cancelled || !response.success) return;
						const { ids } = response.data as { ids: string[] };
						const ranked = ids
							.filter(id => id.includes(query))
							.sort((a, b) => rankSecretId(a, query) - rankSecretId(b, query));
						apply({
							source: "mention",
							rangeStart,
							items: ranked.slice(0, MAX_MENU_ITEMS).map(id => ({ value: `@s:${id} `, label: `@s:${id}` })),
						});
					})
					.catch(() => apply(null));
			}, 120);
			return () => {
				cancelled = true;
				window.clearTimeout(timer);
			};
		}

		// 4. @ mention: workspace files (fuzzy) above internal URL schemes.
		const mentionMatch = /(^|\s)@([\w./-]*)$/.exec(before);
		if (mentionMatch) {
			const q = mentionMatch[2] ?? "";
			const items: CompletionItem[] = [];
			const scored: { path: string; score: number }[] = [];
			for (const path of filePaths) {
				const score = fuzzyScore(q, path);
				if (score !== null) scored.push({ path, score });
			}
			scored.sort((a, b) => b.score - a.score || a.path.localeCompare(b.path));
			for (const { path } of scored.slice(0, MAX_MENTION_FILE_ITEMS)) {
				items.push({ value: `@${path} `, label: path });
			}
			const lowerQuery = q.toLowerCase();
			for (const scheme of MENTION_SCHEMES) {
				if (scheme.toLowerCase().includes(lowerQuery)) items.push({ value: scheme, label: scheme });
			}
			apply({ source: "mention", rangeStart: cursor - q.length - 1, items });
			return () => {
				cancelled = true;
			};
		}

		// 5. Model delegation uses the same whitespace-delimited ^selector syntax
		// as tui/prompt/model-mention-syntax.ts. The sidecar owns model scope and
		// identity policy; never infer selectors from display names in the GUI.
		const modelMatch = /(?:^|\s)(\^[^\s^]*)$/.exec(before);
		if (modelMatch) {
			const prefix = modelMatch[1];
			const rangeStart = cursor - prefix.length;
			const query = prefix.slice(1);
			const showModels = (available: ModelInfo[]) => {
				const scored = available.flatMap(model => {
					const selector = `${model.provider}/${model.id}`;
					const score = fuzzyScore(query, `${selector} ${model.name ?? ""}`);
					return score === null ? [] : [{ model, selector, score }];
				});
				scored.sort((a, b) => b.score - a.score);
				apply({
					source: "model",
					rangeStart,
					items: scored.slice(0, MAX_MENU_ITEMS).map(({ model, selector }) => ({
						value: `^${selector} `,
						label: `^${selector}`,
						description: model.name || model.id,
					})),
				});
			};
			// Tool-free chats cannot delegate tasks.
			if (isChat) apply(null);
			else if (models.length > 0) showModels(models);
			else {
				apply(null);
				timer = window.setTimeout(() => {
					// Forced: a non-forced read is answered by a still-fresh cache row,
					// which hides the model a just-added provider contributed.
					void rpc
						.getAvailableModels(true)
						.then(response => {
							if (cancelled) return;
							const data = response.success ? (response.data as AvailableModelsResult | undefined) : undefined;
							showModels(data?.models ?? []);
						})
						.catch(() => {
							if (!cancelled) apply(null);
						});
				}, 120);
			}
			return () => {
				cancelled = true;
				window.clearTimeout(timer);
			};
		}

		// 6. Emoji (async; the bucket JSON lazy-loads on first trigger).
		if (emojiAutocomplete) {
			void getEmojiSuggestions(before).then(result => {
				if (!result) {
					apply(null);
					return;
				}
				apply({ source: "emoji", rangeStart: cursor - result.prefix.length, items: result.items });
			});
			return () => {
				cancelled = true;
			};
		}

		apply(null);
		return () => {
			cancelled = true;
		};
	}, [
		text,
		selection,
		models,
		filePaths,
		commands,
		emojiAutocomplete,
		tabKind,
		sessionId,
		textareaRef,
		setMenu,
		t,
		rpc,
	]);
}
