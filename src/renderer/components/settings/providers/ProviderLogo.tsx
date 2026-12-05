import { CircleHelp, Cpu, Globe } from "lucide-react";
import catalog from "../../../assets/provider-logos/catalog.json";
import wisaMarkUrl from "../../../assets/wisa-mark.png?url&no-inline";
import { manufacturerIcon } from "../../../lib/provider-brand";
import "../provider-cards.css";

// Load packaged URLs, not remote images or inline vendor markup.
const assets = import.meta.glob<string>(
	["../../../assets/provider-logos/*/*.{svg,png}", "!../../../assets/provider-logos/vendor/litellm*.svg"],
	{ eager: true, import: "default", query: "?url&no-inline" },
);
const brands: Readonly<Record<string, string>> = catalog;
const VENDOR_MASKS: Readonly<Record<string, true>> = {
	coreweave: true,
	"factory-droid": true,
	helmcode: true,
	otari: true,
	"yolo-auto": true,
};

/** A connection's brand, independent of which companies made the models it serves. */
export function ProviderLogo({ id, custom = false }: { id: string; custom?: boolean }) {
	const normalized = id.toLowerCase();
	if (normalized.startsWith("wisa")) {
		return (
			<span
				aria-hidden="true"
				className="omp-provider-logo omp-provider-logo-mask"
				data-brand="wisa"
				style={{ maskImage: `url("${wisaMarkUrl}")` }}
			/>
		);
	}

	const [source, key] = (!custom && Object.hasOwn(brands, normalized) ? brands[normalized] : "symbol/custom").split(
		"/",
	);
	if (key === "litellm") {
		return <span aria-hidden="true" className="omp-provider-logo" data-brand={key} />;
	}
	const asset = `../../../assets/provider-logos/${source}/${key}`;
	if (source === "lobe" || source === "models" || Object.hasOwn(VENDOR_MASKS, key)) {
		return (
			<span
				aria-hidden="true"
				className="omp-provider-logo omp-provider-logo-mask"
				data-brand={key}
				style={{ maskImage: `url("${assets[`${asset}.svg`]}")` }}
			/>
		);
	}
	if (source === "vendor") {
		return (
			<img
				alt=""
				aria-hidden="true"
				className="omp-provider-logo omp-provider-logo-raster"
				data-brand={key}
				draggable={false}
				src={assets[`${asset}.svg`] ?? assets[`${asset}.png`]}
			/>
		);
	}

	const Mark =
		source === "existing" ? manufacturerIcon(key) : key === "local" ? Cpu : key === "web" ? Globe : CircleHelp;
	return <Mark className="omp-provider-logo" aria-hidden="true" data-brand={key} />;
}
