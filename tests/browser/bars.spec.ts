import { test, expect, type Page } from "@playwright/test";

const ready = (page: Page) =>
  expect(page.locator("html")).toHaveAttribute("data-journey-motion", "true");
const go = (page: Page, top: number) =>
  page.evaluate((top) => scrollTo({ top, behavior: "instant" }), top);
const menu = (page: Page) =>
  page.getByRole("navigation", { name: "Main navigation" });
/** How far the line along the bar has come. */
const tip = (page: Page) =>
  page
    .locator("[data-bar-line]")
    .evaluate((line) => line.getBoundingClientRect().right);

for (const [width, height] of [
  [1700, 955],
  [390, 844],
] as const)
  test(`motion the bar's line follows the scroll at ${width}×${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await ready(page);
    const end = await page.evaluate(
      () => document.documentElement.scrollHeight - innerHeight,
    );
    for (const share of [0, 0.2, 0.45, 0.7, 1, 0.6, 0.1]) {
      await go(page, end * share);
      await expect
        .poll(async () => Math.abs((await tip(page)) - width * share))
        .toBeLessThan(2);
    }
    // Nothing else is on it.
    expect(
      await menu(page)
        .getByRole("link")
        .evaluateAll((links) =>
          links.map((link) => getComputedStyle(link, "::after").content),
        ),
    ).toEqual(["none", "none", "none", "none"]);
    // My logo goes back to the landing without loading it again.
    await page.evaluate(() => Object.assign(window, { same: true }));
    await page.locator(".wordmark").click();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    expect(await page.evaluate(() => "same" in window)).toBe(true);
  });

test("the bar has the colour of the section under it", async ({ page }) => {
  test.setTimeout(60000);
  const night = "rgb(27, 14, 53)";
  const wall = "rgb(241, 235, 253)";
  for (const held of [true, false]) {
    await page.goto("/");
    await page.selectOption("#motion-preference", held ? "full" : "reduced");
    if (held) await ready(page);
    const bar = page.locator(".site-header");
    for (const [place, share, colour] of [
      ["#about", 1.6, wall],
      ["#capabilities", 2, night],
      ["#pull-request", -0.4, night],
      ["#pull-request", 0.3, wall],
      ["#capabilities", 2, night],
      ["#about", 1.6, wall],
      ["#contact", 0.1, wall],
    ] as const) {
      if (!held && share < 0) continue;
      await page.evaluate(
        ([place, share]) =>
          scrollTo({
            top:
              document.querySelector<HTMLElement>(place)!.offsetTop +
              // The plain page is shorter.
              innerHeight *
                (document.documentElement.dataset.scenes
                  ? share
                  : Math.min(share, 0.1)),
            behavior: "instant",
          }),
        [place, share] as const,
      );
      await expect(bar, `${place} ${share}`).toHaveCSS(
        "background-color",
        colour,
      );
      await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
        "content",
        colour === night ? "#1b0e35" : "#f1ebfd",
      );
    }
  }
});

test("the phone menu is one row in the middle", async ({ page }) => {
  for (const path of ["/", "/resume/", "/projects/", "/projects/salapiya/"])
    for (const width of [320, 390, 600]) {
      await page.setViewportSize({ width, height: 700 });
      await page.goto(path);
      const row = await page.evaluate(() => {
        const box = (part: Element) => part.getBoundingClientRect();
        const links = [...document.querySelectorAll(".site-header a")].map(box);
        return {
          left: box(document.querySelector(".wordmark path")!).left,
          right: innerWidth - links.at(-1)!.right,
          height: box(document.querySelector(".site-header")!).height,
          apart: Math.min(
            ...links.slice(1).map((link, i) => link.left - links[i]!.right),
          ),
          low: Math.min(...links.map((link) => link.height)),
          rows: new Set(links.map((link) => link.top + link.height / 2)).size,
          wide: document.documentElement.scrollWidth - innerWidth,
        };
      });
      const at = `${path} at ${width}px`;
      expect(Math.abs(row.left - row.right), at).toBeLessThan(3);
      expect(row.left, at).toBeGreaterThan(8);
      expect(row.height, at).toBe(60);
      expect(row.apart, at).toBeGreaterThan(5);
      expect(row.low, at).toBeGreaterThanOrEqual(44);
      expect(row.rows, at).toBe(1);
      expect(row.wide, at).toBe(0);
    }
});

test("every page has the same footer, also without motion or scripts", async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(60000);
  const plain = await browser.newContext({ baseURL, javaScriptEnabled: false });
  for (const where of [page, await plain.newPage()])
    for (const path of ["/", "/resume/", "/projects/", "/projects/salapiya/"])
      for (const width of [320, 390, 820, 1700]) {
        const at = `${path} at ${width}px`;
        await where.setViewportSize({ width, height: 900 });
        await where.goto(path);
        const footer = where.locator("[data-site-footer]");
        for (const [name, href] of [
          ["Rendel Abainza, portfolio home", path === "/" ? "/#home" : "/"],
          ["About", "/#about"],
          ["Work", "/#work"],
          ["Résumé", "/resume/"],
          ["Contact", "/#contact"],
          ["GitHub", /github\.com/],
          ["LinkedIn", /linkedin\.com/],
          ["Email", /^mailto:/],
          ["Back to top", path === "/" ? "/#home" : "#main-content"],
        ] as const) {
          const link = footer.getByRole("link", { name, exact: true });
          await expect(link, at).toHaveAttribute("href", href);
          const box = (await link.boundingBox())!;
          expect(box.height, `${name}, ${at}`).toBeGreaterThanOrEqual(44);
          expect(box.x, `${name}, ${at}`).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width, `${name}, ${at}`).toBeLessThan(width);
        }
        // It's the last thing on the page.
        const { gap, over } = await footer.evaluate((footer) => ({
          gap:
            document.documentElement.scrollHeight -
            (footer.getBoundingClientRect().bottom + scrollY),
          over: document.documentElement.scrollWidth - innerWidth,
        }));
        expect(Math.abs(gap), at).toBeLessThan(3);
        expect(over, at).toBeLessThanOrEqual(0);
      }
  await plain.close();
});

for (const motion of ["full", "reduced"])
  test(`Contact fills the screen, so the footer takes more scrolling: ${motion}`, async ({
    page,
  }) => {
    await page.addInitScript(
      (motion) => localStorage.setItem("portfolio-motion-preference", motion),
      motion,
    );
    for (const [width, height] of [
      [390, 844],
      [820, 1100],
      [1280, 680],
      [1700, 955],
      [2560, 1300],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto("/");
      if (motion === "full") await ready(page);
      await menu(page).getByRole("link", { name: "Contact" }).click();
      const places = () =>
        page.evaluate(() => {
          const of = (selector: string) =>
            document.querySelector(selector)!.getBoundingClientRect();
          return {
            top: Math.abs(of("#contact").top),
            footer: of("[data-site-footer]").top - innerHeight,
            under: of("#contact-title").top - of(".site-header").bottom,
          };
        });
      const size = `${width}×${height}`;
      await expect
        .poll(async () => (await places()).top, { message: size })
        .toBeLessThan(2);
      const { footer, under } = await places();
      expect(footer, size).toBeGreaterThanOrEqual(0);
      expect(under, size).toBeGreaterThan(0);
    }
  });

test("motion the footer's links slide to their sections", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await ready(page);
  const footer = page.locator("[data-site-footer]");
  for (const name of ["About", "Work", "Contact"]) {
    await go(page, 1e6);
    await footer.getByRole("link", { name, exact: true }).click();
    await expect(menu(page).getByRole("link", { name })).toHaveAttribute(
      "aria-current",
      "location",
    );
    await expect(page.locator("html[data-travel]")).toHaveCount(0);
  }
  await go(page, 1e6);
  await footer.getByRole("link", { name: "Back to top" }).click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});
