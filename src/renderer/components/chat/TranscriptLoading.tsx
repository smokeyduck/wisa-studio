/** Loading feedback in the transcript’s reading column, never over message text. */

import { useEffect, useState } from "react";
import { translate, useT } from "../../lib/i18n";

/** Below this the wait is not worth a clock. */
const ELAPSED_VISIBLE_MS = 3_000;
/** Past this the hint explains why it is still going. */
const SLOW_HINT_MS = 12_000;

function formatElapsed(ms: number): string {
	const seconds = Math.floor(ms / 1000);
	if (seconds < 60) return translate("time.secondsShort", { count: seconds });
	return translate("time.minutesSecondsShort", { minutes: Math.floor(seconds / 60), seconds: seconds % 60 });
}

export function TranscriptLoading() {
	const t = useT();
	const [startedAt] = useState(() => Date.now());
	const [now, setNow] = useState(startedAt);
	useEffect(() => {
		let timer: ReturnType<typeof setTimeout>;
		const tick = () => {
			setNow(Date.now());
			timer = setTimeout(tick, 1000);
		};
		timer = setTimeout(tick, ELAPSED_VISIBLE_MS);
		return () => clearTimeout(timer);
	}, []);
	const elapsedMs = Math.max(0, now - startedAt);
	const slow = elapsedMs >= SLOW_HINT_MS;

	return (
		<div className="flex items-start gap-2 py-4 ps-(--omp-editorial-inset) pe-(--omp-editorial-edge) text-omp-sm text-(--omp-muted)">
			<span aria-hidden="true" className="mt-1 size-1.5 shrink-0 rounded-full bg-(--omp-accent)" />
			<div className="min-w-0 wrap-anywhere">
				<p role="status">{t("chat.loading.label")}</p>
				{elapsedMs >= ELAPSED_VISIBLE_MS && (
					<p className="mt-1 text-omp-xs tabular-nums">
						{slow ? t("chat.loading.slow", { elapsed: formatElapsed(elapsedMs) }) : formatElapsed(elapsedMs)}
					</p>
				)}
			</div>
		</div>
	);
}
