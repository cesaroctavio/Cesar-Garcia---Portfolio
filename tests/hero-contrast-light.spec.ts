import { expect, test } from "@playwright/test";

// Light mode's orbit is Canvas 2D: no GPU needed, so this runs headless and in CI.
test.skip(({ isMobile }) => isMobile, "the test sets its own viewports");

// #3A3748 lead text keeps 4.5:1 (AA) on anything at or above this relative luminance.
const MIN_LUMINANCE = 0.36;

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
]) {
  test(`light mode: text sits on light at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(() => localStorage.setItem("theme", "light"));
    await page.goto("/");
    await expect(page.locator(".hero__backdrop")).toHaveAttribute("data-sky", "on");

    // Let the canvas fade in, then hide the text so only the backdrop behind it is measured.
    await page.waitForTimeout(1200);
    await page.addStyleTag({ content: ".hero__title, .hero__lede { visibility: hidden !important; }" });

    const box = await page.locator(".hero__lede").boundingBox();
    expect(box).not.toBeNull();
    const shot = await page.screenshot({ clip: box! });
    const p5 = await page.evaluate(async (base64) => {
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
      // The darkest 5% (particles), not the very darkest pixel (one dot's anti-aliased core).
      return values[Math.floor(values.length * 0.05)];
    }, shot.toString("base64"));
    expect(p5, `.hero__lede background at ${viewport.width}px`).toBeGreaterThanOrEqual(MIN_LUMINANCE);
  });
}
