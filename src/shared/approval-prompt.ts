/**
 * The agent's tool-approval prompt as it arrives over RPC: a plain `select`
 * whose title reads "Allow tool: <name>\n<details>" and whose options end in
 * "Deny". Shared by the approval dialog and by scheduled runs, which answer
 * every such prompt with "Deny" except for the GUI's own host tools: omp
 * gives every host tool the exec tier, so those prompt in any mode below yolo.
 */

import type { ExtensionUIRequest } from "./rpc-types";

export const APPROVAL_TITLE_PREFIX = "Allow tool: ";
const APPROVAL_APPROVE = "Approve";
const APPROVAL_APPROVE_ONCE = "Approve Once";
export const APPROVAL_DENY = "Deny";

export type ApprovalSelect = Extract<ExtensionUIRequest, { method: "select" }>;

/** Read the exact RPC choice, including the "Approve Once" used alongside cached grants. */
export function approvalOnceOption(request: ApprovalSelect): string | undefined {
	// Bare Approve can itself be a grant when an Approve Once choice is present.
	if (request.options.includes(APPROVAL_APPROVE_ONCE)) return APPROVAL_APPROVE_ONCE;
	if (request.options.includes(APPROVAL_APPROVE)) return APPROVAL_APPROVE;
}

export function isApprovalRequest(request: ExtensionUIRequest): request is ApprovalSelect {
	if (request.method !== "select" || !request.title.startsWith(APPROVAL_TITLE_PREFIX)) return false;
	// Grants can precede the one-time approval; the last option is always Deny.
	return approvalOnceOption(request) !== undefined && request.options.at(-1) === APPROVAL_DENY;
}

/** The tool name (empty when the title has none) and the operation details. */
export function parseApprovalTitle(title: string): { toolName: string; body: string } {
	const lines = title.split("\n");
	const first = lines[0] ?? "";
	const toolName = first.startsWith(APPROVAL_TITLE_PREFIX) ? first.slice(APPROVAL_TITLE_PREFIX.length).trim() : first;
	return { toolName, body: lines.slice(1).join("\n").trim() };
}
