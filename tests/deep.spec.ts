import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Scroll the whole page in steps so every scroll reveal fires, then return to the top.
async function scrollThrough(page: Page) {
  const height = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y <= height; y += 400) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(900);
}

// Wait until smooth scrolling has come to rest (two equal readings in a row).
async function scrollSettled(page: Page) {
  let last = -1;
  await expect
    .poll(async () => {
      const y = await page.evaluate(() => Math.round(window.scrollY));
      const settled = y === last;
      last = y;
      return settled;
    }, { intervals: [150] })
    .toBe(true);
}

/** Loads the page and gives focus back to it, scrolled to where the demo fills the window. */
async function openDemo(page: Page) {
  await page.goto("/");
  await page.evaluate(() => {
    const share = document.documentElement.classList.contains("motion") ? innerHeight * 1.45 : document.getElementById("demo")!.getBoundingClientRect().top + scrollY - 90;
    window.scrollTo({ top: share, behavior: "instant" });
  });
  await expect(page.locator(".cp-viewport")).toBeInViewport({ ratio: 0.5 });
  // The laptop glides open after the scroll; a click before it is done lands on the laptop.
  await expect(page.locator(".show")).toHaveCSS("transform", "none");
}

test.describe("health on every device", () => {
  test("loads without console errors, page errors or failed requests", async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (msg) => msg.type() === "error" && problems.push(`console: ${msg.text()}`));
    page.on("pageerror", (err) => problems.push(`pageerror: ${err.message}`));
    page.on("requestfailed", (req) => problems.push(`failed: ${req.url()} ${req.failure()?.errorText}`));
    page.on("response", (res) => res.status() >= 400 && problems.push(`${res.status()}: ${res.url()}`));

    await page.goto("/");
    await scrollThrough(page);
    expect(problems).toEqual([]);
  });

  test("fonts are self-hosted and actually load", async ({ page }) => {
    const thirdParty: string[] = [];
    page.on("request", (req) => {
      const host = new URL(req.url()).host;
      if (/fonts\.googleapis|fonts\.gstatic|fontshare/.test(host)) thirdParty.push(req.url());
    });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    const loaded = await page.evaluate(() =>
      [...document.fonts].filter((f) => f.status === "loaded").map((f) => `${f.family.replace(/"/g, "")} ${f.weight}`),
    );
    expect(thirdParty).toEqual([]);
    expect(loaded).toEqual(expect.arrayContaining(["Plus Jakarta Sans 200 800"]));
  });

  test("never scrolls sideways", async ({ page }) => {
    await page.goto("/");
    await scrollThrough(page);
    const { scroll, client } = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    expect(scroll).toBeLessThanOrEqual(client);
  });

  for (const lang of ["en", "es"]) {
    test(`has no serious accessibility violations (${lang})`, async ({ page }) => {
      await page.goto(`/?lang=${lang}`);
      // Each section on its own, since the sheets cover each other. With reduced motion they all lie flat.
      for (const reducedMotion of ["no-preference", "reduce"] as const) {
        await page.emulateMedia({ reducedMotion });
        for (const id of ["top", "projects", "qa", "tools", "how", "contact"]) {
          await page.evaluate((i) => document.getElementById(i)!.scrollIntoView({ behavior: "instant" }), id);
          await page.waitForTimeout(400);
          const results = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
            .analyze();
          const serious = results.violations
            .filter((v) => v.impact === "serious" || v.impact === "critical")
            .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
          expect(serious, `#${id}, ${reducedMotion}`).toEqual([]);
        }
      }
    });
  }

  test("at 200% text nothing runs past the screen edge and the menu stays reachable", async ({ page }) => {
    // html and body clip horizontal overflow, so measure real edges instead of scrollWidth.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
    const result = await page.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      const inScroller = (el: Element | null) => {
        for (let x = el; x && x !== document.documentElement; x = x.parentElement) {
          const o = getComputedStyle(x).overflowX;
          if (o === "auto" || o === "scroll") return true;
        }
        return false;
      };
      const overflowing = [...document.querySelectorAll<HTMLElement>("body *")]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && (r.right > vw + 1 || r.left < -1) && !el.closest("[aria-hidden='true'], .menu, .skip, .pile") && !inScroller(el.parentElement);
        })
        .map((el) => `${el.tagName.toLowerCase()}.${el.className} → ${Math.round(el.getBoundingClientRect().right)}px`)
        .slice(0, 5);
      const toggle = document.querySelector(".nav__burger")!.getBoundingClientRect();
      const toggleOk = toggle.width === 0 || (toggle.left >= 0 && toggle.right <= vw);
      return { overflowing, toggleOk };
    });
    expect(result.overflowing).toEqual([]);
    expect(result.toggleOk).toBe(true);
  });

  test("interactive targets are at least 24px on touch screens", async ({ page, isMobile }) => {
    test.skip(!isMobile, "touch target size matters on touch devices");
    await openDemo(page); // on the closed laptop its tabs are only a picture
    const small = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("a[href], button, summary")]
        .map((el) => ({ el, r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.width > 0 && (r.height < 24 || r.width < 24))
        .map(({ el, r }) => `${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30)} ${Math.round(r.width)}x${Math.round(r.height)}`),
    );
    expect(small).toEqual([]);
  });
});

test.describe("navigation", () => {
  test("every in-page link points at a real section", async ({ page }) => {
    await page.goto("/");
    const missing = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')]
        .map((a) => a.getAttribute("href")!)
        .filter((href) => href.length > 1 && !document.querySelector(href)),
    );
    expect(missing).toEqual([]);
  });

  test("desktop nav scrolls to a section and marks it current", async ({ page, isMobile }) => {
    test.skip(isMobile, "desktop nav links collapse into the menu on small screens");
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Primary" });
    for (const name of ["Projects", "QA", "Tools", "How I work", "Contact"]) {
      const link = nav.getByRole("link", { name, exact: true });
      await link.click();
      await scrollSettled(page);
      const id = (await link.getAttribute("href"))!;
      expect(Math.abs(await page.locator(id).evaluate((el) => el.getBoundingClientRect().top))).toBeLessThanOrEqual(2);
      await expect(page.locator(`${id} + .fold h2`)).toBeInViewport({ ratio: 1 });
      await expect(link).toHaveAttribute("aria-current", "location");
      await expect(nav.locator("[aria-current]")).toHaveCount(1);
    }
  });

  test("the sheets slide without script, and nothing shows through the one on top", async ({ page }) => {
    await page.goto("/");
    await page.waitForTimeout(500);
    const { writes, through } = await page.evaluate(async () => {
      let writes = 0;
      const watch = new MutationObserver((list) => (writes += list.length));
      document.querySelectorAll(".stage, .fold, .sheet").forEach((el) => watch.observe(el, { attributes: true, attributeFilter: ["style"] }));
      const frame = () => new Promise(requestAnimationFrame);
      const layers = [document.querySelector(".desk")!, ...document.querySelectorAll(".fold")];
      const through: string[] = [];
      for (const [i, layer] of layers.slice(1).entries()) {
        // Halfway over the section before it.
        scrollTo({ top: layer.getBoundingClientRect().top + scrollY - innerHeight / 2, behavior: "instant" });
        await frame();
        await frame();
        for (const y of [0.55, 0.75, 0.95])
          for (const x of [0.1, 0.5, 0.9])
            if (document.elementsFromPoint(innerWidth * x, innerHeight * y).some((el) => layers[i].contains(el))) through.push(`${layer.previousElementSibling!.id} at ${x}, ${y}`);
      }
      return { writes, through };
    });
    expect(writes).toBe(0);
    expect(through).toEqual([]);
  });

  test("headings fade out before they slide under the navbar", async ({ page }) => {
    // In a short window the sections are taller than the screen, so their headings scroll past it.
    await page.setViewportSize({ width: 1175, height: 505 });
    await page.goto("/");
    const title = page.locator("#qa-title");
    const seen = () => title.evaluate((el) => Number(getComputedStyle(el).opacity));
    await page.evaluate(() => document.getElementById("qa")!.scrollIntoView({ behavior: "instant" }));
    await expect.poll(seen).toBe(1);
    await page.evaluate(() => {
      const box = document.getElementById("qa-title")!.getBoundingClientRect();
      window.scrollBy({ top: box.top - 20, behavior: "instant" });
    });
    await expect.poll(seen).toBe(0);
  });

  for (const [width, height] of [[860, 505], [1175, 505], [1175, 600], [1175, 720]]) {
    test(`the three projects fit a ${width}x${height} window`, async ({ page, isMobile }) => {
      test.skip(isMobile, "phones stack the projects");
      await page.setViewportSize({ width, height });
      await page.goto("/?lang=es");
      await page.evaluate(() => document.getElementById("projects")!.scrollIntoView({ behavior: "instant" }));
      for (const name of ["Barber System", "Zaris", "Pet Grooming"])
        await expect(page.locator(".mosaic h3", { hasText: name })).toBeInViewport({ ratio: 1 });
      // Once the cards have risen into place.
      const lowest = () => page.locator(".mosaic a").evaluateAll((els) => Math.max(...els.map((el) => el.getBoundingClientRect().bottom)));
      await expect.poll(lowest).toBeLessThanOrEqual(height);
    });
  }

  test("mobile menu links close the sheet and reach their section", async ({ page, isMobile }) => {
    test.skip(!isMobile, "the menu sheet only exists on small screens");
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    const sheet = page.getByRole("navigation", { name: "Site menu" });
    await sheet.getByRole("link", { name: "Tools" }).click();
    await expect(sheet).toBeHidden();
    await expect(page.locator("#tools-title")).toBeInViewport();
  });

  test("skip link moves focus to the main content", async ({ page, browserName, isMobile }) => {
    test.skip(isMobile, "skip links are a keyboard feature");
    test.skip(browserName === "webkit", "Safari skips links on Tab unless Option is held");
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to content" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();
  });

  test("the name in the navbar goes back to the top", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => window.scrollTo({ top: 3000, behavior: "instant" }));
    await page.getByRole("link", { name: "Cesar Garcia, back to top" }).click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });

  test("tabbing forward and back always brings the focused control into view", async ({ page, isMobile, browserName }) => {
    test.skip(isMobile, "Tab is a keyboard feature");
    test.skip(browserName === "webkit", "Safari skips links on Tab unless Option is held");
    await page.goto("/");
    await page.waitForTimeout(500);
    const main = await page.evaluate(() => {
      document.getElementById("main-content")!.focus();
      return document.querySelectorAll("main a, main button:not([tabindex='-1'])").length;
    });
    const covered: string[] = [];
    for (const key of ["Tab", "Shift+Tab"]) {
      for (let i = 0; i < main; i++) {
        await page.keyboard.press(key);
        await page.waitForTimeout(120);
        // Focus inside the demo scrolls to it, and the laptop takes a moment to glide open.
        if (await page.evaluate(() => !!document.activeElement!.closest(".show"))) await expect(page.locator(".show")).toHaveCSS("transform", "none");
        const hidden = await page.evaluate(() => {
          const el = document.activeElement as HTMLElement;
          if (!el.closest("main") || el.id === "main-content") return "";
          const box = el.getBoundingClientRect();
          const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
          return hit && (el.contains(hit) || hit.contains(el)) ? "" : el.textContent!.trim();
        });
        if (hidden) covered.push(`${key}: ${hidden}`);
      }
    }
    expect(covered).toEqual([]);
  });
});

test.describe("content and actions", () => {
  test("CV link serves a PDF", async ({ page, request }) => {
    await page.goto("/");
    const href = await page.getByRole("link", { name: "Download CV (PDF)" }).getAttribute("href");
    const res = await request.get(href!);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("application/pdf");
  });

  test("external links open safely in a new tab", async ({ page }) => {
    await page.goto("/");
    const unsafe = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLAnchorElement>('a[href^="http"]')]
        .filter((a) => a.target !== "_blank" || !a.rel.includes("noopener"))
        .map((a) => a.href),
    );
    expect(unsafe).toEqual([]);
  });

  test("copy email confirms success", async ({ page, context, browserName }) => {
    test.skip(browserName !== "chromium", "clipboard permissions are Chromium-only in Playwright");
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/#contact");
    await page.getByRole("button", { name: "Copy email" }).click();
    await expect(page.getByRole("status")).toHaveText("Copied to clipboard.");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("@");
  });

  test("copy email falls back to selecting the address when the clipboard fails", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    });
    await page.goto("/#contact");
    await page.getByRole("button", { name: "Copy email" }).click();
    await expect(page.getByRole("status")).toContainText("Couldn’t copy automatically");
    expect(await page.evaluate(() => window.getSelection()?.toString())).toContain("@");
  });
});

test.describe("preferences", () => {
  test("the language switches, is remembered, and a link can ask for it", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.getByRole("button", { name: "Español" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await expect(page.locator("#projects-title")).toHaveText("Lo que he construido");
    await expect(page).toHaveTitle(/crea productos/);
    await page.reload();
    await expect(page.locator("#projects-title")).toHaveText("Lo que he construido");

    // The link wins over the last choice, and a new choice wins over the link.
    await page.goto("/?lang=en");
    await expect(page.locator("#projects-title")).toHaveText("Things I've built");
    await page.getByRole("button", { name: "Español" }).click();
    await page.reload();
    await expect(page.locator("#projects-title")).toHaveText("Lo que he construido");
  });

  test("an unknown language falls back to English", async ({ page }) => {
    await page.goto("/?lang=toString");
    await expect(page.locator("#projects-title")).toHaveText("Things I've built");
  });

  test("browser bar colour matches the page background", async ({ page }) => {
    await page.goto("/");
    const paper = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--color-paper").trim());
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", paper);
  });

  test("reduced motion lays the page out flat, also when it is switched on mid-visit", async ({ page }) => {
    const flat = () =>
      page.evaluate(() => ({
        sheets: [...document.querySelectorAll(".sheet")].map((el) => getComputedStyle(el).position),
        hidden: [...document.querySelectorAll("main *")].filter((el) => getComputedStyle(el).opacity === "0").length,
        cut: [...document.querySelectorAll(".desk, .fold")].filter((el) => getComputedStyle(el).overflowY !== "visible").length,
        demoBelowHero: document.querySelector(".demo")!.getBoundingClientRect().top >= document.querySelector(".hero")!.getBoundingClientRect().bottom,
      }));
    const expected = { sheets: Array(5).fill("relative"), hidden: 0, cut: 0, demoBelowHero: true };
    await page.goto("/");
    await page.evaluate(() => window.scrollTo({ top: 2500, behavior: "instant" }));
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(flat).toEqual(expected);
    await page.reload();
    await expect.poll(flat).toEqual(expected);
  });
});

test.describe("projects", () => {
  for (const [name, href] of [
    ["Barber System", "https://barber-system-ashy.vercel.app"],
    ["Zaris", "https://zaris-mu.vercel.app"],
    ["Pet Grooming", "https://pet-grooming-system-sigma.vercel.app"],
  ]) {
    test(`${name} shows its screenshot and opens in a new tab`, async ({ page }) => {
      await page.goto("/");
      const card = page.locator(".mosaic").getByRole("link", { name });
      await expect(card).toHaveAttribute("href", href);
      await expect(card).toHaveAttribute("target", "_blank");
      const shot = card.locator("img");
      await page.evaluate(() => document.getElementById("projects")!.scrollIntoView({ behavior: "instant" }));
      await expect.poll(() => shot.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1440);
    });
  }

  // The crooked cards this guards against only showed on the built page, which hydrates: serve it on 5173 to check that.
  test("cards lie straight when the page is flat, and settle straight when it moves", async ({ page }) => {
    for (const reducedMotion of ["reduce", "no-preference"] as const) {
      await page.emulateMedia({ reducedMotion });
      await page.goto("/");
      for (const [id, list] of [["projects", ".mosaic"], ["how", ".how__row"]]) {
        await page.evaluate((id) => document.getElementById(id)!.scrollIntoView({ behavior: "instant" }), id);
        await page.waitForTimeout(600);
        if (reducedMotion === "no-preference") {
          // On a phone the list starts lower, so bring it up to where the cards have settled.
          await page.locator(list).evaluate((el) => window.scrollBy({ top: Math.max(0, el.getBoundingClientRect().top - innerHeight * 0.3), behavior: "instant" }));
        }
        const poses = () => page.locator(`${list} > li`).evaluateAll((els) => els.map((el) => getComputedStyle(el).transform).filter((t) => t !== "none" && t !== "matrix(1, 0, 0, 1, 0, 0)"));
        await expect.poll(poses, `${id}, ${reducedMotion}`).toEqual([]);
      }
    }
  });

  test("what a project solved is in sight without touching the card", async ({ page, isMobile }) => {
    const sizes = isMobile ? [[360, 640]] : [[860, 505], [900, 505], [940, 505], [1175, 505], [1280, 720], [1280, 900], [1440, 800], [1440, 900], [860, 720], [860, 900], [1024, 900]];
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      for (const lang of ["en", "es"]) {
        await page.goto(`/?lang=${lang}`);
        await page.evaluate(() => document.getElementById("projects")!.scrollIntoView({ behavior: "instant" }));
        await expect(page.locator(".mosaic__solved")).toHaveCount(3);
        const cut = await page.locator(".mosaic .plate").evaluateAll((plates) =>
          plates.filter((plate) => {
            const card = plate.getBoundingClientRect();
            const title = plate.querySelector("h3")!.getBoundingClientRect();
            const solved = plate.querySelector(".mosaic__solved p")!.getBoundingClientRect();
            const shot = plate.querySelector(".mosaic__shot")!.getBoundingClientRect();
            const sliver = Math.min(shot.width, shot.height) < 80;
            return sliver || solved.height < 15 || title.top < card.top || solved.bottom > card.bottom;
          }).map((plate) => plate.querySelector("h3")!.textContent),
        );
        expect(cut, `${width}x${height} ${lang}`).toEqual([]);
      }
    }
  });
});

test("the storefronts gather into one suite on the way down", async ({ page }) => {
  await page.goto("/");
  const pile = page.getByRole("img", { name: "17 country storefronts, tested by one suite" });
  await expect(pile.locator("> div")).toHaveCount(17);
  await expect(pile).not.toHaveAttribute("data-gathered");
  await page.evaluate(() => document.getElementById("qa")!.scrollIntoView({ behavior: "instant" }));
  await pile.evaluate((el) => {
    const box = el.getBoundingClientRect();
    if (box.top > innerHeight * 0.4) window.scrollBy({ top: box.top - innerHeight * 0.4, behavior: "instant" });
  });
  await expect(pile).toHaveAttribute("data-gathered", "");
  await expect(pile.getByText("1 suite")).toBeVisible();
});

test.describe("tools", () => {
  const lit = (page: Page) => page.locator(".orb[data-lit]");
  const openTools = async (page: Page) => {
    await page.goto("/");
    await page.evaluate(() => document.getElementById("tools")!.scrollIntoView({ behavior: "instant" }));
    await page.waitForTimeout(2500); // the orbs come up from below
  };

  test("an area lights its tools and lets go on a second click", async ({ page }) => {
    await openTools(page);
    const areas = page.getByRole("group", { name: "Areas" });
    const api = areas.getByRole("button", { name: "API" });
    await api.click();
    await expect(api).toHaveAttribute("aria-pressed", "true");
    await expect(lit(page)).toHaveText(["Postman", "REST", "SOAP", "cXML"]);
    await page.waitForTimeout(700); // on a phone the row of areas slides to the chosen one
    await api.click();
    await expect(lit(page)).toHaveCount(0);
    await expect(areas.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
  });

  test("clicking an orb picks its area; clicking outside or Escape lets it go", async ({ page }) => {
    await openTools(page);
    const pickJira = async () => {
      const box = (await page.locator(".orb", { hasText: "Jira" }).boundingBox())!;
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await expect(lit(page)).toHaveText(["Jira", "Confluence", "ServiceNow"]);
    };
    await pickJira();
    await page.locator("#tools-title").click();
    await expect(lit(page)).toHaveCount(0);
    await page.waitForTimeout(800);
    await pickJira();
    await page.keyboard.press("Escape");
    await expect(lit(page)).toHaveCount(0);
  });

  test("an orb thrown away and brought back doesn't pick its area", async ({ page, isMobile }) => {
    test.skip(isMobile, "dragged with a mouse");
    await openTools(page);
    const box = (await page.locator(".orb", { hasText: "Jira" }).boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 150, y - 60, { steps: 5 });
    await page.mouse.move(x, y, { steps: 5 });
    await page.mouse.up();
    await expect(page.locator(".orb[data-held]")).toHaveCount(0);
    await expect(lit(page)).toHaveCount(0);
  });

  test("every orb stays inside the field and none sits on another", async ({ page }) => {
    await openTools(page);
    await page.waitForTimeout(2000);
    const problems = await page.evaluate(() => {
      const field = document.querySelector(".field")!.getBoundingClientRect();
      const orbs = [...document.querySelectorAll(".orb")].map((el) => ({ name: el.textContent, box: el.getBoundingClientRect() }));
      const out = orbs.filter(({ box }) => box.left < field.left - 1 || box.right > field.right + 1 || box.top < field.top - 1 || box.bottom > field.bottom + 1);
      const overlapping = orbs.flatMap((a, i) =>
        orbs.slice(i + 1).filter((b) => {
          const gap = Math.hypot(a.box.x + a.box.width / 2 - b.box.x - b.box.width / 2, a.box.y + a.box.height / 2 - b.box.y - b.box.height / 2);
          return gap < (a.box.width + b.box.width) / 2 - 4;
        }).map((b) => `${a.name} over ${b.name}`),
      );
      return [...out.map(({ name }) => `${name} is outside`), ...overlapping];
    });
    expect(problems).toEqual([]);
  });
});

test.describe("Checkpoint demo", () => {
  const selectedTab = (page: Page) => page.locator('.cp-tab[aria-selected="true"]');

  // About 9 s of fake time.
  async function letRun(page: Page) {
    await page.waitForTimeout(200);
    await page.clock.runFor(9_000);
  }

  test("tabs switch scenes by click and by arrow keys", async ({ page }) => {
    await openDemo(page);
    const tabs = page.getByRole("tablist", { name: "Checkpoint demo scenes" }).getByRole("tab");
    await expect(tabs).toHaveCount(5);
    await page.getByRole("tab", { name: "Ticket" }).click();
    await expect(page.getByRole("tab", { name: "Ticket" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tabpanel")).toHaveAttribute("aria-labelledby", "cp-tab-ticket");
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("tab", { name: "Board" })).toBeFocused();
    await expect(page.getByRole("tab", { name: "Board" })).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("tab", { name: "Runs" })).toHaveAttribute("aria-selected", "true");
  });

  test("autoplays through scenes and the pause button holds it", async ({ page, browserName, isMobile }) => {
    test.skip(browserName !== "chromium" || isMobile, "timing check runs once, on desktop Chromium");
    test.setTimeout(45_000);
    await openDemo(page);
    await expect(selectedTab(page)).toHaveText("Runs");
    await expect(selectedTab(page)).toHaveText("Trace", { timeout: 12_000 });
    await page.getByRole("button", { name: "Pause demo" }).click();
    await page.waitForTimeout(8_500);
    await expect(selectedTab(page)).toHaveText("Trace");
    await page.getByRole("button", { name: "Play demo" }).click();
    await expect(selectedTab(page)).toHaveText("AI assistant", { timeout: 12_000 });
  });

  test("keyboard focus holds the autoplay, and a clicked scene stays until Play", async ({ page, browserName, isMobile }) => {
    test.skip(browserName !== "chromium" || isMobile, "keyboard behaviour, checked once on desktop Chromium");
    // A fake clock: scenes last about 7 s and runFor() plays them out at once.
    await page.clock.install();
    await openDemo(page);
    const tab = (name: string) => page.getByRole("tab", { name });
    await expect(page.locator(".cp:not([data-paused])")).toHaveCount(1);

    // Focus sits on the demo itself after "See it running"; its tabs are the next stop.
    await page.locator("#demo").focus();
    await page.keyboard.press("Tab");
    await expect(tab("Runs")).toBeFocused();
    await letRun(page);
    await expect(selectedTab(page)).toHaveText("Runs");
    await page.keyboard.press("ArrowRight");
    await expect(tab("Trace")).toBeFocused();
    await letRun(page);
    await expect(selectedTab(page)).toHaveText("Trace");

    // Pressing Play is an explicit request, so it wins over the focus hold.
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await letRun(page);
    await expect(selectedTab(page)).toHaveText("AI assistant");

    // Focus leaving the demo lets it run again.
    await page.keyboard.press("Shift+Tab");
    await expect(tab("AI assistant")).toBeFocused();
    await page.locator("#demo").focus();
    await letRun(page);
    await expect(selectedTab(page)).toHaveText("Ticket");

    // A clicked scene plays once and stays on its last frame, and Play carries on from there.
    await tab("Runs").click();
    await expect(page.getByRole("button", { name: "Pause demo" })).toBeVisible();
    await letRun(page);
    await letRun(page);
    await expect(selectedTab(page)).toHaveText("Runs");
    await expect(page.locator(".cp-count")).toContainText("54 / 55 passed");
    await page.getByRole("button", { name: "Play demo" }).click();
    await expect(selectedTab(page)).toHaveText("Trace");
    await letRun(page);
    await expect(selectedTab(page)).toHaveText("AI assistant");
  });

  test("leaving with the keyboard does not override the pause button", async ({ page, browserName, isMobile }) => {
    test.skip(browserName !== "chromium" || isMobile, "keyboard behaviour, checked once on desktop Chromium");
    await page.clock.install();
    await openDemo(page);
    await page.getByRole("button", { name: "Pause demo" }).focus();
    await page.keyboard.press("Enter");
    await page.locator("#demo").focus();
    await letRun(page);
    await expect(selectedTab(page)).toHaveText("Runs");
  });

  test("with reduced motion it holds still and shows each scene's end state", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openDemo(page);
    await expect(page.locator(".cp-row[data-state='failed']")).toBeVisible();
    await expect(page.locator(".cp-count")).toContainText("54 / 55 passed");
    await expect(page.locator(".cp-cursor")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Pause demo" })).toHaveCount(0);
    await page.waitForTimeout(8_000);
    await expect(selectedTab(page)).toHaveText("Runs");
    await page.getByRole("tab", { name: "Ticket" }).click();
    await expect(page.locator(".cp-toast")).toContainText("QA-1432 created");
    // The failing request is the point of the Trace scene, so its still frame must show it.
    await page.getByRole("tab", { name: "Trace" }).click();
    await expect(page.locator(".cp-net__row[data-bad]")).toHaveCSS("opacity", "1");
  });

  test("it pauses once the first section covers it", async ({ page }) => {
    await openDemo(page);
    await expect(page.locator(".cp:not([data-paused])")).toHaveCount(1);
    await page.evaluate(() => document.getElementById("projects")!.scrollIntoView({ behavior: "instant" }));
    await expect(page.locator(".cp[data-paused]")).toHaveCount(1);
  });

  test("its text stays readable at this viewport's size", async ({ page, isMobile }) => {
    // The window's height sets the demo's size, so a short desktop window shows it smaller.
    if (!isMobile) await page.setViewportSize({ width: 1440, height: 900 });
    await openDemo(page);
    for (const name of ["Runs", "Trace", "AI assistant", "Ticket", "Board"]) {
      await page.getByRole("tab", { name }).click();
      await page.waitForTimeout(300);
      // Smallest text on screen: font size times the stage's scale, for visible text only.
      const smallest = await page.evaluate(() => {
        const scale = Number(getComputedStyle(document.querySelector(".cp-stage")!).getPropertyValue("--s")) || 1;
        const sizes = [...document.querySelectorAll<HTMLElement>(".cp-stage *")]
          .filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()) && el.offsetWidth > 0)
          .map((el) => parseFloat(getComputedStyle(el).fontSize) * scale);
        return Math.min(...sizes);
      });
      expect(smallest, `${name} scene`).toBeGreaterThanOrEqual(10);
    }
  });
});
