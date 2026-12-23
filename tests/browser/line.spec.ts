import { test, expect, type Page } from "@playwright/test";

const sizes = [
  [320, 568],
  [360, 640],
  [390, 844],
  [430, 932],
  [768, 1024],
  [1024, 768],
  [1280, 680],
  [1440, 900],
  [1920, 1080],
] as const;

/** Where each About panel comes to rest, as a share of the scene. */
const rests = [900, 2050, 3450].map((time) => time / 3700);

/** The scene is being played, not just laid out. */
const ready = (page: Page) =>
  expect(page.locator("html")).toHaveAttribute("data-journey-motion", "true");

const line = (page: Page) =>
  page.getByRole("slider", { name: /compared with the build/ });
const sweep = (page: Page) =>
  page
    .locator("[data-landing-field]")
    .evaluate((el) => parseFloat(el.style.getPropertyValue("--sweep")));

/** The line has crossed the page and settled back to its resting place. */
const settled = async (page: Page) => {
  await ready(page);
  let last = -1;
  await expect
    .poll(
      async () => {
        const now = await sweep(page);
        const still = now === last && now > 50 && now < 100;
        last = now;
        return still;
      },
      { intervals: [300], timeout: 12000 },
    )
    .toBe(true);
};

const scrollAbout = async (page: Page, progress: number) => {
  await page.evaluate((progress) => {
    const about = document.querySelector<HTMLElement>("#about")!;
    const lead = innerHeight * 0.55;
    window.scrollTo({
      top:
        about.offsetTop -
        lead +
        (about.offsetHeight - innerHeight + lead) * progress,
      behavior: "instant",
    });
  }, progress);
  // The scene eases to the scroll position, so wait until it stops moving.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const moving = [
          document.querySelector("[data-about-world]")!,
          ...document.querySelectorAll("#about path.line"),
        ];
        let last = "";
        let still = 0;
        const check = () => {
          const now = moving
            .map(
              (el) =>
                `${el.getAttribute("style")}${el.getAttribute("stroke-dasharray")}`,
            )
            .join();
          still = now === last ? still + 1 : 0;
          last = now;
          if (still > 5) resolve();
          else requestAnimationFrame(check);
        };
        check();
      }),
  );
};

/** Text the visible part of a line runs through, plus text cut off by the screen. */
const problems = (page: Page, scope: string) =>
  page.evaluate((scope) => {
    const root = document.querySelector(scope)!;
    const found: string[] = [];
    const header = document
      .querySelector(".site-header")!
      .getBoundingClientRect().bottom;
    const boxes: { text: string; rect: DOMRect }[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const text = walker.currentNode.textContent!.trim();
      if (!text) continue;
      const range = document.createRange();
      range.selectNodeContents(walker.currentNode);
      for (const rect of range.getClientRects())
        boxes.push({ text: text.slice(0, 40), rect });
    }
    for (const { text, rect } of boxes)
      if (
        rect.left < 0 ||
        rect.right > innerWidth + 1 ||
        rect.top < header ||
        rect.bottom > innerHeight
      )
        found.push(`cut off: ${text}`);
    const paths = root
      .closest(".landing-layer, .scene")!
      .querySelectorAll<SVGPathElement>("path.line");
    for (const path of paths) {
      if (!path.getAttribute("d")) continue;
      const matrix = path.getScreenCTM()!;
      const length = path.getTotalLength();
      for (let at = 0; at <= length; at += Math.max(2, length / 400)) {
        const point = path.getPointAtLength(at).matrixTransform(matrix);
        const hit = boxes.find(
          ({ rect }) =>
            point.x > rect.left &&
            point.x < rect.right &&
            // Line boxes are taller than the letters in them.
            point.y > rect.top + rect.height * 0.2 &&
            point.y < rect.bottom - rect.height * 0.2,
        );
        if (hit) {
          found.push(`line crosses: ${hit.text}`);
          break;
        }
      }
    }
    return [...new Set(found)];
  }, scope);

for (const [width, height] of sizes)
  test(`landing introduces the person clearly at ${width}×${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto(`/?size=${width}`);
    await page.evaluate(() => document.fonts.ready);
    await settled(page);
    await expect(page.locator("h1")).toHaveText("Rendel Abainza");
    expect(await problems(page, ".landing-finished .landing-words")).toEqual(
      [],
    );
    const layout = await page.evaluate(() => {
      const box = (selector: string) =>
        document.querySelector(selector)!.getBoundingClientRect();
      const button = box("a.build-button");
      const portrait = box(".landing-finished .landing-portrait");
      const words = box(".landing-finished .landing-words");
      const line = box("[data-landing-sweep]");
      const x = line.left + line.width / 2;
      return {
        stacked: matchMedia("(max-width: 47.99rem), (max-aspect-ratio: 1/1)")
          .matches,
        bodyOff: Math.abs(portrait.left + portrait.width / 2 - innerWidth / 2),
        // The code window behind: centred, on screen, and no higher than the
        // ears, which are about a fifth of the way down the photo.
        backdrop: (() => {
          const frame = box(".landing-finished .piece-wide [data-fill]");
          return {
            off: Math.abs(frame.left + frame.width / 2 - innerWidth / 2),
            left: frame.left,
            top: (frame.top - portrait.top) / portrait.height,
          };
        })(),
        offCentre: Math.abs(button.left + button.width / 2 - innerWidth / 2),
        buttonBottom: innerHeight - button.bottom,
        shown: Math.min(innerHeight, words.top) - portrait.top,
        cut: [...document.querySelectorAll(".site-header nav a")]
          .map((link) => link.getBoundingClientRect())
          .some((link) => x > link.left && x < link.right),
      };
    });
    expect(layout.cut, "the resting line cuts a menu item").toBe(false);
    expect(layout.buttonBottom).toBeGreaterThan(8);
    if (layout.stacked) {
      expect(layout.offCentre).toBeLessThan(2);
      expect(layout.bodyOff).toBeLessThan(2);
      expect(layout.backdrop.off).toBeLessThan(2);
      expect(layout.backdrop.left).toBeGreaterThan(4);
      expect(layout.backdrop.top).toBeGreaterThan(0.18);
      expect(layout.backdrop.top).toBeLessThan(0.27);
      expect(layout.shown).toBeGreaterThan(100);
    }
  });

test("motion landing builds itself once, without replaying across breakpoints", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await settled(page);
  for (const width of [390, 820, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(150);
    expect(await sweep(page), `at ${width}`).toBeGreaterThan(50);
  }
});

test("motion landing line can be dragged, used by keyboard, and finished by scrolling", async ({
  page,
}) => {
  await page.goto("/");
  await settled(page);
  const handle = (await line(page).locator("span").boundingBox())!;
  const y = handle.y + handle.height / 2;
  await page.mouse.move(handle.x + handle.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(300, y, { steps: 6 });
  await page.mouse.up();
  expect(await sweep(page)).toBeCloseTo((300 / 1440) * 100, 0);
  // Letting go releases it.
  await page.mouse.move(900, y);
  expect(await sweep(page)).toBeCloseTo((300 / 1440) * 100, 0);

  await line(page).focus();
  await page.keyboard.press("End");
  await expect(line(page)).toHaveAttribute("aria-valuenow", "100");
  await page.keyboard.press("ArrowLeft");
  await expect(line(page)).toHaveAttribute("aria-valuenow", "95");
  await page.keyboard.press("Home");
  await expect(line(page)).toHaveAttribute("aria-valuenow", "0");

  // The build layer never gets in the way of the real button beneath it.
  const button = page.getByRole("link", { name: "See my work" });
  await expect(button).toHaveCount(1);
  const end = await page
    .locator("#home")
    .evaluate((el) => (el as HTMLElement).offsetHeight - innerHeight);
  const go = (top: number) =>
    page.evaluate((top) => scrollTo({ top, behavior: "instant" }), top);
  await go(end * 0.5);
  await expect.poll(() => sweep(page)).toBe(100);
  await go(0);
  await expect.poll(() => sweep(page)).toBe(0);
  await button.click();
  await expect(page).toHaveURL(/#work$/);
});

for (const [width, height] of sizes)
  test(`motion About keeps its words clear of the line at ${width}×${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    // No #about here: the browser may jump back to a hash after the test scrolls.
    await page.goto(`/?about=${width}`);
    await page.evaluate(() => document.fonts.ready);
    await ready(page);
    for (const [index, rest] of rests.entries()) {
      await scrollAbout(page, rest);
      const words = `[data-panel]:nth-of-type(${index + 1}) .about-words`;
      expect(
        await problems(page, words),
        `panel ${index + 1} at ${width}×${height}`,
      ).toEqual([]);
      for (const child of await page.locator(`${words} > *`).all())
        await expect(child).toHaveCSS("opacity", "1");
    }
  });

test("motion About plays forwards and backwards to the same picture", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await ready(page);
  const state = () =>
    page.evaluate(() => ({
      world:
        document.querySelector<HTMLElement>("[data-about-world]")!.style
          .transform,
      fills: [...document.querySelectorAll("[data-fill]")].map((el) =>
        Number(getComputedStyle(el).opacity).toFixed(2),
      ),
      lines: [...document.querySelectorAll("#about path.line")].map((el) =>
        el.getAttribute("stroke-dasharray"),
      ),
    }));
  const forwards = [];
  for (const at of [0.1, 0.3, 0.55, 0.95]) {
    await scrollAbout(page, at);
    forwards.push(await state());
  }
  expect(new Set(forwards.map((item) => item.world)).size).toBeGreaterThan(2);
  for (const [index, at] of [0.95, 0.55, 0.3, 0.1].entries()) {
    await scrollAbout(page, at);
    expect(await state()).toEqual(forwards[3 - index]);
  }
});

test("keyboard focus brings an off-stage About link into view", async ({
  page,
}) => {
  await page.goto("/#about");
  await ready(page);
  const link = page.getByRole("link", { name: "Read my résumé" });
  await line(page).focus();
  await page.keyboard.press("Tab");
  await expect(link).toBeFocused();
  await expect(link).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/resume\/$/);
});

test("reduced motion, short screens and failed scripts show About as a plain page", async ({
  page,
}) => {
  const plain = async () => {
    await expect(page.locator("html")).not.toHaveAttribute("data-scenes", {
      timeout: 7000,
    });
    await expect(page.locator("h1")).toBeVisible();
    for (const panel of await page.locator("[data-panel]").all()) {
      await panel.scrollIntoViewIfNeeded();
      await expect(panel.locator(".about-statement")).toBeInViewport();
      await expect(panel.locator(".about-statement")).toHaveCSS("opacity", "1");
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(page.viewportSize()!.width);
  };
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await plain();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("/?short");
  await plain();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/*.js", (route) => route.abort());
  await page.goto("/?failed");
  await plain();
});
