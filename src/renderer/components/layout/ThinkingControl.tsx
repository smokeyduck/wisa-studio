/** Composer reasoning slider. Only the active model's verified selectors are offered. */

import { ChevronDown } from "lucide-react";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { RpcThinkingLevelState, ThinkingLevel } from "../../../shared/rpc-types";
import { refreshModelState } from "../../hooks/session-hydration";
import { useOverlayPresence } from "../../hooks/use-overlay-presence";
import { isDevOverlayEvent, isDevOverlayTarget } from "../../lib/dev-overlay";
import { cx } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { isImeKeyEvent } from "../../lib/ime";
import { shortcutTitle } from "../../lib/keymap";
import { useTabRpc } from "../../lib/tab-rpc";
import { type ModelStore, useModelStore } from "../../stores/model";
import { useSessionStore } from "../../stores/session";
import { sessionRuntimeStore, useRuntimeTabId } from "../../stores/session-runtime-context";
import { useTabsStore } from "../../stores/tabs";
import { toast } from "../../stores/toast";
import { useEffectiveKeymapOverrides } from "../../stores/ui";
import { LiquidGlassLayer } from "../common/LiquidGlassLayer";
import { useComposerMenuPosition } from "./use-composer-menu-position";

type ThinkingSelector = ThinkingLevel | "auto";

const RANGE_KEYS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"];

export function ThinkingControl() {
	const t = useT();
	const shortcuts = useEffectiveKeymapOverrides();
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
	const menuStyle = useComposerMenuPosition(open, triggerRef, menuRef, 240);
	const rangeRef = useRef<HTMLInputElement>(null);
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

	const canAdjust = options.length > 1;
	const positioned = menuStyle.top !== undefined;
	useEffect(() => {
		if (!open || !positioned || pending) return;
		const frame = requestAnimationFrame(() => {
			(canAdjust ? rangeRef.current : menuRef.current)?.focus({ preventScroll: true });
		});
		return () => cancelAnimationFrame(frame);
	}, [open, positioned, pending, canAdjust]);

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
	const previewLabel = preview ? t(`input.thinking.name.${preview}`) : undefined;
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
				title={supportsThinking ? shortcutTitle(triggerTitle, "thinking.cycle", shortcuts) : triggerTitle}
				className="omp-run-indicator omp-pressable rounded-md"
			>
				<span className="min-w-0 truncate">{label}</span>
				<ChevronDown aria-hidden size={13} className="shrink-0 text-(--omp-dim)" />
			</button>

			{mounted
				? createPortal(
						<div
							ref={menuRef}
							style={menuStyle}
							aria-hidden={closing || undefined}
							role="dialog"
							aria-label={t("input.thinking.label")}
							tabIndex={-1}
							onBlur={event => {
								const next = event.relatedTarget;
								if (isDevOverlayTarget(next)) return;
								if (next && !event.currentTarget.contains(next) && !triggerRef.current?.contains(next)) {
									commit();
									setOpen(false);
								}
							}}
							inert={closing}
							className={cx(
								"omp-thinking-slider-panel fixed z-[100] overflow-auto rounded-2xl border border-(--omp-border) bg-(--omp-panel-bg) px-3 pt-2 pb-1 shadow-(--omp-shadow-md) outline-none",
								closing && "pointer-events-none",
							)}
						>
							<LiquidGlassLayer floating />
							{preview ? (
								<div
									className="omp-thinking-instrument"
									style={
										{
											"--thinking-progress": previewIndex / Math.max(1, options.length - 1),
										} as CSSProperties
									}
								>
									<span className="omp-thinking-range-label" aria-hidden="true">
										{previewLabel}
									</span>
									<input
										ref={rangeRef}
										type="range"
										min={0}
										max={Math.max(0, options.length - 1)}
										step={1}
										value={previewIndex}
										disabled={pending || !canAdjust}
										aria-label={t("input.thinking.label")}
										aria-valuetext={previewLabel}
										className="omp-thinking-range"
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
											if (RANGE_KEYS.includes(event.key)) beginGesture();
											if (event.key === "Enter") {
												event.preventDefault();
												commit();
											}
										}}
										onKeyUp={event => {
											if (!isImeKeyEvent(event) && RANGE_KEYS.includes(event.key)) commit();
										}}
									/>
								</div>
							) : (
								<p className="px-1 text-omp-md text-(--omp-muted)">{t("input.thinking.unsupported")}</p>
							)}
						</div>,
						document.body,
					)
				: null}
		</>
	);
}
