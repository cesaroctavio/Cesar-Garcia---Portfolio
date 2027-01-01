import { useEffect, useRef, useState } from "react";
import { tools } from "@/content";
import { useText } from "@/lang";
import { isMotion, useMotion } from "@/useMotion";
import { createOrbs } from "./orbs";
import { toolIcons } from "./toolIcons";
import "./tools.css";

const ALL = -1;

export function Tools() {
  const t = useText();
  const motion = useMotion();
  const [picked, setPicked] = useState(ALL);
  const field = useRef<HTMLUListElement>(null);
  const areas = useRef<HTMLDivElement>(null);
  const orbs = useRef<ReturnType<typeof createOrbs>>(null);

  const toggle = (area: number) => setPicked((now) => (now === area ? ALL : area));

  useEffect(() => {
    // isMotion too: while hydrating a flat page `motion` is still true, and the orbs would stretch the sheet
    // for a moment, long enough to send a /#contact link too far in WebKit.
    if (!motion || !isMotion()) return;
    orbs.current = createOrbs(field.current!, toggle);
    return () => {
      orbs.current?.dispose();
      orbs.current = null;
    };
  }, [motion]);

  useEffect(() => orbs.current?.pick(picked), [picked, motion]);

  // A click anywhere else, or Escape, lets the area go.
  useEffect(() => {
    if (picked === ALL) return;
    const onClick = (event: MouseEvent) => {
      if (!(event.target as Element).closest(".orb, .areas")) setPicked(ALL);
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setPicked(ALL);
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [picked]);

  // On a phone the row of areas scrolls: keep the chosen one in view without moving the page.
  useEffect(() => {
    const row = areas.current!;
    const button = row.children[picked + 1] as HTMLElement;
    row.scrollTo({ left: button.offsetLeft - (row.offsetWidth - button.offsetWidth) / 2, behavior: "smooth" });
  }, [picked]);

  return (
    <section className="sheet tools" aria-labelledby="tools-title">
      <div className="sheet__head">
        <h2 id="tools-title">{t.tools.title}</h2>
        <p>{motion ? t.tools.lead : t.tools.leadStill}</p>
      </div>
      <ul className="field" ref={field} data-picked={picked !== ALL || undefined}>
        {tools.flatMap((names, area) =>
          names.map((name) => (
            <li key={name} className="orb" data-area={area} data-lit={area === picked || undefined}>
              {toolIcons[name] && (
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d={toolIcons[name]} />
                </svg>
              )}
              {name}
            </li>
          )),
        )}
      </ul>
      <div className="areas pill" role="group" aria-label={t.tools.label} ref={areas}>
        <button type="button" aria-pressed={picked === ALL} onClick={() => setPicked(ALL)}>
          {t.tools.all}
        </button>
        {t.tools.areas.map((name, area) => (
          <button key={area} type="button" data-area={area} aria-pressed={area === picked} onClick={() => toggle(area)}>
            {name}
          </button>
        ))}
      </div>
    </section>
  );
}
