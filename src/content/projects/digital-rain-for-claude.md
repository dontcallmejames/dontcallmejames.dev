---
title: Digital Rain for Claude
order: 5
featured: true
visibility: public
status: Active · MIT
summary: The Digital Rain shader as a theme for the Claude desktop app, in eight looks from green rain to sepia paper.
facts:
  - label: Shares
    value: shader and glyph set with Hermes Animated Themes
  - label: Looks
    value: "8"
links:
  - label: View source
    href: https://github.com/dontcallmejames/claude-digital-rain
    primary: true
preview:
  type: still
  image:
    src: ../../assets/projects/digital-rain-for-claude/green-rain-touch.jpg
    alt: Render of the Digital Rain shader in green on black with a ring from a click spreading through the falling glyph columns.
    caption: Shader render with a click ripple. The repo notes these are renders, not app screenshots.
    kind: render
gallery:
  - src: ../../assets/projects/digital-rain-for-claude/paper-sepia.jpg
    alt: Render of the Digital Rain shader in the Sepia paper look, olive-green and grey glyphs on a cream page.
    caption: The Sepia paper look, also a render.
    kind: render
source:
  repo: dontcallmejames/claude-digital-rain
  commit: bf36da6b24c6c61237d911b6392817b4fa68d730
evidence:
  - README.md
  - LICENSE
  - docs/green-rain-touch.jpg
  - docs/paper-sepia.jpg
related:
  - hermes-animated-themes
---

## What it does

Digital Rain for Claude is a theme for the Claude desktop app. Columns of glyphs fall behind the conversation, drawn live on your GPU. The rain reacts to the pointer: hovering brings up hidden glyphs, and a click sends a ripple and a burst of fast drops. The theme restyles the chat too, so replies become readout panels on the green looks and paper cards on the paper looks. It comes in eight looks, from green rain on black to soft e-ink paper, and you switch between them by typing /digital-rain in a session. Sound is off until you turn it on.

## One decision

This theme and the Hermes version share one design: the same shader math and the same 24 original glyphs, ported between the two apps. The Hermes version's own README describes itself as the desktop version of this theme. The pictures here are software renders of the shader, not screenshots of the app, and the repo says so. That's why this page shows the rain and doesn't claim to show Claude. The live demo runs on the Hermes Animated Themes page, so there is no canvas on this one.

## Where it stands

The project is active and MIT licensed for its own code. You install it from the plugin marketplace inside the Claude desktop app, or with one command if you have Claude Code. With Reduce Motion turned on, or on a phone, you get a still frame of the chosen look. Two helper files for building colour palettes come from Claude Code itself and are copied in unchanged, which the README notes are not part of the project's own code.
