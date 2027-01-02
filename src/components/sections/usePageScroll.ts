import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { isMotion } from "@/useMotion";

const clamp = (x: number, low = 0, high = 1) => Math.min(high, Math.max(low, x));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (x: number) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};

// useLayoutEffect warns while prerendering, where effects never run anyway.
const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Below this the laptop is a phone. The same width as in the CSS. */
const NARROW = 860;
/** The laptop is open this many screens down, and the demo stays until the first sheet covers it. */
const OPEN_AT = 0.8;
const DEMO_AT = 1;
/** How fast the laptop catches up with the scroll, in ms. It irons out the steps of a mouse wheel. */
const FOLLOW = 70;

/** Turning an iPad gives the page another width and another length: go back to the same section, as far into it. */
function useKeepPlace() {
  useEffect(() => {
    const root = document.documentElement;
    const main = document.getElementById("main-content")!;
    const stage = main.querySelector<HTMLElement>(".stage")!;
    const demo = document.getElementById("demo")!;
    // Told by the screen, and once: a turn changes the window's short side, as the browser's bars take more of the
    // height sideways, and a point that counts one way up but not the other moves the page.
    const phone = Math.min(window.screen.width, window.screen.height) < 600;
    // The demo starts where the laptop is open or, on a flat page, where it takes half the window.
    const demoStart = () =>
      root.classList.contains("motion") ? stage.offsetHeight * OPEN_AT : demo.getBoundingClientRect().top + scrollY - innerHeight / 2;
    // Where the hero, the demo and each section start, and where the page ends.
    const edges = () => {
      const start = demoStart();
      const marks = [...main.querySelectorAll(".anchor")].map((mark) => mark.getBoundingClientRect().top + scrollY);
      // On a phone, also where Projects comes into view, so a turn covers as much of the demo as before. A tablet keeps
      // the places it had.
      const enters = phone ? Math.max(start, marks[0] - innerHeight) : start;
      return [0, start, enters, ...marks, root.scrollHeight];
    };
    let place = { width: 0, index: 0, done: 0 };
    let turning = 0;

    const save = () => {
      // A scroll can arrive with the new layout before the resize does: keep what the old width saw.
      if (turning || (place.width && root.clientWidth !== place.width)) return;
      const at = edges();
      let index = at.length - 2;
      while (index && at[index] > scrollY + 1) index--;
      place = { width: root.clientWidth, index, done: (scrollY - at[index]) / (at[index + 1] - at[index]) };
    };

    // By width only: a phone's address bar changes the height in the middle of a scroll.
    const restore = () => {
      if (turning || root.clientWidth === place.width) return;
      // Two frames: the page first turns flat or back, and the sheets are measured again.
      turning = requestAnimationFrame(() => {
        turning = requestAnimationFrame(() => {
          turning = 0;
          const at = edges();
          const start = at[place.index];
          // Rounded: the browser cuts off the fraction, and turn after turn the page would creep.
          scrollTo({ top: Math.round(start + place.done * (at[place.index + 1] - start)), behavior: "instant" });
          place.width = root.clientWidth;
        });
      });
    };

    // The language and the fonts change the sections' length without a scroll.
    const sizes = new ResizeObserver(save);
    sizes.observe(main);
    addEventListener("scroll", save, { passive: true });
    addEventListener("resize", restore);
    return () => {
      cancelAnimationFrame(turning);
      sizes.disconnect();
      removeEventListener("scroll", save);
      removeEventListener("resize", restore);
    };
  }, []);
}

/**
 * Drives what follows the scroll: the laptop that opens until the demo fills the window, and the headings
 * that fade under the navbar. The sheets slide by themselves, in CSS. Per frame it writes only transform,
 * opacity and one clip, and reads the layout before it writes.
 */
export function usePageScroll(motion: boolean) {
  const [demoCovered, setDemoCovered] = useState(false);
  useKeepPlace();

  const openDemo = useCallback(
    (event: React.MouseEvent) => {
      if (!motion) return; // the plain link works there
      event.preventDefault();
      const demo = document.getElementById("demo")!;
      const arrive = () => demo.focus({ preventScroll: true });
      if ("onscrollend" in window) addEventListener("scrollend", arrive, { once: true });
      else setTimeout(arrive, 1000);
      scrollTo({ top: document.querySelector<HTMLElement>(".stage")!.offsetHeight * DEMO_AT, behavior: "smooth" });
    },
    [motion],
  );

  // Before paint, so the laptop never shows at its CSS size first.
  useIsomorphicLayoutEffect(() => {
    // index.html already set it; this follows a change made during the visit. Not from `motion`: while hydrating that
    // is the server's guess, and a flat page that turns tall for a moment sends a /#id link to the wrong place.
    const live = isMotion();
    document.documentElement.classList.toggle("motion", live);
    if (!live) return;
    const main = document.getElementById("main-content")!;
    const find = (selector: string) => main.querySelector<HTMLElement>(selector)!;
    const stage = find(".stage");
    const name = find(".name");
    const laptop = find(".laptop");
    const screen = find(".laptop__screen");
    const intro = find(".intro");
    const cta = find(".open-demo");
    const show = find(".show");
    const wall = find(".show__wall");
    const demo = find(".demo");
    const note = find(".cp-note");
    const sheets = [...main.querySelectorAll<HTMLElement>(".sheet")];
    const heads = [...main.querySelectorAll<HTMLElement>(".sheet > h2, .sheet__head")];
    const touched = [stage, name, laptop, screen, intro, cta, show, wall, demo, note, ...sheets, ...heads];

    // The stage's size, the closed laptop's scale and centre, and how much of the window's width it spans.
    // Its height is 100svh, which holds still while a phone's address bar hides. innerHeight doesn't.
    let box = { width: 0, height: 1, scale: 0.5, centre: 0, span: 1 };
    // How open the laptop is drawn, following the scroll. Null until the first frame, which doesn't animate.
    let drawn: number | null = null;

    const measure = () => {
      const width = stage.offsetWidth;
      const height = stage.offsetHeight;
      const narrow = width < NARROW;
      const wide = width / height > 1.75;
      const scale = narrow ? clamp((height - 444) / height, 0.3, 0.42) : wide ? 0.46 : Math.min(0.5, NARROW / width);
      const centre = narrow
        ? Math.min(height * 0.515, height - 236 - (height * scale) / 2)
        : height * (wide ? 0.62 : 0.575);
      // Never wider than 16:10. In a wide window the screen widens as it opens.
      box = { width, height, scale, centre, span: Math.min(1, (1.6 * height) / width) };
      laptop.style.setProperty("--w", `${width * box.span * scale}px`);
      laptop.style.setProperty("--h", `${height * scale}px`);
      laptop.style.setProperty("--cy", `${centre}px`);
      laptop.style.transformOrigin = `50% ${(height * scale) / 2}px`;

      // The demo takes all the room under the navbar. It is laid out at up to 1100px and zoomed past that.
      const ratio = width > 960 ? 1100 / 620 : width > 640 ? 760 / 560 : 360 / 544; // --cp-ratio in demo.css
      const room = height - (narrow ? (note.offsetHeight ? 208 : 156) : height < 640 ? 164 : 210); // navbar, tabs and note, when it shows
      const zoom = narrow ? 1 : clamp(Math.min((height - 112) / 724, (width - 96) / 1100), 1, 1.5);
      const demoWidth = zoom > 1 ? 1100 : Math.min(width - (narrow ? 24 : 96), room * ratio);
      demo.style.width = `${demoWidth}px`;
      demo.style.zoom = String(zoom);
      demo.style.top = narrow ? `${76 + Math.max(0, (room - demoWidth / ratio) / 2)}px` : "";

      // A sheet taller than the window sticks by its bottom edge, so all of it can be read.
      for (const sheet of sheets) sheet.style.top = `${Math.min(0, height - sheet.offsetHeight)}px`;
      drawn = null;
      draw();
    };

    const drawDesk = (at: number) => {
      const open = smooth(at);
      const scale = box.scale ** (1 - open);
      const drop = box.centre - box.height / 2;
      const widen = mix(box.span, 1, smooth(open * 1.25)) / box.span;
      const grow = scale / box.scale;
      laptop.style.transform = open ? `translateY(${-drop * open}px) scale(${grow * widen}, ${grow})` : "";
      laptop.style.visibility = open > 0.99 ? "hidden" : "";
      screen.style.opacity = String(1 - smooth((open - 0.4) / 0.4));

      const side = (1 - box.span * widen) * 50;
      const corner = (1 - open) * (box.width < NARROW ? 50 : 10);
      show.style.transform = open < 1 ? `translateY(${drop * (1 - open)}px) scale(${scale})` : "none";
      show.style.clipPath = open < 1 ? `inset(0 ${side}% round ${corner}px)` : "";
      // Tiny on the laptop, the demo is only a picture; from 0.85 of its size it looks open, and a phone turned upright
      // can land there. The keyboard can always reach it: see onFocus.
      show.style.pointerEvents = scale < 0.85 ? "none" : "";
      wall.style.opacity = String(1 - smooth((open - 0.45) / 0.5));
      note.style.opacity = String(smooth((open - 0.5) / 0.4));

      name.style.transform = `translateY(${open * -26}svh) scale(${1 + open * 0.3})`;
      name.style.opacity = String(1 - smooth(open / 0.55));
      for (const el of [intro, cta]) {
        const opacity = clamp(1 - open * 5);
        el.style.opacity = String(opacity);
        el.style.pointerEvents = opacity ? "" : "none";
      }
    };

    const seen = new Map<HTMLElement, number>();
    const draw = (now = performance.now()) => {
      // Every read first: a read after a write makes the browser lay the page out again.
      const tops = heads.map((head) => head.getBoundingClientRect().top);
      const covered = sheets[0].getBoundingClientRect().top <= box.height * 0.3;

      // Headings fade before they slide under the navbar.
      heads.forEach((head, i) => {
        const opacity = clamp((tops[i] - 28) / 44);
        if (seen.get(head) === opacity) return;
        seen.set(head, opacity);
        head.style.opacity = String(opacity);
      });
      setDemoCovered(covered);

      const target = clamp(scrollY / box.height / OPEN_AT);
      if (drawn === target) return;
      const elapsed = clamp(now - last, 0, 50);
      const next = drawn === null ? target : target + (drawn - target) * Math.exp(-elapsed / FOLLOW);
      drawn = Math.abs(next - target) < 0.0005 ? target : next;
      drawDesk(drawn);
      if (drawn !== target) queue();
    };

    let frame = 0;
    let last = 0;
    const queue = () => {
      if (frame) return;
      if (drawn === clamp(scrollY / box.height / OPEN_AT)) last = performance.now();
      frame = requestAnimationFrame((now) => {
        frame = 0;
        draw(now);
        last = now;
      });
    };

    // The browser takes a covered or shrunken element for visible, so bring it into view by hand.
    const onFocus = ({ target }: FocusEvent) => {
      const el = target as HTMLElement;
      if (!el.matches(":focus-visible")) return;
      if (show.contains(el)) {
        const covered = sheets[0].getBoundingClientRect().top < el.getBoundingClientRect().bottom;
        if (scrollY < box.height * OPEN_AT || covered) scrollTo({ top: box.height * DEMO_AT, behavior: "instant" });
        return;
      }
      if (stage.contains(el)) {
        if (scrollY > innerHeight * 0.1) scrollTo({ top: 0, behavior: "instant" });
        return;
      }
      const sheet = el.closest<HTMLElement>(".sheet");
      if (!sheet) return;
      const place = el.getBoundingClientRect();
      const next = sheets[sheets.indexOf(sheet) + 1];
      const floor = Math.min(innerHeight, next?.getBoundingClientRect().top ?? innerHeight);
      if (place.top > 76 && place.bottom < floor) return;
      // Where the sheet starts on the page, and the most it can scroll before the next one covers it.
      const start = sheet.closest(".fold")!.getBoundingClientRect().top + scrollY;
      const inside = place.top - sheet.getBoundingClientRect().top - innerHeight * 0.4;
      const top = start + clamp(inside, 0, sheet.offsetHeight - innerHeight);
      scrollTo({ top, behavior: "instant" });
    };

    measure();
    // Sheets change height with the language, the fonts and the window. Not on "resize": a phone sends
    // it halfway through a scroll, when its address bar hides, and nothing here has changed size.
    const sizes = new ResizeObserver(measure);
    [stage, ...sheets].forEach((el) => sizes.observe(el));
    addEventListener("scroll", queue, { passive: true });
    main.addEventListener("focusin", onFocus);
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      removeEventListener("scroll", queue);
      main.removeEventListener("focusin", onFocus);
      for (const el of touched) el.removeAttribute("style");
      setDemoCovered(false);
    };
  }, [motion]);

  return { demoCovered, openDemo };
}
