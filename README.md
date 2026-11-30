# Wisa — desktop AI agent workspace by AskWisa

Work with AI across code, files, the browser and desktop apps. Bring your own model provider, run independent sessions side by side, and see their context, token usage and costs in one workspace.

For **macOS, Windows and Linux**. The app is called **Wisa**; this repository and release files retain the `wisa-studio` name.

**[Download](https://github.com/smokeyduck/wisa-studio/releases/latest)** · [Website](https://smokeyduck.github.io/wisa-studio/en/) · [Screenshots](#screenshots) · [Get started](#get-started) · [English guide](README.en.md) · [Tiếng Việt](README.vi.md) · [中文](README.zh.md)

<img src="docs/screenshots/en/01-conversation.png" alt="Wisa desktop workspace showing an agent conversation and session overview" width="100%">

## One workspace, your choice of models

- **Multiple providers:** connect Anthropic, OpenAI, Gemini, DeepSeek, OpenRouter or a compatible endpoint, including local servers. The AskWisa gateway is optional.
- **Parallel sessions and split panes:** keep independent agent sessions running in tabs; compare two sessions side by side or stacked, with multiple windows when needed.
- **MCP, Skills and Agent Packs:** connect tools and reuse workflows through the UI. Agent Packs can include executable extensions and hooks; application UI Plugins are a separate SDK.
- **Browser use:** let the agent work in a visible browser window with an app-owned persistent profile, without importing your personal Chrome profile.
- **Computer use with approval controls:** interact with native apps and inspect their interfaces. Choose approval policies and grant the OS permissions needed for your task; see the safety notes below.
- **Scheduled desktop tasks:** run cron- or interval-based workflows with run history, reports and verification steps. These run through the desktop app, not a hosted cloud scheduler.
- **Model usage visibility:** inspect session context, token usage, cache reads/writes, speed and reported costs alongside subagents and MCP status. Your provider's bill remains authoritative.

The interface supports 10 languages, including English, Vietnamese and Chinese. You can use the optional first-use tour to explore the real workspace.

## Get started

1. **[Download a release](https://github.com/smokeyduck/wisa-studio/releases/latest)** for your platform: macOS Apple Silicon or Intel (`.dmg`), Windows x64 (installer or portable), or Linux x64 (AppImage or `.deb`). No Node, Bun or omp CLI installation is needed for the packaged app.
2. **Connect a provider** in **Providers & Sign-in** and choose a model. Use your own supported credentials or, optionally, [get an AskWisa gateway key](https://askwisa.com/?utm_source=github&utm_medium=readme&utm_campaign=global_launch). **Model-provider usage costs are separate** and follow your chosen provider's terms; a gateway account is not required for other providers.
3. **Open a workspace and start small.** Ask the agent to explain a project, edit a file or research a page. Review tool permissions before letting it act on important files or accounts.

**First-launch caveat:** macOS builds are ad-hoc signed and **not notarized**; Windows builds are **unsigned**. Only after verifying that you downloaded the official release, use macOS **Open / Open Anyway** or Windows **More info → Run anyway** if prompted. Do not bypass your organization's security policy.

Windows requires Windows 10 x64 1809 (build 17763) or later and an x86-64-v2 CPU with SSE4.2. This is a runtime minimum, not proof of testing on every supported Windows version. See the [English installation reference](README.en.md#download) or [Vietnamese installation guide](docs/vi/cai-dat.md).

**Try a workflow:** [review a change in a separate session](https://smokeyduck.github.io/wisa-studio/en/workflows/#review), [research a decision with sources](https://smokeyduck.github.io/wisa-studio/en/workflows/#research), or [connect and verify an MCP server](https://smokeyduck.github.io/wisa-studio/en/mcp/). Each guide includes setup steps and the output to inspect.

## Screenshots

[Workspace and files](docs/screenshots/en/02-workspace.png) · [Providers](docs/screenshots/en/04-providers.png) · [Split sessions](docs/screenshots/en/11-split.png) · [Usage](docs/screenshots/en/12-usage.png) · [Scheduled tasks](docs/screenshots/en/14-tasks.png)

Screenshots illustrate the interface; provider catalogs, theme and labels may differ in your version.

## Know what can act, and where data goes

Wisa is **not an OS sandbox**. Agents run with your user environment and workspace access; separate sessions are not security boundaries. Agent Packs, MCP servers, extensions and hooks may execute code with your account's permissions. Install only code you trust.

Computer tools follow the shared approval mode, which currently defaults to **Full access**—do not assume every click or keystroke asks again. Explicit allow/deny policies, restricted folders, tool limits, OS permissions and mandatory provider safety confirmations still apply. Approvals and security checks do not replace isolation or reviewing an action's consequences.

Prompts, code and tool results sent to a model go to the provider you configure. Browser profiles can contain sensitive login data; persistent profiles do not guarantee a site will permit automated sign-in. Respect provider security checks. See the [detailed English guide](README.en.md) for browser behavior, data locations and configuration limits.

## Core, source and licensing

Wisa builds on [oh-my-pi](https://github.com/can1357/oh-my-pi) and its MIT GUI lineage. The bundled agent is built from the **Wisa-maintained Core fork**, [smokeyduck/oh-my-pi](https://github.com/smokeyduck/oh-my-pi), at the exact commit in [`sidecar-source.json`](sidecar-source.json)—not an unmodified or automatically latest upstream Core.

**Mixed license:** existing MIT grants and notices remain intact. WinSell's copyrightable contributions in two SEO Audit files are under **PolyForm Strict 1.0.0**, including their incorporation in official builds. Do not assume the entire repository or application is MIT-licensed. Read [LICENSE-SCOPE.md](LICENSE-SCOPE.md), [LICENSE](LICENSE), [LICENSE-POLYFORM-STRICT](LICENSE-POLYFORM-STRICT) and [NOTICE](NOTICE) before reuse or redistribution.

For source setup and packaging, see [Development](README.en.md#development) and [Packaging and releases](README.en.md#packaging-and-releases). Detailed Vietnamese documentation is preserved in [README.vi.md](README.vi.md). Release changes are in [CHANGELOG.md](CHANGELOG.md).

## Help shape Wisa

If Wisa is useful to you, **consider starring this repository** so others can find it. [Share a real use case or feature request](https://github.com/smokeyduck/wisa-studio/issues), [report a reproducible bug](https://github.com/smokeyduck/wisa-studio/issues/new), or contribute a pull request. Remove keys, private code and personal data from reports and screenshots.

Wisa is not affiliated with or endorsed by Anthropic, OpenAI, Google or other model providers. [AskWisa](https://askwisa.com/?utm_source=github&utm_medium=readme&utm_campaign=global_launch) is the team behind Wisa and offers an optional model gateway.
