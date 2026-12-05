import { useT } from "../../lib/i18n";

interface BtwInjectSelectProps {
	value: boolean | undefined;
	onChange: (value: boolean | undefined) => void;
	disabled?: boolean;
}

export function BtwInjectSelect({ value, onChange, disabled }: BtwInjectSelectProps) {
	const t = useT();
	return (
		<label className="flex flex-wrap items-center gap-2 text-omp-xs text-(--omp-dim)">
			{t("btw.injectOverride")}
			<select
				className="h-7 rounded-md border border-(--omp-input-border) bg-(--omp-input-bg) px-2 text-(--omp-text) focus-visible:outline-2 focus-visible:outline-(--omp-accent) disabled:opacity-50"
				disabled={disabled}
				onChange={event => {
					const selection = event.currentTarget.value;
					onChange(selection === "default" ? undefined : selection === "on");
				}}
				value={value === undefined ? "default" : value ? "on" : "off"}
			>
				<option value="default">{t("btw.injectDefault")}</option>
				<option value="on">{t("btw.injectOn")}</option>
				<option value="off">{t("btw.injectOff")}</option>
			</select>
		</label>
	);
}
