---
title: Veyra
order: 4
featured: true
visibility: public
status: Published · VS Code Marketplace
summary: A VS Code extension that puts Claude, Codex and Gemini on one shared timeline, with a Trust Center for reviewing edits before they land.
facts:
  - label: Where
    value: VS Code Marketplace
  - label: Runs on
    value: the local CLIs you already sign in to
links:
  - label: Open in Marketplace
    href: https://marketplace.visualstudio.com/items?itemName=dontcallmejames.veyra-vscode
    primary: true
  - label: View source
    href: https://github.com/dontcallmejames/veyra-vscode
preview:
  type: still
  image:
    src: ../../assets/projects/veyra/01-conversation-dark.png
    alt: Screenshot of Veyra in VS Code with Claude, Codex and Gemini answering one prompt on a shared timeline, ending in a consensus recommendation.
    caption: Claude, Codex and Gemini answering one prompt on Veyra's shared timeline.
    kind: screenshot
gallery:
  - src: ../../assets/projects/veyra/02-trust-center-light.png
    alt: Screenshot of the Veyra Trust Center in a light VS Code theme, listing two pending file changes with accept and reject buttons.
    caption: The Trust Center, where edits wait for review.
    kind: screenshot
source:
  repo: dontcallmejames/veyra-vscode
  commit: 4d0b376f2ec7950ac2b3768af8db70a7fba4a372
evidence:
  - README.md
  - package.json
  - resources/screenshots/01-conversation-dark.png
  - resources/screenshots/02-trust-center-light.png
---

## What it does

Veyra is a local-first VS Code extension for working with Claude, Codex and Gemini on one project without losing the thread. The shared conversation, retrieved context, file edits, verification evidence and handoffs stay visible in a docked view. You can send a prompt to one agent or run a workflow across all three with /review, /debate and /consensus, and use /implement only when you want an agent that can write files. It is not a hosted service. It drives the command-line tools you have already signed in to.

## One decision

Veyra keeps one shared timeline instead of three separate chats, and edits go through a Trust Center before they land. Write-capable work shows up as pending changes with a diff preview, and you accept or reject each file. Checkpoints and rollback sit alongside. The README says Veyra does not run hidden commands, does not upload your repository, and does not approve destructive follow-up work on its own. The second screenshot below shows the Trust Center with two files waiting.

## Where it stands

Veyra is published on the Visual Studio Code Marketplace, and the package manifest in the repository lists version 1.2.0. It needs Node.js on the path and a signed-in command-line tool for each agent you want to use. For Gemini, the README points new setups to Google's Antigravity CLI and keeps the older Gemini CLI as a fallback. Support requests ask for a diagnostic report, which the extension can copy for you.
