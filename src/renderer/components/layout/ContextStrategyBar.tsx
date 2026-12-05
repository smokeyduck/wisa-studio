/**
 * Context row under the composer: what happens to history when the context
 * fills and where that happens (left), and how full it is now (right) — one
 * line, always visible. The model is named once, in the composer's picker.
 * Clicking the strategy opens its controls (strategy, threshold, retention).
 *
 * The strategy logic lives in `lib/context-strategy`; this file renders it and
 * writes the chosen settings to the current conversation.
 */

import { Check, ChevronRight, Layers } from "lucide-react";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LOCAL_MODEL_CONTEXT_WINDOW, LOCAL_MODEL_PROVIDER } from "../../../shared/local-models";
import { useCompactionConfig } from "../../hooks/use-compaction-config";
import { useOverlayPresence } from "../../hooks/use-overlay-presence";
import {
	ADAPTIVE_THRESHOLD_PERCENT,
	CONTEXT_SETTING_PATHS,
	compactionThreshold,
	detectStrategy,
	type ExpectedMethod,
	expectedMethod,
	hasCompactionThresholdOverride,
	type ModelProfile,
	modelProfile,
	SMALL_LOCAL_COMPACTION_PERCENT,
	STRATEGY_IDS,
	type StrategyId,
	strategyPatch,
} from "../../lib/context-strategy";
import { isDevOverlayEvent } from "../../lib/dev-overlay";
import { cx, formatTokens } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { onEscape } from "../../lib/keymap";
import { providerLabel } from "../../lib/provider-brand";
import { useModelStore } from "../../stores/model";
import { useSessionStore } from "../../stores/session";
import { useSettingsStore } from "../../stores/settings";
import { useUiStore } from "../../stores/ui";
import { LocalFastResponseSwitch } from "../common/LocalFastResponseSwitch";
import { ContextUsagePopover } from "./ContextUsagePopover";

const POPOVER_WIDTH = 400;
const EDGE = 12;
const THRESHOLD_CHOICES = [ADAPTIVE_THRESHOLD_PERCENT, SMALL_LOCAL_COMPACTION_PERCENT, 60, 40, 20];
const KEEP_RECENT_CHOICES = [20_000, 40_000, 80_000];

export function Segmented<T extends number>({
	label,
	value,
	options,
	format,
	onChange,
	disabled,
}: {
	label: string;
	value: T | undefined;
	options: readonly T[];
	format: (value: T) => string;
	onChange: (value: T) => void;
	disabled: boolean;
}) {
	// A value set outside the offered choices (edited in Settings) still shows, selected.
	const shown = value === undefined || options.includes(value) ? options : [...options, value];
	return (
		<div className="flex flex-wrap items-center justify-between gap-2">
			<span className="text-omp-sm text-(--omp-muted)">{label}</span>
			<div
				role="radiogroup"
				aria-label={label}
				className="flex flex-wrap rounded-md border border-(--omp-border-muted)"
			>
				{shown.map(option => (
					<button
						key={option}
						type="button"
						role="radio"
						aria-checked={option === value}
						disabled={disabled}
						onClick={() => option !== value && onChange(option)}
						className={cx(
							"omp-pressable h-6 px-2 text-omp-xs tabular-nums disabled:opacity-50",
							option === value
								? "bg-(--omp-selected-bg) font-medium text-(--omp-text)"
								: "text-(--omp-muted) hover:bg-(--omp-bg-tertiary)",
						)}
					>
						{format(option)}
					</button>
				))}
			</div>
		</div>
	);
}

function Switch({
	label,
	hint,
	checked,
	onChange,
	disabled,
}: {
	label: string;
	hint?: string;
	checked: boolean;
	onChange: (next: boolean) => void;
	disabled: boolean;
}) {
	return (
		<button
			type="button"
			role="switch"
			aria-checked={checked}
			disabled={disabled}
			onClick={() => onChange(!checked)}
			className="omp-pressable flex w-full items-start justify-between gap-3 rounded-md py-1 text-left disabled:opacity-50"
		>
			<span className="min-w-0">
				<span className="block text-omp-sm text-(--omp-text-secondary)">{label}</span>
				{hint && <span className="block text-omp-xs text-(--omp-dim)">{hint}</span>}
			</span>
			<span
				aria-hidden
				className={cx(
					"relative mt-0.5 h-4 w-7 shrink-0 rounded-full transition-colors",
					checked ? "bg-(--omp-switch-on)" : "bg-(--omp-switch-off)",
				)}
			>
				<span
					className={cx(
						"absolute top-0.5 h-3 w-3 rounded-full bg-white transition-[left]",
						checked ? "left-3.5" : "left-0.5",
					)}
				/>
			</span>
		</button>
	);
}

function Chip({ on, children }: { on: boolean; children: ReactNode }) {
	return (
		<span
			className={cx(
				"inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-omp-xxs",
				on
					? "border-[color-mix(in_srgb,var(--omp-success)_35%,transparent)] text-(--omp-success)"
					: "border-(--omp-border-muted) text-(--omp-dim)",
			)}
		>
			{on && <Check size={9} strokeWidth={3} />}
			{children}
		</span>
	);
}

function methodKey(method: ExpectedMethod | null): string {
	return method ?? "none";
}

export function ContextStrategyBar() {
	const t = useT();
	const model = useModelStore(state => state.model);
	const ready = useSessionStore(state => state.status) === "ready";
	const autoCompaction = useSettingsStore(state => state.autoCompaction);
	const openSettings = useUiStore(state => state.openSettings);
	const { config, saving, write } = useCompactionConfig();
	const [open, setOpen] = useState(false);
	const [pos, setPos] = useState<{ left: number; bottom: number; width: number; maxHeight: number } | null>(null);
	const triggerRef = useRef<HTMLButtonElement>(null);
	const popoverRef = useRef<HTMLDivElement>(null);
	const { mounted, closing } = useOverlayPresence(open, popoverRef, "popover");

	useLayoutEffect(() => {
		if (!open || !triggerRef.current) return;
		const rect = triggerRef.current.getBoundingClientRect();
		const viewportWidth = Number.isFinite(window.innerWidth) && window.innerWidth > 0 ? window.innerWidth : 1024;
		const viewportHeight = Number.isFinite(window.innerHeight) && window.innerHeight > 0 ? window.innerHeight : 768;
		const width = Math.min(POPOVER_WIDTH, viewportWidth - EDGE * 2);
		setPos({
			left: Math.max(EDGE, Math.min(rect.left, viewportWidth - width - EDGE)),
			bottom: viewportHeight - rect.top + 6,
			width,
			maxHeight: Math.max(0, Math.min(rect.top, viewportHeight) - EDGE - 6),
		});
	}, [open]);

	useEffect(() => {
		if (!open) return;
		const onDown = (event: PointerEvent) => {
			if (isDevOverlayEvent(event)) return;
			const target = event.target as Node;
			if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) return;
			setOpen(false);
		};
		const onKeyDown = (event: KeyboardEvent) => onEscape(event, () => setOpen(false));
		document.addEventListener("pointerdown", onDown);
		document.addEventListener("keydown", onKeyDown);
		return () => {
			document.removeEventListener("pointerdown", onDown);
			document.removeEventListener("keydown", onKeyDown);
		};
	}, [open]);

	// Reserve the row so the composer does not jump when the first read lands.
	if (!ready || !config || !model) return <div aria-hidden className="h-6" />;

	const profile: ModelProfile = modelProfile(model);
	const strategy = detectStrategy(config);
	const method = expectedMethod(config, profile);
	const threshold = compactionThreshold(config, profile);
	const thresholdOverridden = hasCompactionThresholdOverride(config, profile);
	const suggestLocalThreshold =
		autoCompaction &&
		model.provider === LOCAL_MODEL_PROVIDER &&
		!thresholdOverridden &&
		profile.windowTokens !== null &&
		profile.windowTokens <= LOCAL_MODEL_CONTEXT_WINDOW &&
		threshold !== null &&
		threshold < Math.floor((profile.windowTokens * SMALL_LOCAL_COMPACTION_PERCENT) / 100);
	const modelName = model.name ?? model.id;
	const methodName = t(`contextStrategy.method.${methodKey(method)}`);
	const atText = threshold !== null ? t("contextStrategy.at", { tokens: formatTokens(threshold) }) : null;

	const applyStrategy = async (id: StrategyId) => {
		if (strategy === id || (id === "preserve" && !profile.vision)) return;
		await write(strategyPatch(id));
	};

	return (
		<div className="omp-context-bar flex h-6 min-w-0 items-center justify-between gap-2 px-1">
			<button
				data-tour="compact"
				ref={triggerRef}
				type="button"
				aria-expanded={open}
				aria-haspopup="dialog"
				aria-label={t("contextStrategy.title")}
				onClick={() => setOpen(value => !value)}
				title={t("contextStrategy.title")}
				className="omp-pressable flex h-6 min-w-0 max-w-full items-center gap-1.5 rounded-md px-1.5 text-omp-xs text-(--omp-dim) hover:bg-(--omp-selected-bg) hover:text-(--omp-muted)"
			>
				<Layers aria-hidden size={12} className="shrink-0" />
				<span className="shrink-0 font-medium text-(--omp-muted)">{t(`contextStrategy.strategy.${strategy}`)}</span>
				{autoCompaction ? (
					<span className="omp-context-bar-detail flex min-w-0 items-center gap-1.5">
						<span aria-hidden>-</span>
						<span className="truncate">{methodName}</span>
						{atText && <span className="shrink-0 tabular-nums">{atText}</span>}
					</span>
				) : (
					<span className="omp-context-bar-detail flex items-center gap-1.5 text-(--omp-warning)">
						<span aria-hidden>-</span>
						{t("contextStrategy.off")}
					</span>
				)}
			</button>
			<ContextUsagePopover autoCompactAt={autoCompaction ? threshold : null} />

			{mounted &&
				pos &&
				createPortal(
					<div
						ref={popoverRef}
						role="dialog"
						aria-label={t("contextStrategy.title")}
						aria-hidden={closing || undefined}
						inert={closing}
						style={{ left: pos.left, bottom: pos.bottom, width: pos.width, maxHeight: pos.maxHeight }}
						className={cx(
							"fixed z-[100] overflow-y-auto overscroll-contain rounded-xl border border-(--omp-border) bg-(--omp-panel-bg) p-3 shadow-(--omp-shadow-md)",
							closing && "pointer-events-none",
						)}
					>
						<ModelSummary name={modelName} provider={model.provider} profile={profile} />

						<div role="radiogroup" aria-label={t("contextStrategy.strategyLabel")} className="mt-3 space-y-1">
							{STRATEGY_IDS.map(id => (
								<StrategyRow
									key={id}
									id={id}
									selected={strategy === id}
									disabled={saving || (id === "preserve" && !profile.vision)}
									onSelect={() => void applyStrategy(id)}
								/>
							))}
							{strategy === "custom" && (
								<div
									role="radio"
									aria-checked
									className="rounded-lg bg-(--omp-selected-bg) px-2.5 py-1.5 text-omp-sm font-medium text-(--omp-text)"
								>
									{t("contextStrategy.strategy.custom")}
									<span className="block text-omp-xs font-normal text-(--omp-dim)">
										{t("contextStrategy.strategy.custom.desc")}
									</span>
								</div>
							)}
						</div>

						{thresholdOverridden && (
							<p className="mt-2 text-omp-xs leading-snug text-(--omp-dim)">
								{t("contextStrategy.thresholdOverride")}
							</p>
						)}

						<div className="mt-3 space-y-2 border-t border-(--omp-border-muted) pt-3">
							<Segmented
								label={t("contextStrategy.compactAt")}
								value={config.thresholdPercent === 10 ? undefined : config.thresholdPercent}
								options={THRESHOLD_CHOICES}
								format={value =>
									value === ADAPTIVE_THRESHOLD_PERCENT
										? t("contextStrategy.auto")
										: value <= 0
											? t("contextStrategy.reserve")
											: `${value}%`
								}
								disabled={saving || thresholdOverridden}
								onChange={value => void write([{ path: CONTEXT_SETTING_PATHS.thresholdPercent, value }])}
							/>
							{suggestLocalThreshold && (
								<p className="text-omp-xs leading-snug text-(--omp-dim)">
									{t("contextStrategy.smallLocalHint", { percent: SMALL_LOCAL_COMPACTION_PERCENT })}
								</p>
							)}
							<Segmented
								label={t("contextStrategy.keepRecent")}
								value={config.keepRecentTokens}
								options={KEEP_RECENT_CHOICES}
								format={formatTokens}
								disabled={saving}
								onChange={value => void write([{ path: CONTEXT_SETTING_PATHS.keepRecentTokens, value }])}
							/>
							<Switch
								label={t("contextStrategy.autoCompact")}
								checked={autoCompaction}
								disabled={saving}
								onChange={value => void write([{ path: CONTEXT_SETTING_PATHS.enabled, value }])}
							/>
							<Switch
								label={t("contextStrategy.promotion")}
								hint={t("contextStrategy.promotionHint")}
								checked={config.promotion}
								disabled={saving}
								onChange={next => void write([{ path: CONTEXT_SETTING_PATHS.promotion, value: next }])}
							/>
							{model.provider === LOCAL_MODEL_PROVIDER && <LocalFastResponseSwitch id={model.id} />}
						</div>

						<div className="mt-3 flex items-center justify-between gap-3 border-t border-(--omp-border-muted) pt-2.5 text-omp-xs text-(--omp-dim)">
							<span>{t("contextStrategy.scope")}</span>
							<button
								type="button"
								onClick={() => {
									setOpen(false);
									openSettings("context");
								}}
								className="omp-pressable flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-1 text-(--omp-muted) hover:bg-(--omp-selected-bg) hover:text-(--omp-text)"
							>
								{t("contextStrategy.allSettings")}
								<ChevronRight size={12} />
							</button>
						</div>
					</div>,
					document.body,
				)}
		</div>
	);
}

function ModelSummary({ name, provider, profile }: { name: string; provider: string; profile: ModelProfile }) {
	const t = useT();
	return (
		<div>
			<div className="flex items-baseline justify-between gap-3">
				<span className="min-w-0 truncate text-omp-md font-semibold text-(--omp-text)">{name}</span>
				<span className="shrink-0 text-omp-xs font-semibold text-(--omp-muted)">{providerLabel(provider)}</span>
			</div>
			<div className="mt-1.5 flex flex-wrap items-center gap-1.5">
				<span className="text-omp-xs tabular-nums text-(--omp-muted)">
					{profile.windowTokens
						? t("contextStrategy.window", { size: formatTokens(profile.windowTokens) })
						: t("contextStrategy.windowUnknown")}
				</span>
				<span className="ml-auto flex items-center gap-1.5">
					<Chip on={profile.vision}>
						{t(profile.vision ? "contextStrategy.capability.vision" : "contextStrategy.capability.noVision")}
					</Chip>
					<Chip on={profile.nativeRemote}>
						{t(
							profile.nativeRemote ? "contextStrategy.capability.native" : "contextStrategy.capability.noNative",
						)}
					</Chip>
				</span>
			</div>
		</div>
	);
}

function StrategyRow({
	id,
	selected,
	disabled,
	onSelect,
}: {
	id: StrategyId;
	selected: boolean;
	disabled: boolean;
	onSelect: () => void;
}) {
	const t = useT();
	return (
		<button
			type="button"
			role="radio"
			aria-checked={selected}
			disabled={disabled}
			onClick={onSelect}
			className={cx(
				"omp-pressable flex w-full items-start gap-2 rounded-lg px-2.5 py-1.5 text-left disabled:opacity-60",
				selected ? "bg-(--omp-selected-bg)" : "hover:bg-(--omp-bg-tertiary)",
			)}
		>
			<span
				aria-hidden
				className={cx(
					"mt-1 flex size-3.5 shrink-0 items-center justify-center rounded-full border",
					selected ? "border-(--omp-accent)" : "border-(--omp-border-strong)",
				)}
			>
				{selected && <span className="size-1.5 rounded-full bg-(--omp-accent)" />}
			</span>
			<span className="min-w-0 flex-1">
				<span className="flex flex-wrap items-center gap-1.5">
					<span className="text-omp-sm font-medium text-(--omp-text)">{t(`contextStrategy.strategy.${id}`)}</span>
					{id === "balanced" && (
						<span className="rounded-full border border-(--omp-border-muted) px-1.5 text-omp-xxs text-(--omp-muted)">
							{t("contextStrategy.default")}
						</span>
					)}
					{id === "notes" && (
						<span className="rounded-full border border-(--omp-border-muted) px-1.5 text-omp-xxs text-(--omp-dim)">
							{t("contextStrategy.experimental")}
						</span>
					)}
				</span>
				<span className="block text-omp-xs leading-snug text-(--omp-dim)">
					{t(`contextStrategy.strategy.${id}.desc`)}
				</span>
			</span>
		</button>
	);
}
