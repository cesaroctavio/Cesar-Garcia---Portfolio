import { scroll } from "motion";
import { useEffect, useRef } from "react";
import { publicSuite, STOREFRONTS } from "@/content";
import { useText } from "@/lang";
import { useMotion } from "@/useMotion";
import { Icon } from "./icons";
import "./qa.css";

const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

// One card per storefront. The first one is drawn last, so it ends up on top of the pile.
const cards = Array.from({ length: STOREFRONTS }, (_, i) => {
  const n = STOREFRONTS - 1 - i;
  const angle = n * 2.4;
  const reach = Math.sqrt((n + 0.6) / STOREFRONTS) * 0.39;
  return { n, x: Math.cos(angle) * reach, y: Math.sin(angle) * reach, lean: ((n * 47) % 40) - 20 };
});

/** Where a card sits: scattered at `progress` 0, squared up in the pile at 1. */
function place(i: number, progress: number, width: number, height: number) {
  const { x, y, lean } = cards[i];
  const gathered = smooth(progress * 1.5 - i * 0.03);
  const loose = 1 - gathered;
  const fromTop = STOREFRONTS - 1 - i;
  const tx = x * width * loose + gathered * fromTop * 1.2;
  const ty = y * height * loose + gathered * fromTop * 2.4;
  const turn = lean * loose + gathered * (((i * 7) % 5) - 2) * 0.9;
  return `translate(${tx}px, ${ty}px) rotate(${turn}deg) scale(${1 + gathered * 0.75})`;
}

export function Qa() {
  const { qa, newTab } = useText();
  const motion = useMotion();
  const pile = useRef<HTMLDivElement>(null);

  // Scrolling gathers the scattered storefronts into one suite.
  useEffect(() => {
    const target = pile.current!;
    const nodes = [...target.children] as HTMLElement[];
    const gather = (progress: number) => {
      const { offsetWidth, offsetHeight } = target;
      nodes.forEach((node, i) => (node.style.transform = place(i, progress, offsetWidth, offsetHeight)));
      target.toggleAttribute("data-gathered", progress > 0.72);
    };
    if (!motion) return gather(1);
    gather(0);
    return scroll((progress: number) => gather(progress), { target, offset: ["start 0.95", "start 0.45"] });
  }, [motion]);

  return (
    <section className="sheet qa" aria-labelledby="qa-title">
      <h2 id="qa-title">{qa.title}</h2>
      <div className="qa__grid">
        <div className="pile" ref={pile} role="img" aria-label={qa.pile} data-gathered="">
          {cards.map(({ n }, i) => (
            <div key={n} style={{ transform: place(i, 1, 0, 0) }}>
              {n > 0 ? (
                n + 1
              ) : (
                <>
                  <span className="pile__one">1</span>
                  <span className="pile__suite">{qa.suite}</span>
                </>
              )}
            </div>
          ))}
        </div>
        <div className="facts">
          {qa.facts.map((fact) => (
            <div key={fact.title}>
              <h3>{fact.title}</h3>
              <p>{fact.body}</p>
            </div>
          ))}
          <a className="btn btn--quiet" href={publicSuite} target="_blank" rel="noopener noreferrer">
            {qa.publicSuite}
            <span className="visually-hidden"> {newTab}</span>
            <span className="btn__dot">
              <Icon name="out" />
            </span>
          </a>
        </div>
      </div>
    </section>
  );
}
