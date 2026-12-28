import { animate, scroll } from "motion";
import { useEffect, useRef } from "react";
import { projects } from "@/content";
import { useText } from "@/lang";
import { useMotion } from "@/useMotion";
import { Icon } from "./icons";
import "./projects.css";

const LEAN = [-2, 3, -3];

// The card leans toward the pointer and its edge lights up where the pointer is.
function follow(event: React.PointerEvent<HTMLElement>) {
  if (event.pointerType !== "mouse") return;
  const box = event.currentTarget.getBoundingClientRect();
  const x = (event.clientX - box.left) / box.width;
  const y = (event.clientY - box.top) / box.height;
  const { style } = event.currentTarget;
  style.setProperty("--mx", `${x * 100}%`);
  style.setProperty("--my", `${y * 100}%`);
  style.setProperty("--ry", `${(x - 0.5) * 7}deg`);
  style.setProperty("--rx", `${(0.5 - y) * 6}deg`);
}

function settle({ currentTarget: { style } }: React.PointerEvent<HTMLElement>) {
  style.setProperty("--rx", "0deg");
  style.setProperty("--ry", "0deg");
}

export function Projects() {
  const t = useText();
  const motion = useMotion();
  const mosaic = useRef<HTMLUListElement>(null);

  // The cards rise into place at their own pace as the section comes up.
  useEffect(() => {
    if (!motion) return;
    const target = mosaic.current!;
    const cards = [...target.children] as HTMLElement[];
    const stops = cards.map((card, i) =>
      scroll(
        animate(
          card,
          { transform: [`translateY(${90 + i * 80}px) rotate(${LEAN[i]}deg)`, "translateY(0px) rotate(0deg)"] },
          { ease: "linear" },
        ),
        { target, offset: ["start 1", "start 0.4"] },
      ),
    );
    return () => {
      stops.forEach((stop) => stop());
      cards.forEach((card) => card.style.removeProperty("transform"));
    };
  }, [motion]);

  return (
    <section className="sheet projects" aria-labelledby="projects-title">
      <div className="sheet__head">
        <h2 id="projects-title">{t.projects.title}</h2>
        <p>{t.projects.lead}</p>
      </div>
      <ul className="mosaic" ref={mosaic}>
        {projects.map(({ id, name, href, shot }) => {
          const item = t.projects.items[id];
          return (
            <li key={id}>
              <a href={href} target="_blank" rel="noopener noreferrer" onPointerMove={follow} onPointerLeave={settle}>
                <div className="tray">
                  <div className="plate">
                    <div className="mosaic__shot">
                      <img src={shot} alt={item.shot} width={1440} height={900} loading="lazy" decoding="async" />
                    </div>
                    <div className="mosaic__text">
                      <div>
                        <h3>{name}</h3>
                        <p>{item.what}</p>
                        <div className="mosaic__solved">
                          <p>{item.solved}</p>
                        </div>
                        <span className="visually-hidden">{t.newTab}</span>
                      </div>
                      <span className="mosaic__go">
                        <Icon name="out" />
                      </span>
                    </div>
                  </div>
                </div>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
