import { Check, CircleAlert, Copy, CornerDownLeft, GitBranch } from "lucide-react";
import type { BtwHistoryRecord, BtwHistoryTurn } from "../../../shared/rpc-types";
import { copyText, cx } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { MarkdownRenderer } from "../../lib/markdown";
import { useBtwStore } from "../../stores/btw";
import { toast } from "../../stores/toast";
import { Button, Spinner } from "../common";

const ACTIVITY_STATUS_KEY = {
	running: "btw.activityRunning",
	complete: "btw.activityComplete",
	error: "btw.activityError",
};

interface BtwAnswerProps {
	turn: BtwHistoryTurn;
	recordId: string;
	activity?: BtwHistoryRecord["activity"];
	inject?: BtwHistoryRecord["inject"];
	injectDraft?: string | null;
	onBranch?: () => void;
	branching?: boolean;
}

/** Place the Core preview where the model's last closed draft block was. */
function answerAroundDraft(answer: string): { before: string; after: string } {
	const openTag = "<inject>";
	const closeTag = "</inject>";
	const lastClose = answer.lastIndexOf(closeTag);
	const open = lastClose < openTag.length ? -1 : answer.lastIndexOf(openTag, lastClose - openTag.length);
	if (open === -1) return { before: answer, after: "" };
	const close = answer.indexOf(closeTag, open + openTag.length);
	return { before: answer.slice(0, open), after: answer.slice(close + closeTag.length) };
}

/** The turn's own answer and actions; activity and send state belong to the latest turn only. */
export function BtwAnswer({ turn, recordId, activity, inject, injectDraft, onBranch, branching }: BtwAnswerProps) {
	const t = useT();
	const sendToMain = useBtwStore(state => state.inject);
	const { answer, status } = turn;
	const hasAnswer = Boolean(answer.trim());
	const running = status === "running";
	const canSend = status === "complete" && inject !== undefined;
	const parts = canSend && typeof injectDraft === "string" ? answerAroundDraft(answer) : undefined;
	const sent = inject === "sent";
	if (!hasAnswer && !running && !canSend && !onBranch) return null;

	const copy = async () => {
		if (await copyText(answer)) toast({ variant: "success", message: t("btw.copied") });
		else toast({ variant: "error", message: t("btw.copyFailed") });
	};
	const send = async () => {
		try {
			const result = await sendToMain(recordId);
			if (!result.sent) toast({ variant: "error", message: result.reason ?? t("btw.injectNotSent") });
		} catch (cause) {
			toast({ variant: "error", title: t("btw.injectNotSent"), message: String(cause) });
		}
	};
	const sendControl = canSend ? (
		sent ? (
			<span className="flex items-center gap-1 text-omp-sm text-(--omp-success)">
				<Check aria-hidden size={14} /> {t("btw.injectSent")}
			</span>
		) : (
			<Button
				disabled={inject === "sending"}
				icon={<CornerDownLeft aria-hidden size={14} />}
				onClick={() => void send()}
				size="sm"
				variant="secondary"
			>
				{t(
					inject === "sending"
						? "btw.injectSending"
						: injectDraft === null
							? "btw.injectSendQuestion"
							: "btw.injectSend",
				)}
			</Button>
		)
	) : null;

	return (
		<div className="w-full space-y-2" data-btw-answer>
			{running && activity?.length ? (
				<section aria-label={t("btw.activityLabel")} aria-live="polite" data-btw-activity>
					<ul className="space-y-1 py-1 text-omp-sm text-(--omp-dim)">
						{activity.map(({ tool, status }, index) => (
							<li
								className="flex items-center gap-2"
								data-btw-tool={tool}
								data-btw-status={status}
								key={`${tool}:${index}`}
							>
								<span aria-hidden className="grid size-4 shrink-0 place-items-center">
									{status === "running" ? (
										<Spinner size="sm" />
									) : status === "complete" ? (
										<Check size={14} />
									) : (
										<CircleAlert className="text-(--omp-error)" size={14} />
									)}
								</span>
								<span>
									{t(tool === "read_workspace_file" ? "btw.activityReadFile" : "btw.activityWebSearch")}
								</span>
								<span className={cx("text-omp-xs", status === "error" && "text-(--omp-error)")}>
									{t(ACTIVITY_STATUS_KEY[status])}
								</span>
							</li>
						))}
					</ul>
				</section>
			) : running && !hasAnswer ? (
				<div className="flex items-center gap-2 py-2 text-omp-sm text-(--omp-dim)" role="status">
					<Spinner size="sm" /> {t("btw.thinking")}
				</div>
			) : null}
			{parts ? (
				<>
					{parts.before.trim() ? <MarkdownRenderer content={parts.before} /> : null}
					<div
						data-btw-inject={inject}
						className={cx(
							"rounded-lg border-l-[3px] bg-(--omp-bg-elevated) px-3 py-2",
							sent ? "border-(--omp-success)" : "border-(--omp-ansi-magenta)",
						)}
					>
						<div className="mb-1 text-omp-xs font-medium text-(--omp-dim)">{t("btw.injectLabel")}</div>
						<div className="whitespace-pre-wrap break-words text-omp-md text-(--omp-text)">{injectDraft}</div>
						<div className="mt-2 flex items-center">{sendControl}</div>
					</div>
					{parts.after.trim() ? <MarkdownRenderer content={parts.after} /> : null}
				</>
			) : hasAnswer ? (
				<MarkdownRenderer content={answer} />
			) : null}
			{hasAnswer || onBranch || (!parts && sendControl) ? (
				<div className="flex flex-wrap items-center gap-1">
					{hasAnswer ? (
						<Button icon={<Copy aria-hidden size={14} />} onClick={() => void copy()} size="sm" variant="ghost">
							{t("btw.copy")}
						</Button>
					) : null}
					{onBranch ? (
						<Button
							icon={<GitBranch aria-hidden size={14} />}
							loading={branching}
							onClick={onBranch}
							size="sm"
							variant="ghost"
						>
							{t("btw.branch")}
						</Button>
					) : null}
					{!parts && sendControl ? <div data-btw-inject={inject}>{sendControl}</div> : null}
				</div>
			) : null}
		</div>
	);
}
