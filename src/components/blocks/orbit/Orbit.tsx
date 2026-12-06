import { LiveBackdrop } from "../backdrop/LiveBackdrop";
import type { Frame } from "../backdrop/types";
import { createOrbit } from "./renderer";

/** Light mode's hero backdrop: a turning disk of indigo particles. Canvas 2D, no GPU needed. */
export function Orbit(props: {
  onReady: (ok: boolean) => void;
  place: (canvas: HTMLCanvasElement) => Frame | null;
}) {
  return <LiveBackdrop create={createOrbit} className="hero__sky hero__sky--orbit" {...props} />;
}
