import { test, expect, type Page } from "@playwright/test";

const scroll = async (page: Page, top: number) => {
  await page.evaluate(
    (top) => window.scrollTo({ top, behavior: "instant" }),
    top,
  );
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
};

test("text entrances stay within the viewport for their entire animation", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.assign(window, { widestFrame: 0 });
    const state = window as unknown as { widestFrame: number };
    const start = performance.now();
    const sample = () => {
      state.widestFrame = Math.max(
        state.widestFrame,
        document.documentElement.scrollWidth,
      );
      if (performance.now() - start < 1900) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  for (const width of [390, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ["/resume/", "/projects/", "/projects/salapiya/"]) {
      await page.goto(route);
      await page.waitForTimeout(2000);
      expect(
        await page.evaluate(
          () => (window as unknown as { widestFrame: number }).widestFrame,
        ),
        `${route} at ${width}`,
      ).toBeLessThanOrEqual(width + 1);
    }
  }
});

test("motion pre-paint gate covers a delayed import and late imports never reset visible text", async ({
  page,
}) => {
  for (const delay of [650, 1800]) {
    // The short delay lasts until the first checks are done, so a busy machine
    // can't miss it.
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/portfolio.*.js", async (route) => {
      if (delay === 650) await held;
      else await new Promise((resolve) => setTimeout(resolve, delay));
      await route.continue();
    });
    await page.goto(`/?delay=${delay}#home`, { waitUntil: "domcontentloaded" });
    const title = page.locator("#contact-title");
    if (delay === 650) {
      await expect(page.locator("html")).toHaveAttribute(
        "data-motion-boot",
        "pending",
      );
      await expect(title).toHaveCSS("opacity", "0");
      release();
      await expect(title).toHaveAttribute("data-text-state", "pending");
      await expect(title).toHaveCSS("opacity", "0");
    } else {
      await expect(page.locator("html")).not.toHaveAttribute(
        "data-motion-boot",
        { timeout: 1700 },
      );
      await expect(title).toHaveCSS("opacity", "1");
      await expect(title).toHaveAttribute("data-text-state", "settled");
      await expect(title).toHaveCSS("opacity", "1");
    }
    await page.unrouteAll({ behavior: "wait" });
  }
});

test("motion ordinary text is hidden before arrival and stays calm on re-entry", async ({
  page,
}) => {
  await page.goto("/");
  const link = page.locator(".email-link");
  await expect(link).toHaveAttribute("data-text-state", "pending");
  await expect(link).toHaveCSS("opacity", "0");
  await link.scrollIntoViewIfNeeded();
  await expect(link).toHaveAttribute("data-text-state", "settled");
  await expect(link).toHaveCSS("transform", "none");
  await scroll(page, 0);
  await link.scrollIntoViewIfNeeded();
  await expect(link).toHaveAttribute("data-text-state", "settled");
  await page.waitForTimeout(1000);
  await expect(link).toHaveCSS("transform", "none");
  await expect(link).toHaveCSS("opacity", "1");
});

for (const [when, start, stays] of [
  ["at the top", "/", true],
  ["after scrolling", "/", false],
  ["after a link", "/", false],
  ["at my work", "/#work", false],
  ["at my desk", "/#about", false],
] as const)
  test(`motion a very late script never moves the page twice ${when}`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    let release = () => {};
    const late = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/_astro/*.js", async (route) => {
      await late;
      await route.continue();
    });
    await page.addInitScript(() => {
      const heights: number[] = [];
      Object.assign(window, { heights });
      const look = () => {
        if (document.body) {
          const height = document.documentElement.scrollHeight;
          // The words of a control or two come with the script.
          if (Math.abs(height - (heights.at(-1) ?? 0)) > innerHeight)
            heights.push(height);
        }
        requestAnimationFrame(look);
      };
      look();
    });
    await page.goto(start, { waitUntil: "commit" });
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-scenes", "on");
    // Past the time a page that's in use is given.
    await page.waitForTimeout(5600);
    if (when === "after scrolling") {
      await expect(html).toHaveAttribute("data-scenes", "on");
      await page.mouse.move(300, 300);
      await page.mouse.wheel(0, 400);
    }
    if (when === "after a link")
      await page.getByRole("link", { name: "See my work" }).click();
    if (stays) await expect(html).toHaveAttribute("data-scenes", "on");
    else await expect(html).not.toHaveAttribute("data-scenes");
    if (when === "after scrolling")
      // Back at the top, it's still the page that was being read.
      await page.evaluate(() =>
        window.scrollTo({ top: 0, behavior: "instant" }),
      );
    if (when === "at my work" || when === "after a link")
      await expect(page.locator("#capabilities-title")).toBeInViewport();
    if (when === "at my desk") {
      // Edge only goes to the link's place once the script is there, others before.
      const off = () =>
        page.evaluate(
          () => document.querySelector("#about")!.getBoundingClientRect().top,
        );
      await expect.poll(async () => Math.abs(await off())).toBeLessThan(150);
    }
    release();
    await expect(html).toHaveAttribute("data-journey-motion", "true");
    if (stays) {
      // The sketch is finished by the line, from the start.
      const sweep = () =>
        page
          .locator("[data-landing-field]")
          .evaluate((el) =>
            parseFloat(el.style.getPropertyValue("--sweep") || "0"),
          );
      expect(await sweep()).toBeLessThan(50);
      await expect.poll(sweep, { timeout: 15000 }).toBeGreaterThan(60);
      await expect(html).toHaveAttribute("data-scenes", "on");
    } else await expect(html).not.toHaveAttribute("data-scenes");
    if (when === "at my work" || when === "after a link")
      await expect(page.locator("#capabilities-title")).toBeInViewport();
    expect(
      await page.evaluate(
        () => (window as unknown as { heights: number[] }).heights.length,
      ),
    ).toBeLessThanOrEqual(stays ? 1 : 2);
  });

test("a failed script shows the plain page right away", async ({ page }) => {
  await page.route("**/_astro/*.js", (route) => route.abort());
  await page.goto("/");
  await expect(page.locator("html")).not.toHaveAttribute("data-scenes", {
    timeout: 2500,
  });
  await expect(page.locator(".landing-portrait img").first()).toBeVisible();
});
