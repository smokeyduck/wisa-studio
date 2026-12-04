/**
 * Workspace manager (Codex-style): lists every known workspace (the cwds of
 * all sessions + the current project) with the current one highlighted, lets
 * the user jump to any of them (`setProject` → sidecar restarts there) or add
 * a new directory (native picker). Far richer than the bare breadcrumb picker.
 */

import { defaultRangeExtractor, type Range, useVirtualizer } from "@tanstack/react-virtual";
import { Check, Folder, FolderPlus } from "lucide-react";
import { type KeyboardEvent, useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSessionList } from "../../hooks/use-session-list";
import { basename, cx } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { isImeKeyEvent } from "../../lib/ime";
import { browsableSessions } from "../../lib/session-tree";
import { pickWorkspaceDirectory } from "../../lib/workspace-dirs";
import { useSessionStore } from "../../stores/session";
import { useSidebarPrefs } from "../../stores/sidebar-prefs";
import { useTabsStore } from "../../stores/tabs";
import { toast } from "../../stores/toast";
import { useUiStore } from "../../stores/ui";
import { isWorkCwd, useDefaultWorkspace } from "../../stores/workspace-mode";
import { Modal } from "../common";

interface WorkspaceRow {
	cwd: string;
	name: string;
	lastModified: number;
	sessionCount: number;
}

export function NewCodeSessionDialog() {
	const open = useUiStore(s => s.newCodeSessionOpen);
	const close = useUiStore(s => s.closeNewCodeSession);
	return open ? <WorkspaceDialog open onClose={close} intent="new-session" /> : null;
}

export function WorkspaceDialog({
	open,
	onClose,
	intent = "switch",
}: {
	open: boolean;
	onClose: () => void;
	/** "switch" = jump between workspaces (breadcrumb); "new-session" = the "+"
	 * button — picking a workspace starts a NEW session there. */
	intent?: "switch" | "new-session";
}) {
	const t = useT();
	const { sessions } = useSessionList("global");
	const cwd = useSessionStore(s => s.cwd);
	const workspaceLastUsed = useSidebarPrefs(s => s.workspaceLastUsed);
	const groupAliases = useSidebarPrefs(s => s.groupAliases);
	const registeredWorkspaces = useSidebarPrefs(s => s.registeredWorkspaces);
	const openTab = useTabsStore(s => s.openTab);
	const defaultWorkspace = useDefaultWorkspace();

	const workspaces = useMemo<WorkspaceRow[]>(() => {
		const byCwd = new Map<string, WorkspaceRow>();
		// A subagent may run in a worktree of its own; it is not a project you opened.
		for (const session of browsableSessions(sessions)) {
			const modified = Date.parse(session.modified) || 0;
			const existing = byCwd.get(session.cwd);
			if (existing) {
				existing.sessionCount += 1;
				if (modified > existing.lastModified) existing.lastModified = modified;
			} else {
				byCwd.set(session.cwd, {
					cwd: session.cwd,
					name: basename(session.cwd) || session.cwd,
					lastModified: modified,
					sessionCount: 1,
				});
			}
		}
		for (const path of [...registeredWorkspaces, cwd]) {
			if (path && !byCwd.has(path)) {
				byCwd.set(path, { cwd: path, name: basename(path) || path, lastModified: 0, sessionCount: 0 });
			}
		}
		for (const workspace of byCwd.values()) {
			workspace.name = groupAliases[workspace.cwd] ?? workspace.name;
			workspace.lastModified = Math.max(workspace.lastModified, workspaceLastUsed[workspace.cwd] ?? 0);
		}
		return [...byCwd.values()]
			.filter(workspace => intent !== "new-session" || !isWorkCwd(workspace.cwd, defaultWorkspace))
			.sort((a, b) => b.lastModified - a.lastModified);
	}, [sessions, cwd, groupAliases, registeredWorkspaces, workspaceLastUsed, intent, defaultWorkspace]);

	/** In-place workspace switches abort the active sidecar run. New-session
	 * intent opens an independent agent tab and does not need this guard. */
	const guardBusy = (): boolean => {
		const { isStreaming, isCompacting } = useSessionStore.getState();
		if (!isStreaming && !isCompacting) return false;
		toast({ variant: "warning", message: t("sessionSwitch.busyBlocked") });
		return true;
	};

	const newSessionHere = async (target: string) => {
		if (isWorkCwd(target, defaultWorkspace)) {
			toast({ variant: "error", title: t("titlebar.openProjectFailed"), message: target });
			return;
		}
		const tabId = await openTab({ cwd: target, kind: "agent" });
		if (tabId) onClose();
	};

	const pick = async (target: string) => {
		if (intent === "new-session") {
			await newSessionHere(target);
			return;
		}
		// The breadcrumb already points at this workspace.
		if (target === cwd) {
			onClose();
			return;
		}
		if (guardBusy()) return;
		// Breadcrumb switching deliberately re-roots the current tab.
		try {
			const ok = await window.omp.sidecar.setProject(target);
			if (!ok) {
				toast({ variant: "error", title: t("workspaces.switchFailed"), message: target });
				return;
			}
			onClose();
		} catch (error) {
			toast({ variant: "error", title: t("workspaces.switchFailed"), message: String(error) });
		}
	};

	const addWorkspace = async () => {
		if (intent === "switch" && guardBusy()) return;
		try {
			if (intent === "new-session") {
				const picked = await pickWorkspaceDirectory();
				if (picked) await newSessionHere(picked);
				return;
			}
			if (await window.omp.sidecar.selectProject()) onClose();
		} catch (error) {
			toast({ variant: "error", title: t("titlebar.openProjectFailed"), message: String(error) });
		}
	};

	return (
		<Modal
			open={open}
			title={intent === "new-session" ? t("workspaces.newSessionTitle") : t("workspaces.title")}
			onClose={onClose}
			size="md"
		>
			<div className="flex flex-col gap-2">
				<button
					type="button"
					onClick={() => void addWorkspace()}
					className="omp-pressable flex items-center gap-2.5 rounded-xl border border-dashed border-[var(--omp-border)] px-3 py-2.5 text-omp-lg font-medium text-[var(--omp-accent)] transition-colors hover:border-[var(--omp-accent)] hover:bg-[var(--omp-selected-bg)]"
				>
					<FolderPlus size={16} />
					{t("workspaces.add")}
				</button>

				{workspaces.length === 0 ? (
					<div className="px-2 py-8 text-center text-omp-md text-[var(--omp-muted)]">{t("workspaces.empty")}</div>
				) : (
					<WorkspaceList workspaces={workspaces} cwd={cwd} onPick={pick} />
				)}
			</div>
		</Modal>
	);
}

function WorkspaceList({
	workspaces,
	cwd,
	onPick,
}: {
	workspaces: WorkspaceRow[];
	cwd: string | null;
	onPick: (cwd: string) => Promise<void>;
}) {
	const t = useT();
	const listId = useId();
	const scroller = useRef<HTMLDivElement>(null);
	const [activeCwd, setActiveCwd] = useState<string>();
	const activeIndex = useMemo(
		() =>
			Math.max(
				0,
				workspaces.findIndex(ws => ws.cwd === activeCwd),
			),
		[workspaces, activeCwd],
	);
	const fontSize = useUiStore(s => s.fontSize);
	// Two single lines at 1.5× (15/15 + 13/15) plus 16px of vertical padding.
	const rowHeight = Math.ceil(fontSize * 2.8 + 16);
	const measuredRowHeight = useRef(rowHeight);
	const getItemKey = useCallback((index: number) => workspaces[index].cwd, [workspaces]);
	const rangeExtractor = useCallback(
		(range: Range) => {
			const indices = defaultRangeExtractor(range);
			// Keep the keyboard target in the accessibility tree even after mouse scrolling.
			if (activeIndex < indices[0]) indices.unshift(activeIndex);
			else if (activeIndex > indices[indices.length - 1]) indices.push(activeIndex);
			return indices;
		},
		[activeIndex],
	);
	const virtualizer = useVirtualizer({
		count: workspaces.length,
		getScrollElement: () => scroller.current,
		getItemKey,
		estimateSize: () => rowHeight,
		overscan: 4,
		rangeExtractor,
	});
	useLayoutEffect(() => {
		// A typography change invalidates the cached fixed-height offsets.
		if (measuredRowHeight.current === rowHeight) return;
		measuredRowHeight.current = rowHeight;
		virtualizer.measure();
	}, [virtualizer, rowHeight]);
	const items = virtualizer.getVirtualItems();
	const optionId = (index: number) => `${listId}-option-${index}`;
	const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		if (isImeKeyEvent(event)) return;
		let index = activeIndex;
		switch (event.key) {
			case "ArrowDown":
				index++;
				break;
			case "ArrowUp":
				index--;
				break;
			case "Home":
				index = 0;
				break;
			case "End":
				index = workspaces.length - 1;
				break;
			case "Enter":
			case " ":
				event.preventDefault();
				void onPick(workspaces[activeIndex].cwd);
				return;
			default:
				return;
		}
		event.preventDefault();
		index = Math.min(workspaces.length - 1, Math.max(0, index));
		setActiveCwd(workspaces[index].cwd);
		virtualizer.scrollToIndex(index, { align: "auto" });
	};
	return (
		<div
			aria-activedescendant={items.length > 0 ? optionId(activeIndex) : undefined}
			aria-label={t("workspaces.title")}
			className="group/workspaces max-h-[46vh] overflow-y-auto overscroll-contain rounded-lg leading-normal [overflow-anchor:none] focus-visible:outline-2 focus-visible:outline-(--omp-accent)"
			data-workspace-picker-list
			onKeyDown={onKeyDown}
			ref={scroller}
			role="listbox"
			tabIndex={0}
		>
			<div className="relative" role="presentation" style={{ height: virtualizer.getTotalSize() }}>
				{items.map(item => {
					const ws = workspaces[item.index];
					const isCurrent = ws.cwd === cwd;
					return (
						<button
							aria-posinset={item.index + 1}
							aria-selected={isCurrent}
							aria-setsize={workspaces.length}
							className={cx(
								"omp-pressable absolute inset-x-0 flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors",
								isCurrent ? "bg-(--omp-selected-bg)" : "hover:bg-(--omp-selected-bg)",
								item.index === activeIndex && "group-focus-visible/workspaces:bg-(--omp-selected-bg)",
							)}
							id={optionId(item.index)}
							key={item.key}
							onClick={() => {
								setActiveCwd(ws.cwd);
								scroller.current?.focus({ preventScroll: true });
								void onPick(ws.cwd);
							}}
							role="option"
							style={{ top: item.start, height: rowHeight }}
							tabIndex={-1}
							type="button"
						>
							<Folder
								aria-hidden="true"
								size={16}
								className={cx("shrink-0", isCurrent ? "text-(--omp-accent)" : "text-(--omp-dim)")}
							/>
							<span className="min-w-0 flex-1">
								<span className="flex items-baseline gap-2">
									<span
										className={cx(
											"truncate text-omp-lg font-medium",
											isCurrent ? "text-(--omp-text)" : "text-(--omp-muted)",
										)}
									>
										{ws.name}
									</span>
									{ws.sessionCount > 0 && (
										<span className="shrink-0 text-omp-sm text-(--omp-dim)">
											{t("workspaces.sessionCount", { count: ws.sessionCount })}
										</span>
									)}
								</span>
								<span className="block truncate text-omp-sm text-(--omp-dim)">{ws.cwd}</span>
							</span>
							{isCurrent && (
								<span className="flex shrink-0 items-center gap-1 text-omp-sm font-medium text-(--omp-accent)">
									<Check aria-hidden="true" size={13} />
									{t("workspaces.current")}
								</span>
							)}
						</button>
					);
				})}
			</div>
		</div>
	);
}
