# Wisa — AskWisa 推出的桌面 AI 智能体工作区

[English overview](README.md) · [English guide](README.en.md) · [Tiếng Việt](README.vi.md) · **中文**

在一个桌面工作区中处理代码、文件、网页和应用。连接自己的模型提供商，并行运行多个会话，用分屏比较工作，同时查看上下文、token 用量、缓存和费用。应用名称仍为 **Wisa**；仓库和发布文件保留 `wisa-studio` 名称。

**[下载](https://github.com/smokeyduck/wisa-studio/releases/latest)** · [界面截图](README.md#screenshots) · [详细英文指南](README.en.md)

<img src="docs/screenshots/zh/01-conversation.png" alt="Wisa 智能体对话与会话概览" width="100%">

## 主要功能

- **多模型提供商：** Anthropic、OpenAI、Gemini、DeepSeek、OpenRouter，以及兼容接口和本地服务。AskWisa 网关可选。
- **多会话与分屏：** 独立会话可在后台继续运行，支持左右或上下双窗格以及多个窗口。
- **MCP、Skills 与 Agent Packs：** 通过界面管理工具和可复用工作流。Agent Packs 可以包含可执行扩展和 hooks；界面 Plugin 使用独立 SDK。
- **浏览器与桌面操作：** 可在连接首个模型后或在「设置 → 更新」中选择安装 BrowserOS neo。智能体通过浏览器原生的本地 MCP 接口连接，无需远程调试，也不会更改系统默认浏览器。computer 工具可操作原生应用，仍受审批策略与系统权限约束。
- **桌面定时任务：** cron 或间隔调度，提供运行历史、报告和验证步骤；不是云端托管调度服务。
- **用量可见：** 查看上下文、token、缓存读写、速度和费用记录；最终账单以模型提供商为准。

## 开始使用

1. 从 [Releases](https://github.com/smokeyduck/wisa-studio/releases/latest) 下载 macOS（Apple Silicon / Intel）、Windows x64 或 Linux x64 安装包。打包版本无需另装 Node、Bun 或 omp CLI。
2. 在提供商设置中连接自己的凭据并选择模型，也可选择 [AskWisa 网关](https://askwisa.com/?utm_source=github&utm_medium=readme&utm_campaign=global_launch)。**模型用量费用另计**，遵循所选提供商的条款；使用其他提供商不需要网关账户。
3. 打开工作区，从解释项目或修改一个文件开始，先检查工具权限再处理重要文件或账户。

macOS 构建采用 ad-hoc 签名，**未经公证**；Windows 构建**未签名**。确认来自官方发布页后，首次运行可能需要 macOS 的 **Open / Open Anyway** 或 Windows 的 **More info → Run anyway**。不要绕过所在组织的安全策略。

Windows 最低要求为 Windows 10 x64 1809（build 17763）及以上和支持 SSE4.2 的 x86-64-v2 CPU。这是运行时最低要求，不代表每个系统版本均已实机测试。安装细节见[英文指南](README.en.md#download)。

正式版数据保存在 `~/.wisa/studio`（Windows：`%USERPROFILE%\.wisa\studio`），开发版使用独立的 `.wisa/dev`。首次启动时，仅在目标配置目录不存在时复制对应的旧版 Wisa 数据，保留原文件，不迁移 omp CLI 的 `~/.omp`。工作区优先使用 `.wisa/`，不会自动改动旧目录。升级前请退出 Wisa 并私下备份，详见[各平台的备份和迁移说明](README.en.md#data-locations-and-coexistence)。

### 1.1.13 更新内容

[v1.1.13 下载](https://github.com/smokeyduck/wisa-studio/releases/tag/v1.1.13) · [完整更新记录](CHANGELOG.md#1113---2026-12-01)

升级至带有 Wisa 补丁的稳定版 Core 19.4.0。BrowserOS neo 按需安装，并通过原生 MCP 连接。可按会话选择听写语言，也可直接在空白终端中选择 shell。从 GitHub 导入的插件默认禁用；无需离开目录即可查看可离线运行的社区插件。正式版配置迁移至 `~/.wisa/studio`，保留原始数据。

## 安全与许可

Wisa **不是操作系统沙箱**。不同会话不是安全边界；智能体、MCP、Agent Packs、扩展和 hooks 可能以当前用户权限执行代码。computer 工具遵循通用审批模式，当前默认是 **Full access**，不会为每次点击或输入单独询问。显式审批/拒绝策略、受限目录、工具限制、系统权限和提供商强制安全确认仍然有效。只安装可信代码。

发送给模型的提示、代码和工具结果会交给你配置的提供商。浏览器配置文件可能包含敏感登录信息；持久保存登录状态不保证网站允许自动化登录，必须遵守网站的安全检查。

内置智能体来自 [Wisa 的 oh-my-pi Core fork](https://github.com/smokeyduck/oh-my-pi)，具体提交固定在 [`sidecar-source.json`](sidecar-source.json)，不是未经修改的 upstream Core。

本项目采用**混合许可**：已有 MIT 授权和版权声明保持有效；WinSell 在两个 SEO Audit 文件中的受版权保护贡献（包括官方构建中的相关部分）采用 **PolyForm Strict 1.0.0**。请勿将整个应用描述为 MIT。复用或分发前请阅读 [许可范围](LICENSE-SCOPE.md)、[MIT 许可](LICENSE)、[PolyForm Strict 条款](LICENSE-POLYFORM-STRICT)和 [NOTICE](NOTICE)。

## 参与

如果 Wisa 对你有帮助，欢迎为仓库点 Star，或通过 [Issues](https://github.com/smokeyduck/wisa-studio/issues) 分享真实用例、功能建议和可复现问题。请勿上传密钥、私人代码或个人信息。

[英文开发指南](README.en.md#development) · [越南语完整指南](README.vi.md) · [更新记录](CHANGELOG.md)

Wisa 与 Anthropic、OpenAI、Google 等模型提供商没有隶属或背书关系。
