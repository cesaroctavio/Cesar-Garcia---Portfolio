import React from "react";
import { mapValue, motionValue, scroll, styleEffect, transformValue } from "motion";
import { pageOffset } from "./backdrop/place";

const REDUCED = "(prefers-reduced-motion: reduce)";
// The title has left after this share of the viewport height; the demo stands upright once its
// top is this far below the top of the screen.
const LEAVE = 0.52;
const DOCK_TOP = 0.12;

/**
 * Scrolling moves the hero: the title's lines part and fade, the lead and buttons follow, and the
 * demo tips upright as it rises. Everything follows the raw scroll position, so it never lags
 * behind the page. The demo's first tilt is CSS (--tilt*, index.css), in place before this runs.
 */
export function useHeroScroll(heroRef: React.RefObject<HTMLElement | null>) {
  React.useEffect(() => {
    const hero = heroRef.current;
    const inner = hero?.querySelector<HTMLElement>(".hero__inner");
    const row = hero?.querySelector<HTMLElement>(".hero__row");
    const demo = hero?.querySelector<HTMLElement>(".hero__demo");
    const app = demo?.querySelector<HTMLElement>(".cp");
    const [first, second] = hero?.querySelectorAll<HTMLElement>(".hero__line") ?? [];
    if (!inner || !row || !demo || !app || !first || !second) return;

    const start = () => {
      const y = motionValue(window.scrollY);
      const leave = motionValue(0);
      const dock = motionValue(0);
      const tilt = motionValue({ deg: 0, scale: 1, y: 0 });
      let leaveAt = 1;
      let dockAt = 1;

      const update = () => {
        leave.set(y.get() / leaveAt);
        dock.set(Math.min(1, Math.max(0, y.get() / dockAt)));
      };
      const measure = () => {
        const height = document.documentElement.clientHeight;
        leaveAt = height * LEAVE;
        dockAt = Math.max(200, pageOffset(demo).top - height * DOCK_TOP);
        const css = getComputedStyle(demo);
        const read = (name: string) => parseFloat(css.getPropertyValue(name));
        tilt.set({ deg: read("--tilt"), scale: read("--tilt-scale"), y: read("--tilt-y") });
        update();
      };
      measure();

      const left = () => 1 - dock.get();
      const stops = [
        y.on("change", update),
        scroll((_progress: number, info: { y: { current: number } }) => y.set(info.y.current)),
        styleEffect(first, {
          y: mapValue(leave, [0, 1], [0, -110]),
          scale: mapValue(leave, [0, 1], [1, 0.94]),
          opacity: mapValue(leave, [0.3, 1], [1, 0]),
        }),
        styleEffect(second, {
          y: mapValue(leave, [0, 1], [0, -40]),
          scale: mapValue(leave, [0, 1], [1, 1.05]),
          opacity: mapValue(leave, [0.4, 1.1], [1, 0]),
        }),
        styleEffect(row, {
          y: mapValue(leave, [0, 1.2], [0, -30]),
          opacity: mapValue(leave, [0.7, 1.35], [1, 0]),
        }),
        styleEffect(app, {
          y: transformValue(() => tilt.get().y * left()),
          scale: transformValue(() => 1 - (1 - tilt.get().scale) * left()),
          rotateX: transformValue(() => tilt.get().deg * left()),
        }),
      ];

      const observer = new ResizeObserver(measure);
      observer.observe(inner);
      window.addEventListener("resize", measure);
      document.fonts?.ready.then(measure);

      return () => {
        observer.disconnect();
        window.removeEventListener("resize", measure);
        stops.forEach((stop) => stop());
      };
    };

    const reduce = window.matchMedia(REDUCED);
    let stop = reduce.matches ? null : start();
    const onReduceChange = () => {
      stop?.();
      stop = reduce.matches ? null : start();
    };
    reduce.addEventListener("change", onReduceChange);
    return () => {
      reduce.removeEventListener("change", onReduceChange);
      stop?.();
    };
  }, [heroRef]);
}
