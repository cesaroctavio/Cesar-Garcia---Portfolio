import { expect, test, type Page } from "@playwright/test";

const scrollTo = async (page: Page, top: number) => {
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), top);
  await page.waitForTimeout(150);
};

/** Current transform (as x/y/tilt) and opacity of the pieces that follow the scroll. */
const readHero = (page: Page) =>
  page.evaluate(() => {
    const read = (el: Element) => {
      const style = getComputedStyle(el);
      const matrix = new DOMMatrix(style.transform);
      return { y: matrix.m42, tilt: Math.abs(matrix.m23), opacity: Number(style.opacity), transform: style.transform };
    };
    const [first, second] = document.querySelectorAll(".hero__line");
    return {
      first: read(first),
      second: read(second),
      row: read(document.querySelector(".hero__row")!),
      demo: read(document.querySelector(".hero__demo > .cp")!),
    };
  });

/** Scroll position that puts the demo in reading position, 12% below the top of the screen. */
const dockAt = (page: Page) =>
  page.evaluate(() => {
    let top = 0;
    for (let el = document.querySelector<HTMLElement>(".hero__demo"); el; el = el.offsetParent as HTMLElement | null) top += el.offsetTop;
    return Math.max(200, top - document.documentElement.clientHeight * 0.12);
  });

for (const theme of ["dark", "light"] as const) {
  test.describe(`hero follows the scroll (${theme})`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      await page.goto("/");
    });

    test("the title parts, and the demo stands up at full size", async ({ page }) => {
      await page.waitForTimeout(300);
      const start = await readHero(page);
      expect(start.first).toMatchObject({ y: 0, opacity: 1 });
      expect(start.demo.tilt).toBeGreaterThan(0.1);

      await scrollTo(page, page.viewportSize()!.height * 0.3);
      await expect.poll(async () => (await readHero(page)).first.opacity).toBeLessThan(1);
      const moved = await readHero(page);
      expect(moved.first.y).toBeLessThan(moved.second.y - 10);
      expect(moved.demo.tilt).toBeLessThan(start.demo.tilt);

      // Upright and at full size, so the demo's 10px text floor (deep.spec.ts) holds where it is read.
      await scrollTo(page, (await dockAt(page)) + 2);
      await expect.poll(async () => (await readHero(page)).demo.transform).toBe("none");

      await scrollTo(page, 0);
      await expect.poll(() => readHero(page)).toEqual(start);
    });

    test("with reduced motion nothing moves", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      for (const share of [0, 0.3, 0.8]) {
        await scrollTo(page, page.viewportSize()!.height * share);
        for (const piece of Object.values(await readHero(page))) {
          expect(piece).toMatchObject({ transform: "none", opacity: 1 });
        }
      }
    });
  });
}

test("the demo's cursor lands on its target while the demo is tilted", async ({ page }) => {
  await page.goto("/");
  const demo = page.locator(".hero__demo > .cp");
  // Bring a third of the window on screen: it plays, and it is still tilted.
  await page.locator(".cp-viewport").evaluate((el) => {
    const box = el.getBoundingClientRect();
    window.scrollBy({ top: box.top + box.height * 0.4 - window.innerHeight, behavior: "instant" });
  });
  await expect(page.locator(".cp-cursor")).toBeAttached();
  await page.waitForTimeout(400);
  expect(await demo.evaluate((el) => getComputedStyle(el).transform)).not.toBe("none");

  // About 5 s in, the pointer clicks the failed run: the last row, where a tilt skews most.
  // Compared on screen, where the tilt applies to both.
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const pointer = document.querySelector(".cp-cursor__arrow")!.getBoundingClientRect();
          const row = document.querySelector('[data-cursor="run-7"]')!.getBoundingClientRect();
          return Math.hypot(row.left + row.width * 0.55 - pointer.left, row.top + row.height * 0.6 - pointer.top);
        }),
      { intervals: [100], timeout: 9000 },
    )
    .toBeLessThan(8);
});
