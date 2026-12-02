import { type DragEvent, type MouseEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useT } from "../../lib/i18n";
import { useMascotStore } from "../../stores/mascots";
import type { SessionTab } from "../../stores/tabs";
import { statusMeta } from "../panels/subagent-graph";
import { type MascotPose, MascotSprite } from "./MascotSprite";
import { SessionMascot } from "./SessionMascot";
import { subagentMascot, subagentPose, useMascotSubagents } from "./subagent-mascots";

// The narrowest tab has space for the main robot and three more slots.
const MIN_SLOTS = 4;
const OVERFLOW_SLOTS = 2;

function cancelDrag(event: DragEvent<HTMLButtonElement>) {
	event.preventDefault();
	event.stopPropagation();
}

export function TabMascotPerch({
	tab,
	label,
	pose,
	officeOpen,
	onOpenOffice,
}: {
	tab: SessionTab;
	label: string;
	pose: MascotPose;
	officeOpen: boolean;
	onOpenOffice: () => void;
}) {
	const t = useT();
	const motion = useMascotStore(state => state.prefs.motion);
	const agents = useMascotSubagents(tab.id);
	const ordered = useMemo(
		() => [...agents.values()].sort((a, b) => a.index - b.index || a.id.localeCompare(b.id)),
		[agents],
	);
	const perch = useRef<HTMLSpanElement>(null);
	const main = useRef<HTMLButtonElement>(null);
	const [slots, setSlots] = useState(MIN_SLOTS);
	const canOverflow = agents.size >= MIN_SLOTS;
	useLayoutEffect(() => {
		const container = perch.current;
		const button = main.current;
		if (!canOverflow || !container || !button) return;
		const measure = () => {
			const slotWidth = button.offsetWidth;
			if (slotWidth > 0) setSlots(Math.max(MIN_SLOTS, Math.floor(container.clientWidth / slotWidth)));
		};
		measure();
		if (typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(measure);
		observer.observe(container);
		return () => observer.disconnect();
	}, [canOverflow]);

	const visibleCount = canOverflow && agents.size + 1 > slots ? slots - 1 - OVERFLOW_SLOTS : agents.size;
	const hiddenCount = agents.size - visibleCount;
	const roomLabel = t("mascot.openRoom", { title: label });
	const overflowLabel =
		hiddenCount > 0 ? `${roomLabel} · ${t("agents.sidebar.more", { count: hiddenCount })}` : undefined;
	const open = (event: MouseEvent<HTMLButtonElement>) => {
		event.stopPropagation();
		onOpenOffice();
	};
	const controls = officeOpen ? "wisa-mascot-office" : undefined;

	return (
		<span ref={perch} className="omp-tab-mascot-perch">
			<button
				ref={main}
				type="button"
				className="omp-tab-mascot no-drag"
				aria-expanded={officeOpen}
				aria-controls={controls}
				aria-label={roomLabel}
				title={roomLabel}
				onClick={open}
				onDragStart={cancelDrag}
			>
				<SessionMascot tab={tab} pose={pose} />
			</button>
			{(hiddenCount > 0 ? ordered.slice(0, visibleCount) : ordered).map(agent => {
				const agentPose = subagentPose(agent);
				const tooltip = `${agent.agent} · ${t(statusMeta(agentPose === "idle" ? "idle" : agent.status).labelKey)}`;
				return (
					<button
						key={agent.id}
						type="button"
						className="omp-tab-subagent no-drag"
						data-agent-id={agent.id}
						data-status={agent.status}
						data-pose={agentPose}
						aria-label={tooltip}
						title={tooltip}
						aria-expanded={officeOpen}
						aria-controls={controls}
						onClick={open}
						onDragStart={cancelDrag}
					>
						<MascotSprite
							mascotId={subagentMascot(agent.id)}
							pose={agentPose}
							motion={motion}
							showBrand={false}
						/>
					</button>
				);
			})}
			{overflowLabel && (
				<button
					type="button"
					className="omp-tab-subagent-overflow no-drag"
					aria-expanded={officeOpen}
					aria-controls={controls}
					aria-label={overflowLabel}
					title={overflowLabel}
					onClick={open}
					onDragStart={cancelDrag}
				>
					+{hiddenCount}
				</button>
			)}
		</span>
	);
}
