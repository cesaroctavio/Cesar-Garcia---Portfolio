import { useEffect, useRef, useState } from "react";
import { contactEmail, cv, gitHub, linkedIn } from "@/content";
import { useText } from "@/lang";
import { Icon } from "./icons";
import "./contact.css";

function CopyEmail({ address }: { address: React.RefObject<HTMLElement | null> }) {
  const { contact } = useText();
  // `n` changes on every copy, so a repeated click restarts the timer.
  const [status, setStatus] = useState<{ state: "idle" | "copied" | "copyFailed"; n: number }>({ state: "idle", n: 0 });

  // Only the success message times out; a failure stays until the next click.
  useEffect(() => {
    if (status.state !== "copied") return;
    const timer = setTimeout(() => setStatus((s) => ({ ...s, state: "idle" })), 2500);
    return () => clearTimeout(timer);
  }, [status]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(contactEmail);
      setStatus((s) => ({ state: "copied", n: s.n + 1 }));
    } catch {
      setStatus((s) => ({ state: "copyFailed", n: s.n + 1 }));
      getSelection()?.selectAllChildren(address.current!);
    }
  };

  return (
    <>
      <button type="button" className="btn btn--quiet" onClick={copy}>
        {contact.copy}
        <span className="btn__dot">
          <Icon name="copy" />
        </span>
      </button>
      <p role="status" className="contact__status">
        {status.state !== "idle" && contact[status.state]}
      </p>
    </>
  );
}

export function Contact() {
  const { contact, newTab } = useText();
  const address = useRef<HTMLAnchorElement>(null);
  return (
    <section className="sheet contact" aria-labelledby="contact-title">
      <h2 id="contact-title">{contact.title}</h2>
      <div className="contact__mail">
        <a ref={address} href={`mailto:${contactEmail}`}>
          {contactEmail}
        </a>
        <CopyEmail address={address} />
      </div>
      <div className="contact__row">
        <p className="contact__lead">{contact.lead}</p>
        <div className="contact__links">
          {[
            { name: "LinkedIn", href: linkedIn, look: "btn" },
            { name: "GitHub", href: gitHub, look: "btn btn--quiet" },
          ].map(({ name, href, look }) => (
            <a key={name} className={look} href={href} target="_blank" rel="noopener noreferrer">
              {name}
              <span className="visually-hidden"> {newTab}</span>
              <span className="btn__dot">
                <Icon name="out" />
              </span>
            </a>
          ))}
        </div>
        <p className="contact__sign">
          <a href={cv} download>
            {contact.cv}
          </a>
          Cesar Garcia, Tijuana
        </p>
      </div>
    </section>
  );
}
