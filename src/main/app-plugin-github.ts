import { APP_PLUGIN_PACKAGE_SUFFIX, type AppPluginPackage } from "../shared/app-plugins";
import { APP_PLUGIN_PACKAGE_LIMIT, parseAppPlugin } from "./app-plugin-store";
import { mainT } from "./i18n";

const GITHUB = "https://github.com";
const RAW = "https://raw.githubusercontent.com";
const RELEASE_HOSTS = { "release-assets.githubusercontent.com": true, "objects.githubusercontent.com": true };
const REDIRECT = new Set([301, 302, 303, 307, 308]);
const TIMEOUT_MS = 15_000;

function githubPackage(input: unknown): { url: URL; release: boolean; repository: boolean } {
	const invalid = () => new Error(mainT("appPlugins.githubInvalidUrl"));
	if (typeof input !== "string" || input.length > 2048) throw invalid();
	const address = input.trim();
	if (
		!/^https:\/\/(?:github\.com|raw\.githubusercontent\.com)\//i.test(address) ||
		/[\\?#\x00-\x20\x7f]/.test(address)
	)
		throw invalid();
	const url = new URL(address);
	const [owner, repositoryName, ...path] = url.pathname.slice(1).replace(/\/$/, "").split("/");
	if (!/^[\da-z-]+$/i.test(owner) || !/^[\da-z._-]+$/i.test(repositoryName ?? "") || path.some(part => !part))
		throw invalid();
	if (url.origin === GITHUB && path.length === 0) {
		const repo = repositoryName.replace(/\.git$/i, "");
		if (!repo || repo === "." || repo === "..") throw invalid();
		return {
			url: new URL(`${RAW}/${owner}/${repo}/HEAD/${repo}${APP_PLUGIN_PACKAGE_SUFFIX}`),
			release: false,
			repository: true,
		};
	}
	let filename: string;
	try {
		filename = decodeURIComponent(path.at(-1) ?? "");
	} catch {
		throw invalid();
	}
	if (
		url.pathname.endsWith("/") ||
		/[\\/]/.test(filename) ||
		!filename.endsWith(APP_PLUGIN_PACKAGE_SUFFIX) ||
		filename === APP_PLUGIN_PACKAGE_SUFFIX
	)
		throw invalid();
	if (url.origin === RAW && path.length >= 2) return { url, release: false, repository: false };
	if (url.origin !== GITHUB) throw invalid();
	if ((path[0] === "blob" || path[0] === "raw") && path.length >= 3) {
		return {
			url: new URL(`${RAW}/${owner}/${repositoryName}/${path.slice(1).join("/")}`),
			release: false,
			repository: false,
		};
	}
	if (path[0] === "releases" && path[1] === "download" && path.length >= 4)
		return { url, release: true, repository: false };
	throw invalid();
}

async function downloadPackage(url: URL, release: boolean): Promise<Buffer | null> {
	const controller = new AbortController();
	const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(TIMEOUT_MS)]);
	const options = {
		credentials: "omit",
		redirect: "manual",
		referrerPolicy: "no-referrer",
		cache: "no-store",
		signal,
	} satisfies RequestInit;
	try {
		let response = await fetch(url, options);
		// Only a named release download may redirect, and only once to GitHub's asset CDN.
		if (release && REDIRECT.has(response.status)) {
			const location = new URL(response.headers.get("location") ?? "", url);
			if (
				location.protocol !== "https:" ||
				location.port ||
				location.username ||
				location.password ||
				location.hash ||
				!Object.hasOwn(RELEASE_HOSTS, location.hostname) ||
				!location.pathname.startsWith("/github-production-release-asset-")
			)
				throw new Error("Invalid GitHub release asset redirect");
			void response.body?.cancel().catch(() => {});
			response = await fetch(location, options);
		}
		if (response.status === 404) return null;
		if (response.status !== 200 || !response.body) throw new Error("Invalid GitHub package response");
		if (Number(response.headers.get("content-length")) > APP_PLUGIN_PACKAGE_LIMIT)
			throw new Error("GitHub package exceeds 8 MiB");
		const reader = response.body.getReader();
		const chunks: Uint8Array[] = [];
		let size = 0;
		try {
			while (true) {
				const { done, value } = await reader.read();
				signal.throwIfAborted();
				if (done) break;
				size += value.byteLength;
				if (size > APP_PLUGIN_PACKAGE_LIMIT) throw new Error("GitHub package exceeds 8 MiB");
				chunks.push(value);
			}
		} finally {
			void reader.cancel().catch(() => {});
		}
		return Buffer.concat(chunks, size);
	} finally {
		controller.abort();
	}
}

export async function readGitHubAppPluginPackage(input: unknown): Promise<AppPluginPackage> {
	const { url, release, repository } = githubPackage(input);
	let bytes: Buffer | null;
	try {
		bytes = await downloadPackage(url, release);
	} catch {
		throw new Error(mainT("appPlugins.githubDownloadFailed"));
	}
	if (!bytes) throw new Error(mainT("appPlugins.githubNotFound"));
	try {
		return parseAppPlugin(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)));
	} catch {
		throw new Error(mainT(repository ? "appPlugins.githubNotFound" : "appPlugins.githubInvalidPackage"));
	}
}
