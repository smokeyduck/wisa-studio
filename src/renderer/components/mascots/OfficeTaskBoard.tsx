import { ChevronDown, CircleAlert, ListTodo, LoaderCircle } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { SubagentSnapshot, TodoPhase, TodoTask } from "../../../shared/rpc-types";
import { useT } from "../../lib/i18n";
import { isImeKeyEvent } from "../../lib/ime";
import { useSessionStore } from "../../stores/session";
import { useTabCommand } from "../../stores/session-runtime-context";
import { useSubagentsStore } from "../../stores/subagents";
import { useTodoStore } from "../../stores/todo";
import { useUiStore } from "../../stores/ui";
import { subagentActivity } from "../agents/agent-activity";
import { TodoRibbon } from "../chat/dock/TodoDockCard";
import {
	type OfficeTranscriptReader,
	type OfficeTranscriptView,
	readOfficeSubagentTodos,
} from "./office-task-transcripts";
import "./OfficeTaskBoard.css";

const STATUS_KEY = {
	pending: "todoPanel.status.pending",
	in_progress: "todoPanel.status.inProgress",
	completed: "todoPanel.status.completed",
	abandoned: "todoPanel.status.abandoned",
} as const;

const EMPTY_VIEWS = new Map<string, OfficeTranscriptView>();

interface TaskSource {
	id?: string;
	name: string;
	phases?: readonly TodoPhase[];
	error?: string;
	working: boolean;
}

export function OfficeTaskBoard({ agents }: { agents: ReadonlyMap<string, SubagentSnapshot> }) {
	const t = useT();
	const command = useTabCommand();
	const mainPhases = useTodoStore(state => state.phases);
	const sessionStatus = useSessionStore(state => state.status);
	const mainWorking = useSessionStore(state => state.isStreaming);
	const rosterError = useSubagentsStore(state => state.error);
	const refreshRoster = useSubagentsStore(state => state.refresh);
	const root = useRef<HTMLDivElement>(null);
	const trigger = useRef<HTMLButtonElement>(null);
	const reader = useRef<OfficeTranscriptReader>(null);
	const latestAgents = useRef(agents);
	const [views, setViews] = useState(EMPTY_VIEWS);
	const [open, setOpen] = useState(false);
	const listId = useId();
	const titleId = useId();
	const previewId = useId();
	const ribbonRequest = useUiStore(state => state.todoRibbonRequest);
	const seenRequest = useRef(ribbonRequest);

	useEffect(() => {
		if (seenRequest.current === ribbonRequest) return;
		seenRequest.current = ribbonRequest;
		trigger.current?.focus();
		setOpen(true);
	}, [ribbonRequest]);

	useEffect(() => {
		latestAgents.current = agents;
		reader.current?.sync(agents);
	}, [agents]);

	useEffect(() => {
		setViews(EMPTY_VIEWS);
		if (sessionStatus !== "ready") return;
		const active = readOfficeSubagentTodos(command, (id, view) => {
			setViews(previous => {
				const next = new Map(previous);
				if (view) next.set(id, view);
				else next.delete(id);
				return next;
			});
		});
		reader.current = active;
		active.sync(latestAgents.current);
		return () => {
			reader.current = null;
			active.close();
		};
	}, [command, sessionStatus]);

	useEffect(() => {
		if (!open) return;
		const onOutside = (event: PointerEvent) => {
			const target = event.target;
			if (target instanceof Element && !root.current?.contains(target) && !target.closest('[role="menu"]')) {
				setOpen(false);
			}
		};
		document.addEventListener("pointerdown", onOutside);
		return () => document.removeEventListener("pointerdown", onOutside);
	}, [open]);

	const unavailable = sessionStatus === "error" || sessionStatus === "exited";
	const sources: TaskSource[] = [{ name: t("mascot.sessionAgent"), phases: mainPhases, working: mainWorking }];
	for (const agent of agents.values()) {
		const working = subagentActivity(agent) === "working";
		if (!agent.sessionFile && !working) continue;
		const view = views.get(agent.id);
		const data = view && view.sessionFile === agent.sessionFile ? view : undefined;
		sources.push({
			id: agent.id,
			name: agent.agent,
			phases: data?.phases,
			error: data?.error,
			working,
		});
	}
	let preview: { task: TodoTask; source: string } | undefined;
	let previewRank = Infinity;
	let hasTasks = false;
	let loading = !unavailable && sessionStatus !== "ready";
	let hasReadError = false;
	for (const source of sources) {
		hasReadError ||= !!source.error;
		if (!source.phases) {
			loading ||= !unavailable;
			continue;
		}
		for (const phase of source.phases) {
			for (const task of phase.tasks) {
				hasTasks = true;
				if (task.status !== "in_progress" && task.status !== "pending") continue;
				const rank = (task.status === "in_progress" ? 0 : 2) + (source.working ? 0 : 1);
				if (rank >= previewRank) continue;
				previewRank = rank;
				preview = { task, source: source.name };
			}
		}
	}
	const hasError = !!rosterError || hasReadError || unavailable;
	const label = t("cmd.todo");
	const empty = t("todoPanel.empty");
	const loadError = t("mascot.todosLoadError");
	const summary = preview
		? preview.task.content
		: hasError
			? loadError
			: loading
				? t("common.loading")
				: hasTasks
					? t("mascot.todosNoCurrent")
					: empty;
	const summaryTitle = preview ? `${t(STATUS_KEY[preview.task.status])} · ${preview.source} · ${summary}` : summary;

	return (
		<div
			className="wisa-office-task-board"
			data-office-task-board
			ref={root}
			onBlur={event => {
				const next = event.relatedTarget;
				if (!event.currentTarget.contains(next) && !next?.closest('[role="menu"]')) setOpen(false);
			}}
			onKeyDown={event => {
				if (
					!open ||
					event.key !== "Escape" ||
					event.defaultPrevented ||
					isImeKeyEvent(event) ||
					(event.target instanceof Element && event.target.closest("[data-todo-dragging]"))
				)
					return;
				event.preventDefault();
				event.stopPropagation();
				trigger.current?.focus();
				setOpen(false);
			}}
		>
			<button
				className="wisa-office-task-trigger"
				type="button"
				ref={trigger}
				aria-label={label}
				aria-describedby={open ? undefined : previewId}
				aria-expanded={open}
				aria-controls={open ? listId : undefined}
				onClick={() => setOpen(!open)}
			>
				{!open && loading && !preview && !hasError ? (
					<LoaderCircle aria-hidden size={14} className="motion-safe:animate-spin" />
				) : (
					<ListTodo aria-hidden size={14} />
				)}
				<span className="wisa-office-task-preview" id={previewId}>
					<span className="wisa-office-task-current" title={open ? undefined : summaryTitle}>
						{open ? label : summary}
					</span>
					{!open && preview && (
						<span className="sr-only">
							{t(STATUS_KEY[preview.task.status])} · {preview.source}
							{hasError ? ` · ${loadError}` : ""}
						</span>
					)}
				</span>
				{!open && hasError && preview && <CircleAlert aria-hidden size={14} />}
				<ChevronDown aria-hidden size={14} />
			</button>
			{open && (
				<section className="wisa-office-task-list" id={listId} aria-labelledby={titleId} tabIndex={0}>
					<h3 id={titleId} className="sr-only">
						{label}
					</h3>
					{hasError && (
						<div className="wisa-office-task-notice" role="status">
							<div>{loadError}</div>
							{rosterError && <small>{rosterError}</small>}
							{(hasReadError || rosterError) && !unavailable && (
								<button
									className="wisa-office-button"
									type="button"
									onClick={() => {
										reader.current?.retry();
										if (rosterError) void refreshRoster();
									}}
								>
									{t("common.retry")}
								</button>
							)}
						</div>
					)}
					{loading && (
						<div className="wisa-office-task-notice" role="status">
							{t("common.loading")}
						</div>
					)}
					{!hasTasks && !loading && !hasError && <div className="wisa-office-task-notice">{empty}</div>}
					<TodoRibbon embedded />
					{sources.map(source => {
						if (!source.id || (!source.error && !source.phases?.some(phase => phase.tasks.length))) return null;
						return (
							<div className="wisa-office-task-source" key={source.id}>
								<h4>{source.name}</h4>
								{source.error && <small>{source.error}</small>}
								{source.phases?.map((phase, phaseIndex) =>
									phase.tasks.length ? (
										<div className="wisa-office-task-phase" key={`${phaseIndex}:${phase.name}`}>
											{phase.name && <h5>{phase.name}</h5>}
											<ul>
												{phase.tasks.map((task, taskIndex) => (
													<li key={`${taskIndex}:${task.content}`} data-status={task.status}>
														<span>{task.content}</span>
														<span className="wisa-office-task-state">{t(STATUS_KEY[task.status])}</span>
													</li>
												))}
											</ul>
										</div>
									) : null,
								)}
							</div>
						);
					})}
				</section>
			)}
		</div>
	);
}
