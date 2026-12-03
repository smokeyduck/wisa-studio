import { useEffect, useRef, useState } from "react";
import type { ProviderInfo } from "../../shared/rpc-types";
import { describeError } from "../lib/errors";
import { useT } from "../lib/i18n";
import { beginProviderConnection } from "../lib/model-preference";
import type { TabRpc } from "../lib/tab-rpc";
import { watchSignInRequests } from "../stores/extension-ui";
import { useSessionRuntime } from "../stores/session-runtime-context";
import { toast } from "../stores/toast";

/** Shared credential flows, scoped to the tab that started them. */
export function useProviderCredentials({
	rpc,
	providers,
	reload,
}: {
	rpc: TabRpc;
	providers: readonly ProviderInfo[];
	reload: () => Promise<unknown>;
}) {
	const t = useT();
	const runtime = useSessionRuntime();
	const [busyProvider, setBusyProvider] = useState<string | null>(null);
	const [signIn, setSignIn] = useState<{ providerId: string; startedAt: number } | null>(null);
	const [loginError, setLoginError] = useState<{ providerId: string; message: string } | null>(null);
	const busy = useRef(false);
	const latestReload = useRef<(() => Promise<unknown>) | null>(reload);
	useEffect(() => {
		latestReload.current = reload;
		return () => {
			latestReload.current = null;
		};
	}, [reload]);
	const refresh = () => latestReload.current?.() ?? Promise.resolve();
	const reportRefreshError = (cause: unknown) => {
		toast({ variant: "warning", title: t("providers.stale"), message: describeError(cause) });
	};

	const handleLogin = async (providerId: string): Promise<void> => {
		if (busy.current) return;
		busy.current = true;
		const name = providers.find(provider => provider.id === providerId)?.name ?? providerId;
		setBusyProvider(providerId);
		setSignIn({ providerId, startedAt: Date.now() });
		setLoginError(null);
		const dismissSignIn = watchSignInRequests(runtime?.tabId);
		const reportFailure = (cause: unknown) => {
			const message = describeError(cause);
			if (latestReload.current) setLoginError({ providerId, message });
			toast({ variant: "error", title: `${name}: ${t("providers.loginFailed")}`, message });
		};
		try {
			const connected = beginProviderConnection(providerId, providers, runtime ?? undefined);
			const res = await rpc.login(providerId).finally(dismissSignIn);
			if (!res.success) {
				if (res.code !== "login_cancelled") reportFailure(res.error);
				return;
			}
			setSignIn(null);
			toast({ variant: "success", message: t("providers.loginSuccess", { provider: name }) });
			await connected(refresh).catch(reportRefreshError);
		} catch (cause) {
			reportFailure(cause);
		} finally {
			busy.current = false;
			setBusyProvider(null);
			setSignIn(null);
		}
	};

	/** Failures stay in the API-key dialog rather than becoming error toasts. */
	const handleSaveApiKey = async (providerId: string, apiKey: string): Promise<string | null> => {
		if (busy.current) return t("providers.waitingSignIn");
		busy.current = true;
		setLoginError(null);
		const name = providers.find(provider => provider.id === providerId)?.name ?? providerId;
		setBusyProvider(providerId);
		try {
			const connected = beginProviderConnection(providerId, providers, runtime ?? undefined);
			const res = await rpc.setApiKey(providerId, apiKey);
			if (!res.success) return describeError(res.error);
			toast({ variant: "success", message: t("providers.apiKey.saved", { provider: name }) });
			await connected(refresh).catch(reportRefreshError);
			return null;
		} catch (cause) {
			return describeError(cause);
		} finally {
			busy.current = false;
			setBusyProvider(null);
		}
	};

	return { busyProvider, signIn, loginError, handleLogin, handleSaveApiKey };
}
