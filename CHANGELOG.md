# Changelog

All notable changes to WISA. Version numbers continue from the GUI this
build is based on, so `0.9.46` here is the first WISA release and also
the point where the upstream GUI's history ends in this file. Release notes for
earlier versions belong to that project; see [NOTICE](NOTICE).

## [1.1.19] - 2026-12-12

Core source: `smokeyduck/oh-my-pi@0388fee7c888def1c6c179d763880e2fc1579896` (upstream `v19.4.11` with WISA patches).

- Official desktop releases now target Windows x64 (Intel/AMD) and macOS Apple Silicon only. Windows ARM is not supported; Linux and Intel Mac installers are no longer built or offered for download.
- Installer builds now run only when a release is requested. A single coordinating workflow builds Windows x64 and Apple Silicon in parallel, reuses exact verified Core build caches, and publishes only after both native package proofs and all updater checks pass.
- Development startup checks use an isolated local model instead of waiting for network model discovery before checking RPC and protected paste.
- Learning new skills is now opt-in when no Auto-Learn preference has been saved. Existing choices and learned skills are preserved; local Memory is unchanged.
- Light Mode glass surfaces have clearer edges and depth without adding hover spotlights or idle animation.
- The Tool index now has searchable, grouped tool rows with visible shortcuts and separate pin controls instead of square logo tiles.
- Visual feedback can be typed over Settings without its search field stealing focus or its keyboard shortcuts intercepting the annotation editor.
- Communication style starts with Pragmatic when no preference has been saved. Existing styles and project overrides are preserved.
- Fix macOS startup when the WISA display name differs in case from the app executable and helper names.
- The top bar takes one line and shows the workspace and session name side by side.
- WISA keeps a generated session name when the agent replans by default; the existing title refresh settings can still opt in.
- Tab accepts the selected composer suggestion, reaches the shell in the sidebar terminal, and otherwise moves keyboard focus. Cycle reasoning with Ctrl+Shift+L (Command+Shift+L on macOS) or the command palette.
- See how many Local Models versions should run, may run slowly or are unconfirmed, or fall below your device’s requirements. Versions are ordered by estimated quality, with a separate recommendation for your device.
- New conversations use OMP Core’s default auto-compaction threshold. Previously saved thresholds stay in effect, and you can still select a percentage from the composer.
- Long conversations open at the latest messages. Load earlier messages as you scroll back, without waiting for the entire conversation to transfer.
- Opening or refreshing several views no longer starts overlapping scans of the session list.
- Old Agent cards stay with the messages that spawned them instead of appearing beside a new request.
- Agent cards show the delegated work instead of headings like “Scope”. A message from a running Agent is labeled separately from completion.
- Open an Agent card to read its report separately from its conversation. The conversation loads when you open its tab.
- BrowserOS tries another published native connection or installed copy when startup fails. If it cannot connect, the Agent can continue public research without replaying browser actions.
- Load less JavaScript at startup and reduce idle work. Welcome artwork now rests between scene changes, and the conversation cache keeps only recent messages.
- Learned skills remain scoped to the default workspace or the project that produced them. Authored skills are unchanged.
- Activity starts on one line with animated status text. Open it to read the reasoning and tool results; replies stay visible in the conversation, outside the activity details.
- Eval titles appear as individual lines, shimmer while running, and stay visible after the reply. Open a line to inspect its code and output.
- Overview shows the latest tool steps for the current request, with their titles and outcomes.
- Activity shows what the agent is reading, writing or searching.
- The Files panel opens previewable links from a completed reply, plays local MP4 and WebM, and lets you create, rename or move files to the Trash. Right-click a file tab to close other tabs or tabs to its right.
- The conversation timeline sits on the left. Older turns group into short bars; open a bar to preview and jump to an individual message. Reply actions stay visible below the answer.
- The workspace uses a single toolbar, a centered start page and composer, and flat navigation and Settings surfaces inspired by FreeHand. Files, changes, terminal and worktrees are available from the workspace menu; model, approval and session behavior are unchanged.
- **New session** opens the composer without asking for a mode. Pick a project from the start page, or use **+** beside a project. Find older conversations outside your projects with **Search**.
- The header shows the current session and project instead of a persistent tab strip, usage counters or an application menu. Right-click a session in the sidebar or press Shift+F10 on its row to manage it.
- New sessions show the WISA logo and composer while the agent starts in the background. Notifications live in the session header. The tool directory opens over the conversation, and selecting a tool opens a full-size dialog above it.
- Settings loads its interface before the first click when the window is idle. The tool directory and tool dialogs use the same frame as Settings.
- Remove Agent Office, its settings, and session mascots.
- Find old and new sessions opened without a project under one Work group. Sessions keep their original folders. Newly added projects appear first among unpinned projects, and the sidebar scrolls while you drag projects to reorder them.
- The composer puts the microphone beside Send, shows reasoning on a compact slider, and highlights where to drop files.
- First-run setup offers WISA, another provider, or a model that runs on your device. It links to OMP release notes for subscription sign-in restrictions.
- Tool Directory tiles keep their labels in the top-left corner, with the icon tucked into the background. The reasoning slider shows the selected level above a thin, rounded track that changes from blue to violet as the level increases.
- Shared navigation and floating controls use live background refraction and rounded glass rims on Electron across platforms, without pointer-following lights. Text stays crisp outside the optical layer. Covered surfaces pause refraction; reduced transparency and high contrast use solid controls, and reduced motion limits animation.

## [1.1.18] - 2026-12-05

Core source: `smokeyduck/oh-my-pi@0096868b5f47d394f9a555c5183e9836d0e3b90c` (upstream `v19.4.4` with Wisa patches).

- Keep navigation labels readable in narrow sidebars and show the current reasoning and tool approval levels in compact composer buttons.
- Keep the composer controls on one row in split panes when they fit, without hiding the current reasoning and approval levels.
- In the session workspace, Tab only cycles the current model’s reasoning level without moving focus or inserting suggestions. Enter still accepts a suggestion.
- Turn on dictation from the microphone’s right-click settings. Read-aloud speaks only the final reply to a dictated message, never Agent questions, and does not use browser or system voices.
- When looking for a reusable capability, the Agent checks enabled skills and the Wisa Agent Packs catalog before searching elsewhere.
- Open Local Models from Providers to compare requirements, download official Ollama models and switch the current session to local inference in one step.
- Local Models shows other downloadable versions even after you install one. Wisa preloads the selected local model when the runtime is free and keeps it available for 15 idle minutes; Faster response extends that to 30 minutes for the selected version.
- Remove a downloaded version from Local Models to free disk space without deleting conversations. Switch any open chat using that version to a different model first.
- See when a local reply reused cached context, and stop a slow local turn directly from the waiting indicator.
- Browse providers in a responsive grid of square cards, with translated model counts and connection controls.
- In Work, the Agent uses absolute paths for requested files outside the Work folder and uses the built-in browser for page interactions. System permissions and tool approvals still apply.
- Expand reasoning while the model is thinking and collapse it when the model moves on. The thinking indicator is translated.
- Choose whether a `/btw` question may prepare a reply for the main conversation. Review the draft before sending it.
- Manage saved secrets with `/secrets` and protect pasted credentials before they enter the composer.
- Honor per-session approval keyboard settings, optional confirmation when Escape stops a turn, and the sleep-prevention setting during a Live call.
- When a conversation is too short to compact, show a warning. An approved plan still runs on the intended execution model, and a compact-first model switch can continue.
- See which fallback models were skipped because the conversation needed a larger context window.
- Use `/sampling` to inspect, set, or clear sampling overrides for the current conversation.
- Open the picker with `/model` or `/switch`, or supply a model selector with a reasoning level and service tier directly.
- Sign in to MiniMax China with an API key and see why a provider is unavailable when its service shuts down.
- See when an MCP server is configured for another operating system instead of mistaking it for a failed connection.
- Use `/tmp` and Git for Windows directory aliases with Bash `cd` on Windows.
- See related scan coordinators and reviewers in Agent Hub without offering controls that cannot manage them. Their usage counts toward the session’s subagent spend.
- Show a retry failure if the model returns no usable reply and there is no message to show in the conversation.
- Update the libraries that sanitize document previews and validate local-model and browser responses.

## [1.1.17] - 2026-12-03

Core source: `smokeyduck/oh-my-pi@4beadcc47507019aee71997f95082a436ea4cd9d` (Core 19.4.1 with Wisa patches and post-release upstream changes).

- Clicking Resume Agent after a BrowserOS handoff continues the same Agent turn without another chat message.
- Select 20% by default in Studio’s context strategy. Auto follows Core’s adaptive threshold. Percentage choices apply to the current conversation even after the provider session changes.
- Place mascots above session tabs, including split tabs, so they no longer cover the tab frame.
- In Agent Office, align chat with the top of the floor and dock it to the right. Click an agent in the room or roster to read that agent’s conversation.
- Replace department navigation with a shared To-Do bar showing current work and the task lists for each agent.
- Keep project names clear in split tabs. Open conversation tasks only on click or keyboard activation, edit the main agent’s tasks in the shared Office To-Do list, and keep loading indicators separate from text.
- Open an expanded preview of unsaved Office designs from Settings. Use `/customize-office` to draft or import custom floor drawings, room names, colors, and layouts before applying them.
- Reduce work when scrolling long conversations, streaming replies, and reopening session history.
- Cut duplicate session-list scans when several workspace views are open.
- Pause video wallpapers and subagent transcript polling when the conversation is covered. Skip loading the portable Notch window when Notch is off, and open the conversation search database only when used.
- Reduce typing latency in the message composer, including on Windows and Linux.
- Keep Agent questions silent unless read-aloud is enabled in Settings.
- Keep the last audio when finishing dictation and tell the user when the microphone sends no sound. Read replies as prose rather than Markdown or code. On macOS, use an installed Vietnamese voice immediately in Automatic mode.
- Keep provider sign-in available after switching tabs or leaving the Providers page. Show failures on the affected provider, offer a copyable sign-in link if the browser cannot open, and allow adding an API key without signing out first.
- Run independent Agent tool calls in parallel. Large attachments are resized for model compatibility unless you enable **Keep Original Image Size**. The old auto-resize setting is no longer used.

## [1.1.16] - 2026-12-03

Core source: `smokeyduck/oh-my-pi@bf11b613306cba183f090b816b38b14dc16c0af0` (stable Core 19.4.1 with Wisa patches; synchronized against upstream `v19.4.1`).

- Fix BrowserOS neo connections from Agent sessions on Windows when no `HOME` is set, and allow time for a slow MCP startup or a changed endpoint. Startup errors identify the failing step; a rejected tool call no longer disconnects the browser session.
- Keep BrowserOS available after a cancelled action. Agent requests to pause browser control must specify a human handoff; ordinary troubleshooting does not require clicking Resume Agent.
- Keep sessions in their existing sidebar order when opened for viewing, preserving pinned sessions and workspace sorting ([upstream #94](https://github.com/nornzach/oh-my-pi-gui/issues/94)).
- Play local MP4 and WebM videos inline in conversations, with playback controls and seeking, without fetching remote videos ([upstream #95](https://github.com/nornzach/oh-my-pi-gui/pull/95)).
- Show an actionable reinstall instruction when the packaged Agent binary is missing or cannot be executed ([upstream #97](https://github.com/nornzach/oh-my-pi-gui/issues/97)).
- Keep provider edit actions below the scrolling model list and check for provider model updates once at startup. Show cleaner model names in the chat picker and make it clear how to use image, video, and speech models with their dedicated tools.
- Keep image, video, and speech models out of the chat picker, including older AskWisa entries saved under custom provider names. They remain available to their dedicated tools.
- Keep `Shift+Tab` scoped to the active composer in split view. The plan inspector opens when a plan is written or proposed, not just when Plan mode is enabled. Restore approved plans from the transcript and read drafts stored under shortened Windows session paths.
- Mark a range of conversation messages and draft a reusable skill in a separate Chat. Review the excerpt before sending and edit the proposed `SKILL.md` before saving it to Skills.
- Keep Add models or providers and Model Roles side by side at equal widths in the model picker, even in a narrow window.
- Open Model Roles in Automatic mode. Switch to Manual to pin specific roles in the profile or project, without changing the defaults for other roles. Choose a video model for MP4 generation or let the Agent use an available one.
- Start a new agent session with the `+` next to a workspace. Session tabs use larger titles and visible borders even when inactive, and show the workspace when it differs from the title.
- Restore open session tabs, their order, selection and splits after a normal quit or an unexpected stop. Opening Wisa from a folder no longer replaces the previous windows.
- Side questions show workspace reads and web searches as they happen. They answer directly without asking for clarification and cannot edit or delete files. Copy or branch from the answer, or explicitly send the question to the main model; the send option is enabled by default.
- Keep the system shell available in Terminal when no other shell profiles are detected. On Windows, choose PowerShell or Command Prompt when installed; Git Bash is optional. Click outside Terminal to hide it without stopping the shell.
- Agent-controlled Terminal respects Bash approval restrictions when running commands, opening shells, or sending input. Reading terminal output is unaffected.
- When Wisa's SSH multiplexing is turned off, interactive SSH terminals leave connection sharing to your OpenSSH configuration.
- Show readable keyboard shortcuts for macOS, Windows, and Linux in menus, tooltips, and shortcut settings.
- Show when automatic model routing is choosing a model for a subtask and which model it selected. Credit Jev when it made the choice.
- Turn on Office in Settings to show session mascots on tabs and open the live agent floor plan. Rearrange rooms, change colors or use your own floor plan image, and import, export or restore the default Office theme. Assign mascots to sessions and customize how each mascot moves.
- Auto compaction defaults to 20% of the active model's context window from 1M tokens onward, without a fixed token limit. Smaller windows use the reserve-based threshold. Explicit thresholds still win.
- Remove the 10% compaction preset from the quick menu without changing existing settings.
- Keep Office visibility in sync across open windows so turning it off hides every tab mascot.
- Show slash command options as soon as the full name is typed, including `/computer` before the first space.

## [1.1.15] - 2026-12-01

Core source: `smokeyduck/oh-my-pi@b90223595be9ecafaf9b1d6410fa7a2c762772d7` (stable Core 19.4.0, unchanged from v1.1.14).

- Fix a Windows startup crash (`EPERM` while upgrading an older Wisa profile with linked Agent Packs such as Cloudflare). If v1.1.13 or v1.1.14 cannot open, close Wisa and run the v1.1.15 installer over the existing installation. Do not delete your profile folders.
- Keep linked Agent Packs pointing to their copied cache on Windows, macOS, and Linux without changing the original profile. A missing pack cache no longer blocks the Windows upgrade.

## [1.1.14] - 2026-12-01

Core source: `smokeyduck/oh-my-pi@b90223595be9ecafaf9b1d6410fa7a2c762772d7` (unchanged from v1.1.13).

- Fix a Windows startup crash during migration from an older Wisa profile. Keep existing settings and sessions, and leave the original profile untouched. If v1.1.13 cannot open, run the v1.1.14 installer over the existing installation without deleting profile folders.

## [1.1.13] - 2026-12-01

Core source: `smokeyduck/oh-my-pi@b90223595be9ecafaf9b1d6410fa7a2c762772d7` (stable Core 19.4.0 with Wisa patches; synchronized against upstream `v19.4.0`).

- Store Wisa's desktop and agent data together under `~/.wisa/studio`, with an independent `~/.wisa/dev` profile. On first launch, copy existing Wisa-only data locally if the destination does not exist, leaving the originals and the omp CLI profile untouched. Prefer `.wisa/` in workspaces and continue to read the matching legacy folder without automatically rewriting it.
- Keep activity details steady while the agent writes between tool calls. A completed call no longer closes and reopens the same group, and manually folded work stays folded during that phase.
- Simplify the live Thinking indicator by removing the count and estimated token rate. The loading ring now rotates smoothly and stays still when reduced motion is enabled.
- Refresh a saved provider’s model list in one click without rebuilding it by hand. Use AskWisa’s advertised image, video, and speech routes instead of showing those models in the chat picker.
- Add an opt-in video generation tool that saves MP4 files and can resume an existing video job without submitting it again.
- Search every Agent Pack from its catalog, including in Settings. Category counts include uncategorized packs, and both Agent Packs and the three Community Skills boards show 50 results per page and remember the last browsing page.
- Import a packaged Wisa App Plugin from GitHub or from a local file. GitHub packages are installed disabled; enabling one remains a separate action.
- Keep the Plugin catalog visible while you read details in a right-hand sidebar. Browse and install ready-to-use offline plugins from Community without looking up a GitHub link.
- Install BrowserOS neo only by choice, after connecting a model or in Settings → Updates. The title-bar globe opens the vendor browser; Agent tools connect through its native local MCP server without remote debugging or changes to the system browser default.
- Choose the dictation language per session and see which speech source is in use. Choose a shell directly from an empty Terminal panel.

## [1.1.12] - 2026-11-30

Core source: `smokeyduck/oh-my-pi@593c443145a740801a16afee414309f559b4ef9f` (stable Core 19.3.0 with WISA patches; synchronized against upstream `v19.3.0`).

- Apply personal and project MCP configuration changes to running sessions, pick up newly saved OAuth credentials, and reconnect against the current configuration without restarting Wisa. Keep existing project policies and tool restrictions.
- Keep MCP status and tool counts synchronized between Settings and Overview, including background sessions. Show the actual connection error when reconnect fails instead of a generic instruction to inspect logs.
- Refine project navigation with clearer workspace/session hierarchy, narrower inset session rows and quieter shared surfaces while preserving selection, pinning, branches, drag targets and keyboard actions.
- Start NotchIsland disabled when no preference has been saved; preserve explicitly saved choices.
- Explain WISA's top-up-as-needed and no-auto-renewal benefits during onboarding without claiming an unverified price advantage over every provider.

## [1.1.11] - 2026-11-30

Core source: `smokeyduck/oh-my-pi@fc74f5908d3372f9169dcb6e813d44a1ec41d715` (stable Core 19.3.0 with WISA patches; synchronized against upstream `v19.3.0`).

- Avoid duplicate Notch snapshots for a single tool/run event batch and skip snapshot construction when no native helper can receive it. Release closed-tab listeners immediately instead of retaining disposed sidecars until the window closes.
- Keep inactive community-video cards free of playback observers and global visibility/motion listeners without changing their first frame, source quality or active playback.
- Detect the interface language automatically unless explicitly selected, expand desktop and native translations to ten languages, and localize Skills and cache-usage labels consistently.
- Put Plugins and enabled plugin navigation in the sidebar tool index instead of a separate footer button; preserve pinning, private storage, consent, all plugin surfaces and session drafts.
- Keep streaming commentary and activity groups from overlapping, including reduced-motion mode. Apply the ordinary Studio Computer tool policy in bridge and child contexts while preserving explicit ask/deny settings and operating-system permissions.
- Open session history at the recent end and load earlier messages in batches when scrolling upward, preserving the reading position and access to full-conversation search. Keep the existing appearance while reducing repeated work in streaming text and session metrics.
- Make the built-in Notch session-first for Wisa: distinguish session source from actual provider/model, prioritize approvals and failures, show retry/compaction/idle states and elapsed running time, and replace empty usage space with real session counts. Preserve native approval/jump behavior and external-agent opt-in without reading credentials or inventing quotas.
- Rotate friendly slow-response hints in all five interface languages, optionally naming the globally detected Internet egress provider and ASN. Require explicit consent before querying ip.guide, keep public IP/location out of renderer state and storage, provide a Settings opt-out, and distinguish offline state from an unproven network outage or VPN/proxy route.
- Follow the system appearance when no theme is saved, including after Reset to defaults, instead of falling back to Light. Apply the same default to the startup canvas while preserving explicit built-in, custom and community theme choices.
- Explain Prewalk as a one-shot model handoff after planning and the start of file changes, with visible, screen-reader-associated help in session options. Localize its name consistently across session controls, commands and Agent Hub in all five interface languages without assuming the target model is faster or changing Core behavior.
- Add session-opt-in `/customize-plugin` and Plugin Studio on Core's existing native plugin runtime: immutable source drafts, per-file review, selected-revision apply with native confirmation, rollback and portable community export/import. Include a working Quick Brief prompt plugin. Keep authoring unable to install or execute drafts, revoke grants on session/sidecar changes and compose them independently with Notch customization. Reload declarative components through Core and use its restart-required activation flow for executable changes; native extensions, hooks and MCP remain explicitly unsandboxed.
- Restore shell, file-editing and eval tools in Work, choosing file/CLI operations for nonvisual tasks and computer use for actual desktop interaction without bypassing approvals. Give the floating tool index a 360px width bounded by the viewport. Default the right sidebar to the active tab's Files view while preserving an explicitly saved panel preference.
- Open the sidebar tool index as a floating, scrollable panel over the project list without moving project or session rows. Dismiss it with Escape, an outside click or keyboard focus leaving the panel, while preserving the feedback overlay and pin actions.
- Keep Liquid Glass on shared sidebar surfaces rather than beveling every project row and small action. Give project navigation a quiet section divider, aligned workspace/session rows, compact secondary controls and a clear active-session marker; retain keyboard actions, multi-selection, drag targets and reduced-effects modes. Detect a new profile's language from ordered system preferences, including English, without inferring it from location or overriding a saved choice.
- Add About & author as the final Settings page, introducing Hưng (smokeyduck), Wisa developer and founder of Công Ty TNHH WinSell. Include square GitHub/Facebook profile previews with bundled public profile photos, the Wisa repository and an optional coffee invitation through a normal Facebook conversation. Keep the page available offline without third-party embeds and translate it into all five interface languages.
- Redesign the product website around Wisa's graphite/champagne Liquid Glass identity, a current Vietnamese renderer capture, keyboard-accessible previews and six exact release downloads. Bundle GSAP locally, generate OpenGlass material tokens and ship self-hosted Inter with credits. Add factual FAQ/JSON-LD, canonical/social metadata, sitemap and AI-readable product references; keep no-JavaScript/API-error fallbacks and reduced-effects modes.
- Always show the narrated conversation and remove the conversation-detail setting, including legacy Compact overrides. Open each activity group while it runs and collapse it when it finishes, with manual access to settled details. Keep reasoning and long tool output behind their own disclosures, reuse grouped file reads and omit successful checklist receipts already shown in the task panel.
- Settle unanswered live tool calls as interrupted when a turn ends, without changing completed results or ending calls at nonterminal retry boundaries.
- Expand Community to 16 original video themes with complete scene-matched UI palettes, six-card pagination and cross-collection search. Hide source/license buttons on cards while preserving packaged attribution. Bundle 14 openly licensed videos; download Cyberpunk 2077 and Rockstar's GTA VI animation only on explicit personal-use selection. Preserve palettes and media across restarts, pause inactive previews and honor reduced motion.
- Default new Studio reasoning selections to High without overwriting explicit settings, saved session selections or model effort limits. On a provider's first connection, select and remember its first usable catalog model after discovery; keep later refreshes, reconnections and explicit model choices unchanged.
- Keep repeated agent reply acknowledgements inside the owning task card rather than separate transcript lines. Verify incoming/relay/autoreply bursts, retained task facts, reopening history and access to the agent's read-only conversation.
- Add a default-on welcome-screen switch and per-mode/per-scene title and description editing to Choose theme. Persist custom text and visibility, allow blank text and resetting individual scenes, and stop welcome animation while the whole block is hidden.
- Keep model-role dropdowns inside the visible page or dialog: open upward when needed, constrain long lists to the available height, and reposition on scrolling or resizing.

## [1.1.10] - 2026-11-29

Core source: `smokeyduck/oh-my-pi@305f0a29d9504f10b1b6f31adeab61ef8c8b3c20` (Core 19.3.0 with WISA patches).

- Integrate upstream Core 19.3.0 while retaining Wisa's isolated configuration, full display transcript, session-scoped tools, model routing, hosted browser and explicit cloud-dictation consent. Adapt managed-skill provenance, virtual-terminal overlay focus and workspace-memory rescoping to the updated native contracts.

- Update Vietnamese and Russian settings and enum-option translations for the Core 19.3.0 schema.

- Finish quitting after browser-profile cleanup without re-entering Electron's current `will-quit` event, fixing clean shutdown and restart on macOS.

- Show guided command activation and the user's initial prompt instead of internal interview instructions, including persisted legacy goal kickoffs. Update Core's goal interview to use `ask` forms when available, preserving tool restrictions and cancellation.

- Present goal setup as a conversation starter backed by Core's `/guided-goal` interview, with an optional initial idea, Enter to send and Shift+Enter for newlines. Keep goal creation with the agent after clarification, and retain the existing controls for established goals.

- Give the reasoning slider a live branching signal diagram, effort-linked transmission rhythm, glass lens thumb and filled detents. Preserve native range input, preview/commit behavior, model-specific effort limits and reduced-motion/forced-colors accessibility; Auto remains a policy rather than maximum effort.

- Always launch Browser Use with a full visible browser window, including isolated installation/update checks. Remove the headless launcher option rather than retaining a hidden fallback; preserve the separate temporary profile used by checks.

- Keep the reasoning popup and its uncommitted preview open when the feedback overlay takes focus, including Ctrl/Cmd+Shift+F and annotation editing. Preserve normal outside-focus dismissal and Escape cancellation. Standardize hand-drawn functional UI icons on the existing Lucide library; leave the welcome artwork, provider logos and data visualizations unchanged.

- Prefer installed Google Chrome for Browser Use with a separate persistent Wisa-only Chrome profile, preserving bundled Chromium when Chrome is absent. Support explicit `WISA_BROWSER_USE_BROWSER=chrome|chromium` selection without importing personal browser data or silently falling back after a launch/sign-in failure. Google sign-in remains a user-verified acceptance gate, not a claim based on cookie tests.

- Keep Browser Use cookies, history and browser-saved data in a persistent Studio-only profile shared by interactive Agent sessions. Reuse one browser to avoid profile-lock races and wait for Chromium shutdown before quitting. Isolate update checks from saved data. Prefer Browser Use without prohibiting other authorized tools; document Google's automation sign-in restrictions without promising a bypass.

- Build and native-verify immutable release candidates on `main`, then promote only the exact GUI/Core revision to a draft on manual dispatch. Revalidate workflow provenance, GitHub archive digests, installer SHA-256 and updater SHA-512/size; merge both native macOS feeds. Keep push jobs read-only, all cold-build runtime gates and a seven-day cold fallback. This moves build work ahead of dispatch; it does not claim a measured 10× end-to-end speedup.

## [1.1.9] - 2026-11-29

Core source: `smokeyduck/oh-my-pi@31e90ad2ae4f1c50d718755f37a102959c4bf43f` (Core 19.2.1 with WISA patches, synced with upstream stable `v19.2.1`).

- Select the main renderer explicitly in packaged GUI and Browser Use proofs, including shutdown; the floating Notch is the first Electron window on Windows/Linux. The unpublished v1.1.8 candidate was stopped by the Linux runtime gate before upload.

- Defer an idle app quit until the cancelled `before-quit` event unwinds, so macOS reaches `will-quit` and exits instead of leaving a windowless process. The unpublished v1.1.7 candidate was stopped by the packaged GUI shutdown gate.

- Align the release sidecar probe with Wisa's 20% compaction default; use distinct legacy and explicit-override thresholds so configuration isolation and precedence remain checked. The unpublished v1.1.6 candidate was stopped by this outdated assertion.

- Cache dependency/tool downloads and verified, host-specific offline Browser Use payloads across releases; reuse Cargo build intermediates only behind source-build verification. Verify each macOS package on its build host before staging it, avoiding an extra installer transfer and cross-architecture barrier. Use standard level-5 Windows 7z compression while retaining every installer, RPC, locale, architecture and Browser Use runtime gate.
- Stop native Notch helpers automatically when their owning Wisa process exits, including crashes, force-quit and development smoke shutdowns that bypass Electron's quit events.
- Add session-opt-in `/customize-notch` and the `notch_app` tool for free-form HTML/CSS/JavaScript mini-apps. Persist source revisions, preview/apply/restore them, and keep stop/version management outside the sandbox. Confirm activation and each privileged SDK invocation in trusted Wisa dialogs; revoke the tool on opt-out or session/sidecar changes without removing saved apps.
- Order model-picker manufacturers by an editorial popularity priority and models within each manufacturer by descending catalog INT. Keep unscored models last, deterministic name/id/provider tie-breakers, and original provider routing.
- Watch main and preload during development so newly added IPC features do not run against a stale backend. Wait for the previous Electron process to close before restarting after a main rebuild, avoiding profile-lock races. Distinguish background-settings failures from unsupported media and show an explicit restart instruction for missing native APIs.
- Enable the customizable Notch panel and its idle display by default, preserving explicitly saved opt-outs; retain native launch diagnostics in Logs.
- Default Changes to session edits. Replace the side-question preview list with a full History picker, shorten its guidance, and support pasted images with removable previews and persisted side-question attachments.
- Add a subtle model-manufacturer color wash and blurred logo inside the composer, with solid accessibility fallbacks. Keep the logo monochrome like the model selector; apply brand color only to the surrounding wash.

- Move Notch settings to a dedicated localized page with explicit draft/save/discard, layout preview, reorderable sessions/clock/note/activity widgets, appearance and behavior controls, and versioned import/export presets without secrets or installed connections. Keep the MIT-derived native panel on macOS and add an isolated floating Electron panel for Windows/Linux.
- Add opt-in Claude/Codex permission hooks, notification hooks for Cursor/Gemini/Copilot, an OpenCode plugin and an authenticated local custom-agent protocol. Merge and back up agent configuration without granting trust; accept only explicit request-bound allow/deny for external approvals, falling back to the agent prompt on failure or cancellation.
- Hide closed desktop windows to the background without discarding tabs, drafts or running sidecars. Restore through tray/Dock/shortcuts/deep links; keep explicit Quit on the active-task and unsaved-file confirmation path, and retain the window if no background restore route exists.
- Resolve main-process asset paths from emitted ESM chunks and load the floating panel's CommonJS preload explicitly, keeping packaged and development launches aligned.
- Simplify Notch settings into compact expandable controls, shorten labels in all five languages, and replace verbose agent rows with square cards using tilted, softly blurred brand marks. Keep connection commands in expandable details and preserve explicit save and permission confirmations.
- Add a profile-local image/video wallpaper picker at the bottom-left of the composer, spanning the transcript and composer with muted looping playback, pause/reset controls, and all five interface languages.
- Introduce a first-use Wisa tutorial after a usable provider and at least one model are verified; remember completion separately from connection setup.
- Rename the desktop display name to Wisa while preserving application IDs, profile locations, sidecar names and release artifact names.
- Remove the welcome logo's background tile and box shadow so the transparent WISA mark sits directly on the welcome artwork in every theme.
- Default desktop context compaction to 20% of the model window and retire the 10% preset, including when reading a legacy 10% setting. Preserve explicit Auto, fixed-token and per-model overrides.
- Import official Claude and ChatGPT data-export ZIP/JSON files separately from local Claude Code/Codex sessions. Preview and select chats, batch-import resumable histories with branches, preserve the original export and reference data privately, and report missing files, unsupported content and partial failures instead of claiming full account migration.

- Size the composer's model picker to its label instead of expanding short names into unused space; keep long model names shrinkable and preserve version suffixes in compact panes.
- Give Settings navigation items more vertical breathing room and use the shared Liquid Glass button for Back to chat, preserving scrolling and keyboard focus styling.
- Use an opaque, theme-colored background for the right sidebar when it overlays split or narrow conversations, keeping underlying chat text from showing through. Preserve Liquid Glass for docked sidebars and forced-colors accessibility.
- Use Core's full display transcript directly, with compaction and in-place handoff dividers in chronological order. Remove the custom older-history preview, manual load buttons, boundary limits and GUI history-fold preference; keep model context maintenance and terminal settings unchanged.
- Keep sends and queued follow-ups disabled until pasted or selected images finish loading. Capture attachments from the owning draft at send time, preserve overlapping image reads, and discard stale reads when the session resets.
- Adapt Overview card spacing and columns to the panel's available height and width, preserving scrolling for genuinely long content. Shorten and wrap composer prompts, move inactive Plan into session controls, shorten the Modes label and preserve the end of long model names when space is tight.
- Replace the theme list with a responsive preview gallery, separate Light/Dark tabs, a dedicated System choice and an explicit current-theme marker. Keep global search, custom-theme editing and unavailable-file notices; support arrow-key navigation across the card grid.
- Keep Liquid Glass visible on navigation and controls before hover, with stronger hover/focus highlights and the existing accessibility fallbacks. Add manufacturer SVG artwork to the composer model selector and remove its redundant workspace control; workspace management remains available elsewhere.
- Cycle the empty-conversation artwork and welcome text through three slow scenes in Coding and Work. Give the text mode-specific prompts and distinct typographic treatments without shifting the composer; retain the existing illustrations, pause while hidden, and keep Reduced Motion static. Replace the reasoning menu with a keyboard-accessible horizontal slider that previews locally and saves on release.
- Restore Balanced to Core's default compaction order and retention, label it Default, and restore the Auto threshold label. Remove the GUI-only Economy/100k recommendation, text-first policy and predictive history-loss panel; keep explicit session settings and Core's compaction engine unchanged.

- Defer secondary dialogs and file-editor code until first use, keep Mermaid and shared helpers in separate chunks, and start the private stats server only when a dashboard or trace requests it. Share the startup wait so first-use requests can complete without a second command.
- Pause shared elapsed-time ticks and subagent roster polling while the window is hidden, refresh immediately on return, and reuse prepared execution-time intervals instead of sorting the session transcript on every clock tick. Keep agent events, background jobs and tray quota updates running.

- Drive shared dialogs, popovers, disclosure bodies, workspace sidebars, settings page changes and travelling selection marks with GSAP. Use short, non-overshooting ease-out entrances and faster exits, interrupt motion on rapid direction changes, and immediately settle animations when reduced motion is enabled. Keep streaming text and conversation scrolling stationary.

- Bound queued chat messages to a two-line preview with an expandable, scrollable full view. Automatically reduce submitted text on Enter, modified Enter and queue shorthand after expanding paste markers: compact valid JSON without reserializing values and trim redundant prose whitespace, preserving commands, code, Markdown hard breaks and log records. Keep original drafts for history and failed-send recovery; no provider call or lossy summarization.

- Replace the centered Modes dialog and composer submenu with an independent, session-scoped right sidebar for Goal, Loop and Agent Team (the localized display name for Core Vibe mode). Keep Plan as an immediate composer toggle and the existing Files/Terminal inspector independent. Start new goals through Core's guided interview, including `/goal <objective>` and `/goal set <objective>`; preserve live goal controls and explicit Core management commands.

- Localize built-in model-role names, accessible controls and save notices across all five languages. Compact assignments into responsive rows with an optional role guide; shorten Jev controls and move connection/technical details behind disclosure while keeping its data-sharing notice beside explicit enablement.
- Apply OpenGlass UI's Liquid Glass materials through one global design-system layer: navigation, composer, dialogs, menus, settings, cards and shared controls follow dark/light and custom theme colors. Keep transcript/code surfaces readable, avoid per-row blur, and honor reduced transparency, high contrast and forced colors.
- Rebalance Liquid Glass by theme: reduce dark-mode bloom and bright rims; reveal the tinted backdrop in light mode instead of stacking white highlights. Add breathing room to sidebar navigation and composer controls, and preserve compact-pane layout and accessibility fallbacks.
- Localize untitled Work session tabs and split-pane labels instead of exposing the internal `work` directory name; preserve project names and explicit session titles.
- Remove empty-conversation starter cards and center the welcome group in the transcript area across Coding, Work and Chat.

- Keep Terminal inside the right sidebar with an embedded shell launcher, show the active tab name, and remove the header close button and Overview's Changes card.
- Share live, task-scoped MCP state between Overview and Settings; refresh on runtime events and once per second while visible, discard stale reads across session changes, and stop advertising cached tools from disconnected servers. Remove the official MCP catalogue and its installation/IPC path; manual server configuration remains available.
- Dock the right sidebar beside a single conversation when there is room for both, keeping at least 560 pixels for chat. Narrow windows and split sessions retain the pane-scoped overlay; resizing the window preserves the chosen sidebar width.
- Add Jev/TypeSafe sign-in and API-key entry directly to Model Roles, reusing provider credential controls. Native task routing assigns an eligible TypeSafe Judge model and requires explicit opt-in before sharing assignment excerpts; chat-role assignments stay unchanged.
- Simplify first-run setup to two connection cards: WISA sign-in or other providers, with stacked brand artwork and custom endpoints available in the provider picker.
- Align WISA Dark/Light with the brand guide's charcoal/pearl neutrals and champagne/bronze accents, including startup and native caption colors. Use the matching brand hover colors for primary actions without a white glass wash; preserve theme IDs, custom overrides, and semantic status/syntax/provider colors.
- Forward live configuration-warning changes from Core and reconcile startup's missing-default-model notice with the current session: remove stale warnings after model selection and offer an in-app model picker instead of terminal login instructions when setup is incomplete.

## [1.1.5] - 2026-11-27

Core source: `smokeyduck/oh-my-pi@70b0a534cacc3ea6d6d1b67c696970d92ba6a86a` (Core 19.2.1 with WISA patches, based on upstream stable `v19.2.1`).

- Browser Use opens a separate Chromium window you can see and interact with. Background update checks stay headless.
- In interactive Studio sessions, Computer uses the normal tool approval policy instead of asking on every action. Core can bring the target forward when needed; explicit restrictions and Escape still apply.

## [1.1.4] - 2026-11-27

Core source: `smokeyduck/oh-my-pi@5ed3cc798c0d4f06ef641e4bd177c1202cdec98c` (Core 19.2.1 with WISA patches, synced with upstream stable `v19.2.1`).

Intel packaging now uses the same `resources/omp.x64` binary for smoke tests, locale coverage, and bundling. macOS updater ZIPs use normal compression to shorten packaging time.

The packaged Browser Use probe compares real workspace paths on both sides, so Windows 8.3 and macOS `/var` aliases do not fail an otherwise correct assertion. Release CI warms source-built Windows and Linux native addons for the exact pinned Core commit without skipping runtime checks.

- The context strategy skips image archiving when an OpenAI Chat Completions route is configured to strip images. The capability badge reports declared support, not a live provider check.
- Stop inferring image input for custom OpenAI-compatible routes from fuzzy matches on other providers. Explicit model configuration and provider-reported modalities still take precedence.
- Show the target and action in Computer approvals. Core blocks input if the approved target changes while the dialog is open, and defaults to background-only desktop input unless a takeover mode is explicitly configured.
- Replace the embedded WISA Browser with OMP’s `browser_use` tool. Ask the agent to browse instead of using the toolbar globe. Studio bundles the official Browser Use 1.0.8 Python package and local headless Chromium with a separate temporary profile per browsing session. It requires no Browser Use account or cloud browser, does not read personal Chrome profiles, and leaves existing WISA Browser data untouched.
- Check for stable Browser Use releases on GitHub at startup and daily. Activate a new version for new agent sessions only after a local Chromium check passes; failed updates leave the working version in place.
- Support `WISA_BROWSER_USE_AUTO_UPDATE=0` for offline or deterministic runs; release smoke tests use it to exercise the bundled version.
- Remove GUI Tool Profiles. Coding uses Core tool and edit settings; Work keeps a smaller tool set with `computer` available by default, subject to settings and approval.
- Clarify that `find` in Auto mode is enabled when the first available judge candidate uses a native backend.
- Add opt-in `task.judgeRouting`: the native Judge receives a bounded assignment excerpt and can pick an already approved subagent route, without overriding explicit pins or receiving the parent transcript.
- Let each project use an existing Obsidian vault as the sole store for reviewed notes and lessons, separate from automatic Memory. No migration or fallback writes.
- Default Studio dictation to on-device Whisper Small and Vietnamese unless configured otherwise. Cloud dictation requires an explicit cloud model selection.
- Add local Vietnamese voice selection and preview, and queue read-aloud in message order with per-run stop. Windows only uses a system voice if its installed language matches.
- Split Agent sessions in the same workspace can check each other's status and exchange short handoffs with `workspace_peer`. Messages stay in memory and never start a turn.
- Overlay the right sidebar without resizing the conversation, keep Plan mode in the composer, and preserve recent Git and file previews when reopening the sidebar. Remove the Agents sidebar tab; subagent cards remain in the conversation.
- Stack split panes in narrow windows and distinguish their session names and status. Open the system terminal from the selected workspace; agent-owned interactive commands still use the embedded terminal panel.
- Use Core’s first-event and idle stream timeouts for interactive tabs: five minutes before the first event and three minutes thereafter unless explicitly configured. Do not replay the prompt from the UI.
- Keep Handoff and compaction success on their summary cards, including after reload. Hide built-in style reminders without hiding project rules.
- Group reasoning, background updates and intermediate reports in one compact activity disclosure. Keep the final reply visible, show failures and background counts, and leave successful checklist updates in the todo panel.
- Keep subagent narration and results in the owning card, including after compaction. Reusing an agent adds a card to the new turn; its transcript opens read-only with instructions on the right and replies on the left.
- Keep replies visible during todo reminders and show when a run finishes without a final reply. Leave space above the composer and hide Jump to latest at the bottom.

## [1.0.1] - 2026-11-26

Core source: `smokeyduck/oh-my-pi@321709b5cee9e55654083086c2f9cc9097737618` (Core 19.2.1 with WISA patches, synced with upstream stable `v19.2.1`).

- Keep left-sidebar projects in a stable order when switching sessions. Drag-and-drop still saves the chosen order.
- Keep queued input visible while its request starts, until the transcript records it.

## [1.0.0] - 2026-11-25

Core source: `smokeyduck/oh-my-pi@31da293d40d1bf502bc2f7aac6b581aae8fd6f8a` (Core 19.2.0 with WISA patches, synced with upstream stable `v19.2.0`).

- Composer questions now show one step at a time with a progress counter, Back and Next, and an auto-sizing card. Single-choice, multiple-choice, and written answers are kept between steps and sent to Core together.
- The right sidebar has a compact icon toggle, opens wider by default, and sits beside the chat instead of covering it. Files reuses recent directory listings, and Changes loads diff bodies only for expanded files.
- While an `ask` question waits for an answer, Studio shows a user-wait status and Core stops automatic prompt-cache refresh requests until the next model turn.
- Port three updates from the upstream desktop GUI: bypass provider proxies for local and private addresses, with a direct-connection toggle; close expanded process, reasoning, and tool output from the footer; and keep built-in slash-command output visible when the transcript refreshes.

## [0.9.56] - 2026-11-25

Core source: `smokeyduck/oh-my-pi@9e97421512282acee98a5e728adf575c4b55895d` (Core 19.2.0).

- The right sidebar toggle is clearly labeled and sits at the right edge of the tab bar. The title bar no longer repeats the active session status.
- Reasoning starts at the model's declared default level when known. The composer only offers Off when the active route supports disabling reasoning.
- Workspace histories start expanded unless they were explicitly collapsed.
- New sessions use the last model successfully selected in the composer, even if that model is still being discovered when the session opens.
- Plan approval no longer reports failure when execution opens a fresh session. The inspector retains the approved plan, and the conversation shows a compact approval card instead of internal instructions.
- Auto-compaction now defaults to the model's reserve-based threshold. Explicit thresholds stay unchanged. Chat usage shows uncached input, cache reads, and cache writes separately.
- A slow startup RPC no longer permanently marks a live agent as failed. Studio recovers the session when Core answers again and uses lightweight idle health checks.
- Windows no longer boots a duplicate idle agent. Conversation indexing starts on search rather than launch, and long transcripts avoid rebuilding entrance state and coalesce resize-driven scrolling.
- Spaced out reasoning and execution disclosures in the conversation.
- The model picker shows the session model and cached choices without waiting for provider catalog discovery or forcing a refresh on every open.
- On Windows, switching between Work and Coding no longer reuses the wrong tool profile when a saved workspace path differs only in case or slash style. Coding tool profile settings identify the subagent tool as `task`.
- The sidebar keeps visited workspaces expanded when switching sessions, unless explicitly collapsed. Memory, Skills, Plugins, and Templates are pinned by default when no pin list exists; saved choices are preserved.
- Moved Wisa Capabilities, Providers & login, and Feedback from the sidebar to Settings → App & help, next to Keyboard shortcuts.
- Long filenames stay inside the Overview changes card. The Plugins catalog renders only rows near the viewport and preserves its scroll position when returning from a detail page.
- Installed plugins offer Upgrade only when the cached catalog advertises a newer release. Declarative plugins such as Cloudflare can open their settings without an npm manifest, and MCP servers that challenge for OAuth expose an authorization action directly on their card.
- The subagent dialog renders sent messages and replies as Markdown and lets you expand each long message independently.
- Subagent cards stay at their place in the conversation after finishing and fit their content within the transcript gutters. Matching background-task results appear inside the card's dialog instead of as duplicate transcript rows.
- The task list opens from a compact progress card at the top of its own session, including in split view.
- The Review panel has a larger toolbar control, a shortcut in each split session, and its own close button.
- WISA Browser waits for the originating agent connection before showing its window, with no sharing controls or confirmation. Its separate Chromium profile keeps cookies, site storage, and tab locations; query strings and fragments are not saved for tab restore.
- WISA Browser uses Electron 43 (Chromium 150) so agents can discover and call native WebMCP tools registered by secure pages, without affecting the user's Chrome profile.
- Keep Copy, Edit, and Fork in place below a user message when an execution group appears.
- The composer’s `/` menu localizes built-in command and subcommand descriptions. Hover a row marked `?` to read its full description without truncation.
- The orchestrator carries the conversation language into new subagent assignments, task card titles, and reports. Technical identifiers and quoted evidence stay unchanged.
- Composer questions fit a compact, adaptive card. Long questions scroll inside the card without hiding the reply buttons.
- Expanded execution groups keep the close control in view while scrolling. The long-paste preview is compact, matches the composer width, and wraps its actions on narrow panes.
- Review slides in from the right inside the current conversation, without covering the session headers or neighboring split pane. Its view switcher, close button, and Changes scope controls sit at the top; the repository summary and refresh sit below the file list.
- The tab context menu can close all inactive tabs while keeping the current conversation and both visible split panes.
- The new-agent tab button and shortcut follow the selected Code or Work mode. In Code mode, a Work tab opens the project picker instead of creating another Work session.

## [0.9.55] - 2026-11-24

Core source: `smokeyduck/oh-my-pi@4bf416b5dedfc7dde2730b51435d149fb4de1910` (Core 19.1.1).

### Added

- **SEO / GEO / AEO Audit** reviews the open website project for search visibility, AI citations, and answers. The report groups findings by impact and separates source checks from live-site checks; the model receives requested excerpts through scoped read tools, not shell or write access.
- **View older history** loads the messages before `/handoff` or `/compact` on demand, up to three boundaries and 48 messages per boundary. Older messages are not sent back to the model.
- **Side questions** can cite workspace text in compatible Agent tabs without changing files or the main transcript. Chat tabs stay tool-free.
- Both READMEs link to GitHub contributors and contribution routes. First-party telemetry is design only; this build does not collect it.

### Changed

- **Compaction strategy is per conversation.** New WISA sessions default to 20%; explicit Auto or percentage overrides survive reopening. Unsupported or rejected image inputs fall back to text without changing the saved transcript.
- The model picker opens on cached manufacturer groups and keeps usable rows while discovering models. Fast modes and reasoning controls only appear on supported routes.
- The composer, chat, task ribbon and plan inspector fit narrow panes. Long prompts collapse to a preview, child sessions start collapsed, and agent questions replace only their own composer.
- Work includes desktop control with existing approval rules; Coding and Work keep separate tool profiles. Agent Hub explains automatic role selection. Project memory and Auto-Learn are local by default without enabling automatic capture turns.
- Skills opens on Community. Plugin catalogs preload, support long paths on Windows and share the resource library with MCP, templates and project memory.
- Windows development launches respect explicit sidecars, show the window while loading, and restart cleanly after resetting settings. The native menu and renderer use the same startup language.
- The embedded browser was removed. Web links open in the system browser; an authenticated Chrome session requires an explicitly configured [external relay](README.en.md#use-your-own-chrome-session-optional).
- Công ty TNHH WinSell's contributions in two SEO Audit files use PolyForm Strict 1.0.0. The [license scope](https://github.com/smokeyduck/wisa-studio/blob/v0.9.55/LICENSE-SCOPE.md) preserves upstream and previously granted MIT rights.

## [0.9.54] - 2026-11-23

Core source: `smokeyduck/oh-my-pi@e256db57a616865c8768bdf83c649faa1c691de1` (Core 19.1.1), unchanged from the unpublished 0.9.53 candidate. This release includes its composer, hydration, scoped-store and startup-warning changes listed below.

### Fixed

- Russian and Vietnamese settings translations cover the bundled Core schema, including new enum choices, so the release locale gate checks the actual shipped settings.

### Release verification

- Packaged GUI gates require their own sidecar READY, settings IPC readback and persistence after restart, and a live renderer. Windows checks the installed NSIS payload and shortcuts plus the actual portable wrapper; macOS checks both native architectures in DMG and ZIP packages.
- Windows preflight passed on Windows Server 2025 for the unpacked app, the installed NSIS app with Unicode-path shortcuts, and the shipped portable wrapper. All three reached sidecar READY and retained a setting after restart.
- Windows requirements remain runtime-derived: Windows 10 x64 1809+ / Windows 11 and an x86-64-v2 CPU with SSE4.2. An actual Windows 10 host was unavailable; the reported Windows startup issue was not reproduced on Windows Server 2025 and is not claimed fixed.
- The failed 0.9.53 candidate remains unpublished; its tag is preserved rather than retagged.

## [0.9.53] - 2026-11-23

Core source: `smokeyduck/oh-my-pi@e256db57a616865c8768bdf83c649faa1c691de1`, including the mandatory upstream sync to Core 19.1.1 and the startup-warning fix. Wisa family routing, cached-roster restoration and explicit API overrides remain included.

### Fixed

- **Composer controls stay usable in narrow split panes.** Long model labels scale and then ellipsize at a readable minimum; lower-priority controls move into the existing overflow without displacing send/stop or active recording controls.
- **Tab accepts the active composer suggestion before changing reasoning.** Shift+Tab still toggles plan mode, and other screens keep normal Tab focus movement.
- **The startup "no model" diagnostic clears once a model selection completes.** Only that diagnostic clears: unrelated diagnostics remain, and auth or catalog availability alone does not clear it. An already-running older sidecar needs a safe restart before this takes effect.

### Changed

- **Session hydration shares in-flight work and avoids unnecessary transcript re-fetches.** Complete snapshots remain preferred, with paged loading as a size-bound fallback. Cold transcripts start at their pinned tail, and reasoning-only updates avoid rebuilding the answer wrapper. Isolated fixtures verify less repeated work; the reported live 5–10 second delay is not claimed fixed.
- Scoped session-store hooks use module-level bindings without changing per-pane subscription behavior.

## [0.9.52] - 2026-11-23

Core source: `smokeyduck/oh-my-pi@bf5f8a1eb86ccb737493358c1c716b7f62f973c6`, including the mandatory upstream sync and WISA isolation, routing, native-lock, and native-build variant-selection fixes.

### Changed

- **WISA runtime data is separated from `omp` CLI data.** Production uses `<appData>/wisa-studio` (userData) and `~/.wisa-studio/agent` (agent config, `models.yml`, MCP, skills, sessions); development uses `wisa-studio-dev` and `~/.wisa-studio-dev/agent`. The engine stays `omp` and still honours its `PI_*`/`OMP_*` variables. `WISA_PROFILE_ROOT` (absolute path, tests and automation only) relocates both data roots; `--user-data-dir` no longer has any effect. Nothing is migrated or deleted from `~/.omp`; saved API keys must be re-entered. Workspace source, Git and `AGENTS.md` are shared by both tools. Project settings are separate: `.omp/` for the `omp` CLI, `.wisa-studio/` for WISA, which does not read `.omp/`. Isolated release-sidecar probes verify project settings, settings persistence after restart, and unchanged legacy-profile sentinels.
- **WISA STUDIO has its own packaging identity (`org.wisa.studio`).** Linux executable and desktop id are `wisa-studio`; the OS URL scheme is `wisa-studio://`, while the engine's internal `omp://` URLs are unchanged. Data is not migrated automatically: saved API keys must be re-entered in the new profile, and old data stays where it is. Earlier WISA STUDIO builds share the product name, so the new build replaces their app file at the same path; the upstream `omp` builds install separately. Manual install is the recommended cutover; an earlier WISA install's auto-updater reads the same feed and may install this build in place, which then opens on the new data folder.
- **The 368px model picker opens directly on a manufacturer index.** Alphabetic sections are expanded initially, with larger bold headers, instead of hiding makers inside a Wisa connection group. The full reported gateway catalog is classified, including Codex, Qwen, and CapCut; unknown routes such as `auto` stay under their connection label. Manufacturer names are searchable, and explicit `vendor/name` namespaces retain their spelling. Rows show their actual connection and sign-in status; selection and keyboard navigation preserve the original provider/model pair.
- **The composer keeps its standard single-row toolbar, including split sessions.** Model names autoscale without wrapping; exceptionally long names ellipsize only at the legible minimum, with the full name available to screen readers and in the trigger tooltip. Each pane responds to its own width: control labels compact first, then workspace, advisor and run settings move into the existing overflow. Dictation remains available in the add menu, active recording controls stay visible, and send/stop keep their space. Queue indicators compact without losing their count or accessible description.
- **`/phone` opens the phone dialog from the composer.** The command works even when the backend does not advertise it.
- **Tab accepts the active composer suggestion; without a suggestion, it cycles reasoning.** Shift+Tab still toggles plan mode. Other screens keep normal Tab focus movement.
- **Wisa defaults use each model family's request protocol.** Claude uses Anthropic Messages, OpenAI models use Responses, and other models use Chat Completions. Discovery stays automatic; explicit provider/model APIs remain authoritative. Existing Wisa configurations keep their pinned API until you choose **Use API by model family** and save. The draft preview follows that policy instead of stale runtime metadata. Other gateways are unchanged. This requires a sidecar built with Wisa family routing; an already-running older sidecar must be restarted before the new routes take effect.
- **Changing Wisa's request API no longer discards its discovered model cache.** Existing rosters remain available through a failed refresh; family defaults and explicit overrides are applied when the roster is loaded. Discovery errors remain visible, without an incorrect instruction to sign in again.
- **Linux SQLite lock protection works when WISA is installed under a path containing spaces.** The native process-map parser retains the complete executable path, allowing the existing OFD-lock guard to activate instead of incorrectly reporting an unsupported Bun build.
- **macOS release checks bound GUI shutdown instead of hanging indefinitely.** Both DMG and ZIP packages still require native ARM64/Intel seal, sidecar, settings-persistence, isolation, and renderer checks before upload; teardown now escalates from TERM to KILL after a fixed grace period.
- **Switching sessions no longer rebuilds long transcripts page by page.** A complete transcript is requested in one call; paged loading remains the fallback when a response is too large. End-to-end timing has not been measured yet.
- **Unknown provider ids keep their configured spelling.** Only known names are re-cased; `wisa` displays as "Wisa".
- **Agent clarification questions appear inline in the session that asked them.** Answering keeps your place in the chat scroll.
- **Plans and approvals open in the right inspector, one per project.** The inspector reveals them automatically. While a plan streams, its content and intent drive whether the view follows new text.
- **Vibe, Goal, Loop, and starter setup use compact, responsive, centered modals.** They fit narrow windows and keep the same actions.
- **Discovered models are listed and editable separately from your saved list.** Only models you change are saved as overrides. Discovered models stay automatic.
- **The Agents dock lists only agents doing work.** Idle and parked agents are reusable history, not work, so they leave the dock whatever their age. Finished and failed rows of an earlier task call drop out with their batch-mates, and a row leaves as soon as its terminal frame arrives. The count covers only the listed working agents. History stays in the agent hub, the sidebar, and the drawer.
- **The conversation detail defaults to Compact.** A profile that has never chosen gets the folded view (reasoning and tool steps in one Process row); an explicit Full choice is kept as-is.
- **Agents and To-Do share a bounded dock instead of filling the chat.** Together they use at most 360px or 40% of the available transcript height, whichever is smaller. Lists and transcripts scroll inside each card beneath fixed headers; focused/full and graph views keep the same limit. Very short panes can scroll the dock itself to reach every header without moving the composer.
- Source and test details for these items are recorded in `docs/feedback-workflow-research.md`.

### Removed

- The Btw panel's Enter / Shift+Enter hint and its read-only footer line. The disclosure stays in the empty state.


## [0.9.51] - 2026-11-22

### Changed

- **A run of steps reads as one stack.** In full detail a reasoning-only step
  is its own row between two step chips, and the row carried `py-3` plus a
  24px footer reserved for its hover actions, so the chip above sat 19px away
  and the chip below 45px away while neighbouring chips sat about 15px apart.
  The row now tightens to its disclosure line and its copy/branch buttons float
  over that line's empty trailing edge instead of reserving height, and the
  chips themselves lose the padding their 26px touch target already covers:
  chip to reasoning and reasoning to chip both measure 4px, and a chip plus its
  reasoning row takes 66px instead of 118px. Hovering still never moves the
  transcript, and the reasoning row stays 2px at every density.

### Fixed

- **The word-completion options are translated in Chinese.** `zh` had no entry
  for the autocomplete engine options, so a Chinese Mac showed Off/Auto/N-gram/
  SmolLM/Apple and their descriptions in English. The Russian and Vietnamese
  tables also gain the `Apple` option: Core appends it to the schema on macOS
  only, so a Linux checkout never renders it, and the release check that reads
  the real schema from the sidecar failed the macOS build on both locales.

## [0.9.50] - 2026-11-21

### Added

- **macOS builds come from CI.** `.github/workflows/release-macos.yml` builds
  both architectures on a macOS runner, checks that each DMG bundles the
  sidecar for its own architecture, verifies the app seal, launches the packaged
  app to prove the renderer starts, and attaches both DMGs, both ZIPs and a
  `latest-mac.yml` listing both architectures. Releases before this one carried
  no macOS asset at all, so the updater had no feed to read.

### Changed

- **Mounted tools run as commands and still render as themselves.** The sidecar
  no longer routes a discoverable tool through `write xd://<tool>`: it mounts it
  as a bash command, and the transcript's one `bash` call carries the wrapped
  invocation in `details.toolCommands`. A call that ran exactly one executed
  command now renders through that tool's own card (a plan resolution as the
  resolve card, an MCP call as its MCP card) instead of as a shell run; a run
  that piped the command or bundled several keeps the shell card and lists each
  dispatched command under it with its own header, exit status and body. The
  older `write xd://<tool>` transport is still rendered: the bundled sidecar
  comes from a pinned monorepo commit, so a build whose binary predates the
  change keeps showing plan resolutions and MCP calls as the tools they are
  rather than as file writes.

## [0.9.49] - 2026-11-21

### Added

- **Phone access (`/phone`).** Every tab's collab room in one dialog: one QR code
  and link per session, host/stop per tab, and a `collab.autoStart` setting that
  hosts tabs as they open. Scanning a link puts the session on a phone browser ·
  the same relay and the same session as `/collab`, so the phone can send
  prompts, interrupt a run, and follow the transcript live, with progress and
  tool output streaming back. The GUI applies `collab.autoStart` itself because
  the sidecar only honors it in TUI mode, so an `rpc-ui` session would otherwise
  never open a room; the agent still owns the rooms, main only relays its
  `collab_start` / `collab_leave` / `get_collab_state` RPCs per tab.
- **Templates.** A page listing the web-template catalog (served by the
  `koda-templates-catalog` worker, cached, and bundled as a snapshot so it works
  offline). Installing downloads the entry's pinned tarball into the Work
  workspace and opens that folder as a session, so the agent takes it from
  there; each install seeds an `AGENTS.md` that names the upstream repo, its
  licence and the pinned commit, and asks for the Agentation overlay
  (https://www.agentation.com) to be wired in. The page runs nothing itself: no
  `npm install`, no dev server. Every card carries the template's own
  screenshot · the catalog's 65 thumbnails are bundled with the renderer, since
  the CSP allows no remote images and the page has to work offline · and the
  screenshot (or the title under it) opens the template's live demo in the
  built-in browser window.
- **Skills → Community.** The whole skills.sh catalogue, browsable offline. The
  three boards (all time, trending, hot) are cached on disk and listed with each
  skill's rank and install count; the first page of every board arrives at once
  and the rest pages in behind it at the index's rate limit, so the tab fills in
  while it is already usable. Filtering is local, a row can be previewed
  (its `SKILL.md` and file list) before installing, and installing writes the
  files into `~/.omp/agent/skills/<slug>` without running anything. Installs go
  through the index's download API, so what lands on disk is what the directory
  advertises.

### Changed

- **The model picker is grouped by vendor** with each provider's own mark, the
  composer label is formatted ("Claude Opus 5.5", not `claude-fable-5-2`), and
  the panel is taller so a long catalog stays readable. The intelligence tier
  gets a hover explanation instead of a bare `INT` pill.
- **A new session opens on the model you actually reach for.** The picker
  records each deliberate switch (`modelPicks`), and a session with no messages
  starts on the highest-count, most-recent pick that is still in the catalog.
  Resumed sessions keep the model they were saved with.
- **Work sessions start with desktop control on** (`/computer`), since the whole
  point of the lane is getting something done on this machine.
- **Skills opens in the right pane** like every other sidebar entry, instead of
  jumping into Settings → Skills. The session-search button is gone and the two
  remaining buttons split the row.
- **The Plugins page seeds more vendor catalogs on first run.** Alongside
  Anthropic's four, it now adds Cloudflare's, Sentry's, Hugging Face's,
  Microsoft's, OpenAI's Codex plugins and Supabase's agent skills · each
  verified to serve a `.claude-plugin/marketplace.json` with a `plugins` array on
  `main` · and keeps the community catalogs (wshobson, Trail of Bits,
  superpowers, pm-skills) last, since the earliest catalog wins when two list the
  same plugin.
- **Work and Code are told apart by more than a filter.** The lane follows the
  session that opens (a tab click, the picker, a deep link) instead of staying
  where it was, and the Work workspace gets its own `AGENTS.md`, an empty canvas
  and starter prompts for writing, planning and research rather than "understand
  this project", and a composer placeholder that matches. A saved lane is still
  the user's: only a change of session moves it.
- **Compaction threshold choices** are 80 / 60 / 40 / 20 (plus Auto), replacing
  70 / 80 / 90.
- **Compaction starts at 20% of the window by default.** The agent's own default
  is a reserve-based `-1` that the bar showed as "Auto"; the first launch of this
  build writes 20% to the global settings once (`compactionDefaults` pref) and
  never again, so a reader who picks Auto afterwards keeps it. "Keep recent"
  stays at its 20.0k default.
- **The strategy popover no longer recommends anything.** The "Recommended for
  this model" pill showed on every strategy and its only concrete effect was
  spending more tokens; the row, the reason paragraph and the warning dot are
  gone, and the popover names the vendor as a bold "Wisa" with the capability
  chips flush right.
- **The model picker's vendor groups read as index dividers:** a rule, the
  vendor mark and name, then a rule, so the collapsed list scans as sections
  instead of a run of rows.
- **Full detail no longer prints every command it ran.** A reply's shell and tool
  calls fold into one activity line per phase ("9 steps complete ›") in both
  details, so the transcript reads as the model's prose and reasoning with a
  collapsed summary of the work between paragraphs; Full and Compact now differ
  only in whether intermediate narration stays in the transcript or joins the
  summary. The transcript's line height and paragraph spacing are also tighter,
  so a long answer no longer reads as a series of separated blocks.
- **The thinking-level menu is read from the active model** and re-read when it
  opens: `off` and `auto` only appear for a model that reasons at all, the
  ladder is exactly what the sidecar reports, and a non-reasoning model gets an
  honest note instead of two dead rows.
- **The display defaults are the quiet ones.** A profile that has never chosen
  gets the emoji autocomplete off, agent reactions off, and plain session titles
  (`title.icons: boring`), seeded once alongside the dictation defaults · a
  choice made later, including turning any of them back on, is never rewritten.
  The conversation detail defaults to Full, and the drawer opens on Changes
  rather than Overview; both are preferences, so the first launch writes them
  and the setting then belongs to the reader.

### Fixed

- **The Templates page could not reach its catalog.** The worker the page fetched
  from (`wisa-templates-catalog`) answers 404 now, so every user saw "Không kết
  nối được máy chủ danh mục" and only ever got the snapshot bundled with the app.
  The catalog is served from `koda-templates-catalog` · same payload, same 65
  templates · and that is the address the app asks for.
- **A reopened session paints its transcript at once** instead of a spinner for
  the seconds the sidecar takes to boot: the last painted messages are kept per
  session file and shown until the fetch replaces them.
- **The model menu stays open when the Agentation overlay is activated.** The
  overlay put focus inside its shadow root, and every popover in the app treats
  a focus or pointer event from outside itself as a click-away · so Ctrl+Shift+F
  closed the very menu the user was about to annotate. Popovers now ignore
  events that originate in the overlay (`lib/dev-overlay.ts`). The earlier fix,
  which gave the overlay host a real box to cap its `z-index`, is reverted: that
  box became the containing block for the annotation markers (so numbered
  markers drew in the wrong place) and sank the overlay under the app's dialogs,
  which made those dialogs unselectable.
- **The composer says "Wisa", not "WISA STUDIO",** in its placeholder text, in
  all five locales.
- **Em dashes are gone from the interface.** Every user-facing string uses a
  plain hyphen where a separator or a placeholder was, and prose that read as a
  parenthetical now uses a comma; a character no keyboard produces should not be
  the app's punctuation.
- **The empty-canvas heading and subtitle are centred**, and the template editor
  no longer logs "Invalid task draft" on every open.
- **A compacted transcript clears the screen.** After `/compact` or `/handoff`
  the transcript showed a "Show N earlier messages" button and every todo
  snapshot archived before the compaction point, so the cleared history still
  filled the pane. The button is gone and only snapshots newer than the
  compaction point are drawn; earlier messages stay reachable through
  conversation search, which unfolds the history it finds.
- **Four Vietnamese strings were written without their diacritics**
  ("Am thanh thong bao", "Enter de hoi", "Mo trong cua so rieng"), which reads as
  neither language; the locale test now rejects a pure-ASCII value carrying
  Vietnamese function words.
- **Plural counters no longer render an English "s" in Vietnamese and Russian.**
  The `{plural}` suffix that English needs was left in the translated strings, so
  the reasoning footer read "21 dòngs" and "291 từs"; those locales now print the
  count and noun alone. Vietnamese and Thai also stop leaking the English word
  "Reasoning" into the reasoning toggle, which now reads "suy luận" and "การคิด".
- **The Templates page reads as a gallery.** The cards were too small and had no
  picture, and each carried an `MIT` pill and a "Featured" tag that said nothing
  the reader needed; the grid is wider, the screenshot fills the card, and the
  licence/attribution line moved to the page footer where it belongs.

## [0.9.48] - 2026-11-20

The bundled agent moves to Core 19 (omp 19.0.0), upstream's `2bf23c7`. The port
covers the RPC surface, the browser-window link model, paste collapsing, the
side-question prefix and session output files — plus one deliberate behaviour
change: **Handoff no longer starts a new session.**

### Changed

- **Handoff runs in the current session.** It used to summarize, then fork into
  a new session carrying the summary. Core 19 hands off in place in the
  background: the agent keeps answering while the summary is prepared, and the
  transcript you are reading is the one that continues. Stop cancels the
  maintenance only — it no longer aborts the live turn. This is not reversible
  once the sidecar pin moves: the old fork flow cannot come back.
- **Cache warming** is visible while it happens. The session info panel shows
  the phase, the provider and the model, and whether the refresh confirmed the
  cache, missed it, failed or was stopped; the transcript shows a status row
  with a Stop that cancels the refresh.
- **Usage** badges the subscription plan the provider reports (Claude plans
  included), so a plan-limited window is not mistaken for a broken account.
- **Daemon and job rows** follow Core 19's shape: queued jobs read as queued
  rather than running, and a daemon reports its label, exit code and whether it
  holds a persistent lease.
- The background-compaction state is tracked per tab, so a session doing
  context maintenance in the background shows a chip and is not treated as
  idle when you switch to it.

### Added

- **Link left-click opens in** — browser window (default) or your system
  browser; ⌘/Ctrl-click does the opposite. The built-in browser moved to its own
  window, and the wording now says so.
- **Collapse long pastes into markers** — pasted text over 10 lines or 1,000
  characters becomes a compact `[Paste #N]` marker instead of a wall of text.
  Turn it off to insert verbatim.
- **`?` at the start of a message** asks a side question: it reads the
  conversation without touching files or tools, and routes to the side-question
  panel of the tab you typed in.
- **Session output files** (`local://N.log`) are previewable. A path in that
  form opens in the file panel read-only; it never reveals or opens externally.
- File tabs are scoped per session: switching sessions drops tabs pointing at
  the previous session's output while keeping your project files.
- 23 more providers, with `singularityapi` split into `singularityapi-dev` and
  `singularityapi-tech`.
- Six new settings are translated in every locale: MCP built-in transforms and
  eval namespaces, the three cache-warming strategy knobs and cross-instance
  agent messages.

### Fixed

- The Vietnamese handoff strings still described the old fork-to-a-new-session
  flow; they now match what the dialog does.
- A missing Core 19 option string would have failed the locale gate in the
  release workflows; the Russian, Vietnamese and Chinese option tables carry it.

## [0.9.47] - 2026-11-20

### Changed

- Skills has its own sidebar entry instead of living only behind Settings, so
  turning one on no longer means finding the tab first. The Skills page gains
  **Enable all** / **Disable all** over the current filter, sending one toggle
  per skill that actually needs to change.
- The sidebar entry reads **Skills**, matching the sentence case of every
  neighbouring label; the shouting `SKILLS` form is gone from all five locales.
- The WISA ribbon replaces the π mark everywhere it was visible: the empty
  chat canvas, the transcript loading state, the app icon (dock, taskbar,
  window, installers), the menu-bar/tray mark and the favicon. One artwork
  file — `resources/icon-source.png` — is the only source; `bun run gen:icons`
  derives every size from it.
- The sidebar's **Code / Work** switch is back at the top, always visible:
  Code lists project sessions grouped by folder (plus folder-less chats under
  **Recent**), Work lists the default workspace's sessions. The lane decides
  what **New session** does — Code opens the folder picker in a centered
  dialog, Work starts an agent in the default workspace immediately — and it
  is remembered across restarts. Navigation entries can be pinned to the top
  of the sidebar.
- The built-in browser opens in its own window instead of a tab in the
  inspector, so it can sit beside the conversation at full size.
- Dictation is on for a new profile, with the speech model downloaded in the
  background while you work rather than on the first microphone press. The
  language setting now defaults to auto-detect: forcing English made Whisper
  transcribe Vietnamese speech as English, which is why the assistant replied
  in English to a Vietnamese question.
- The in-app brand reads **WISA STUDIO** in prose (menus, dialogs, tray
  tooltip, onboarding, settings copy) instead of shouting `WISA STUDIO`.
  `productName`, the bundle name, the Windows shortcut and every artifact name
  keep the full-caps form, so installed paths and the update feed are unchanged.
- Spoken replies in Vietnamese use a neural voice (Piper, downloaded once on
  first use) instead of `espeak-ng`, the formant synthesizer that pronounced
  the words correctly and sounded robotic. English keeps the bundled local
  voice; every other language keeps its platform engine, and a failed fetch
  falls back to it too.

### Fixed

- Signing in from the onboarding dialog opened the API-key form instead of the
  browser hand-off, so the flow it advertised could never complete.
- A Linux install never took over `omp://`, so the browser hand-off kept
  reaching an older omp build and sign-in silently did nothing. Electron asks
  `xdg-settings` for `<app name>.desktop`, which here was `WISA STUDIO.desktop`
  — a name no package installs, and one `xdg-settings` cannot even write
  because its space breaks the awk lookup. The app now registers under the id
  electron-builder actually installs (`omp-gui.desktop`), writes that entry for
  an AppImage whose copy lives inside the squashfs, and falls back to
  `xdg-mime` when the AppImage path itself contains a space.
- The first click on a sign-in link started the app and dropped the code: on
  Windows and Linux the launching URL arrives in the app's own argv, but only
  the macOS `open-url` event and the already-running `second-instance` event
  were read. A cold start now reads its own arguments, so signing in works
  whether or not the app was already open.
- A new profile listed 97 providers and no WISA gateway. The agent lists a
  provider only once it holds a credential and at least one model, so the
  freshly seeded `wisa` entry stayed invisible and the sign-in card — which
  required the provider to already be listed — never appeared. The card now
  reads the `models.yml` entry too, so the gateway this build ships for is
  reachable from a fresh install.

- The speed control disappears for a model whose request carries no service
  tier (a gateway model such as the WISA provider), instead of offering a knob
  that changed nothing.

### Added

- Speaking replies out loud: English through the sidecar's local TTS,
  Vietnamese and other languages through the OS voice, with automatic
  detection of which one the text is in.
- A notification chime plays with a desktop notification, since many Linux
  notification daemons have no sound theme configured and a finished turn was
  silent.
- The side-question panel says what a `/btw` answer can and cannot do: it reads
  the conversation, not files or tools.
- `bun run gen:icons` now writes the macOS `.icns` itself instead of shelling
  out to `iconutil`, so the icons are reproducible on Linux and Windows too.
- A dev-only visual feedback overlay (Agentation) behind the build-time `DEV`
  flag; it never enters a production bundle.

## [0.9.46] - 2026-11-19

First WISA STUDIO release. Display-layer rebrand of oh-my-pi's desktop GUI; the
agent, `omp://` deep links, `~/.omp` configuration and the `window.omp` bridge
keep the omp identity.

### Added

- Vietnamese interface: every UI key, native menu, tray label, setting
  label/description and enum option is translated, with a language-centre entry
  (`Tiếng Việt`) and zone-aware detection for machines whose browser locale is
  English (`Asia/Ho_Chi_Minh` → Vietnamese).
- WISA gateway provider (`askwisa.com`) seeded once per profile and offered
  first in first-run setup; models are discovered from `/v1/models` after the
  key is stored.
- `check:locale` gate: the Russian and Vietnamese settings tables are verified
  against the sidecar's full schema (635 settings and their options) in the
  release workflows, so a Core update cannot silently ship untranslated
  settings.
- Vietnamese documentation: installation guide, WISA provider guide and FAQ
  under [`docs/vi/`](docs/vi/).
- `llms.txt`, `robots.txt` and `sitemap.xml` for the landing page, plus
  `SoftwareApplication` and `FAQPage` structured data.

### Changed

- The app presents itself as WISA STUDIO everywhere it is visible — window
  title, dock label, tray tooltip, native menus, onboarding and artifact names
  (`wisa-studio-<version>-<arch>.dmg`, `-setup.exe`, `_<arch>.deb`).
- Release, update-check, feedback and in-app documentation links point at
  `smokeyduck/wisa-studio`.
- `bun run dev` works on a clean checkout: it probes for a sidecar (built
  `resources/omp`, then the one inside an installed bundle, then a global
  `omp` CLI) and runs isolated — `wisa-studio-dev` userData, `~/.omp-dev`
  profile, no protocol registration, no global shortcut.

### Fixed

- `check-schema-locale` no longer hangs when the sidecar cannot be spawned, and
  resolves its own sidecar instead of requiring a path.
- `scripts/test-locale.ts` pins the test time zone, so component tests no
  longer render Vietnamese/Thai UI on hosts whose IANA zone maps to a shipped
  language.
