import type { AppPluginSdk } from "../../src/shared/app-plugin-sdk";

export type { AppPluginContext, AppPluginSdk } from "../../src/shared/app-plugin-sdk";
export type {
	AppPluginFetchResult,
	AppPluginManifest,
	AppPluginPackage,
	AppPluginSlot,
	AppPluginSurface,
} from "../../src/shared/app-plugins";

declare global {
	const wisa: AppPluginSdk;
	interface Window {
		readonly wisa: AppPluginSdk;
	}
}
