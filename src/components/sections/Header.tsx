import { useCallback, useEffect, useRef, useState } from "react";
import { sectionIds } from "@/content";
import { setLang, useLang, useText, type Lang } from "@/lang";
import "./header.css";

const LANGS: { id: Lang; name: string }[] = [
  { id: "en", name: "English" },
  { id: "es", name: "Español" },
];

/** The section on screen: the last one whose top has passed the middle of the window. */
function useCurrentSection() {
  const [current, setCurrent] = useState(-1);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const passed = sectionIds.filter(
        (id) => document.getElementById(id)!.getBoundingClientRect().top < innerHeight / 2,
      );
      setCurrent(passed.length - 1);
    };
    const queue = () => {
      frame ||= requestAnimationFrame(update);
    };
    update();
    addEventListener("scroll", queue, { passive: true });
    addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", queue);
      removeEventListener("resize", queue);
    };
  }, []);
  return current;
}

export function Header() {
  const t = useText();
  const lang = useLang();
  const current = useCurrentSection();
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const burger = useRef<HTMLButtonElement>(null);
  const links = useRef<HTMLUListElement>(null);
  const spot = useRef<HTMLSpanElement>(null);

  // The lit pill slides to the current link. Measured, because the words change with the language.
  useEffect(() => {
    const place = () => {
      const link = links.current!.querySelector<HTMLElement>("[aria-current]");
      spot.current!.style.opacity = link ? "1" : "0";
      if (!link) return;
      spot.current!.style.width = `${link.offsetWidth}px`;
      spot.current!.style.transform = `translateX(${link.offsetLeft}px)`;
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(links.current!);
    return () => observer.disconnect();
  }, [current, lang]);

  const close = useCallback((restoreFocus: boolean) => {
    setOpen(false);
    if (restoreFocus) burger.current?.focus({ preventScroll: true });
  }, []);

  // While the menu covers the page: the page is inert and still, Escape closes, and Tab stays in the header.
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const main = document.getElementById("main-content")!;
    main.inert = true;
    root.style.overflow = "hidden"; // on <html>: an overflow-hidden body would unstick the sheets

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") return close(true);
      if (event.key !== "Tab") return;
      const stops = [...header.current!.querySelectorAll<HTMLElement>("a[href], button")].filter(
        (el) => el.offsetWidth > 0,
      );
      const edge = event.shiftKey ? stops[0] : stops[stops.length - 1];
      if (document.activeElement !== edge) return;
      event.preventDefault();
      (event.shiftKey ? stops[stops.length - 1] : stops[0]).focus();
    };
    // Wider than this the menu and its button are gone, so the page must not stay locked.
    const wide = matchMedia("(min-width: 860px)");
    const onWide = () => wide.matches && close(false);
    addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      main.inert = false;
      root.style.overflow = "";
      removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
    };
  }, [open, close]);

  return (
    <header ref={header} data-open={open || undefined}>
      <div className="nav pill">
        <a className="nav__name" href="#top" aria-label={t.nav.top} onClick={() => close(false)}>
          Cesar Garcia
        </a>
        <nav aria-label={t.nav.label}>
          <span ref={spot} className="nav__spot" />
          <ul className="nav__links" ref={links}>
            {sectionIds.map((id, i) => (
              <li key={id}>
                <a href={`#${id}`} aria-current={i === current ? "location" : undefined}>
                  {t.nav.sections[id]}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="nav__end">
          <div className="nav__langs" role="group" aria-label={t.nav.language}>
            {LANGS.map(({ id, name }) => (
              <button key={id} type="button" lang={id} aria-pressed={id === lang} onClick={() => setLang(id)}>
                {id.toUpperCase()}
                <span className="visually-hidden"> {name}</span>
              </button>
            ))}
          </div>
          <button
            ref={burger}
            type="button"
            className="nav__burger"
            aria-expanded={open}
            aria-controls="menu"
            aria-label={open ? t.nav.close : t.nav.open}
            onClick={() => setOpen(!open)}
          >
            <span />
            <span />
          </button>
        </div>
      </div>
      {/* Always mounted so closing can animate; inert while closed. */}
      <nav id="menu" className="menu" aria-label={t.nav.menu} inert={!open}>
        <ul>
          {sectionIds.map((id, i) => (
            <li key={id} style={{ "--i": i } as React.CSSProperties}>
              <a href={`#${id}`} aria-current={i === current ? "location" : undefined} onClick={() => close(false)}>
                {t.nav.sections[id]}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
