// Runs after `vite build` and the SSR build: renders the page to HTML and writes it into
// dist/index.html, so the hero text paints before the JavaScript bundle loads.
import { readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const indexPath = `${root}dist/index.html`;
const serverDir = `${root}dist-ssr`;

const { render } = await import(`${serverDir}/entry-server.js`);
const template = await readFile(indexPath, "utf8");
const mount = '<div id="root"></div>';
if (!template.includes(mount)) throw new Error(`prerender: ${mount} not found in dist/index.html`);

await writeFile(indexPath, template.replace(mount, () => `<div id="root">${render()}</div>`));
await rm(serverDir, { recursive: true, force: true });
console.log("prerender: wrote dist/index.html");
