import { Zap } from "lucide-react";
import { cx } from "../../lib/format";
import { useT } from "../../lib/i18n";
import {
	toggleLocalFastResponse,
	useLocalFastResponse,
	useLocalFastResponsePending,
} from "../../stores/local-fast-response";
import { Spinner } from "./Spinner";
import { SwitchTrack } from "./SwitchTrack";

export function LocalFastResponseSwitch({
	id,
	compactLabel,
	onFocus,
	onBlur,
}: {
	id: string;
	compactLabel?: string;
	onFocus?: () => void;
	onBlur?: () => void;
}) {
	const t = useT();
	const enabled = useLocalFastResponse(id);
	const pending = useLocalFastResponsePending(id);
	const label = t("localModels.fastResponse");
	const hint = t("localModels.fastResponseHelp");
	const compact = compactLabel !== undefined;
	return (
		<button
			type="button"
			role="switch"
			aria-checked={enabled ?? false}
			aria-disabled={pending || enabled === undefined}
			aria-label={compact ? `${label} · ${compactLabel}` : label}
			aria-description={hint}
			aria-busy={pending}
			title={compact ? `${label} — ${hint}` : undefined}
			className={cx(
				"omp-pressable flex items-center gap-2 rounded-md aria-disabled:opacity-60",
				compact ? "shrink-0 px-2 py-1.5 hover:bg-(--omp-bg-tertiary)" : "w-full justify-between py-1 text-left",
			)}
			onClick={() => void toggleLocalFastResponse(id)}
			onFocus={onFocus}
			onBlur={onBlur}
		>
			{compact ? (
				<Zap aria-hidden size={12} className={enabled ? "text-(--omp-warning)" : "text-(--omp-dim)"} />
			) : (
				<span className="min-w-0">
					<span className="block text-omp-sm text-(--omp-text-secondary)">{label}</span>
					<span className="block text-omp-xs text-(--omp-dim)">{hint}</span>
				</span>
			)}
			<span className="relative shrink-0">
				<SwitchTrack on={enabled === true} className={pending ? "opacity-0" : undefined} />
				{pending && (
					<span aria-hidden className="absolute inset-0 grid place-items-center">
						<Spinner size="sm" />
					</span>
				)}
			</span>
		</button>
	);
}
