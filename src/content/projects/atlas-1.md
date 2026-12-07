---
title: Atlas 1
order: 6
featured: true
visibility: public
status: Source only · no public installer
summary: "A local-first life console for the desktop: a terminal crossed with a game HUD, built on Tauri, with plugins and a plain-text vault."
facts:
  - label: Status
    value: source only
  - label: Built on
    value: Tauri desktop app, MIT licence
  - label: Image
    value: sample values, cropped from the repo README
# No release, installer or draft link for Atlas 1 (schema rejects Atlas release-tag links).
links:
  - label: View source
    href: https://github.com/dontcallmejames/atlas-1
    primary: true
preview:
  type: still
  image:
    src: ../../assets/projects/atlas-1/home-light-crop.png
    alt: Cropped home screen of Atlas 1 in its light theme, showing weekly vitals, a focus timer and a command console with sample values.
    caption: Home screen from the repo README, cropped to the vitals, timer and console. Sample values, not real data.
    kind: design-preview
source:
  repo: dontcallmejames/atlas-1
  commit: 322db99730835e20ad7e82dba68c375c10b38075
evidence:
  - README.md
  - docs/screenshots/01-home-light.png
---

## What it does

Atlas 1 is a desktop app that pulls tasks, journal entries, habits and rituals into one keyboard-driven console. It looks like a terminal crossed with a game HUD, with XP bars and HP, energy and focus meters. Everything you track lives as plain text in a folder you own, and everything extensible is a plugin. A global shortcut, Ctrl+Shift+Space by default, brings it forward with the command bar ready, and commands like /tasks.add or /habits.checkin do the work. It is built on Tauri.

## One decision

Atlas 1 is built to be forked rather than signed up for. The README's reasoning is that your data stays local, your instance is yours, and the author's opinions, the XP bars and the terminal look, are one fork away from whatever you prefer. The plugin SDK is the stable contract and the runtime is meant to be bent. Plugins are plain files in a plugins folder, so a fork starts from the same layout.

## Where it stands

This page links to the source only. The project has no public installer, so running it means building it from source with Node, pnpm, Rust and the Tauri prerequisites. The first version ships with tasks, journal and habits plugins wired up. The README marks its health, projects and hobbies screens as design previews, and the home screen shown here is filled with sample values, not real data.
