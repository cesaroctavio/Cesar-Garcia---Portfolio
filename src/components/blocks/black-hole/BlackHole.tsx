import { LiveBackdrop } from "../backdrop/LiveBackdrop";
import { placeOnText } from "../backdrop/place";
import type { Frame } from "../backdrop/types";
import { createRenderer } from "./renderer";

// Shadow radius on phones, as a share of the canvas width.
const NARROW_RADIUS = 0.24;
// Wide screens: the hole sits a little tighter than the frame placeOnText gives the light orbit.
const WIDE_SCALE = 0.82;

// Wide screens wrap the title in the ring. On phones the text fills the width, so a ring around
// it would sit wholly behind the scrim: the hole goes above the title instead, whole and in view,
// in the room the hero leaves for it (index.css), with a short scrim edge that stops at the title.
export function placeBlackHole(canvas: HTMLCanvasElement): Frame | null {
  const frame = placeOnText(canvas);
  const width = canvas.getBoundingClientRect().width;
  if (!frame) return null;
  if (width >= 768) return { ...frame, r: frame.r * WIDE_SCALE };
  const r = width * NARROW_RADIUS;
  const textTop = frame.text.y - frame.text.h / 2;
  return { ...frame, x: width / 2, y: textTop - r * 1.45, r, feather: 32 };
}

/** Dark mode's hero backdrop: a live black hole. `onReady(false)` means no hardware WebGL. */
export function BlackHole(props: {
  onReady: (ok: boolean) => void;
  place: (canvas: HTMLCanvasElement) => Frame | null;
}) {
  return <LiveBackdrop create={createRenderer} className="hero__sky" {...props} />;
}
