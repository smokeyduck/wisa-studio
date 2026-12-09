/**
 * Overview drawer tab: what is true of this session right now, one card per
 * question — how full the context is, where the agent works, what is running,
 * and which MCP servers it can reach. Each card links to the
 * full view instead of repeating its controls. Chat tabs have no tools, so they
 * show only Context, Workspace and Running.
 */
import {
	Activity,
	Check,
	Circle,
	FolderGit2,
	FolderOpen,
	Gauge,
	GitBranch,
	type LucideIcon,
	MessageSquare,
	Puzzle,
	Server,
	Users,
	X,
} from "lucide-react";
import { type ReactNode, useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import { getBtwLatestTurn, type SessionStats } from "../../../shared/rpc-types";
import { useAutoCompactAt } from "../../hooks/use-compaction-config";
import { useContextReport } from "../../hooks/use-context-report";
import { useGitStatus } from "../../hooks/use-git-status";
import { useMcpServers } from "../../hooks/use-mcp-servers";
import { useSessionStats } from "../../hooks/use-session-stats";
import { contextSegments, contextUsageView, formatContextUsage } from "../../lib/context-usage";
import { describeError } from "../../lib/errors";
import { openPathExternally } from "../../lib/file-actions";
import { basename, shortenPath } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { modelLabel } from "../../lib/model-label";
import { useBtwStore } from "../../stores/btw";
import { mcpServerState } from "../../stores/mcp";
import { useMessagesStore } from "../../stores/messages";
import { useModelStore } from "../../stores/model";
import { useSessionStore } from "../../stores/session";
import { useSubagentsStore } from "../../stores/subagents";
import { useActiveTabKind } from "../../stores/tabs";
import { useTodoStore } from "../../stores/todo";
import { toolEntryKey, useToolsStore } from "../../stores/tools";
import { useUiStore } from "../../stores/ui";
import { subagentActivity } from "../agents/agent-activity";
import { Badge, Button, Spinner } from "../common";
import { ContextBreakdown } from "../layout/ContextBreakdown";
import { SessionCacheUsage } from "../layout/SessionCacheUsage";
import { getToolSummary } from "../tools";
import { toolDescription, toolLabel } from "../tools/tool-label";
import { inSpawnOrder } from "./subagent-graph";

/** Running rows per kind (subagents, side questions) before the rest fold into a count. */
const RUNNING_PREVIEW = 3;

function plural(count: number): string {
	return count === 1 ? "" : "s";
}

function Card({
	icon: Icon,
	title,
	action,
	children,
	className = "",
}: {
	icon: LucideIcon;
	title: string;
	action?: ReactNode;
	children?: ReactNode;
	className?: string;
}) {
	return (
		<section
			aria-label={title}
			className={`omp-overview-card rounded-xl border border-(--omp-border-muted) bg-(--omp-bg-elevated) ${className}`}
		>
			<header className="omp-overview-card-header flex items-center gap-2">
				<Icon aria-hidden className="shrink-0 text-(--omp-dim)" size={14} />
				<h3 className="min-w-0 flex-1 truncate text-omp-sm font-medium text-(--omp-muted)">{title}</h3>
				{action}
			</header>
			{children && <div className="omp-overview-card-body">{children}</div>}
		</section>
	);
}

function CardLink({ label, onClick }: { label: string; onClick: () => void }) {
	return (
		<Button className="-me-1.5" onClick={onClick} size="sm" variant="ghost">
			{label}
		</Button>
	);
}

function Muted({ children }: { children: ReactNode }) {
	return <p className="text-omp-md text-(--omp-dim)">{children}</p>;
}

function ContextCard({ stats }: { stats: SessionStats | null }) {
	const t = useT();
	const openContextReport = useUiStore(state => state.openContextReport);
	const { contextUsage, breakdown, loading, error, retry } = useContextReport(true);
	const view = contextUsageView(contextUsage, breakdown);
	const autoCompactAt = useAutoCompactAt(view.contextWindow);
	const segments = breakdown ? contextSegments(breakdown, view, autoCompactAt) : [];

	return (
		<Card
			action={<CardLink label={t("overview.context.details")} onClick={openContextReport} />}
			icon={Gauge}
			title={t("overview.context.title")}
		>
			{contextUsage ? (
				<>
					<div className="omp-overview-context-reading flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-omp-md">
						<span className="text-(--omp-text)">
							{view.capacityKnown
								? t("overview.context.used", { percent: Math.round(view.percent) })
								: t("contextUsage.windowUnknown")}
						</span>
						<span className="shrink-0 font-mono tabular-nums text-(--omp-dim)">{formatContextUsage(view)}</span>
					</div>
					<ContextBreakdown
						approximate
						className="omp-overview-context-breakdown"
						segments={segments}
						view={view}
					/>
					{loading && segments.length === 0 ? (
						<div className="mt-2 flex items-center gap-2 text-omp-md text-(--omp-dim)">
							<Spinner size="sm" /> {t("contextUsage.loading")}
						</div>
					) : error && segments.length === 0 ? (
						<div className="mt-2 flex items-center gap-2">
							<span className="min-w-0 flex-1 text-omp-md text-(--omp-dim)">
								{t("contextUsage.unavailable")}
							</span>
							<Button onClick={retry} size="sm" variant="secondary">
								{t("common.retry")}
							</Button>
						</div>
					) : null}
				</>
			) : (
				<Muted>{t("overview.context.none")}</Muted>
			)}
			<SessionCacheUsage stats={stats} />
		</Card>
	);
}

/** Tool-free chat tabs do not request Git status. */
function BranchRow() {
	const t = useT();
	const { status } = useGitStatus();
	const branch = !status
		? "-"
		: !status.isRepo
			? t("overview.workspace.noRepo")
			: (status.branch ?? t("overview.workspace.detached"));
	return (
		<div className="omp-workspace-branch" title={branch}>
			<GitBranch aria-hidden size={12} />
			<span className="sr-only">{t("overview.workspace.branch")}: </span>
			<span className="truncate">{branch}</span>
		</div>
	);
}

function WorkspaceCard({ withGit, usedModels }: { withGit: boolean; usedModels: SessionStats["usedModels"] }) {
	const t = useT();
	const cwd = useSessionStore(state => state.cwd);
	const model = useModelStore(state => state.model);
	const availableModels = useModelStore(state => state.availableModels);

	return (
		<Card
			icon={FolderGit2}
			title={t("overview.workspace.title")}
			action={
				<Button
					type="button"
					size="sm"
					variant="ghost"
					disabled={!cwd}
					aria-label={t("links.openFolder")}
					title={t("links.openFolder")}
					onClick={() => void openPathExternally(cwd)}
				>
					<FolderOpen aria-hidden size={14} />
				</Button>
			}
		>
			<div className="omp-workspace-folder" title={cwd || undefined}>
				<div className="omp-workspace-folder-heading">
					<strong className="min-w-0 flex-1 truncate text-omp-lg font-medium text-(--omp-text)">
						{basename(cwd) || cwd || "—"}
					</strong>
					{withGit && <BranchRow />}
				</div>
				<p className="truncate font-mono text-omp-sm text-(--omp-dim)">{cwd ? shortenPath(cwd) : "—"}</p>
			</div>
			<div className="omp-workspace-models">
				<div aria-label={t("overview.workspace.primaryModel")}>
					<p className="omp-workspace-label">{t("overview.workspace.primaryModel")}</p>
					<div className="omp-workspace-model" title={model ? `${model.provider}/${model.id}` : undefined}>
						<span className="truncate text-(--omp-text)">
							{modelLabel(model) ?? t("overview.workspace.noModel")}
						</span>
						{model && <span className="omp-workspace-provider">{model.provider}</span>}
					</div>
				</div>
				<div aria-label={t("overview.workspace.usedModels")}>
					<p className="omp-workspace-label">{t("overview.workspace.usedModels")}</p>
					{usedModels?.length ? (
						<ul className="omp-workspace-used-models">
							{usedModels.map(used => {
								const catalogModel = availableModels.find(
									candidate => candidate.provider === used.provider && candidate.id === used.model,
								);
								const name = modelLabel(catalogModel ?? { id: used.model });
								return (
									<li
										className="omp-workspace-model"
										key={JSON.stringify([used.provider, used.model])}
										title={`${used.provider}/${used.model}`}
									>
										<span className="truncate text-(--omp-muted)">{name}</span>
										<span className="omp-workspace-provider">{used.provider}</span>
									</li>
								);
							})}
						</ul>
					) : (
						<p className="text-omp-sm text-(--omp-dim)">
							{t(usedModels ? "overview.workspace.noUsedModels" : "overview.workspace.usageUnavailable")}
						</p>
					)}
				</div>
			</div>
		</Card>
	);
}

const TOOL_PREVIEW = 6;

function RecentToolSteps() {
	const t = useT();
	const history = useMessagesStore(state => state.messages);
	const live = useMessagesStore(state => state.liveMessages);
	const streamingKeys = useToolsStore(state => state.streamingToolKeys);
	const keys = useMemo(() => {
		const seen = new Set<string>();
		for (let i = streamingKeys.length - 1; i >= 0; i--) seen.add(streamingKeys[i]!);
		for (let i = history.length + live.length - 1; i >= 0; i--) {
			const message = i >= history.length ? live[i - history.length]! : history[i]!;
			if (message.role === "user" && !message.steering) break;
			if (message.role !== "assistant" || !Array.isArray(message.content)) continue;
			for (let j = message.content.length - 1; j >= 0; j--) {
				const block = message.content[j]!;
				if (block.type === "toolCall") seen.add(toolEntryKey(block));
			}
		}
		return { recent: Array.from(seen).slice(0, TOOL_PREVIEW).reverse(), remaining: seen.size - TOOL_PREVIEW };
	}, [history, live, streamingKeys]);

	if (!keys.recent.length) return null;
	return (
		<div>
			<ol aria-label={t("chat.process.title")} className="omp-overview-run-timeline omp-overview-tool-steps">
				{keys.recent.map(id => (
					<RecentToolStep key={id} id={id} />
				))}
			</ol>
			{keys.remaining > 0 && (
				<p className="omp-overview-run-overflow">{t("overview.more", { count: keys.remaining })}</p>
			)}
		</div>
	);
}

function RecentToolStep({ id }: { id: string }) {
	const t = useT();
	const entry = useToolsStore(
		useShallow(state => {
			const tool = state.activeTools.get(id);
			return tool && { name: tool.toolName, args: tool.args, status: tool.status, isError: tool.isError };
		}),
	);
	if (!entry?.name) return null;
	const { name, args, status } = entry;
	const working = status === "pending" || status === "running";
	const failed = status !== "aborted" && (status === "error" || entry.isError);
	const summary =
		toolDescription(name, args) ?? (name === "read" || name === "grep" ? getToolSummary(name, args) : "");
	const outcome = t(
		working
			? "chat.exec.running"
			: status === "aborted"
				? "tools.status.interrupted"
				: failed
					? "tools.status.failed"
					: "tools.task.badge.done",
	);
	return (
		<li data-state={working ? "working" : status}>
			<span aria-hidden className="omp-overview-run-step">
				{failed ? <X size={12} /> : status === "done" ? <Check size={12} /> : <span />}
			</span>
			<div className="omp-overview-run-task">
				<p title={summary || undefined}>{summary || toolLabel(name, t)}</p>
				<span className="omp-overview-run-phase">{outcome}</span>
			</div>
		</li>
	);
}

function RunningCard() {
	const t = useT();
	const setPanelTab = useUiStore(state => state.setPanelTab);
	const isStreaming = useSessionStore(state => state.isStreaming);
	const isCompacting = useSessionStore(state => state.isCompacting);
	const subagents = useSubagentsStore(state => state.subagents);
	const btwRecords = useBtwStore(state => state.records);
	const phases = useTodoStore(state => state.phases);

	const liveAgents = inSpawnOrder(subagents.values()).filter(agent => subagentActivity(agent) === "working");
	const sideQuestions = btwRecords.filter(record => getBtwLatestTurn(record).status === "running");
	const tasks = phases.flatMap(phase => phase.tasks.map(task => ({ ...task, phase: phase.name })));
	const doneTasks = tasks.filter(task => task.status === "completed").length;
	const currentIndex = tasks.findIndex(task => task.status === "in_progress");
	const firstPending = tasks.findIndex(task => task.status !== "completed" && task.status !== "abandoned");
	const previewStart = Math.max(
		0,
		(currentIndex >= 0 ? currentIndex : firstPending >= 0 ? firstPending : tasks.length - 1) - 1,
	);
	const taskPreview = tasks.slice(previewStart, previewStart + RUNNING_PREVIEW);
	const working = isStreaming || isCompacting || liveAgents.length > 0 || sideQuestions.length > 0;
	const completed = tasks.length > 0 && doneTasks === tasks.length;
	const state = working ? "working" : completed ? "completed" : "idle";
	const headline = isCompacting
		? t("overview.running.compacting")
		: isStreaming
			? t("overview.running.agent")
			: liveAgents.length > 0
				? t("overview.running.subagents", { count: liveAgents.length, plural: plural(liveAgents.length) })
				: sideQuestions.length > 0
					? t("btw.title")
					: completed
						? t("subagent.status.completed")
						: t("overview.running.none");
	const todoLabel = t("overview.running.todos", { done: doneTasks, total: tasks.length });

	return (
		<Card className="omp-overview-running" icon={Activity} title={t("overview.running.title")}>
			<div className="omp-overview-run-hero" data-state={state}>
				<span aria-hidden className="omp-overview-run-signal">
					{working ? (
						<Activity size={16} strokeWidth={1.5} />
					) : completed ? (
						<Check size={16} strokeWidth={1.5} />
					) : (
						<Circle size={16} strokeWidth={1.5} />
					)}
				</span>
				<p className="omp-overview-run-headline">{headline}</p>
			</div>
			<RecentToolSteps />
			{tasks.length > 0 && (
				<div className="omp-overview-run-plan">
					<div className="omp-overview-run-plan-heading">
						<span>{todoLabel}</span>
						<span className="omp-overview-run-percent">{Math.round((doneTasks / tasks.length) * 100)}%</span>
					</div>
					<progress
						aria-label={todoLabel}
						className="omp-overview-run-progress"
						max={tasks.length}
						value={doneTasks}
					/>
					<ol className="omp-overview-run-timeline" start={previewStart + 1}>
						{taskPreview.map(task => {
							const taskState =
								task.status === "completed"
									? "completed"
									: task.status === "abandoned"
										? "abandoned"
										: task.status === "in_progress" && (isStreaming || isCompacting)
											? "working"
											: "pending";
							const statusLabel = t(
								taskState === "completed"
									? "subagent.status.completed"
									: taskState === "abandoned"
										? "subagent.status.cancelled"
										: taskState === "working"
											? "subagent.status.started"
											: "subagent.status.pending",
							);
							return (
								<li data-state={taskState} key={task.id}>
									<span aria-label={statusLabel} className="omp-overview-run-step">
										{taskState === "completed" ? <Check aria-hidden size={12} strokeWidth={1.5} /> : <span />}
									</span>
									<div className="omp-overview-run-task">
										<span className="omp-overview-run-phase">{task.phase}</span>
										<p title={task.content}>{task.content}</p>
									</div>
								</li>
							);
						})}
					</ol>
					{tasks.length > taskPreview.length && (
						<p className="omp-overview-run-overflow">
							{t("overview.more", { count: tasks.length - taskPreview.length })}
						</p>
					)}
				</div>
			)}
			{(liveAgents.length > 0 || sideQuestions.length > 0) && (
				<div className="omp-overview-run-branches">
					{liveAgents.length > 0 && (
						<div className="omp-overview-run-branch">
							<p className="omp-overview-run-branch-heading">
								<Users aria-hidden size={14} strokeWidth={1.5} />
								<span>
									{t("overview.running.subagents", {
										count: liveAgents.length,
										plural: plural(liveAgents.length),
									})}
								</span>
							</p>
							<ul className="omp-overview-run-roster">
								{liveAgents.slice(0, RUNNING_PREVIEW).map(agent => (
									<li key={agent.id} title={agent.description || agent.agent}>
										<span className="omp-overview-run-agent-name">{agent.agent}</span>
										{agent.description && (
											<span className="omp-overview-run-agent-description">{agent.description}</span>
										)}
									</li>
								))}
							</ul>
							{liveAgents.length > RUNNING_PREVIEW && (
								<p className="omp-overview-run-overflow">
									{t("overview.more", { count: liveAgents.length - RUNNING_PREVIEW })}
								</p>
							)}
						</div>
					)}
					{sideQuestions.length > 0 && (
						<div className="omp-overview-run-branch">
							<p className="omp-overview-run-branch-heading">
								<MessageSquare aria-hidden size={14} strokeWidth={1.5} />
								<span>{t("btw.title")}</span>
								<span className="omp-overview-run-count">{sideQuestions.length}</span>
							</p>
							<ul className="omp-overview-run-questions">
								{sideQuestions.slice(0, RUNNING_PREVIEW).map(record => (
									<li key={record.id}>
										<button
											className="omp-overview-run-question"
											title={getBtwLatestTurn(record).question}
											onClick={() => {
												useBtwStore.getState().select(record.id);
												setPanelTab("btw");
											}}
											type="button"
										>
											{t("overview.running.sideQuestion", { question: getBtwLatestTurn(record).question })}
										</button>
									</li>
								))}
							</ul>
							{sideQuestions.length > RUNNING_PREVIEW && (
								<p className="omp-overview-run-overflow">
									{t("overview.more", { count: sideQuestions.length - RUNNING_PREVIEW })}
								</p>
							)}
						</div>
					)}
				</div>
			)}
		</Card>
	);
}

function PluginsCard() {
	const t = useT();
	const openSettings = useUiStore(state => state.openSettings);
	return (
		<Card
			action={<CardLink label={t("overview.plugins.manage")} onClick={() => openSettings("resources:catalog")} />}
			icon={Puzzle}
			title={t("invPanel.tabs.plugins")}
		/>
	);
}

function ServersCard() {
	const t = useT();
	const { data: servers, error, loading, refresh } = useMcpServers();

	const openSettings = useUiStore(state => state.openSettings);

	return (
		<Card
			action={<CardLink label={t("overview.servers.manage")} onClick={() => openSettings("mcp")} />}
			icon={Server}
			title={t("overview.servers.title")}
		>
			{error ? (
				<div className="flex items-center gap-2">
					<span className="min-w-0 flex-1 text-omp-md text-(--omp-dim)" title={error}>
						{t("overview.servers.failed")}
					</span>
					<Button onClick={() => void refresh()} size="sm" variant="secondary">
						{t("common.retry")}
					</Button>
				</div>
			) : loading || !servers ? (
				<div className="flex items-center gap-2 text-omp-md text-(--omp-dim)">
					<Spinner size="sm" /> {t("common.loading")}
				</div>
			) : servers.length === 0 ? (
				<Muted>{t("overview.servers.none")}</Muted>
			) : (
				<ul className="omp-overview-list">
					{servers.map(server => {
						const state = mcpServerState(server);
						return (
							<li
								className="flex items-center gap-2 text-omp-md"
								key={server.name}
								title={
									state.key === "otherPlatform"
										? server.platformSkipReason
										: state.key === "error" && server.lastError
											? describeError(server.lastError)
											: undefined
								}
							>
								<span className="min-w-0 flex-1 truncate text-(--omp-text)">{server.name}</span>
								{server.status === "connected" && server.enabled && (
									<span className="shrink-0 text-omp-sm tabular-nums text-(--omp-dim)">
										{t("overview.servers.tools", {
											count: server.toolCount,
											plural: plural(server.toolCount),
										})}
									</span>
								)}
								<Badge dot pulse={state.pulse} variant={state.variant}>
									{t(`overview.servers.status.${state.key}`)}
								</Badge>
							</li>
						);
					})}
				</ul>
			)}
		</Card>
	);
}

export function OverviewPanel() {
	const isChat = useActiveTabKind() === "chat";
	const stats = useSessionStats();
	return (
		<div className="omp-overview-panel">
			<div className="omp-overview-scroll">
				<div className="omp-overview-grid">
					<ContextCard stats={stats} />
					<WorkspaceCard withGit={!isChat} usedModels={stats?.usedModels} />
					<RunningCard />
					{!isChat && <PluginsCard />}
					{!isChat && <ServersCard />}
				</div>
			</div>
		</div>
	);
}
