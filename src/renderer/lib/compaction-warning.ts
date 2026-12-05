import { CONTEXT_SETTING_PATHS } from "./context-strategy";

// Core sends this warning as text, including when it persists it in a summary.
const FIXED_CONTEXT_WARNING =
	"Compaction cannot create headroom — pausing automatic maintenance. " +
	"The system prompt and always-sent tool schemas alone exceed the recovery band; " +
	"reduce fixed context or adjust compaction.modelThresholds.";

export function localizeCompactionWarning(
	message: string,
	t: (key: string, params?: Record<string, string>) => string,
): string {
	return message === FIXED_CONTEXT_WARNING
		? t("events.compactionFixedContext", { setting: CONTEXT_SETTING_PATHS.modelThresholds })
		: message;
}
