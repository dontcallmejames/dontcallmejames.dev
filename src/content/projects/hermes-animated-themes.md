---
title: Hermes Animated Themes
order: 1
featured: true
visibility: public
status: Active · MIT
summary: Animated backdrops for the Hermes Agent desktop app. Each theme is one GLSL shader that reacts to your pointer and recolours the chat to match.
facts:
  - label: Themes
    value: Digital Rain, Maia Sky, Neon Coast
  - label: Updated
    value: December 2026
  - label: Licence
    value: MIT
links:
  - label: View source
    href: https://github.com/dontcallmejames/hermes-animated-themes
    primary: true
preview:
  type: shader
  poster:
    src: ../../assets/projects/hermes-animated-themes/green-rain.jpg
    alt: Render of the Digital Rain shader from the hermes-animated-themes repository, green glyph columns falling on black with a faint ring.
    caption: Render of the Digital Rain shader from the repo.
    kind: render
gallery:
  - src: ../../assets/projects/hermes-animated-themes/redesign-digital-rain.jpg
    alt: Screenshot of the Digital Rain theme running behind the redesigned Hermes Desktop app, with chat panels over falling green glyphs.
    caption: Digital Rain behind the redesigned Hermes Desktop. Screenshot of the real app.
    kind: screenshot
source:
  repo: dontcallmejames/hermes-animated-themes
  commit: c22bdc57186cb32630858591bbc01c65bc3a4719
evidence:
  - README.md
  - LICENSE
  - themes/digital-rain/README.md
  - themes/digital-rain/src/harness.html
  - themes/digital-rain/previews/green-rain.jpg
  - themes/digital-rain/previews/redesign-digital-rain.jpg
related:
  - digital-rain-for-claude
---

## What it does

Hermes Animated Themes adds a moving backdrop to the Hermes Agent desktop app. Each theme draws its scene on the GPU behind the conversation, reacts to the pointer, and restyles the chat to match, so panels, accents and message cards pick up the theme's colours. There are three themes: Digital Rain, Maia Sky and Neon Coast. Each has several looks, and they show up in Settings next to the built-in themes. Hovering reveals detail in the scene, and a click sets off an effect. Sound is available and stays off until you turn it on.

## One decision

Every theme is a single self-contained GLSL ES 3.0 shader with its own standalone browser harness. That choice is why the Digital Rain scene can run outside the app at all: the harness only needs a canvas and a WebGL 2 context, and it takes the look, time, hover point and click position from the page address. It also means a shader can be rendered and checked without opening Hermes Desktop. A build script inlines the shader into one plugin file, so installing a theme means copying that one file. This site runs the same shader in the exhibit above.

## Where it stands

The project is active and MIT licensed. It was updated in December 2026 so that all three themes look native in the redesigned Hermes Desktop, and the classic interface still works. The README states one limit plainly: Hermes Desktop has no official plugin slot for a backdrop yet, so the themes place a canvas behind the window themselves. If a Desktop update changes that layout, the animation can disappear while the colours and message styles keep working. With Reduce Motion turned on in the operating system, you get a still frame.
