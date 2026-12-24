# Hero aurora: design

Date: 2026-12-23 · Size: small change · Status: approved by Cesar on 2026-12-23

## Intent

Replace the black hole in the dark hero with northern lights that respond to scroll, using Motion for the scroll animation. Cesar's words: "que tengan buena animaciones al dar scroll". The hero should still impress in the first seconds, and scrolling should now be part of that.

## Goals

- A live aurora behind the hero in dark mode, in the Mixta palette: teal at the base of the curtains, indigo and violet above.
- Scrolling visibly moves the sky, the title and the demo.
- The hero reads as quickly as it does today.

## Non-goals

- Light mode keeps the particle orbit.
- No scroll-jacking: nothing is pinned, and the page scrolls at its normal speed and length.
- The copy, the demo's scenes and the sections after the hero do not change.
- No palette switcher or replay button; those belong to the mockup.

## Anti-goals (it fails even if it works)

- The title, lead, buttons or profile links get harder to read.
- Scrolling stutters on an average laptop or phone.
- The sky keeps competing with the text once Experience starts.
- It looks like the camera push through an opening that Cesar discarded on 2026-12-23.

## Decisions

| Decision | Choice | Who |
|---|---|---|
| Subject | Northern lights replace the black hole | Cesar |
| Scroll | The hero animates with scroll | Cesar |
| Library | Motion | Cesar |
| Colour | Mixta: teal and indigo | Cesar |
| Light mode | Unchanged | Claude (proposal) |
| Which parts of Motion | Vanilla `motion`, without `animate` | Claude (proposal) |
| Title and demo movement | Same in both themes, so the page behaves the same | Claude (proposal; the mockup only shows it in dark) |
| Black hole code | Deleted; git keeps it | Claude (proposal) |

## Approaches considered

1. **WebGL shader driven by vanilla Motion (proposed).** The mockup's shader inside the existing `LiveBackdrop` loop. Motion supplies the scroll position, springs and velocity. About 14 KB gzipped with `scroll`, `springValue`, `motionValue`, `mapValue`, `styleEffect` and `frame`. Adding `animate` takes it to about 37 KB, and the entrance can use a spring instead.
2. **The same shader with `motion/react`.** More familiar React code (`useScroll`, `useTransform`), but about 44 KB with `m` and `LazyMotion`, or 63 KB with `motion`, for the same result.
3. **CSS gradients moved by Motion.** No shader and works without a GPU, but it reads as blurred blobs: no rays, no folds, no view from underneath.

Sizes were measured with esbuild on Motion 15.0.3, React excluded.

## Design

### The sky

- **Shader:** new, written for this site. Each ray crosses horizontal layers of air and checks its distance to four wavy sheets, so the vertical rays come from perspective. Round stars sit behind. The background is Lab Night, never pure black.
- **Palette,** as RGB from 0 to 1:

| | Base | Body | Tips |
|---|---|---|---|
| Top of the page | `0.30, 0.95, 0.78` | `0.42, 0.42, 1.0` | `0.62, 0.36, 1.0` |
| Scrolled | `0.40, 0.72, 1.0` | `0.55, 0.36, 1.0` | `0.95, 0.38, 0.85` |

- **Entrance:** the curtains open from the centre over about 2.8 seconds, alongside the title's blur-in.
- **Canvas:** fixed to the viewport, behind the hero's content, fading into Lab Night at the bottom edge.
- **Phones:** the camera looks lower, so the curtains sit above the title in the room the hero already leaves there.

### Scroll

| What | Movement |
|---|---|
| Camera | Tilts up and moves forward until the curtains hang overhead |
| Colour | Moves from the first palette row to the second |
| Fast scrolling | The curtains wave more, then settle |
| Title | The two lines drift apart at different speeds and fade |
| Lead and buttons | Follow the title and fade last |
| Demo | Starts tilted back and slightly smaller, and stands up straight as it rises |
| Experience | The sky has faded out by the time it reaches the reading area |

The sky follows a spring of the scroll position. Text and demo follow the raw position, so they never lag behind the page.

### Behaviour to keep

- `LiveBackdrop` keeps its rules: it pauses in a hidden tab, lowers the resolution on slow devices, and holds a still frame when even that is too slow. Because the canvas is now fixed, "off screen" becomes "scrolled past the fade-out".
- **Reduced motion:** a still sky, no scroll movement, and the demo upright from the start.
- **No hardware WebGL:** the glow and grid, as today. Title and demo still move.
- **First paint:** the demo's tilt is in place before it fades in, so nothing jumps after hydration. Loading halfway down the page (a restored scroll or `#experience`) shows the right state at once.

## Problems the mockup showed

- **The profile links fail contrast on wide screens.** Measured the way `tests/hero-contrast.spec.ts` does it, over eight samples: LinkedIn reaches 0.137 and GitHub 0.114 at 1440px, and the limit is 0.094. The quiet patch behind them has to get stronger. Title and lead pass at 1440, 768 and 390 (0.075 at most).
- **The tilt shrinks the demo's text.** The demo starts at 86% on wide screens and 94% on phones. The existing 10px test does not see this, because it ignores outer transforms. The demo must be at full size once it is in reading position.
- Not tested on a real phone. The 60 fps readings come from an Apple M5.

## Files

- New `src/components/blocks/aurora/` (component, renderer, shader), and a small hook for the title and demo movement.
- `hero-section-1.tsx`: `Aurora` in place of `BlackHole`.
- `LiveBackdrop.tsx`: accept scroll values and the new "off screen" rule without changing the orbit.
- `index.css`: canvas position, links patch, comments.
- Delete `src/components/blocks/black-hole/`.
- `package.json`: add `motion`.
- `DESIGN.md`: the Calm Surface Rule says backdrops never react to scroll. It should allow the aurora to react to scroll, still never to the pointer. Also update the Elevation, Hero and reduced-motion notes.

## Done when

- The hero contrast test passes at 1440, 768 and 390, sampled at several moments, since the curtains move.
- The backdrop test covers the aurora in dark mode and the orbit in light mode, with no console errors.
- New tests: scrolling moves the title and straightens the demo; with reduced motion neither moves.
- The rest of the suite passes, including accessibility and text at 200%.
- The compressed JavaScript grows by 15 KB or less.
- Cesar has tried it on his phone.

## Left to the builder

- Exact spring values, distances and fade points; start from the mockup's.
- The number of shader layers on phones.
- How `LiveBackdrop` receives the scroll values.

## Changes made during the build

- **Canvas:** sticky inside the hero instead of fixed to the viewport. It looks the same, but a fixed one would cover the Work section on tall screens.
- **Fade-out:** starts halfway to Experience instead of at 65%, because Experience's lead fell under AA while the sky was still fading.
- **Contrast beyond the title:** the sky also passes behind the nav bar, the demo's tabs and its caption. The nav bar went from 78% to 86% opaque and the tab bar from 80% to 90%, in both themes. The caption got a patch and a lighter grey.
- **Profile links:** they failed in the mockup because it used a weaker patch than the site. The new one is blurred, so it doesn't read as a dark pill.
- **Phones:** they keep all 52 layers and draw fewer pixels. With 36 layers the sky showed fine diagonal lines.
- **Demo cursor:** it now measures from layout, since the tilt threw it off by up to 200px.

## Extended to the whole page (2026-12-23)

After trying it on his phone, Cesar asked for the aurora behind the whole page: it went black below the hero. This replaces the fade-out by Experience and the "sections after the hero do not change" non-goal, in dark mode only.

- **Canvas:** fixed to the viewport, `100lvh` tall, behind all content. The hero lost its `isolation` so the canvas can sit under the later sections.
- **Light:** past the hero the sky drops to a page level that dims the brightest light most. A diffuse teal and indigo glow fills the dark gap between curtains that Work fell into.
- **Camera:** comes about halfway back between Experience and the footer.
- **Text on the sky:** Experience's lead, the note under Projects and the footer's place went from muted to ink-2, in both themes. The chips in Skills got a paper fill.
- **Battery:** half the frames are drawn past the hero.
- **Reduced motion, slow devices, no WebGL:** a fixed, still CSS glow behind the page.

## Reference

Mockup: `.superpowers/brainstorm/aurora/` (local, not committed). Open `hero-aurora.html`; `Aurora.tsx` and `shader.ts` hold the values.
