# Hero black hole: implementation plan

Spec: [2026-12-05-hero-black-hole-design.md](../specs/2026-12-05-hero-black-hole-design.md) (approved 2026-12-05).
Source to port: `../CEGO DEVS/src/components/black-hole/{shader.ts,BlackHole.tsx}`.

Each step ends in a state that builds and runs. Verify each one before starting the next.

**Done when:** in dark mode the hero shows a live indigo black hole centred behind the title. It fades into the page at the bottom of the backdrop, pauses off screen, in a hidden tab and with reduced motion, and costs no new dependencies. Light mode and no-WebGL browsers show today's glow + grid. `npm run build` passes, the Playwright suite passes on all six projects, and the console shows no errors.

---

## 1. Shader module

**File:** `src/components/blocks/black-hole/shader.ts` (new)

- Copy `vertexShader` and `fragmentShader` from CEGO `shader.ts`.
- Vertex shader: drop the three.js built-ins. Take a single `attribute vec2 aPos` (fullscreen quad, -1..1) and output `vUv = aPos * 0.5 + 0.5`.
- Fragment shader:
  - Remove `uScroll`, `uPointer` and `uDim`. Fix the camera: `dist = 22.0`, `az = uTime * 0.012`, `el = 0.085`.
  - Add `uniform vec3 uDeep, uMid, uHot, uRing, uHaze;` and use them in `disk()` (the `deep`/`bronze`/`hot` mix), in the photon-ring glow (replacing `vec3(1.0, 0.72, 0.42)`) and in the star haze (replacing `vec3(0.07, 0.05, 0.04)`).
  - Keep `uSteps` and the `for (int i = 0; i < 220; i++) { if (float(i) >= uSteps) break; … }` loop, which works in WebGL 1.
  - After tone mapping, scale by `0.8` and lift the floor to the paper colour: `col = max(col * 0.8, vec3(0.047, 0.043, 0.071));` (`#0C0B12`).
- Export the palette next to the shaders:

```ts
export const INDIGO = {
  deep: [0.14, 0.09, 0.42], mid: [0.54, 0.47, 1.0], hot: [0.93, 0.92, 1.0],
  ring: [0.66, 0.6, 1.0], haze: [0.04, 0.035, 0.08],
} as const;
```

**Verify:** `npx tsc --noEmit -p .` passes. The shader compiles in step 2.

## 2. Renderer (no React)

**File:** `src/components/blocks/black-hole/renderer.ts` (new)

A small class or closure that owns the GL context, so the React component only decides *when* it runs.

```ts
export type BlackHoleRenderer = {
  draw(time: number): void;        // one frame
  resize(): void;                  // match canvas to its CSS box × dpr
  lowerResolution(): boolean;      // dpr *= 0.75, false when already at MIN_DPR
  dispose(): void;                 // delete program/buffer, WEBGL_lose_context
};
export function createRenderer(canvas: HTMLCanvasElement): BlackHoleRenderer | null;
```

- `getContext("webgl", { antialias: false, alpha: false, powerPreference: "high-performance" })`. Return `null` if there's no context or the shader fails to compile or link (log once with `console.warn`, never throw).
- Quality: port `pickQuality()` from CEGO (`MAX_PIXELS = 2_600_000`, `MIN_DPR = 0.5`, `steps` 110 on mobile or ≤4 cores, else 170). Use the canvas's own box, not `window.innerWidth/Height`, because the canvas is only the hero backdrop.
- `uShift = (0, 0.12)`, which puts the hole slightly above centre behind the title. Tune it visually in step 4.
- Clear colour `#0C0B12`.

**Verify:** a temporary call from the browser console (or step 3) draws a frame. No GL errors in the console.

## 3. React component

**File:** `src/components/blocks/black-hole/BlackHole.tsx` (new)

```tsx
export function BlackHole({ onReady }: { onReady?: (ok: boolean) => void })
```

- Renders `<canvas className="hero__sky" aria-hidden="true" />`.
- On mount: `createRenderer`. If it returns `null`, call `onReady(false)` and stop.
- **Loop state** = `running = inView && !document.hidden && !reducedMotion`. Follow the `CheckpointDemo` pattern:
  - `IntersectionObserver` on the canvas (`threshold: 0`) → `inView`
  - `visibilitychange` → `document.hidden`
  - `matchMedia("(prefers-reduced-motion: reduce)")` with a `change` listener
- While running, use `requestAnimationFrame` with its own clock: start at `t = 8` (CEGO's framing), add `min(delta, 0.1)` per frame, and freeze when paused so it resumes where it stopped.
- **Reduced motion:** draw a single frame at `t = 8`, and redraw on resize only.
- **Resize:** a `ResizeObserver` on the canvas → `renderer.resize()`, plus one `draw` if not running.
- **Slow-device check:** port CEGO's frame counter. Skip the first 30 frames (shader compile), average the next 60, and if the average is above 1/40 s call `lowerResolution()` and measure again, until it's fast enough or at `MIN_DPR`.
- After the first drawn frame, `requestAnimationFrame` twice and then `onReady(true)` (same trick as CEGO `onCreated`).
- On unmount: cancel the frame, disconnect the observers, call `renderer.dispose()`.

**Verify:** mount it temporarily anywhere and check that it animates, stops when scrolled away (add a temporary `console.count` in the loop, then remove it), and stops in a background tab.

## 4. Wire it into the hero (dark mode only)

**File:** `src/components/blocks/hero-section-1.tsx`

- A small `useTheme()` hook reads `document.documentElement.dataset.theme` and watches it with a `MutationObserver` on `attributeFilter: ["data-theme"]`. The `ThemeToggle` stays as it is.
- In `HeroSection`:

```tsx
const dark = useTheme() !== "light";
const [sky, setSky] = React.useState<"off" | "loading" | "on">("off");
…
<div className="hero__backdrop" data-sky={sky} aria-hidden="true">
  {dark && <BlackHole onReady={(ok) => setSky(ok ? "on" : "off")} />}
</div>
```

  Set `sky` to `"loading"` when `dark` turns true, and back to `"off"` when it turns false. Unmounting the component releases GL in light mode.

**Verify:** the dev server (`preview_start dev`, port 5173). Dark: the black hole shows behind the title. Toggle to light: the glow + grid come back and the canvas is gone from the DOM. Toggle back: it returns without console errors.

## 5. CSS

**File:** `src/index.css`, next to `.hero__backdrop`.

```css
.hero__sky { position: absolute; inset: 0; width: 100%; height: 100%; display: block;
  opacity: 0; transition: opacity 900ms var(--ease-out);
  -webkit-mask-image: linear-gradient(#000 62%, transparent 100%);
          mask-image: linear-gradient(#000 62%, transparent 100%); }
.hero__backdrop[data-sky="on"] .hero__sky { opacity: 1; }
/* With the black hole running, the glow and grid step aside. */
.hero__backdrop[data-sky="on"] { background: none; }
.hero__backdrop[data-sky="on"]::before { content: none; }
```

- In the existing `@media (prefers-reduced-motion: reduce)` block: `.hero__sky { transition: none; }`.
- Tune two things by eye, at desktop width and on a phone:
  - the mask stops, so the bottom of the backdrop meets `--color-paper` with no visible edge
  - `uShift.y`, so the shadow sits behind "Senior QA" and the disk doesn't sit under the lead text
- Contrast check: the lead text (`--color-ink-2`) must stay readable over the brightest part of the disk. If it doesn't, lower the `0.8` brightness factor in the shader. Don't add a text shadow.

**Verify:** screenshots at 1440×900, 768×1024 and 375×812 in dark mode. The title, lead, buttons and Checkpoint demo all read cleanly.

## 6. Playwright check

**File:** `tests/site.spec.ts` (append)

```ts
test("hero black hole: dark only, no console errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/");
  const backdrop = page.locator(".hero__backdrop");
  // Headless browsers without WebGL fall back to glow + grid: both are valid.
  await expect(backdrop).toHaveAttribute("data-sky", /^(on|off)$/);
  await page.evaluate(() => localStorage.setItem("theme", "light"));
  await page.reload();
  await expect(page.locator(".hero__sky")).toHaveCount(0);
  expect(errors).toEqual([]);
});
```

- Copy any existing `isMobile` skip only if the theme toggle needs it. Read the "light theme persists across reloads" test first.

**Verify:** `npm run test:e2e` passes on all six projects. Note in the PR which projects ended on `on` and which on `off`.

## 7. Docs

- **DESIGN.md:**
  - In Elevation, replace "soft indigo glows … behind the hero over a faded 56px grid" with the black hole in dark mode and glow + grid in light mode or without WebGL.
  - In the Hero section, add one line on the black hole.
  - Add a note under the Calm Surface Rule: the disk spins slowly but never follows the pointer.
- **PRODUCT.md:** no change expected. Check that nothing contradicts it.

## 8. Final check

- `npm run build`, then load the built site with `npm run preview` and check the console in dark and light mode.
- Network: no new requests or packages (`git diff package.json` is empty).
- Performance: in Chrome DevTools, the hero stays near 60 fps on desktop. Throttle the CPU 4× and confirm the resolution drop kicks in instead of stuttering.
- Reduced motion (DevTools rendering emulation): one still frame, no loop running.
- Tests: `npm run test:e2e` passes.

## Out of scope

- Scroll choreography and the black hole outside the hero.
- Pointer following.
- Any change to the Checkpoint demo.
