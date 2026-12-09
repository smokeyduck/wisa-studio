import { useEffect, useState } from "react";
import { useT } from "../../lib/i18n";

interface VideoSource {
	path: string;
	tabId: string | null;
	url: string | null;
}

/** Local files are streamed through a revocable main-process capability. */
export function LocalVideoPlayer({
	path,
	label,
	tabId,
	className,
}: {
	path: string;
	label: string;
	tabId: string | null;
	className: string;
}) {
	const t = useT();
	const [source, setSource] = useState<VideoSource>();
	useEffect(() => {
		let cancelled = false;
		let opened: string | null = null;
		const { openVideo, releaseVideo } = window.omp.fs;
		const release = (url: string) => void releaseVideo(url).catch(() => {});
		void openVideo(path, tabId ?? undefined).then(
			url => {
				if (cancelled) {
					if (url) release(url);
					return;
				}
				opened = url;
				setSource({ path, tabId, url });
			},
			() => {
				if (!cancelled) setSource({ path, tabId, url: null });
			},
		);
		return () => {
			cancelled = true;
			if (opened) release(opened);
		};
	}, [path, tabId]);

	const url = source?.path === path && source.tabId === tabId ? source.url : undefined;
	if (!url) {
		return (
			<span role="status" className="block p-3 text-omp-sm text-(--omp-muted)">
				{t(url === null ? "markdown.videoUnavailable" : "common.loading")}
			</span>
		);
	}
	return (
		<video
			src={url}
			aria-label={label || path}
			controls
			playsInline
			preload="metadata"
			className={className}
			onError={() => setSource({ path, tabId, url: null })}
		/>
	);
}
