import { ArrowDown, ArrowUp, Clock, Database, DatabaseZap, DollarSign, Zap } from "lucide-react";
import { LOCAL_MODEL_PROVIDER } from "../../../shared/local-models";
import { useDisplayPreference } from "../../lib/display-preferences";
import { formatDuration, formatTokens } from "../../lib/format";
import { useT } from "../../lib/i18n";

/** Below this the rate is nonsense (cached/instant responses yield absurd tok/s). */
const MIN_DURATION_MS = 100;

interface MessageUsage {
	input: number | undefined;
	output: number | undefined;
	reasoningTokens: number;
	cacheRead: number | undefined;
	cacheWrite: number;
	costTotal: number | undefined;
	credits: number | undefined;
	acu: number | undefined;
	aiu: number | undefined;
	aiuMissing: boolean;
}

/**
 * The usage slice UsageRow renders: a full finalized assistant message or the
 * narrower ReadGroupUsage carried by a read-group card. AgentMessage satisfies
 * it via its index signature; read-group.ts builds the slice directly.
 */
export interface UsageSource {
	role?: string;
	usage?: unknown;
	model?: string;
	provider?: string;
	stopReason?: string;
	duration?: number;
	ttft?: number;
	timestamp?: string | number;
}

/**
 * Narrow the pi-ai `usage` payload that rides on finalized assistant messages
 * (absent on other roles). Returns null when nothing billable was recorded —
 * aborted/errored turns carry an all-zero usage block not worth a row.
 */
function readUsage(message: UsageSource): MessageUsage | null {
	const usage = message.usage;
	if (usage == null || typeof usage !== "object") return null;
	const record = usage as Record<string, unknown>;
	const read = (key: string): number | undefined => {
		const value = record[key];
		return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
	};
	const tokensMissing = record.tokensMissing === true;
	const input = tokensMissing ? undefined : read("input");
	const output = tokensMissing ? undefined : read("output");
	const reasoningTokens = read("reasoningTokens") ?? 0;
	const cacheRead = tokensMissing ? undefined : read("cacheRead");
	const cacheWrite = tokensMissing ? 0 : (read("cacheWrite") ?? 0);
	let costTotal: number | undefined;
	const cost = record.cost;
	if (!tokensMissing && cost != null && typeof cost === "object") {
		const total = (cost as Record<string, unknown>).total;
		if (typeof total === "number" && Number.isFinite(total) && total > 0) costTotal = total;
	}
	const creditRecord = record.credits as Record<string, unknown> | undefined;
	const finite = (value: unknown): number | undefined =>
		typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
	const credits = finite(creditRecord?.committedCost) ?? finite(creditRecord?.cost);
	const acu = finite(creditRecord?.acuCost);
	const aiuRecord = record.aiu as Record<string, unknown> | undefined;
	const nano = finite(aiuRecord?.nano);
	const aiu = nano === undefined ? undefined : nano / 1e9;
	const aiuMissing = record.aiuMissing === true;
	if (
		(input ?? 0) + (output ?? 0) + (cacheRead ?? 0) + cacheWrite <= 0 &&
		costTotal === undefined &&
		credits === undefined &&
		acu === undefined &&
		aiu === undefined &&
		!tokensMissing &&
		!aiuMissing
	)
		return null;
	return { input, output, reasoningTokens, cacheRead, cacheWrite, costTotal, credits, acu, aiu, aiuMissing };
}

function formatCost(total: number): string {
	return `$${total >= 1 ? total.toFixed(2) : total.toPrecision(2)}`;
}

function LocalCacheBadge({ cached }: { cached: number }) {
	const t = useT();
	const hit = cached > 0;
	return (
		<div
			className="mt-1 inline-flex max-w-full items-center gap-1.5 rounded-md border border-(--omp-border) px-2 py-0.5 text-omp-xs tabular-nums text-(--omp-muted)"
			title={hit ? undefined : t("chat.awaitingModel.localSlow")}
		>
			{hit ? (
				<DatabaseZap aria-hidden size={12} className="shrink-0 text-(--omp-success)" />
			) : (
				<Database aria-hidden size={12} className="shrink-0" />
			)}
			<span>{hit ? t("chat.localCache.hit", { count: formatTokens(cached) }) : t("chat.localCache.miss")}</span>
		</div>
	);
}

/**
 * Compact usage/cost footer under completed assistant messages (TUI
 * usage-row.ts parity): model, in/out tokens, cache reads, cost, wall-clock
 * duration, and throughput — only the segments the message actually carries.
 * Accepts a full AgentMessage or the narrower usage slice carried by a read
 * group card (read-group.ts ReadGroupUsage).
 */
export function UsageRow({ message }: { message: UsageSource }) {
	const t = useT();
	// Detailed metrics are optional; Model Local's cache status is shown independently.
	const showTokenUsage = useDisplayPreference("showTokenUsage");
	if (message.role !== "assistant") return null;
	// Use the reply's provider, not the currently selected model.
	const isLocalReply =
		message.provider === LOCAL_MODEL_PROVIDER && (message.stopReason === "stop" || message.stopReason === "length");
	if (!isLocalReply && !showTokenUsage) return null;
	const usage = readUsage(message);
	if (!usage) return null;
	// A missing counter is unknown, not a miss.
	const cacheBadge =
		isLocalReply && usage.cacheRead !== undefined && (usage.input ?? 0) + usage.cacheRead > 0 ? (
			<LocalCacheBadge cached={usage.cacheRead} />
		) : null;
	if (!showTokenUsage) return cacheBadge;
	const cacheRead = usage.cacheRead ?? 0;

	const model = typeof message.model === "string" ? message.model : "";
	const durationMs = typeof message.duration === "number" && Number.isFinite(message.duration) ? message.duration : 0;
	const ttftMs = typeof message.ttft === "number" && Number.isFinite(message.ttft) ? message.ttft : 0;
	const tokPerSec =
		durationMs > MIN_DURATION_MS && usage.output !== undefined && usage.output > 0
			? (usage.output / durationMs) * 1000
			: 0;
	// Message time (TUI usage-row parity): the wire timestamp is an ISO string
	// or epoch ms; render a compact HH:MM.
	const timestampMs =
		typeof message.timestamp === "number"
			? message.timestamp
			: typeof message.timestamp === "string"
				? Date.parse(message.timestamp)
				: Number.NaN;
	const timeText = Number.isFinite(timestampMs)
		? (() => {
				const date = new Date(timestampMs);
				const hours = String(date.getHours()).padStart(2, "0");
				const minutes = String(date.getMinutes()).padStart(2, "0");
				return `${hours}:${minutes}`;
			})()
		: "";

	const details = (
		<div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-omp-xs tabular-nums text-[var(--omp-dim)]">
			{model && <span className="font-mono">{model}</span>}
			<span
				className="flex items-center gap-1"
				title={t("chat.usage.inputTokens", { count: usage.input?.toLocaleString() ?? "—" })}
			>
				<ArrowUp size={10} />
				{usage.input === undefined ? "—" : formatTokens(usage.input)}
			</span>
			<span
				className="flex items-center gap-1"
				title={
					usage.output !== undefined && usage.reasoningTokens > 0
						? t("chat.usage.outputTokensWithReasoning", {
								count: usage.output.toLocaleString(),
								reasoning: usage.reasoningTokens.toLocaleString(),
							})
						: t("chat.usage.outputTokens", { count: usage.output?.toLocaleString() ?? "—" })
				}
			>
				<ArrowDown size={10} />
				{usage.output === undefined ? "—" : formatTokens(usage.output)}
			</span>
			{(cacheRead > 0 || usage.cacheWrite > 0) && (
				<>
					<span title={`${t("usage.cacheRead")}: ${cacheRead.toLocaleString()}`}>
						{`${t("usage.cacheRead")}: ${formatTokens(cacheRead)}`}
					</span>
					<span title={`${t("usage.cacheWrite")}: ${usage.cacheWrite.toLocaleString()}`}>
						{`${t("usage.cacheWrite")}: ${formatTokens(usage.cacheWrite)}`}
					</span>
				</>
			)}
			{usage.costTotal !== undefined && (
				<span className="flex items-center gap-1" title={t("chat.usage.cost")}>
					<DollarSign size={10} />
					{formatCost(usage.costTotal)}
				</span>
			)}
			{usage.credits !== undefined && (
				<span>
					{t("sessionInfo.credits")}: {usage.credits.toLocaleString(undefined, { maximumFractionDigits: 9 })}
				</span>
			)}
			{usage.acu !== undefined && (
				<span>ACU: {usage.acu.toLocaleString(undefined, { maximumFractionDigits: 9 })}</span>
			)}
			{usage.aiu !== undefined && (
				<span>AIU: {usage.aiu.toLocaleString(undefined, { maximumFractionDigits: 9 })}</span>
			)}
			{usage.aiuMissing && <span>AIU: —</span>}
			{durationMs > 0 && (
				<span className="flex items-center gap-1" title={t("chat.usage.duration")}>
					<Clock size={10} />
					{formatDuration(durationMs)}
				</span>
			)}
			{ttftMs > 0 && <span title={t("chat.usage.ttft")}>TTFT {formatDuration(ttftMs)}</span>}
			{tokPerSec > 0 && (
				<span className="flex items-center gap-1" title={t("chat.usage.throughput")}>
					<Zap size={10} />
					{tokPerSec.toFixed(1)}/s
				</span>
			)}
			{timeText && <span title={t("chat.usage.time")}>{timeText}</span>}
		</div>
	);
	if (!cacheBadge) return details;
	return (
		<>
			{cacheBadge}
			{details}
		</>
	);
}
