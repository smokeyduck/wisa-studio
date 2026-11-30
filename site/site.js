import { gsap } from "gsap";

const RELEASES = "https://github.com/smokeyduck/wisa-studio/releases";
const RELEASE_API = "https://api.github.com/repos/smokeyduck/wisa-studio/releases/latest";
const DOWNLOADS = [
	["arm64", '[data-omp-dmg="arm64"]', "macOS Apple Silicon"],
	["x64", '[data-omp-dmg="x64"]', "macOS Intel"],
	["win", "[data-omp-win]", "Windows x64 — trình cài đặt"],
	["portable", "[data-omp-portable]", "Windows x64 — portable"],
	["linux", "[data-omp-linux]", "Linux x64 — AppImage"],
	["deb", "[data-omp-deb]", "Linux x64 — Debian"],
];

// Asset names mirror electron-builder.yml and electron-builder.win.yml.
// Never guess a download URL: both the name and the API's URL must agree.
export function resolveRelease(release) {
	if (
		!release ||
		release.draft !== false ||
		release.prerelease !== false ||
		typeof release.tag_name !== "string" ||
		!/^v?\d+\.\d+\.\d+$/.test(release.tag_name) ||
		typeof release.published_at !== "string" ||
		!Number.isFinite(Date.parse(release.published_at)) ||
		!Array.isArray(release.assets)
	) {
		throw new Error("Invalid published release");
	}
	const tag = release.tag_name;
	const url = `${RELEASES}/tag/${encodeURIComponent(tag)}`;
	if (release.html_url !== url) throw new Error("Unexpected release origin");
	const version = tag.replace(/^v/, "");
	const names = {
		arm64: `wisa-studio-${version}-arm64.dmg`,
		x64: `wisa-studio-${version}-x64.dmg`,
		win: `wisa-studio-${version}-setup.exe`,
		portable: `wisa-studio-${version}-portable.exe`,
		linux: `wisa-studio-${version}.AppImage`,
		deb: `wisa-studio_${version}_amd64.deb`,
	};
	const assets = {};
	for (const [platform, name] of Object.entries(names)) {
		const expected = `${RELEASES}/download/${encodeURIComponent(tag)}/${encodeURIComponent(name)}`;
		const asset = release.assets.find(
			(item) =>
				item?.name === name &&
				item.state === "uploaded" &&
				Number.isFinite(item.size) &&
				item.size > 0 &&
				item.browser_download_url === expected,
		);
		if (asset) assets[platform] = asset.browser_download_url;
	}
	return { tag, url, publishedAt: release.published_at, assets };
}

function enhanceSite() {
	const english = document.documentElement.lang === "en";
	const cleanup = [];
	const on = (target, type, listener) => {
		target.addEventListener(type, listener);
		cleanup.push(() => target.removeEventListener(type, listener));
	};
	const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
	const animations = new Map();
	let watchingMotion = false;
	const settleMotion = () => {
		if (!motion.matches) return;
		for (const [element, tween] of animations) {
			tween.kill();
			element.style.removeProperty("opacity");
			element.style.removeProperty("transform");
		}
		animations.clear();
		stopWatchingMotion();
	};
	function stopWatchingMotion() {
		if (!watchingMotion) return;
		motion.removeEventListener("change", settleMotion);
		watchingMotion = false;
	}
	function animate(element, from, duration, delay = 0) {
		animations.get(element)?.kill();
		animations.delete(element);
		element.style.removeProperty("opacity");
		element.style.removeProperty("transform");
		if (motion.matches) return;
		const tween = gsap.fromTo(element, from, {
			opacity: 1,
			y: 0,
			duration,
			delay,
			ease: "power2.out",
			clearProps: "opacity,transform",
			onComplete: () => {
				animations.delete(element);
				if (!animations.size) stopWatchingMotion();
			},
		});
		animations.set(element, tween);
		if (!watchingMotion) {
			motion.addEventListener("change", settleMotion);
			watchingMotion = true;
		}
	}
	cleanup.push(() => {
		for (const [element, tween] of animations) {
			tween.kill();
			element.style.removeProperty("opacity");
			element.style.removeProperty("transform");
		}
		animations.clear();
		stopWatchingMotion();
	});

	const toggle = document.getElementById("menu-toggle");
	const menu = document.getElementById("site-menu");
	if (toggle && menu) {
		const setMenu = (open) => {
			toggle.setAttribute("aria-expanded", String(open));
			menu.toggleAttribute("data-open", open);
		};
		toggle.setAttribute("aria-controls", "site-menu");
		setMenu(false);
		on(toggle, "click", () => setMenu(toggle.getAttribute("aria-expanded") !== "true"));
		on(document, "keydown", (event) => {
			if (event.key !== "Escape" || toggle.getAttribute("aria-expanded") !== "true") return;
			setMenu(false);
			toggle.focus();
		});
		on(menu, "click", (event) => {
			if (event.target instanceof Element && event.target.closest("a[href]")) setMenu(false);
		});
		const desktop = window.matchMedia("(min-width: 800px)");
		on(desktop, "change", () => {
			if (desktop.matches) setMenu(false);
		});
	}

	const appearanceButtons = document.querySelectorAll("[data-appearance-toggle]");
	const setAppearance = (appearance) => {
		const light = appearance === "light";
		document.documentElement.dataset.appearance = light ? "light" : "dark";
		document.querySelector('meta[name="theme-color"]')?.setAttribute("content", light ? "#f6f5f1" : "#141414");
		for (const button of appearanceButtons) {
			button.setAttribute("aria-pressed", String(light));
			button.setAttribute("aria-label", english ? (light ? "Switch to dark appearance" : "Switch to light appearance") : (light ? "Chuyển sang giao diện tối" : "Chuyển sang giao diện sáng"));
		}
		for (const label of document.querySelectorAll("[data-appearance-label]")) {
			label.textContent = english ? (light ? "Light appearance" : "Dark appearance") : (light ? "Giao diện sáng" : "Giao diện tối");
		}
	};
	let savedAppearance;
	try {
		savedAppearance = localStorage.getItem("wisa-site-appearance");
	} catch {
		// The site remains usable when browser storage is blocked.
	}
	setAppearance(savedAppearance === "light" ? "light" : "dark");
	for (const button of appearanceButtons) {
		on(button, "click", () => {
			const next = document.documentElement.dataset.appearance === "light" ? "dark" : "light";
			setAppearance(next);
			try {
				localStorage.setItem("wisa-site-appearance", next);
			} catch {
				// This tab can still switch appearance without persistence.
			}
		});
	}

	const controls = document.querySelector("[data-preview-controls]");
	const image = document.getElementById("workspace-preview");
	const caption = document.getElementById("preview-caption");
	const panel = document.getElementById("preview-panel");
	const tabs = controls ? [...controls.querySelectorAll("[data-preview-tab]")] : [];
	if (controls && image && caption && panel && tabs.length) {
		panel.setAttribute("role", "tabpanel");
		panel.setAttribute("tabindex", "0");
		let request = 0;
		let pendingImage;
		const selectTab = (tab) => {
			for (const item of tabs) {
				item.setAttribute("aria-selected", String(item === tab));
				item.tabIndex = item === tab ? 0 : -1;
			}
			panel.setAttribute("aria-labelledby", tab.id);
		};
		const activate = (tab) => {
			const current = ++request;
			if (pendingImage) pendingImage.onload = pendingImage.onerror = null;
			if (tab.getAttribute("aria-selected") === "true") return;
			if (!tab.dataset.src || !tab.id) return;
			const preload = new Image();
			pendingImage = preload;
			preload.onload = () => {
				if (request !== current || !preload.naturalWidth) return;
				pendingImage = undefined;
				image.src = preload.src;
				image.alt = tab.dataset.alt || "";
				caption.textContent = tab.dataset.caption || "";
				selectTab(tab);
				animate(image, { opacity: 0.55 }, 0.2);
			};
			preload.onerror = () => {
				if (request === current) pendingImage = undefined;
			};
			preload.src = tab.dataset.src;
		};
		selectTab(tabs[0]);
		controls.hidden = false;
		for (const [index, tab] of tabs.entries()) {
			on(tab, "click", () => activate(tab));
			on(tab, "keydown", (event) => {
				let next;
				if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
				else if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
				else if (event.key === "Home") next = 0;
				else if (event.key === "End") next = tabs.length - 1;
				else return;
				event.preventDefault();
				for (const item of tabs) item.tabIndex = item === tabs[next] ? 0 : -1;
				tabs[next].focus();
				activate(tabs[next]);
			});
		}
		cleanup.push(() => {
			request++;
			if (pendingImage) pendingImage.onload = pendingImage.onerror = null;
		});
	}

	const status = document.getElementById("release-status");
	const setStatus = (text, href = `${RELEASES}/latest`) => {
		if (!status) return;
		status.setAttribute("aria-live", "polite");
		const link = document.createElement("a");
		link.href = href;
		link.textContent = english ? "View release on GitHub" : "Xem bản phát hành trên GitHub";
		status.replaceChildren(document.createTextNode(`${text} `), link);
	};
	const controller = new AbortController();
	cleanup.push(() => controller.abort());
	fetch(RELEASE_API, {
		headers: { accept: "application/vnd.github+json" },
		signal: controller.signal,
	})
		.then((response) => {
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
			return response.json();
		})
		.then(resolveRelease)
		.then((release) => {
			for (const element of document.querySelectorAll("[data-omp-version]")) element.textContent = release.tag;
			const date = new Date(release.publishedAt).toLocaleDateString(english ? "en-US" : "vi-VN", {
				day: "numeric", month: "long", year: "numeric",
			});
			for (const element of document.querySelectorAll("[data-omp-release-date]")) element.textContent = date;
			const missing = [];
			for (const [platform, selector, platformLabel] of DOWNLOADS) {
				const label = english && platform === "win" ? "Windows x64 — installer" : platformLabel;
				const anchors = document.querySelectorAll(selector);
				const asset = release.assets[platform];
				if (!asset && anchors.length) missing.push(label);
				for (const anchor of anchors) {
					anchor.href = asset || release.url;
					anchor.dataset.downloadState = asset ? "available" : "release";
					anchor.setAttribute("aria-label", english ? (asset ? `Download ${label} — ${release.tag}` : `View ${release.tag}: no ${label} package available`) : (asset ? `Tải ${label} — ${release.tag}` : `Xem bản phát hành ${release.tag}: chưa có tệp ${label}`));
					anchor.title = asset ? `${label} — ${release.tag}` : (english ? `No ${label} package; view release` : `Chưa có tệp ${label}; mở trang bản phát hành`);
				}
			}
			setStatus(
				english
					? (missing.length ? `Loaded ${release.tag}. No download for ${missing.join(", ")}; those buttons open the release page.` : `Downloads verified against the official ${release.tag} release on GitHub.`)
					: (missing.length ? `Đã đọc ${release.tag}. Chưa có tệp tải cho ${missing.join(", ")}; các nút tương ứng mở trang bản phát hành.` : `Đã xác nhận các tệp tải từ bản phát hành ${release.tag} trên GitHub.`),
				release.url,
			);
		})
		.catch(() => {
			if (!controller.signal.aborted) setStatus(english ? "Could not load release metadata. Download links still open GitHub so you can select a package." : "Không thể đọc nguồn bản phát hành. Các liên kết tải vẫn mở GitHub để bạn chọn tệp.");
		});
	document.documentElement.setAttribute("data-site-enhanced", "");

	for (const [index, element] of [...document.querySelectorAll(".hero-copy > [data-enter]")].slice(0, 4).entries()) {
		animate(element, { opacity: 0, y: 12 }, 0.42, index * 0.055);
	}
	const dispose = (event) => {
		// BFCache restores the same document and listeners; keep that page functional.
		if (event.persisted) return;
		for (const remove of cleanup) remove();
		window.removeEventListener("pagehide", dispose);
	};
	window.addEventListener("pagehide", dispose);
}

if (typeof document !== "undefined") enhanceSite();
