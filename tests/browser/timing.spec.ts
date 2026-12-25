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

test("motion ordinary text is hidden before arrival and metadata stays calm on re-entry", async ({
  page,
}) => {
  await page.goto("/projects/");
  const tags = page.locator(".project-card .tags").last();
  await expect(tags).toHaveAttribute("data-text-state", "pending");
  await expect(tags).toHaveCSS("opacity", "0");
  await tags.scrollIntoViewIfNeeded();
  await expect(tags).toHaveAttribute("data-text-state", "settled");
  await expect(tags).toHaveCSS("transform", "none");
  await scroll(page, 0);
  await tags.scrollIntoViewIfNeeded();
  await expect(tags).toHaveAttribute("data-text-state", "settled");
  await page.waitForTimeout(1000);
  await expect(tags).toHaveCSS("transform", "none");
  await expect(tags).toHaveCSS("opacity", "1");
});
