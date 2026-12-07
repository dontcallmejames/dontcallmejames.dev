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
# Transcript condensed from examples/01-make-my-app-faster.md at the pinned commit.
preview:
  type: transcript
  caption: Scripted excerpt of the README example. Not a live model.
  user: /goal-coach make my app faster
  coach: How will we know it's done? Which page or flow is slow, and what number should prove it got faster?
  result: /goal /dashboard LCP is under 2.5s in Lighthouse on a local production build, or stop after 30 turns
source:
  repo: dontcallmejames/claude-goal-prompt-coach
  commit: 8b2be01294e35f54abd17d042cf7d55c02ba1416
evidence:
  - README.md
  - CHANGELOG.md
  - examples/01-make-my-app-faster.md
  - plugins/goal-prompt-coach/.claude-plugin/plugin.json
---

## What it does

The /goal command keeps a coding agent working across many turns until a success condition is met. The weak point is that condition: if the agent can't check it, the run ends early or never ends. Goal Prompt Coach sits in front of /goal. You give it a rough idea, and it decides whether /goal is the right tool, asks up to three questions with a default for each, and returns one fenced prompt with a checkable success condition, boundaries, an iteration policy and stop conditions. It only writes the prompt. You paste it yourself to start the run. Small jobs get a normal prompt instead.

## One decision

The coach will not produce a prompt until a vague word like "faster" has a metric, a baseline and a threshold. In the README example, "make my app faster" becomes a question about which page is slow and what number should prove it improved. The answer, an LCP of about 4.1 seconds on the dashboard that should drop under 2.5, turns into a prompt where each criterion has to be shown in the conversation. The cost is one round of questions before any work starts.

## Where it stands

Version 3.0.1 was released on 29 November 2026 under the MIT licence. One plugin now serves Claude Code and Codex, with a short adapter for each host. Claude Code users type /goal-coach, and Codex users invoke the skill by name. The repository has five worked examples, install and rollback instructions for both hosts, and scripts that check the manifests and grade live runs. Those live runs need a signed-in Claude or Codex command-line tool.
