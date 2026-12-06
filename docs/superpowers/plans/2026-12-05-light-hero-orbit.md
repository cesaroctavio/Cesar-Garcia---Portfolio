# Light-mode hero orbit: implementation plan

Spec: [2026-12-05-light-hero-orbit-design.md](../specs/2026-12-05-light-hero-orbit-design.md) (approved 2026-12-05).
Mockup: option B in `.superpowers/brainstorm/31160-1796539829/content/light-particles.html` (the `orbit` effect).
Branch: `2026.11.48-Cesar-6` from `main`.

Each step ends in a state that builds and runs. Verify each one before starting the next.

**Done when:**
- In light mode the hero shows a tilted indigo particle disk turning around the title and lead, with the grid faded out and the glow kept. Dark mode is unchanged.
- Particles fade behind the text.
- It pauses off screen and in a hidden tab, and holds a still frame with reduced motion.
- `npm run build` passes, and the Playwright suite passes on the five projects that launch here (desktop-firefox can't start on this machine).

---

## 1. Share the loop between both backdrops

The loop control in `BlackHole.tsx` (IntersectionObserver, visibility, reduced motion, ResizeObserver, fonts relayout, time-based slow-device check, `onReady` after two frames) is what the orbit needs too. Move it once instead of copying it.

- New `src/components/blocks/backdrop/LiveBackdrop.tsx` holds the body of today's `BlackHole`, with one extra prop `create: (canvas) => BackdropRenderer | null`.
- New `src/components/blocks/backdrop/types.ts`:
  - `Frame` (moved from `black-hole/renderer.ts`)
  - `BackdropRenderer = { draw(time); resize(); lowerResolution(): boolean; frame(f: Frame); dispose() }`
- `black-hole/renderer.ts` imports `Frame` from there, and its `BlackHoleRenderer` becomes `BackdropRenderer`.
- `BlackHole.tsx` becomes a thin wrapper: `<LiveBackdrop create={createRenderer} … />`. It keeps `className="hero__sky"`.
- Move `placeBlackHole` out of `hero-section-1.tsx` into `backdrop/place.ts` as `placeOnText`, unchanged.

**Verify:**
- `npx tsc --noEmit -p .` passes.
- Dark mode looks and behaves exactly as before (screenshot at 1440).
- The existing tests pass, including `hero-contrast.spec.ts`.

## 2. Orbit renderer

**File:** `src/components/blocks/orbit/renderer.ts` (new). Canvas 2D, no React.

- `createOrbit(canvas): BackdropRenderer | null` returns null if `getContext("2d")` fails.
- **Colours:** read `--color-accent` and `--color-accent-2` from `getComputedStyle(document.documentElement)` at create time.
- **Particles:**
  - Count: 300, or 180 when `(max-width: 767px)` matches.
  - Each particle has a radius `r` (spread from about 0.18 to 1.4 × the frame radius, denser inside), an angle, a size of 0.6 to 2 px, and a small vertical jitter.
  - Generate them in unit space, so a relayout keeps them and only rescales.
- **Motion** (port from the mockup):
  - Angular speed ∝ `1 / r^0.9`, driven by the `time` passed to `draw` (not a frame delta), so a still frame at a given time is deterministic.
  - Tilt: the y radius is 0.28 × the x radius, with a slight −0.06 × cos skew.
  - Near side (sin θ > 0) is drawn at full opacity and the far side at about 45%. Opacity falls toward the outer edge.
  - Inner third uses accent-2, the rest accent.
- **Text fade:** use the same pill distance as the shader (corner = half the smaller side, feather 150 CSS px). Multiply opacity by `mix(0.2, 1, smoothstep(-0.25·feather, feather, dist))`.
- **Sizing:**
  - `resize()` matches the drawing buffer to the CSS box × dpr (cap 2) and sets `setTransform(dpr…)`, so drawing happens in CSS px.
  - `frame(f)` stores the centre, radius and text box.
  - `draw(time)` does `clearRect` and then draws every particle as `arc` + `fill`, batched by colour into two paths.
- `lowerResolution()` halves the particle count once, then returns false.
- `dispose()` is a no-op.

**Verify:** `tsc` passes.

## 3. Orbit component and wiring

- **New `orbit/Orbit.tsx`:** `<LiveBackdrop create={createOrbit} className="hero__orbit" … />`.
- **`HeroBackdrop` in `hero-section-1.tsx`:**
  - Mount `BlackHole` when dark and `Orbit` when light. Both use `placeOnText` and `onReady`.
  - The `data-sky` logic stays: reset to `loading` on a theme change, then `on`/`off` from `onReady`.
  - Drop the `!dark` → `off` shortcut, since light now has a backdrop too.
- **`src/index.css`:** `.hero__orbit` shares `.hero__sky`'s rules: absolute fill, fade in over 900 ms, bottom mask. The `[data-sky="on"]` rules fade the grid for both. The canvas is transparent, so the glow shows through.
- **Reduced motion:** add `.hero__orbit` to the existing `transition: none` rule.

**Verify in the browser pane** (dev server on 5173), in light mode at 1440×900, 768×1024 and 390×844:
- The disk wraps the title and is faint behind the text.
- The grid fades out.
- Toggling the theme back and forth swaps the backdrops with no console errors.
- Reduced motion (emulated with `matchMedia` or DevTools) gives one still frame.

## 4. Tests

- **`tests/site.spec.ts`:** update "hero black hole runs in dark mode only…". Light mode now expects `data-sky="on"` (Canvas 2D works headless) and `.hero__orbit` present, with `.hero__sky` absent. Rename the test to fit.
- **`tests/hero-contrast.spec.ts`:** add a light-mode block.
  - No GPU flags needed, so it runs on every Chromium project.
  - Set `localStorage.theme = "light"`, wait for `data-sky="on"` plus 1.2 s, and hide the title and lead.
  - Assert that the 5th-percentile luminance behind `.hero__lede` is ≥ 0.36, which is AA for `#3A3748`, at 1440, 768 and 390.
  - Mutation check, then revert: with the text fade removed (multiplier 1), the test should still pass or fail. Record which. If it still passes, the fade is for calm, not contrast, and the test only guards against regressions.

**Verify:** run the five projects with `dangerouslyDisableSandbox`: 0 failed.

## 5. Docs

- **DESIGN.md:**
  - Hero: one sentence on the light-mode orbit.
  - Elevation: glow + grid only when neither backdrop runs.
  - Calm Surface Rule: "each theme has one moving backdrop".
- **Spec:** add a "Changes made during the build" section if anything moved.

## 6. Final check

- `npm run build`.
- `git diff package.json` is empty (no new dependencies).
- Reset the browser pane viewport to desktop.
- Ask before committing and opening the PR.
