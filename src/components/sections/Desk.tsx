import { CheckpointDemo } from "@/components/demo/CheckpointDemo";
import { useText } from "@/lang";
import { Icon } from "./icons";
import "./desk.css";

const NAME = "Cesar Garcia";

/** The name with a laptop in front of it. Scrolling opens the laptop until its screen, the Checkpoint demo, fills the window. */
export function Desk({ demoCovered, onOpen }: { demoCovered: boolean; onOpen: (event: React.MouseEvent) => void }) {
  const { hero } = useText();
  let letter = 0;
  return (
    <section className="desk" id="top" aria-labelledby="name">
      <div className="fold__track">
        <div className="stage">
          <div className="hero">
            <h1 id="name" className="name">
              <span className="visually-hidden">{NAME}</span>
              <span aria-hidden="true">
                {NAME.split(" ").map((word, i) => (
                  <span key={word}>
                    {i > 0 && " "}
                    <span className="name__word">
                      {[...word].map((char, j) => (
                        <span key={j} style={{ "--i": letter++ } as React.CSSProperties}>
                          {char}
                        </span>
                      ))}
                    </span>
                  </span>
                ))}
              </span>
            </h1>
            <div className="laptop" aria-hidden="true">
              <div className="laptop__lid">
                <div className="laptop__screen">
                  {/* Only seen when the page lies flat (reduced motion, short windows), where the demo sits below instead
                      of on the screen. Stills of the demo; the first is for the upright phone, same query as desk.css. */}
                  <picture>
                    <source media="(max-width: 859px) and (orientation: portrait), (max-width: 859px) and (min-height: 560px)" srcSet="/projects/checkpoint-phone.webp" width={540} height={1080} />
                    <img src="/projects/checkpoint.webp" alt="" width={1440} height={900} loading="lazy" />
                  </picture>
                </div>
              </div>
              <div className="laptop__deck" />
              <div className="laptop__lip" />
            </div>
            <p className="intro">
              <strong>{hero.promise}</strong> {hero.role}
            </p>
            <a className="btn open-demo" href="#demo" onClick={onOpen}>
              {hero.cta}
              <span className="btn__dot">
                <Icon name="down" />
              </span>
            </a>
          </div>
          <div className="show">
            <div className="show__wall" />
            <div className="demo" id="demo" tabIndex={-1}>
              <CheckpointDemo note={hero.demoNote} covered={demoCovered} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
