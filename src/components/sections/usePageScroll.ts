import { useCallback, useEffect, useLayoutEffect, useState } from "react";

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
const OPEN_AT = 1.1;
const DEMO_AT = 1.45;

/**
 * Drives what follows the scroll: the laptop that opens until the demo fills the window, and the
 * sheets that slide over each other. Reads and writes the DOM directly, once per frame.
 */
export function usePageScroll(motion: boolean) {
  const [demoCovered, setDemoCovered] = useState(false);

  const openDemo = useCallback(
    (event: React.MouseEvent) => {
      if (!motion) return; // the plain link works there
      event.preventDefault();
      const demo = document.getElementById("demo")!;
      const arrive = () => demo.focus({ preventScroll: true });
      if ("onscrollend" in window) addEventListener("scrollend", arrive, { once: true });
      else setTimeout(arrive, 1000);
      scrollTo({ top: innerHeight * DEMO_AT, behavior: "smooth" });
    },
    [motion],
  );

  // Before paint, so the laptop never shows at its CSS size first.
  useIsomorphicLayoutEffect(() => {
    // index.html already set it; this follows a change made during the visit.
    document.documentElement.classList.toggle("motion", motion);
    if (!motion) return;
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
    let box = { width: 0, height: 0, scale: 0.5, centre: 0, span: 1 };

    const measure = () => {
      const width = stage.offsetWidth;
      const height = stage.offsetHeight;
      const narrow = width < NARROW;
      const wide = width / height > 1.75;
      const scale = narrow ? clamp((height - 430) / height, 0.3, 0.42) : wide ? 0.46 : Math.min(0.5, NARROW / width);
      const centre = narrow
        ? Math.min(height * 0.515, height - 222 - (height * scale) / 2)
        : height * (wide ? 0.62 : 0.575);
      // Never wider than 16:10. In a wide window the screen widens as it opens.
      box = { width, height, scale, centre, span: Math.min(1, (1.6 * height) / width) };
      laptop.style.setProperty("--w", `${width * box.span * scale}px`);
      laptop.style.setProperty("--h", `${height * scale}px`);
      laptop.style.setProperty("--cy", `${centre}px`);
      laptop.style.transformOrigin = `50% ${(height * scale) / 2}px`;

      // The demo takes all the room under the navbar. It is laid out at up to 1100px and zoomed past that.
      const ratio = width > 960 ? 1100 / 620 : width > 640 ? 760 / 560 : 360 / 544; // --cp-ratio in demo.css
      const room = height - (narrow ? 208 : height < 640 ? 164 : 210); // navbar, tabs and note
      const zoom = narrow ? 1 : clamp(Math.min((height - 112) / 724, (width - 96) / 1100), 1, 1.5);
      const demoWidth = zoom > 1 ? 1100 : Math.min(width - (narrow ? 24 : 96), room * ratio);
      demo.style.width = `${demoWidth}px`;
      demo.style.zoom = String(zoom);
      demo.style.top = narrow ? `${76 + Math.max(0, (room - demoWidth / ratio) / 2)}px` : "";

      // A sheet taller than the window sticks by its bottom edge, so all of it can be read.
      for (const sheet of sheets) sheet.style.top = `${Math.min(0, innerHeight - sheet.offsetHeight)}px`;
      draw();
    };

    const drawDesk = () => {
      const open = smooth(scrollY / innerHeight / OPEN_AT);
      const scale = box.scale ** (1 - open);
      const drop = box.centre - box.height / 2;
      if (box.span < 1) {
        laptop.style.setProperty("--w", `${box.width * mix(box.span, 1, smooth(open * 1.25)) * box.scale}px`);
      }
      laptop.style.transform = open ? `translateY(${-drop * open}px) scale(${scale / box.scale})` : "";
      laptop.style.visibility = open > 0.99 ? "hidden" : "";
      screen.style.opacity = String(1 - smooth((open - 0.4) / 0.4));

      const side = (1 - mix(box.span, 1, smooth(open * 1.25))) * 50;
      const corner = (1 - open) * (box.width < NARROW ? 50 : 10);
      show.style.transform = open < 1 ? `translateY(${drop * (1 - open)}px) scale(${scale})` : "none";
      show.style.clipPath = open < 1 ? `inset(0 ${side}% round ${corner}px)` : "";
      // Tiny on the laptop, the demo is only a picture. The keyboard can still reach it: see onFocus.
      show.style.pointerEvents = open < 0.97 ? "none" : "";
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

    // What a sheet covers is cut away, so its glass shows the sky and never the text underneath.
    const cut = (layer: HTMLElement, next: HTMLElement) => {
      const { top, width } = layer.getBoundingClientRect();
      const cover = next.getBoundingClientRect().top;
      const r = parseFloat(getComputedStyle(next).borderTopLeftRadius);
      if (cover >= innerHeight) {
        layer.style.clipPath = "";
      } else if (cover <= -r) {
        layer.style.clipPath = "inset(0 0 100%)";
      } else {
        const y = cover - top;
        layer.style.clipPath = `path("M0 -200H${width}V${y + r}A${r} ${r} 0 0 0 ${width - r} ${y}H${r}A${r} ${r} 0 0 0 0 ${y + r}Z")`;
      }
    };

    const draw = () => {
      if (scrollY < innerHeight * 4) drawDesk();
      // Headings fade before they slide under the navbar.
      for (const head of heads) head.style.opacity = String(clamp((head.getBoundingClientRect().top - 28) / 44));
      [stage, ...sheets.slice(0, -1)].forEach((layer, i) => cut(layer, sheets[i]));
      setDemoCovered(sheets[0].getBoundingClientRect().top <= innerHeight * 0.3);
    };

    // The browser takes a covered or shrunken element for visible, so bring it into view by hand.
    const onFocus = ({ target }: FocusEvent) => {
      const el = target as HTMLElement;
      if (!el.matches(":focus-visible")) return;
      if (show.contains(el)) {
        const covered = sheets[0].getBoundingClientRect().top < el.getBoundingClientRect().bottom;
        if (scrollY < innerHeight * OPEN_AT || covered) scrollTo({ top: innerHeight * DEMO_AT, behavior: "instant" });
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
      const start = sheet.previousElementSibling!.getBoundingClientRect().top + scrollY;
      const inside = place.top - sheet.getBoundingClientRect().top - innerHeight * 0.4;
      const top = start + clamp(inside, 0, sheet.offsetHeight - innerHeight);
      scrollTo({ top, behavior: "instant" });
    };

    let frame = 0;
    const onScroll = () => {
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        draw();
      });
    };

    measure();
    // Sheets change height with the language, the fonts and the window.
    const sizes = new ResizeObserver(measure);
    [stage, ...sheets].forEach((el) => sizes.observe(el));
    addEventListener("resize", measure);
    addEventListener("scroll", onScroll, { passive: true });
    main.addEventListener("focusin", onFocus);
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      removeEventListener("resize", measure);
      removeEventListener("scroll", onScroll);
      main.removeEventListener("focusin", onFocus);
      for (const el of touched) el.removeAttribute("style");
      setDemoCovered(false);
    };
  }, [motion]);

  return { demoCovered, openDemo };
}
