import { expect, test } from "@playwright/test";

test.describe("mobile menu", () => {
  test.skip(({ isMobile }) => !isMobile, "menu toggle only shows on small screens");

  test("opens and closes with the toggle", async ({ page }) => {
    await page.goto("/");
    const toggle = page.getByRole("button", { name: "Open menu" });
    await toggle.click();
    const sheet = page.getByRole("dialog", { name: "Site menu" });
    await expect(sheet).toBeVisible();

    await page.getByRole("button", { name: "Close menu" }).click();
    await expect(sheet).toBeHidden();
    await expect(toggle).toBeFocused();
  });

  test("closes with Escape and offers CV and email", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    const sheet = page.getByRole("dialog", { name: "Site menu" });
    await expect(sheet.getByRole("link", { name: "Download CV (PDF)" })).toBeVisible();
    await expect(sheet.getByRole("link", { name: "Email me" })).toHaveAttribute("href", /^mailto:/);

    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
  });

  test("tapping the dimmed page closes it, and closed links can't take focus", async ({ page }) => {
    await page.goto("/");
    const firstLink = page.locator("#mobile-navigation a").first();
    expect(await firstLink.evaluate((el) => (el.focus(), document.activeElement === el))).toBe(false);

    await page.getByRole("button", { name: "Open menu" }).click();
    const sheet = page.getByRole("dialog", { name: "Site menu" });
    await expect(sheet).toBeVisible();
    const viewport = page.viewportSize()!;
    await page.mouse.click(viewport.width / 2, viewport.height - 20);
    await expect(sheet).toBeHidden();
    await expect(page.getByRole("button", { name: "Open menu" })).toBeFocused();
  });

  test("opening it mid-page keeps the reader's place and the close button in view", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => window.scrollTo({ top: 1400, behavior: "instant" }));
    const box = (await page.locator(".site-nav__toggle").boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.getByRole("dialog", { name: "Site menu" })).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBe(1400);
    await expect(page.getByRole("button", { name: "Close menu" })).toBeInViewport();
  });
});

test("an open menu closes and unlocks the page when the screen turns wide", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.locator("#main-content")).toHaveAttribute("inert", "");

  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(page.locator("#main-content")).not.toHaveAttribute("inert");
  await expect(page.locator("#main-content")).not.toHaveAttribute("aria-hidden");
  await expect(page.locator("html")).not.toHaveCSS("overflow", "hidden");
  await expect(page.locator(".site-nav__toggle")).not.toBeFocused();

  await page.setViewportSize({ width: 768, height: 1024 });
  await expect(page.getByRole("button", { name: "Open menu" })).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("dialog", { name: "Site menu" })).toBeHidden();
});

test("the desktop menu with Projects fits at its narrowest width", async ({ page }) => {
  await page.setViewportSize({ width: 961, height: 700 });
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Primary" });
  await expect(nav.locator(".site-nav__link")).toHaveText(["Experience", "Work", "Projects", "Skills"]);
  // Every control sits inside the bar, on one row, without overlapping its neighbour.
  const bar = (await nav.boundingBox())!;
  let right = bar.x;
  for (const item of await nav.locator(".wordmark, .site-nav__link, .theme-toggle, .site-nav__action").all()) {
    const box = (await item.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(right);
    expect(box.y + box.height).toBeLessThanOrEqual(bar.y + bar.height);
    right = box.x + box.width;
  }
  expect(right).toBeLessThanOrEqual(bar.x + bar.width);
});

test("the mobile menu with Projects fits a 360x640 phone without scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  const sheet = page.getByRole("dialog", { name: "Site menu" });
  await expect(sheet.locator(".menu-sheet__link")).toHaveText(["Experience", "Work", "Projects", "Skills", "Contact"]);
  await expect(sheet.getByRole("link", { name: "Email me" })).toBeInViewport({ ratio: 1 });
  expect(await sheet.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0);
});

for (const width of [360, 375, 390]) {
  test(`the ${width}px phone bar has Contact beside the whole name`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Primary" });
    const contact = nav.getByRole("link", { name: "Contact" });
    expect(Math.round((await contact.boundingBox())!.height)).toBeGreaterThanOrEqual(44);
    expect(await nav.locator(".wordmark__text").evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  });
}

test("under 360px the bar drops Contact and keeps the whole name", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Primary" });
  await expect(nav.locator(".site-nav__action")).toBeHidden();
  expect(await nav.locator(".wordmark__text").evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
});

test("Contact in the phone bar also closes an open menu", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Contact" }).click();
  await expect(page.getByRole("dialog", { name: "Site menu" })).toBeHidden();
  await expect(page.locator("#contact")).toBeInViewport();
});

test("the hero links to LinkedIn and GitHub with full-height targets", async ({ page }) => {
  await page.goto("/");
  for (const [name, href] of [
    ["LinkedIn", "https://www.linkedin.com/in/cesar-ogs/"],
    ["GitHub", "https://github.com/cesaroctavio"],
  ]) {
    const link = page.locator("#hero").getByRole("link", { name: `${name} (opens in a new tab)` });
    await expect(link).toHaveAttribute("href", href);
    await expect(link).toHaveAttribute("target", "_blank");
    expect(Math.round((await link.boundingBox())!.height)).toBeGreaterThanOrEqual(44);
  }
});

test("CV downloads as a PDF", async ({ page }) => {
  await page.goto("/");
  const download = page.waitForEvent("download");
  await page.locator("#hero").getByRole("link", { name: "Download CV (PDF)" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
});

test("hero leads to the work, and no copy is aimed at remote US roles", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#hero").getByRole("link", { name: "See my work" })).toHaveAttribute("href", "#work");
  await expect(page.locator("body")).not.toContainText(/remote|US teams|Pacific Time/i);
  await expect(page.locator('meta[name="description"]')).not.toHaveAttribute("content", /remote/i);
});

test("contact card offers email, CV and copy", async ({ page }) => {
  await page.goto("/#contact");
  const contact = page.locator("#contact");
  await expect(contact.getByRole("link", { name: "Email me" })).toHaveAttribute("href", /^mailto:/);
  await expect(contact.getByRole("link", { name: "Download CV (PDF)" })).toBeVisible();
  await expect(contact.getByRole("button", { name: "Copy email" })).toBeVisible();
});

test("light theme persists across reloads", async ({ page, isMobile }) => {
  test.skip(isMobile, "the toggle is the same on mobile");
  await page.goto("/");
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#F5F4FA");
});

test("hero backdrop: black hole in dark mode, orbit in light, without console errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  const backdrop = page.locator(".hero__backdrop");
  const orbit = page.locator(".hero__sky--orbit");
  const blackHole = page.locator("canvas.hero__sky:not(.hero__sky--orbit)");

  await page.goto("/");
  // Browsers without hardware WebGL fall back to the glow + grid ("off"); both outcomes are valid.
  await expect(backdrop).toHaveAttribute("data-sky", /^(on|off)$/);
  await expect(orbit).toHaveCount(0);

  // The orbit is Canvas 2D, so it runs everywhere, headless included.
  await page.evaluate(() => localStorage.setItem("theme", "light"));
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(backdrop).toHaveAttribute("data-sky", "on");
  await expect(orbit).toHaveCount(1);
  await expect(blackHole).toHaveCount(0);

  expect(errors).toEqual([]);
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
