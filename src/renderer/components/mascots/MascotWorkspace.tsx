import { MessageCircle, Settings2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAwaitingConfirmation } from "../../hooks/use-awaiting-confirmation";
import { useT } from "../../lib/i18n";
import { isImeKeyEvent } from "../../lib/ime";
import { modelLabel } from "../../lib/model-label";
import { manufacturerLabel } from "../../lib/model-manufacturer";
import { tabSignalPresentation } from "../../lib/tab-signal";
import { resolveMascot, useMascotStore } from "../../stores/mascots";
import { useMessagesStore } from "../../stores/messages";
import { useModelStore } from "../../stores/model";
import { useSessionStore } from "../../stores/session";
import { useSubagentsStore } from "../../stores/subagents";
import { useTodoStore } from "../../stores/todo";
import { type ToolEntry, useToolsStore } from "../../stores/tools";
import { useUiStore } from "../../stores/ui";
import { agentNowLine } from "../agents/agent-activity";
import { statusMeta } from "../panels/subagent-graph";
import { OFFICE_TAB_ID } from "../settings/settings-window-model";
import { MascotSprite } from "./MascotSprite";
import { DESKS, roomAtPlot } from "./office-floor";
import { type OfficeActor, type OfficeRoom, RoomScene } from "./RoomScene";
import { useCurrentRoomSession } from "./SessionMascot";
import { subagentMascot, subagentPose } from "./subagent-mascots";

const MAIN_ID = "session";
const GARDEN_ID = "garden";
const REVIEW_ID = "review";
const SUMMARY_LABELS = {
	working: "agents.activity.working",
	waiting: "agents.activity.waiting",
	idle: "titlebar.status.ready",
	done: "agents.activity.done",
	stopped: "agents.activity.stopped",
} as const satisfies Record<OfficeActor["pose"], string>;
const SUMMARY_POSES = Object.keys(SUMMARY_LABELS) as OfficeActor["pose"][];

const TODO_STATUS = {
	pending: "todoPanel.status.pending",
	in_progress: "todoPanel.status.inProgress",
	completed: "todoPanel.status.completed",
	abandoned: "todoPanel.status.abandoned",
} as const;

function makerOf(id: string) {
	return manufacturerLabel({ id: id.slice(id.lastIndexOf("/") + 1) }) || manufacturerLabel({ id });
}

interface Department {
	id: string;
	name: string;
	part?: number;
	actors: OfficeActor[];
}

function AgentCaption({ actor }: { actor: OfficeActor }) {
	const t = useT();
	return (
		<span className="wisa-office-person-copy">
			<span className="wisa-office-person-name" title={actor.name}>
				{actor.name}
			</span>
			<span className="wisa-office-person-state">{t(actor.statusKey)}</span>
			{actor.model && (
				<span className="wisa-office-person-meta" title={[actor.maker, actor.model].filter(Boolean).join(" · ")}>
					{actor.maker ? `${actor.maker} · ` : ""}
					{actor.model}
				</span>
			)}
			{actor.task && (
				<span className="wisa-office-person-task" title={actor.task}>
					{actor.task}
				</span>
			)}
		</span>
	);
}

function OfficeSummary({ main, roster }: { main: OfficeActor; roster: readonly OfficeActor[] }) {
	const t = useT();
	const counts = { working: 0, waiting: 0, idle: 0, done: 0, stopped: 0 };
	for (const actor of roster) counts[actor.pose]++;
	counts[main.pose]++;
	return (
		<div className="wisa-office-summary">
			{SUMMARY_POSES.map(pose =>
				counts[pose] > 0 ? (
					<span className="wisa-office-person-state" data-pose={pose} key={pose}>
						{counts[pose]} {t(SUMMARY_LABELS[pose])}
					</span>
				) : null,
			)}
		</div>
	);
}

function OfficeTodos() {
	const t = useT();
	const phases = useTodoStore(state => state.phases);
	return (
		<section className="wisa-office-todos" aria-label={t("cmd.todo")}>
			<h4>{t("cmd.todo")}</h4>
			{phases.length === 0 && <p>{t("todoPanel.empty")}</p>}
			{phases.map(phase => (
				<div key={phase.id}>
					{phase.name && <h5>{phase.name}</h5>}
					<ul>
						{phase.tasks.map(task => (
							<li key={task.id} data-status={task.status}>
								<span>{task.content}</span>
								<span>{t(TODO_STATUS[task.status])}</span>
							</li>
						))}
					</ul>
				</div>
			))}
		</section>
	);
}

export function MascotOffice({
	onClose,
	onOpenChat,
	chatOpen,
	chatPending,
}: {
	onClose: () => void;
	onOpenChat: () => void;
	chatOpen: boolean;
	chatPending: boolean;
}) {
	const t = useT();
	const { tab, sessionKey, title } = useCurrentRoomSession();
	const prefs = useMascotStore(state => state.prefs);
	const busy = useSessionStore(state => state.isStreaming || state.isCompacting || state.isBackgroundCompacting);
	const model = useModelStore(state => state.model);
	const waiting = useAwaitingConfirmation();
	const activeTool = useToolsStore(state => {
		if (!busy) return undefined;
		let latest: ToolEntry | undefined;
		for (const tool of state.activeTools.values()) {
			if (tool.status === "running" && (!latest || tool.startTime >= latest.startTime)) latest = tool;
		}
		return latest?.toolName;
	});
	const userTurn = useMessagesStore(state => {
		if (!busy) return undefined;
		const isHuman = (message: (typeof state.messages)[number]) => message.role === "user" && !message.synthetic;
		return state.liveMessages.findLast(isHuman) ?? state.messages.findLast(isHuman);
	});
	const prompt = (
		typeof userTurn?.content === "string"
			? userTurn.content
			: userTurn?.content?.find(block => block.type === "text")?.text
	)?.trim();
	const subagents = useSubagentsStore(state => state.subagents);
	const subagentError = useSubagentsStore(state => state.error);
	const openSettings = useUiStore(state => state.openSettings);
	const region = useRef<HTMLElement>(null);
	const tabId = tab?.id;
	const session = sessionKey || tabId;
	const [selection, setSelection] = useState<{ session: string | undefined; room: string; actor?: string }>();
	useEffect(() => {
		if (tabId) region.current?.focus({ preventScroll: true });
	}, [tabId]);

	const { roster, departments } = useMemo(() => {
		const ordered = [...subagents.values()].sort(
			(a, b) =>
				(a.spawnedAt ?? a.lastUpdate) - (b.spawnedAt ?? b.lastUpdate) ||
				a.index - b.index ||
				a.id.localeCompare(b.id),
		);
		const teams = new Map<string, OfficeActor[]>();
		const roster = ordered.map(agent => {
			const pose = subagentPose(agent);
			const activity = agentNowLine(agent);
			const resolved = agent.progress?.resolvedModel;
			const actor: OfficeActor = {
				id: `agent:${agent.id}`,
				name: agent.agent,
				mascotId: subagentMascot(agent.id),
				pose,
				statusKey: statusMeta(agent.status).labelKey,
				model: resolved ? (modelLabel({ id: resolved.slice(resolved.indexOf("/") + 1) }) ?? resolved) : undefined,
				maker: resolved ? makerOf(resolved) : undefined,
				assignment: agent.assignment ?? agent.task,
				spawnedAt: agent.spawnedAt,
				task:
					(activity?.kind === "tool"
						? activity.tool
						: activity?.kind === "intent" || activity?.kind === "error"
							? activity.text
							: undefined) ||
					agent.assignment ||
					agent.task ||
					agent.description,
			};
			const team = teams.get(agent.agent);
			if (team) team.push(actor);
			else teams.set(agent.agent, [actor]);
			return actor;
		});
		const departments: Department[] = [];
		for (const [name, members] of teams) {
			for (let offset = 0; offset < members.length; offset += DESKS.length) {
				const index = offset / DESKS.length;
				departments.push({
					id: JSON.stringify([name, index]),
					name,
					part: members.length > DESKS.length ? index + 1 : undefined,
					actors: members.slice(offset, offset + DESKS.length),
				});
			}
		}
		return { roster, departments };
	}, [subagents]);
	if (!tab || !prefs.visible) return null;

	const close = () => {
		onClose();
		document
			.getElementById(`omp-tab-${tab.id}`)
			?.querySelector<HTMLButtonElement>(".omp-tab-mascot")
			?.focus({ preventScroll: true });
	};
	const signal = tabSignalPresentation(tab, busy);
	const main: OfficeActor = {
		...resolveMascot(prefs, sessionKey),
		id: MAIN_ID,
		name: t("mascot.sessionAgent"),
		statusKey: waiting ? "tabs.needsReply" : signal.labelKey,
		pose: waiting
			? "waiting"
			: signal.running
				? "working"
				: tab.unreadDone && tab.attention !== "failed"
					? "done"
					: tab.status === "ready"
						? "idle"
						: "stopped",
		model: modelLabel(model) ?? undefined,
		maker: model ? makerOf(model.id) || model.provider : undefined,
		task: activeTool && prompt ? `${activeTool} · ${prompt.slice(0, 240)}` : activeTool || prompt?.slice(0, 240),
	};
	const current = selection?.session === session ? selection : undefined;
	const rooms: OfficeRoom[] = [
		{ id: MAIN_ID, name: t("mascot.mainRoom"), actors: [] },
		{ id: GARDEN_ID, name: t("mascot.courtyard"), actors: [] },
		{ id: REVIEW_ID, name: t("mascot.reviewRoom"), actors: [] },
		...departments.map(room => ({
			id: room.id,
			name: room.part === undefined ? room.name : t("mascot.roomPart", { name: room.name, part: room.part }),
			actors: room.actors,
		})),
	];
	const leadRoom = waiting ? 2 : main.pose === "idle" || main.pose === "done" ? 1 : 0;
	const roomId = current?.room ?? rooms[leadRoom].id;
	const focused = current?.actor ?? (chatOpen ? MAIN_ID : undefined);
	const scrollToRoom = (index: number) => {
		region.current?.querySelector(`[data-office-room="${index}"]`)?.scrollIntoView({ block: "nearest" });
	};
	const locate = (index: number, actor?: string) => {
		setSelection({ session, room: rooms[index].id, actor });
		scrollToRoom(index);
	};
	const select = (id: string) => {
		if (id === MAIN_ID) {
			setSelection(undefined);
			scrollToRoom(leadRoom);
			onOpenChat();
			return;
		}
		const index = rooms.findIndex(room => room.actors.some(actor => actor.id === id));
		if (index >= 0) locate(index, id);
	};

	return (
		<aside
			aria-label={t("mascot.office")}
			id="wisa-mascot-office"
			ref={region}
			tabIndex={-1}
			className="wisa-office"
			onKeyDown={event => {
				if (event.key === "Escape" && !event.defaultPrevented && !isImeKeyEvent(event)) {
					event.preventDefault();
					event.stopPropagation();
					close();
				}
			}}
		>
			<header className="wisa-office-heading">
				<div className="wisa-office-heading-copy">
					<h2>{t("mascot.office")}</h2>
					{title && <p title={title}>{title}</p>}
				</div>
				<div className="wisa-office-actions">
					<button
						type="button"
						data-office-chat-trigger
						className="wisa-office-button"
						title={t("mascot.chat")}
						aria-label={t("mascot.chat")}
						aria-expanded={chatOpen}
						aria-controls={chatOpen ? "wisa-office-chat" : undefined}
						disabled={chatPending}
						onClick={() => select(MAIN_ID)}
					>
						<MessageCircle aria-hidden size={16} strokeWidth={1.5} />
					</button>
					<button
						type="button"
						className="wisa-office-button"
						title={t("mascot.customize")}
						aria-label={t("mascot.customize")}
						onClick={() => openSettings(OFFICE_TAB_ID)}
					>
						<Settings2 aria-hidden size={16} strokeWidth={1.5} />
					</button>
					<button
						type="button"
						className="wisa-office-button"
						title={t("mascot.closeRoom")}
						aria-label={t("mascot.closeRoom")}
						onClick={close}
					>
						<X aria-hidden size={16} strokeWidth={1.5} />
					</button>
				</div>
			</header>
			<div className="wisa-office-floor">
				<nav className="wisa-office-rooms" aria-label={t("mascot.rooms")}>
					{rooms.map((_, plot) => {
						const index = roomAtPlot(plot, prefs.theme.layout);
						const room = rooms[index];
						return (
							<button
								key={room.id}
								type="button"
								aria-pressed={roomId === room.id}
								onClick={() => locate(index)}
							>
								{room.name} {room.actors.length > 0 && <span>{room.actors.length}</span>}
							</button>
						);
					})}
				</nav>
				<RoomScene
					key={session}
					rooms={rooms}
					main={main}
					tool={activeTool}
					theme={prefs.theme}
					motion={prefs.motion}
					focused={focused}
					roomId={roomId}
					chatPending={chatPending}
					onSelect={select}
				/>
			</div>
			<section className="wisa-office-roster" aria-label={t("agentHub.title")}>
				<h3>
					{t("agentHub.title")} <span>{roster.length + 1}</span>
				</h3>
				<OfficeSummary main={main} roster={roster} />
				{subagentError && (
					<p className="wisa-office-roster-error" role="status">
						{subagentError}
					</p>
				)}
				<div className="wisa-office-activity">
					<OfficeTodos />
					<ul className="wisa-office-people">
						{[main, ...roster].map(actor => (
							<li key={actor.id}>
								<button
									type="button"
									className="wisa-office-person"
									data-pose={actor.pose}
									aria-pressed={focused === actor.id}
									disabled={actor.id === MAIN_ID && chatPending}
									onClick={() => select(actor.id)}
								>
									<MascotSprite
										mascotId={actor.mascotId}
										image={actor.image}
										pose={actor.pose}
										motion={prefs.motion}
										showBrand={actor.id === MAIN_ID}
									/>
									<AgentCaption actor={actor} />
								</button>
							</li>
						))}
					</ul>
				</div>
			</section>
		</aside>
	);
}
