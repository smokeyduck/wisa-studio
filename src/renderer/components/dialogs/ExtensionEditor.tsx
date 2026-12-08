import { json } from "@codemirror/lang-json";
import { EditorView } from "@codemirror/view";
import { type RefObject, useEffect, useRef } from "react";

function looksLikeJson(text: string): boolean {
	const trimmed = text.trim();
	return (trimmed.startsWith("{") && trimmed.endsWith("}")) || (trimmed.startsWith("[") && trimmed.endsWith("]"));
}

export function ExtensionEditor({ prefill, valueRef }: { prefill: string; valueRef: RefObject<string> }) {
	const hostRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const host = hostRef.current;
		if (!host) return;
		// A rebuilt view must submit its own text even before the first edit.
		valueRef.current = prefill;
		const view = new EditorView({
			doc: prefill,
			extensions: [
				EditorView.lineWrapping,
				...(looksLikeJson(prefill) ? [json()] : []),
				EditorView.theme({
					"&": {
						backgroundColor: "var(--omp-code-bg)",
						color: "var(--omp-text)",
						fontSize: "12px",
						height: "100%",
					},
					"&.cm-focused": { outline: "none" },
					".cm-content": { fontFamily: "var(--font-mono, monospace)", padding: "8px 0" },
					".cm-line": { padding: "0 10px" },
					".cm-cursor": { borderLeftColor: "var(--omp-accent)" },
					".cm-selectionBackground": { backgroundColor: "var(--omp-selected-bg) !important" },
					".cm-gutters": {
						backgroundColor: "transparent",
						borderRight: "1px solid var(--omp-border-muted)",
						color: "var(--omp-dim)",
					},
				}),
				EditorView.updateListener.of(update => {
					if (update.docChanged) valueRef.current = update.state.doc.toString();
				}),
			],
			parent: host,
		});
		view.focus();
		return () => view.destroy();
	}, [prefill, valueRef]);

	return <div className="min-h-0 flex-1 overflow-hidden border-b border-(--omp-border-muted)" ref={hostRef} />;
}
