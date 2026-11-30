import type { SessionStats } from "../../../shared/rpc-types";
import { formatPercent, formatTokens } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { sessionCacheUsage } from "./session-metrics";

/** Cache accounting is separate from the context-capacity breakdown. */
export function SessionCacheUsage({ stats }: { stats: SessionStats | null }) {
	const t = useT();
	const cache = sessionCacheUsage(stats);
	return (
		<div
			className="mt-3 border-t border-(--omp-border-muted) pt-3"
			data-session-cache
			title={t("metrics.cacheBasis")}
		>
			<p className="mb-2 text-omp-xs text-(--omp-dim)">
				{t(stats?.history ? "metrics.cacheHistory" : "metrics.cacheContext")}
			</p>
			<dl className="grid grid-cols-2 gap-3">
				<div className="min-w-0">
					<dt className="text-omp-xs text-(--omp-muted)">{t("metrics.cacheRead")}</dt>
					<dd className="mt-1 flex flex-wrap items-baseline gap-x-2 tabular-nums">
						<span className="text-omp-lg font-medium text-(--omp-text)">
							{formatPercent(cache?.readPercent, 1)}
						</span>
						<span className="font-mono text-omp-xs text-(--omp-dim)">
							{cache ? formatTokens(cache.read) : "-"}
						</span>
					</dd>
				</div>
				<div className="min-w-0 border-s border-(--omp-border-muted) ps-3">
					<dt className="text-omp-xs text-(--omp-muted)">{t("metrics.cacheWrite")}</dt>
					<dd className="mt-1 flex flex-wrap items-baseline gap-x-2 tabular-nums">
						{cache?.readPercent != null && cache.write === null ? (
							<span className="text-omp-xs text-(--omp-dim)">{t("metrics.cacheWriteUnconfirmed")}</span>
						) : (
							<>
								<span className="text-omp-lg font-medium text-(--omp-text)">
									{formatPercent(cache?.writePercent, 1)}
								</span>
								{cache?.write != null && (
									<span className="font-mono text-omp-xs text-(--omp-dim)">{formatTokens(cache.write)}</span>
								)}
							</>
						)}
					</dd>
				</div>
			</dl>
		</div>
	);
}
