/**
 * Tool-approval dialog. The sidecar routes tool approval through a plain
 * `select` extension-UI request ending in [<approve once>, <session>?, "Deny"] —
 * under `always-ask-cached` the same request also leads with grant options
 * ("remember this file/folder" choices, rendered here as extra rows) — and a
 * title of the form "Allow tool: <name>\n<details>". This component gives that
 * prompt a dedicated surface: tool name, capability tier badge, and a
 * monospace args preview. Deny (or closing the dialog) answers with the
 * "Deny" option.
 */

import { ShieldAlert, ShieldCheck } from "lucide-react";
import { type KeyboardEvent as ReactKeyboardEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
	APPROVAL_DENY,
	type ApprovalSelect,
	approvalOnceOption,
	parseApprovalTitle,
} from "../../../shared/approval-prompt";
import { useDisplayPreference } from "../../lib/display-preferences";
import { useT } from "../../lib/i18n";
import { isImeKeyEvent } from "../../lib/ime";
import { useComposerStore } from "../../stores/composer";
import { useSessionStore } from "../../stores/session";
import { useRuntimeTabId } from "../../stores/session-runtime-context";
import { useSettingsStore } from "../../stores/settings";
import { Badge, type BadgeVariant, Button, Modal, TextArea } from "../common";
import { isTopmostDialog } from "../common/dialog-layer";
import { useComposerSubmit } from "../layout/use-composer-submit";

const SESSION_OPTION = /^Approve (.+) for this session$/;
// Match Core's arming window so a composer chord already in flight cannot approve.
const APPROVE_ARM_MS = 500;

/** The "approve for this session" option and the subject it names, when the prompt offers one. */
function sessionOption(request: ApprovalSelect): { value: string; subject: string } | undefined {
	for (const option of request.options) {
		const subject = SESSION_OPTION.exec(option)?.[1];
		if (subject !== undefined) return { value: option, subject };
	}
	return undefined;
}

/** Grant ("remember") options: every option that is not one-time approval, session approval or denial. */
function grantOptions(request: ApprovalSelect, once: string | undefined, session: string | undefined): string[] {
	return request.options.filter(option => option !== once && option !== session && option !== APPROVAL_DENY);
}

const READ_TOOLS = new Set([
	"read",
	"grep",
	"glob",
	"ls",
	"find",
	"lsp",
	"web_search",
	"inspect_image",
	"recall",
	"get_branch_messages",
]);

const WRITE_TOOLS = new Set([
	"edit",
	"write",
	"ast_edit",
	"apply_patch",
	"memory_edit",
	"retain",
	"reflect",
	"learn",
	"manage_skill",
	"set_session_name",
	"todo",
	"goal",
]);

/** Tier badge: read=green, write=yellow, exec=red (default tier is exec). */
function tierFor(toolName: string): { key: string; variant: BadgeVariant } {
	if (READ_TOOLS.has(toolName)) return { key: "approval.tier.read", variant: "success" };
	if (WRITE_TOOLS.has(toolName)) return { key: "approval.tier.write", variant: "warning" };
	return { key: "approval.tier.exec", variant: "error" };
}

export function ApprovalDialog({
	request,
	onRespond,
}: {
	request: ApprovalSelect;
	onRespond: (response: { value: string }) => void;
}) {
	const strict = useSettingsStore(state => state.approvalKeys === "strict");
	const bodyRef = useRef<HTMLDivElement>(null);
	const [openedAt] = useState(() => performance.now());
	const approve = approvalOnceOption(request);
	const composer = useComposerStore();
	const status = useSessionStore(state => state.status);
	const tabId = useRuntimeTabId();
	const emojiAutocomplete = useDisplayPreference("emojiAutocomplete");
	const [navigated, setNavigated] = useState<string | null>(null);
	const hasDraft =
		tabId !== null && (composer.draft.trim().length > 0 || composer.images.length > 0 || composer.files.length > 0);
	const sendDraft = useComposerSubmit({
		text: composer.draft,
		sending: composer.sending,
		status,
		isStreaming: true,
		queuedMessageCount: 0,
		commands: [],
		emojiAutocomplete,
		routeReady: tabId !== null,
		setText: composer.setDraft,
		setImages: composer.setImages,
		setMenu: () => {},
		setSending: composer.setSending,
		approval: { requestId: request.id, onSteered: () => onRespond({ value: APPROVAL_DENY }) },
	});
	const draftKey = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
		if (isImeKeyEvent(event.nativeEvent) || event.altKey || event.metaKey || event.ctrlKey) return;
		if (!strict && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
			event.preventDefault();
			const choices = [APPROVAL_DENY, ...request.options.filter(option => option !== APPROVAL_DENY)];
			const index = navigated === null ? 0 : choices.indexOf(navigated);
			setNavigated(choices[(index + (event.key === "ArrowDown" ? 1 : choices.length - 1)) % choices.length]!);
		} else if (event.key === "Enter" && !event.shiftKey) {
			event.preventDefault();
			if (event.repeat || composer.sending) return;
			if (!strict && navigated && navigated !== APPROVAL_DENY) {
				if (performance.now() - openedAt >= APPROVE_ARM_MS) onRespond({ value: navigated });
			} else if (hasDraft) sendDraft();
		}
	};
	useLayoutEffect(() => {
		const panel = bodyRef.current?.closest<HTMLElement>('[role="dialog"]') ?? null;
		const onKey = (event: KeyboardEvent) => {
			const enter = event.key === "Enter";
			const approveChord =
				event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey && (enter || event.key === "q");
			const inDraft = event.target instanceof HTMLElement && event.target.tagName === "TEXTAREA";
			const strictActivation = strict && !inDraft && (enter || event.key === " ");
			if (!(approveChord || strictActivation) || !isTopmostDialog(panel) || isImeKeyEvent(event)) return;
			const canAnswer = !event.defaultPrevented && event.target instanceof Node && panel?.contains(event.target);
			event.preventDefault();
			event.stopImmediatePropagation();
			if (
				approveChord &&
				canAnswer &&
				!composer.sending &&
				!event.repeat &&
				approve &&
				performance.now() - openedAt >= APPROVE_ARM_MS
			) {
				onRespond({ value: approve });
			}
		};
		document.addEventListener("keydown", onKey, true);
		return () => document.removeEventListener("keydown", onKey, true);
	}, [approve, onRespond, openedAt, strict, composer.sending]);
	const t = useT();
	const { toolName, body } = useMemo(() => {
		const { toolName: name, body: rest } = parseApprovalTitle(request.title);
		return { toolName: name || t("approval.unknownTool"), body: rest };
	}, [request.title, t]);

	const tier = tierFor(toolName);
	const session = sessionOption(request);
	const grants = grantOptions(request, approve, session?.value);
	const deny = () => onRespond({ value: APPROVAL_DENY });

	return (
		<Modal onClose={deny} open size="md" title={t("approval.title")}>
			<div className="flex flex-col" ref={bodyRef}>
				<div className="flex items-center gap-2.5">
					<ShieldAlert className="shrink-0 text-(--omp-warning)" size={18} />
					<span className="min-w-0 flex-1 truncate font-mono text-omp-md font-semibold text-(--omp-text)">
						{toolName}
					</span>
					<Badge dot variant={tier.variant}>
						{t(tier.key)}
					</Badge>
				</div>
				<div className="mt-3 max-h-[45vh] overflow-y-auto rounded-md border border-(--omp-border-muted) bg-(--omp-code-bg) p-3">
					{body ? (
						<pre className="font-mono text-omp-sm leading-[1.55] break-words whitespace-pre-wrap text-(--omp-muted)">
							{body}
						</pre>
					) : (
						<span className="text-omp-sm text-(--omp-dim) italic">{t("approval.noArgs")}</span>
					)}
				</div>
				{tabId !== null && (
					<div className="mt-3">
						<TextArea
							label={t("approval.guidance")}
							value={composer.draft}
							onChange={event => {
								if (!hasDraft) setNavigated(null);
								composer.editDraft(event.target.value);
							}}
							onKeyDown={draftKey}
							disabled={composer.sending}
						/>
						{navigated && (
							<p className="mt-1 text-omp-xs text-(--omp-muted)" aria-live="polite">
								{navigated}
							</p>
						)}
					</div>
				)}
				{grants.length > 0 && (
					<div className="mt-3 flex flex-col gap-1.5">
						<span className="text-omp-xs font-medium text-(--omp-dim)">{t("approval.remember")}</span>
						{grants.map(option => (
							<button
								disabled={composer.sending}
								className="rounded-md border border-(--omp-border-muted) px-3 py-1.5 text-left text-omp-xs text-(--omp-text-secondary) transition-colors hover:border-(--omp-border-accent) hover:bg-(--omp-selected-bg)"
								key={option}
								onClick={() => onRespond({ value: option })}
								type="button"
							>
								{option}
							</button>
						))}
					</div>
				)}
				<div className="mt-4 flex items-center justify-between gap-2">
					<span className="text-omp-xs text-(--omp-dim)">
						{strict && approve ? t("approval.strictKeysHint") : t("approval.waiting")}
					</span>
					<div className="flex gap-2">
						<Button
							onClick={hasDraft ? () => sendDraft() : deny}
							disabled={composer.sending}
							size="md"
							variant="danger"
						>
							{t(hasDraft ? "approval.denyAndSend" : "approval.deny")}
						</Button>
						{session ? (
							<Button
								disabled={composer.sending}
								className="max-w-64"
								onClick={() => onRespond({ value: session.value })}
								size="md"
								title={session.value}
								variant="secondary"
							>
								<span className="truncate">{t("approval.approveSession", { subject: session.subject })}</span>
							</Button>
						) : null}
						{approve && (
							<Button
								disabled={composer.sending}
								aria-keyshortcuts="Control+Enter Control+Q"
								variant="primary"
								size="md"
								icon={<ShieldCheck size={13} />}
								onClick={() => onRespond({ value: approve })}
							>
								{t(grants.length > 0 ? "approval.approveOnce" : "approval.approve")}
							</Button>
						)}
					</div>
				</div>
			</div>
		</Modal>
	);
}
