import { expect, test } from "@playwright/test";

// Headless Chromium draws WebGL in software unless it gets the GPU, and the hero then falls back.
test.use({ launchOptions: { args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] } });
test.skip(
  ({ browserName, isMobile }) => browserName !== "chromium" || isMobile,
  "one GPU-backed browser is enough; the test sets its own viewports",
);

// #CFCCE0 lead text keeps 4.5:1 (AA) on anything at or below this relative luminance (≈0.098).
const MAX_LUMINANCE = 0.094;

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
]) {
  test(`text sits on dark at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    const backdrop = page.locator(".hero__backdrop");
    await expect(backdrop).toHaveAttribute("data-sky", /^(on|off)$/);
    test.skip((await backdrop.getAttribute("data-sky")) !== "on", "no hardware WebGL here");

    // Let the canvas fade in, then hide the text so only the sky behind it is measured.
    await page.waitForTimeout(1200);
    // The links keep their own backing, so only their glyphs are hidden.
    await page.addStyleTag({ content: ".hero__title, .hero__lede { visibility: hidden !important; } .hero__links a { color: transparent !important; text-decoration-color: transparent !important; }" });

    for (const selector of [".hero__title", ".hero__lede", ".hero__links a >> nth=0", ".hero__links a >> nth=1"]) {
      const box = await page.locator(selector).boundingBox();
      expect(box).not.toBeNull();
      // For a link, only its line of text, not the whole 44px target.
      const clip = selector.includes("links") ? { ...box!, y: box!.y + box!.height / 2 - 10, height: 20 } : box!;
      const shot = await page.screenshot({ clip });
      const p95 = await page.evaluate(async (base64) => {
        const image = new Image();
        image.src = `data:image/png;base64,${base64}`;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext("2d")!;
        context.drawImage(image, 0, 0);
        const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
        const linear = (c: number) => {
          const s = c / 255;
          return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        };
        const values: number[] = [];
        for (let i = 0; i < data.length; i += 4) {
          values.push(0.2126 * linear(data[i]) + 0.7152 * linear(data[i + 1]) + 0.0722 * linear(data[i + 2]));
        }
        values.sort((a, b) => a - b);
        return values[Math.floor(values.length * 0.95)];
      }, shot.toString("base64"));
      expect(p95, `${selector} background at ${viewport.width}px`).toBeLessThanOrEqual(MAX_LUMINANCE);
    }
  });
}
