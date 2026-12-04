import { app } from "electron";
import Store from "electron-store";
import { detectLanguage } from "../shared/language-detect";
import { isLanguagePreference, type Language, type LanguagePreference } from "../shared/languages";
import { DE_MAIN_TEXT } from "./native-de";
import { ES_MAIN_TEXT } from "./native-es";
import { FR_MAIN_TEXT } from "./native-fr";
import { JA_MAIN_TEXT } from "./native-ja";
import { KO_MAIN_TEXT } from "./native-ko";
import { RU_MAIN_TEXT } from "./native-ru";
import { TH_MAIN_TEXT } from "./native-th";
import { VI_MAIN_TEXT } from "./native-vi";

export type MainLanguage = Language;

export type MainTextKey =
	| `pluginStudio.${"confirmTitle" | "applyMessage" | "applyDetail" | "apply" | "cancel" | "exportTitle" | "importTitle" | "bundle"}`
	| `appPlugins.${"importTitle" | "exportTitle" | "confirmTitle" | "installMessage" | "installDetail" | "install" | "installDisabledMessage" | "installDisabled" | "enableMessage" | "removeMessage" | "removeDetail" | "remove" | "cancel" | "githubInvalidUrl" | "githubNotFound" | "githubDownloadFailed" | "githubInvalidPackage"}`
	| `notch.${"title" | "open" | "allow" | "always" | "deny" | "empty" | "working" | "done" | "waiting" | "failed" | "activity" | "close" | "export" | "import" | "setup" | "idle" | "hideSession" | "mute" | "unmute" | "send" | "retrying" | "compacting" | "sessions" | "needsAttention" | "models" | "elapsed" | "source" | "provider" | "model"}`
	| `notchApp.${"confirmTitle" | "apply" | "allow" | "cancel" | "applyMessage" | "applyDetail" | "capabilityMessage" | "capabilityDetail" | "stop" | "revert" | "preview" | "restoreError" | "loadError"}`
	| "notchApp.storeError"
	| "browser.handoff.title"
	| "browser.handoff.body"
	| "crash.body"
	| "crash.close"
	| "crash.title"
	| "dialog.openProject"
	| "wallpaper.pick"
	| "wallpaper.media"
	| "wallpaper.importFailed"
	| "wallpaper.clearFailed"
	| "menu.about"
	| "menu.addToDictionary"
	| "menu.agentHub"
	| "menu.branchPicker"
	| "menu.capabilities"
	| "menu.closeTab"
	| "menu.closeWindow"
	| "menu.commandCenter"
	| "menu.contextReport"
	| "menu.debugConsole"
	| "menu.documentation"
	| "menu.edit"
	| "menu.exportHtml"
	| "menu.extensions"
	| "menu.forceReload"
	| "menu.file"
	| "menu.find"
	| "menu.findNext"
	| "menu.findPrevious"
	| "menu.handoff"
	| "menu.help"
	| "menu.hotkeys"
	| "menu.importSession"
	| "menu.inventory"
	| "menu.jobs"
	| "menu.memory"
	| "menu.modelPicker"
	| "menu.modelRoles"
	| "menu.modes"
	| "menu.newChatTab"
	| "menu.newSession"
	| "menu.newTab"
	| "menu.newWindow"
	| "menu.openProject"
	| "menu.prCenter"
	| "menu.providers"
	| "menu.reload"
	| "menu.reportIssue"
	| "menu.restartCore"
	| "menu.scheduledTasks"
	| "menu.session"
	| "menu.sessionInfo"
	| "menu.sessionTree"
	| "menu.settings"
	| "menu.shareSession"
	| "menu.stats"
	| "menu.togglePanel"
	| "menu.toggleSidebar"
	| "menu.tools"
	| "menu.usage"
	| "menu.view"
	| "menu.window"
	| "menu.workspaceChanges"
	| "menu.workspaceDirs"
	| "quit.keepWorking"
	| "quit.discardFiles"
	| "quit.unsavedFiles"
	| "quit.unsavedFilesBody"
	| "quit.quitAnyway"
	| "quit.runningTasks"
	| "quit.workingBody"
	| "quit.workingTitle"
	| "restart.body"
	| "restart.later"
	| "restart.now"
	| "restart.title"
	| "sidecar.restoreBlocked"
	| "tasks.notify.auth"
	| "tasks.notify.authBody"
	| "tasks.notify.blocked"
	| "tasks.notify.disabled"
	| "tasks.notify.disabledConfig"
	| "tasks.notify.disabledFailures"
	| "tasks.notify.done"
	| "tasks.notify.failed"
	| "tasks.notify.missed"
	| "tasks.notify.missedBody"
	| "tasks.notify.errorBody"
	| "tasks.notify.review"
	| "tasks.notify.verifyFailed"
	| "updates.downloadFailed"
	| "updates.hashMismatch"
	| "updates.installerMissing"
	| "updates.noResult"
	| "updates.openInstallerFailed"
	| "updates.unsupportedArchitecture";

const TEXT: Record<MainTextKey, Record<"en" | "zh", string>> = {
	"browser.handoff.title": { en: "BrowserOS needs your help", zh: "BrowserOS 需要您操作" },
	"browser.handoff.body": {
		en: "Finish the requested step in BrowserOS neo, then click Resume Agent in Wisa.",
		zh: "请在 BrowserOS neo 中完成所需操作，然后在 Wisa 中点击「恢复 Agent」。",
	},
	"sidecar.restoreBlocked": {
		en: "This session may still be open elsewhere. Close the other instance if needed, then restart the Agent.",
		zh: "此会话可能仍在其他实例中打开。如有需要，请关闭该实例，然后重启智能体。",
	},
	"appPlugins.importTitle": { en: "Import a Wisa Plugin", zh: "导入 Wisa 插件" },
	"appPlugins.exportTitle": { en: "Export Plugin source package", zh: "导出插件源码包" },
	"appPlugins.confirmTitle": { en: "Wisa — Plugin permissions", zh: "Wisa — 插件权限" },
	"appPlugins.installMessage": { en: "Install and enable {name}?", zh: "安装并启用 {name}？" },
	"appPlugins.installDisabledMessage": { en: "Install {name} without enabling it?", zh: "安装 {name} 但暂不启用？" },
	"appPlugins.installDisabled": { en: "Install disabled", zh: "安装但不启用" },
	"appPlugins.githubInvalidUrl": {
		en: "Enter an HTTPS GitHub repository URL or a link to a .wisa-app-plugin.json file or release asset.",
		zh: "请输入 GitHub HTTPS 仓库链接，或 .wisa-app-plugin.json 文件或发行资源链接。",
	},
	"appPlugins.githubNotFound": {
		en: "No Wisa Plugin package was found at this GitHub location. Check the project's README. If the project provides MCP, follow its separate MCP setup instructions.",
		zh: "此 GitHub 位置没有找到 Wisa 插件包。请查看项目的 README；如果项目提供 MCP，请按其独立的 MCP 配置指南操作。",
	},
	"appPlugins.githubDownloadFailed": {
		en: "Could not download the GitHub package (8 MiB limit).",
		zh: "无法下载 GitHub 插件包（上限 8 MiB）。",
	},
	"appPlugins.githubInvalidPackage": {
		en: "This file is not a valid Wisa Plugin package.",
		zh: "此文件不是有效的 Wisa 插件包。",
	},
	"appPlugins.installDetail": {
		en: "Author (self-declared): {author}\nVersion: {version}\nSurfaces:\n{surfaces}\n\nAllowed network origins:\n{origins}\n\nThis Plugin runs isolated from the Wisa interface. It cannot access Agent credentials, files or shell commands. It can send data to the listed origins. Its own saved data is not encrypted. An update replaces the installed version and requires this approval again. Only install sources you trust.",
		zh: "作者（自行声明）：{author}\n版本：{version}\n界面位置：\n{surfaces}\n\n允许访问的网络来源：\n{origins}\n\n插件与 Wisa 界面隔离运行，无法访问智能体凭据、文件或 shell 命令，但可向以上来源发送数据。插件自身保存的数据未经加密。更新会替换已安装版本，并需要重新确认。仅安装可信来源。",
	},
	"appPlugins.install": { en: "Install and enable", zh: "安装并启用" },
	"appPlugins.enableMessage": { en: "Enable {name}?", zh: "启用 {name}？" },
	"appPlugins.removeMessage": { en: "Remove {name}?", zh: "移除 {name}？" },
	"appPlugins.removeDetail": {
		en: "This removes the Plugin and its saved data. Your conversations and Agent Packs are not affected.",
		zh: "这将移除插件及其保存的数据，不影响对话或智能体包。",
	},
	"appPlugins.remove": { en: "Remove Plugin", zh: "移除插件" },
	"appPlugins.cancel": { en: "Cancel", zh: "取消" },
	"pluginStudio.confirmTitle": { en: "Wisa — Review Agent Pack", zh: "Wisa — 审核智能体包" },
	"pluginStudio.applyMessage": { en: "Install and activate {name}?", zh: "安装并启用 {name}？" },
	"pluginStudio.applyDetail": {
		en: "Agent Pack: {id}\nRevision: {revision}\n\nFiles:\n{files}\n\nExecutable/configuration files:\n{executable}\n\nInstalls in your Wisa user profile, available across projects. Agent extensions, hooks and MCP can execute code with your account's privileges; this is NOT a sandbox. Skills can influence the agent. Only apply source you trust. Executable changes may restart this tab's agent while retaining its conversation.",
		zh: "智能体包：{id}\n版本：{revision}\n\n文件：\n{files}\n\n可执行／配置文件：\n{executable}\n\n安装到 Wisa 用户配置，对各项目可用。智能体扩展、钩子和 MCP 可使用您的账户权限执行代码；这不是沙盒。技能可影响智能体行为。仅应用您信任的源码。可执行内容的更改可能重启当前标签页的智能体，但保留对话。",
	},
	"pluginStudio.apply": { en: "Install and activate", zh: "安装并启用" },
	"pluginStudio.cancel": { en: "Cancel", zh: "取消" },
	"pluginStudio.exportTitle": { en: "Export Agent Pack source", zh: "导出智能体包源码" },
	"pluginStudio.importTitle": { en: "Import Agent Pack source for review", zh: "导入智能体包源码以审核" },
	"pluginStudio.bundle": { en: "Agent Pack source bundle", zh: "智能体源码包" },
	"notchApp.storeError": {
		en: "Mini-app storage is unavailable. The original file was preserved. {detail}",
		zh: "迷你应用存储不可用。原文件已保留。{detail}",
	},
	"notchApp.confirmTitle": { en: "WISA STUDIO — Mini-app permission", zh: "WISA STUDIO — 迷你应用权限" },
	"notchApp.apply": { en: "Activate mini-app", zh: "启用迷你应用" },
	"notchApp.allow": { en: "Allow once", zh: "仅允许一次" },
	"notchApp.cancel": { en: "Cancel", zh: "取消" },
	"notchApp.applyMessage": { en: "Activate {name}?", zh: "启用 {name}？" },
	"notchApp.applyDetail": {
		en: "App: {id}\nRevision: {revision}\nThis replaces the current notch mini-app. HTML cannot authorize this change.",
		zh: "应用：{id}\n版本：{revision}\n将替换当前刘海迷你应用。HTML 不能授权此更改。",
	},
	"notchApp.capabilityMessage": { en: "{name} requests {capability}", zh: "{name} 请求 {capability}" },
	"notchApp.capabilityDetail": {
		en: "App: {id}\nRevision: {revision}\nRequest: {request}\nAllow this exact invocation only?",
		zh: "应用：{id}\n版本：{revision}\n请求：{request}\n是否仅允许本次具体操作？",
	},
	"notchApp.stop": { en: "Stop", zh: "停止" },
	"notchApp.revert": { en: "Close preview / revert", zh: "关闭预览／还原" },
	"notchApp.preview": { en: "Preview", zh: "预览" },
	"notchApp.restoreError": { en: "The mini-app could not be restored.", zh: "无法恢复迷你应用。" },
	"notchApp.loadError": { en: "The mini-app could not be loaded.", zh: "无法加载迷你应用。" },
	"notch.title": { en: "Notch", zh: "刘海" },
	"notch.open": { en: "Open session", zh: "打开会话" },
	"notch.allow": { en: "Allow", zh: "允许" },
	"notch.always": { en: "Always allow", zh: "始终允许" },
	"notch.deny": { en: "Deny", zh: "拒绝" },
	"notch.empty": { en: "No active sessions", zh: "没有活动会话" },
	"notch.working": { en: "Working", zh: "运行中" },
	"notch.done": { en: "Done", zh: "已完成" },
	"notch.waiting": { en: "Needs you", zh: "需要回应" },
	"notch.failed": { en: "Failed", zh: "失败" },
	"notch.activity": { en: "Activity", zh: "活动" },
	"notch.close": { en: "Hide Notch", zh: "隐藏刘海" },
	"notch.export": { en: "Export Notch setup", zh: "导出刘海配置" },
	"notch.import": { en: "Import Notch setup", zh: "导入刘海配置" },
	"notch.setup": { en: "Notch setup", zh: "刘海配置" },
	"notch.idle": { en: "Idle", zh: "空闲" },
	"notch.hideSession": { en: "Hide session", zh: "隐藏会话" },
	"notch.mute": { en: "Mute sounds", zh: "关闭声音" },
	"notch.unmute": { en: "Unmute sounds", zh: "开启声音" },
	"notch.send": { en: "Send", zh: "发送" },
	"notch.retrying": { en: "Retrying", zh: "重试中" },
	"notch.compacting": { en: "Compacting context", zh: "压缩上下文" },
	"notch.sessions": { en: "Sessions", zh: "会话" },
	"notch.needsAttention": { en: "Needs attention", zh: "需要处理" },
	"notch.models": { en: "Models", zh: "模型" },
	"notch.elapsed": { en: "Elapsed", zh: "已用时间" },
	"notch.source": { en: "Source", zh: "来源" },
	"notch.provider": { en: "Provider", zh: "提供商" },
	"notch.model": { en: "Model", zh: "模型" },
	"dialog.openProject": { en: "Open project", zh: "打开项目" },
	"wallpaper.pick": { en: "Choose wallpaper", zh: "选择背景" },
	"wallpaper.media": { en: "Images and videos", zh: "图片和视频" },
	"wallpaper.importFailed": {
		en: "Could not import wallpaper. Choose a supported image up to 50 MiB or video up to 1 GiB.",
		zh: "无法导入背景。请选择支持的图片（不超过 50 MiB）或视频（不超过 1 GiB）。",
	},
	"wallpaper.clearFailed": { en: "Could not reset the wallpaper.", zh: "无法重置背景。" },
	"menu.about": { en: "About Wisa", zh: "关于 Wisa" },
	"menu.addToDictionary": { en: "Add to dictionary", zh: "添加到词典" },
	"menu.closeTab": { en: "Close Tab", zh: "关闭标签页" },
	"menu.closeWindow": { en: "Close Window", zh: "关闭窗口" },
	"menu.commandCenter": { en: "Command Center", zh: "命令中心" },
	"menu.capabilities": { en: "Wisa Capabilities", zh: "Wisa 能力" },
	"menu.importSession": { en: "Import Session", zh: "导入会话" },
	"menu.branchPicker": { en: "Branch from Message", zh: "从消息分支" },
	"menu.sessionTree": { en: "Session Tree", zh: "会话树" },
	"menu.modelPicker": { en: "Select Model", zh: "选择模型" },
	"menu.usage": { en: "Usage", zh: "用量" },
	"menu.workspaceChanges": { en: "Git Changes", zh: "Git 变更" },
	"menu.restartCore": { en: "Restart OMP Core", zh: "重启 OMP Core" },
	"menu.contextReport": { en: "Context Report", zh: "上下文报告" },
	"menu.debugConsole": { en: "Debug Console", zh: "调试控制台" },
	"menu.documentation": { en: "Documentation", zh: "文档" },
	"menu.edit": { en: "Edit", zh: "编辑" },
	"menu.find": { en: "Find…", zh: "查找…" },
	"menu.findNext": { en: "Find Next", zh: "查找下一个" },
	"menu.findPrevious": { en: "Find Previous", zh: "查找上一个" },
	"menu.exportHtml": { en: "Export HTML", zh: "导出 HTML" },
	"menu.file": { en: "File", zh: "文件" },
	"menu.handoff": { en: "Handoff", zh: "交接（Handoff）" },
	"menu.help": { en: "Help", zh: "帮助" },
	"menu.hotkeys": { en: "Keyboard Shortcuts", zh: "键盘快捷键" },
	"menu.jobs": { en: "Jobs", zh: "任务" },
	"menu.agentHub": { en: "Agent Hub", zh: "代理中心" },
	"menu.memory": { en: "Memory", zh: "记忆" },
	"menu.extensions": { en: "Extensions", zh: "扩展" },
	"menu.inventory": { en: "Agent Packs & Resources", zh: "智能体包与资源" },
	"menu.modes": { en: "Modes", zh: "模式" },
	"menu.modelRoles": { en: "Model Roles", zh: "模型角色" },
	"crash.body": {
		en: "This window's renderer has crashed repeatedly and cannot recover on its own. The failure was written to the runtime log ({logPath}) - restarting may help, and reporting the log via Help → Report an Issue helps us fix it.",
		zh: "窗口渲染进程反复崩溃且无法自行恢复。故障已写入运行日志({logPath})- 重启可能有用,也可以通过「帮助 → 反馈问题」把日志提交给我们。",
	},
	"crash.close": { en: "Close", zh: "关闭" },
	"crash.title": { en: "Wisa window crashed", zh: "Wisa 窗口崩溃" },
	"menu.newChatTab": { en: "New Chat Tab", zh: "新建聊天标签页" },
	"menu.newSession": { en: "New Session", zh: "新建会话" },
	"menu.newTab": { en: "New Tab", zh: "新建标签页" },
	"menu.newWindow": { en: "New Window", zh: "新建窗口" },
	"menu.openProject": { en: "Open Project…", zh: "打开项目…" },
	"menu.prCenter": { en: "PR Center", zh: "PR 中心" },
	"menu.providers": { en: "Providers & Login", zh: "提供商与登录" },
	"menu.reload": { en: "Reload", zh: "重新加载" },
	"menu.reportIssue": { en: "Report an Issue…", zh: "反馈问题…" },
	"menu.session": { en: "Session", zh: "会话" },
	"menu.sessionInfo": { en: "Session Info", zh: "会话信息" },
	"menu.shareSession": { en: "Share Session", zh: "分享会话" },
	"menu.settings": { en: "Settings…", zh: "设置…" },
	"menu.stats": { en: "Session Stats", zh: "会话统计" },
	"menu.togglePanel": { en: "Show Right Sidebar", zh: "显示右侧边栏" },
	"menu.toggleSidebar": { en: "Toggle Sidebar", zh: "显示或隐藏侧边栏" },
	"menu.tools": { en: "Tools", zh: "工具" },
	"menu.view": { en: "View", zh: "视图" },
	"menu.window": { en: "Window", zh: "窗口" },
	"menu.workspaceDirs": { en: "Workspace Directories", zh: "工作区目录" },
	"menu.scheduledTasks": { en: "Scheduled Tasks", zh: "定时任务" },
	"quit.runningTasks": {
		en: "{count} scheduled task run(s) are still working. Quitting cancels them.",
		zh: "仍有 {count} 个定时任务正在运行。退出会取消它们。",
	},
	"tasks.notify.done": { en: "{title} finished", zh: "{title} 已完成" },
	"tasks.notify.review": { en: "{title} needs review", zh: "{title} 需要审查" },
	"tasks.notify.failed": { en: "{title} failed", zh: "{title} 失败了" },
	"tasks.notify.verifyFailed": { en: "{title}: check failed", zh: "{title}：检查未通过" },
	"tasks.notify.blocked": { en: "{title} could not start", zh: "{title} 无法启动" },
	"tasks.notify.missed": { en: "{title} missed a run", zh: "{title} 错过了一次运行" },
	"tasks.notify.errorBody": {
		en: "Open the task to see what went wrong.",
		zh: "打开任务查看出错原因。",
	},
	"tasks.notify.missedBody": {
		en: "Wisa was closed or the computer was asleep when it was due.",
		zh: "到点时 Wisa 未运行或电脑处于睡眠状态。",
	},
	"tasks.notify.disabled": { en: "{title} was switched off", zh: "{title} 已停用" },
	"tasks.notify.disabledFailures": {
		en: "It failed three times in a row. Fix it, then turn it back on.",
		zh: "它连续失败了三次。修复后再重新启用。",
	},
	"tasks.notify.disabledConfig": {
		en: "It could not start three times in a row. Check its folder and model.",
		zh: "它连续三次无法启动。请检查文件夹和模型。",
	},
	"tasks.notify.auth": { en: "{title} needs you to sign in", zh: "{title} 需要重新登录" },
	"tasks.notify.authBody": {
		en: "The provider rejected the credentials. Sign in again, then run the task.",
		zh: "服务商拒绝了凭据。请重新登录后再运行该任务。",
	},
	"menu.forceReload": { en: "Force reload", zh: "强制重新加载" },
	"quit.keepWorking": { en: "Keep working", zh: "继续工作" },
	"quit.discardFiles": { en: "Discard file changes", zh: "放弃文件修改" },
	"quit.unsavedFiles": { en: "Files have unsaved changes", zh: "文件有未保存的修改" },
	"quit.unsavedFilesBody": {
		en: "Closing or reloading will discard edits in the file editor. Keep working to save your changes first.",
		zh: "关闭或重新加载将丢弃文件编辑器中的修改。选择继续工作可先保存修改。",
	},
	"quit.quitAnyway": { en: "Quit anyway", zh: "仍要退出" },
	"quit.workingBody": {
		en: "{working} of {total} sessions are still working in {windows} window(s). Quitting stops them and their agents.",
		zh: "仍有 {working}/{total} 个会话正在 {windows} 个窗口中工作。退出会中止它们及其代理。",
	},
	"quit.workingTitle": { en: "Sessions are still running", zh: "仍有会话在运行" },
	"restart.body": {
		en: "Wisa's installed files were replaced while it was running, so this window can no longer load them reliably. {working} of {total} sessions are still working.",
		zh: "Wisa 运行期间安装文件已被替换，窗口无法可靠地加载它们。仍有 {working}/{total} 个会话正在工作。",
	},
	"restart.later": { en: "Later", zh: "稍后再说" },
	"restart.now": { en: "Restart now", zh: "立即重启" },
	"restart.title": { en: "Restart to finish updating", zh: "重启以完成更新" },
	"updates.downloadFailed": {
		en: "The installer download failed.",
		zh: "安装程序下载失败。",
	},
	"updates.hashMismatch": {
		en: "The downloaded installer failed SHA-512 verification and was removed.",
		zh: "下载的安装程序未通过 SHA-512 校验，已被删除。",
	},
	"updates.installerMissing": {
		en: "This release does not include the required installer for this Mac.",
		zh: "此版本不包含当前 Mac 所需的安装程序。",
	},
	"updates.noResult": {
		en: "Update check completed without a result.",
		zh: "更新检查已完成，但未返回结果。",
	},
	"updates.openInstallerFailed": {
		en: "The installer was downloaded, but macOS could not open it.",
		zh: "安装程序已下载，但 macOS 无法打开。",
	},
	"updates.unsupportedArchitecture": {
		en: "This Mac architecture does not have a supported installer.",
		zh: "当前 Mac 架构没有受支持的安装程序。",
	},
};

let prefs: Store<{ language?: LanguagePreference }> | undefined;

export function getMainLanguagePreference(): LanguagePreference | undefined {
	prefs ??= new Store({ name: "prefs" });
	const stored = prefs.get("language");
	return isLanguagePreference(stored) ? stored : undefined;
}

export function getMainLanguage(): MainLanguage {
	const preference = getMainLanguagePreference();
	return preference && preference !== "auto" ? preference : getSystemLanguage();
}

export function getSystemLanguage(): MainLanguage {
	return detectLanguage({
		// OS preference order is authoritative; region/time zone do not select UI language.
		locale: app.getLocale(),
		locales: app.getPreferredSystemLanguages(),
	});
}

/** Additional languages live in native-*.ts tables; en/zh are columns of TEXT. */
function textFor(language: MainLanguage, key: MainTextKey): string {
	switch (language) {
		case "de":
			return DE_MAIN_TEXT[key];
		case "es":
			return ES_MAIN_TEXT[key];
		case "fr":
			return FR_MAIN_TEXT[key];
		case "ja":
			return JA_MAIN_TEXT[key];
		case "ko":
			return KO_MAIN_TEXT[key];
		case "ru":
			return RU_MAIN_TEXT[key];
		case "th":
			return TH_MAIN_TEXT[key];
		case "vi":
			return VI_MAIN_TEXT[key];
		default:
			return TEXT[key][language];
	}
}

export function mainT(
	key: MainTextKey,
	language = getMainLanguage(),
	params?: Record<string, string | number>,
): string {
	const text = textFor(language, key);
	if (!params) return text;
	return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}
