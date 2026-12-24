import { LiveBackdrop } from "../backdrop/LiveBackdrop";
import { createAurora } from "./renderer";

/** Dark mode's backdrop: northern lights behind the whole page, following the scroll. `onReady(false)` means no hardware WebGL. */
export function Aurora({ onReady }: { onReady: (ok: boolean) => void }) {
  return <LiveBackdrop create={createAurora} className="hero__sky hero__sky--aurora" onReady={onReady} />;
}
