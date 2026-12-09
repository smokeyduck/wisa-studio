import type { ReactNode } from "react";
import { useT } from "../../lib/i18n";
import { welcomeCopy } from "../../lib/welcome";
import { useUiStore } from "../../stores/ui";
import { WisaLogo } from "../common";

export function WelcomeScenes({ mode, footer }: { mode: "agent" | "chat"; footer?: ReactNode }) {
	const t = useT();
	const preferences = useUiStore(state => state.welcome);
	if (!preferences.enabled) return footer ? <div className="omp-empty-footer">{footer}</div> : null;

	const { title, subtitle } = welcomeCopy(mode === "chat" ? "chat" : "code", "constellation", t, preferences);
	return (
		<div className="omp-empty-canvas">
			<div className="omp-empty-content">
				{mode === "chat" ? (
					<div className="omp-welcome-stage" aria-hidden="true">
						<WisaLogo size={44} />
						<span>WISA</span>
					</div>
				) : (
					<div className="omp-welcome-stage omp-welcome-wordmark" aria-hidden={Boolean(title)}>
						WISA
					</div>
				)}
				<div className="mx-auto max-w-2xl text-center">
					{title && (
						<h1 className="whitespace-pre-line break-words text-omp-2xl font-medium leading-snug text-(--omp-text)">
							{title}
						</h1>
					)}
					{subtitle && (
						<p className="mx-auto mt-1 whitespace-pre-line break-words text-omp-md leading-relaxed text-(--omp-muted)">
							{subtitle}
						</p>
					)}
				</div>
				{footer}
			</div>
		</div>
	);
}
