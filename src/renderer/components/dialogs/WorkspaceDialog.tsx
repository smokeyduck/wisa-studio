/** Workspace manager shared by the title bar and the new-conversation page. */

import { defaultRangeExtractor, type Range, useVirtualizer } from "@tanstack/react-virtual";
import { Check, Folder, FolderPlus } from "lucide-react";
import { type KeyboardEvent, useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSessionList } from "../../hooks/use-session-list";
import { basename, cx } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { isImeKeyEvent } from "../../lib/ime";
import { browsableSessions } from "../../lib/session-tree";
import { pickWorkspaceDirectory } from "../../lib/workspace-dirs";
import type { ComposerStore } from "../../stores/composer";
import type { MessagesStore } from "../../stores/messages";
import type { QueueStore } from "../../stores/queue";
import { type SessionStore, useSessionStore } from "../../stores/session";
import { sessionRuntime, sessionRuntimeStore, useRuntimeTabId } from "../../stores/session-runtime-context";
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

export function WorkspaceDialog({
	open,
	onClose,
	intent = "switch",
}: {
	open: boolean;
	onClose: () => void;
	/** The start page creates a fresh session in the selected workspace. */
	intent?: "switch" | "start";
}) {
	const t = useT();
	const { sessions } = useSessionList("global");
	const cwd = useSessionStore(s => s.cwd);
	const originTabId = useRuntimeTabId();
	const choosing = useRef(false);
	const workspaceLastUsed = useSidebarPrefs(s => s.workspaceLastUsed);
	const groupAliases = useSidebarPrefs(s => s.groupAliases);
	const registeredWorkspaces = useSidebarPrefs(s => s.registeredWorkspaces);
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
		if (intent === "start" && defaultWorkspace) {
			const path = isWorkCwd(cwd, defaultWorkspace) ? cwd : defaultWorkspace;
			let lastModified = 0;
			let sessionCount = 0;
			for (const workspace of byCwd.values()) {
				if (!isWorkCwd(workspace.cwd, defaultWorkspace)) continue;
				lastModified = Math.max(lastModified, workspace.lastModified);
				sessionCount += workspace.sessionCount;
				byCwd.delete(workspace.cwd);
			}
			byCwd.set(path, { cwd: path, name: t("sidebar.defaultWorkspace"), lastModified, sessionCount });
		}
		return [...byCwd.values()].sort((a, b) => b.lastModified - a.lastModified);
	}, [sessions, cwd, groupAliases, registeredWorkspaces, workspaceLastUsed, intent, defaultWorkspace, t]);

	const registerProject = (target: string) => {
		if (!isWorkCwd(target, defaultWorkspace)) {
			void useSidebarPrefs.getState().addWorkspace(target, !workspaces.some(row => row.cwd === target));
		}
	};

	// Title-bar switches restart the current sidecar; the start picker does not.
	const guardBusy = (): boolean => {
		const { isStreaming, isCompacting } = useSessionStore.getState();
		if (!isStreaming && !isCompacting) return false;
		toast({ variant: "warning", message: t("sessionSwitch.busyBlocked") });
		return true;
	};

	const newSessionHere = async (target: string) => {
		const tabs = useTabsStore.getState();
		const source = originTabId ? sessionRuntime(originTabId) : null;
		const originSession = sessionRuntimeStore<SessionStore>(originTabId, "session");
		const originSessionId = originSession?.getState().sessionId;
		const replacement = await tabs.openTab({ cwd: target, work: isWorkCwd(target, defaultWorkspace), kind: "agent" });
		if (!replacement) return;
		registerProject(target);
		onClose();
		if (!originTabId || !source || !originSessionId || useTabsStore.getState().activeTabId !== replacement) return;

		// A directory change can cross the Work/Project profile boundary. Start the
		// right sidecar first, then discard only the same still-unused origin.
		const canReplace = () => {
			if (sessionRuntime(originTabId) !== source) return false;
			const tab = useTabsStore.getState().tabs.find(entry => entry.id === originTabId);
			const session = originSession?.getState();
			const messages = sessionRuntimeStore<MessagesStore>(originTabId, "messages")?.getState();
			const composer = sessionRuntimeStore<ComposerStore>(originTabId, "composer")?.getState();
			const queue = sessionRuntimeStore<QueueStore>(originTabId, "queue")?.getState();
			return (
				tab &&
				!tab.worktree &&
				!tab.pendingSessionPath &&
				session?.status === "ready" &&
				session.sessionId === originSessionId &&
				!session.switchPending &&
				!session.isStreaming &&
				!session.isCompacting &&
				!session.isBackgroundCompacting &&
				session.messageCount === 0 &&
				messages?.messages.length === 0 &&
				messages.liveMessages.length === 0 &&
				!messages.streamingMessage &&
				queue?.steering.length === 0 &&
				queue.followUp.length === 0 &&
				composer &&
				!composer.draft &&
				composer.images.length === 0 &&
				composer.files.length === 0 &&
				!composer.sending &&
				!composer.pendingImageReads &&
				!composer.protectingPaste &&
				!composer.submissionUncertain
			);
		};
		if (!canReplace()) return;
		await tabs.replacePane(originTabId, replacement);
		if (canReplace()) await tabs.closeTab(originTabId);
	};

	const pick = async (target: string) => {
		if (target === cwd || (isWorkCwd(target, defaultWorkspace) && isWorkCwd(cwd, defaultWorkspace))) {
			onClose();
			return;
		}
		if (intent === "start") {
			await newSessionHere(target);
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

	// Serialize selection across the native picker and list so double-clicks
	// cannot create two independent sessions.
	const choose = async (target?: string) => {
		if (choosing.current) return;
		choosing.current = true;
		try {
			if (target !== undefined) {
				await pick(target);
			} else if (intent === "start") {
				const picked = await pickWorkspaceDirectory();
				if (picked) await pick(picked);
			} else if (!guardBusy()) {
				const picked = await window.omp.sidecar.selectProject();
				if (picked) {
					registerProject(picked);
					onClose();
				}
			}
		} catch (error) {
			toast({ variant: "error", title: t("titlebar.openProjectFailed"), message: String(error) });
		} finally {
			choosing.current = false;
		}
	};

	return (
		<Modal open={open} title={t("workspaces.title")} onClose={onClose} size="md">
			<div className="flex flex-col gap-2">
				<button
					type="button"
					onClick={() => void choose()}
					className="omp-pressable flex items-center gap-2.5 rounded-xl border border-dashed border-[var(--omp-border)] px-3 py-2.5 text-omp-lg font-medium text-[var(--omp-accent)] transition-colors hover:border-[var(--omp-accent)] hover:bg-[var(--omp-selected-bg)]"
				>
					<FolderPlus size={16} />
					{t("workspaces.add")}
				</button>

				{workspaces.length === 0 ? (
					<div className="px-2 py-8 text-center text-omp-md text-[var(--omp-muted)]">{t("workspaces.empty")}</div>
				) : (
					<WorkspaceList workspaces={workspaces} cwd={cwd} onPick={choose} />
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
