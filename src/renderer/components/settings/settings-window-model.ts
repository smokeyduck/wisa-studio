import { GUI_DISPLAY_BOOL_FIELDS, GUI_DISPLAY_LEGACY_PATHS } from "../../lib/display-preferences";
/**
 * SettingsWindow model: launch-profile field constants, tab id constants,
 * and nav-group metadata. Extracted verbatim from SettingsWindow.tsx.
 */

import type { SettingProvenance } from "../../../shared/rpc-types";
import type { TabItem } from "../common";
import { GENERAL_SCHEMA_TABS, GUI_TAB_ID, isSettingSupportedInGui } from "./settings-schema-utils";

export { GUI_TAB_ID };

export type LoadState = "loading" | "error" | "ready";

/** Launch-profile text fields that commit on blur (checkboxes/chips apply immediately). */
export type LaunchTextField = "systemPrompt" | "appendSystemPrompt" | "config";
export const LAUNCH_TEXT_FIELDS: readonly LaunchTextField[] = ["systemPrompt", "appendSystemPrompt", "config"];
/** Prompt fields keep whitespace verbatim (the CLI takes the literal value); the rest trim. */
export const LAUNCH_VERBATIM_FIELDS: Record<string, true> = { systemPrompt: true, appendSystemPrompt: true };

export interface SettingsResponseData {
	values?: Record<string, unknown>;
	provenance?: Record<string, SettingProvenance>;
	advisorEnabled?: boolean;
	advisorActive?: boolean;
}

export const SKILLS_TAB_ID = "skills";
export const MCP_TAB_ID = "mcp";
export const RESOURCES_TAB_ID = "resources";
export const HOOKS_TAB_ID = "hooks";
export const COMMANDS_TAB_ID = "commands";
export const SSH_TAB_ID = "ssh";
export const UPDATES_TAB_ID = "updates";
export const NOTCH_TAB_ID = "notch";
export const OFFICE_TAB_ID = "office";
/** Settings without UI metadata (advanced): searchable flat list. */
export const ADVANCED_TAB_ID = "advanced";
export const SHORTCUTS_TAB_ID = "shortcuts";
export const APP_HELP_TAB_ID = "app-help";
export const ABOUT_TAB_ID = "about";

export const MANAGEMENT_TAB_IDS = new Set([
	SKILLS_TAB_ID,
	MCP_TAB_ID,
	RESOURCES_TAB_ID,
	HOOKS_TAB_ID,
	COMMANDS_TAB_ID,
	SSH_TAB_ID,
	OFFICE_TAB_ID,
	UPDATES_TAB_ID,
]);

/** Master-detail pages whose panes scroll on their own, sized to the window. */
export const FILL_HEIGHT_TAB_IDS = new Set([SKILLS_TAB_ID, RESOURCES_TAB_ID, SSH_TAB_ID]);

export function isAgentSchemaTab(tab: string, schema: { tabs: { id: string }[] } | null): boolean {
	if (schema?.tabs.some(schemaTab => schemaTab.id === tab)) return true;
	return (
		!MANAGEMENT_TAB_IDS.has(tab) &&
		tab !== GUI_TAB_ID &&
		tab !== SHORTCUTS_TAB_ID &&
		tab !== NOTCH_TAB_ID &&
		tab !== APP_HELP_TAB_ID &&
		tab !== ABOUT_TAB_ID &&
		tab !== ADVANCED_TAB_ID
	);
}

export const SEARCHABLE_MANAGEMENT_TAB_IDS = new Set([
	SKILLS_TAB_ID,
	MCP_TAB_ID,
	RESOURCES_TAB_ID,
	HOOKS_TAB_ID,
	COMMANDS_TAB_ID,
]);

export interface SettingsNavGroup {
	id: "experience" | "models" | "tasks" | "tools" | "extensions" | "memory" | "system";
	items: TabItem[];
}

/** Stable page ids preserve commands and deep links while navigation follows user intent. */
export function buildSettingsNavGroups(
	schema: {
		tabs: { id: string; label: string }[];
		entries: { path?: string; tab?: string; tuiOnly?: boolean }[];
	} | null,
): SettingsNavGroup[] {
	const groups: SettingsNavGroup[] = [
		{
			id: "experience",
			items: [
				{ id: GUI_TAB_ID, label: "General" },
				{ id: NOTCH_TAB_ID, label: "Notch" },
				{ id: OFFICE_TAB_ID, label: "Office" },
				{ id: SHORTCUTS_TAB_ID, label: "Keyboard shortcuts" },
				{ id: APP_HELP_TAB_ID, label: "App & help" },
			],
		},
		{ id: "models", items: [] },
		{ id: "tasks", items: [] },
		{ id: "tools", items: [] },
		{
			id: "extensions",
			items: [
				{ id: SKILLS_TAB_ID, label: "Skills" },
				{ id: MCP_TAB_ID, label: "MCP" },
				{ id: RESOURCES_TAB_ID, label: "Agent Packs & resources" },
				{ id: HOOKS_TAB_ID, label: "Hooks" },
				{ id: COMMANDS_TAB_ID, label: "Commands" },
			],
		},
		{ id: "memory", items: [] },
		{
			id: "system",
			items: [
				{ id: SSH_TAB_ID, label: "SSH Hosts" },
				{ id: UPDATES_TAB_ID, label: "Updates" },
				{ id: ADVANCED_TAB_ID, label: "Agent advanced" },
			],
		},
	];
	const owners: Record<string, SettingsNavGroup["id"]> = {
		model: "models",
		providers: "models",
		context: "tasks",
		tasks: "tasks",
		files: "tools",
		shell: "tools",
		tools: "tools",
		memory: "memory",
	};
	for (const tab of schema?.tabs ?? []) {
		if (GENERAL_SCHEMA_TABS.has(tab.id)) continue;
		if (!schema?.entries.some(entry => entry.tab === tab.id && isSettingSupportedInGui(entry))) continue;
		groups.find(group => group.id === (owners[tab.id] ?? "system"))?.items.push(tab);
	}
	groups.find(group => group.id === "system")?.items.push({ id: ABOUT_TAB_ID, label: "About & author" });
	return groups.filter(group => group.items.length > 0);
}

export const APP_HELP_DESTINATIONS = [
	{
		id: "capabilities",
		labelKey: "sidebar.navigation.capabilities",
		descriptionKey: "settings.capabilities.description",
		action: "openCapabilitiesPage",
		aliases: "capabilities wisa features",
	},
	{
		id: "providersAndLogin",
		labelKey: "titlebar.providers",
		descriptionKey: "cmd.providers.desc",
		action: "openProviders",
		aliases: "provider login sign in auth",
	},
	{
		id: "feedback",
		labelKey: "titlebar.feedback",
		descriptionKey: "titlebar.feedbackHint",
		action: "openFeedback",
		aliases: "feedback report bug suggest feature github",
	},
] as const;

/** Search metadata points to existing controls; it does not create a second settings store. */
export const GUI_SETTING_SEARCH_ITEMS = [
	...GUI_DISPLAY_BOOL_FIELDS.map((id, index) => ({
		id,
		labelKey: `settings.display.${id}` as const,
		aliases: `${GUI_DISPLAY_LEGACY_PATHS[index]} display 显示 偏好`,
	})),
	{
		id: "collapseLargePastes",
		labelKey: "settings.gui.collapseLargePastes",
		aliases: "collapseLargePastes paste marker fold expand 粘贴 折叠 展开 вставка",
	},
	{
		id: "pasteMenuThreshold",
		labelKey: "settings.display.pasteMenuThreshold",
		aliases: "paste.largeMenuThreshold paste 粘贴 阈值",
	},
	{ id: "theme", labelKey: "settings.gui.theme", aliases: "theme dark light 主题 明暗" },
	{ id: "followAgentTheme", labelKey: "settings.gui.followAgentTheme", aliases: "theme override 主题 覆盖" },
	{
		id: "readability",
		labelKey: "settings.gui.readability",
		aliases: "compactDensity colorBlindMode compact density color blind 紧凑 密度 色盲",
	},
	{ id: "fontSize", labelKey: "settings.gui.fontSize", aliases: "fontSize font size 字号 字体" },
	{
		id: "configEditor",
		labelKey: "settings.gui.configEditor",
		aliases: "configuration editor models.yml Sublime Text TextEdit 配置 文本编辑",
	},
	{ id: "panelDefault", labelKey: "settings.gui.panelDefault", aliases: "panelTab sidebar panel 侧栏 面板" },
	{
		id: "tabStrip",
		labelKey: "settings.gui.tabStrip",
		aliases: "tabWidth tabRows tab tabs width rows wrap 页签 标签页 宽度 多行 вкладки ширина",
	},
	{
		id: "sidebarQuotas",
		labelKey: "settings.gui.sidebarQuotas",
		aliases: "sidebarQuotas quota usage limit sidebar 配额 用量 侧边栏 квоты",
	},
	{
		id: "confirmSessionDelete",
		labelKey: "settings.gui.confirmSessionDelete",
		aliases: "confirmSessionDelete delete drop confirm session 删除 确认 会话 удалить подтверждение ลบ",
	},
	{
		id: "notifications",
		labelKey: "settings.gui.notifications",
		aliases: "notifications notify focused focus 通知 聚焦 前台 уведомления фокус",
	},
	{
		id: "networkLookup",
		labelKey: "settings.gui.networkLookup",
		aliases: "network ISP ASN provider VNPT Viettel FPT internet privacy nhà mạng 网络 运营商 сеть провайдер เครือข่าย",
	},
	{
		id: "office",
		tabId: OFFICE_TAB_ID,
		labelKey: "settings.tabs.office",
		aliases: "office workspace mascot floor plan theme animation import export văn phòng linh vật mặt bằng",
	},
	{
		id: "agentNotch",
		tabId: NOTCH_TAB_ID,
		labelKey: "notch.title",
		aliases:
			"agentNotch notch island tai thỏ computer màn hình approval display widgets builder sessions clock note activity agents claude codex cursor gemini copilot opencode custom connect import export width opacity background foreground accent phê duyệt tiện ích bố cục kết nối nhập xuất 刘海 组件 时钟 便笺 连接 导入 导出 вырез виджеты подключение импорт экспорт รอยบาก วิดเจ็ต เชื่อมต่อ นำเข้า ส่งออก",
	},
	{
		id: "thinkingExpanded",
		labelKey: "settings.gui.thinkingExpanded",
		aliases: "thinkingExpanded reasoning thinking 思考 推理",
	},
	{ id: "lineNumbers", labelKey: "codeblock.lineNumbers", aliases: "codeLineNumbers code lines 代码 行号" },
	{
		id: "proxy",
		labelKey: "settings.gui.proxy",
		aliases:
			"proxyUrl proxyDirect proxy socks network direct bypass kết nối trực tiếp bỏ qua proxy 代理 网络 直连 绕过",
		tabId: ADVANCED_TAB_ID,
	},
	{
		id: "shortcuts",
		tabId: SHORTCUTS_TAB_ID,
		labelKey: "settings.tabs.shortcuts",
		aliases:
			"keymapOverrides keymapDisabled keyboard shortcuts hotkeys keybindings keys 快捷键 键盘 按键 горячие клавиши сочетания",
	},
	...APP_HELP_DESTINATIONS.map(item => ({ ...item, tabId: APP_HELP_TAB_ID })),
	{
		id: "about",
		tabId: ABOUT_TAB_ID,
		labelKey: "settings.tabs.about",
		aliases:
			"about author profile github smokeyduck facebook quochung.truong.1910 donate donation coffee cafe ca phe giới thiệu tác giả hồ sơ cà phê 介绍 作者 捐赠 咖啡 автор профиль поддержать кофе ผู้พัฒนา กาแฟ",
	},
	{
		id: "launch",
		tabId: ADVANCED_TAB_ID,
		labelKey: "settings.launch.title",
		aliases: "launchProfiles launch systemPrompt config 启动 参数 工作区",
	},
] as const;
