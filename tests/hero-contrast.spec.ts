import { expect, test, type Locator, type Page } from "@playwright/test";

// Headless Chromium draws WebGL in software unless it gets the GPU, and the hero then falls back.
test.use({ launchOptions: { args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] } });
test.skip(
  ({ browserName, isMobile }) => browserName !== "chromium" || isMobile,
  "one GPU-backed browser is enough; the tests set their own viewports",
);

const AA = 4.5;
const TEXT = ".hero__title, .hero__lede, .hero__links a, .site-nav__link, .cp-tab, .cp-note, .stat__note, .section__head h2, .section__head .lead, .repo-note, .stack__area, .stack .chip, .footer__name, .footer__place, .footer__links a";

async function openWithSky(page: Page) {
  await page.goto("/");
  const backdrop = page.locator(".hero__backdrop");
  await expect(backdrop).toHaveAttribute("data-sky", /^(on|off)$/);
  test.skip((await backdrop.getAttribute("data-sky")) !== "on", "no hardware WebGL here");
}

const scrollTo = (page: Page, top: number) =>
  page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), top);

/** The text's contrast against the bright end (95th percentile) of what is behind it now. */
async function contrast(page: Page, text: Locator) {
  const box = (await text.boundingBox())!;
  // A chip's square corners are outside its pill, over the bare sky.
  if (await text.evaluate((el) => el.matches(".chip"))) {
    box.x += 10;
    box.width -= 20;
  }
  const color = await text.evaluate((el) => getComputedStyle(el).color);
  // Only the line of text, not a link's whole 44px target.
  const link = await text.evaluate((el) => el.matches("a, button"));
  const clip = link ? { ...box, y: box.y + box.height / 2 - 10, height: 20 } : box;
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

// Hides only the glyphs: whatever backs the text stays, so that is what gets measured.
const hideText = (page: Page) =>
  page.addStyleTag({
    content: `:is(${TEXT}), :is(${TEXT}) * { -webkit-text-fill-color: transparent !important; text-decoration-color: transparent !important; }
      .hero__title .word { background: none !important; } .cp-tab svg, .cp-tab__progress { opacity: 0 !important; }`,
  });

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
]) {
  test(`hero text keeps AA over the moving sky at ${viewport.width}px`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize(viewport);
    await openWithSky(page);
    await page.waitForTimeout(3000); // the curtains have opened
    await hideText(page);

    // The curtains move, so one good moment proves little. The last rounds are a little way down,
    // before the title starts to fade.
    for (let round = 0; round < 10; round++) {
      if (round === 8) await scrollTo(page, viewport.height * 0.1);
      await page.waitForTimeout(600);
      for (const selector of [".hero__title", ".hero__lede", ".hero__links a >> nth=0", ".hero__links a >> nth=1"]) {
        expect(await contrast(page, page.locator(selector)), `${selector}, sample ${round}`).toBeGreaterThanOrEqual(AA);
      }
    }
  });

  test(`text the sky passes behind keeps AA on the way down at ${viewport.width}px`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize(viewport);
    await openWithSky(page);
    await page.waitForTimeout(3000);
    await hideText(page);
    const inactiveTab = '.cp-tab:not([aria-selected="true"])';
    for (let top = 0; top <= 1500; top += 125) {
      await scrollTo(page, top);
      await page.waitForTimeout(450); // the sky's spring settles
      for (const selector of [
        ".site-nav__link >> nth=0",
        `${inactiveTab} >> nth=0`,
        `${inactiveTab} >> nth=3`,
        ".cp-note",
        ".stat__note >> nth=0",
        ".stat__note >> nth=3",
        ".section__head .lead >> nth=0",
      ]) {
        const text = page.locator(selector);
        const box = await text.boundingBox();
        const belowNav = selector.startsWith(".site-nav") || (box?.y ?? 0) > 80;
        if (!box || !belowNav || box.y + box.height > viewport.height) continue;
        expect(await contrast(page, text), `${selector} at scroll ${top}`).toBeGreaterThanOrEqual(AA);
      }
    }
  });
}

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
]) {
  test(`the sky reaches the bottom of the page and its text keeps AA at ${viewport.width}px`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize(viewport);
    await openWithSky(page);
    await hideText(page);
    for (const selector of [
      ...["#experience", "#work", "#projects", "#skills"].map((id) => `${id} h2 >> nth=0`),
      ...["#experience", "#work", "#projects"].map((id) => `${id} .lead >> nth=0`),
      ".repo-note",
      ".stack__area >> nth=0",
      ".stack__area >> nth=5",
      ".stack .chip >> nth=0",
      ".stack .chip >> nth=-1",
      ".footer__name",
      ".footer__place",
      ".footer .footer__links a >> nth=0",
    ]) {
      const text = page.locator(selector);
      // The text meets a different part of the sky at each height on screen.
      for (const share of [0.2, 0.5, 0.8]) {
        await text.evaluate((el, s) => {
          const top = el.getBoundingClientRect().top + window.scrollY;
          window.scrollTo({ top: top - window.innerHeight * s, behavior: "instant" });
        }, share);
        await page.waitForTimeout(550); // the reveal and the sky's spring settle
        const box = (await text.boundingBox())!;
        if (box.y < 80 || box.y + box.height > viewport.height) continue;
        expect(await contrast(page, text), `${selector} at ${share} of the screen`).toBeGreaterThanOrEqual(AA);
      }
    }

    // Lit in every section, never back to a flat black page: the gutter shows the bare sky.
    for (const id of ["experience", "work", "projects", "skills", "contact"]) {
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
      // Lab Night itself adds up to 41.
      expect(light, `sky beside #${id}`).toBeGreaterThan(55);
    }
  });
}

test("the sky draws down to the footer, and holds one frame with reduced motion", async ({ page }) => {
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
  await expect(page.locator(".hero__backdrop")).toHaveAttribute("data-sky", "on");
  await expect.poll(() => drawsIn(400)).toBe(0);
  // The held frame belongs to the hero and leaves with it; the page's own glow stays behind.
  await scrollTo(page, 100_000);
  await expect(page.locator(".hero__sky--aurora")).not.toBeInViewport();
});
