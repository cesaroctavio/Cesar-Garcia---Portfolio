import { expect, test, type Page } from "@playwright/test";

const menu = (page: Page) => page.getByRole("navigation", { name: "Site menu" });
const openMenu = (page: Page) => page.getByRole("button", { name: "Open menu" }).click();

test.describe("mobile menu", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
  });

  test("opens and closes with the toggle, and with Escape", async ({ page }) => {
    await openMenu(page);
    await expect(menu(page)).toBeVisible();
    await expect(page.locator("#main-content")).toHaveAttribute("inert", "");
    await page.getByRole("button", { name: "Close menu" }).click();
    await expect(menu(page)).toBeHidden();

    await openMenu(page);
    await page.keyboard.press("Escape");
    await expect(menu(page)).toBeHidden();
    await expect(page.getByRole("button", { name: "Open menu" })).toBeFocused();
    await expect(page.locator("#main-content")).not.toHaveAttribute("inert");
  });

  test("closed links can't take focus, and an open menu keeps Tab in the header", async ({ page, browserName }) => {
    const first = page.locator("#menu a").first();
    expect(await first.evaluate((el) => (el.focus(), document.activeElement === el))).toBe(false);

    test.skip(browserName === "webkit", "Safari skips links on Tab unless Option is held");
    await openMenu(page);
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      expect(await page.evaluate(() => !!document.activeElement!.closest("header"))).toBe(true);
    }
  });

  test("opening it mid-page keeps the reader's place", async ({ page }) => {
    await page.evaluate(() => window.scrollTo({ top: 1400, behavior: "instant" }));
    await openMenu(page);
    await expect(menu(page)).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBe(1400);
    await expect(page.getByRole("button", { name: "Close menu" })).toBeInViewport();
  });

  test("it closes and unlocks the page when the screen turns wide", async ({ page }) => {
    await openMenu(page);
    await page.setViewportSize({ width: 1024, height: 768 });
    await expect(page.locator("#main-content")).not.toHaveAttribute("inert");
    await expect(page.locator("html")).not.toHaveCSS("overflow-y", "hidden");
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole("button", { name: "Open menu" })).toHaveAttribute("aria-expanded", "false");
    await expect(menu(page)).toBeHidden();
  });
});

for (const lang of ["en", "es"]) {
  test(`the desktop navbar fits at its narrowest width (${lang})`, async ({ page }) => {
    await page.setViewportSize({ width: 860, height: 700 });
    await page.goto(`/?lang=${lang}`);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    // Every control sits inside the bar, on one row, without overlapping its neighbour.
    const bar = (await page.locator(".nav").boundingBox())!;
    let right = bar.x;
    for (const item of await page.locator(".nav :is(.nav__name, .nav__links a, .nav__langs button)").all()) {
      const box = (await item.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(right - 1);
      expect(box.y + box.height).toBeLessThanOrEqual(bar.y + bar.height);
      right = box.x + box.width;
    }
    expect(right).toBeLessThanOrEqual(bar.x + bar.width);
  });
}

for (const width of [320, 360, 390]) {
  test(`the ${width}px phone bar shows the whole name`, async ({ page }) => {
    await page.setViewportSize({ width, height: 640 });
    await page.goto("/");
    expect(await page.locator(".nav__name").evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  });
}

test("the whole menu fits a 360x640 phone without scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");
  await openMenu(page);
  await expect(menu(page).getByRole("link")).toHaveText(["Projects", "QA", "Tools", "How I work", "Contact"]);
  expect(await menu(page).evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0);
});

test("'See it running' opens the laptop until the demo fills the window and can be used", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(500);
  await page.getByRole("link", { name: "See it running" }).click();
  await expect(page.locator("#demo")).toBeFocused();
  await expect(page.locator(".show")).toHaveCSS("transform", "none");
  await expect(page.locator(".laptop")).toBeHidden();
  await page.getByRole("tab", { name: "Board" }).click();
  await expect(page.getByRole("tab", { name: "Board" })).toHaveAttribute("aria-selected", "true");

  // And back up: the laptop closes again.
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(page.locator(".laptop")).toBeVisible();
  await expect(page.locator(".name")).toHaveCSS("opacity", "1");
});

for (const viewport of [
  { width: 1175, height: 505 },
  { width: 1440, height: 900 },
  { width: 2560, height: 1080 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
]) {
  test(`the hero fits a ${viewport.width}x${viewport.height} window`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/?lang=es");
    await page.waitForTimeout(2200); // the entrance
    const { screen, intro, cta } = await page.evaluate(() => {
      const box = (selector: string) => {
        const { left, right, top, bottom, width, height } = document.querySelector(selector)!.getBoundingClientRect();
        return { left, right, top, bottom, width, height };
      };
      return { screen: box(".laptop__screen"), intro: box(".intro"), cta: box(".open-demo") };
    });
    // Never stretched past 16:10, and clear of the words around it.
    expect(screen.width / screen.height).toBeLessThanOrEqual(1.61);
    expect(cta.bottom).toBeLessThanOrEqual(viewport.height);
    if (viewport.width >= 860) {
      expect(intro.right).toBeLessThan(screen.left);
      expect(cta.left).toBeGreaterThan(screen.right);
    } else {
      expect(intro.top).toBeGreaterThan(screen.bottom);
      expect(cta.top).toBeGreaterThan(intro.bottom - 1);
    }

    // Open, the whole demo is on screen under the navbar.
    await page.evaluate(() => window.scrollTo({ top: innerHeight * 1.45, behavior: "instant" }));
    await expect(page.locator(".show")).toHaveCSS("transform", "none");
    await expect(page.locator(".cp-bar")).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".cp-viewport")).toBeInViewport({ ratio: 1 });
  });
}

for (const [width, height, reducedMotion] of [
  [844, 390, "no-preference"],
  [667, 375, "no-preference"],
  [360, 640, "reduce"],
] as const) {
  test(`the hero's words stay clear of the device at ${width}x${height}, motion ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.setViewportSize({ width, height });
    for (const lang of ["en", "es"]) {
      await page.goto(`/?lang=${lang}`);
      await page.waitForTimeout(2200); // the entrance
      const [laptop, intro, cta] = await page.evaluate((device) =>
        [device, ".intro", ".open-demo"].map((selector) => {
          const { left, right, top, bottom } = document.querySelector(selector)!.getBoundingClientRect();
          return { left, right, top, bottom };
        }),
        width > height ? ".laptop__deck" : ".laptop", // the keyboard is wider than the screen
      );
      expect(cta.bottom).toBeLessThanOrEqual(height);
      if (width > height) {
        expect(intro.right).toBeLessThan(laptop.left);
        expect(cta.left).toBeGreaterThan(laptop.right);
      } else {
        expect(intro.top).toBeGreaterThan(laptop.bottom);
        expect(cta.top).toBeGreaterThan(intro.bottom - 1);
      }
    }
  });
}

// Phones, tall narrow windows and upright tablets.
for (const [width, height] of [[320, 568], [360, 640], [360, 740], [390, 740], [430, 740], [440, 952], [430, 961], [600, 1000], [768, 1024], [820, 1180]]) {
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    test(`the whole name is in sight at ${width}x${height}, motion ${reducedMotion}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
      await page.setViewportSize({ width, height });
      for (const lang of ["en", "es"]) {
        await page.goto(`/?lang=${lang}`);
        await page.waitForTimeout(2200); // the entrance
        const { rows, name, nav, device, intro, cta } = await page.evaluate(() => {
          const box = (selector: string) => {
            const { left, right, top, bottom } = document.querySelector(selector)!.getBoundingClientRect();
            return { left, right, top, bottom };
          };
          const words = [...document.querySelectorAll(".name__word")].map((el) => el.getBoundingClientRect());
          const lid = document.querySelector(".laptop__lid")!;
          return {
            rows: new Set(words.map((w) => Math.round(w.top))).size,
            name: {
              left: Math.min(...words.map((w) => w.left)),
              right: Math.max(...words.map((w) => w.right)),
              top: Math.min(...words.map((w) => w.top)),
              bottom: Math.max(...words.map((w) => w.bottom)),
            },
            nav: box(".nav"),
            // The frame around the screen sticks out above the lid.
            device: lid.getBoundingClientRect().top + parseFloat(getComputedStyle(lid, "::before").top),
            intro: box(".intro"),
            cta: box(".open-demo"),
          };
        });
        expect(rows, lang).toBe(1);
        expect(name.top, lang).toBeGreaterThanOrEqual(nav.bottom);
        expect(name.bottom, lang).toBeLessThanOrEqual(device);
        // Inside the same side margins as the words below.
        expect(name.left, lang).toBeGreaterThanOrEqual(intro.left);
        expect(name.right, lang).toBeLessThanOrEqual(cta.right);
      }
    });
  }
}

test("flat, the device shows the whole Checkpoint still, undistorted", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [width, height, file] of [
    [667, 375, "checkpoint.webp"], [844, 390, "checkpoint.webp"], [1024, 768, "checkpoint.webp"], [1024, 1366, "checkpoint.webp"], [1440, 900, "checkpoint.webp"],
    [320, 568, "checkpoint-phone.webp"], [360, 740, "checkpoint-phone.webp"], [390, 844, "checkpoint-phone.webp"], [430, 932, "checkpoint-phone.webp"], [768, 1024, "checkpoint-phone.webp"],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const still = page.locator(".laptop__screen img");
    await expect.poll(() => still.evaluate((img: HTMLImageElement) => (img.naturalWidth ? img.currentSrc.split("/").pop() : ""))).toBe(file);
    const { stretch, corner } = await still.evaluate((img: HTMLImageElement) => ({
      // 1 when the frame has the still's shape, so object-fit: cover cuts nothing.
      stretch: img.offsetWidth / img.offsetHeight / (img.naturalWidth / img.naturalHeight),
      corner: parseFloat(getComputedStyle(img.parentElement!.parentElement!).borderTopLeftRadius) / img.offsetWidth,
    }));
    expect(Math.abs(stretch - 1), `${width}x${height}`).toBeLessThan(0.01);
    expect(corner, `${width}x${height}`).toBeLessThanOrEqual(0.15); // past this the corner reaches the first words
  }
});

test("contact offers the email, the CV, LinkedIn and GitHub with full-height targets", async ({ page }) => {
  await page.goto("/");
  const contact = page.locator(".contact");
  await expect(contact.getByRole("link", { name: "@" })).toHaveAttribute("href", /^mailto:/);
  for (const [name, href] of [
    ["LinkedIn", "https://www.linkedin.com/in/cesar-ogs/"],
    ["GitHub", "https://github.com/cesaroctavio"],
  ]) {
    await expect(contact.getByRole("link", { name: `${name} (opens in a new tab)` })).toHaveAttribute("href", href);
  }
  for (const target of await contact.locator("a, button").all()) {
    expect(Math.round((await target.boundingBox())!.height)).toBeGreaterThanOrEqual(44);
  }
});

test("CV downloads as a PDF", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download CV (PDF)" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
});

test("no copy is aimed at remote US roles, and no placeholder is left in it", async ({ page }) => {
  for (const lang of ["en", "es"]) {
    await page.goto(`/?lang=${lang}`);
    await expect(page.locator("body")).not.toContainText(/remote|US teams|Pacific Time|sample:|ejemplo:|undefined/i);
  }
});

test("the sky is the live aurora, or the painted one where WebGL can't run", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".sky")).toHaveAttribute("data-sky", /^(on|off)$/);
});

test("metadata points at the canonical domain", async ({ page, request, isMobile }) => {
  test.skip(isMobile, "metadata is the same on every viewport");
  await page.goto("/");
  // The live domain until cesargarcia.dev resolves; switch every reference together when it does.
  const canonical = "https://cesar-garcia-portfolio.vercel.app/";
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", canonical);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", canonical);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", `${canonical}og-image.png`);
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");

  for (const path of ["/og-image.png", "/sitemap.xml", "/robots.txt"]) {
    expect((await request.get(path)).status(), path).toBe(200);
  }
  expect(await (await request.get("/robots.txt")).text()).toContain(`${canonical}sitemap.xml`);
});
