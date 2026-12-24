import React from "react";
import { placeOnText } from "./place";
import type { BackdropRenderer } from "./types";

const REDUCED = "(prefers-reduced-motion: reduce)";
// 8 s in, both backdrops are already spread out; reduced motion stays on that frame.
const START_TIME = 8;

/**
 * A live backdrop. It runs only while it is on screen, the tab is visible and motion is allowed;
 * otherwise it holds its last frame. `onReady(false)` means the renderer couldn't
 * start, so the hero keeps its glow + grid.
 */
export function LiveBackdrop({
  create,
  className,
  onReady,
}: {
  /** Builds the renderer for this canvas, or null when it can't run here. */
  create: (canvas: HTMLCanvasElement) => BackdropRenderer | null;
  className: string;
  onReady: (ok: boolean) => void;
}) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const readyRef = React.useRef(onReady);
  React.useEffect(() => {
    readyRef.current = onReady;
  }, [onReady]);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    const renderer = canvas && create(canvas);
    if (!canvas || !renderer) {
      readyRef.current(false);
      return;
    }

    const reduce = window.matchMedia(REDUCED);
    // Kept here, not read per frame: Chromium drops the change event if `matches` was already read.
    let reduced = reduce.matches;
    let inView = true;
    let hidden = document.hidden;
    let frame = 0;
    let last = 0;
    let time = START_TIME;
    let skipped = false;
    let disposed = false;
    // Set when even the lowest resolution can't animate smoothly: hold a still frame instead.
    let tooSlow = false;
    // Judge the device on time, not frame count, so a very slow one is caught within seconds.
    const perf = { warmup: 0.5, frames: 0, total: 0, done: false };

    const isStill = () => reduced || tooSlow;
    const draw = () => {
      const still = isStill();
      canvas.toggleAttribute("data-still", still);
      renderer.draw(time, still);
    };

    const tick = (now: number) => {
      const delta = Math.max(0, (now - last) / 1000);
      last = now;
      time += Math.min(delta, 0.1);
      // Saves battery on a long read; not while the device is still being judged below.
      skipped = perf.done && !skipped && !!renderer.calm?.();
      if (!skipped) draw();

      if (!perf.done) {
        if (perf.warmup > 0) {
          perf.warmup -= delta; // shader compile and first frames
        } else {
          perf.total += delta;
          perf.frames += 1;
        }
        if (perf.total >= 1) {
          const average = perf.total / perf.frames;
          if (average <= 1 / 40) {
            perf.done = true;
          } else if (renderer.lowerResolution()) {
            Object.assign(perf, { warmup: 0.2, frames: 0, total: 0 });
          } else {
            perf.done = true;
            // A 30 fps cap (low-power mode) is fine at the lowest resolution; under 15 fps is not.
            if (average > 1 / 15) {
              tooSlow = true;
              frame = 0;
              draw();
              return;
            }
          }
        }
      }
      frame = requestAnimationFrame(tick);
    };

    const sync = () => {
      const run = inView && !hidden && !isStill();
      if (run && !frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      } else if (!run && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    };

    const layout = () => {
      renderer.resize();
      const f = placeOnText(canvas);
      if (f) renderer.frame(f);
    };

    // First frame now, so the fade-in never shows an empty canvas.
    layout();
    draw();
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!disposed) readyRef.current(true);
      }),
    );
    sync();

    const io =
      "IntersectionObserver" in window
        ? new IntersectionObserver(([entry]) => {
            inView = entry.isIntersecting;
            sync();
          })
        : null;
    io?.observe(canvas);

    const ro =
      "ResizeObserver" in window
        ? new ResizeObserver(() => {
            layout();
            if (!frame) draw();
          })
        : null;
    ro?.observe(canvas);
    // Re-measure once the web fonts arrive: the title's width changes.
    const relayout = () => {
      if (disposed) return;
      layout();
      if (!frame) draw();
    };
    document.fonts?.ready.then(relayout);

    const onVisibility = () => {
      hidden = document.hidden;
      sync();
    };
    const onReduceChange = () => {
      reduced = reduce.matches;
      sync();
      if (!frame) draw();
    };
    const onContextLost = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      readyRef.current(false);
    };
    document.addEventListener("visibilitychange", onVisibility);
    reduce.addEventListener("change", onReduceChange);
    canvas.addEventListener("webglcontextlost", onContextLost);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      io?.disconnect();
      ro?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      reduce.removeEventListener("change", onReduceChange);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      renderer.dispose();
    };
    // The renderer is chosen once per mount; a theme change mounts a different backdrop.
  }, []);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
