import { expect, test, type Locator, type Page } from "@playwright/test";

// Headless Chromium draws WebGL in software unless it gets the GPU, and the page then keeps its painted sky.
test.use({ launchOptions: { args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] } });
test.skip(
  ({ browserName, isMobile }) => browserName !== "chromium" || isMobile,
  "one GPU-backed browser is enough; the tests set their own viewports",
);

const AA = 4.5;
const ids = ["projects", "qa", "tools", "how", "contact"];
// The words that sit straight on the sky or on the sections' glass. Cards and orbs have their own backing.
const HERO = [".name", ".intro strong", ".intro", ".nav__links a >> nth=2"];
const DEMO = ['.cp-tab:not([aria-selected="true"]) >> nth=0', '.cp-tab:not([aria-selected="true"]) >> nth=3', ".cp-note"];
const SECTIONS = [
  ...ids.map((id) => `#${id}-title`),
  ".projects .sheet__head p",
  ".facts p >> nth=0",
  ".facts p >> nth=2",
  ".tools .sheet__head p",
  ".areas button >> nth=0", // the others hold a bright dot
  ".contact__mail a",
  ".contact__lead",
  ".contact__sign",
];

async function openWithSky(page: Page) {
  await page.goto("/");
  const sky = page.locator(".sky");
  await expect(sky).toHaveAttribute("data-sky", /^(on|off)$/);
  test.skip((await sky.getAttribute("data-sky")) !== "on", "no hardware WebGL here");
  await page.waitForTimeout(3500); // the entrance, and the curtains opening
}

const scrollTo = (page: Page, top: number) =>
  page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), top);

/** The text's contrast against the bright end (95th percentile) of what is behind it now. */
async function contrast(page: Page, text: Locator) {
  const box = (await text.boundingBox())!;
  const color = await text.evaluate((el) => getComputedStyle(el).color);
  // Only the line of text, not a link's whole 44px target.
  const control = await text.evaluate((el) => el.matches("a, button"));
  const clip = control ? { ...box, y: box.y + box.height / 2 - 10, height: 20 } : box;
  const shot = await page.screenshot({ clip });
  return page.evaluate(
    async ([base64, textColor]) => {
      const image = new Image();
      image.src = `data:image/png;base64,${base64}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d", { willReadFrequently: true })!;
      const linear = (c: number) => {
        const s = c / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      const luminance = (d: Uint8ClampedArray, i: number) =>
        0.2126 * linear(d[i]) + 0.7152 * linear(d[i + 1]) + 0.0722 * linear(d[i + 2]);
      context.fillStyle = textColor;
      context.fillRect(0, 0, 1, 1);
      const ink = luminance(context.getImageData(0, 0, 1, 1).data, 0);
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
      const values: number[] = [];
      for (let i = 0; i < data.length; i += 4) values.push(luminance(data, i));
      values.sort((a, b) => a - b);
      return (ink + 0.05) / (values[Math.floor(values.length * 0.95)] + 0.05);
    },
    [shot.toString("base64"), color] as const,
  );
}

// Hides only the glyphs: whatever backs the text stays, so that is what gets measured. The laptop and
// the demo stand in front of the name and beside the note, so they go too.
const hideText = (page: Page) =>
  page.addStyleTag({
    content: `main *, .nav * { -webkit-text-fill-color: transparent !important; text-decoration-color: transparent !important; }
      .laptop, .cp-tab svg, .cp-tab__progress { opacity: 0 !important; }`,
  });

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
]) {
  test(`the hero and the demo keep AA over the moving sky at ${viewport.width}px`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize(viewport);
    await openWithSky(page);
    await hideText(page);
    // The curtains move, so one good moment proves little.
    for (const [selectors, top] of [[HERO, 0], [DEMO, viewport.height * 1.45]] as const) {
      await scrollTo(page, top);
      for (let round = 0; round < 6; round++) {
        await page.waitForTimeout(700);
        for (const selector of selectors) {
          const text = page.locator(selector);
          if (!(await text.isVisible())) continue;
          expect(await contrast(page, text), `${selector}, sample ${round}`).toBeGreaterThanOrEqual(AA);
        }
      }
    }
  });

  test(`the sections keep AA, and the sky stays lit to the last one, at ${viewport.width}px`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize(viewport);
    await openWithSky(page);
    await hideText(page);
    for (const selector of SECTIONS) {
      const text = page.locator(selector);
      await text.evaluate((el) => {
        const sheet = el.closest(".sheet")!;
        const inside = el.getBoundingClientRect().top - sheet.getBoundingClientRect().top;
        const start = (sheet.closest(".fold") ?? sheet).getBoundingClientRect().top + window.scrollY;
        window.scrollTo({ top: start + Math.max(0, inside - innerHeight * 0.5), behavior: "instant" });
      });
      await page.waitForTimeout(700); // the sky's spring settles
      expect(await contrast(page, text), selector).toBeGreaterThanOrEqual(AA);
    }

    // Never back to a flat page: the gutter shows the bare glass.
    for (const id of ids) {
      await page.evaluate((i) => document.getElementById(i)!.scrollIntoView({ behavior: "instant" }), id);
      await page.waitForTimeout(700);
      const shot = await page.screenshot({ clip: { x: 0, y: 100, width: 12, height: viewport.height - 100 } });
      const light = await page.evaluate(async (base64) => {
        const image = new Image();
        image.src = `data:image/png;base64,${base64}`;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext("2d")!;
        context.drawImage(image, 0, 0);
        const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
        let sum = 0;
        for (let i = 0; i < data.length; i += 4) sum += data[i] + data[i + 1] + data[i + 2];
        return sum / (data.length / 4);
      }, shot.toString("base64"));
      // The page colour itself adds up to 40.
      expect(light, `sky beside #${id}`).toBeGreaterThan(45);
    }
  });
}

test("the sky draws down to the last section, and holds one frame with reduced motion", async ({ page }) => {
  await page.addInitScript(() => {
    const counter = window as unknown as { draws: number };
    counter.draws = 0;
    const draw = WebGLRenderingContext.prototype.drawArrays;
    WebGLRenderingContext.prototype.drawArrays = function (...args) {
      counter.draws += 1;
      return draw.apply(this, args);
    };
  });
  const drawsIn = async (ms: number) => {
    const count = () => page.evaluate(() => (window as unknown as { draws: number }).draws);
    const before = await count();
    await page.waitForTimeout(ms);
    return (await count()) - before;
  };
  await openWithSky(page);
  expect(await drawsIn(500)).toBeGreaterThan(0);

  await scrollTo(page, 100_000);
  await expect.poll(() => drawsIn(400)).toBeGreaterThan(0);

  // Switched on mid-visit, it stops at once; loaded with it, it never starts.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => drawsIn(400)).toBe(0);
  await page.reload();
  await expect(page.locator(".sky")).toHaveAttribute("data-sky", "on");
  await expect.poll(() => drawsIn(400)).toBe(0);
});
