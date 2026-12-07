---
title: CodexBar for Windows
order: 2
featured: true
visibility: public
status: Released · v0.25.8
summary: A Windows 11 tray app that shows your Codex, Claude, Cursor, Gemini and Copilot usage without opening five dashboards.
facts:
  - label: Latest
    value: v0.25.8, June 2026 (24 releases)
  - label: Install
    value: winget install dontcallmejames.CodexBar
  - label: Signed
    value: Azure Trusted Signing
links:
  - label: Download a release
    href: https://github.com/dontcallmejames/CodexBar-Windows/releases
    primary: true
  - label: View source
    href: https://github.com/dontcallmejames/CodexBar-Windows
preview:
  type: still
  image:
    src: ../../assets/projects/codexbar-windows/windows-codex-preview.png
    alt: Screenshot of the CodexBar tray popover on Windows showing the Codex tab with 5-hour and weekly usage bars.
    caption: The tray popover from the repo. A still screenshot, not live usage.
    kind: screenshot
gallery:
  - src: ../../assets/projects/codexbar-windows/windows-claude-preview.png
    alt: Screenshot of the CodexBar tray popover on Windows showing the Claude tab with session, weekly and Sonnet usage bars.
    caption: The Claude tab of the same popover.
    kind: screenshot
source:
  repo: dontcallmejames/CodexBar-Windows
  commit: 1bdf1ffe2453997539bbcf13aaa184769d2e0ad0
evidence:
  - README.md
  - docs/screenshots/windows-codex-preview.png
  - docs/screenshots/windows-claude-preview.png
---

## What it does

CodexBar is a tray app for Windows 11 built on WinUI 3. It shows how much of your Codex, Claude, Cursor, Gemini and GitHub Copilot allowance you have used, in one popover with a tab per provider, so you don't open each dashboard to check. The tray icon reflects whichever provider is closest to its limit. A global hotkey, Ctrl+Alt+U by default, opens the popover from anywhere, and an optional strip near the taskbar shows every provider at once. It reads the credentials your local command-line tools already hold, and the README says they never leave your machine.

## One decision

CodexBar ships as signed builds through winget and Scoop instead of an unsigned zip. Both the installer and the app executable are signed with Azure Trusted Signing, and the README reports that Authenticode shows a valid status with a publisher verified by Microsoft. It also says plainly that SmartScreen reputation builds over time as downloads accumulate. Scoop installs the portable build and handles updates, and the releases page offers the installer and a portable zip for people who prefer to download directly.

## Where it stands

The latest release is v0.25.8, published in June 2026, out of 24 releases that include preview builds. Windows 11 is the target, and the .NET 9 runtime is bundled. The README lists its own limits: updates are triggered from Settings and never happen silently, Cursor needs a cookie header you copy from a signed-in browser, Gemini needs command-line sign-in rather than an API key, and provider dashboards can change without notice.
