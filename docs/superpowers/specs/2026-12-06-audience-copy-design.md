# Audience copy: show the work, not only the CV

Small change. Agreed with Cesar on 2026-12-06.

## Intent

The site should let anyone see Cesar's work: teammates, other QA engineers and people who
don't know him, not only recruiters. In his words, the goal is "que vean mi trabajo". The
"Remote for US teams" framing goes, and the CV becomes one resource among others.

## Goals

- No mention of remote work, US teams or Pacific Time anywhere on the page or in its metadata.
- The hero's main action leads to the work.
- Recruiters still reach the CV in one click from the hero.

## Non-goals

- No new sections, no rewrite of Experience, Work or Projects.
- The hero title and lead stay as they are.

## Anti-goals

- Copy that reads like a job ad or a sales pitch ("open to", "available for", "hire me").
- Dropping the CV from the hero (recruiters are still an audience).

## Approaches

The buttons were the only real choice:

- **A. "See my work" + "Download CV (PDF)"** (chosen): the work comes first, the CV stays one
  click away, email stays in the menu and in Contact.
- B. "See my work" + "Email me": least recruiter-like, but the CV leaves the hero.
- C. Keep "Download CV" + "Email me" with new copy: the page still reads as "hire me".

Everything else is plain copy edits, so there is one way to build it.

## Changes

1. **Hero badge:** removed, with nothing in its place. The hero starts with the title.
2. **Hero buttons:** primary "See my work" with a down arrow, linking to `#work`; "Download CV
   (PDF)" becomes the quiet button. "Email me" leaves the hero (still in the menu and Contact).
3. **Contact block:** heading "Open to remote US teams" becomes "Get in touch". The lead becomes
   "Based in Tijuana, Mexico. Write about a project, a testing question or anything on this
   page." *(My call: wording, and dropping "B.Eng. in Computer Engineering", which is in the CV.)*
4. **Metadata** (`index.html` description, og and twitter): drop "Open to remote US teams."
5. **Mobile black hole:** with the badge gone the title moves up; retune the extra hero padding
   on phones so the hole still sits whole above the title.
6. **Docs:** PRODUCT.md Users becomes teammates, QA peers, people outside his company and
   recruiters, with no remote/US framing. DESIGN.md: no label on the page (Plain Head Rule),
   primary button is "See my work", hero description updated (no badge; on phones the black
   hole sits above the title).
7. **Tests:** add a check that the hero links "See my work" to `#work` and that no
   "remote"/"US teams" copy is left; existing CV and email tests keep passing.

## Left to the builder

- The "See my work" target is `#work` (case studies, then Projects right after). *(My call.)*
- Exact padding value for the phone hero, tuned by eye at 375×812.
