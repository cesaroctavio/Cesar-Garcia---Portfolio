import type { Frame } from "./types";

/** Where an element sits on the page as laid out: scroll-driven transforms don't move it. */
export function pageOffset(element: HTMLElement) {
  let left = 0;
  let top = 0;
  for (let el: HTMLElement | null = element; el; el = el.offsetParent as HTMLElement | null) {
    left += el.offsetLeft;
    top += el.offsetTop;
  }
  return { left, top };
}

// Centre the backdrop on the title + lead. On wide screens it wraps the title; on narrow ones
// the text fills the width, so the backdrop does too. Each backdrop also keeps quiet behind the
// text box, so whatever part of it still crosses the text stays out of the way.
export function placeOnText(canvas: HTMLCanvasElement): Frame | null {
  const title = document.querySelector<HTMLElement>(".hero__title");
  const lede = document.querySelector<HTMLElement>(".hero__lede");
  // Measured from the canvas's parent: a sticky canvas's own offset changes as it sticks.
  const parent = canvas.parentElement;
  if (!title || !lede || !parent) return null;
  const origin = pageOffset(parent);
  const a = pageOffset(title);
  const b = pageOffset(lede);
  const left = Math.min(a.left, b.left);
  const right = Math.max(a.left + title.offsetWidth, b.left + lede.offsetWidth);
  const bottom = b.top + lede.offsetHeight;
  const x = (left + right) / 2 - origin.left;
  const y = (a.top + bottom) / 2 - origin.top;
  const width = canvas.clientWidth;
  return {
    x,
    y,
    r: width < 768 ? width * 0.47 : (right - left) * 0.37,
    text: { x, y, w: right - left, h: bottom - a.top },
  };
}
