import { expect, test, type Page } from "@playwright/test";

const PAUSED = ["projects", "qa", "tools", "how"]; // every sheet but the last
/** Done when the page has heard the scroll: on a busy machine a turn right after could come first, and lose the place. */
const scrollTo = (page: Page, top: number) =>
  page.evaluate(
    (y) =>
      new Promise<void>((done) => {
        const from = scrollY;
        addEventListener("scroll", () => done(), { once: true });
        window.scrollTo({ top: y, behavior: "instant" });
        if (scrollY === from) done();
      }),
    top,
  );
const section = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll(".anchor")].filter((mark) => mark.getBoundingClientRect().top < innerHeight / 2).at(-1)?.id);
/** Where a section starts on the page, and how long it is. */
const stretch = (page: Page, id: string) =>
  page.evaluate((i) => {
    const mark = document.getElementById(i)!;
    return { start: mark.getBoundingClientRect().top + scrollY, length: mark.nextElementSibling!.getBoundingClientRect().height };
  }, id);

/** As a menu link leaves it: the dev server's page is empty on load, so /#id wouldn't jump there. */
async function openAt(page: Page, id: string) {
  await page.goto("/");
  await page.waitForTimeout(500);
  await page.evaluate((i) => document.getElementById(i)!.scrollIntoView({ behavior: "instant" }), id);
  await page.waitForTimeout(200);
}

for (const [width, height] of [[1366, 768], [1440, 900]]) {
  test(`every section stays whole for 0.4 screens at ${width}x${height}`, async ({ page, isMobile }) => {
    test.skip(isMobile, "a desktop size");
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.waitForTimeout(500);
    const whole = await page.evaluate(async () => {
      const sheets = [...document.querySelectorAll(".sheet")];
      const frame = () => new Promise(requestAnimationFrame);
      const step = Math.round(innerHeight / 50);
      const out: Record<string, number> = {};
      for (const [i, sheet] of sheets.slice(0, -1).entries()) {
        const words = [...sheet.querySelectorAll<HTMLElement>("h2, h3, p, a.btn, button, img")].filter((el) => el.offsetWidth && !el.closest(".orb, .field"));
        const start = sheet.closest(".fold")!.getBoundingClientRect().top + scrollY;
        let seen = 0;
        for (let y = start - innerHeight / 2; y < start + innerHeight; y += step) {
          scrollTo({ top: y, behavior: "instant" });
          await frame(); // the cards move with rise, a frame behind
          await frame();
          const floor = Math.min(innerHeight, sheets[i + 1].getBoundingClientRect().top);
          if (words.every((el) => { const r = el.getBoundingClientRect(); return r.top >= 62 && r.bottom <= floor + 2; })) seen += step;
        }
        out[sheet.classList[1]] = seen / innerHeight;
      }
      return out;
    });
    for (const id of PAUSED) expect(whole[id], id).toBeGreaterThanOrEqual(0.4);
  });
}

test("the demo opens early, holds still, and the first project follows", async ({ page, isMobile }) => {
  test.skip(isMobile, "a desktop size");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.waitForTimeout(500);
  // Open and uncovered from 0.8 screens to 1.15.
  await scrollTo(page, 900 * 0.8);
  await expect(page.locator(".show")).toHaveCSS("transform", "none");
  await scrollTo(page, 900 * 1.15);
  await expect(page.locator(".show")).toHaveCSS("transform", "none");
  expect(await page.locator(".sheet").first().evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(900);

  await scrollTo(page, 900 * 2.2);
  await expect(page.locator(".mosaic h3").first()).toBeInViewport({ ratio: 1 });
});

test("no bare sky under a sheet shorter than the window", async ({ page, isMobile }) => {
  test.skip(isMobile, "a desktop size");
  await page.setViewportSize({ width: 2560, height: 1440 });
  await openAt(page, "projects");
  const bottom = await page.locator(".projects").evaluate((el) => el.getBoundingClientRect().bottom);
  expect(bottom).toBeLessThan(1390);
  expect(await page.evaluate((y) => !!document.elementFromPoint(50, y)?.closest(".projects"), bottom + 50)).toBe(true);
});

test("with reduced motion the sections have no pause", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const extra = await page.locator(".fold").evaluateAll((folds) =>
    folds.map((fold) => Math.round(fold.getBoundingClientRect().height - fold.querySelector(".sheet")!.getBoundingClientRect().height)),
  );
  expect(extra).toEqual([0, 0, 0, 0, 0]);
});

test("on a phone each section holds before the next one comes in", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 660 });
  await page.goto("/");
  await page.waitForTimeout(500);
  const folds = await page.evaluate(() =>
    [...document.querySelectorAll(".fold")].slice(0, -1).map((fold) => {
      const sheet = fold.querySelector<HTMLElement>(".sheet")!;
      // A sheet taller than the window sticks by its bottom. From there, most of the 0.3 screens of pause.
      const stuck = fold.getBoundingClientRect().top + scrollY + Math.max(0, sheet.offsetHeight - innerHeight);
      scrollTo({ top: stuck + innerHeight * 0.29, behavior: "instant" });
      return {
        moved: Math.round(sheet.getBoundingClientRect().top - Math.min(0, innerHeight - sheet.offsetHeight)),
        next: Math.round(fold.getBoundingClientRect().bottom - innerHeight),
      };
    }),
  );
  for (const { moved, next } of folds) {
    expect(Math.abs(moved)).toBeLessThanOrEqual(2); // still in place
    expect(next).toBeGreaterThanOrEqual(-1); // and the next one still below the window
  }
});

// Turned both ways, from 30% into a section: at its start the browser holds the place by itself.
// On its side the phone lies flat, without .motion.
for (const [device, upright, turned, reducedMotion] of [
  ["iPad", { width: 820, height: 1180 }, { width: 1180, height: 820 }, "no-preference"],
  ["iPad with reduced motion", { width: 820, height: 1180 }, { width: 1180, height: 820 }, "reduce"],
  ["phone", { width: 393, height: 660 }, { width: 844, height: 390 }, "no-preference"],
] as const) {
  for (const id of PAUSED) {
    test(`turning the ${device} and back stays as far into #${id}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
      await page.setViewportSize(upright);
      await openAt(page, id);
      const before = await stretch(page, id);
      await scrollTo(page, before.start + before.length * 0.3);
      await page.waitForTimeout(200);
      const off = async () => {
        const { start, length } = await stretch(page, id);
        return Math.abs((await page.evaluate(() => scrollY)) - start - length * 0.3) / length;
      };
      for (const size of [turned, upright]) {
        await page.setViewportSize(size);
        await expect.poll(off).toBeLessThan(0.02);
        await page.waitForTimeout(300); // and it stays there
        expect(await off()).toBeLessThan(0.02);
      }
    });
  }
}

test("the demo answers taps after turning a phone upright, and stays in view when it turns back", async ({ page }) => {
  // Its first lines over the fold, where the button leaves it, and well into it.
  for (const top of [160, 80, -100]) {
    await page.setViewportSize({ width: 844, height: 390 });
    await openAt(page, "demo");
    await page.evaluate((y) => scrollBy({ top: document.getElementById("demo")!.getBoundingClientRect().top - y, behavior: "instant" }), top);
    await page.waitForTimeout(200);

    await page.setViewportSize({ width: 393, height: 660 });
    // Lying flat .show has no transform either: wait for the turn first.
    await expect.poll(() => page.evaluate(() => scrollY / innerHeight), `from ${top}`).toBeGreaterThan(0.79);
    await expect(page.locator(".show"), `from ${top}`).toHaveCSS("transform", "none");
    const tab = page.locator(".cp-tab").nth(3);
    await tab.click({ timeout: 5000 });
    await expect(tab).toHaveAttribute("aria-selected", "true");

    await page.setViewportSize({ width: 844, height: 390 });
    await expect.poll(() => page.locator("#demo").evaluate((el) => el.getBoundingClientRect().top), `back from ${top}`).toBeCloseTo(top, -1);
  }
});

/** Puts the demo `top` px under the window's edge on a phone on its side, then turns the phone upright. */
async function turnAtDemo(page: Page, side: { width: number; height: number }, up: { width: number; height: number }, top: number) {
  await page.setViewportSize(side);
  await openAt(page, "demo");
  await scrollTo(page, (await page.evaluate(() => scrollY)) + (await demoTop(page)) - top);
  await page.waitForTimeout(200);
  await page.setViewportSize(up);
  await page.waitForTimeout(600);
}

/** A tap where the tab is. locator.click() scrolls until the tap lands, and that would open the demo by itself. */
async function tapTab(page: Page) {
  const tab = page.locator(".cp-tab").nth(3);
  const box = (await tab.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(tab).toHaveAttribute("aria-selected", "true", { timeout: 2000 });
}

const demoTop = (page: Page) => page.locator("#demo").evaluate((el) => el.getBoundingClientRect().top);

// Low in the window on its side, the demo lands upright a little short of open.
for (const [width, height, upWidth, upHeight, top] of [
  [844, 390, 393, 660, 240],
  [667, 375, 375, 553, 230],
  [915, 412, 412, 839, 270],
  [932, 430, 430, 739, 270],
]) {
  test(`a demo that looks open answers taps after turning ${width}x${height} upright`, async ({ page }) => {
    const side = { width, height };
    await turnAtDemo(page, side, { width: upWidth, height: upHeight }, top);
    const scale = await page.locator(".show").evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a);
    expect(scale).toBeGreaterThanOrEqual(0.85);
    expect(scale).toBeLessThan(0.96); // not open all the way, or this tests nothing
    await tapTab(page);
    await page.setViewportSize(side);
    await expect.poll(async () => Math.abs((await demoTop(page)) - top)).toBeLessThanOrEqual(1);
  });
}

test("turning a phone upright low in the demo doesn't bring Projects over it", async ({ page }) => {
  const side = { width: 844, height: 390 };
  await turnAtDemo(page, side, { width: 393, height: 660 }, -336);
  const covered = await page.locator(".sheet").first().evaluate((el) => (innerHeight - el.getBoundingClientRect().top) / innerHeight);
  expect(covered).toBeLessThanOrEqual(0.3);
  await tapTab(page);
  await page.setViewportSize(side);
  await expect.poll(async () => Math.abs((await demoTop(page)) + 336)).toBeLessThanOrEqual(1);
});

// Held sideways the browser's bars take more of the height: the window's short side can cross 600px with the turn.
for (const [width, height, upWidth, upHeight, top] of [
  [960, 552, 600, 912, 462],
  [960, 590, 640, 912, 492],
  [841, 590, 673, 771, 492],
  [854, 520, 600, 800, 320],
]) {
  test(`turning ${width}x${height} upright and back, twice, keeps the place at the demo`, async ({ page }) => {
    // setViewportSize resizes the screen too: pin one that stays the same, as a real one does.
    await page.addInitScript(() => {
      Object.defineProperty(window.screen, "width", { get: () => 600 });
      Object.defineProperty(window.screen, "height", { get: () => 960 });
    });
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.waitForTimeout(500);
    await scrollTo(page, top);
    await page.waitForTimeout(200);
    for (let turn = 0; turn < 2; turn++) {
      for (const size of [{ width: upWidth, height: upHeight }, { width, height }]) {
        await page.setViewportSize(size);
        await page.waitForTimeout(300);
      }
      expect(Math.abs((await page.evaluate(() => scrollY)) - top)).toBeLessThanOrEqual(1);
    }
  });
}

test("turning the iPad over and over doesn't creep", async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await openAt(page, "qa");
  for (let turn = 0; turn < 5; turn++) {
    for (const size of [{ width: 1180, height: 820 }, { width: 820, height: 1180 }]) {
      await page.setViewportSize(size);
      await page.waitForTimeout(200);
    }
  }
  expect(await page.locator("#qa").evaluate((el) => Math.abs(el.getBoundingClientRect().top))).toBeLessThanOrEqual(2);
});

test("a new height alone, or the other language, doesn't move the page", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 660 });
  await openAt(page, "qa");
  const { start } = await stretch(page, "qa");
  await scrollTo(page, start + 100);
  const y = await page.evaluate(() => scrollY);
  await page.setViewportSize({ width: 393, height: 740 }); // the address bar is gone
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => scrollY)).toBe(y);
  await page.evaluate(() => document.querySelector<HTMLButtonElement>('.nav__langs button[lang="es"]')!.click());
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await page.waitForTimeout(300);
  expect(await section(page)).toBe("qa");
});
