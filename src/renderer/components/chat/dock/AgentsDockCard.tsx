/** Individual subagent cards in transcript history and their chat-scoped dialog. */
import { Bot, ChevronRight, X } from "lucide-react";
import { memo, useId, useState } from "react";
import type { AgentMessage, SubagentSnapshot } from "../../../../shared/rpc-types";
import { cx, resultDetails, resultText, sanitizeToolText } from "../../../lib/format";
import { useT } from "../../../lib/i18n";
import { MarkdownRenderer } from "../../../lib/markdown";
import { useNowTick } from "../../../lib/now-tick";
import { useSubagentsStore } from "../../../stores/subagents";
import { ModelRoutingNote, modelRoutingForDisplay } from "../../agents/ModelRoutingNote";
import { Badge, Modal } from "../../common";
import { SubagentTranscript } from "../../panels/SubagentTranscript";
import {
	formatElapsed,
	isLiveSubagentStatus,
	statusMeta,
	subagentElapsedMs,
	subagentFacts,
	subagentPrimaryLabel,
} from "../../panels/subagent-graph";
import { CustomMessageCard } from "../CustomMessageCard";

function AgentIdentity({ agent }: { agent: SubagentSnapshot }) {
	const t = useT();
	return agent.agent === "task"
		? t("agents.dock.numbered", { index: agent.index + 1 })
		: `${agent.agent} #${agent.index + 1}`;
}

export const SubagentHistoryCard = memo(function SubagentHistoryCard({
	agentId,
	full,
	onOpen,
	replied = false,
	reused = false,
}: {
	agentId: string;
	full: boolean;
	onOpen: (id: string) => void;
	replied?: boolean;
	reused?: boolean;
}) {
	const agent = useSubagentsStore(state => state.subagents.get(agentId));
	const now = useNowTick(!!agent && agent.live !== false && isLiveSubagentStatus(agent.status));
	const t = useT();
	if (!agent) return null;
	const meta = statusMeta(agent.status);
	const elapsed = subagentElapsedMs(agent, now);
	const title = subagentPrimaryLabel(agent);
	const detail = full && meta.live ? agent.progress?.lastIntent?.trim() : undefined;
	const facts = subagentFacts(agent, t("sessionInfo.tokens"));
	const routing = modelRoutingForDisplay(
		agent.progress?.modelRouting,
		agent.progress?.resolvedModelRoute,
		facts.model,
		agent.progress?.resolvedModelIsFallback,
	);
	const showRouting = routing && (routing.status !== "selecting" || (meta.live && agent.live !== false));
	const actualModel = routing?.status === "selected" && routing.model === facts.model ? undefined : facts.model;

	return (
		<div className="omp-agent-activity">
			<button
				aria-haspopup="dialog"
				className="flex w-full min-w-0 items-start gap-2 px-1 py-1 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--omp-accent)"
				onClick={event => {
					event.currentTarget.focus({ preventScroll: true });
					onOpen(agent.id);
				}}
				title={t("agents.dock.toggleTranscript")}
				type="button"
			>
				<ChevronRight aria-hidden="true" className="mt-0.5 shrink-0 text-(--omp-dim)" size={12} />
				<span className="min-w-0 flex-1">
					<span className="flex min-w-0 items-center gap-1.5">
						<span className="min-w-0 flex-1 truncate text-omp-sm font-medium text-(--omp-text)" title={title}>
							{title}
						</span>
						<Badge dot={meta.live} pulse={meta.live} variant={meta.variant}>
							{t(meta.labelKey)}
						</Badge>
					</span>
					<span className="mt-1 flex min-w-0 items-center gap-1 text-omp-xxs text-(--omp-dim)">
						<Bot className="shrink-0 text-(--omp-status-subagents)" size={10} />
						<span className="shrink-0 tabular-nums">
							<AgentIdentity agent={agent} />
						</span>
						{actualModel && <span className="min-w-0 truncate">- {actualModel}</span>}
						{facts.usage && <span className="shrink-0 tabular-nums">- {facts.usage}</span>}
						{elapsed !== null && <span className="ml-auto shrink-0 tabular-nums">{formatElapsed(elapsed)}</span>}
						{reused && <span className="shrink-0">· {t("agents.dock.reused")}</span>}
					</span>
					{showRouting && (
						<span className="mt-1 block">
							<ModelRoutingNote routing={routing} />
						</span>
					)}
					{replied && (
						<span className="mt-1 block text-omp-xxs text-(--omp-muted)">{t("agents.dock.replied")}</span>
					)}
					{detail && detail !== title && (
						<span className="mt-1 block truncate text-omp-xs text-(--omp-muted)" title={detail}>
							{detail}
						</span>
					)}
				</span>
			</button>
		</div>
	);
});

/** Mounted outside the virtual rows so scrolling never owns the dialog's lifetime. */
export function SubagentHistoryDialog({
	agentId,
	dialogHost,
	completions,
	fallbackRestoreFocus,
	onClose,
}: {
	agentId: string | null;
	dialogHost: HTMLElement;
	completions: readonly AgentMessage[] | undefined;
	fallbackRestoreFocus?: () => HTMLElement | null;
	onClose: () => void;
}) {
	const agent = useSubagentsStore(state => (agentId ? state.subagents.get(agentId) : undefined));
	const title = agent ? subagentPrimaryLabel(agent) : undefined;
	const [selection, setSelection] = useState({ id: agentId, revision: 0 });
	// A quick reopen during Modal's exit animation still starts a fresh inspection.
	if (selection.id !== agentId) setSelection({ id: agentId, revision: selection.revision + 1 });
	return (
		<Modal
			ariaLabel={title}
			bodyClassName="flex flex-col overflow-hidden!"
			chromeless
			fallbackRestoreFocus={fallbackRestoreFocus}
			host={dialogHost}
			onClose={onClose}
			open={agent !== undefined}
			panelClassName="omp-subagent-inspector"
			size="md"
		>
			{agent && title && (
				<SubagentInspector
					agent={agent}
					completions={completions}
					key={selection.revision}
					onClose={onClose}
					title={title}
				/>
			)}
		</Modal>
	);
}

const INSPECTOR_TABS = ["report", "conversation"] as const;
type InspectorTab = (typeof INSPECTOR_TABS)[number];

function SubagentInspector({
	agent,
	completions,
	onClose,
	title,
}: {
	agent: SubagentSnapshot;
	completions: readonly AgentMessage[] | undefined;
	onClose: () => void;
	title: string;
}) {
	const t = useT();
	const id = useId();
	const hasReport = !!completions?.length;
	const [tab, setTab] = useState<InspectorTab>(hasReport ? "report" : "conversation");
	const [focusedTab, setFocusedTab] = useState<InspectorTab | null>(null);
	const [viewedConversation, setViewedConversation] = useState(!hasReport);
	const activeTab = hasReport ? tab : "conversation";
	const showingConversation = activeTab === "conversation";
	return (
		<>
			<InspectorHeader agent={agent} title={title} onClose={onClose} />
			<div
				aria-label={t("agents.dock.inspectorTabs")}
				className="flex shrink-0 gap-1 border-b border-(--omp-border-muted) px-4"
				onBlur={event => {
					if (!event.currentTarget.contains(event.relatedTarget)) setFocusedTab(null);
				}}
				onKeyDown={event => {
					if (!hasReport) return;
					let next: InspectorTab;
					if (event.key === "Home") next = "report";
					else if (event.key === "End") next = "conversation";
					else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
						next =
							event.target === event.currentTarget.ownerDocument.getElementById(`${id}-report-tab`)
								? "conversation"
								: "report";
					} else return;
					event.preventDefault();
					event.currentTarget.ownerDocument.getElementById(`${id}-${next}-tab`)?.focus();
				}}
				role="tablist"
			>
				{INSPECTOR_TABS.map(item => {
					const selected = activeTab === item;
					const disabled = item === "report" && !hasReport;
					return (
						<button
							aria-controls={`${id}-${item}-panel`}
							aria-selected={selected}
							className={cx(
								"min-h-10 rounded-t-md border-b-2 px-2 text-omp-sm font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--omp-accent) disabled:opacity-60",
								selected
									? "border-(--omp-accent) text-(--omp-text)"
									: "border-transparent text-(--omp-muted) enabled:hover:text-(--omp-text)",
							)}
							disabled={disabled}
							id={`${id}-${item}-tab`}
							key={item}
							onClick={() => {
								setTab(item);
								if (item === "conversation") setViewedConversation(true);
							}}
							onFocus={() => setFocusedTab(item)}
							role="tab"
							tabIndex={!disabled && (focusedTab ?? activeTab) === item ? 0 : -1}
							type="button"
						>
							{item === "report" ? t("agents.dock.report") : t("agents.dock.conversation")}
						</button>
					);
				})}
			</div>
			<div
				aria-labelledby={`${id}-report-tab`}
				className="omp-subagent-inspector-scroll px-4 py-3"
				hidden={showingConversation}
				id={`${id}-report-panel`}
				role="tabpanel"
				tabIndex={showingConversation ? undefined : 0}
			>
				{!showingConversation && completions && <SubagentReports messages={completions} />}
			</div>
			<div
				aria-labelledby={`${id}-conversation-tab`}
				className="omp-subagent-inspector-scroll omp-transcript-editorial"
				hidden={!showingConversation}
				id={`${id}-conversation-panel`}
				role="tabpanel"
				tabIndex={showingConversation ? 0 : undefined}
			>
				{(showingConversation || viewedConversation) && (
					<SubagentTranscript agent={agent} conversationOnly visible={showingConversation} />
				)}
			</div>
		</>
	);
}

function InspectorHeader({ agent, title, onClose }: { agent: SubagentSnapshot; title: string; onClose: () => void }) {
	const t = useT();
	const status = statusMeta(agent.status);
	const live = agent.live !== false && status.live;
	const now = useNowTick(live);
	const elapsed = subagentElapsedMs(agent, now);
	const { model, usage } = subagentFacts(agent, t("sessionInfo.tokens"));
	return (
		<header className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 px-4 pt-3">
			<div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-omp-xs text-(--omp-muted)">
				<span className="inline-flex min-w-0 items-center gap-2 tabular-nums">
					<Bot aria-hidden="true" className="shrink-0 text-(--omp-status-subagents)" size={16} />
					<span className="truncate">
						<AgentIdentity agent={agent} />
					</span>
				</span>
				<Badge dot={live} variant={status.variant}>
					{t(status.labelKey)}
				</Badge>
			</div>
			<button
				aria-label={t("common.close")}
				className="row-span-2 grid size-9 place-items-center rounded-lg text-(--omp-muted) hover:bg-(--omp-bg-tertiary) hover:text-(--omp-text) focus-visible:outline-2 focus-visible:outline-(--omp-accent)"
				onClick={onClose}
				type="button"
			>
				<X aria-hidden="true" size={16} />
			</button>
			<h2 className="mt-1 line-clamp-2 min-w-0 text-omp-xl font-semibold [overflow-wrap:anywhere]" title={title}>
				{title}
			</h2>
			{(model || usage || elapsed !== null) && (
				<div className="col-span-2 mt-2 flex min-w-0 flex-wrap gap-x-3 gap-y-1 text-omp-xs text-(--omp-muted) tabular-nums">
					{model && (
						<span className="min-w-0 truncate" title={model}>
							{model}
						</span>
					)}
					{usage && <span>{usage}</span>}
					{elapsed !== null && <span>{formatElapsed(elapsed)}</span>}
				</div>
			)}
		</header>
	);
}

/** The folded notice still carries the whole batch body; only show this agent's sections. */
function reportBodies(message: AgentMessage): string[] {
	if (message.customType !== "async-result") return [];
	const jobs: unknown = resultDetails(message)?.jobs;
	const body = resultText(message.content)
		.trim()
		.replace(/^<system-notice\s*>\s*|\s*<\/system-notice\s*>$/g, "");
	if (!body || !Array.isArray(jobs)) return [];
	const sections = [...body.matchAll(/^── Job (\S+)(?: \([^\r\n]*\))? ──[^\S\r\n]*\r?$/gm)];
	if (sections.length === 0) {
		// Single-job notices put the report below the delivery line.
		return jobs.length === 1 ? [body.slice(body.indexOf("\n") + 1).trim()] : [];
	}
	return sections.flatMap((section, index) => {
		if (!jobs.some(job => job && typeof job === "object" && job.jobId === section[1])) return [];
		const text = body.slice(section.index + section[0].length, sections[index + 1]?.index).trim();
		return text ? [text] : [];
	});
}

const SubagentReports = memo(function SubagentReports({ messages }: { messages: readonly AgentMessage[] }) {
	return (
		<div className="divide-y divide-(--omp-border-muted) [overflow-wrap:anywhere]">
			{messages.map((message, index) => {
				const reports = reportBodies(message);
				return (
					<div className="space-y-3 py-3 first:pt-0 last:pb-0" key={message.entryId ?? index}>
						{reports.length > 0 ? (
							reports.map((report, reportIndex) => (
								<MarkdownRenderer content={sanitizeToolText(report)} key={reportIndex} />
							))
						) : (
							<CustomMessageCard inProcess message={message} />
						)}
					</div>
				);
			})}
		</div>
	);
});
