import { ArrowUpRight, Coffee, Facebook, Github } from "lucide-react";
import authorFacebook from "../../assets/author-facebook.jpg";
import authorGithub from "../../assets/author-github.jpg";
import { useT } from "../../lib/i18n";
import { Button } from "../common";
import { Section } from "./editors/Section";
import { SettingsPageIntro } from "./SettingsPageIntro";

const AUTHOR_GITHUB_URL = "https://github.com/smokeyduck";
const AUTHOR_FACEBOOK_URL = "https://www.facebook.com/quochung.truong.1910";
const REPOSITORY_URL = "https://github.com/smokeyduck/wisa-studio";
const AUTHOR_COMPANY = "Công Ty TNHH WinSell";

export function AboutSettingsPage() {
	const t = useT();
	const profiles = [
		{
			url: AUTHOR_GITHUB_URL,
			image: authorGithub,
			icon: Github,
			label: t("about.githubProfile"),
			name: "smokeyduck",
			description: t("about.githubSummary"),
			host: "github.com/smokeyduck",
		},
		{
			url: AUTHOR_FACEBOOK_URL,
			image: authorFacebook,
			icon: Facebook,
			label: t("about.facebookProfile"),
			name: "Trương Quốc Hưng",
			description: t("about.founder", { company: AUTHOR_COMPANY }),
			host: "facebook.com/quochung.truong.1910",
		},
	];
	return (
		<div id="setting-gui-about">
			<SettingsPageIntro className="mb-7" description={t("about.description")} />
			<Section title={t("about.author")}>
				<p className="mb-4 text-omp-md leading-relaxed text-(--omp-muted)">
					{t("about.authorNote", { name: "Hưng", handle: "smokeyduck", company: AUTHOR_COMPANY })}
				</p>
				<div className="grid max-w-2xl grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-4">
					{profiles.map(profile => (
						<button
							key={profile.url}
							aria-label={profile.label}
							className="omp-card relative block aspect-square w-full overflow-hidden rounded-xl border border-(--omp-border-muted) text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--omp-accent)"
							onClick={() => void window.omp.system.openExternal(profile.url)}
							title={profile.url}
							type="button"
						>
							<img
								alt=""
								className="absolute inset-0 size-full object-cover"
								decoding="async"
								src={profile.image}
							/>
							<span className="absolute inset-x-3 top-3 flex items-center gap-2 rounded-lg bg-(--omp-bg-elevated)/95 px-3 py-2 text-omp-sm font-medium text-(--omp-text)">
								<profile.icon aria-hidden="true" className="shrink-0" size={15} />
								<span className="min-w-0 flex-1 truncate">{profile.label}</span>
								<ArrowUpRight aria-hidden="true" className="shrink-0" size={14} />
							</span>
							<span className="absolute inset-x-0 bottom-0 border-t border-(--omp-border-muted) bg-(--omp-bg-elevated)/95 px-4 py-3">
								<span className="block text-omp-lg font-semibold text-(--omp-text)">{profile.name}</span>
								<span className="mt-1 block text-omp-sm leading-snug text-(--omp-muted)">
									{profile.description}
								</span>
								<span className="mt-2 block break-all text-omp-xs text-(--omp-dim)">{profile.host}</span>
							</span>
						</button>
					))}
				</div>
				<Button
					className="mt-4"
					onClick={() => void window.omp.system.openExternal(REPOSITORY_URL)}
					title={REPOSITORY_URL}
					trailingIcon={<ArrowUpRight aria-hidden="true" size={14} />}
				>
					{t("about.repository")}
				</Button>
			</Section>
			<Section title={t("about.coffeeTitle")}>
				<p className="mb-4 text-omp-md leading-relaxed text-(--omp-muted)">{t("about.coffeeNote")}</p>
				<Button
					icon={<Coffee aria-hidden="true" size={14} />}
					onClick={() => void window.omp.system.openExternal(AUTHOR_FACEBOOK_URL)}
					title={AUTHOR_FACEBOOK_URL}
				>
					{t("about.contact")}
				</Button>
			</Section>
		</div>
	);
}
