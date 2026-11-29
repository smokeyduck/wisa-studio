/** Host-only, consent-gated lookup. Never send public IPs or location data to the renderer. */
export const NETWORK_LOOKUP_PREF = "networkLookupEnabled";
export const NETWORK_STATUS_CHANNEL = "system:network-status";
export const NETWORK_STATUS_CHANGED = "system:network-status-changed";

export type NetworkStatus =
	| { state: "consent-required" | "disabled" | "offline" | "unavailable" }
	| { state: "identified"; name: string; asn: number };
