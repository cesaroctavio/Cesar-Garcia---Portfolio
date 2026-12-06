import { LiveBackdrop } from "../backdrop/LiveBackdrop";
import type { Frame } from "../backdrop/types";
import { createRenderer } from "./renderer";

/** Dark mode's hero backdrop: a live black hole. `onReady(false)` means no hardware WebGL. */
export function BlackHole(props: {
  onReady: (ok: boolean) => void;
  place: (canvas: HTMLCanvasElement) => Frame | null;
}) {
  return <LiveBackdrop create={createRenderer} className="hero__sky" {...props} />;
}
