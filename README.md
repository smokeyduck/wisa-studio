# Wisa — desktop AI agent workspace by AskWisa

<p>
  <a href="https://github.com/smokeyduck/wisa-studio/releases/latest"><img src="https://img.shields.io/github/v/release/smokeyduck/wisa-studio?style=flat&amp;colorA=222222&amp;colorB=3FB950" alt="Release"></a>
  <a href="https://github.com/smokeyduck/wisa-studio/releases"><img src="https://img.shields.io/github/downloads/smokeyduck/wisa-studio/total?style=flat&amp;colorA=222222&amp;colorB=3FB950" alt="Downloads"></a>
  <a href="LICENSE-SCOPE.md"><img src="https://img.shields.io/badge/license-MIT%20%2B%20PolyForm%20Strict-BE185D?style=flat" alt="License: MIT + PolyForm Strict"></a>
  <img src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-222222?style=flat" alt="Platform: macOS | Windows | Linux">
  <a href="https://www.electronjs.org/"><img src="https://img.shields.io/badge/Electron-desktop-47848F?style=flat&amp;logo=electron&amp;logoColor=white" alt="Electron"></a>
  <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-19-61DAFB?style=flat&amp;logo=react&amp;logoColor=white" alt="React"></a>
</p>

Work with AI across code, files, the browser and desktop apps. Bring your own model provider, run independent sessions side by side, and see their context, token usage and costs in one workspace.

For **macOS, Windows and Linux**. The app is called **Wisa**; this repository and release files retain the `wisa-studio` name.

**[Download](#download)** · [Website](https://smokeyduck.github.io/wisa-studio/en/) · [Features](#features) · [Get started](#get-started) · [Screenshots](#screenshots) · [Shortcuts](#keyboard-shortcuts) · [Development](#development) · [FAQ](#faq-and-troubleshooting)

[English guide](README.en.md) · [Tiếng Việt](README.vi.md) · [中文](README.zh.md) · [Release notes](CHANGELOG.md)

<img src="docs/screenshots/en/01-conversation.png" alt="Wisa desktop workspace showing an agent conversation, tool activity and the message composer" width="100%">

**About the screenshots:** Captured in Wisa with a synthetic demo project. Conversations, model lists, agent states and metrics are illustrative—not real account data or provider benchmarks.

## Features

The workspace keeps the conversation, files and agent activity together without requiring a terminal-only workflow.

| Area | What you can do | Useful limits |
|---|---|---|
| **Independent sessions** | Keep agent sessions in separate tabs, let background work continue, and return to saved conversations. | Each tab has its own agent process; separate sessions are not an OS security boundary. |
| **Split panes & windows** | Compare two sessions side by side or stacked, resize the divider, and use multiple windows. | A split has two panes, not an unlimited grid. |
| **Files, diffs & commands** | Browse a workspace tree, edit text, preview Markdown, inspect changes and follow command output. Answer interactive agent commands in the terminal panel. | Project tools and dependencies still need to be installed. |
| **Readable execution** | Follow streaming replies, tool calls, reasoning, plans, Todos and subagent activity; expand details when needed. | A reported result is not a substitute for checking the files or external action. |
| **Models & providers** | Connect Anthropic, OpenAI, Gemini, DeepSeek, OpenRouter or compatible endpoints, including local servers. Assign models to roles and adjust supported reasoning controls. | Authentication, models and reasoning support depend on the provider. Role settings do not force delegation. |
| **Agent Hub** | Inspect agent definitions, task progress and logs, with model overrides and controls for running work. | Available actions depend on the agent's state. |
| **Browser use** | Optionally install BrowserOS neo after connecting a model or in Settings → Updates, then open it from the title-bar globe. | BrowserOS owns profiles and saved sign-ins. Pause Agent access during human sign-in and security checks; site acceptance is not guaranteed. |
| **Computer use** | Inspect and interact with native applications through desktop tools. | OS permissions and approval policies apply; the default is Full access, not confirmation for every click. |
| **Scheduled tasks** | Schedule cron- or interval-based work and inspect run history, reports and verification steps. | The app must be running and the machine awake; this is not a hosted cloud scheduler. |
| **MCP & reusable resources** | Configure MCP servers, check their connection/authentication state, and manage Skills, Agent Packs and hooks. | External executables and services may need separate setup. Agent Packs, hooks and MCP can execute code. |
| **Application UI Plugins** | Install reviewed Plugins that add panels, navigation or workspace UI; author drafts with `/customize-plugin`. | This SDK is separate from Agent Packs. Review source and requested permissions before installation. |
| **Context & usage** | Inspect context categories, tokens, cache reads/writes, speed, reported cost and provider usage. | Local statistics are not a provider billing statement; some quota APIs may be unavailable. |
| **History & imports** | Search conversations and import supported Claude/ChatGPT exports or local Claude Code/Codex sessions. | Import copies supported data; it is not live account synchronization or a complete account migration. |
| **Voice & collaboration** | Use dictation/read-aloud or connect a shared session through relay. | Microphone permission, speech models, provider credentials or a relay service may be required. |
| **Appearance & languages** | Choose light/dark or custom themes, image/video backgrounds, and one of 10 interface languages. | The optional notch companion is off by default. Language auto-detection preserves saved manual choices. |

Languages: **English, Tiếng Việt, 中文, Русский, ไทย, 日本語, 한국어, Français, Deutsch and Español**. An optional first-use tour walks through the real workspace; reopen it with `/tutorial`.

## Download

**[Latest release](https://github.com/smokeyduck/wisa-studio/releases/latest)** · [All releases](https://github.com/smokeyduck/wisa-studio/releases) · [Changelog](CHANGELOG.md)

The links below are for **v1.1.19**. Download counters count asset downloads, not unique users or installations.

| Platform | Official package | Installation |
|---|---|---|
| macOS Apple Silicon | `wisa-studio-1.1.19-arm64.dmg` — [release page](https://github.com/smokeyduck/wisa-studio/releases/tag/v1.1.19) | Open the DMG, drag **Wisa** to **Applications**, then launch it there. |
| macOS Intel | `wisa-studio-1.1.19-x64.dmg` — [release page](https://github.com/smokeyduck/wisa-studio/releases/tag/v1.1.19) | Use the Intel package, not the Apple Silicon build. |
| Windows x64 | [Installer](https://github.com/smokeyduck/wisa-studio/releases/download/v1.1.19/wisa-studio-1.1.19-setup.exe) | Run the installer and follow its checks. |
| Windows x64 | [Portable](https://github.com/smokeyduck/wisa-studio/releases/download/v1.1.19/wisa-studio-1.1.19-portable.exe) | Run without installation; app data still lives in your user profile. |
| Linux x64 | [AppImage](https://github.com/smokeyduck/wisa-studio/releases/download/v1.1.19/wisa-studio-1.1.19.AppImage) | Make executable, then run in a graphical desktop session. |
| Debian / Ubuntu x64 | [deb](https://github.com/smokeyduck/wisa-studio/releases/download/v1.1.19/wisa-studio_1.1.19_amd64.deb) | Install with your package manager. |

**New in v1.1.19:** A simplified conversation workspace with inline activity and Eval titles, shared glass controls, and faster access to long histories. Local Models shows device compatibility and GPU selection; the Files panel adds local video and file management. See the [release notes](CHANGELOG.md#1119---2026-12-10).

**The packaged app includes the agent and native MCP client. No separate Node, Bun, Python or omp CLI installation is needed.** Wisa uses [BrowserOS neo](https://www.browseros.com/download) as its optional Agent browser. Wisa downloads the verified vendor build only when you choose to install it, after connecting your first model or in Settings → Updates. The title-bar globe opens BrowserOS neo; Wisa reads the browser's published local MCP address without asking you to paste a URL. No remote debugging, CDP connector, fallback browser, or change to your system default. BrowserOS owns its profiles, saved sign-ins and tabs; quitting Wisa does not close it. Other inspector tabs still remember your selection. Git, SSH, project dependencies and third-party MCP services remain separate prerequisites when a workflow uses them.

When an Agent needs you to take over in BrowserOS, Wisa sends a desktop notification according to **Settings → GUI**. Clicking it returns you to the Agent’s tab. After you finish in BrowserOS, click **Resume Agent** in Wisa to continue the same turn.

BrowserOS updates automatically: through its own updater on macOS and Windows, and through Wisa's managed AppImage on Linux. Wisa does not modify the Linux system package or restart a running browser.

## Get started

1. **[Download a release](https://github.com/smokeyduck/wisa-studio/releases/latest)** for your platform: macOS Apple Silicon or Intel (`.dmg`), Windows x64 (installer or portable), or Linux x64 (AppImage or `.deb`). No Node, Bun or omp CLI installation is needed for the packaged app.
2. **Connect a provider** in **Providers & Sign-in** and choose a model. Use your own supported credentials or, optionally, [get an AskWisa gateway key](https://askwisa.com/?utm_source=github&utm_medium=readme&utm_campaign=global_launch). **Model-provider usage costs are separate** and follow your chosen provider's terms; a gateway account is not required for other providers.
3. **Open a workspace and start small.** Ask the agent to explain a project, edit a file or research a page. Review tool permissions before letting it act on important files or accounts.
4. **Inspect the work.** Review tool calls, changes and reported usage in the conversation and side panel. Start another session or choose **Split right / Split below** from a tab's context menu to compare work.
5. **Connect tools when needed.** Add an MCP server in Settings, complete its supported authentication flow and verify the connected tool count before asking the agent to use it.

A small first request: **“Explain this project's structure. Do not change any files. List the commands I should use to check it.”** Then review the answer before authorizing edits.

**First-launch caveat:** macOS builds are ad-hoc signed and **not notarized**; Windows builds are **unsigned**. Only after verifying that you downloaded the official release, use macOS **Open / Open Anyway** or Windows **More info → Run anyway** if prompted. Do not bypass your organization's security policy.

Windows requires Windows 10 x64 1809 (build 17763) or later and an x86-64-v2 CPU with SSE4.2. This is a runtime minimum, not proof of testing on every supported Windows version. See the [English installation reference](README.en.md#download) or [Vietnamese installation guide](docs/vi/cai-dat.md).

Windows also requires Windows PowerShell and PowerShell 7 (`pwsh`); the installer checks prerequisites. On Linux, a graphical X11/Wayland session is required.

<details>
<summary><b>Linux installation commands and AppImage troubleshooting</b></summary>

Use the exact filename from the release you downloaded:

```bash
# AppImage
chmod +x wisa-studio-1.1.19.AppImage
./wisa-studio-1.1.19.AppImage

# Debian / Ubuntu package instead
sudo apt install ./wisa-studio_1.1.19_amd64.deb
```

If AppImage reports a missing `libfuse.so.2`, install your distribution's FUSE 2 compatibility package, or extract and run without mounting:

```bash
./wisa-studio-1.1.19.AppImage --appimage-extract
./squashfs-root/AppRun
```

</details>

**Try a workflow:** [review a change in a separate session](https://smokeyduck.github.io/wisa-studio/en/workflows/#review), [research a decision with sources](https://smokeyduck.github.io/wisa-studio/en/workflows/#research), or [connect and verify an MCP server](https://smokeyduck.github.io/wisa-studio/en/mcp/). Each guide includes setup steps and the output to inspect.

## Screenshots

Expand a group to explore the English interface. All images use the demo data described above; model rosters, account states and metrics are not live.

<details>
<summary><b>Workspace, files and split sessions</b></summary>

| Workspace and files | Two-pane split |
|---|---|
| ![English workspace and file inspection](docs/screenshots/en/02-workspace.png) | ![Two English agent sessions in a split view](docs/screenshots/en/11-split.png) |

</details>

<details>
<summary><b>Providers, models and delegation</b></summary>

| Providers | Model roles |
|---|---|
| ![Provider management with illustrative accounts](docs/screenshots/en/04-providers.png) | ![Model role assignments in English](docs/screenshots/en/05-model-roles.png) |

[Model picker](docs/screenshots/en/03-models.png) · [Agent Hub](docs/screenshots/en/06-agent-hub.png)

</details>

<details>
<summary><b>Session overview, context and usage</b></summary>

| Session overview | Context categories |
|---|---|
| ![English session overview with demo activity](docs/screenshots/en/13-overview.png) | ![English context breakdown with illustrative values](docs/screenshots/en/08-context.png) |

[Local statistics](docs/screenshots/en/07-statistics.png) · [Provider usage](docs/screenshots/en/12-usage.png)

</details>

<details>
<summary><b>Scheduled tasks and run insights</b></summary>

| Scheduled tasks | Insights |
|---|---|
| ![English scheduled tasks with demo entries](docs/screenshots/en/14-tasks.png) | ![English task insights with synthetic run data](docs/screenshots/en/15-task-insights.png) |

</details>

<details>
<summary><b>Settings, commands and personalization</b></summary>

| Settings | Theme editor |
|---|---|
| ![English settings window](docs/screenshots/en/10-settings.png) | ![English theme editor](docs/screenshots/en/16-theme-editor.png) |

[Command palette](docs/screenshots/en/09-commands.png) · [Fetch models](docs/screenshots/en/17-fetch-models.png) · [Voice](docs/screenshots/en/18-voice.png) · [Relay collaboration](docs/screenshots/en/19-collab.png)

</details>

## Keyboard shortcuts

Default bindings below; use **Settings → Keyboard shortcuts** to inspect, change or disable available bindings. On Windows/Linux, use **Ctrl** in place of **⌘**.

| Shortcut (macOS) | Action |
|---|---|
| `⌘T` | New Agent tab |
| `⇧⌘T` | New tool-free Chat tab |
| `⌘N` | New session |
| `⌘K` | Command palette |
| `⇧⌘F` | Search conversations |
| `⌘F` | Find within the conversation |
| `⌘,` | Settings |
| `⌘B` | Toggle the left sidebar |
| `⌘J` | Show the right sidebar |
| `⌘1`–`⌘9` | Select a tab (`⌘9` selects the last) |
| `⌃Tab` / `⌃⇧Tab` | Next / previous tab |
| `⌘/` | Shortcut reference |

`Esc` is context-dependent: it can dismiss a focused dialog or control rather than abort the active turn.

Close the right sidebar with the **×** in its header. Clicking back into the conversation leaves it open.

## FAQ and troubleshooting

<details>
<summary><b>Do I need an AskWisa account or free model credits?</b></summary>

No gateway account is required to use another supported provider. Connect your own credentials or compatible local endpoint. Downloading Wisa does not include free model credits; provider fees and limits are separate. Local models still need a separately configured server and enough hardware.

</details>

<details>
<summary><b>No models appear, or requests return 401 / 429</b></summary>

Check the provider connection and refresh its model list. A 401 generally means the credentials were rejected; a 429 can indicate rate or quota limits. Review your provider's actual response and account limits before retrying. See the [provider reference](README.en.md#get-an-api-key).

</details>

<details>
<summary><b>Can scheduled work run after I quit, or when the machine sleeps?</b></summary>

No. Scheduled desktop work requires Wisa to remain running and the machine awake. Closing a window can keep the app and sessions in the background; explicit Quit ends the app. It is not an always-on cloud service.

</details>

<details>
<summary><b>Where are my data, and are they shared with omp CLI?</b></summary>

The installed app stores agent and desktop data in the `agent/` and `desktop/` folders under `~/.wisa/studio` (`%USERPROFILE%\.wisa\studio` on Windows). Wisa copies earlier Wisa-only profiles locally on first launch when the destination is absent. It does not share or migrate `~/.omp`. In a workspace, `.wisa/` takes priority and legacy workspace folders are left unchanged. See [backup and migration instructions](README.en.md#data-locations-and-coexistence) before upgrading. Model requests still go to your configured provider.

</details>

<details>
<summary><b>The OS blocks startup, or the bundled agent is missing</b></summary>

Verify the official release source, package architecture and first-launch notes above. Do not disable system-wide security protections. For “Built-in omp not found”, reinstall the official package: a system-installed omp CLI cannot replace a missing bundled agent. Include the OS version, Wisa version, package filename and redacted logs in an [issue](https://github.com/smokeyduck/wisa-studio/issues/new).

</details>

**Updates:** use the app's update settings or download a newer official release. macOS updates open a downloaded DMG for manual replacement; Windows portable and Linux deb also require manual replacement. Back up your profile before significant changes. See the [installation/update guide (Vietnamese)](docs/vi/cai-dat.md#cập-nhật).

## Know what can act, and where data goes

Wisa is **not an OS sandbox**. Agents run with your user environment and workspace access; separate sessions are not security boundaries. Agent Packs, MCP servers, extensions and hooks may execute code with your account's permissions. Install only code you trust.

Computer tools follow the shared approval mode, which currently defaults to **Full access**—do not assume every click or keystroke asks again. Explicit allow/deny policies, restricted folders, tool limits, OS permissions and mandatory provider safety confirmations still apply. Approvals and security checks do not replace isolation or reviewing an action's consequences.

Prompts, code and tool results sent to a model go to the provider you configure. Browser profiles can contain sensitive login data; persistent profiles do not guarantee a site will permit automated sign-in. Respect provider security checks. See the [detailed English guide](README.en.md) for browser behavior, data locations and configuration limits.

## Core, source and licensing

Wisa builds on [oh-my-pi](https://github.com/can1357/oh-my-pi) and its MIT GUI lineage. The bundled agent is built from the **Wisa-maintained Core fork**, [smokeyduck/oh-my-pi](https://github.com/smokeyduck/oh-my-pi), at the exact commit in [`sidecar-source.json`](sidecar-source.json)—not an unmodified or automatically latest upstream Core.

**Mixed license:** existing MIT grants and notices remain intact. WinSell's copyrightable contributions in two SEO Audit files are under **PolyForm Strict 1.0.0**, including their incorporation in official builds. Do not assume the entire repository or application is MIT-licensed. Read [LICENSE-SCOPE.md](LICENSE-SCOPE.md), [LICENSE](LICENSE), [LICENSE-POLYFORM-STRICT](LICENSE-POLYFORM-STRICT) and [NOTICE](NOTICE) before reuse or redistribution.

For source setup and packaging, see [Development](README.en.md#development) and [Packaging and releases](README.en.md#packaging-and-releases). Detailed Vietnamese documentation is preserved in [README.vi.md](README.vi.md). Release changes are in [CHANGELOG.md](CHANGELOG.md).

Credits: [oh-my-pi Core](https://github.com/can1357/oh-my-pi), the original [oh-my-pi GUI](https://github.com/nornzach/oh-my-pi-gui), [Electron](https://www.electronjs.org/) and [React](https://react.dev/). Third-party licenses and bundled-component notices are preserved in [NOTICE](NOTICE).

## Development

The GUI and Core are **separate repositories**. A GUI-only clone cannot compile the bundled agent. Use the Wisa-maintained Core repository and the exact revision recorded in [`sidecar-source.json`](sidecar-source.json), not an arbitrary upstream checkout.

```text
oh-my-pi/                 # smokeyduck/oh-my-pi — Core source
└── packages/gui/         # smokeyduck/wisa-studio — this GUI repo, own .git
    ├── src/
    └── resources/omp*    # ignored sidecar build artifacts
```

Prerequisites: Git, the Bun version required by the pinned Core, and target-platform build tools. Install Core dependencies in the Core checkout first. From `packages/gui/`:

```bash
bun install --frozen-lockfile
bun run build:omp          # host-platform agent sidecar
bun run dev                # Electron + renderer HMR
```

For a standalone GUI checkout, set **`WISA_CORE_ROOT` to the absolute path of that Core checkout** when building the sidecar. Opening Wisa does not install BrowserOS neo. An isolated `WISA_PROFILE_ROOT` launch never installs or updates BrowserOS. For native end-to-end checks, set `WISA_BROWSEROS_MCP_URL` to the actual endpoint of a running BrowserOS neo instance. Without it, source tests skip and packaged tests fail. Development uses the separate `~/.wisa/dev` profile; `bun run dev --stop` stops this checkout's dev instance.

Checks for code contributions:

```bash
bun run check:types
bunx vitest run
bunx biome check <touched-files>
bun run build
```

Read [repository/build rules](AGENTS.md), [development details](README.en.md#development), [packaging and releases](README.en.md#packaging-and-releases), and the [application Plugin SDK](docs/vi/app-plugins.md) before changing those areas. GUI work stays in this repository; agent behavior belongs in the Core fork. Never commit generated sidecar binaries.

## Help shape Wisa

If Wisa is useful to you, **consider starring this repository** so others can find it. [Share a real use case or feature request](https://github.com/smokeyduck/wisa-studio/issues), [report a reproducible bug](https://github.com/smokeyduck/wisa-studio/issues/new), or contribute a pull request. Remove keys, private code and personal data from reports and screenshots.

Wisa is not affiliated with or endorsed by Anthropic, OpenAI, Google or other model providers. [AskWisa](https://askwisa.com/?utm_source=github&utm_medium=readme&utm_campaign=global_launch) is the team behind Wisa and offers an optional model gateway.
