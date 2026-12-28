import { animate, scroll } from "motion";
import { useEffect, useRef } from "react";
import { useText } from "@/lang";
import { useMotion } from "@/useMotion";
import "./how.css";

// One small drawing per step: find the point, climb in steps, break the line.
const figures = [
  <>
    <path d="M8 45h54M138 45h54" />
    <circle cx="100" cy="45" r="37" />
    <circle className="figure__hot" cx="100" cy="45" r="9" />
  </>,
  <>
    <path d="M6 84h38V64h38V44h38V24h38V6h36" />
    <circle className="figure__hot" cx="176" cy="6" r="5" />
  </>,
  <>
    <path d="M6 45h62l10-26 12 58 10-40 8 18 7-10h16M150 45h44" />
    <path className="figure__hot" d="M133 30l12 12M145 30l-12 12" />
  </>,
];

export function How() {
  const { how } = useText();
  const motion = useMotion();
  const row = useRef<HTMLOListElement>(null);

  useEffect(() => {
    if (!motion) return;
    const target = row.current!;
    const cards = [...target.children] as HTMLElement[];
    const stops = cards.map((card, i) =>
      scroll(
        animate(
          card,
          { transform: [`translateY(${120 + i * 90}px) rotate(${4 - i * 3}deg)`, "translateY(0px) rotate(0deg)"] },
          { ease: "linear" },
        ),
        { target, offset: ["start 1", "start 0.5"] },
      ),
    );
    return () => {
      stops.forEach((stop) => stop());
      cards.forEach((card) => card.style.removeProperty("transform"));
    };
  }, [motion]);

  return (
    <section className="sheet how" aria-labelledby="how-title">
      <h2 id="how-title">{how.title}</h2>
      <ol className="how__row" ref={row}>
        {how.steps.map((step, i) => (
          <li key={i} className="tray">
            <div className="plate">
              <svg className="figure" viewBox="0 0 200 90" aria-hidden="true">
                {figures[i]}
              </svg>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
