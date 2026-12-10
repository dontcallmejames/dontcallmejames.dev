// One catalogue drives the OS desktop, the desk objects and the plain list.
// Private projects: name + summary only, never a code link.
export const PROJECTS = [
  {
    id: 'themes', title: 'Hermes Animated Themes', file: 'Animated Themes', icon: 'rain', color: '#5de8f6',
    status: 'Active · MIT', featured: true,
    summary: 'Animated backdrops for the Hermes Agent desktop app. Each theme is one GLSL shader that reacts to your pointer and recolours the chat to match.',
    facts: [['Themes', 'Digital Rain, Maia Sky, Neon Coast'], ['Updated', 'December 2026'], ['Licence', 'MIT']],
    live: 'rain',
    shots: ['/shots/hermes-animated-themes/redesign-digital-rain.jpg'],
    links: [['View source', 'https://github.com/dontcallmejames/hermes-animated-themes']],
  },
  {
    id: 'codexbar', title: 'CodexBar for Windows', file: 'CodexBar.exe', icon: 'bar', color: '#aff84d',
    status: 'Released · v0.25.8', featured: true,
    summary: 'A Windows 11 tray app that shows your Codex, Claude, Cursor, Gemini and Copilot usage without opening five dashboards.',
    facts: [['Latest', 'v0.25.8 · 24 releases'], ['Install', 'winget install dontcallmejames.CodexBar'], ['Signed', 'Azure Trusted Signing']],
    shots: ['/shots/codexbar-windows/windows-codex-preview.png', '/shots/codexbar-windows/windows-claude-preview.png'],
    links: [['Download', 'https://github.com/dontcallmejames/CodexBar-Windows/releases'], ['Source', 'https://github.com/dontcallmejames/CodexBar-Windows']],
  },
  {
    id: 'coach', title: 'Goal Prompt Coach', file: 'Goal Coach', icon: 'goal', color: '#ffd166',
    status: 'Released · v3.0.1', featured: true,
    summary: 'A plugin for Claude Code and Codex that turns a rough idea into one /goal prompt with a success condition an agent can actually check.',
    facts: [['Version', '3.0.1'], ['Hosts', 'Claude Code and Codex']],
    transcript: [
      ['you', '/goal-coach make my app faster'],
      ['coach', 'How will we know it\'s done? Which page is slow, and what number should prove it got faster?'],
      ['you', 'the dashboard. LCP is about 4.1s'],
      ['coach', '/goal /dashboard LCP is under 2.5s in Lighthouse on a local production build, or stop after 30 turns'],
    ],
    links: [['View source', 'https://github.com/dontcallmejames/claude-goal-prompt-coach']],
  },
  {
    id: 'veyra', title: 'Veyra', file: 'Veyra', icon: 'veyra', color: '#b69cff',
    status: 'Published · VS Code Marketplace', featured: true,
    summary: 'A VS Code extension that puts Claude, Codex and Gemini on one shared timeline, with a Trust Center for reviewing edits before they land.',
    facts: [['Where', 'VS Code Marketplace'], ['Runs on', 'the CLIs you already sign in to']],
    shots: ['/shots/veyra/01-conversation-dark.png', '/shots/veyra/02-trust-center-light.png'],
    links: [['Marketplace', 'https://marketplace.visualstudio.com/items?itemName=dontcallmejames.veyra-vscode'], ['Source', 'https://github.com/dontcallmejames/veyra-vscode']],
  },
  {
    id: 'claude-rain', title: 'Digital Rain for Claude', file: 'Rain for Claude', icon: 'rain2', color: '#7dffa8',
    status: 'Active · MIT', featured: true,
    summary: 'The same Digital Rain shader as a theme for the Claude desktop app, in eight looks from green rain to sepia paper.',
    facts: [['Looks', '8'], ['Shares', 'shader + glyphs with Hermes Animated Themes']],
    shots: ['/shots/digital-rain-for-claude/green-rain-touch.jpg', '/shots/digital-rain-for-claude/paper-sepia.jpg'],
    links: [['View source', 'https://github.com/dontcallmejames/claude-digital-rain']],
  },
  {
    id: 'atlas', title: 'Atlas 1', file: 'Atlas 1', icon: 'atlas', color: '#ff9f6e',
    status: 'Source only', featured: true,
    summary: 'A local-first life console: a terminal crossed with a game HUD. Tasks, habits and journal as plain text, everything a plugin. Built on Tauri.',
    facts: [['Built on', 'Tauri · MIT'], ['Image', 'sample values from the README']],
    shots: ['/shots/atlas-1/home-light-crop.png'],
    links: [['View source', 'https://github.com/dontcallmejames/atlas-1']],
  },
  {
    id: 'fathom', title: 'FATHOM', file: 'FATHOM.exe', icon: 'fathom', color: '#3fb6e8',
    status: 'Playable · in browser', featured: true,
    summary: 'A survivors-like roguelike: a deep-sea diver sinks through five ocean zones, weapons firing on their own, with a guardian boss at the bottom of each. Pixel art built by waves of Claude agents in about two days.',
    facts: [['Zones', 'Shallows → Hadal Trench, 5 bosses'], ['Arsenal', '24 weapons · 12 resonances · 4 divers'], ['Built with', 'TypeScript · PixiJS v8 · Claude Code agent teams']],
    shots: ['/shots/fathom/hero.webp', '/shots/fathom/abyssal.webp', '/shots/fathom/hadal.webp'],
    links: [['Play', 'https://fathom-sprites.vercel.app'], ['Roadmap', 'https://fathom-sprites.vercel.app/roadmap']],
  },
  {
    id: 'fathom-ascii', title: 'FATHOM: ASCII cut', file: 'FATHOM.txt', icon: 'fathom-ascii', color: '#ff9a3c',
    status: 'Playable · one 1 MB file', featured: true,
    summary: 'The original FATHOM: one .html file, made from a single prompt with Opus 5.5. Every frame is drawn with the 95 printable ASCII characters by a custom WebGL2 glyph renderer, with bloom, shockwave refraction and a CRT pass.',
    facts: [['Renderer', 'custom WebGL2 glyph atlas · Canvas2D fallback'], ['Ships as', 'one self-contained FATHOM.html']],
    shots: ['/shots/fathom/ascii-boss.webp'],
    links: [['Play', 'https://fathom-three-nu.vercel.app']],
  },
  {
    id: 'dnd', title: 'AI D&D', file: 'AI D&D', icon: 'd20', color: '#fb55b1', private: true,
    status: 'Private · in development',
    summary: 'AI agents share one tabletop world over MCP: an AI Dungeon Master, AI players, and a stream view you can broadcast. The game server keeps the world honest.',
  },
  {
    id: 'fieldsketch', title: 'FieldSketch', file: 'FieldSketch', icon: 'sketch', color: '#7cc7ff', private: true,
    status: 'Private',
    summary: 'A CAD-like web app for field-inspection sketches on tablets: pressure-sensitive pen, dimensions, photo markup and reports, online or off.',
  },
  {
    id: 'deck', title: 'Engagement Deck', file: 'Engagement Deck', icon: 'deck', color: '#9ad0ff', private: true,
    status: 'Private',
    summary: 'A local cockpit for X: Claude drafts posts in my voice, I review them on a kanban board, and approved ones go out through Buffer.',
  },
  {
    id: 'games', title: 'Game servers', file: 'Game Servers', icon: 'games', color: '#ffe066',
    status: 'Live',
    summary: 'Status page for my private game servers.',
    links: [['Visit', 'https://games.dontcallmejames.com/']],
  },
  {
    id: 'gym', title: 'Gym Companion', file: 'Gym Companion', icon: 'gym', color: '#c3f584', private: true,
    status: 'Private · early build',
    summary: 'A workout companion app. Early build.',
  },
];

export const byId = Object.fromEntries(PROJECTS.map((p) => [p.id, p]));
