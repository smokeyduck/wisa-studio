import { ExternalLink, Puzzle, X } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useId, useRef, useState } from "react";
import type { AppPluginDraft, AppPluginDraftSnapshot } from "../../../shared/app-plugin-authoring";
import type { AppPluginContext } from "../../../shared/app-plugin-sdk";
import {
	type AppPluginCommunityEntry,
	type AppPluginManifest,
	type AppPluginSurface,
	appPluginSurfaceUrl,
	type InstalledAppPlugin,
	type AppPluginSlot as Slot,
} from "../../../shared/app-plugins";
import { useLang, useT } from "../../lib/i18n";
import { subscribeAppPlugins, useAppPluginsStore } from "../../stores/app-plugins";
import { useTabsStore } from "../../stores/tabs";
import { toast } from "../../stores/toast";
import { activeWorkspacePage, useUiStore } from "../../stores/ui";
import { Button } from "../common/Button";
import { CatalogCard } from "../common/CatalogCard";
import { Tabs } from "../common/Tabs";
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

function AppPluginDetails({
	id,
	manifest,
	githubUrl,
	children,
	open,
	onClose,
}: {
	id: string;
	manifest: AppPluginManifest;
	githubUrl?: string;
	children: ReactNode;
	open?: (surfaceId: string) => void;
	onClose: () => void;
}) {
	const t = useT();
	const heading = useRef<HTMLHeadingElement>(null);
	const closeLabel = t("appPlugins.closeDetails");
	useEffect(() => heading.current?.focus({ preventScroll: true }), []);
	return (
		<aside
			id={id}
			aria-labelledby={`${id}-title`}
			className="flex w-[min(48%,24rem)] min-w-0 shrink-0 flex-col border-s border-(--omp-border-muted) bg-(--omp-bg-primary)"
			onKeyDown={event => {
				if (event.key !== "Escape" || event.defaultPrevented) return;
				event.preventDefault();
				event.stopPropagation();
				onClose();
			}}
		>
			<header className="flex shrink-0 items-start justify-between gap-2 border-b border-(--omp-border-muted) px-4 py-3">
				<h2
					id={`${id}-title`}
					ref={heading}
					tabIndex={-1}
					className="min-w-0 break-words pt-1 text-base font-semibold"
				>
					{manifest.name}
				</h2>
				<button
					type="button"
					aria-label={closeLabel}
					title={closeLabel}
					className="grid size-8 shrink-0 place-items-center rounded-lg text-(--omp-text) hover:bg-(--omp-selected-bg) focus-visible:outline-2 focus-visible:outline-(--omp-accent)"
					onClick={onClose}
				>
					<X aria-hidden="true" size={16} />
				</button>
			</header>
			<div className="min-h-0 flex-1 overflow-auto overscroll-contain p-4">
				<p className="break-words text-sm text-(--omp-text-secondary)">{manifest.description}</p>
				<div className="mt-4 flex flex-wrap items-center gap-2">
					{children}
					{githubUrl && (
						<Button
							icon={<ExternalLink aria-hidden="true" size={14} />}
							onClick={() =>
								void window.omp.system
									.openExternal(githubUrl)
									.catch(error =>
										toast({ variant: "error", title: t("appPlugins.failed"), message: String(error) }),
									)
							}
						>
							{t("appPlugins.viewGitHub")}
						</Button>
					)}
				</div>
				<dl className="my-4 grid gap-3 text-sm">
					<div>
						<dt className="text-xs text-(--omp-text-secondary)">{t("appPlugins.version")}</dt>
						<dd className="break-words">
							{manifest.version} · {manifest.id}
						</dd>
					</div>
					{manifest.author && (
						<div>
							<dt className="text-xs text-(--omp-text-secondary)">{t("appPlugins.author")}</dt>
							<dd className="break-words">{manifest.author}</dd>
						</div>
					)}
					<div>
						<dt className="text-xs text-(--omp-text-secondary)">{t("appPlugins.permissions")}</dt>
						<dd className="break-all">
							{manifest.permissions?.network?.length ? (
								<ul>
									{manifest.permissions.network.map(origin => (
										<li key={origin}>
											<code>{origin}</code>
										</li>
									))}
								</ul>
							) : (
								t("appPlugins.networkNone")
							)}
						</dd>
					</div>
				</dl>
				<p className="text-xs text-(--omp-text-secondary)">{t("appPlugins.storageWarning")}</p>
				<h3 className="mt-4 text-sm font-medium">{t("appPlugins.surfaces")}</h3>
				<ul className="mt-2 grid gap-2">
					{manifest.contributes.map(surface => (
						<li key={surface.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
							<span className="min-w-0 break-words">
								{surface.title}{" "}
								<code className="text-xs text-(--omp-text-secondary)">
									{surface.kind}
									{surface.kind === "component" ? ` · ${surface.slot}` : ""}
								</code>
							</span>
							{open && surface.kind !== "component" && (
								<Button size="sm" onClick={() => open(surface.id)}>
									{t("appPlugins.open")}
								</Button>
							)}
						</li>
					))}
				</ul>
			</div>
		</aside>
	);
}

function AppPluginManager() {
	const t = useT();
	const { plugins, loading, error, run, managerTabId } = useAppPluginsStore();
	const [tab, setTab] = useState<"installed" | "community">("installed");
	const [selectedId, setSelectedId] = useState<string | null>(null);
	const [community, setCommunity] = useState<AppPluginCommunityEntry[] | null>(null);
	const [communityError, setCommunityError] = useState<string | null>(null);
	const [showGitHub, setShowGitHub] = useState(false);
	const githubUrl = useRef<HTMLInputElement>(null);
	const detailsId = useId();
	const detailsTrigger = useRef<HTMLButtonElement>(null);
	useEffect(() => {
		if (showGitHub) githubUrl.current?.focus();
	}, [showGitHub]);
	useEffect(() => {
		let current = true;
		void window.omp.appPlugins.listCommunity().then(
			entries => {
				if (current) setCommunity(entries);
			},
			cause => {
				if (current) setCommunityError(String(cause));
			},
		);
		return () => {
			current = false;
		};
	}, []);
	const installed = plugins.find(plugin => plugin.manifest.id === selectedId);
	const communityEntry = community?.find(item => item.manifest.id === selectedId);
	const selected = tab === "community" ? communityEntry?.manifest : installed?.manifest;
	const install = (id: string) => void run(() => window.omp.appPlugins.installCommunity(id));
	const installedLabel = t("skills.tab.installed");
	const communityLabel = t("skills.tab.community");
	const installLabel = t("marketplace.install");
	const catalog = tab === "community" ? (community ?? []) : plugins;
	function closeDetails() {
		setSelectedId(null);
		detailsTrigger.current?.focus({ preventScroll: true });
		detailsTrigger.current = null;
	}
	function changeTab(id: string) {
		if (id === tab || (id !== "installed" && id !== "community")) return;
		setTab(id);
		setSelectedId(null);
		detailsTrigger.current = null;
	}
	return (
		<section className="app-plugin-manager flex h-full min-h-0 overflow-hidden" aria-label={t("appPlugins.title")}>
			<div className="min-w-0 flex-1 overflow-auto p-4 sm:p-6">
				<header className="mb-4 flex flex-wrap items-start justify-between gap-3">
					<div>
						<h1 className="text-xl font-semibold">{t("appPlugins.title")}</h1>
						<p className="mt-2 text-sm text-[var(--omp-text-secondary)]">{t("appPlugins.description")}</p>
					</div>
					<button type="button" className={buttonClass} onClick={() => useAppPluginsStore.getState().close()}>
						{t("appPlugins.close")}
					</button>
				</header>
				<Tabs
					activeId={tab}
					ariaLabel={t("appPlugins.title")}
					className="mb-4"
					onChange={changeTab}
					tabs={[
						{ id: "installed", label: installedLabel, badge: plugins.length },
						{ id: "community", label: communityLabel, badge: community?.length },
					]}
				/>
				<div className="mb-4 flex flex-wrap gap-2">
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
						aria-expanded={showGitHub}
						aria-controls="app-plugin-github-import"
						onClick={() => setShowGitHub(open => !open)}
					>
						{t("appPlugins.importGitHub")}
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
				{showGitHub && (
					<form
						id="app-plugin-github-import"
						className="mb-4 rounded-xl border border-(--omp-border) p-4"
						onSubmit={event => {
							event.preventDefault();
							const url = githubUrl.current?.value.trim();
							if (url) void run(() => window.omp.appPlugins.importGitHub(url));
						}}
					>
						<label htmlFor="app-plugin-github-url" className="text-sm font-medium">
							{t("appPlugins.githubUrl")}
						</label>
						<div className="mt-2 flex flex-wrap items-center gap-2">
							<input
								id="app-plugin-github-url"
								ref={githubUrl}
								type="url"
								required
								disabled={loading}
								maxLength={2048}
								spellCheck={false}
								placeholder="https://github.com/owner/repo"
								aria-describedby="app-plugin-github-hint"
								className="min-w-0 flex-[1_1_15rem] rounded-lg border border-(--omp-input-border) bg-(--omp-input-bg) px-3 py-2 text-sm focus:border-(--omp-input-focus-border) focus:outline-none"
							/>
							<button type="submit" className={buttonClass} disabled={loading}>
								{t("appPlugins.githubReview")}
							</button>
						</div>
						<p id="app-plugin-github-hint" className="mt-2 text-xs text-(--omp-text-secondary)">
							{t("appPlugins.githubHint")}
						</p>
					</form>
				)}
				{loading && <p role="status">{t("appPlugins.loading")}</p>}
				{error && (
					<p role="alert" className="mb-4 text-[var(--omp-error)]">
						{t("appPlugins.failed")}: {error}
					</p>
				)}
				{tab === "community" && communityError && (
					<p role="alert" className="text-sm text-(--omp-error)">
						{t("appPlugins.failed")}: {communityError}
					</p>
				)}
				{tab === "community" && !community && !communityError && <p role="status">{t("appPlugins.loading")}</p>}
				{tab === "installed" && !loading && plugins.length === 0 && (
					<div className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-(--omp-border) p-4 text-sm">
						<p className="text-(--omp-text-secondary)">{t("appPlugins.empty")}</p>
						<Button size="sm" onClick={() => changeTab("community")}>
							{communityLabel}
						</Button>
					</div>
				)}
				{catalog.length > 0 && (
					<div className="mb-5 grid grid-cols-[repeat(auto-fill,minmax(min(14rem,100%),14rem))] gap-4">
						{catalog.map(({ manifest }) => {
							const item = plugins.find(plugin => plugin.manifest.id === manifest.id);
							return (
								<div key={manifest.id} className="min-w-0">
									<CatalogCard
										square
										title={manifest.name}
										byline={manifest.author}
										description={manifest.description}
										metadata={<span className="font-mono tabular-nums">{manifest.version}</span>}
										logo={
											<span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-(--omp-accent-soft) text-(--omp-accent)">
												<Puzzle aria-hidden="true" size={18} />
											</span>
										}
										openLabel={t("appPlugins.openDetails", { name: manifest.name })}
										detailsPanel={{ id: detailsId, expanded: selected?.id === manifest.id }}
										onOpen={trigger => {
											if (selected?.id === manifest.id) {
												closeDetails();
											} else {
												detailsTrigger.current = trigger;
												setSelectedId(manifest.id);
											}
										}}
										install={
											item
												? tab === "installed"
													? {
															unavailable: true,
															label: t(
																item.enabled ? "appPlugins.statusEnabled" : "appPlugins.statusDisabled",
															),
														}
													: { installed: true, label: installedLabel }
												: {
														installed: false,
														label: installLabel,
														disabled: loading,
														onClick: () => install(manifest.id),
													}
										}
									/>
								</div>
							);
						})}
					</div>
				)}
				{tab === "installed" && managerTabId && <AppPluginDrafts key={managerTabId} tabId={managerTabId} />}
			</div>
			{selected && (
				<AppPluginDetails
					key={`${tab}:${selected.id}`}
					id={detailsId}
					onClose={closeDetails}
					manifest={selected}
					githubUrl={tab === "community" ? communityEntry?.githubUrl : undefined}
					open={
						tab === "installed" && installed?.enabled && !loading ? id => openSurface(selected.id, id) : undefined
					}
				>
					{tab === "community" ? (
						installed ? (
							<Button onClick={() => setTab("installed")}>{installedLabel}</Button>
						) : (
							<Button variant="primary" disabled={loading} onClick={() => install(selected.id)}>
								{installLabel}
							</Button>
						)
					) : (
						installed && (
							<>
								<Button
									disabled={loading}
									onClick={() =>
										void run(() => window.omp.appPlugins.setEnabled(selected.id, !installed.enabled))
									}
								>
									{t(installed.enabled ? "appPlugins.disable" : "appPlugins.enable")}
								</Button>
								<Button
									disabled={loading}
									variant="ghost"
									onClick={() => void run(() => window.omp.appPlugins.remove(selected.id))}
								>
									{t("appPlugins.remove")}
								</Button>
							</>
						)
					)}
				</AppPluginDetails>
			)}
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
