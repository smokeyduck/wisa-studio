# Wisa — English guide

[Global overview](README.md) · **English guide** · [Tiếng Việt](README.vi.md) · [中文](README.zh.md)

Detailed setup, feature and development reference for Wisa, the desktop AI agent workspace by AskWisa. Start with the [global overview](README.md) for a quick introduction. Wisa bundles a pinned fork of oh-my-pi Core; the [license scope](LICENSE-SCOPE.md) explains its mixed licensing.

<img src="docs/screenshots/en/01-conversation.png" alt="WISA STUDIO with a conversation and the Overview tab" width="100%">

## Download

| Platform | Package |
|---|---|
| macOS Apple Silicon | `wisa-studio-1.1.12-arm64.dmg` — [release page](https://github.com/smokeyduck/wisa-studio/releases/tag/v1.1.12) |
| macOS Intel | `wisa-studio-1.1.12-x64.dmg` — [release page](https://github.com/smokeyduck/wisa-studio/releases/tag/v1.1.12) |
| Windows x64 installer | [`wisa-studio-1.1.12-setup.exe`](https://github.com/smokeyduck/wisa-studio/releases/download/v1.1.12/wisa-studio-1.1.12-setup.exe) |
| Windows x64 portable | [`wisa-studio-1.1.12-portable.exe`](https://github.com/smokeyduck/wisa-studio/releases/download/v1.1.12/wisa-studio-1.1.12-portable.exe) |
| Linux x64 AppImage | [`wisa-studio-1.1.12.AppImage`](https://github.com/smokeyduck/wisa-studio/releases/download/v1.1.12/wisa-studio-1.1.12.AppImage) |
| Debian / Ubuntu x64 | [`wisa-studio_1.1.12_amd64.deb`](https://github.com/smokeyduck/wisa-studio/releases/download/v1.1.12/wisa-studio_1.1.12_amd64.deb) |

[All releases](https://github.com/smokeyduck/wisa-studio/releases) · [Install guide (vi)](docs/vi/cai-dat.md)

macOS builds are ad-hoc signed (not notarized) and Windows builds are unsigned, so the first launch may need confirmation: macOS → right-click → **Open**, or System Settings → Privacy & Security → **Open Anyway**; Windows → **More info** → **Run anyway**.

**Windows requirements:** Windows 10 x64 version 1809 (build 17763) or later, including Windows 11, and an x86-64-v2 CPU with SSE4.2. This minimum comes from the Electron, Bun and native-addon runtime requirements; it is not a claim that this release was tested on a Windows 10 machine.

### What's new in 1.1.12

MCP picks up configuration and OAuth changes in running sessions, reconnects against current settings and reports the actual connection error. Settings and Overview keep status and tool counts in sync. Refine project navigation with narrower inset session rows and clearer workspace hierarchy. NotchIsland starts disabled when no choice is saved; onboarding explains top-up-as-needed with no auto-renewal. Retain stable Core 19.3.0 with Wisa patches. See the [changelog](CHANGELOG.md#1112---2026-11-30).

## Get an API key

WISA STUDIO seeds a `wisa` provider pointing at `https://api.askwisa.com/v1`. One key covers every model the gateway serves, and the model list is fetched automatically once the key is saved.

**[Optional: get a gateway API key at askwisa.com →](https://askwisa.com/?utm_source=github&utm_medium=readme&utm_campaign=global_launch)**

Optional: Anthropic, OpenAI, DeepSeek, OpenRouter, Gemini and anything else the upstream agent supports still work. See the [provider guide (vi)](docs/vi/nha-cung-cap-wisa.md) and the [FAQ (vi)](docs/vi/faq.md).

Model-provider usage is billed separately under your chosen provider's terms. The AskWisa gateway is optional, not required to use another supported provider.


## How WISA STUDIO differs from omp

The oh-my-pi agent reads files, runs commands, edits code and calls tools, MCP and Skills. WISA STUDIO bundles the agent from the WISA fork commit pinned in [`sidecar-source.json`](sidecar-source.json); the fork includes changes for the app. The desktop app also adds:

- **Name and identity:** Wisa in window titles, the tray and permission prompts; release artifact names remain `wisa-studio-*`.
- **10 interface languages:** Tiếng Việt, English, 中文, Русский, ไทย, 日本語, 한국어, Français, Deutsch and Español. **Auto-detect** is the default and follows the first supported system language; saved manual choices are preserved.
- **WISA gateway:** the `wisa` provider is pre-seeded and offered first in onboarding.
- **Releases:** published from this repository.

WISA STUDIO keeps its own agent data under `~/.wisa/studio/agent` (not `~/.omp`), so sessions and settings are not shared with the omp CLI.

## What the interface does

- **Parallel sessions:** each tab is its own agent process; background work keeps running while you switch, and restored tabs start only when opened.
- **Conversation history:** Core's full display transcript on the current branch, including messages before compaction/handoff. Model context maintenance does not truncate the visible session history.
- **Split panes and multiple windows:** two sessions side by side or stacked, a draggable divider, layout restored across restarts.
- **Workspace:** directory tree, file tabs, edit with `⌘S`, Markdown source/preview, diffs and logs.
- **Scheduled tasks:** cron or interval, running in the background with run history, reports and a verification step.
- **Session overview:** context by category, cost, cache, speed, running subagents and MCP servers.
- **MCP, Skills, Agent Packs, hooks:** managed from Settings instead of hand-edited JSON. Agent Packs extend Core; application UI Plugins use a separate SDK.
- **Jev / TypeSafe:** connect TypeSafe or enter its API key in **Model Roles**, choose a native Judge from the catalog, then click **Enable Jev routing**. Core routes unpinned subagent tasks among approved chat models without changing chat/Default assignments. Enabling shares a short assignment excerpt with TypeSafe, not conversation history or shared context. Turning routing off preserves the key and Judge role.
- **SSH hosts, custom themes, command palette, voice mode, relay collaboration.**
- **Work mode:** direct file tools, shell, eval, search, task tracking and desktop control. Prefer file/command tools for work that does not need a GUI; use computer control for native apps and visual interaction. The global **Computer** setting and approval policies still apply.

Known limits: separate tabs are not an OS security boundary; a split holds two panes, not an unlimited grid; approvals and security scans are not a sandbox. Model requests still go to the provider you configure.

### Wallpapers and the first-use tour

Use **Wallpaper** at the lower-left of the composer to select a local image or muted looping video spanning the transcript and composer. Files are copied into the app profile, not uploaded to a provider. Pause or reset the background; hidden conversations pause playback and Reduced Motion disables autoplay by default.

After a provider and model are verified, Wisa offers a 24-step tour of the real interface. The tour navigates without sending messages, changing models or enabling features, and restores the prior page when closed. Reopen it with `/tutorial` or the command palette. The display name is now **Wisa** (`Wisa.app` / `Wisa.exe`); app IDs, profile locations, deep links, sidecar names and release filenames are unchanged.

### Notch and background lifecycle

**Settings → Notch** controls appearance, behavior and session/clock/note/activity widgets, with explicit save/discard and versioned preset import/export. macOS uses the MIT-derived native [Notch Island](https://github.com/MANISH007700/notch-island) panel at commit `6217ed2360ad4c0887abc725f9cd9e6e2ea02427`; Windows/Linux use an isolated floating Electron panel. Presets do not carry secrets, installed hooks or permissions.

Run **`/customize-notch`** in an Agent session to load `notch_app` and its SDK instructions. Create arbitrary HTML/CSS/JavaScript mini-apps, save revisions, preview and request activation. Wisa confirms the exact app/revision before applying it. `/customize-notch off`, a session switch or sidecar restart revokes the tool without deleting saved apps. **Settings → Notch → Mini-apps** manages preview, apply/restore and stopping the app; the applied revision returns on restart.

Mini-apps have no direct Node/Electron, filesystem, network or system access. The SDK provides private state storage; privileged session, clipboard, notification, URL and system-program requests require confirmation for the exact action. Permissions never travel with saved HTML or revisions. Do not embed secrets in shared HTML.

External agent connections are opt-in: Claude Code/Codex permission hooks support request-bound allow/deny; Cursor, Gemini CLI, Copilot and OpenCode send activity/notifications without taking over approval. Wisa backs up and merges configuration without granting trust. Failed, cancelled or timed-out requests fall back to the original agent prompt.

Closing a window keeps tabs, drafts and sidecars in the background; restore via Dock/tray/shortcuts. Explicit Quit retains active-work and unsaved-file confirmation. Native helpers exit when their owning Wisa process ends, including force-quit. On macOS, building the universal helper requires Xcode Command Line Tools; sources and MIT notices are in `native/notch-island/`, never committed binaries.

### Split Agent sessions

Open two Agent tabs in the same workspace, right-click a tab, and choose **Split right** or **Split below**. In a narrow window the panes stack without changing the saved layout. Ask either agent to check its peer or leave a handoff with `workspace_peer`. A handoff stays in memory and is read only when the recipient calls `receive`; it does not start or interrupt a turn. Unlinking the pair, switching sessions, or closing a tab discards unread messages.

The right sidebar overlays the selected pane. **Shift+Tab** changes Plan mode in the composer without opening the sidebar. **Terminal** in the sidebar launches the operating system terminal at the selected tab's workspace. Interactive commands run by the agent still use Studio's terminal panel.

### Work and Coding tools

Coding uses the Core tool configuration and `edit.mode` / `edit.modelVariants`. Studio no longer reads the old GUI Tool Profiles preferences. Work includes file read/edit/write, `bash`, `eval`, search and `computer`; choose direct tools for non-GUI work and computer use for application interaction and visual checks. Work enables `computer` by default; `computer.enabled: false`, tool approvals and `--no-tools` still apply.

Computer in Wisa follows the common tool approval mode: **Full access** by default, without a separate prompt for each inspection, click, keystroke or UI mutation, including bridge and subagent calls. Explicit approval/deny policies, restricted folders, tool ceilings, operating-system permissions and mandatory provider safety confirmations still apply.

`task.judgeRouting` is off by default. Turning it on allows the configured native Judge to see a bounded excerpt of each unpinned subagent assignment, not the parent transcript. It can only choose an already approved route. Explicit pins and the normal Core fallback still apply.

### Project Knowledge in Obsidian

In Memory → Project Knowledge, choose an existing Obsidian Vault after enabling `vault.enabled`. The selected project stores reviewed notes and lessons as Markdown in the vault, without writing a duplicate to local Memory. If the vault is disabled or unavailable, Studio reports it instead of silently changing sources. Automatic Memory remains separate; selecting a vault does not copy or delete past data.

### Vietnamese dictation and read-aloud

Studio defaults to local Whisper Small with Vietnamese for dictation unless you configure a model or language. Cloud dictation requires explicitly selecting a cloud model; a local error does not send the recording to a cloud service.

In Settings → Providers → Services, choose the Vietnamese voice and use **Preview** to hear it. VAIS-1000 is a Northern Vietnamese voice that may need a one-time download; text is synthesized locally. The system option uses an installed Vietnamese voice or reports that one is missing. Read-aloud plays new messages in order, can be stopped for the current run, and does not replay loaded history.

### Import Claude and ChatGPT data

Open the import dialog, choose an official export, and select the downloaded ZIP or JSON. Preview conversations, filter, select individual chats or all chats, then import and continue them in WISA. Claude Code and Codex remain separate local-session sources, not history from the Claude or ChatGPT apps.

- Claude: **Settings → Privacy → Export data**; see the [official instructions](https://support.claude.com/en/articles/9450526-export-your-claude-data).
- ChatGPT: **Settings → Data controls → Export data**; see the [official instructions](https://help.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data).
- Import runs locally without source-account cookies or sign-in. WISA leaves the source unchanged, keeps a private copy in its agent profile, and provides a reference workspace for projects, documents, files and metadata present in the export. Source settings, memories and instructions never become active WISA configuration or permissions automatically.
- This is not full account migration: Anthropic excludes original uploaded files from Claude exports. A standalone JSON file does not include its sibling files either. Data that cannot become chat is retained as reference with reported limitations; missing files cannot be recovered. Continuing a conversation still sends model requests to your configured provider.

### Browse with Browser Use

Click the title-bar globe to open [BrowserOS neo](https://www.browseros.com/download), Wisa's Agent browser. On first launch, the packaged app installs a verified vendor build if needed. On macOS and Windows it reuses an existing BrowserOS neo installation; on Linux it manages its own AppImage without changing any system package. Wisa does not change your system browser or link defaults. There is no browser marketplace or endpoint form. The inspector still remembers its selected tab across restarts.

Wisa reads BrowserOS neo's published local address and connects to its native Streamable HTTP MCP server. There is no assumed port, remote-debugging flag, CDP connector or fallback browser. Ask the Agent to use `browser_use`, for example: “Open https://example.com and tell me the page title.” Wisa uses the browser's actual native tool schemas.

BrowserOS neo owns its tabs, profiles, cookies, local storage and saved sign-ins. Wisa does not import or migrate browser data or close BrowserOS when Wisa quits. On macOS and Windows, BrowserOS handles its own updates. On Linux, Wisa checks for new AppImages at launch and periodically, and installs verified updates in the background. Updates take effect the next time the browser opens.

For passwords, passkeys, verification codes or security challenges, the Agent pauses its browser access and asks you to continue in BrowserOS. Click **Resume Agent** in Wisa's title bar when finished. The Agent cannot resume itself. Sites may expire logins or reject automation; no browser guarantees Google, Apple or Cloudflare acceptance.

### Extend Wisa with application Plugins

**Plugins** add a conversation-side panel, sidebar entry, dedicated view or components at `workspace.header`, `workspace.footer` and `sidebar.footer`. This public UI SDK is separate from Agent Packs, which extend the agent rather than the Studio interface.

Open **Tool index → Plugins** to import a `.wisa-app-plugin.json` source package, inspect network permissions, enable/disable or remove it. Enabled Plugins' navigation entries also appear in this index. Installation, updates and re-enabling require confirmation. Disabling revokes the bridge immediately. Plugins receive no Studio API keys, conversation history, agent tools or host filesystem access. Plugin storage is not encrypted; install only source you trust.

Use `/customize-plugin <idea>` in an Agent/Work tab to create an **application UI Plugin**. With no idea, the command enables authoring for that session and opens the manager; `off` revokes authoring. The agent saves a draft only: review its manifest/HTML, install and confirm through the native dialog. The manager also creates a Quick notes example and exports source packages. The separate Agent Pack workflow uses `/customize-agent-pack`.

See the [SDK guide](docs/vi/app-plugins.md), [TypeScript declarations](sdk/app-plugins/index.d.ts) and [Workbench Notes example](examples/plugins/workbench).

## Install

Download the package above, open it, paste an API key (or pick another provider) and you are working. No Node, Bun or omp CLI install is required — the agent ships inside the app.

Per-platform details, resetting data and first-launch troubleshooting: [docs/vi/cai-dat.md](docs/vi/cai-dat.md).

## Data locations and coexistence

Wisa stores the installed profile under `~/.wisa/studio` on macOS/Linux and `%USERPROFILE%\.wisa\studio` on Windows, including Windows portable. The development profile uses `~/.wisa/dev` or `%USERPROFILE%\.wisa\dev` instead.

| Inside each profile | Data |
|---|---|
| `desktop/` | App settings, tabs, scheduler, conversation index, `logs/gui-runtime.jsonl` |
| `agent/` | Agent configuration (`models.yml`, MCP, skills) and sessions |
| `logs/` and `tmp/` | Agent logs and temporary files |

Before upgrading, quit both Wisa and any dev instance. Make a private backup of your existing Wisa profile and the Wisa-specific legacy folders below. Backups can contain API keys, login state and conversations; do not commit them or attach them to an issue.

| Previous profile | Installed | Development |
|---|---|---|
| Agent and other global Wisa data (all platforms) | `~/.wisa-studio` | `~/.wisa-studio-dev` |
| Electron on macOS | `~/Library/Application Support/wisa-studio` | `~/Library/Application Support/wisa-studio-dev` |
| Electron on Windows | `%APPDATA%\wisa-studio` | `%APPDATA%\wisa-studio-dev` |
| Electron on Linux | `${XDG_CONFIG_HOME:-$HOME/.config}/wisa-studio` | `${XDG_CONFIG_HOME:-$HOME/.config}/wisa-studio-dev` |

In the table, `~` means `%USERPROFILE%` on Windows. On first launch, if the destination profile does not already exist, Wisa copies the corresponding Wisa-only data locally and keeps the originals. It does not merge an existing destination, copy old Git worktrees or migrate `~/.omp`, `…/omp` or browser vendor profiles. Verify your sessions and provider settings before dropping any backups. If you are coming from a build that stored credentials in `~/.omp`, re-enter them in Wisa.

Inside a workspace, `.wisa/` takes priority. If it is absent, Wisa reads that mode's earlier directory (`.wisa-studio/` for installed builds, `.wisa-studio-dev/` for dev). Wisa does not automatically copy or rename workspace folders; back up and move the configuration yourself if you want to adopt `.wisa/`.

For isolated tests and automation, `WISA_PROFILE_ROOT` takes an absolute path in place of your home: `<root>/.wisa/{studio,dev}`. It does not change the workspace directory. In an isolated run, the earlier Electron profile locations are `<root>/appData/wisa-studio` and `<root>/appData/wisa-studio-dev`.

Coexistence:

- Against the upstream `omp` builds (`productName: omp`, `appId: sh.omp.gui`) the new build installs separately: different bundle or install folder, different identity.
- Against earlier WISA STUDIO builds (`appId: sh.omp.gui`), the display name is now Wisa (`Wisa.app` on macOS). The old app and data are not removed automatically; verify Wisa opens the expected profile before removing the older application file. Do not delete its data folders.
- An earlier WISA STUDIO install reads the same release feed, so its auto-updater may install the new build in place. Only the Wisa-specific profile migration above applies; macOS permissions tied to a different app identity do not transfer.
- Upstream `nornzach/oh-my-pi-gui` installs read their own feed and do not receive WISA releases.
- WISA STUDIO is not a sandbox. It runs the agent with your login-shell environment, PATH, Git and SSH setup, and the workspace folders you open. These are shared with other programs on purpose.

## Development

This is the GUI repo. The agent in the OMP Core monorepo is compiled into a sidecar. Run these commands from `packages/gui` in the monorepo; for a standalone GUI checkout, set `WISA_CORE_ROOT` to the absolute path to the Core checkout when building the sidecar or running `scripts/sync-upstream.sh`:

```bash
bun install
bun run build:omp          # → resources/omp (arm64)
bun run build:omp:x64      # → resources/omp.x64 (Intel)
bun run build:omp:win      # → resources/omp.exe
bun run build              # → out/
bun run dev                # HMR; uses resources/omp[.exe], OMP_BUNDLED_OMP, or a source build
bun run dev --stop         # from another terminal: stops the dev GUI, Vite, and sidecars
```

Checks before a pull request:

```bash
bunx vitest run
bun run check:types
bunx biome check .
bun run check:locale       # ru + vi cover every setting the sidecar ships
bun run build
```

`bun run dev` is isolated from the installed app: Electron data in `~/.wisa/dev/desktop`, agent data in `~/.wisa/dev/agent`, no OS URL-scheme registration, and no global shortcut.

`bun run dev --stop` stops only the processes started by `bun run dev` for the current checkout and profile, not the installed app. If you set `WISA_PROFILE_ROOT` at startup, use the same value when stopping. The command interrupts work running in that dev session.

Development-only overrides, unpackaged runs only: `OMP_BUNDLED_OMP=<path>` runs that binary instead of `resources/omp`, and `OMP_SIDECAR=source` runs the coding-agent source from a monorepo checkout through bun. Packaged builds ignore both. The app does not check that an override honors `PI_CONFIG_SOURCES` / `PI_PROJECT_CONFIG_DIR` or the isolated profile; using one is your responsibility.

## Packaging and releases

Installers contain the native MCP client, not the BrowserOS engine. For native browser E2E checks, set `WISA_BROWSEROS_MCP_URL` to the actual endpoint of a running BrowserOS neo instance. Source tests skip when it is absent; packaged tests fail.

```bash
bun run package:mac:arm64 -- --publish never   # dist/wisa-studio-<ver>-arm64.dmg
bun run package:mac:x64   -- --publish never   # dist/wisa-studio-<ver>-x64.dmg
bun run package:win       -- --publish never   # NSIS + portable
bun run package:linux     -- --publish never   # AppImage + deb
```

The full release runbook, including sidecar build order and artifact checks, is in [AGENTS.md](AGENTS.md) — read it before cutting a build. The packaging identity and cutover steps are in [docs/vi/appid-va-cap-nhat.md](docs/vi/appid-va-cap-nhat.md).

Actions reuse dependency downloads. Native addons remain pinned to the exact Core commit; source rebuilds let Cargo revalidate cached intermediates. macOS proves DMG/ZIP packages on each build host before transferring artifacts; Windows uses 7z level 5 to reduce compression CPU. All runtime and updater gates remain mandatory; installers are never restored from cache.

## License and credits

Starting with v0.9.55, WinSell's contributions in two SEO Audit files are under PolyForm Strict 1.0.0; see the [license scope](LICENSE-SCOPE.md). The [MIT license](LICENSE), original copyright notices, and rights already granted under MIT remain intact.

- oh-my-pi (upstream): https://github.com/can1357/oh-my-pi
- The GUI layer this build is based on (MIT), with its original copyright lines: see [NOTICE](NOTICE).
- WISA STUDIO contributors: [GitHub contribution history](https://github.com/smokeyduck/wisa-studio/graphs/contributors). To help, [report a bug or suggest an improvement](https://github.com/smokeyduck/wisa-studio/issues), or [open a pull request](https://github.com/smokeyduck/wisa-studio/pulls).

WISA STUDIO is not affiliated with, endorsed by or sponsored by Anthropic, OpenAI, Google or any model provider. See [NOTICE](NOTICE).
