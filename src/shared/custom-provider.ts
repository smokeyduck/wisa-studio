/**
 * Rules for models.yml provider entries that both the main process (which
 * writes the file) and the renderer form (which validates before saving) apply.
 */
import {
	CUSTOM_MEDIA_APIS,
	CUSTOM_PROVIDER_APIS,
	type CustomProviderApi,
	type CustomProviderEndpointType,
} from "./ipc-types";
import { CUSTOM_PROVIDER_ENDPOINT_TYPES } from "./provider-endpoint-types.generated";

export function asCustomProviderEndpointType(value: unknown): CustomProviderEndpointType | undefined {
	return CUSTOM_PROVIDER_ENDPOINT_TYPES.find(type => type === value);
}

/** An explicit type and the engine implied by discovery must agree (Core's provider validation). */
export function conflictingProviderDiscovery(type: string | undefined, discovery: string | undefined) {
	const implied = asCustomProviderEndpointType(discovery);
	return asCustomProviderEndpointType(type) && implied !== type ? implied : undefined;
}

/** Core defaults `api` to Chat Completions for an explicit type. Let Core normalize legacy spellings. */
export function endpointTypeDefaultApi(type: string | undefined): CustomProviderApi | undefined {
	return type ? "openai-completions" : undefined;
}

export function isMediaModelApi(api: unknown): api is (typeof CUSTOM_MEDIA_APIS)[number] {
	return CUSTOM_MEDIA_APIS.some(candidate => candidate === api);
}

/** AskWisa-specific media routing follows the endpoint even under a custom provider name. */
export function isAskWisaEndpoint(baseUrl: string): boolean {
	try {
		const url = new URL(baseUrl);
		return (
			url.origin === "https://api.askwisa.com" &&
			url.pathname.replace(/\/$/, "") === "/v1" &&
			!url.search &&
			!url.hash
		);
	} catch {
		return false;
	}
}

/** Chat family defaults are opt-in for the seeded Wisa provider. */
export function isWisaGateway(provider: string, baseUrl: string): boolean {
	return provider === "wisa" && isAskWisaEndpoint(baseUrl);
}

export function wisaModelApi(id: string): CustomProviderApi {
	const name = id.toLowerCase().replace(/^(?:anthropic|openai)\//, "");
	if (/^claude(?:[-_.]|$)/.test(name)) return "anthropic-messages";
	if (/^(?:gpt|chatgpt|codex)(?:[-_.]|$)|^o[134](?:[-_.]|$)/.test(name)) return "openai-responses";
	return "openai-completions";
}

/** Never infer wire protocols from a model name: gateways can serve any vendor. */
export function effectiveProviderApi(
	baseUrl: string,
	configured?: CustomProviderApi,
	catalogApi?: string,
): CustomProviderApi {
	if (configured) return configured;
	if (CUSTOM_PROVIDER_APIS.some(api => api === catalogApi)) return catalogApi as CustomProviderApi;
	try {
		const hostname = new URL(baseUrl).hostname.toLowerCase();
		if (hostname === "api.openai.com") return "openai-responses";
		if (hostname === "api.anthropic.com") return "anthropic-messages";
	} catch {
		// URL validation belongs to the provider form.
	}
	return "openai-completions";
}

/**
 * The agent rejects the whole of models.yml when one entry fails validation,
 * so every custom provider leaves the model picker, not just the broken one.
 * The entry the add form can produce that way: models listed, no API key, and
 * auth left on the API-key default. `auth: none` (local servers) and
 * `auth: oauth` are the only keyless forms the agent accepts.
 */
export function customProviderNeedsApiKey(entry: {
	auth?: "apiKey" | "none" | "oauth";
	hasApiKey: boolean;
	modelCount: number;
}): boolean {
	return entry.modelCount > 0 && !entry.hasApiKey && entry.auth !== "none" && entry.auth !== "oauth";
}
