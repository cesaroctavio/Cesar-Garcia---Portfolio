# Light-mode hero orbit: short design

Date: 2026-12-05. Size: a small change. Follows [the hero black hole](2026-12-05-hero-black-hole-design.md).

## Intent

In dark mode the hero has a live black hole. Light mode only has the static glow and grid, so it feels empty next to it. Cesar wants "at least some animated particles" in light mode. From three mockups he picked **B, Orbit**: particles turning in a tilted disk around the title, a light echo of the black hole, so the two themes feel related.

## Goals

- In light mode, a slowly turning disk of indigo particles centred on the title and lead.
- Inner particles move faster than outer ones, the near side of the disk is a little stronger than the far side, and the disk is tilted as in mockup B.
- The text stays easy to read: particles fade out behind the title and lead.
- It runs smoothly everywhere, including browsers without a GPU.

## Non-goals and anti-goals

- **Non-goals:** pointer or scroll interaction; anything outside the hero; changes to dark mode.
- **Anti-goals (a failure even if it works):**
  - it pulls the eye away from the text
  - it stutters or drains phones
  - it looks like a generic particles.js background (no connecting lines, no bouncing)

## Approaches

1. **Canvas 2D in a new component.** Picked: it is light, works without a GPU, and looks like the mockup.
2. **Reuse the black hole's WebGL with a light palette.** Rejected: there would be no particles where WebGL is software-only, and a ray-marching shader is overkill for 300 dots.
3. **CSS only.** Rejected: it can't give inner particles more speed or tilt the disk, and hundreds of DOM nodes weigh more than one canvas.

## Design

- **Component.** A new `src/components/blocks/orbit/` holds a renderer, with no React, and a small React component. It follows the `BlackHole` pattern:
  - `onReady(ok)` and `place(canvas)` props
  - pauses off screen (IntersectionObserver) and in a hidden tab
  - holds a still frame with reduced motion
  - redraws on resize and once the fonts load
- **Mounting.** `HeroBackdrop` mounts the orbit in light mode and `BlackHole` in dark mode, never both. It reuses `data-sky` (`off` / `loading` / `on`) and the existing CSS: the canvas fades in and the grid fades out. The canvas is transparent, so the glow stays visible underneath.
- **Placement.** The disk is centred on the measured title + lead block, using the same measurement as `placeBlackHole`, so it is shared or reused. The disk radius scales with the text width, and with the canvas width under 768px, as the black hole does.
- **Particles.**
  - About 300 on desktop, about 180 under 768px. Sizes 0.6 to 2 px.
  - Colours are the light tokens `--color-accent` (#5440D6) and `--color-accent-2` (#3E5BD6), read from CSS so they follow the theme.
  - Angular speed falls with radius. Opacity falls toward the outer edge, and the far side is dimmer.
  - Each frame clears the canvas, so particles leave no trails.
- **Text area.** Particle opacity drops to about 20% inside a soft pill around the text box, the same shape as the dark-mode scrim.
- **Cost.** dpr is capped at 2. If frames run slow, the particle count halves once, which is the same time-based check the black hole uses.
- **Test.** Extend `tests/hero-contrast.spec.ts` to light mode. It checks that the 5th-percentile luminance behind the lead stays at or above 0.36, which is what `#3A3748` text needs for AA. Canvas 2D works headless, so this check runs everywhere, CI included.
- **Docs.** In DESIGN.md:
  - Hero: light mode shows the orbit.
  - Elevation: glow + grid only without the orbit.
  - Calm Surface Rule: each theme has one moving backdrop.

## Left to the builder

- Exact counts, speeds and opacities, tuned by eye at 1440, 768 and 390.
- Whether the measurement is shared as one function or passed to both components.

## Changes made during the build

- **Sizes:** 420 particles on desktop and 220 under 768px, not 300/180. The disk reaches 0.3 to 2.3 × the frame radius instead of 0.18 to 1.4. At first nearly all of it sat behind the text and couldn't be seen.
- **Narrow screens:** the tilt opens from 0.28 up to 0.6, until the disk clears the text block. The soft edge around the text is `min(150px, 0.45 × radius)`, so it doesn't cover a whole phone screen.
- **CSS:** the orbit canvas reuses `.hero__sky` (fade-in, bottom mask, reduced motion) and adds a `.hero__sky--orbit` modifier, rather than duplicating the rules under a new class.
- **Contrast test:** `tests/hero-contrast-light.spec.ts` checks the darkest 5% behind the lead at 1440, 768 and 390. It still passes with the text fade removed: the particles are too sparse to break AA. The fade is for calm, and the test guards against future, denser settings.
