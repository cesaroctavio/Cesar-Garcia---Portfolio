---
name: "Cesar Garcia Portfolio"
description: "A dark, bilingual portfolio under northern lights, where a laptop opens into a working demo."
colors:
  paper: "#080E12"
  plate: "#0E161B"
  shelf: "#18232A"
  ink: "#EAF2F1"
  ink-2: "#CBD6D8"
  soft: "#B3C2C4"
  muted: "#94A5A9"
  ice: "#A7DCCF"
  ice-bright: "#D5F4EC"
  demo-lilac: "#A89BFF"
  pass-green: "#6EE7A8"
  fail-coral: "#FF8E8A"
typography:
  name: { fontFamily: "Plus Jakarta Sans", fontSize: "min(15.6vw, 36svh)", fontWeight: 600, lineHeight: 0.95, letterSpacing: "-0.062em" }
  headline: { fontFamily: "Plus Jakarta Sans", fontSize: "clamp(2.6rem, min(6.4vw, 12.5svh), 6.25rem)", fontWeight: 500, lineHeight: 1, letterSpacing: "-0.038em" }
  title: { fontFamily: "Plus Jakarta Sans", fontSize: "clamp(1.5rem, 2vw, 2.1rem)", fontWeight: 500, lineHeight: 1.08, letterSpacing: "-0.038em" }
  body: { fontFamily: "Plus Jakarta Sans", fontSize: "1.0625rem", fontWeight: 400, lineHeight: 1.6 }
  code: { fontFamily: "JetBrains Mono", fontSize: "13px", fontWeight: 400, lineHeight: 1.4 }
rounded:
  control: "999px"
  button: "28px"
  plate: "22px"
  tray: "30px"
  sheet: "clamp(28px, 3.6vw, 52px)"
---

# Design System: Cesar Garcia Portfolio

## Overview

The visitor should leave remembering one thing: Cesar solves real problems with software. Senior QA Engineer first, who also builds products. It is a personal site for anyone who visits, not a job ad.

The page is one move repeated with variations. The name sits under the northern lights with a laptop in front of it; scrolling opens the laptop until its screen fills the window; then glass sheets slide over each other, one per section, with the sky always showing through.

Page order: name and laptop, the Checkpoint demo, Projects, QA, Tools, How I work, Contact.

## Language

English and Spanish, switched in the navbar. All copy lives in `src/content.ts`, both languages with the same shape, so a missing translation is a type error. `?lang=es` in a link wins over the visitor's last choice. The demo stays in English: it is a picture of an app.

## Colors

- **Paper** is the page, repeated in `index.html` (theme-color) and `aurora/shader.ts`. Dark only.
- **Ice** is for actions and details: the main button, the lit edge of a card, the hot point of a drawing, focus rings. Never large areas, except the "1 suite" card, which is the point of its section.
- **Ink / Ink 2 / Soft** for text. Text straight on the sky is Ink or Ink 2; Soft needs a sheet's glass or a plate behind it.
- **Demo lilac** belongs to the Checkpoint demo.
- The aurora keeps its own teal, blue and purple. No yellow, nothing loud.

## Typography

Plus Jakarta Sans for everything, in one variable file. Large sizes are medium weight with tight tracking; hierarchy comes from size. JetBrains Mono only for code inside the demo. Headings are plain statements with no label above them.

Sizes follow the window's height as well as its width (`svh`), because a laptop browser window is often under 600px tall.

## Surfaces

- **Sheet**: a full-window section of dark glass with rounded top corners. What the next sheet covers is cut away, so the glass shows sky and never text underneath. The cut is plain CSS (`.fold` in `index.css`), so sheets scroll without script.
- **Tray and plate**: a card is a glass tray holding a solid plate, each with its own hairline.
- **Pill**: the navbar and the row of tool areas.

## Components

- **Navbar**: always visible, marks the section on screen with a pill that slides. Under 860px it is the name, the language and a menu button that opens a full-window menu. Section headings fade before they reach it.
- **Laptop**: never wider than 16:10. Under 860px it is a phone. On the closed laptop the demo is only a picture; it can be used once it is open.
- **Checkpoint demo**: a made-up QA app, and its caption says so. Numbers about Cesar's work (55 specs, 17 storefronts) are real. It is laid out at 1100x620 and scaled; see `demo.css` for its own sizes. It pauses with its button, while the keyboard is on it, off screen and once a sheet covers it.
- **Projects**: a mosaic inside the page, Barber System large beside Zaris and Pet Grooming. What each project solved is always in sight. With a mouse the picture moves. Shots are real captures, 1440x900.
- **QA**: seventeen storefront cards gather into one suite.
- **Tools**: orbs with weight that bump, step aside and can be thrown. An area lights up its tools; a click outside or Escape lets go.
- **How I work**: three steps, each with a small line drawing.
- **Contact**: the address in large type, a copy button, LinkedIn, GitHub and the CV.

## Motion

Scroll drives the laptop, the sheets, the cards that rise and the storefronts that gather. The rest answers the pointer. The only thing that plays by itself is the entrance, the aurora and the demo, which has a pause button.

With reduced motion the page lies flat: no sticky sheets, the demo under the hero in its end state, the orbs in rows, the sky on one still frame. It also follows a change made during the visit.

Without hardware WebGL the page keeps a painted sky in the same colours.

## Do's and don'ts

- **Do** keep every flow covered by a Playwright spec (`npm run test:e2e`), and test a 1175x505 window.
- **Do** keep focus visible: sheets cover each other, so `usePageScroll.ts` brings a focused control into view.
- **Don't** invent figures or results, and don't name clients or internal data.
- **Don't** present Cesar as looking for a job.
- **Don't** let a project take over the whole window on scroll.
- **Don't** animate a clip, a size or a blur while the page scrolls, or put a backdrop blur over the sky: only transform and opacity, on elements with their own layer.
- **Don't** use monospace, tracked uppercase or small labels as decoration.
