/** Composer reasoning slider. Only the active model's verified selectors are offered. */

import { Activity, Brain, ChevronDown, Minus } from "lucide-react";
import { type CSSProperties, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { RpcThinkingLevelState, ThinkingLevel } from "../../../shared/rpc-types";
import { refreshModelState } from "../../hooks/session-hydration";
import { useOverlayPresence } from "../../hooks/use-overlay-presence";
import { isDevOverlayEvent, isDevOverlayTarget } from "../../lib/dev-overlay";
import { cx } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { isImeKeyEvent } from "../../lib/ime";
import { useTabRpc } from "../../lib/tab-rpc";
import { type ModelStore, useModelStore } from "../../stores/model";
import { useSessionStore } from "../../stores/session";
import { sessionRuntimeStore, useRuntimeTabId } from "../../stores/session-runtime-context";
import { useTabsStore } from "../../stores/tabs";
import { toast } from "../../stores/toast";

type ThinkingSelector = ThinkingLevel | "auto";

/** Levels that have a themed colour var (`--omp-thinking-*`). */
const THEMED_LEVELS: Record<string, true> = {
	off: true,
	minimal: true,
	low: true,
	medium: true,
	high: true,
	xhigh: true,
};

/** Paired branches of the reasoning diagram, revealed from the trunk outwards. */
const REASONING_BRANCHES = [
	{ left: "M128 44H20", right: "M160 44H268", x: 20, y: 44 },
	{ left: "M128 44H110L91 25H46", right: "M160 44H178L197 25H242", x: 46, y: 25 },
	{ left: "M128 44H102L81 66H34", right: "M160 44H186L207 66H254", x: 34, y: 66 },
	{ left: "M128 44H118L94 10H80", right: "M160 44H170L194 10H208", x: 80, y: 10 },
] as const;

export function ThinkingControl() {
	const t = useT();
	const rpc = useTabRpc();
	const tabId = useRuntimeTabId();
	const modelStore = sessionRuntimeStore<ModelStore>(tabId, "model");
	const thinkingLevel = useModelStore(s => s.thinkingLevel);
	const configured = useModelStore(s => s.thinkingConfigured);
	const options = useModelStore(s => s.availableThinkingSelectors);
	const modelDefault = useModelStore(s => s.model?.thinking?.defaultLevel);
	const [open, setOpen] = useState(false);
	const triggerRef = useRef<HTMLButtonElement>(null);
	const menuRef = useRef<HTMLDivElement>(null);
	const { mounted, closing } = useOverlayPresence(open, menuRef, "popover");
	const [pos, setPos] = useState<{ left: number; bottom: number } | null>(null);
	const rangeRef = useRef<HTMLInputElement>(null);
	const titleId = useId();
	const descriptionId = useId();
	const [draft, setDraft] = useState<ThinkingSelector>();
	const draftRef = useRef<ThinkingSelector | undefined>(undefined);
	const gestureRef = useRef<string | undefined>(undefined);
	const [pending, setPending] = useState(false);
	const pendingRef = useRef(false);

	const supportsThinking = options.length > 0;
	const selected =
		configured === "auto" && options.includes("auto")
			? configured
			: (thinkingLevel ?? (configured === "inherit" ? modelDefault : configured));
	const current = selected && options.includes(selected) ? selected : undefined;
	const label = current ? t(`input.thinking.name.${current}`) : t("input.thinking.label");
	const triggerTitle = current
		? t("input.thinking", { level: label })
		: supportsThinking
			? label
			: t("input.thinking.unsupported");

	// Opening the menu re-reads the model state: the ladder belongs to the model,
	// and a stale store (a switch whose event never arrived, a tab hydrated while
	// another model was active) would otherwise offer the previous model's levels
	// — or claim the model does not reason at all. The read is cheap and the
	// store keeps the last good value if it fails.
	useEffect(() => {
		if (!open) return;
		void refreshModelState(tabId ?? undefined);
	}, [open, tabId]);

	// Keep the glass panel within the viewport, including during resize/scroll.
	useLayoutEffect(() => {
		if (!open) return;
		const position = () => {
			const rect = triggerRef.current?.getBoundingClientRect();
			if (!rect) return;
			const width = Math.min(320, window.innerWidth - 24);
			setPos({
				left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)),
				bottom: Math.max(12, Math.min(window.innerHeight - rect.top + 8, window.innerHeight - 220)),
			});
		};
		position();
		window.addEventListener("resize", position);
		window.addEventListener("scroll", position, true);
		return () => {
			window.removeEventListener("resize", position);
			window.removeEventListener("scroll", position, true);
		};
	}, [open]);

	// Close on outside pointer press, and consume Escape: an open dropdown must
	// swallow the key (with focus restored to the trigger) instead of letting
	// the global handler abort a running turn.
	useEffect(() => {
		if (!open) return;
		const onDown = (event: PointerEvent) => {
			if (isDevOverlayEvent(event)) return;
			const target = event.target as Node;
			if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
			draftRef.current = undefined;
			gestureRef.current = undefined;
			setOpen(false);
		};
		const onKey = (event: KeyboardEvent) => {
			if (isDevOverlayEvent(event) || isImeKeyEvent(event)) return;
			if (event.key !== "Escape") return;
			event.preventDefault();
			event.stopImmediatePropagation();
			draftRef.current = undefined;
			gestureRef.current = undefined;
			setOpen(false);
			triggerRef.current?.focus();
		};
		document.addEventListener("pointerdown", onDown);
		document.addEventListener("keydown", onKey, true);
		return () => {
			document.removeEventListener("pointerdown", onDown);
			document.removeEventListener("keydown", onKey, true);
		};
	}, [open]);

	useEffect(() => {
		if (!open || pending) return;
		const frame = requestAnimationFrame(() => {
			(rangeRef.current && !rangeRef.current.disabled ? rangeRef.current : menuRef.current)?.focus();
		});
		return () => cancelAnimationFrame(frame);
	}, [open, pending]);

	const interactionContext = () => {
		const state = (modelStore ?? useModelStore).getState();
		return JSON.stringify([
			tabId ?? useTabsStore.getState().activeTabId,
			useSessionStore.getState().sessionId,
			state.model?.provider,
			state.model?.id,
			state.availableThinkingSelectors,
		]);
	};
	const beginGesture = () => {
		gestureRef.current ??= interactionContext();
	};
	const preview = draft && options.includes(draft) ? draft : (current ?? options[0]);
	const previewIndex = preview ? options.indexOf(preview) : 0;
	const fixedEfforts = options.filter(level => level !== "auto" && level !== "off");
	const currentEffort = current && current !== "auto" && current !== "off" ? fixedEfforts.indexOf(current) : -1;
	// Auto is a policy, not the strongest effort on the model's ladder.
	const previewStrength =
		preview === "off"
			? 0
			: preview === "auto"
				? 0.5
				: (fixedEfforts.indexOf(preview) + 1) / Math.max(1, fixedEfforts.length);
	const previewColor = preview && THEMED_LEVELS[preview] ? `var(--omp-thinking-${preview})` : "var(--omp-accent)";
	const commit = () => {
		const level = draftRef.current;
		const context = gestureRef.current;
		draftRef.current = undefined;
		gestureRef.current = undefined;
		if (context !== interactionContext()) {
			setDraft(undefined);
			return;
		}
		if (level && level !== current) select(level);
	};

	const select = (level: ThinkingSelector) => {
		const targetStore = modelStore ?? useModelStore;
		const { model, availableThinkingSelectors } = targetStore.getState();
		if (pendingRef.current || !availableThinkingSelectors.includes(level)) return;
		pendingRef.current = true;
		setPending(true);
		const fallbackTabId = useTabsStore.getState().activeTabId;
		const fallbackSessionId = useSessionStore.getState().sessionId;
		void rpc
			.setThinkingLevel(level)
			.then(res => {
				if (!res.success) {
					toast({ variant: "error", title: t("input.thinking.failed"), message: res.error });
					return;
				}
				// The receipt is authoritative after model support / session-ceiling
				// clamps. Apply it directly so a missed/batched event cannot leave the
				// selector visually stuck on its previous value.
				const state = res.data as RpcThinkingLevelState | undefined;
				if (!state) return;
				if (
					!modelStore &&
					(useTabsStore.getState().activeTabId !== fallbackTabId ||
						useSessionStore.getState().sessionId !== fallbackSessionId)
				)
					return;
				const currentModel = targetStore.getState().model;
				if (currentModel?.provider !== model?.provider || currentModel?.id !== model?.id) return;
				targetStore.setState({
					thinkingLevel: state.thinkingLevel,
					thinkingConfigured: state.thinkingConfigured,
				});
			})
			.catch(error => {
				toast({ variant: "error", title: t("input.thinking.failed"), message: String(error) });
			})
			.finally(() => {
				pendingRef.current = false;
				setPending(false);
				setDraft(undefined);
			});
	};

	return (
		<>
			<button
				data-tour="thinking"
				ref={triggerRef}
				type="button"
				aria-expanded={open}
				aria-haspopup="dialog"
				onClick={() => {
					setDraft(undefined);
					draftRef.current = undefined;
					gestureRef.current = undefined;
					setOpen(value => !value);
				}}
				aria-label={current ? triggerTitle : label}
				title={triggerTitle}
				className="omp-run-indicator omp-pressable rounded-md"
			>
				{current === "auto" ? (
					<Activity aria-hidden size={16} strokeWidth={1.75} className="shrink-0" />
				) : current && fixedEfforts.length > 0 ? (
					<svg
						width="18"
						height="12"
						viewBox="0 0 24 16"
						fill="none"
						className="omp-effort-meter shrink-0"
						aria-hidden="true"
					>
						<path d="M2 15h20" />
						{fixedEfforts.map((level, index) => {
							const x = 2 + (20 * (index + 0.5)) / fixedEfforts.length;
							return (
								<line
									key={level}
									x1={x}
									x2={x}
									y1={11 - (9 * (index + 1)) / fixedEfforts.length}
									y2={11}
									data-filled={index <= currentEffort}
								/>
							);
						})}
					</svg>
				) : (
					<Minus aria-hidden size={16} strokeWidth={1.75} className="shrink-0" />
				)}
				<span className="min-w-0 truncate">{label}</span>
				<ChevronDown aria-hidden size={13} className="shrink-0 text-(--omp-dim)" />
			</button>

			{mounted && pos
				? createPortal(
						<div
							ref={menuRef}
							style={
								{
									left: pos.left,
									bottom: pos.bottom,
									width: "min(320px, calc(100vw - 24px))",
									maxHeight: `calc(100vh - ${pos.bottom + 12}px)`,
									"--thinking-color": previewColor,
									"--thinking-fill": `${(previewIndex / Math.max(1, options.length - 1)) * 100}%`,
									"--thinking-strength": previewStrength,
									"--thinking-tempo": `${5 - previewStrength * 2.5}s`,
								} as CSSProperties
							}
							aria-hidden={closing || undefined}
							role="dialog"
							aria-labelledby={titleId}
							tabIndex={-1}
							onBlur={event => {
								if (isDevOverlayTarget(event.relatedTarget)) return;
								if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
									commit();
									setOpen(false);
								}
							}}
							inert={closing}
							className={cx(
								"omp-thinking-slider-panel fixed z-[100] overflow-auto rounded-2xl border border-[var(--omp-border)] bg-[var(--omp-panel-bg)] p-4 shadow-[var(--omp-shadow-md)] outline-none",
								closing && "pointer-events-none",
							)}
						>
							<div
								id={titleId}
								className="mb-3 flex items-center gap-2 text-omp-sm font-medium text-[var(--omp-muted)]"
							>
								<Brain size={14} />
								{t("input.thinking.label")}
							</div>
							{preview ? (
								<>
									<div className="flex items-baseline justify-between gap-3">
										<span className="font-mono text-omp-xl font-semibold" style={{ color: previewColor }}>
											{t(`input.thinking.name.${preview}`)}
										</span>
										<span aria-hidden="true" className="font-mono text-omp-xs text-[var(--omp-dim)]">
											{previewIndex + 1} / {options.length}
										</span>
									</div>
									<p
										id={descriptionId}
										className="mt-1 min-h-10 text-omp-sm leading-snug text-[var(--omp-muted)]"
									>
										{t(`input.thinking.level.${preview}`)}
									</p>
									<div className="omp-thinking-neural" data-mode={preview} aria-hidden="true">
										<svg viewBox="0 0 288 88" fill="none" role="presentation">
											{REASONING_BRANCHES.map((branch, index) => (
												<g
													key={branch.left}
													className="omp-thinking-branch"
													data-active={previewStrength > index / REASONING_BRANCHES.length}
												>
													<path d={branch.left} />
													<path d={branch.right} />
													{[branch.left, branch.right].map(path => (
														<path
															key={path}
															d={path}
															pathLength={1}
															className="omp-thinking-signal"
															style={{ animationDelay: `${index * -0.65}s` }}
														/>
													))}
													<circle cx={branch.x} cy={branch.y} r={2.5} />
													<circle cx={288 - branch.x} cy={branch.y} r={2.5} />
												</g>
											))}
										</svg>
										<div className="omp-thinking-core">
											<Brain size={24} strokeWidth={1.4} />
										</div>
									</div>
									<div className="omp-thinking-instrument">
										<input
											ref={rangeRef}
											type="range"
											min={0}
											max={Math.max(0, options.length - 1)}
											step={1}
											value={previewIndex}
											disabled={pending || options.length === 1}
											aria-label={t("input.thinking.label")}
											aria-valuetext={t(`input.thinking.name.${preview}`)}
											aria-describedby={descriptionId}
											className="omp-thinking-range block w-full disabled:cursor-default disabled:opacity-50"
											onPointerDown={event => {
												beginGesture();
												event.currentTarget.setPointerCapture(event.pointerId);
											}}
											onInput={event => {
												beginGesture();
												const level = options[Number(event.currentTarget.value)];
												draftRef.current = level;
												setDraft(level);
											}}
											onPointerUp={commit}
											onPointerCancel={() => {
												draftRef.current = undefined;
												gestureRef.current = undefined;
												setDraft(undefined);
											}}
											onKeyDown={event => {
												if (isImeKeyEvent(event)) return;
												if (
													[
														"ArrowLeft",
														"ArrowRight",
														"ArrowUp",
														"ArrowDown",
														"Home",
														"End",
														"PageUp",
														"PageDown",
													].includes(event.key)
												)
													beginGesture();
												if (event.key === "Enter") {
													event.preventDefault();
													commit();
												}
											}}
											onKeyUp={event => {
												if (isImeKeyEvent(event)) return;
												if (
													[
														"ArrowLeft",
														"ArrowRight",
														"ArrowUp",
														"ArrowDown",
														"Home",
														"End",
														"PageUp",
														"PageDown",
													].includes(event.key)
												)
													commit();
											}}
										/>
										<div className="omp-thinking-ticks" aria-hidden="true">
											{options.map((level, index) => (
												<span key={level} data-active={index <= previewIndex} />
											))}
										</div>
									</div>
									<div
										aria-hidden="true"
										className="flex justify-between gap-2 text-omp-xs text-[var(--omp-dim)]"
									>
										<span>{t(`input.thinking.name.${options[0]}`)}</span>
										{options.length > 1 && (
											<span className="text-right">
												{t(`input.thinking.name.${options[options.length - 1]}`)}
											</span>
										)}
									</div>
								</>
							) : (
								<p className="text-omp-md text-[var(--omp-muted)]">{t("input.thinking.unsupported")}</p>
							)}
						</div>,
						document.body,
					)
				: null}
		</>
	);
}
