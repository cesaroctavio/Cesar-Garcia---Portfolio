# Hero aurora: implementation plan

Spec: [2026-12-23-hero-aurora-design.md](../specs/2026-12-23-hero-aurora-design.md) (approved 2026-12-23, with its four proposals).
Mockup: `.superpowers/brainstorm/aurora/` (local, not committed). `Aurora.tsx` and `shader.ts` hold the starting values.
Branch: `2026.12.52-Cesar-1`, from `main`. The PR of the current branch is already merged.

Each step ends in a state that builds and runs. Verify each one before starting the next.

**Done when:**
- Dark mode shows the aurora and it moves with scroll. Light mode keeps the orbit. Title and demo move in both.
- Title, lead and profile links pass the contrast test at 1440, 768 and 390, sampled at several moments.
- Reduced motion: still sky, nothing moves with scroll, demo upright.
- The whole Playwright suite passes on the five projects that launch here (desktop-firefox can't start on this machine).
- Compressed JavaScript is at most 15 KB over today's 84.3 KB (`gzip -9`, client build).
- Cesar has tried it on his phone.

## Found while planning

Checked in throwaway pages, outside the site:

| Finding | Consequence |
|---|---|
| The demo's fake cursor measures with `getBoundingClientRect`. On a 24° tilt it misses its target by about 200px (y 318 instead of 520). | Step 2 fixes the cursor before anything tilts. |
| A `position: fixed` canvas would sit on top of Work on tall screens: `.hero` is its own stacking layer and paints above later sections. | Use `position: sticky` inside the hero. It looks the same and leaves with the hero. Checked in Chromium and WebKit. |
| `placeOnText` also uses `getBoundingClientRect`, so a resize halfway down the page would misplace the backdrop once the title moves. | Step 1 switches it to layout offsets. |
| `styleEffect` writes on the next frame, and its cleanup leaves the last styles on the element. | The first tilt comes from CSS, and teardown removes the inline styles. |
| The mockup replaced the site's links patch (88% paper) with a weaker one (60%). | That probably explains the failing LinkedIn and GitHub readings. Measure with the site's own patch first. |
| The Motion pieces we need come to 13.8 KB. | It fits, but don't import `animate`. |

---

## 1. Prepare the shared backdrop

No visible change: the black hole and the orbit must look exactly as they do today.

- **`backdrop/place.ts`:**
  - Add `pageOffset(el)`: the sum of `offsetLeft` and `offsetTop` up the `offsetParent` chain, which ignores transforms.
  - `placeOnText` measures the title and lead with it, relative to `canvas.parentElement`. Not to the canvas: a sticky element's offset changes as it sticks.
- **`backdrop/types.ts`:**
  - `draw(time, still)`: `still` means "this frame will be held", so the renderer draws its finished state.
  - Optional `asleep?(): boolean`: true when there is nothing to see, such as a sky that has faded out.
- **`backdrop/LiveBackdrop.tsx`:**
  - `still = reduce.matches || tooSlow`. Pass it to every `draw`, and set `data-still` on the canvas to match.
  - On turning still (slow device, or reduced motion switched on), draw one last frame with `still` true.
  - `sync` also requires `!renderer.asleep?.()`. `tick` stops once `asleep` is true, and a passive `scroll` listener calls `sync` to wake it.
  - Keep `START_TIME = 8`, since the orbit depends on it. Reword its comment, which mentions the black hole.
- **`src/index.css`:** `.hero__backdrop` grows to the hero's full height (`inset: calc(-1 * var(--nav-h)) 0 0`), so a sticky canvas has room to travel. The glow, the grid and the orbit keep their current box through `--backdrop-h: min(980px, 115svh)`: as `background-size` with `no-repeat` for the glow, and as `height` for the others.

**Verify:**
- `npx tsc --noEmit -p .` passes.
- Screenshots before and after at 1440 and 390 match in light mode, and in dark mode with WebGL off.
- `hero-contrast.spec.ts` and `hero-contrast-light.spec.ts` pass.

## 2. Make the demo's cursor independent of the tilt

**File:** `src/components/demo/stage.tsx`

- Measure the target with `offsetLeft`, `offsetTop`, `offsetWidth` and `offsetHeight`, walking `offsetParent` up to the stage. The values are already in stage pixels, so the division by `k` goes away.
- Keep the 0.55 and 0.6 aim points.

**Verify:** with the demo upright, log old and new positions for every cursor step of the five scenes at 1440 and 390. They should agree within 2px. Look at any that don't: the old method also caught elements halfway through their entrance, so a difference there is the new one being right.

## 3. Title and demo follow the scroll

- `npm install motion` (15.0.3 was measured).
- **New `src/components/blocks/useHeroScroll.ts`,** called from `HeroSection` with a ref to the section. It imports `scroll`, `motionValue`, `mapValue` and `styleEffect` from `motion`.
  - `scroll` feeds a raw `y`. Two progress values come from it: `leave = y / out` and `dock = y / dockAt`. A `ResizeObserver` on `.hero__inner` and `document.fonts.ready` re-measure `out` and `dockAt`, so the effects never need rebuilding.
  - `out = 0.52 × viewport height`. `dockAt = max(200, demo's pageOffset top − 0.12 × viewport height)`.

| Element | Movement, over `leave` unless noted |
|---|---|
| First `.hero__line` | y 0 → −110, scale 1 → 0.94, opacity 1 → 0 from 0.3 to 1 |
| Second `.hero__line` | y 0 → −40, scale 1 → 1.05, opacity 1 → 0 from 0.4 to 1.1 |
| `.hero__row` | y 0 → −30 from 0 to 1.2, opacity 1 → 0 from 0.7 to 1.35 |
| `.cp` | tilt, scale and y → upright, over `dock` from 0 to 1 |

- **The first tilt lives in CSS only,** so it is there before JavaScript runs. In `index.css`, on `.hero__demo`:
  - `--tilt: 12deg; --tilt-scale: 0.94; --tilt-y: 30px`, and from 48rem `24deg`, `0.86`, `70px`, plus `perspective: 1400px`.
  - `.hero__demo > .cp` gets `transform-origin: 50% 0` and `transform: translateY(var(--tilt-y)) scale(var(--tilt-scale)) rotateX(var(--tilt))`, the order Motion writes.
  - Wrap it in `@media (scripting: enabled) and (prefers-reduced-motion: no-preference)`, so the demo is upright without JavaScript or with reduced motion.
  - The hook reads the three variables, so the numbers exist once.
- **Reduced motion:** the hook does nothing. If the setting changes while the page is open, it stops the effects and removes the inline `transform` and `opacity`, or starts them.

**Verify in the browser pane,** in both themes at 1440×900, 768×1024 and 390×844:
- Scrolling down and back leaves the title exactly where it started.
- The demo reaches `transform: none` when its top is 12% below the top of the screen.
- Reloading halfway down and opening `/#experience` show the right state, with no jump.
- The demo's cursor lands on its targets while tilted, and its tabs still work.
- Tabbing back to "See my work" from further down brings the text back into view.

## 4. The aurora

- **New `aurora/shader.ts`,** from the mockup's, with these changes:
  - New `uFade`. The last lines mix the colour into Lab Night by `uFade` and over the bottom 30% of the canvas, which replaces the CSS mask and the scroll opacity.
  - The layer count comes from a parameter: 52, or 36 on phones and with 4 cores or fewer. Compare the two on a phone-sized screen and raise it if bands show.
- **New `aurora/renderer.ts`,** `createAurora(canvas): BackdropRenderer | null`:
  - Start from `black-hole/renderer.ts`: context options, software-WebGL check, compile and link errors, `lowerResolution`, `dispose`. Cap the canvas at 900,000 pixels.
  - Motion: raw `y` from `scroll`; the sky is `springValue(y, { stiffness: 90, damping: 24, mass: 0.6 })`; the wind is a spring (60, 18) of the sky's velocity ÷ 1400, limited to ±1.6.
  - Until the page has finished loading, `jump` the sky to `y`, so a restored scroll doesn't play as a camera move.
  - Progress `p = sky / end`, where `end` = Experience's `pageOffset` top − 0.35 × viewport height. Camera, travel, colour and gain use the mockup's formulas. `uFade` goes from 1 to 0 over the last 35% of `p`.
  - Entrance: an ease-out of the drawing clock over 2.8 s. No `animate`. Scrolling early opens the curtains sooner, so a page restored halfway never replays it.
  - `still` draws with `p = 0`, the entrance finished and no wind.
  - `asleep()` is true when both `window.scrollY` and the sky are past `end`.
  - The quiet patch follows the text: its centre is the text's position − `y` × 1.2.
  - `dispose` also stops `scroll` and both springs.
- **New `aurora/Aurora.tsx`:** `<LiveBackdrop create={createAurora} className="hero__sky hero__sky--aurora" … />`.
- **`hero-section-1.tsx`:** `Aurora` in place of `BlackHole`, and update the comment on `HeroBackdrop`.
- **`src/index.css`:**
  - `.hero__sky--aurora { position: sticky; top: 0; height: 100svh; mask-image: none; }` (with the `-webkit-` mask too).
  - `.hero__sky--aurora[data-still] { position: relative; }`, so a held frame scrolls away with the page.
  - Reword the comments that mention the black hole. Keep the room above the title on phones: the curtains use it.
- **Delete `src/components/blocks/black-hole/`.** Then remove what only it used: the `place` prop, since both backdrops now use `placeOnText`, and `Frame.feather`.

**Verify in the browser pane,** in dark mode at the same three sizes:
- It matches `hero-aurora.html` (Mixta) at the top, at half of `end`, and just before Experience.
- At 1440×2000 the sky never covers Work.
- Switching themes back and forth, also halfway down, gives no console errors.
- With reduced motion there is one still frame, and it scrolls away.

## 5. Contrast of the links

- Run the contrast test with the site's current patch before changing anything.
- If a link still goes over 0.094, raise the patch from 88% to 94% paper. If that is not enough, extend the shader's quiet box down to the links.
- Look at the result as well: the patch must not read as a dark pill on the sky.

**Verify:** the extended contrast test in step 6.

## 6. Tests

- **`tests/hero-contrast.spec.ts`:**
  - Take eight samples 700 ms apart after the fade-in, and require every one to pass. Allow a longer timeout.
  - Add one sample at a scroll of 10% of the viewport height, before the title starts to fade.
  - New test on the same GPU setup: count `drawArrays` calls. They stop past Experience, start again at the top, and never repeat with reduced motion.
- **`tests/site.spec.ts`:** the backdrop test becomes "aurora in dark mode, orbit in light". Use `.hero__sky--aurora` in place of the "not orbit" selector.
- **New `tests/hero-scroll.spec.ts`,** in both themes:
  - Scrolling 30% of the viewport moves the two title lines by different amounts and reduces the demo's tilt.
  - Once docked, the demo has no transform and its width on screen equals its layout width, so the existing 10px text check holds there.
  - Reloading halfway down gives the same transforms as scrolling there.
  - With reduced motion, nothing changes at any scroll position.
  - While tilted, the demo's cursor lands within 6px of its target.
- **Prove the tests can fail,** then revert each change: links patch at 40%, the `asleep` check removed, and the cursor back on `getBoundingClientRect`.

**Verify:** run the five projects: 0 failed. Give special attention to accessibility (the hero text is transparent once scrolled past), text at 200%, and 24px touch targets (the tilted demo's tabs are slightly smaller on phones).

## 7. Docs

- **`DESIGN.md`:**
  - Calm Surface Rule: the aurora reacts to scroll, never to the pointer. The orbit still reacts to neither.
  - Elevation: aurora in place of the black hole.
  - Hero: replace the black hole description with the aurora, the title and demo movement, and what holds still.
  - Do's: reduced motion also keeps the title and demo still.
- **Spec:** add "Changes made during the build", starting with sticky instead of fixed.

## 8. Final check

- `npm run build`, then compare `gzip -9` of the client JavaScript with 84.3 KB.
- `git diff package.json` shows only `motion`.
- `git grep -il "black.\?hole" src tests DESIGN.md` finds nothing.
- Performance: record a scroll from top to Experience with 4× CPU slowdown, and look for long frames.
- **Phone:** `npm run build && npm run preview` serves it on the local network. Cesar opens it on his phone and checks legibility, smoothness and the browser bar hiding.
- Reset the browser pane viewport to desktop.
- Ask before committing, pushing or opening the PR.

## Risks

- **Phone performance is unknown.** `LiveBackdrop` lowers the resolution and then holds a still frame, so the worst case is a still sky. If that happens on Cesar's phone, reduce the layers before touching the design.
- **The tilt and the demo's blurred tab bar** are both costly to draw. If Safari stutters, drop the tilt on phones and keep only the scale.
