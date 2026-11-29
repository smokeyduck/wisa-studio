import { useEffect, useRef, useState } from "react";
import { NETWORK_LOOKUP_PREF, type NetworkStatus } from "../../../shared/network-status";
import { useT } from "../../lib/i18n";
import { toast } from "../../stores/toast";
import { ConfirmDialog } from "../common/ConfirmDialog";

interface NetworkWaitHintProps {
	startedAt: number;
	elapsedSeconds: number;
	stalled: boolean;
}

/** Lookup is host-owned and consent-gated; this view never contacts the lookup service. */
export function NetworkWaitHint({ startedAt, elapsedSeconds, stalled }: NetworkWaitHintProps) {
	const t = useT();
	const [status, setStatus] = useState<NetworkStatus>({ state: "unavailable" });
	const [offline, setOffline] = useState(() => globalThis.navigator?.onLine === false);
	const [confirmOpen, setConfirmOpen] = useState(false);
	const [busy, setBusy] = useState(false);
	const refresh = useRef<() => Promise<void>>(async () => {});
	const mounted = useRef(false);

	useEffect(() => {
		mounted.current = true;
		let generation = 0;
		let active = true;
		const query = async () => {
			if (!active) return;
			const current = ++generation;
			if (globalThis.navigator?.onLine === false) {
				setStatus({ state: "offline" });
				return;
			}
			try {
				const next = (await window.omp?.system?.networkStatus?.()) ?? { state: "unavailable" as const };
				if (active && current === generation) setStatus(next);
			} catch {
				if (active && current === generation) setStatus({ state: "unavailable" });
			}
		};
		refresh.current = query;
		const connectivityChanged = () => {
			if (!active) return;
			setOffline(globalThis.navigator?.onLine === false);
			setStatus({ state: "unavailable" });
			void query();
		};
		const unsubscribe = window.omp?.system?.onNetworkStatusChanged?.(() => {
			if (!active) return;
			// A revoked preference must hide a previous name before the new query resolves.
			setStatus({ state: "unavailable" });
			void query();
		});
		void query();
		const timer = setInterval(() => void query(), 30_000);
		window.addEventListener("online", connectivityChanged);
		window.addEventListener("offline", connectivityChanged);
		return () => {
			active = false;
			mounted.current = false;
			++generation;
			clearInterval(timer);
			unsubscribe?.();
			window.removeEventListener("online", connectivityChanged);
			window.removeEventListener("offline", connectivityChanged);
		};
	}, []);

	const enableLookup = async () => {
		if (busy) return;
		setBusy(true);
		try {
			await window.omp.prefs.set(NETWORK_LOOKUP_PREF, true);
			if (!mounted.current) return;
			setConfirmOpen(false);
			await refresh.current();
		} catch (error) {
			if (mounted.current) toast({ variant: "error", title: t("settings.saveFailed"), message: String(error) });
		} finally {
			if (mounted.current) setBusy(false);
		}
	};

	const isOffline = offline || status.state === "offline";
	const identified = !isOffline && status.state === "identified" ? status : null;
	const variant = (((Math.floor(startedAt / 1000) + Math.floor(elapsedSeconds / 20)) % 4) + 4) % 4;
	const key = identified
		? `chat.awaitingModel.network${variant}`
		: variant === 0
			? "chat.awaitingModel.slow"
			: `chat.awaitingModel.slow${variant}`;
	const detail = identified
		? t("chat.network.identified", { network: identified.name, asn: identified.asn })
		: undefined;

	return (
		<>
			<span data-network-wait className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-(--omp-muted)">
				<span title={detail}>
					{isOffline ? t("chat.network.offline") : t(key, { network: identified?.name ?? "" })}
				</span>
				{identified && (
					<span className="text-omp-xs" title={detail} aria-label={detail}>
						AS{identified.asn}
					</span>
				)}
				{!isOffline && stalled && <span>{t("chat.awaitingModel.stalled")}</span>}
				{!isOffline && (status.state === "consent-required" || status.state === "disabled") && (
					<button
						type="button"
						className="cursor-pointer text-omp-xs underline underline-offset-2 hover:text-(--omp-text) disabled:cursor-wait disabled:opacity-50"
						disabled={busy}
						onClick={() => setConfirmOpen(true)}
					>
						{t(busy ? "chat.network.busy" : "chat.network.identify")}
					</button>
				)}
			</span>
			<ConfirmDialog
				open={confirmOpen}
				title={t("chat.network.consentTitle")}
				message={t("chat.network.consentMessage")}
				confirmLabel={t(busy ? "chat.network.busy" : "chat.network.consentConfirm")}
				busy={busy}
				onConfirm={() => void enableLookup()}
				onCancel={() => {
					if (!busy) setConfirmOpen(false);
				}}
			/>
		</>
	);
}
