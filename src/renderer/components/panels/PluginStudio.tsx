import { useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import type { PluginStudioSnapshot, StudioPlugin } from "../../../shared/plugin-studio";
import { describeError } from "../../lib/errors";
import { useT } from "../../lib/i18n";
import { capturePluginActivationOrigin, handlePluginActivation } from "../../lib/plugin-activation";
import { usePluginStudioStore } from "../../stores/plugin-studio";
import { type SessionStore, useSessionStore } from "../../stores/session";
import { sessionRuntimeStore } from "../../stores/session-runtime-context";
import { useTabRuntime } from "../../stores/tab-runtime";
import { useTabsStore } from "../../stores/tabs";
import { Button, ConfirmDialog, Modal, Spinner } from "../common";

const selectClass =
	"min-w-0 max-w-full rounded-md border border-(--omp-input-border) bg-(--omp-input-bg) px-2 py-1.5 text-omp-sm text-(--omp-text)";

export function PluginStudio() {
	const t = useT();
	const open = usePluginStudioStore(s => s.open);
	const tabId = usePluginStudioStore(s => s.tabId);
	const close = usePluginStudioStore(s => s.close);
	useTabRuntime(tabId);
	const sessionStore = sessionRuntimeStore<SessionStore>(tabId, "session") ?? useSessionStore;
	const turnBusy = useStore(sessionStore, s => s.isStreaming || s.isCompacting || s.switchPending !== null);
	const owner = useTabsStore(s => s.tabs.find(tab => tab.id === tabId));
	const activeTabId = useTabsStore(s => s.activeTabId);
	const [snapshot, setSnapshot] = useState<PluginStudioSnapshot>({ plugins: [] });
	const [selectedId, setSelectedId] = useState<string | null>(null);
	const [revision, setRevision] = useState<string | null>(null);
	const [plugin, setPlugin] = useState<StudioPlugin | null>(null);
	const [file, setFile] = useState("");
	const [busy, setBusy] = useState(false);
	const [reading, setReading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [notice, setNotice] = useState<string | null>(null);
	const mounted = useRef(false);
	const snapshotVersion = useRef(0);
	const [deleteTarget, setDeleteTarget] = useState<{ id: string; revision: string } | null>(null);
	const busyRef = useRef(false);
	const generation = useRef(0);
	const readSequence = useRef(0);
	const head = snapshot.plugins.find(item => item.id === selectedId);
	const requestedRevision = revision ?? head?.revision;
	const canApply = Boolean(
		owner &&
			owner.kind === "agent" &&
			activeTabId === tabId &&
			!turnBusy &&
			owner.status !== "running" &&
			!owner.compacting,
	);
	const sourceReady = Boolean(plugin && plugin.id === selectedId && plugin.revision === requestedRevision && !reading);
	useEffect(() => {
		mounted.current = true;
		return () => {
			mounted.current = false;
		};
	}, []);

	useEffect(() => {
		const current = ++generation.current;
		setPlugin(null);
		setSnapshot({ plugins: [] });
		setSelectedId(null);
		setRevision(null);
		setDeleteTarget(null);
		setError(null);
		setNotice(null);
		if (!open || !tabId) return;
		let changed = false;
		const unsubscribe = window.omp.pluginStudio.onChanged(next => {
			if (generation.current !== current) return;
			changed = true;
			snapshotVersion.current++;
			setSnapshot(next);
		});
		void window.omp.pluginStudio
			.command(tabId, { action: "list" })
			.then(result => {
				if (generation.current === current && !changed) setSnapshot(result.snapshot);
			})
			.catch(cause => {
				if (generation.current === current) setError(describeError(cause));
			});
		return () => {
			generation.current++;
			unsubscribe();
		};
	}, [open, tabId]);

	useEffect(() => {
		if (!open) return;
		if (!snapshot.plugins.some(item => item.id === selectedId)) {
			setSelectedId(snapshot.plugins[0]?.id ?? null);
			setRevision(null);
		}
	}, [open, snapshot, selectedId]);

	useEffect(() => {
		const sequence = ++readSequence.current;
		setPlugin(null);
		setReading(false);
		if (!open || !tabId || !selectedId || !requestedRevision) return;
		setReading(true);
		void window.omp.pluginStudio
			.command(tabId, { action: "read", id: selectedId, revision: requestedRevision })
			.then(result => {
				if (sequence !== readSequence.current) return;
				const source = result.plugin;
				if (!source || source.id !== selectedId || source.revision !== requestedRevision) return;
				setPlugin(source);
				setFile(previous =>
					Object.hasOwn(source.files, previous) ? previous : (Object.keys(source.files).sort()[0] ?? ""),
				);
			})
			.catch(cause => {
				if (sequence === readSequence.current) setError(describeError(cause));
			})
			.finally(() => {
				if (sequence === readSequence.current) setReading(false);
			});
		return () => {
			readSequence.current++;
		};
	}, [open, tabId, selectedId, requestedRevision]);

	async function run(action: string, args: Record<string, unknown> = {}) {
		if (!tabId || busyRef.current) return;
		const origin = action === "apply" ? capturePluginActivationOrigin() : null;
		if (action === "apply" && (!canApply || !origin || origin.tabId !== tabId)) return;
		busyRef.current = true;
		setBusy(true);
		setError(null);
		setNotice(null);
		const current = generation.current;
		const version = snapshotVersion.current;
		try {
			const result = await window.omp.pluginStudio.command(tabId, { action, ...args });
			if (action === "apply" && origin && !result.cancelled && result.pluginId) {
				await handlePluginActivation(result.activation, { pluginId: result.pluginId, expected: "enabled" }, origin);
			}
			if (generation.current !== current) return;
			if (snapshotVersion.current === version) setSnapshot(result.snapshot);
			if (result.cancelled) return;
			if (result.plugin && (action === "example" || action === "import" || action === "rollback")) {
				setSelectedId(result.plugin.id);
				setRevision(null);
			}
			setNotice(t("pluginStudio.done"));
			if (action === "delete") setDeleteTarget(null);
		} catch (cause) {
			if (generation.current === current) setError(describeError(cause));
		} finally {
			busyRef.current = false;
			if (mounted.current) setBusy(false);
		}
	}

	return (
		<>
			<Modal open={open} onClose={close} title={t("pluginStudio.title")} size="full" bodyClassName="p-0">
				<div className="flex h-full min-h-0 min-w-0 flex-col">
					<div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-(--omp-border-muted) p-3">
						<Button disabled={busy} onClick={() => void run("example")} size="sm">
							{t("pluginStudio.example")}
						</Button>
						<Button disabled={busy} onClick={() => void run("import")} size="sm">
							{t("pluginStudio.import")}
						</Button>
						<Button
							disabled={busy}
							onClick={() => {
								const current = generation.current;
								void navigator.clipboard
									.writeText("/customize-agent-pack")
									.then(() => {
										if (generation.current === current) setNotice(t("pluginStudio.commandCopied"));
									})
									.catch(cause => {
										if (generation.current === current) setError(describeError(cause));
									});
							}}
							size="sm"
							variant="ghost"
						>
							{t("pluginStudio.createAi")}
						</Button>
					</div>
					<div className="shrink-0 space-y-2 border-b border-(--omp-border-muted) px-4 py-3 text-omp-sm">
						<p className="text-(--omp-text)">{t("pluginStudio.scope")}</p>
						<p className="text-(--omp-warning)">{t("pluginStudio.untrusted")}</p>
						<p className="text-(--omp-muted)">{t("pluginStudio.aiHelp")}</p>
						{!canApply && <p className="text-(--omp-muted)">{t("pluginStudio.applyUnavailable")}</p>}
						{error && (
							<p role="alert" className="break-words whitespace-pre-wrap text-(--omp-error)">
								{error}
							</p>
						)}
						{notice && (
							<p role="status" className="text-(--omp-muted)">
								{notice}
							</p>
						)}
					</div>
					<div className="grid min-h-0 flex-1 grid-rows-[minmax(7rem,25%)_minmax(0,1fr)] md:grid-cols-[15rem_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)]">
						<nav
							aria-label={t("pluginStudio.drafts")}
							className="min-h-0 min-w-0 overflow-y-auto border-r border-b border-(--omp-border-muted) p-2"
						>
							{snapshot.plugins.length === 0 && (
								<p className="p-2 text-omp-sm text-(--omp-muted)">{t("pluginStudio.empty")}</p>
							)}
							{snapshot.plugins.map(item => (
								<button
									key={item.id}
									type="button"
									aria-current={selectedId === item.id ? "true" : undefined}
									disabled={busy}
									onClick={() => {
										setSelectedId(item.id);
										setRevision(null);
										setError(null);
									}}
									className={`omp-pressable mb-1 block w-full min-w-0 rounded-lg px-3 py-2 text-left text-omp-sm ${selectedId === item.id ? "bg-(--omp-selected-bg) text-(--omp-text)" : "text-(--omp-muted) hover:bg-(--omp-bg-tertiary)"}`}
								>
									<span className="block truncate font-medium">{item.name}</span>
									<span className="block truncate text-omp-xs">{item.description}</span>
								</button>
							))}
						</nav>
						<section className="flex min-h-0 min-w-0 flex-col p-3">
							{head && (
								<div className="mb-3 flex shrink-0 flex-wrap items-center gap-2">
									<h2 className="min-w-0 break-words font-medium">{head.name}</h2>
									<label className="flex min-w-0 items-center gap-2 text-omp-sm text-(--omp-muted)">
										{t("pluginStudio.revision")}
										<select
											className={selectClass}
											disabled={busy}
											value={revision ?? head.revision}
											onChange={event =>
												setRevision(event.target.value === head.revision ? null : event.target.value)
											}
										>
											{head.revisions.map(item => (
												<option key={item.revision} value={item.revision}>
													{item.revision}
												</option>
											))}
										</select>
									</label>
								</div>
							)}
							{reading && (
								<div role="status" aria-label={t("pluginStudio.loading")}>
									<Spinner size="sm" />
								</div>
							)}
							{sourceReady && plugin && (
								<>
									<p className="mb-2 shrink-0 break-words text-omp-sm text-(--omp-muted)">
										{plugin.description}
									</p>
									{plugin.executableFiles.length > 0 && (
										<p className="mb-2 max-h-20 shrink-0 overflow-auto break-words text-omp-sm text-(--omp-warning)">
											{t("pluginStudio.executableFiles", { files: plugin.executableFiles.join(", ") })}
										</p>
									)}
									<label className="mb-2 flex min-w-0 shrink-0 items-center gap-2 text-omp-sm text-(--omp-muted)">
										{t("pluginStudio.file")}
										<select
											className={`${selectClass} flex-1`}
											value={file}
											onChange={event => setFile(event.target.value)}
										>
											{Object.keys(plugin.files)
												.sort()
												.map(path => (
													<option key={path} value={path}>
														{path}
													</option>
												))}
										</select>
									</label>
									<pre className="min-h-0 min-w-0 flex-1 overflow-auto rounded-lg border border-(--omp-border-muted) bg-(--omp-bg-secondary) p-3 text-omp-sm text-(--omp-text)">
										<code>{plugin.files[file] ?? ""}</code>
									</pre>
									<div className="mt-3 flex shrink-0 flex-wrap gap-2">
										<Button
											disabled={busy || !canApply}
											onClick={() => void run("apply", { id: plugin.id, revision: plugin.revision })}
											size="sm"
											variant="primary"
										>
											{t("pluginStudio.apply")}
										</Button>
										<Button
											disabled={busy}
											onClick={() => void run("export", { id: plugin.id, revision: plugin.revision })}
											size="sm"
										>
											{t("pluginStudio.export")}
										</Button>
										<Button
											disabled={busy || plugin.revision === head?.revision}
											onClick={() =>
												void run("rollback", {
													id: plugin.id,
													revision: plugin.revision,
													expectedRevision: head?.revision,
												})
											}
											size="sm"
										>
											{t("pluginStudio.rollback")}
										</Button>
										<Button
											disabled={busy || !head}
											onClick={() => {
												if (head) setDeleteTarget({ id: head.id, revision: head.revision });
											}}
											size="sm"
											variant="ghost"
										>
											{t("common.delete")}
										</Button>
									</div>
								</>
							)}
						</section>
					</div>
				</div>
			</Modal>
			<ConfirmDialog
				open={open && deleteTarget !== null}
				title={t("pluginStudio.deleteTitle")}
				message={t("pluginStudio.deleteMessage", { name: deleteTarget?.id ?? "" })}
				busy={busy}
				onCancel={() => {
					if (!busyRef.current) setDeleteTarget(null);
				}}
				onConfirm={() => {
					if (deleteTarget) void run("delete", { id: deleteTarget.id, expectedRevision: deleteTarget.revision });
				}}
			/>
		</>
	);
}
