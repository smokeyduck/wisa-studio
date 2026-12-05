/**
 * SchemaTabContent: all settings for one schema tab, sectioned by its
 * ordered groups. Extracted verbatim from SettingsWindow.tsx.
 */

import { useEffect, useMemo } from "react";
import type { SettingEntry } from "../../../../shared/rpc-types";
import { useLang, useT } from "../../../lib/i18n";
import { previewVietnameseVoice, stopVoicePreview, useSpeechPlaying } from "../../../lib/voice";
import { Section } from "../editors/Section";
import { SchemaSettingRow } from "../SchemaSettingRow";
import { schemaGroupTitle } from "../schema-localization";
import { groupSchemaEntries, isSettingVisibleInGui } from "../settings-schema-utils";

function VietnameseVoiceSetting() {
	const t = useT();
	const playing = useSpeechPlaying(null);
	useEffect(() => stopVoicePreview, []);

	return (
		<div className="flex flex-wrap items-center justify-between gap-2 border-b border-(--omp-border) py-3">
			<div>
				<p className="text-omp-sm text-(--omp-text)">{t("voice.viVoice.vais1000")}</p>
				<p className="text-omp-xs text-(--omp-muted)">{t("voice.viVoice.description")}</p>
			</div>
			<button
				type="button"
				className="omp-pressable rounded border border-(--omp-border) px-2 py-1 text-omp-sm text-(--omp-text)"
				onClick={playing ? stopVoicePreview : previewVietnameseVoice}
			>
				{t(playing ? "voice.speak.stop" : "voice.viVoice.preview")}
			</button>
		</div>
	);
}

/** All settings for one schema tab, sectioned by its ordered groups. */
export function SchemaTabContent({
	tabId,
	groups,
	entries,
	values,
	onCommitted,
}: {
	tabId: string;
	groups: string[];
	entries: SettingEntry[];
	values: Record<string, unknown>;
	onCommitted: (path: string, value: unknown) => void;
}) {
	// Drop TUI-only entries and entries whose condition resolves false. Groups
	// left empty by either filter emit no heading.
	const visibleEntries = useMemo(
		() => entries.filter(entry => isSettingVisibleInGui(entry, values)),
		[entries, values],
	);
	const { tabEntries, ungrouped, orderedGroups } = useMemo(
		() => groupSchemaEntries(visibleEntries, tabId, groups),
		[visibleEntries, tabId, groups],
	);
	const { lang } = useLang();
	const t = useT();

	if (tabEntries.length === 0) {
		return <div className="py-10 text-center text-omp-xs text-(--omp-dim)">{t("settings.sectionEmpty")}</div>;
	}

	const renderRow = (entry: SettingEntry) => (
		<div id={`setting-${entry.path}`} key={entry.path} className="scroll-mt-4">
			<SchemaSettingRow entry={entry} onCommitted={onCommitted} value={values[entry.path]} />
			{entry.path === "speech.voice" && <VietnameseVoiceSetting />}
		</div>
	);

	return (
		<>
			{ungrouped.length > 0 && <div className="mb-4">{ungrouped.map(renderRow)}</div>}
			{orderedGroups.map(group => (
				<Section key={group.name} title={schemaGroupTitle(lang, group.name)}>
					{group.entries.map(renderRow)}
				</Section>
			))}
		</>
	);
}
