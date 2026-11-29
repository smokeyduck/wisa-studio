import { useEffect, useRef, useState } from "react";
import { NETWORK_LOOKUP_PREF } from "../../../shared/network-status";
import { saveGuiPreference } from "../../lib/display-preferences";
import { useT } from "../../lib/i18n";
import { Section } from "./editors/Section";
import { Toggle } from "./editors/Toggle";

export function NetworkLookupSetting() {
	const t = useT();
	const [enabled, setEnabled] = useState(true);
	const [loading, setLoading] = useState(true);
	const version = useRef(0);
	useEffect(() => {
		let mounted = true;
		const refresh = () => {
			const current = ++version.current;
			void window.omp.prefs.get(NETWORK_LOOKUP_PREF).then(
				value => {
					if (mounted && current === version.current) {
						setEnabled(value === true);
						setLoading(false);
					}
				},
				() => {
					if (mounted && current === version.current) setLoading(true);
				},
			);
		};
		refresh();
		const unsubscribe = window.omp.system?.onNetworkStatusChanged?.(refresh);
		return () => {
			mounted = false;
			++version.current;
			unsubscribe?.();
		};
	}, []);

	return (
		<Section id="setting-gui-networkLookup" title={t("settings.gui.networkLookup")}>
			<Toggle
				className="omp-settings-row"
				checked={enabled}
				disabled={loading}
				label={t("settings.gui.networkLookup")}
				description={t("settings.gui.networkLookupDesc")}
				onChange={async next => {
					++version.current;
					setLoading(true);
					try {
						return await saveGuiPreference(NETWORK_LOOKUP_PREF, next, () => setEnabled(next));
					} finally {
						setLoading(false);
					}
				}}
			/>
		</Section>
	);
}
