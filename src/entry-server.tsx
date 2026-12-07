import { StrictMode } from "react";
import { renderToString } from "react-dom/server";
import App from "./App";

// Build-time only: scripts/prerender.mjs writes this HTML into dist/index.html so text paints before JS runs.
export function render() {
  return renderToString(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
