import { test, expect } from "@playwright/test";

for (const width of [320, 390, 768, 1440])
  test(`native typography keeps its markup, wrapping and height at ${width}px`, async ({
    browser,
    page,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const staticPage = await context.newPage();
    const selectors = [
      "#about-title",
      "#capabilities-title",
      "#about [data-panel]:nth-of-type(2) h3",
      ".skills-usual h3",
      "#contact-title",
    ];
    await page.setViewportSize({ width, height: 900 });
    await staticPage.setViewportSize({ width, height: 900 });
    await Promise.all([
      page.goto("/#about"),
      staticPage.goto("http://127.0.0.1:4322/"),
    ]);
    await Promise.all([
      page.evaluate(() => document.fonts.ready),
      staticPage.evaluate(() => document.fonts.ready),
    ]);
    for (const selector of selectors) {
      const natural = await staticPage.locator(selector).evaluate((el) => ({
        html: el.innerHTML,
        height: (el as HTMLElement).offsetHeight,
        lineHeight: getComputedStyle(el).lineHeight,
      }));
      await page.locator(selector).scrollIntoViewIfNeeded();
      const animated = await page.locator(selector).evaluate((el) => ({
        html: el.innerHTML,
        height: (el as HTMLElement).offsetHeight,
        lineHeight: getComputedStyle(el).lineHeight,
      }));
      // This one grows with the window, so only its lines have to match.
      const grows = selector === ".skills-usual h3";
      const lines = ({ html, height, lineHeight }: typeof natural) => ({
        html,
        lines: Math.round(height / parseFloat(lineHeight)),
      });
      expect(
        grows ? lines(animated) : animated,
        `${selector} at ${width}`,
      ).toEqual(grows ? lines(natural) : natural);
    }
    await expect(page.locator(".text-word, .text-mask")).toHaveCount(0);
    await context.close();
  });

test("mobile viewport stays at scale one throughout scrolling", async ({
  browser,
}) => {
  test.setTimeout(60000);
  const context = await browser.newContext({
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  for (const width of [320, 360, 390, 430, 600, 768, 820, 1024]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("http://127.0.0.1:4322/#about");
    await expect(page.locator("html")).toHaveAttribute(
      "data-journey-motion",
      "true",
    );
    for (const fraction of [0, 0.15, 0.4, 0.7, 1, 0]) {
      await page.evaluate(
        (fraction) =>
          window.scrollTo({
            top:
              (document.documentElement.scrollHeight - innerHeight) * fraction,
            behavior: "instant",
          }),
        fraction,
      );
      await page.evaluate(
        () =>
          new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      );
      const dimensions = await page.evaluate(() => ({
        width: document.documentElement.clientWidth,
        scroll: document.documentElement.scrollWidth,
        inner: innerWidth,
        scale: visualViewport!.scale,
      }));
      expect(dimensions.width).toBe(width);
      expect(
        dimensions.scroll,
        `scroll width at ${width}, ${fraction}`,
      ).toBeLessThanOrEqual(width + 1);
      expect(dimensions.inner).toBe(width);
      expect(dimensions.scale).toBe(1);
    }
  }
  await context.close();
});

test("text stays settled on reentry and responsive rebuilds do not accumulate observers", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const live = { intersection: 0, resize: 0 };
    Object.assign(window, { liveMotionObservers: live });
    const IO = IntersectionObserver;
    const RO = ResizeObserver;
    window.IntersectionObserver = class extends IO {
      alive = true;
      constructor(...args: ConstructorParameters<typeof IO>) {
        super(...args);
        live.intersection++;
      }
      disconnect() {
        if (this.alive) live.intersection--;
        this.alive = false;
        super.disconnect();
      }
    };
    window.ResizeObserver = class extends RO {
      alive = true;
      constructor(...args: ConstructorParameters<typeof RO>) {
        super(...args);
        live.resize++;
      }
      disconnect() {
        if (this.alive) live.resize--;
        this.alive = false;
        super.disconnect();
      }
    };
  });
  await page.goto("/#about");
  const paragraph = page
    .locator(".story-chapter > div > p:not(.eyebrow)")
    .first();
  await paragraph.scrollIntoViewIfNeeded();
  await expect(paragraph).toHaveAttribute("data-text-state", "settled");
  const baseline = await page.evaluate(
    () =>
      (window as unknown as { liveMotionObservers: object })
        .liveMotionObservers,
  );
  const tags = page.locator(".project-card .tags").first();
  await tags.scrollIntoViewIfNeeded();
  await expect(tags).toHaveAttribute("data-text-state", "settled");
  await paragraph.scrollIntoViewIfNeeded();
  await expect(paragraph).toHaveAttribute("data-text-state", "settled");
  await tags.scrollIntoViewIfNeeded();
  await expect(tags).toHaveAttribute("data-text-state", "settled");
  for (let repeat = 0; repeat < 3; repeat++) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.selectOption("#motion-preference", "reduced");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.selectOption("#motion-preference", "full");
  }
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as unknown as { liveMotionObservers: object })
            .liveMotionObservers,
      ),
    )
    .toEqual(baseline);
});
