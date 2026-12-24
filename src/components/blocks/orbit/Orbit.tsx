import { LiveBackdrop } from "../backdrop/LiveBackdrop";
import { createOrbit } from "./renderer";

/** Light mode's hero backdrop: a turning disk of indigo particles. Canvas 2D, no GPU needed. */
export function Orbit({ onReady }: { onReady: (ok: boolean) => void }) {
  return <LiveBackdrop create={createOrbit} className="hero__sky hero__sky--orbit" onReady={onReady} />;
}
