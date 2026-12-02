import { Route } from "lucide-react";
import type { SubagentModelRouting } from "../../../shared/rpc-types";
import { useT } from "../../lib/i18n";

export const NATIVE_JUDGE_ROUTE_NOTE = "Initial route selected by native Judge";

function isModelRouting(value: unknown): value is SubagentModelRouting {
	if (!value || typeof value !== "object" || !("status" in value)) return false;
	if (value.status === "selecting" || value.status === "kept") return true;
	return (
		value.status === "selected" &&
		"source" in value &&
		(value.source === "jev" || value.source === "judge") &&
		"model" in value &&
		typeof value.model === "string" &&
		value.model.length > 0
	);
}

/** Older Core reports native routing without identifying which judge answered. */
export function modelRoutingForDisplay(
	value: unknown,
	route: string | undefined,
	model: string | undefined,
	isFallback: boolean | undefined,
): SubagentModelRouting | undefined {
	if (isModelRouting(value)) return value;
	if (route === NATIVE_JUDGE_ROUTE_NOTE && model && !isFallback) return { status: "selected", source: "judge", model };
}

export function ModelRoutingNote({ routing }: { routing: SubagentModelRouting }) {
	const t = useT();
	const label =
		routing.status === "selecting"
			? t("subagent.routing.selecting")
			: routing.status === "kept"
				? t("subagent.routing.kept")
				: t(routing.source === "jev" ? "subagent.routing.jevSelected" : "subagent.routing.selected", {
						model: routing.model,
					});
	return (
		<span className="flex min-w-0 items-center gap-1.5 text-omp-xs text-(--omp-muted)">
			<Route aria-hidden="true" className="shrink-0" size={12} />
			<span className="min-w-0 truncate" title={label}>
				{label}
			</span>
		</span>
	);
}
