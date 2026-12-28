import { useState, useSyncExternalStore } from "react";
import { Aurora } from "@/components/blocks/aurora/Aurora";

const noSubscribe = () => () => {};

/** The live aurora behind the whole page, over a painted one that stays wherever WebGL can't run. */
export function Sky() {
  // No canvas in the prerendered HTML: it mounts once the page is hydrated.
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  const [ready, setReady] = useState<boolean | null>(null);
  return (
    <div className="sky" data-sky={ready === null ? "loading" : ready ? "on" : "off"} aria-hidden="true">
      {mounted && <Aurora onReady={setReady} />}
    </div>
  );
}
