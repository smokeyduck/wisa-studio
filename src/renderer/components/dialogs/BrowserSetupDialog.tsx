import { Check, Download } from "lucide-react";
import { useRef, useState } from "react";
import browserMark from "../../assets/browseros-neo.svg";
import type { useBrowserStatus } from "../../hooks/use-browser-status";
import { describeError } from "../../lib/errors";
import { useT } from "../../lib/i18n";
import { Button, Modal } from "../common";

export function BrowserSetupDialog({
	browser,
	open,
	onDismiss,
}: {
	browser: ReturnType<typeof useBrowserStatus>;
	open: boolean;
	onDismiss: () => Promise<void>;
}) {
	const t = useT();
	const savingRef = useRef(false);
	const [saving, setSaving] = useState(false);
	const [saveError, setSaveError] = useState<string>();
	const installed = browser.state?.installed === true;
	const installing = browser.pending || browser.state?.status === "installing";
	const title = t(installed ? "browser.setup.installed" : "browser.setup.title");
	const dismiss = async () => {
		if (savingRef.current) return;
		savingRef.current = true;
		setSaving(true);
		setSaveError(undefined);
		try {
			await onDismiss();
		} catch (error) {
			setSaveError(t("browser.setup.saveFailed", { error: describeError(error) }));
		} finally {
			savingRef.current = false;
			setSaving(false);
		}
	};
	return (
		<Modal
			ariaLabel={title}
			bodyClassName="p-0"
			chromeless
			onClose={() => void dismiss()}
			open={open}
			panelClassName="omp-browser-setup-panel"
		>
			<div className="omp-browser-setup" data-first-run>
				<div className="omp-browser-setup-art" aria-hidden="true">
					<div className="omp-browser-setup-tile">
						<span className="omp-browser-setup-logo" style={{ maskImage: `url("${browserMark}")` }} />
					</div>
				</div>
				<div className="space-y-3">
					<header>
						<h2 className="text-omp-2xl font-semibold leading-tight text-(--omp-text)">{title}</h2>
						<p className="mt-2 text-omp-md leading-relaxed text-(--omp-muted)">
							{t(installed ? "browser.setup.installedDetail" : "browser.setup.description")}
						</p>
					</header>
					{!installed && (
						<>
							<ul className="space-y-2 text-omp-sm leading-snug text-(--omp-text)">
								{(["native", "sessions", "control"] as const).map(benefit => (
									<li className="flex items-start gap-2" key={benefit}>
										<Check aria-hidden="true" className="mt-0.5 shrink-0 text-(--omp-muted)" size={14} />
										{t(`browser.setup.${benefit}`)}
									</li>
								))}
							</ul>
							<p className="text-omp-sm leading-relaxed text-(--omp-muted)">{t("browser.setup.independent")}</p>
							<p className="text-omp-sm leading-relaxed text-(--omp-muted)">{t("browser.setup.choice")}</p>
						</>
					)}
					{(saveError || (!installed && browser.error)) && (
						<p className="break-words text-omp-sm text-(--omp-error)" role="alert">
							{saveError ?? t("browser.setup.installFailed", { error: browser.error ?? "" })}
						</p>
					)}
				</div>
				<footer className="flex flex-wrap justify-end gap-2">
					{installed ? (
						<Button loading={saving} onClick={() => void dismiss()} variant="primary">
							{t("browser.setup.continue")}
						</Button>
					) : (
						<>
							<Button loading={saving} onClick={() => void dismiss()} variant="ghost">
								{t(installing ? "browser.setup.continue" : "onboarding.later")}
							</Button>
							<Button
								disabled={!browser.available || saving}
								icon={<Download size={15} />}
								loading={installing}
								onClick={() => void browser.command("install")}
								variant="primary"
							>
								{t(installing ? "browser.status.installing" : "browser.install")}
							</Button>
						</>
					)}
				</footer>
			</div>
		</Modal>
	);
}
