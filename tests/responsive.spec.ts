import { expect, test, type Page } from "@playwright/test";

// What upright tablets and phones get of their own. Heights are layout heights, so the cards that rise don't matter.

async function open(page: Page, width: number, height: number, lang = "en") {
  await page.setViewportSize({ width, height });
  await page.goto(`/?lang=${lang}`);
  await page.locator(".sheet.contact").waitFor();
  await page.evaluate(() => document.fonts.ready);
}

/** How many windows tall an element is. */
const screens = (page: Page, selector: string) =>
  page.locator(selector).evaluate((el: HTMLElement) => el.offsetHeight / innerHeight);

for (const [width, height] of [[820, 1180], [768, 1024]]) {
  test(`the three projects fit one screen at ${width}x${height}`, async ({ page }) => {
    await open(page, width, height);
    await expect.poll(() => screens(page, ".sheet.projects")).toBeLessThanOrEqual(1);
  });
}

test("the contact title takes two lines at 820x1180", async ({ page }) => {
  for (const lang of ["en", "es"]) {
    await open(page, 820, 1180, lang);
    const lines = await page.locator(".contact h2").evaluate((el: HTMLElement) => Math.round(el.offsetHeight / parseFloat(getComputedStyle(el).lineHeight)));
    expect(lines, lang).toBe(2);
  }
});

test("on a phone on its side the name is clear of the laptop, and a project fits under the navbar", async ({ page }) => {
  await open(page, 844, 390);
  await page.waitForTimeout(2200); // the entrance
  const { name, nav, lid, cards } = await page.evaluate(() => {
    const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
    const screen = document.querySelector(".laptop__lid")!;
    return {
      name: box(".name").toJSON() as DOMRect,
      nav: box(".nav").toJSON() as DOMRect,
      lid: screen.getBoundingClientRect().top + parseFloat(getComputedStyle(screen, "::before").top), // the bezel
      cards: [...document.querySelectorAll<HTMLElement>(".mosaic a")].map((card) => card.offsetHeight),
    };
  });
  expect(name.top).toBeGreaterThanOrEqual(nav.bottom);
  expect(name.bottom).toBeLessThanOrEqual(lid);
  expect(cards).toHaveLength(3);
  for (const card of cards) expect(card).toBeLessThanOrEqual(390 - nav.bottom);
  // Less air over each sheet, under the lower navbar.
  for (const sheet of await page.locator(".sheet").all()) await expect(sheet).toHaveCSS("padding-top", "64px");
});

for (const [width, height] of [[393, 660], [844, 390]]) {
  test(`How I work fits one screen at ${width}x${height}`, async ({ page }) => {
    for (const lang of ["en", "es"]) {
      await open(page, width, height, lang);
      await expect.poll(() => screens(page, ".sheet.how"), lang).toBeLessThanOrEqual(1);
    }
  });
}

test("every demo tab shows its name at 393x660", async ({ page }) => {
  await open(page, 393, 660);
  // Layout sizes: on the closed laptop the demo is scaled down.
  const shown = await page.locator(".cp-tab").evaluateAll((tabs) =>
    tabs
      .filter((el) => {
        const tab = el as HTMLElement;
        const label = tab.querySelector<HTMLElement>(".cp-tab__label")!;
        // Hidden ones are 1px wide.
        return label.offsetWidth > 20 && label.offsetLeft >= 0 && label.offsetLeft + label.offsetWidth <= tab.offsetWidth && label.offsetTop + label.offsetHeight <= tab.offsetHeight;
      })
      .map((tab) => tab.textContent),
  );
  expect(shown).toEqual(["Runs", "Trace", "AI assistant", "Ticket", "Board"]);
});
