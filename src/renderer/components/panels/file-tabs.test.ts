import { afterEach, expect, it } from "vitest";
import { useFileTabs } from "./file-tabs";

afterEach(() => useFileTabs.setState({ workspaces: new Map() }));

it("reuses a tab for relative and absolute links to the same file and honors a line link", () => {
	const cwd = "/work/project";
	const tabs = useFileTabs.getState();
	tabs.open(cwd, "pages/guide.md", null, 1);
	const first = useFileTabs.getState().workspaces.get(cwd);
	expect(first?.tabs[0]?.view).toBe("preview");
	tabs.open(cwd, "/work/project/pages/./guide.md", 12, 2);
	const second = useFileTabs.getState().workspaces.get(cwd);
	expect(second?.tabs).toHaveLength(1);
	expect(second?.tabs[0]).toMatchObject({ id: first?.activeId, line: 12, lineRequest: 2, view: "source" });
});

it("remembers each file's view and keeps open tabs scoped to their project", () => {
	const tabs = useFileTabs.getState();
	tabs.open("/alpha", "README.md", null, 1);
	tabs.open("/alpha", "a.txt", null, 2);
	tabs.open("/beta", "a.txt", null, 3);
	const alpha = useFileTabs.getState().workspaces.get("/alpha");
	const beta = useFileTabs.getState().workspaces.get("/beta");
	expect(beta?.activeId).not.toBe(alpha?.activeId);
	if (!alpha?.tabs[0] || !alpha.activeId) throw new Error("Missing project tabs");
	tabs.changeView("/alpha", alpha.tabs[0].id, "source");
	tabs.remove("/alpha", new Set([alpha.activeId]));
	expect(useFileTabs.getState().workspaces.get("/alpha")).toMatchObject({
		activeId: alpha.tabs[0].id,
		tabs: [{ path: "README.md", view: "source" }],
	});
	expect(useFileTabs.getState().workspaces.get("/beta")).toBe(beta);
});

it("drops session output tabs on session switches without discarding project file tabs", () => {
	const tabs = useFileTabs.getState();
	expect(tabs.scopeSession("/alpha", "tab-one/session-one")).toBe(false);
	tabs.open("/alpha", "README.md", null, 1);
	tabs.open("/alpha", "local://0.log", null, 2);
	tabs.open("/alpha", "artifact://42", null, 3);
	expect(tabs.scopeSession("/alpha", "tab-one/session-one")).toBe(false);
	expect(useFileTabs.getState().workspaces.get("/alpha")?.tabs).toHaveLength(3);
	expect(tabs.scopeSession("/alpha", "tab-two/session-two")).toBe(true);
	expect(
		useFileTabs
			.getState()
			.workspaces.get("/alpha")
			?.tabs.map(tab => tab.path),
	).toEqual(["README.md"]);
});

it("keeps surviving tabs in order and selects the nearest surviving tab to the right", () => {
	const cwd = "/project";
	const files = useFileTabs.getState();
	for (const path of ["left.txt", "current.txt", "right.txt", "last.txt"]) files.open(cwd, path, null, 1);
	files.open(cwd, "current.txt", null, 2);
	const workspace = useFileTabs.getState().workspaces.get(cwd)!;
	const [left, current, right, last] = workspace.tabs;
	files.remove(cwd, new Set([current.id, right.id]));
	expect(useFileTabs.getState().workspaces.get(cwd)).toMatchObject({ tabs: [left, last], activeId: last.id });
});

it("retargets an open file after rename without losing its position or source view", () => {
	const cwd = "/project";
	const files = useFileTabs.getState();
	files.open(cwd, "docs/old.md", 23, 1);
	files.open(cwd, "trail.txt", null, 2);
	files.open(cwd, "docs/old.md", null, 3);
	const id = useFileTabs.getState().workspaces.get(cwd)!.activeId!;
	files.rename(cwd, id, "docs/new.md");
	const renamed = useFileTabs.getState().workspaces.get(cwd)!;
	expect(renamed.tabs).toMatchObject([{ path: "docs/new.md", view: "source", line: 23 }, { path: "trail.txt" }]);
	expect(renamed.activeId).toBe(renamed.tabs[0].id);
	files.open(cwd, "/project/docs/new.md", null, 4);
	expect(useFileTabs.getState().workspaces.get(cwd)?.tabs).toEqual(renamed.tabs);
});
