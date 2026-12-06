import type { Frame } from "./types";

// Centre the backdrop on the title + lead. On wide screens it wraps the title; on narrow ones
// the text fills the width, so the backdrop does too. Each backdrop also keeps quiet behind the
// text box, so whatever part of it still crosses the text stays out of the way.
export function placeOnText(canvas: HTMLCanvasElement): Frame | null {
  const title = document.querySelector(".hero__title")?.getBoundingClientRect();
  const lede = document.querySelector(".hero__lede")?.getBoundingClientRect();
  if (!title || !lede) return null;
  const box = canvas.getBoundingClientRect();
  const left = Math.min(title.left, lede.left);
  const right = Math.max(title.right, lede.right);
  const x = (left + right) / 2 - box.left;
  const y = (title.top + lede.bottom) / 2 - box.top;
  return {
    x,
    y,
    r: box.width < 768 ? box.width * 0.47 : (right - left) * 0.37,
    text: { x, y, w: right - left, h: lede.bottom - title.top },
  };
}
