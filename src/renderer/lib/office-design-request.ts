import { createStore } from "zustand/vanilla";

export const OFFICE_DESIGN_COMMAND = "customize-office";
const OFFICE_DESIGN_PREFIX = new RegExp(`^/${OFFICE_DESIGN_COMMAND}(?=\\s|$)`, "i");

export function isOfficeDesignCommand(text: string): boolean {
	return OFFICE_DESIGN_PREFIX.test(text);
}

type OfficeDesignRequest = { id: number; kind: "open" } | { id: number; kind: "json" | "description"; text: string };

export const officeDesignRequests = createStore<OfficeDesignRequest | undefined>(() => undefined);
let sequence = 0;

export function requestOfficeDesign(args?: string): void {
	const text = args?.trim();
	const id = ++sequence;
	const kind = text && (text[0] === "{" || text[0] === "[" || text.startsWith("```")) ? "json" : "description";
	officeDesignRequests.setState(text ? { id, kind, text } : { id, kind: "open" }, true);
}
