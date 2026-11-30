#!/usr/bin/env bun
// GitHub Pages is a static artifact: no CDN, React runtime, or release pin in HTML.
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createCssMaterialTokens } from "open-glass-ui";
import sharp from "sharp";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(root, "site");
const output = join(root, "dist/site");
const assets = join(output, "assets");
await rm(output, { recursive: true, force: true });
await mkdir(assets, { recursive: true });
for (const name of ["index.html", "en", "styles.css", "robots.txt", "sitemap.xml", "llms.txt", "llms-full.txt", "downloads.json", ".nojekyll", "phone"]) {
	await cp(join(source, name), join(output, name), { recursive: true });
}
for (const name of ["split-view.webp", "context-breakdown.webp", "scheduled-tasks.webp"]) {
	await cp(join(source, "assets", name), join(assets, name));
}
const englishAssets = join(assets, "en");
await mkdir(englishAssets, { recursive: true });
for (const [screenshot, name] of [
	["01-conversation.png", "conversation.webp"],
	["11-split.png", "split-view.webp"],
	["08-context.png", "context-breakdown.webp"],
	["14-tasks.png", "scheduled-tasks.webp"],
]) {
	await sharp(join(root, "docs/screenshots/en", screenshot)).webp({ quality: 88 }).toFile(join(englishAssets, name));
}
const result = await Bun.build({
	entrypoints: [join(source, "site.js")],
	outdir: assets,
	target: "browser",
	format: "esm",
	minify: true,
	banner: "/*! GSAP 3.15.1 | Copyright 2008-2026 GreenSock | https://gsap.com/standard-license */",
});
if (!result.success) throw new AggregateError(result.logs, "Website bundle failed");

const glass = ["dark", "light"].map(tone => {
	const tokens = createCssMaterialTokens({ material: "regular", tone, design: "liquid", frost: 0.55 });
	return `:root[data-appearance="${tone}"]{${Object.entries(tokens).map(([name, value]) => `${name}:${value};`).join("")}}`;
}).join("\n");
await writeFile(join(assets, "glass.css"), `/* OpenGlass UI material recipes; MIT, see third-party-notices.txt. */\n${glass}\n:root{--site-glass-shadow:var(--ogui-material-shadow);--site-glass-highlight:var(--ogui-material-highlight);--site-glass-filter:var(--ogui-material-filter)}\n`);

const fontRoot = join(root, "node_modules/@fontsource-variable/inter");
for (const subset of ["latin", "vietnamese"]) {
	await cp(join(fontRoot, `files/inter-${subset}-wght-normal.woff2`), join(assets, `inter-${subset}.woff2`));
}
await sharp(join(root, "src/renderer/assets/wisa-mark.png")).resize({ width: 360 }).png().toFile(join(assets, "wisa-mark.png"));
await sharp(join(root, "resources/icon.png")).resize(180, 180).png().toFile(join(assets, "app-icon.png"));
await sharp(join(root, "resources/icon.png")).resize(32, 32).png().toFile(join(assets, "favicon.png"));
await sharp(join(source, "assets/workspace-current.png")).webp({ quality: 88 }).toFile(join(assets, "workspace-current.webp"));
const preview = await sharp(join(source, "assets/workspace-current.png")).resize(816, 567).png().toBuffer();
const mark = await sharp(join(root, "src/renderer/assets/wisa-mark.png")).resize({ width: 100 }).png().toBuffer();
const title = Buffer.from(`<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg"><rect width="1200" height="630" fill="#141414"/><path d="M56 552H1144" stroke="#484641"/><g fill="#f0eee9" font-family="Arial, sans-serif"><text x="56" y="96" font-size="28">Wisa / by AskWisa</text><text x="56" y="222" font-size="52">Không gian</text><text x="56" y="290" font-size="52">làm việc cho</text><text x="56" y="358" font-size="52">AI Agent.</text><text x="56" y="500" font-size="18" fill="#d3c39a">macOS · Windows · Linux</text><text x="56" y="594" font-size="18" fill="#b8b6b0">10 ngôn ngữ · Provider do bạn chọn</text></g></svg>`);
await sharp(title).composite([{ input: preview, left: 500, top: 152 }, { input: mark, left: 1044, top: 48 }]).png().toFile(join(assets, "wisa-studio-og.png"));
const englishTitle = Buffer.from(`<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg"><rect width="1200" height="630" fill="#141414"/><path d="M56 552H1144" stroke="#484641"/><g fill="#f0eee9" font-family="Arial, sans-serif"><text x="56" y="96" font-size="28">Wisa / by AskWisa</text><text x="56" y="222" font-size="48">AI agents.</text><text x="56" y="290" font-size="48">Your models.</text><text x="56" y="358" font-size="48">One workspace.</text><text x="56" y="500" font-size="18" fill="#d3c39a">macOS · Windows · Linux</text><text x="56" y="594" font-size="18" fill="#b8b6b0">Parallel sessions · MCP · Browser &amp; desktop tools</text></g></svg>`);
const englishPreview = await sharp(join(root, "docs/screenshots/en/01-conversation.png")).resize(816, 544).png().toBuffer();
await sharp(englishTitle).composite([{ input: englishPreview, left: 500, top: 152 }, { input: mark, left: 1044, top: 48 }]).png().toFile(join(assets, "wisa-studio-og-en.png"));
const notices = [
	"Wisa website — third-party notices\n",
	"OpenGlass UI 0.5.1 — https://github.com/moekoelueker/open-glass-ui\n" + await readFile(join(root, "node_modules/open-glass-ui/LICENSE"), "utf8"),
	"Inter variable font — https://rsms.me/inter/\n" + await readFile(join(fontRoot, "LICENSE"), "utf8"),
	"GSAP 3.15.1 — https://gsap.com\nCopyright 2008-2026, GreenSock. All rights reserved.\nSubject to the Standard No Charge GSAP License: https://gsap.com/standard-license\n",
	"Design process adapted from unslop by Damir Sokolovsky (@heydamir).\nhttps://heydamir.design/unslop\nLicensed under CC BY 4.0: https://creativecommons.org/licenses/by/4.0/\nChanges: Wisa-specific composition, typography, graphite/champagne palette, product imagery and motion.\nNo endorsement is implied.\n",
];
await writeFile(join(assets, "third-party-notices.txt"), notices.join("\n---\n\n"));
console.log(`Static website built: ${output}`);
