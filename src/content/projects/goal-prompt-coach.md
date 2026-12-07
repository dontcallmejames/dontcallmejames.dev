---
title: Goal Prompt Coach
order: 3
featured: true
visibility: public
status: Released · v3.0.1
summary: A plugin for Claude Code and Codex that turns a rough idea into one /goal prompt with a success condition an agent can check.
facts:
  - label: Version
    value: 3.0.1, November 2026
  - label: Hosts
    value: Claude Code and Codex
links:
  - label: View source
    href: https://github.com/dontcallmejames/claude-goal-prompt-coach
    primary: true
# Transcript seed condensed from examples/01-make-my-app-faster.md at the pinned commit.
preview:
  type: transcript
  caption: Scripted excerpt of the README example. Not a live model.
  user: /goal-coach make my app faster
  coach: How will we know it's done? Which page or flow is slow, and what number should prove it got faster?
  result: /goal /dashboard LCP is under 2.5s in Lighthouse on a local production build, or stop after 30 turns
source:
  repo: dontcallmejames/claude-goal-prompt-coach
  commit: 8b2be01294e35f54abd17d042cf7d55c02ba1416
evidence: []
---
