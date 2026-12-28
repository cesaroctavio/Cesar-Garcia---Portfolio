import { Fragment, useEffect } from "react";
import { Contact } from "@/components/sections/Contact";
import { Desk } from "@/components/sections/Desk";
import { Header } from "@/components/sections/Header";
import { How } from "@/components/sections/How";
import { Projects } from "@/components/sections/Projects";
import { Qa } from "@/components/sections/Qa";
import { Sky } from "@/components/sections/Sky";
import { Tools } from "@/components/sections/Tools";
import { usePageScroll } from "@/components/sections/usePageScroll";
import { sectionIds } from "@/content";
import { useLang, useText } from "@/lang";
import { useMotion } from "@/useMotion";

const sections = { projects: Projects, qa: Qa, tools: Tools, how: How, contact: Contact };

export default function App() {
  const lang = useLang();
  const { meta, skip } = useText();
  const motion = useMotion();
  const { demoCovered, openDemo } = usePageScroll(motion);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = meta.title;
    document.querySelector('meta[name="description"]')?.setAttribute("content", meta.description);
  }, [lang, meta]);

  return (
    <>
      <a href="#main-content" className="skip">
        {skip}
      </a>
      <Sky />
      <Header />
      <main id="main-content" tabIndex={-1}>
        <Desk demoCovered={demoCovered} onOpen={openDemo} />
        {sectionIds.map((id) => {
          const Section = sections[id];
          return (
            <Fragment key={id}>
              {/* The sheets stick, so links point at a mark that stays where the section starts. */}
              <div id={id} className="anchor" />
              <div className="fold">
                <div className="fold__track">
                  <Section />
                </div>
              </div>
            </Fragment>
          );
        })}
      </main>
    </>
  );
}
