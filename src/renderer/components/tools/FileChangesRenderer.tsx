import type { ReactNode } from "react";
import { EditRenderer } from "./EditRenderer";
import { resultDetails } from "./result";
import { WriteRenderer } from "./WriteRenderer";

/** Core supplies settled Edit/Write cards in details.changes, separate from stdout. */
export function FileChangesRenderer({ result }: { result: unknown }) {
	const changes = resultDetails(result)?.changes;
	if (!Array.isArray(changes) || changes.length === 0) return null;

	const cards: ReactNode[] = [];
	changes.forEach((change: unknown, index) => {
		if (change == null || typeof change !== "object") return;
		const { tool, mode, exitCode, args, inner } = change as Record<string, unknown>;
		if ((tool !== "edit" && tool !== "write") || mode !== "execute" || exitCode !== 0) return;
		if (args == null || typeof args !== "object" || Array.isArray(args)) return;
		const Renderer = tool === "edit" ? EditRenderer : WriteRenderer;
		cards.push(
			<Renderer key={index} args={args as Record<string, unknown>} result={{ content: [], details: inner }} />,
		);
	});
	return cards.length > 0 ? (
		<div className="flex flex-col gap-3 border-l border-(--omp-border-muted) pl-2">{cards}</div>
	) : null;
}
