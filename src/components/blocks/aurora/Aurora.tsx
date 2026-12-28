import { LiveBackdrop } from "../backdrop/LiveBackdrop";
import { createAurora } from "./renderer";

/** Northern lights behind the whole page, following the scroll. `onReady(false)` means no hardware WebGL. */
export function Aurora({ onReady }: { onReady: (ok: boolean) => void }) {
  return <LiveBackdrop create={createAurora} className="sky__canvas" onReady={onReady} />;
}
