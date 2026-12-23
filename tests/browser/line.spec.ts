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

/** Where each note on the desk comes to rest, in thousandths of a screen. */
const rests = {
  wide: [1300, 2720, 3700, 4930, 5980, 7130, 8180, 9000],
  upright: [1300, 2720, 3700, 5730, 6780, 7930, 8980, 9800],
};
/** The desk waits under the landing for this much of a screen. */
const lead = 0.45;

/** What each note talks about, which has to stay in full view beside it. */
const subjects = (upright: boolean) => [
  "",
  upright ? "[data-about-phone]" : "[data-about-screen]",
  "[data-swing]",
  upright ? "[data-item]:nth-of-type(-n + 6)" : "[data-item]",
  "[data-hat]",
  "[data-pad]",
  '#about .about-world [data-part="music"] text',
  "[data-about-screen]",
];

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
  await page.evaluate(
    ([progress, lead]) => {
      const about = document.querySelector<HTMLElement>("#about")!;
      window.scrollTo({
        top:
          about.offsetTop +
          innerHeight * lead +
          (about.offsetHeight - innerHeight * (1 + lead)) * progress,
        behavior: "instant",
      });
    },
    [progress, lead] as const,
  );
  // The scene eases to the scroll position, so wait until it stops moving.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const moving = [
          document.querySelector("[data-about-world]")!,
          document.querySelector("[data-about-screen]")!,
          document.querySelector("[data-swing]")!,
          document.querySelector("[data-hat]")!,
          document.querySelector("[data-pad]")!,
          ...document.querySelectorAll(
            "#about :is(path.line, [data-panel], [data-item])",
          ),
        ];
        let last = "";
        let since = performance.now();
        const check = () => {
          const now = moving
            .map(
              (el) =>
                `${el.getAttribute("style")}${el.getAttribute("stroke-dasharray")}`,
            )
            .join();
          // Long enough to tell apart from a pause between two moves.
          if (now !== last) since = performance.now();
          last = now;
          if (performance.now() - since > 250) resolve();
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
      if (!text || walker.currentNode.parentElement!.closest(".sr-only"))
        continue;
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
    // Notes on the desk are solid paper, so lines may pass behind those.
    const paths =
      root
        .closest(".landing-layer")
        ?.querySelectorAll<SVGPathElement>("path.line") ?? [];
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
  test(`motion desk shows each thing beside its note at ${width}×${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    // No #about here: the browser may jump back to a hash after the test scrolls.
    await page.goto(`/?about=${width}`);
    await page.evaluate(() => document.fonts.ready);
    await ready(page);
    const upright = width < 768 || width <= height;
    const times = upright ? rests.upright : rests.wide;
    for (const [index, rest] of times.entries()) {
      await scrollAbout(page, rest / times.at(-1)!);
      const words = `[data-panel]:nth-of-type(${index + 1})`;
      expect(
        await problems(page, words),
        `panel ${index + 1} at ${width}×${height}`,
      ).toEqual([]);
      const note = page.locator(words);
      await expect(note).toHaveCSS("opacity", "1");
      await expect(note).toBeInViewport({ ratio: 0.99 });
      await expect(note.locator("h2, h3")).toHaveCSS("opacity", "1");
      // Nothing it describes is hidden behind it, and nothing runs off screen.
      const subject = subjects(upright)[index];
      if (!subject) continue;
      const clear = await page.evaluate(
        ([words, subject]) => {
          const note = document.querySelector(words!)!.getBoundingClientRect();
          const header = document
            .querySelector(".site-header")!
            .getBoundingClientRect();
          return [...document.querySelectorAll(subject!)].every((el) => {
            const box = el.getBoundingClientRect();
            return (
              box.left >= 0 &&
              box.right <= innerWidth &&
              box.top >= header.bottom - 1 &&
              (box.right <= note.left ||
                box.left >= note.right ||
                box.bottom <= note.top)
            );
          });
        },
        [words, subject],
      );
      expect(clear, `${subject} at ${width}×${height}`).toBe(true);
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
      fills: [...document.querySelectorAll("#about .line")].map((el) =>
        Number(getComputedStyle(el).fillOpacity).toFixed(2),
      ),
      moves: [
        ...document.querySelectorAll<SVGElement>(
          "#about :is([data-panel], [data-item], [data-swing], [data-hat], [data-pad])",
        ),
      ].map((el) => el.style.transform + el.style.opacity),
      lines: [...document.querySelectorAll<SVGElement>("#about path.line")].map(
        (el) => el.getAttribute("stroke-dasharray") ?? el.style.strokeDasharray,
      ),
    }));
  const forwards = [];
  for (const at of [0.12, 0.34, 0.55, 0.77]) {
    await scrollAbout(page, at);
    forwards.push(await state());
  }
  expect(new Set(forwards.map((item) => item.world)).size).toBeGreaterThan(2);
  for (const [index, at] of [0.77, 0.55, 0.34, 0.12].entries()) {
    await scrollAbout(page, at);
    expect(await state()).toEqual(forwards[3 - index]);
  }
});

test("motion scrolling back up keeps the landing on its screen until it fills the window", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await ready(page);
  await scrollAbout(page, 0.1);
  const seen = await page.evaluate(
    () =>
      new Promise<{ apart: number; undone: boolean; frames: number }>(
        (resolve) => {
          const landing = document.querySelector("[data-landing-screen]")!;
          const field = document.querySelector<HTMLElement>(
            "[data-landing-field]",
          )!;
          const glass = document.querySelector("[data-about-screen]")!;
          let apart = 0;
          let undone = false;
          let frames = 0;
          let still = 0;
          const step = () => {
            // Straight back up, faster than the scene follows.
            window.scrollBy({ top: -80, behavior: "instant" });
            const page = landing.getBoundingClientRect();
            const screen = glass.getBoundingClientRect();
            const middle = (box: DOMRect) => box.top + box.height / 2;
            const small = page.width < innerWidth - 1;
            if (small)
              apart = Math.max(apart, Math.abs(middle(page) - middle(screen)));
            const sweep = parseFloat(field.style.getPropertyValue("--sweep"));
            undone ||= small && sweep < 100;
            frames++;
            still = window.scrollY === 0 && !small ? still + 1 : 0;
            if (still > 20) resolve({ apart, undone, frames });
            else requestAnimationFrame(step);
          };
          step();
        },
      ),
  );
  expect(seen.frames).toBeGreaterThan(30);
  expect(seen.apart, "the page slid off its screen").toBeLessThan(3);
  expect(seen.undone, "the page came undone on the desk").toBe(false);
});

test("keyboard focus brings an off-stage About link into view", async ({
  page,
}) => {
  await page.goto("/#about");
  await ready(page);
  const link = page.getByRole("link", { name: "Here’s my résumé" });
  await line(page).focus();
  await page.keyboard.press("Tab");
  await expect(link).toBeFocused();
  await expect(link).toBeInViewport({ ratio: 0.99 });
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/resume\/$/);
});

test("motion is full for everyone until they choose otherwise", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await ready(page);
  await expect(page.locator("html")).toHaveAttribute("data-scenes", "on");
  await expect(page.locator("#motion-preference")).toHaveValue("full");
  await page.selectOption("#motion-preference", "system");
  await expect(page.locator("html")).toHaveAttribute("data-motion", "reduced");
  await page.reload();
  await expect(page.locator("#motion-preference")).toHaveValue("system");
  await expect(page.locator("html")).not.toHaveAttribute("data-scenes");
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
      await expect(panel.locator("h2, h3")).toBeInViewport();
      await expect(panel).toHaveCSS("opacity", "1");
      const covered = await panel.locator("h2, h3").evaluate((el) => {
        const box = el.getBoundingClientRect();
        const top = document.elementFromPoint(
          box.left + 4,
          box.top + box.height / 2,
        );
        return !!top && !top.closest("[data-panel], .site-header");
      });
      expect(covered, "the desk covers a note").toBe(false);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(page.viewportSize()!.width);
  };
  await page.goto("/");
  await page.selectOption("#motion-preference", "reduced");
  await page.goto("/?reduced");
  await plain();
  // Each note brings its own part of the desk with it.
  for (const view of await page.locator(".note-view").all())
    await expect(view).toBeVisible();
  await page.selectOption("#motion-preference", "full");
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("/?short");
  await plain();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/*.js", (route) => route.abort());
  await page.goto("/?failed");
  await plain();
});
