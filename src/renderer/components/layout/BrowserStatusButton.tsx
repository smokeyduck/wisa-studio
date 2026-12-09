import { Globe2 } from "lucide-react";
import { useBrowserStatus } from "../../hooks/use-browser-status";
import { useT } from "../../lib/i18n";
import { toast } from "../../stores/toast";
import { useUiStore } from "../../stores/ui";
import { UPDATES_TAB_ID } from "../settings/settings-window-model";

export function BrowserStatusButton() {
	const t = useT();
	const { available, state, error, pending, command } = useBrowserStatus();
	const paused = state?.status === "paused";
	const busy = pending || state?.status === "installing" || state?.status === "starting";
	const disabled = !available || (!state && !error) || busy;
	const needsInstall = state?.installed === false;
	const label = t(paused ? "browser.resume" : needsInstall ? "browser.installSettings" : "browser.open");
	const detail = available ? error : t("browser.unavailable");
	const status = state ? t(`browser.status.${state.status}`) : t(detail ? "browser.status.error" : "browser.loading");
	const activate = async () => {
		if (disabled) return;
		if (!paused && needsInstall) {
			useUiStore.getState().openSettings(UPDATES_TAB_ID);
			return;
		}
		const message = await command(paused ? "resume" : "open");
		if (message) toast({ variant: "error", title: t("browser.title"), message });
	};
	return (
		<button
			type="button"
			aria-label={label}
			aria-busy={busy}
			title={[label, status, detail].filter(Boolean).join(" — ")}
			disabled={disabled}
			onClick={() => void activate()}
			className={`omp-titlebar-icon no-drag omp-pressable flex shrink-0 items-center justify-center gap-1.5 rounded-md px-1.5 text-omp-xs hover:bg-[var(--omp-selected-bg)] hover:text-[var(--omp-text)] disabled:opacity-60 ${paused ? "text-[var(--omp-accent)]" : "text-[var(--omp-muted)]"}`}
		>
			<Globe2 aria-hidden="true" size={17} />
			{paused && <span>{t("browser.resume")}</span>}
		</button>
	);
}
