/**
 * Composer approval-mode indicator and switch. The current policy is visible
 * before opening the menu. Switches apply at runtime via the shared settings
 * store (`setApprovalMode` → `set_setting("tools.approvalMode", …)`), which the
 * agent reads fresh on every approval decision — applies immediately, no
 * sidecar restart. The dropdown renders in a portal so the composer's
 * overflow-hidden never clips it.
 */

import { Check, ChevronDown, FilePenLine, LockKeyholeOpen, ShieldCheck, ShieldQuestion } from "lucide-react";
import { type KeyboardEvent as ReactKeyboardEvent, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useOverlayPresence } from "../../hooks/use-overlay-presence";
import { isDevOverlayEvent } from "../../lib/dev-overlay";
import { cx } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { isImeKeyEvent } from "../../lib/ime";
import { type ApprovalMode, useSettingsStore } from "../../stores/settings";
import { ConfirmDialog } from "../common";
import { useComposerMenuPosition } from "./use-composer-menu-position";

const MODES: ApprovalMode[] = ["yolo", "write", "always-ask", "always-ask-cached"];
const ICONS = {
	yolo: LockKeyholeOpen,
	write: FilePenLine,
	"always-ask": ShieldQuestion,
	"always-ask-cached": ShieldCheck,
} satisfies Record<ApprovalMode, typeof LockKeyholeOpen>;

export function ApprovalControl() {
	const t = useT();
	const mode = useSettingsStore(s => s.approvalMode);
	const setApprovalMode = useSettingsStore(s => s.setApprovalMode);
	const [open, setOpen] = useState(false);
	const [pendingYolo, setPendingYolo] = useState(false);
	const triggerRef = useRef<HTMLButtonElement>(null);
	const menuRef = useRef<HTMLDivElement>(null);
	const { mounted, closing } = useOverlayPresence(open, menuRef, "popover");
	const menuStyle = useComposerMenuPosition(open, triggerRef, menuRef, 248);
	const label = t(`input.approval.${mode}`);
	const title = t("input.approval.title", { mode: label });
	const Icon = ICONS[mode];

	// Close on outside pointer press, and consume Escape (focus restored to
	// the trigger) so it cannot fall through to the global abort handler.
	useEffect(() => {
		if (!open) return;
		const onDown = (event: PointerEvent) => {
			if (isDevOverlayEvent(event)) return;
			const target = event.target as Node;
			if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
			setOpen(false);
		};
		const onKey = (event: KeyboardEvent) => {
			if (isImeKeyEvent(event)) return;
			if (event.key !== "Escape") return;
			event.preventDefault();
			event.stopImmediatePropagation();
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
		if (!open) return;
		requestAnimationFrame(() => {
			menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitemradio"][aria-checked="true"]')?.focus();
		});
	}, [open]);

	const moveMenuFocus = (event: ReactKeyboardEvent<HTMLDivElement>) => {
		if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
		const items = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? []);
		if (items.length === 0) return;
		event.preventDefault();
		const current = items.indexOf(document.activeElement as HTMLButtonElement);
		const next =
			event.key === "Home"
				? 0
				: event.key === "End"
					? items.length - 1
					: (current + (event.key === "ArrowUp" ? -1 : 1) + items.length) % items.length;
		items[next]?.focus();
	};

	return (
		<>
			<button
				data-tour="approvals"
				ref={triggerRef}
				type="button"
				aria-expanded={open}
				aria-haspopup="menu"
				onClick={() => setOpen(value => !value)}
				aria-label={title}
				title={title}
				className="omp-run-indicator omp-pressable rounded-full"
				data-warning={mode === "yolo" || undefined}
			>
				<Icon aria-hidden size={16} strokeWidth={1.75} className="shrink-0" />
				<span className="min-w-0 truncate">{label}</span>
				<ChevronDown aria-hidden size={13} className="shrink-0 text-(--omp-dim)" />
			</button>

			<ConfirmDialog
				confirmLabel={t("input.approval.yoloConfirmAction")}
				message={t("input.approval.yoloConfirmBody")}
				onCancel={() => setPendingYolo(false)}
				onConfirm={() => {
					setPendingYolo(false);
					void setApprovalMode("yolo");
				}}
				open={pendingYolo}
				title={t("input.approval.yoloConfirmTitle")}
				warning={t("input.approval.yoloConfirmWarning")}
			/>

			{mounted
				? createPortal(
						<div
							ref={menuRef}
							style={menuStyle}
							aria-hidden={closing || undefined}
							role="menu"
							onKeyDown={moveMenuFocus}
							inert={closing}
							className={cx(
								"fixed z-[100] overflow-y-auto rounded-xl border border-[var(--omp-border)] bg-[var(--omp-panel-bg)] p-1 shadow-[var(--omp-shadow-md)]",
								closing && "pointer-events-none",
							)}
						>
							{MODES.map(option => {
								const active = option === mode;
								return (
									<button
										key={option}
										type="button"
										role="menuitemradio"
										aria-checked={active}
										onClick={() => {
											setOpen(false);
											// Dropping to a stricter mode is safe at any time; opening
											// full access removes every remaining prompt for a session that
											// may be mid-run, so it asks first.
											if (option === "yolo" && mode !== "yolo") setPendingYolo(true);
											else void setApprovalMode(option);
										}}
										className="omp-pressable flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-[var(--omp-selected-bg)]"
									>
										<span className="mt-0.5 w-4 shrink-0 text-[var(--omp-accent)]">
											{active ? <Check size={14} /> : null}
										</span>
										<span className="min-w-0 flex-1">
											<span
												className={cx(
													"block text-omp-md font-medium",
													active ? "text-[var(--omp-text)]" : "text-[var(--omp-muted)]",
												)}
											>
												{t(`input.approval.${option}`)}
											</span>
											<span className="block text-omp-sm leading-snug text-[var(--omp-dim)]">
												{t(`input.approval.${option}.desc`)}
											</span>
										</span>
									</button>
								);
							})}
						</div>,
						document.body,
					)
				: null}
		</>
	);
}
