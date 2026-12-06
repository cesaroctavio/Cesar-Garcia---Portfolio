# Hero black hole: design

Date: 2026-12-05 · Size: small change · Status: approved by Cesar on 2026-12-05

## Intent

Bring the black hole from CEGO DEVS (`src/components/black-hole/`: a Schwarzschild ray-marching shader where light bends around the horizon and crosses a spinning accretion disk) into the portfolio hero. The goal is to impress a recruiter in the first seconds, without hurting how quickly the hero reads.

## Goals

- A live black hole behind the hero, in dark mode.
- The disk in the brand's indigo, so the page still has one accent colour.
- No new dependencies and no real hit to page weight.

## Non-goals

- No scroll choreography (camera moving through sections, crossing the horizon at Contact). It stays in the hero.
- Experience, Work, Projects, Skills and Contact do not change.
- The Checkpoint demo does not change.

## Anti-goals (it fails even if it works)

- The title, the lead, Download CV or the demo get harder to read.
- The hero stutters on an average laptop or phone.
- The black hole follows the pointer or pulses (DESIGN.md, Calm Surface Rule).
- A second strong accent colour appears next to indigo.

## Decisions

| Decision | Choice | Who |
|---|---|---|
| Purpose | Impress in the first seconds | Cesar |
| Where | Hero only | Cesar |
| Disk colour | Indigo (option B in the mockup) | Cesar |
| Light mode | Today's hero (glow + grid), no black hole | Cesar |
| How it's built | Plain WebGL, no libraries | Cesar |
| Position | Centred behind the title, slightly above centre (`uShift ≈ (0, 0.12)`) | Claude (proposal, approved in playback) |
| Pointer | Does not follow the pointer; the disk spins slowly | Claude (same) |
| Pausing | Stops when the hero is off screen, the tab is hidden, or reduced motion is on (then it draws one still frame) | Claude (same) |
| Fallback | No WebGL → today's glow + grid. Slow device → lower resolution, as in CEGO | Claude (same) |
| Entrance | Fades in once its first frame is drawn, alongside the title blur-in; no loader | Claude (same) |

## Approaches considered

1. **Plain WebGL in a React component (chosen).** A `<canvas>` with a fullscreen quad and the CEGO shader, recoloured. About 200 lines, no dependencies. We write the canvas sizing, resolution drop and render loop ourselves.
2. **Copy it as is with `three` + `@react-three/fiber`.** The most direct port, but it adds roughly 150–200 KB gzipped of 3D libraries to draw a single quad.
3. **A pre-rendered video loop.** Light on the GPU, but 1–3 MB to download, a visible loop, soft on large screens, and less convincing to an engineer who inspects it.

## Design

- **New component** `src/components/blocks/BlackHole.tsx`, rendered inside `.hero__backdrop` (`hero-section-1.tsx`). It stays `aria-hidden`.
- **Shader:** taken from CEGO `shader.ts`. Remove `uScroll` and `uPointer`, and fix the camera at the hero framing (dist 22, el 0.085, slow azimuth). Disk, photon ring and haze colours become uniforms with the indigo palette from the mockup: deep `(0.14, 0.09, 0.42)`, mid `(0.54, 0.47, 1.0)`, hot `(0.93, 0.92, 1.0)`, ring `(0.66, 0.60, 1.0)`, haze `(0.04, 0.035, 0.08)`. The background is lifted to `--color-paper` (`#0C0B12`), never pure black. Overall brightness is scaled down about 20% so text reads on top.
- **Edge:** the canvas fades into `--color-paper` at the bottom of the backdrop (mask or gradient), so the section below starts on the normal background.
- **Dark only:** the canvas mounts only when `html` has no `data-theme="light"`, and it reacts to the theme toggle. In light mode, and when WebGL is missing, `.hero__backdrop` keeps its current glow + grid. In dark mode with the black hole running, the glow and grid are hidden.
- **Loop control:** follow the Checkpoint demo pattern: an IntersectionObserver on the hero, `visibilitychange`, and `prefers-reduced-motion` (listened to live). Paused means no `requestAnimationFrame`. With reduced motion, draw one still frame and redraw it on resize.
- **Quality:** cap the device pixel ratio by a pixel budget, as in CEGO's `pickQuality` (fewer ray steps on mobile or with ≤4 cores). Measure the first ~60 frames after shader compile and drop the resolution by steps if the average frame time is above about 25 ms.
- **Cleanup:** on unmount, cancel the frame and delete the program and buffer. No `WEBGL_lose_context`: React's StrictMode remounts on the same canvas, which would then be dead.

## Changes made during the build

- **Position is measured, not fixed.** The shadow is centred on the title + lead as they sit on the page. Its radius is 37% of their width on wide screens, and 47% of the canvas width under 768px, so the text always sits on the dark part. A fixed `uShift` put the bright ring across the lead on narrow screens.
- **Software WebGL falls back.** Renderers like SwiftShader or llvmpipe (headless Chrome, VMs, blocklisted GPUs) take seconds per frame and froze the page, so they get the glow + grid. `failIfMajorPerformanceCaveat` alone did not catch SwiftShader.
- **The slow-device check is time-based.** CEGO's check needed 90 frames and ignored frames slower than 0.25 s, so a very slow device never lowered its resolution. Now it judges about one second of frames. If even the lowest resolution stays under 15 fps, it holds a still frame.
- **Cross-fade.** The glow stays under the opaque canvas and the grid fades out with it, so the hero never flashes empty while the canvas fades in.

## Left to the builder

- Exact file name and where the WebGL helpers live.
- The mask or gradient values for the bottom fade.
- Whether to add a Playwright check (canvas present in dark mode, absent in light mode, no console errors) to `tests/site.spec.ts`. Recommended.
- Updating DESIGN.md (Elevation and Hero sections) to describe the black hole, and PRODUCT.md if needed.

## Reference

- Source: `CEGO DEVS/src/components/black-hole/{BlackHole.tsx,shader.ts}`.
- Mockup used to pick the colour: `.superpowers/brainstorm/18725-1796535185/content/disk-color.html` (local, not committed).
