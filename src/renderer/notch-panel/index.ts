import type { NotchPanelApi, NotchPanelState, PanelAction, PanelRequest } from "../../shared/notch-panel";
import "./style.css";

declare global {
	interface Window {
		notchPanel: NotchPanelApi;
	}
}
const panel = document.getElementById("panel")!;
let state: NotchPanelState | null = null;
const selections = new Map<string, Record<string, string[]>>();
const clocks: HTMLElement[] = [];
const elapsed: Array<{ element: HTMLElement; start: number }> = [];
const agentNames = {
	wisa: "WISA",
	claude: "Claude Code",
	codex: "Codex",
	cursor: "Cursor",
	gemini: "Gemini CLI",
	copilot: "GitHub Copilot",
	opencode: "OpenCode",
	custom: "",
};
function updateElapsed(): void {
	for (const { element, start } of elapsed) {
		const seconds = Math.max(0, Math.floor((Date.now() - start) / 1000));
		element.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
	}
}
function node<K extends keyof HTMLElementTagNameMap>(
	tag: K,
	text?: string,
	className?: string,
): HTMLElementTagNameMap[K] {
	const element = document.createElement(tag);
	if (text) element.textContent = text;
	if (className) element.className = className;
	return element;
}
function label(key: string): string {
	return state?.labels[key] ?? key;
}
function button(text: string, action: PanelAction, className?: string): HTMLButtonElement {
	const result = node("button", text, className);
	result.type = "button";
	result.addEventListener("click", () => window.notchPanel.action(action));
	return result;
}
function requestCard(request: PanelRequest): HTMLElement {
	const card = node("section", undefined, "request card");
	card.append(node("h3", request.tool || label("waiting")));
	if (request.detail) card.append(node("pre", request.detail));
	const controls = node("div", undefined, "controls");
	const identity = { requestId: request.id, identity: request.identity };
	if (state?.settings.approveInNotch && request.supported) {
		if (request.questions) {
			const answers = selections.get(request.identity) ?? (Object.create(null) as Record<string, string[]>);
			selections.set(request.identity, answers);
			const submit = node("button", label("allow"), "primary");
			submit.type = "button";
			const ready = (): void => {
				submit.disabled = !request.questions!.every(question => answers[question.question]?.length);
			};
			for (const question of request.questions) {
				const group = node("fieldset");
				group.append(node("legend", question.question));
				for (const option of question.options) {
					const wrapper = node("label", undefined, "option");
					const input = node("input");
					input.type = question.multi ? "checkbox" : "radio";
					input.name = `${request.identity}:${question.question}`;
					input.checked = answers[question.question]?.includes(option) ?? false;
					input.addEventListener("change", () => {
						if (question.multi) {
							const selected = new Set(answers[question.question] ?? []);
							if (input.checked) selected.add(option);
							else selected.delete(option);
							answers[question.question] = [...selected];
						} else answers[question.question] = [option];
						ready();
					});
					wrapper.append(input, node("span", option));
					group.append(wrapper);
				}
				card.append(group);
			}
			ready();
			submit.addEventListener("click", () => {
				const values: Record<string, string> = Object.create(null);
				for (const question of request.questions!)
					values[question.question] = (answers[question.question] ?? []).join(", ");
				window.notchPanel.action({ type: "respond", ...identity, behavior: "answer", answers: values });
			});
			controls.append(submit);
		} else {
			controls.append(button(label("allow"), { type: "respond", ...identity, behavior: "allow" }, "primary"));
			if (request.always)
				controls.append(button(label("always"), { type: "respond", ...identity, behavior: "always" }));
			controls.append(button(label("deny"), { type: "respond", ...identity, behavior: "deny" }));
		}
	}
	controls.append(button(label("open"), { type: "open", sessionId: request.sessionId }));
	card.append(controls);
	return card;
}
function render(next: NotchPanelState): void {
	state = next;
	const scroll = panel.querySelector(".content")?.scrollTop ?? 0;
	const active = document.activeElement;
	const focusedOption =
		active instanceof HTMLInputElement
			? { name: active.name, index: [...panel.querySelectorAll("input")].indexOf(active) }
			: null;
	panel.replaceChildren();
	clocks.length = 0;
	panel.className = next.expanded ? "expanded" : "collapsed";
	elapsed.length = 0;
	panel.style.setProperty("--background", next.settings.background);
	panel.style.setProperty("--foreground", next.settings.foreground);
	panel.style.setProperty("--accent", next.settings.accent);
	panel.style.setProperty("--radius", `${next.settings.radius}px`);
	panel.style.setProperty("--opacity", String(next.settings.opacity));
	const header = node("header");
	const count = next.sessions.filter(session => session.waiting || session.failed).length;
	const running = next.sessions.filter(session => session.running).length;
	const title = button(
		`WISA · ${count ? `${label("needsAttention")} ${count}` : running ? `${label("working")} ${running}` : `${label("sessions")} ${next.sessions.length}`}`,
		{ type: next.expanded ? "collapse" : "expand" },
		"summary",
	);
	header.append(title);
	if (next.expanded) {
		const power = button("⏻", { type: "disable" });
		power.setAttribute("aria-label", label("close"));
		header.append(power, button(label("close"), { type: "collapse" }));
	}
	panel.append(header);
	if (!next.expanded) return;
	const content = node("div", undefined, "content");
	if (next.sessions.length) {
		const overview = node("div", undefined, "overview");
		overview.append(node("span", `${next.sessions.length} ${label("sessions")}`));
		if (running) overview.append(node("span", `${running} ${label("working")}`));
		if (count) overview.append(node("span", `${count} ${label("needsAttention")}`, "attention"));
		const models = new Set(
			next.sessions.filter(session => session.model).map(session => `${session.provider}/${session.model}`),
		);
		if (models.size) overview.append(node("span", `${models.size} ${label("models")}`));
		content.append(overview);
	}
	const identities = new Set(next.requests.map(request => request.identity));
	for (const identity of selections.keys()) if (!identities.has(identity)) selections.delete(identity);
	// Requests remain reachable even when the builder intentionally has no widgets.
	const requests = node("div", undefined, "requests");
	requests.style.maxHeight = `${next.settings.maxCards * 180}px`;
	for (const request of next.requests) requests.append(requestCard(request));
	if (next.requests.length) content.append(requests);
	for (const widget of next.settings.widgets) {
		const section = node("section", undefined, "widget");
		if (widget.title) section.append(node("h2", widget.title));
		if (widget.kind === "clock") {
			const clock = node("time", new Date().toLocaleTimeString(), "clock");
			clocks.push(clock);
			section.append(clock);
		} else if (widget.kind === "note") section.append(node("p", widget.text, "note"));
		else if (widget.kind === "activity") {
			if (!widget.title) section.append(node("h2", label("activity")));
			for (const key of ["working", "waiting", "failed", "done", "idle"] as const) {
				const count = next.sessions.filter(session =>
					key === "working" ? session.running : session.phase === key,
				).length;
				section.append(node("p", `${label(key)} · ${count}`, "activity"));
			}
		} else if (widget.kind === "sessions") {
			if (!next.sessions.length) section.append(node("p", label("empty"), "muted"));
			// maxCards controls the visible viewport, not loss of access to older sessions.
			const list = node("div", undefined, "sessions");
			list.style.maxHeight = `${next.settings.maxCards * 168}px`;
			for (const session of next.sessions) {
				const card = node("article", undefined, `card session ${session.phase}`);
				const line = node("div", undefined, "session-title");
				line.append(node("strong", session.title), node("span", label(session.phase), "status"));
				card.append(line);
				const identity = node("div", undefined, "identity muted");
				for (const [key, value] of [
					["source", agentNames[session.agent]],
					["provider", session.provider],
					["model", session.model],
				]) {
					if (!value) continue;
					const item = node("span", value);
					item.title = `${label(key)}: ${value}`;
					identity.append(item);
				}
				card.append(identity);
				if (session.cwd) {
					const project = node("small", session.cwd, "project muted");
					project.title = session.cwd;
					card.append(project);
				}
				const detail = session.detail || (session.running ? session.tool : session.preview);
				if (detail) card.append(node("p", detail, "preview"));
				const controls = node("div", undefined, "session-actions");
				controls.append(button(label("open"), { type: "open", sessionId: session.id }));
				if (session.running && session.startedAt !== null) {
					const timer = node("time", undefined, "elapsed muted");
					timer.title = label("elapsed");
					elapsed.push({ element: timer, start: session.startedAt });
					controls.append(timer);
				}
				card.append(controls);
				list.append(card);
			}
			section.append(list);
		}
		content.append(section);
	}
	panel.append(content);
	content.scrollTop = scroll;
	updateElapsed();
	if (focusedOption) {
		const input = panel.querySelectorAll("input")[focusedOption.index];
		if (input?.name === focusedOption.name) input.focus({ preventScroll: true });
	}
}
panel.addEventListener("mouseenter", () => {
	if (state?.settings.openOnHover && !state.expanded) window.notchPanel.action({ type: "expand" });
});
document.addEventListener("keydown", event => {
	if (event.key === "Escape") window.notchPanel.action({ type: "collapse" });
});
const unsubscribe = window.notchPanel.events(render);
void window.notchPanel.get().then(render);
const timer = setInterval(() => {
	for (const clock of clocks) clock.textContent = new Date().toLocaleTimeString();
	updateElapsed();
}, 1000);
window.addEventListener("beforeunload", () => {
	unsubscribe();
	clearInterval(timer);
});
