/** Display state from the owning agent session, independent of its model provider. */
export type NotchSessionPhase = "idle" | "working" | "waiting" | "retrying" | "compacting" | "done" | "failed";
