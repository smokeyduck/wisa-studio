import { useEffect, useRef, useState } from "react";
import type { CommunityTheme } from "../../../shared/community-themes";
import { useT } from "../../lib/i18n";

/** Only the focused/hovered card plays; the other cards retain their first frame. */
export function CommunityThemePreview({
	theme,
	active,
	installed,
}: {
	theme: CommunityTheme;
	active: boolean;
	installed: boolean;
}) {
	const t = useT();
	const videoRef = useRef<HTMLVideoElement>(null);
	const [failed, setFailed] = useState(false);
	const canPlay = !theme.downloadUrl || installed;
	useEffect(() => {
		const video = videoRef.current;
		if (!video || !canPlay) return;
		// Inactive cards keep their first frame without subscribing to playback events.
		if (!active) {
			video.pause();
			return;
		}
		const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
		let visible = true;
		let disposed = false;
		let playback = 0;
		const sync = () => {
			const request = ++playback;
			if (document.hidden || motion.matches || !visible) {
				video.pause();
				return;
			}
			video.muted = true;
			void video.play().catch(() => {
				if (!disposed && request === playback) setFailed(true);
			});
		};
		const observer = new IntersectionObserver(entries => {
			visible = entries.some(entry => entry.isIntersecting);
			sync();
		});
		observer.observe(video);
		motion.addEventListener("change", sync);
		document.addEventListener("visibilitychange", sync);
		sync();
		return () => {
			disposed = true;
			++playback;
			motion.removeEventListener("change", sync);
			document.removeEventListener("visibilitychange", sync);
			observer.disconnect();
			video.pause();
		};
	}, [active, canPlay]);
	return (
		<span className="relative block aspect-video w-full overflow-hidden rounded-xl bg-black">
			<video
				aria-hidden="true"
				className="h-full w-full object-cover"
				ref={videoRef}
				src={canPlay ? `wisa-wallpaper://community/${theme.id}` : undefined}
				poster={theme.posterUrl ? `wisa-wallpaper://poster/${theme.id}` : undefined}
				loop
				muted
				playsInline
				preload="metadata"
				onError={() => setFailed(true)}
			/>
			{!canPlay && (
				<span className="absolute inset-x-0 bottom-0 bg-black/75 px-2 py-1 text-omp-xs text-white">
					{t("themePicker.community.downloadHint")}
				</span>
			)}
			{failed && (
				<span className="absolute inset-0 flex items-center justify-center bg-black/80 p-3 text-center text-omp-sm text-white">
					{t("themePicker.community.previewFailed")}
				</span>
			)}
		</span>
	);
}
