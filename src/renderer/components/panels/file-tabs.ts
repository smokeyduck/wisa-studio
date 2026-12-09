import { create } from "zustand";
import { HTML_DOCUMENT, TABLE_DOCUMENT } from "../../../shared/document-preview";
import { isSessionOutputPath } from "../../../shared/session-output";

const ABSOLUTE_PATH = /^(?:[A-Za-z]:)?\//;
export const isMarkdownFile = (path: string): boolean => /\.mdx?$/i.test(path);
export const hasFormattedPreview = (path: string): boolean =>
	isMarkdownFile(path) || HTML_DOCUMENT.test(path) || TABLE_DOCUMENT.test(path);

export function projectRelativeFile(cwd: string, file: string): string | null {
	if (isSessionOutputPath(file)) return null;
	const path = file.replace(/\\/g, "/");
	const root = cwd.replace(/\\/g, "/").replace(/\/+$/, "");
	const relative = root && path.startsWith(`${root}/`) ? path.slice(root.length + 1) : path;
	if (ABSOLUTE_PATH.test(relative) || relative.startsWith("~/")) return null;
	const parts: string[] = [];
	for (const part of relative.split("/")) {
		if (!part || part === ".") continue;
		if (part !== "..") parts.push(part);
		else if (parts.length) parts.pop();
		else return null;
	}
	return parts.join("/");
}

export type FileView = "source" | "preview";
export interface WorkspaceFileTab {
	id: string;
	path: string;
	line: number | null;
	lineRequest?: number;
	view: FileView;
}

interface WorkspaceFiles {
	sessionScope?: string;
	tabs: WorkspaceFileTab[];
	activeId: string | null;
}

export const EMPTY_FILE_TABS: WorkspaceFiles = { tabs: [], activeId: null };
interface FileTabsStore {
	/** Drop internal references when the active session changes, retaining project files. */
	scopeSession(cwd: string, scope: string): boolean;
	workspaces: ReadonlyMap<string, WorkspaceFiles>;
	open(cwd: string, path: string, line: number | null, request: number): void;
	remove(cwd: string, ids: ReadonlySet<string>): void;
	rename(cwd: string, id: string, path: string): void;
	changeView(cwd: string, id: string, view: FileView): void;
}

function fileTabId(cwd: string, path: string): string {
	return JSON.stringify([cwd, projectRelativeFile(cwd, path) ?? path]);
}

export const useFileTabs = create<FileTabsStore>()((set, get) => {
	const update = (cwd: string, change: (workspace: WorkspaceFiles) => WorkspaceFiles) =>
		set(state => {
			const current = state.workspaces.get(cwd) ?? EMPTY_FILE_TABS;
			const next = change(current);
			if (current === next) return state;
			const workspaces = new Map(state.workspaces);
			if (next.tabs.length || next.sessionScope) workspaces.set(cwd, next);
			else workspaces.delete(cwd);
			return { workspaces };
		});
	return {
		workspaces: new Map(),
		scopeSession: (cwd, sessionScope) => {
			const previous = get().workspaces.get(cwd);
			if (previous?.sessionScope === sessionScope) return false;
			const changed = previous?.sessionScope !== undefined;
			set(state => {
				const current = state.workspaces.get(cwd) ?? EMPTY_FILE_TABS;
				const tabs = changed ? current.tabs.filter(tab => !isSessionOutputPath(tab.path)) : current.tabs;
				const activeId = tabs.some(tab => tab.id === current.activeId)
					? current.activeId
					: (tabs.at(-1)?.id ?? null);
				const workspaces = new Map(state.workspaces);
				workspaces.set(cwd, { sessionScope, tabs, activeId });
				return { workspaces };
			});
			return changed;
		},
		open: (cwd, path, line, request) =>
			update(cwd, workspace => {
				const id = fileTabId(cwd, path);
				const existing = workspace.tabs.find(tab => tab.id === id);
				if (!existing) {
					const view = line === null && hasFormattedPreview(path) ? "preview" : "source";
					return {
						...workspace,
						activeId: id,
						tabs: [...workspace.tabs, { id, path, line, lineRequest: request, view }],
					};
				}
				if (line === null && workspace.activeId === id) return workspace;
				return {
					...workspace,
					activeId: id,
					tabs:
						line === null
							? workspace.tabs
							: workspace.tabs.map(tab =>
									tab.id === id ? { ...tab, line, lineRequest: request, view: "source" } : tab,
								),
				};
			}),
		remove: (cwd, ids) =>
			update(cwd, workspace => {
				const tabs = workspace.tabs.filter(tab => !ids.has(tab.id));
				if (tabs.length === workspace.tabs.length) return workspace;
				let activeId = workspace.activeId;
				if (activeId && ids.has(activeId)) {
					const index = workspace.tabs.findIndex(tab => tab.id === activeId);
					const right = workspace.tabs.find((tab, i) => i > index && !ids.has(tab.id));
					const left = workspace.tabs.findLast((tab, i) => i < index && !ids.has(tab.id));
					activeId = right?.id ?? left?.id ?? null;
				}
				return { ...workspace, tabs, activeId };
			}),
		rename: (cwd, id, path) =>
			update(cwd, workspace => {
				const tab = workspace.tabs.find(item => item.id === id);
				if (!tab) return workspace;
				const renamedId = fileTabId(cwd, path);
				const duplicate = id !== renamedId && workspace.tabs.some(item => item.id === renamedId);
				const tabs = duplicate
					? workspace.tabs.filter(item => item.id !== id)
					: workspace.tabs.map(item => (item === tab ? { ...tab, id: renamedId, path } : item));
				return { ...workspace, tabs, activeId: workspace.activeId === id ? renamedId : workspace.activeId };
			}),
		changeView: (cwd, id, view) =>
			update(cwd, workspace => ({
				...workspace,
				tabs: workspace.tabs.map(tab => (tab.id === id ? { ...tab, view } : tab)),
			})),
	};
});
