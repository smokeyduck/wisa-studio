import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import type { AppPluginDraft, AppPluginDraftSnapshot } from "../../../shared/app-plugin-authoring";
import type { AppPluginContext } from "../../../shared/app-plugin-sdk";
import {
	type AppPluginSurface,
	appPluginSurfaceUrl,
	type InstalledAppPlugin,
	type AppPluginSlot as Slot,
} from "../../../shared/app-plugins";
import { useLang, useT } from "../../lib/i18n";
import { subscribeAppPlugins, useAppPluginsStore } from "../../stores/app-plugins";
import { useTabsStore } from "../../stores/tabs";
import { activeWorkspacePage, useUiStore } from "../../stores/ui";
import { type AppPluginBridge, createAppPluginBridge } from "./app-plugin-bridge";

const buttonClass = "omp-pressable rounded-lg px-3 py-2 text-sm text-left hover:bg-white/5 disabled:opacity-50";

function openSurface(pluginId: string, surfaceId: string) {
	useUiStore.getState().returnToConversation();
	useAppPluginsStore.getState().open(pluginId, surfaceId);
}

export function AppPluginBootstrap() {
	useEffect(() => {
		const unsubscribe = subscribeAppPlugins();
		const ui = useUiStore.subscribe((state, previous) => {
			if (activeWorkspacePage(state) !== activeWorkspacePage(previous) && activeWorkspacePage(state))
				useAppPluginsStore.getState().close();
		});
		const tabs = useTabsStore.subscribe((state, previous) => {
			if (state.activeTabId !== previous.activeTabId) useAppPluginsStore.getState().close();
		});
		return () => {
			unsubscribe();
			ui();
			tabs();
		};
	}, []);
	return null;
}

function AppPluginDrafts({ tabId }: { tabId: string }) {
	const t = useT();
	const [snapshot, setSnapshot] = useState<AppPluginDraftSnapshot>({ drafts: [] });
	const [draft, setDraft] = useState<AppPluginDraft | null>(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const lifecycle = useRef(0);
	const changes = useRef(0);
	useEffect(() => {
		const current = ++lifecycle.current;
		let changed = false;
		const unsubscribe = window.omp.appPlugins.onDraftsChanged(next => {
			changed = true;
			changes.current++;
			if (lifecycle.current !== current) return;
			setSnapshot(next);
			setDraft(previous =>
				next.drafts.some(
					item => item.manifest.id === previous?.source.manifest.id && item.revision === previous.revision,
				)
					? previous
					: null,
			);
		});
		void window.omp.appPlugins
			.drafts(tabId, { action: "list" })
			.then(result => {
				if (lifecycle.current === current && !changed) setSnapshot(result.snapshot);
			})
			.catch(cause => {
				if (lifecycle.current === current) setError(String(cause instanceof Error ? cause.message : cause));
			});
		return () => {
			lifecycle.current++;
			unsubscribe();
		};
	}, [tabId]);
	async function command(args: Record<string, unknown>) {
		const current = lifecycle.current;
		const revision = changes.current;
		setBusy(true);
		setError(null);
		try {
			const result = await window.omp.appPlugins.drafts(tabId, args);
			if (lifecycle.current !== current) return;
			if (changes.current === revision) {
				setSnapshot(result.snapshot);
				if (result.draft) setDraft(result.draft);
			}
			if (args.action === "install" && !result.cancelled) {
				const installed = await window.omp.appPlugins.list();
				if (lifecycle.current === current) useAppPluginsStore.getState().apply(installed);
			}
		} catch (cause) {
			if (lifecycle.current === current) setError(String(cause instanceof Error ? cause.message : cause));
		} finally {
			if (lifecycle.current === current) setBusy(false);
		}
	}
	return (
		<section className="mb-6 rounded-xl border border-[var(--omp-border)] p-4" aria-label={t("appPlugins.drafts")}>
			<h2 className="font-semibold">{t("appPlugins.drafts")}</h2>
			<button
				type="button"
				className={buttonClass}
				disabled={busy}
				onClick={() => void command({ action: "example" })}
			>
				{t("appPlugins.createExample")}
			</button>
			{error && (
				<p role="alert">
					{t("appPlugins.failed")}: {error}
				</p>
			)}
			{snapshot.drafts.length === 0 && <p>{t("appPlugins.draftEmpty")}</p>}
			<ul>
				{snapshot.drafts.map(item => (
					<li key={`${item.manifest.id}:${item.revision}`} className="flex items-center gap-3">
						<span>
							{item.manifest.name} · {item.manifest.version}
						</span>
						<button
							type="button"
							className={buttonClass}
							disabled={busy}
							onClick={() => void command({ action: "read", id: item.manifest.id })}
						>
							{t("appPlugins.review")}
						</button>
					</li>
				))}
			</ul>
			{draft && (
				<article className="mt-4 min-w-0">
					<h3 className="font-medium">
						{t("appPlugins.source")} · {draft.source.manifest.name}
					</h3>
					<pre className="max-h-64 overflow-auto whitespace-pre-wrap text-xs">
						{JSON.stringify(draft.source.manifest, null, 2)}
					</pre>
					{Object.entries(draft.source.files).map(([path, html]) => (
						<div key={path}>
							<h4 className="mt-3 font-mono text-sm">{path}</h4>
							<pre className="max-h-80 overflow-auto whitespace-pre-wrap text-xs">{html}</pre>
						</div>
					))}
					<div className="mt-3 flex gap-2">
						<button
							type="button"
							className={buttonClass}
							disabled={busy}
							onClick={() =>
								void command({
									action: "install",
									id: draft.source.manifest.id,
									expectedRevision: draft.revision,
								})
							}
						>
							{t("appPlugins.installDraft")}
						</button>
						<button
							type="button"
							className={buttonClass}
							disabled={busy}
							onClick={() =>
								void command({
									action: "export",
									id: draft.source.manifest.id,
									expectedRevision: draft.revision,
								})
							}
						>
							{t("appPlugins.exportDraft")}
						</button>
					</div>
				</article>
			)}
		</section>
	);
}

function AppPluginManager() {
	const t = useT();
	const { plugins, loading, error, run, managerTabId } = useAppPluginsStore();
	return (
		<section className="app-plugin-manager h-full min-h-0 overflow-auto p-6" aria-label={t("appPlugins.title")}>
			<header className="mb-6 flex items-start justify-between gap-4">
				<div>
					<h1 className="text-xl font-semibold">{t("appPlugins.title")}</h1>
					<p className="mt-2 text-sm text-[var(--omp-text-secondary)]">{t("appPlugins.description")}</p>
				</div>
				<button type="button" className={buttonClass} onClick={() => useAppPluginsStore.getState().close()}>
					{t("appPlugins.close")}
				</button>
			</header>
			<div className="mb-4 flex gap-2">
				<button
					type="button"
					className={buttonClass}
					disabled={loading}
					onClick={() => void run(() => window.omp.appPlugins.importPlugin())}
				>
					{t("appPlugins.import")}
				</button>
				<button
					type="button"
					className={buttonClass}
					disabled={loading}
					onClick={() => void run(() => window.omp.appPlugins.list())}
				>
					{t("appPlugins.reload")}
				</button>
			</div>
			{loading && <p role="status">{t("appPlugins.loading")}</p>}
			{error && (
				<p role="alert" className="mb-4 text-[var(--omp-error)]">
					{t("appPlugins.failed")}: {error}
				</p>
			)}
			{managerTabId && <AppPluginDrafts key={managerTabId} tabId={managerTabId} />}
			{plugins.length === 0 && <p>{t("appPlugins.empty")}</p>}
			<div className="flex flex-col gap-4">
				{plugins.map(plugin => (
					<article key={plugin.manifest.id} className="rounded-xl border border-[var(--omp-border)] p-4">
						<h2 className="font-semibold">{plugin.manifest.name}</h2>
						<p className="mt-1 text-sm">{plugin.manifest.description}</p>
						<dl className="my-3 text-sm text-[var(--omp-text-secondary)]">
							<dt>{t("appPlugins.version")}</dt>
							<dd>
								{plugin.manifest.version} · {plugin.manifest.id}
							</dd>
							{plugin.manifest.author && (
								<>
									<dt>{t("appPlugins.author")}</dt>
									<dd>{plugin.manifest.author}</dd>
								</>
							)}
							<dt className="mt-2">{t("appPlugins.permissions")}</dt>
							<dd>
								{plugin.manifest.permissions?.network?.length ? (
									<ul>
										{plugin.manifest.permissions.network.map(origin => (
											<li key={origin}>
												<code>{origin}</code>
											</li>
										))}
									</ul>
								) : (
									t("appPlugins.networkNone")
								)}
							</dd>
						</dl>
						<p className="text-xs text-[var(--omp-text-secondary)]">{t("appPlugins.storageWarning")}</p>
						<h3 className="mt-4 text-sm font-medium">{t("appPlugins.surfaces")}</h3>
						<ul className="my-2">
							{plugin.manifest.contributes.map(surface => (
								<li key={surface.id} className="flex items-center justify-between gap-3 text-sm">
									<span>
										{surface.title}{" "}
										<code className="text-xs text-[var(--omp-text-secondary)]">
											{surface.kind}
											{surface.kind === "component" ? ` · ${surface.slot}` : ""}
										</code>
									</span>
									{surface.kind !== "component" && (
										<button
											type="button"
											className={buttonClass}
											disabled={!plugin.enabled || loading}
											onClick={() => openSurface(plugin.manifest.id, surface.id)}
										>
											{t("appPlugins.open")}
										</button>
									)}
								</li>
							))}
						</ul>
						<div className="flex gap-2">
							<button
								type="button"
								className={buttonClass}
								disabled={loading}
								onClick={() =>
									void run(() => window.omp.appPlugins.setEnabled(plugin.manifest.id, !plugin.enabled))
								}
							>
								{t(plugin.enabled ? "appPlugins.disable" : "appPlugins.enable")}
							</button>
							<button
								type="button"
								className={buttonClass}
								disabled={loading}
								onClick={() => void run(() => window.omp.appPlugins.remove(plugin.manifest.id))}
							>
								{t("appPlugins.remove")}
							</button>
						</div>
					</article>
				))}
			</div>
		</section>
	);
}

function PluginFrame({ plugin, surface }: { plugin: InstalledAppPlugin; surface: AppPluginSurface }) {
	const t = useT();
	const { lang } = useLang();
	const frame = useRef<HTMLIFrameElement>(null);
	const bridge = useRef<AppPluginBridge | null>(null);
	const language = useRef(lang);
	const [failed, setFailed] = useState(false);
	const context = useCallback((): AppPluginContext => {
		const css = getComputedStyle(document.documentElement);
		return {
			apiVersion: 1,
			pluginId: plugin.manifest.id,
			surfaceId: surface.id,
			language: language.current,
			surface,
			theme: {
				background: css.getPropertyValue("--omp-bg-primary").trim(),
				foreground: css.getPropertyValue("--omp-text").trim(),
				muted: css.getPropertyValue("--omp-text-secondary").trim(),
				accent: css.getPropertyValue("--omp-accent").trim(),
				border: css.getPropertyValue("--omp-border").trim(),
			},
		};
	}, [plugin.manifest.id, surface]);
	useEffect(() => {
		language.current = lang;
		bridge.current?.updateContext();
	}, [lang]);
	useEffect(() => {
		const observer = new MutationObserver(() => bridge.current?.updateContext());
		observer.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ["class", "style", "data-theme"],
		});
		const unsubscribe = useAppPluginsStore.subscribe(state => {
			if (
				!state.plugins.some(
					current =>
						current.enabled && current.manifest.id === plugin.manifest.id && current.revision === plugin.revision,
				)
			) {
				bridge.current?.dispose();
				bridge.current = null;
			}
		});
		return () => {
			observer.disconnect();
			unsubscribe();
			bridge.current?.dispose();
			bridge.current = null;
		};
	}, [plugin.manifest.id, plugin.revision]);
	return (
		<div className="app-plugin-frame relative h-full min-h-0 w-full">
			{failed && <p role="alert">{t("appPlugins.failed")}</p>}
			<iframe
				ref={frame}
				title={`${plugin.manifest.name}: ${surface.title}`}
				src={appPluginSurfaceUrl(plugin, surface)}
				sandbox="allow-scripts"
				referrerPolicy="no-referrer"
				allow="accelerometer 'none'; autoplay 'none'; camera 'none'; clipboard-read 'none'; clipboard-write 'none'; display-capture 'none'; encrypted-media 'none'; fullscreen 'none'; geolocation 'none'; gyroscope 'none'; hid 'none'; microphone 'none'; midi 'none'; payment 'none'; serial 'none'; usb 'none'; web-share 'none'; xr-spatial-tracking 'none'"
				className="h-full w-full border-0"
				onError={() => setFailed(true)}
				onLoad={() => {
					bridge.current?.dispose();
					if (
						!useAppPluginsStore
							.getState()
							.plugins.some(
								current =>
									current.enabled &&
									current.manifest.id === plugin.manifest.id &&
									current.revision === plugin.revision,
							)
					)
						return;
					const channel = new MessageChannel();
					bridge.current = createAppPluginBridge({
						port: channel.port1,
						plugin,
						api: window.omp.appPlugins,
						context,
						isCurrent: () =>
							useAppPluginsStore
								.getState()
								.plugins.some(
									current =>
										current.enabled &&
										current.manifest.id === plugin.manifest.id &&
										current.revision === plugin.revision,
								),
						open: surfaceId => openSurface(plugin.manifest.id, surfaceId),
						close: () => useAppPluginsStore.getState().close(),
					});
					frame.current?.contentWindow?.postMessage({ type: "wisa-plugin:connect" }, "*", [channel.port2]);
					bridge.current.updateContext();
				}}
			/>
		</div>
	);
}

export function AppPluginWorkspace({ children }: { children: ReactNode }) {
	const t = useT();
	const { manager, selection, plugins } = useAppPluginsStore();
	const plugin = plugins.find(plugin => plugin.enabled && plugin.manifest.id === selection?.pluginId);
	const surface = plugin?.manifest.contributes.find(surface => surface.id === selection?.surfaceId);
	const panel = surface?.kind === "panel";
	return (
		<div className="app-plugin-workspace flex h-full min-h-0 flex-1 overflow-hidden">
			<div
				className="min-h-0 min-w-0 flex-1 flex-col"
				style={{ display: manager || (surface && !panel) ? "none" : "flex" }}
			>
				{children}
			</div>
			{manager && (
				<div className="min-w-0 flex-1">
					<AppPluginManager />
				</div>
			)}
			{plugin && surface && (
				<section
					className={
						panel
							? "flex w-[380px] min-w-[260px] max-w-[50%] flex-col border-l border-[var(--omp-border)]"
							: "flex min-w-0 flex-1 flex-col"
					}
					aria-label={surface.title}
				>
					<header className="flex shrink-0 items-center justify-between gap-2 px-3 py-2">
						<h2 className="truncate text-sm font-medium">{surface.title}</h2>
						<button type="button" className={buttonClass} onClick={() => useAppPluginsStore.getState().close()}>
							{t("appPlugins.close")}
						</button>
					</header>
					<div className="min-h-0 flex-1">
						<PluginFrame
							key={`${plugin.manifest.id}:${plugin.revision}:${surface.id}`}
							plugin={plugin}
							surface={surface}
						/>
					</div>
				</section>
			)}
		</div>
	);
}

export function AppPluginSlot({ slot }: { slot: Slot }) {
	const plugins = useAppPluginsStore(state => state.plugins);
	return (
		<>
			{plugins
				.filter(plugin => plugin.enabled)
				.flatMap(plugin =>
					plugin.manifest.contributes.map(surface =>
						surface.kind === "component" && surface.slot === slot ? (
							<div
								key={`${plugin.manifest.id}:${plugin.revision}:${surface.id}`}
								className="app-plugin-slot shrink-0 overflow-hidden"
								style={{ height: surface.height }}
								data-plugin-slot={slot}
							>
								<PluginFrame plugin={plugin} surface={surface} />
							</div>
						) : null,
					),
				)}
		</>
	);
}
