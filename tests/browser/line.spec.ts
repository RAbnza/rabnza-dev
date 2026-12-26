import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";
import {
  branches,
  commits,
  others,
  rows,
  tools,
  usedIn,
} from "../../src/data/skills";

const sizes = [
  [320, 568],
  [360, 640],
  [390, 844],
  [390, 664],
  [430, 932],
  [768, 1024],
  [1024, 768],
  [1280, 680],
  [1440, 900],
  [1700, 955],
  [1920, 1080],
] as const;

/** Where each note on the desk comes to rest, in thousandths of a screen. */
const rests = [1300, 2720, 3700, 4550];
/** The desk waits under the landing for this much of a screen. */
const lead = 0.45;

/** What each note talks about, which has to stay in full view beside it. */
const subjects = (upright: boolean) => [
  "",
  upright ? "[data-about-phone]" : "[data-about-screen]",
  "[data-swing]",
  upright ? "[data-about-phone]" : "[data-about-screen]",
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
        // A busy computer can go without a new frame between two looks.
        await page.evaluate(
          () =>
            new Promise((done) =>
              requestAnimationFrame(() => requestAnimationFrame(done)),
            ),
        );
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
      // It plays until the next scene takes over.
      const skills = document.querySelector<HTMLElement>("#capabilities")!;
      const start = about.offsetTop + innerHeight * lead;
      window.scrollTo({
        top: start + (skills.offsetTop - start) * progress,
        behavior: "instant",
      });
    },
    [progress, lead] as const,
  );
  // The desk waits for the landing to finish, which can stand still for a moment
  // on its way there.
  await expect(page.locator("html")).toHaveAttribute("data-field", "off", {
    timeout: 12000,
  });
  // The scene eases to the scroll position, so wait until it stops moving.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const moving = [
          document.querySelector("[data-about-world]")!,
          document.querySelector("[data-about-screen]")!,
          document.querySelector("[data-swing]")!,
          ...document.querySelectorAll("#about :is(path.line, [data-panel])"),
        ];
        let last = "";
        let since = performance.now();
        let quiet = 0;
        const check = () => {
          const now = moving
            .map(
              (el) =>
                `${el.getAttribute("style")}${el.getAttribute("stroke-dasharray")}`,
            )
            .join();
          // Long enough to tell apart from a pause between two moves, and from
          // a slow frame on a busy computer.
          quiet++;
          if (now !== last) {
            since = performance.now();
            quiet = 0;
          }
          last = now;
          if (quiet > 10 && performance.now() - since > 250) resolve();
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
      const resume = box("a.resume-button");
      // The two buttons are side by side, or one under the other.
      const right = Math.max(button.right, resume.right);
      const middle = (Math.min(button.left, resume.left) + right) / 2;
      const twins = ["build-button", "resume-button"].map((name) => {
        const [top, under] = [".landing-build", ".landing-finished"].map(
          (layer) => box(`${layer} .${name}`),
        );
        return Math.hypot(top!.x - under!.x, top!.y - under!.y);
      });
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
        offCentre: Math.abs(middle - innerWidth / 2),
        buttonBottom: innerHeight - Math.max(button.bottom, resume.bottom),
        apart: Math.max(resume.left - button.right, resume.top - button.bottom),
        twins,
        shown: Math.min(innerHeight, words.top) - portrait.top,
        cut: [...document.querySelectorAll(".site-header nav a")]
          .map((link) => link.getBoundingClientRect())
          .some((link) => x > link.left && x < link.right),
      };
    });
    expect(layout.cut, "the resting line cuts a menu item").toBe(false);
    expect(layout.buttonBottom).toBeGreaterThan(3);
    expect(layout.apart).toBeGreaterThan(7);
    for (const off of layout.twins) expect(off).toBeLessThan(1);
    if (layout.stacked) {
      // The first one's shadow is part of the pair.
      expect(layout.offCentre).toBeLessThan(6);
      expect(layout.bodyOff).toBeLessThan(2);
      expect(layout.backdrop.off).toBeLessThan(2);
      expect(layout.backdrop.left).toBeGreaterThan(4);
      expect(layout.backdrop.top).toBeGreaterThan(0.18);
      expect(layout.backdrop.top).toBeLessThan(0.27);
      expect(layout.shown).toBeGreaterThan(100);
    }
  });

for (const scale of [0.67, 0.9, 1.25])
  test(`the landing's tiles stay pale to the edges at ${scale * 100}% zoom`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 1904, height: 992 },
      deviceScaleFactor: scale,
    });
    const page = await context.newPage();
    await page.goto("http://127.0.0.1:4322/");
    await settled(page);
    await page.waitForTimeout(1500);
    const most = await page
      .locator("[data-landing-tiles]")
      .evaluate((canvas: HTMLCanvasElement) => {
        const { width, height } = canvas;
        const strip = (x: number, y: number, w: number, h: number) =>
          Math.max(
            ...canvas
              .getContext("2d")!
              .getImageData(x, y, w, h)
              .data.filter((_, i) => i % 4 === 3),
          );
        return Math.max(
          strip(width - 40, 0, 40, height),
          strip(0, height - 40, 300, 40),
        );
      });
    expect(most).toBeLessThan(130);
    await context.close();
  });

for (const [width, height] of [
  [430, 932],
  [820, 1100],
  [1024, 768],
  [1700, 955],
  [1904, 950],
  [2560, 1080],
] as const)
  test(`motion the landing fills the desk's screen at ${width}×${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await settled(page);
    /** How much whiter each edge of the squares is than the rest. */
    const paler = () =>
      page
        .locator("[data-landing-tiles]")
        .evaluate((canvas: HTMLCanvasElement) => {
          const { data, width, height } = canvas
            .getContext("2d")!
            .getImageData(0, 0, canvas.width, canvas.height);
          const white = (from: number, to: number) => {
            let sum = 0;
            for (let y = 0; y < height; y += 3)
              for (let x = from; x < to; x++) {
                const i = (y * width + x) * 4;
                if (data[i]! > 200) sum += data[i + 3]!;
              }
            return sum / (((to - from) * height) / 3);
          };
          const all = white(0, width);
          return {
            all,
            edge: Math.max(white(width - 12, width), white(0, 12)) - all,
          };
        });
    // As a visitor scrolls: the line crosses the last squares, and then it's a
    // picture on the desk.
    for (let share = 0; share <= 0.7; share += 0.05) {
      await page.evaluate(
        (top) => scrollTo({ top, behavior: "instant" }),
        height * share,
      );
      await page.waitForTimeout(40);
    }
    await expect.poll(async () => (await paler()).edge).toBeLessThan(28);
    // It's as large as the screen it's on.
    const gap = () =>
      page.evaluate(() => {
        const box = (part: string) =>
          [...document.querySelectorAll(part)]
            .map((element) => element.getBoundingClientRect())
            .find(({ width }) => width)!;
        const page = box("[data-landing-screen]");
        const glass = box(
          innerWidth < 768 || innerWidth <= innerHeight
            ? ".about-phone"
            : ".about-stage [data-about-screen]",
        );
        return Math.max(
          ...[
            page.left - glass.left,
            page.top - glass.top,
            glass.right - page.right,
            glass.bottom - page.bottom,
          ].map(Math.abs),
        );
      });
    await expect.poll(gap).toBeLessThan(2);
    // The squares are still there after the window changes.
    await page.setViewportSize({ width: width - 20, height });
    await expect.poll(async () => (await paler()).all).toBeGreaterThan(3);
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
    test.setTimeout(60000);
    await page.setViewportSize({ width, height });
    // No #about here: the browser may jump back to a hash after the test scrolls.
    await page.goto(`/?about=${width}`);
    await page.evaluate(() => document.fonts.ready);
    await ready(page);
    const upright = width < 768 || width <= height;
    // My work comes soon after the landing, not after a tour of my hobbies.
    await expect(page.locator("#about [data-panel]")).toHaveCount(rests.length);
    const about = await page.evaluate(
      () => document.querySelector<HTMLElement>("#about")!.offsetHeight,
    );
    expect(about / height).toBeLessThan(8.6);
    for (const [index, rest] of rests.entries()) {
      await scrollAbout(page, rest / rests.at(-1)!);
      const words = `#about [data-panel]:nth-of-type(${index + 1})`;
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
          "#about :is([data-panel], [data-swing])",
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
  const link = page.getByRole("link", { name: "here’s my résumé" });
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
  test.setTimeout(60000);
  const plain = async () => {
    await expect(page.locator("html")).not.toHaveAttribute("data-scenes", {
      timeout: 7000,
    });
    await expect(page.locator("h1")).toBeVisible();
    for (const panel of await page.locator("#about [data-panel]").all()) {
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

/** Where each part of the history comes to rest, in thousandths of a screen: the
 *  first note, then a card for each project, then the search. */
const cardRests = [3456, 4446, 5293, 6188, 7051];
/** Where a project's commits are done, before its card if both don't fit. */
const commitRests = [2808, 4152, 5024, 5900, 6776];
const introRest = 1500;
/** The closed branch, after all of them. */
const inviteRest = 7560;
const upright = (width: number, height: number) =>
  width < 768 || width <= height;
const lengthOf = (tall: boolean) => (tall ? 8950 : 8400);

const scrollSkills = async (page: Page, time: number) => {
  await page.evaluate((time) => {
    const skills = document.querySelector<HTMLElement>("#capabilities")!;
    window.scrollTo({
      top: skills.offsetTop + (time / 1000) * innerHeight,
      behavior: "instant",
    });
  }, time);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const moving = [
          ...document.querySelectorAll(
            "[data-about-world], #about [data-panel], #capabilities :is([data-log], [data-mini], [data-log-head], [data-log-list], [data-skills-card], .note, [data-row], [data-dot] > i, path, [data-main])",
          ),
        ];
        let last = "";
        let since = performance.now();
        let frames = 0;
        const check = () => {
          const now = moving.map((el) => el.getAttribute("style")).join();
          frames++;
          if (now !== last) {
            since = performance.now();
            frames = 0;
          }
          last = now;
          // Longer than any pause between two moves. Frames too, so a slow
          // computer isn't taken for a scene at rest.
          if (frames > 24 && performance.now() - since > 500) resolve();
          else requestAnimationFrame(check);
        };
        check();
      }),
  );
};

/** What's wrong with a project's commits right now: not there yet, off screen, or
 *  under something. */
const commitTrouble = (page: Page, id: string) =>
  page.evaluate((id) => {
    const top = document
      .querySelector(".site-header")!
      .getBoundingClientRect().bottom;
    const cards = [
      ...document.querySelectorAll<HTMLElement>("#capabilities .note"),
    ]
      .filter((note) => Number(getComputedStyle(note).opacity) > 0.05)
      .map((note) => note.getBoundingClientRect());
    const head = document
      .querySelector("[data-log-head]")!
      .getBoundingClientRect();
    const lines = [
      ...document.querySelectorAll<HTMLElement>("[data-dot], .log-main"),
    ]
      .map((line) => line.getBoundingClientRect())
      .filter(({ width, height }) => width && height);
    const over = (a: DOMRect, b: DOMRect) =>
      a.left < b.right - 1 &&
      a.right > b.left + 1 &&
      a.top < b.bottom - 1 &&
      a.bottom > b.top + 1;
    const rows = [
      ...document.querySelectorAll<HTMLElement>("[data-row]"),
    ].filter((row) => getComputedStyle(row).visibility === "visible");
    const mine = rows.filter((row) =>
      row.querySelector(".sr-only")?.textContent?.startsWith(id),
    );
    const boxes = (row: HTMLElement) =>
      [...row.querySelectorAll("code, .log-tools > span, .log-open")].map(
        (part) => part.getBoundingClientRect(),
      );
    const found: string[] = [];
    if (!mine.length) found.push("no commits");
    mine.forEach((row) => {
      const text = row.querySelector("code")!.textContent!.trim();
      if (getComputedStyle(row).opacity !== "1") found.push(`faint: ${text}`);
      for (const box of boxes(row)) {
        if (
          box.left < 0 ||
          box.right > innerWidth ||
          box.top < top ||
          box.bottom > innerHeight
        )
          found.push(`off screen: ${text}`);
        if (cards.some((card) => over(box, card)))
          found.push(`under a card: ${text}`);
        if (over(box, head)) found.push(`under the tag: ${text}`);
        if (lines.some((line) => over(box, line)))
          found.push(`on a line: ${text}`);
        if (
          rows.some(
            (other) =>
              other !== row && boxes(other).some((part) => over(box, part)),
          )
        )
          found.push(`on another message: ${text}`);
      }
    });
    return { count: mine.length, found };
  }, id);

for (const [width, height] of sizes)
  test(`motion history shows each project's commits and card at ${width}×${height}`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height });
    await page.goto(`/?skills=${width}`);
    await page.evaluate(() => document.fonts.ready);
    await ready(page);
    const tall = upright(width, height);
    const read = async (selector: string) => {
      const note = page.locator(selector);
      await expect(note, selector).toHaveCSS("opacity", "1");
      await expect(note).toBeInViewport({ ratio: 0.99 });
      expect(await problems(page, selector), selector).toEqual([]);
    };
    await scrollSkills(page, introRest);
    await read("#capabilities .skills-ground + .note");
    expect(await problems(page, "[data-log-list]")).toEqual([]);
    const list = (await page.locator("[data-log-list]").boundingBox())!;
    const note = (await page
      .locator("#capabilities .skills-ground + .note")
      .boundingBox())!;
    expect(
      list.x + list.width < note.x || list.y + list.height < note.y,
      "the note covers the list",
    ).toBe(true);
    for (const [index, { id, name }] of branches.entries()) {
      const count = commits.filter(({ branch }) => branch === id).length;
      await scrollSkills(page, commitRests[index]!);
      const early = await commitTrouble(page, name);
      await scrollSkills(page, cardRests[index]!);
      await read(`.pull[data-project="${id}"]`);
      if (!tall) {
        // The card uses the height there is, and its picture takes most of it.
        const filled = await page
          .locator(`.pull[data-project="${id}"]`)
          .evaluate((card) => {
            const top = document
              .querySelector(".site-header")!
              .getBoundingClientRect().bottom;
            const box = card.getBoundingClientRect();
            const picture = [...card.querySelectorAll(".pull-picture")]
              .map((part) => part.getBoundingClientRect().height)
              .find(Boolean)!;
            return {
              card: box.height / (innerHeight - top),
              picture: picture / box.height,
            };
          });
        expect(filled.card, `${id} leaves space`).toBeGreaterThan(0.8);
        expect(filled.picture, `${id}'s picture`).toBeGreaterThan(0.25);
      }
      const late = await commitTrouble(page, name);
      // Beside their card, or before it where there isn't room for both.
      if (late.found.length)
        expect(early, `${id} at ${width}×${height}`).toEqual({
          count,
          found: [],
        });
      else expect(late.count).toBe(count);
      await expect(page.locator("[data-log-head]")).toHaveText(`HEAD → ${id}`);
    }
    if (tall) {
      await scrollSkills(page, 8410);
      await read(".skills-usual");
    }
    await scrollSkills(page, lengthOf(tall));
    // On the shortest phones the tools are one row to swipe.
    const swiped = width < 768 && height < 736;
    if (!swiped) await read(tall ? ".skills-search" : ".skills-end");
    if (swiped) {
      expect(await problems(page, ".skills-command")).toEqual([]);
      expect(await problems(page, ".skills-answer")).toEqual([]);
      await expect(page.locator(".skills-search")).toBeInViewport({
        ratio: 0.99,
      });
    }
    // All of it is in view, in words or as lines with the projects' names.
    const whole = await page.evaluate(() => {
      const shown = (el: Element) =>
        getComputedStyle(el).visibility !== "hidden";
      const mini = shown(document.querySelector("[data-mini]")!);
      const card = [
        ...document.querySelectorAll(
          "#capabilities :is(.skills-end, .skills-search)",
        ),
      ]
        .map((el) => el.getBoundingClientRect())
        .filter(({ width }) => width)
        .at(-1)!;
      const top = document
        .querySelector(".site-header")!
        .getBoundingClientRect().bottom;
      const parts = [
        ...document.querySelectorAll<HTMLElement>(
          mini ? ".mini-dot, .mini-name" : "[data-dot], [data-row] code",
        ),
      ];
      const names = parts
        .filter((el) => !el.matches(".mini-dot, [data-dot]"))
        .map((el) => el.getBoundingClientRect());
      return {
        parts: parts.length,
        hidden: parts.filter((el) => {
          const box = el.getBoundingClientRect();
          return (
            box.left < 0 ||
            box.top < top ||
            (box.right > card.left && box.bottom > card.top)
          );
        }).length,
        crowded: names.filter((box, i) =>
          names.some((next, j) => j > i && next.top < box.bottom - 1),
        ).length,
        size: mini ? 14 : parts.at(-1)!.getBoundingClientRect().height,
        small: [...document.querySelectorAll("button[data-tool]")].filter(
          (button) => button.getBoundingClientRect().height < 30,
        ).length,
      };
    });
    expect(whole).toMatchObject({ hidden: 0, crowded: 0, small: 0 });
    expect(whole.parts).toBeGreaterThan(rows.length);
    expect(whole.size).toBeGreaterThan(12);
  });

for (const [width, height] of [
  [1440, 900],
  [390, 844],
] as const)
  test(`motion the desk's screen becomes the history in one piece at ${width}×${height}`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width, height });
    await page.goto(`/?card=${width}`);
    await page.evaluate(() => document.fonts.ready);
    await ready(page);
    const tall = upright(width, height);
    const at = () =>
      page.evaluate((tall) => {
        const box = (selector: string) => {
          const { left, top, width } = document
            .querySelector(selector)!
            .getBoundingClientRect();
          return [left, top, width] as const;
        };
        const terminal = document.querySelector("[data-skills-card]")!;
        return {
          card: box("[data-skills-card]"),
          glass: box(tall ? "[data-about-phone]" : "[data-about-screen]"),
          terminal: getComputedStyle(terminal).opacity,
          listed: [
            ...document.querySelectorAll("[data-skills-terminal] :is(code, b)"),
          ].map((el) => el.getBoundingClientRect().toJSON()),
          list: [
            ...document.querySelectorAll("[data-log-list] :is(code, a)"),
          ].map((el) => el.getBoundingClientRect().toJSON()),
          desk: getComputedStyle(document.querySelector(".about-stage")!)
            .visibility,
        };
      }, tall);
    // The screen on the desk can be a hair wider than the window's shape.
    const close = (
      a: readonly number[],
      b: readonly number[],
      by = 2 + width * 0.01,
    ) => a.every((value, i) => Math.abs(value - b[i]!) < by);
    const seen: Record<number, unknown> = {};
    for (const time of [450, 800, 980]) {
      await scrollSkills(page, time);
      const now = await at();
      seen[time] = now;
      if (time < 950) {
        // Salapiya has already given way to it, with the desk still around.
        expect(now.terminal).toBe("1");
        expect(now.desk).toBe("visible");
        expect(
          close(now.card, now.glass),
          `${time} ${JSON.stringify(now)}`,
        ).toBe(true);
        continue;
      }
      expect(now.desk).toBe("hidden");
      expect(close(now.card, [0, 0, width], 1)).toBe(true);
      // Every word lies exactly over the same one in the history.
      expect(now.listed).toHaveLength(now.list.length);
      now.listed.forEach((word, i) =>
        expect(
          close(
            [word.x, word.y, word.width],
            [now.list[i]!.x, now.list[i]!.y, now.list[i]!.width],
            0.6,
          ),
          `${JSON.stringify(word)} ${JSON.stringify(now.list[i])}`,
        ).toBe(true),
      );
    }
    for (const time of [800, 450]) {
      await scrollSkills(page, time);
      // The history isn't placed until it's in view.
      expect({ ...(await at()), list: [] }).toEqual({
        ...(seen[time] as object),
        list: [],
      });
    }
    // All the way back, the desk is as it was, with none of the history on it.
    await scrollSkills(page, 5000);
    await scrollAbout(page, 1);
    for (const part of [
      "[data-log-lines]",
      "[data-log-rows]",
      "[data-log-head]",
      "[data-mini]",
      "[data-skills-ground]",
    ])
      await expect(page.locator(part), part).toHaveCSS("visibility", "hidden");
    await expect(page.locator("[data-log-list]")).toHaveCSS("opacity", "0");
    expect((await at()).desk).toBe("visible");
    await expect(page.locator("#about [data-panel]").last()).toHaveCSS(
      "opacity",
      "1",
    );
  });

for (const [width, height] of [
  [1440, 900],
  [390, 844],
] as const)
  test(`motion history plays forwards and backwards to the same picture at ${width}×${height}`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    await ready(page);
    const state = () =>
      page.evaluate(() =>
        [
          ...document.querySelectorAll<HTMLElement | SVGElement>(
            "#capabilities :is([data-log], [data-mini], [data-log-head], [data-log-list], .note, [data-row], [data-dot] > i, [data-track] path, [data-main])",
          ),
        ].map((el) =>
          getComputedStyle(el).visibility === "hidden"
            ? ""
            : `${el.style.transform}${el.style.opacity}${el.style.strokeDasharray}`,
        ),
      );
    const times = [1500, 2100, 3100, 4000, 5000, 6200, 6900, 7560, 8000];
    const forwards = [];
    for (const time of times) {
      await scrollSkills(page, time);
      forwards.push(await state());
    }
    expect(new Set(forwards.map((item) => item.join())).size).toBe(
      times.length,
    );
    for (const [index, time] of [...times.entries()].reverse()) {
      await scrollSkills(page, time);
      expect(await state(), `${time}`).toEqual(forwards[index]);
    }
  });

/** The messages of the commits that are lit up. */
const lit = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("[data-row]")].flatMap((row, i) =>
      row.hasAttribute("data-lit") ? [i] : [],
    ),
  );
const using = (tool: string) =>
  rows.flatMap(({ tools }, i) => (tools.includes(tool) ? [i] : []));

test("the history can be searched by mouse and keyboard", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await ready(page);
  await scrollSkills(page, 8400);
  const card = page.locator(".skills-end");
  const said = page.locator("[data-search-answer]");
  const postgres = card.getByRole("button", {
    name: "PostgreSQL, in 2 projects",
  });
  await postgres.click();
  await expect(postgres).toHaveAttribute("aria-pressed", "true");
  await expect(said).toHaveText(
    "I used PostgreSQL in Salapiya and TindaTrack.",
  );
  await expect(said.getByRole("link", { name: "TindaTrack" })).toHaveAttribute(
    "href",
    "/projects/tindatrack/",
  );
  await expect(page.locator(".skills-command")).toHaveText(
    '$ git log --grep="PostgreSQL"',
  );
  expect(await lit(page)).toEqual(using("postgresql"));
  await expect(page.locator("[data-row]").first()).toHaveCSS("opacity", "0.3");
  const { violations } = await new AxeBuilder({ page })
    .include(".skills-end")
    .analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);

  await card.getByRole("button", { name: "TypeScript" }).click();
  await expect(said).toHaveText(
    "I used TypeScript in Salapiya, TindaTrack, and my portfolio.",
  );
  // The closed branch is searched too, and the answer names what's on it.
  await card.getByRole("button", { name: "MySQL" }).click();
  await expect(said).toHaveText("I used MySQL in RentEase.");
  expect(await lit(page)).toEqual(using("mysql"));
  await card.getByRole("button", { name: "Laravel & PHP" }).click();
  await expect(said).toHaveText(
    "I used Laravel & PHP in HomeRoom and RADMedics.",
  );
  await page.keyboard.press("Escape");
  await expect(said).toHaveText("Pick a tool to see where I used it.");
  expect(await lit(page)).toEqual([]);
  await postgres.click();
  await postgres.click();
  await expect(postgres).toHaveAttribute("aria-pressed", "false");

  // Tabbing in from the last card brings the search into view.
  await scrollSkills(page, cardRests[4]);
  await page
    .locator("#branch-portfolio")
    .getByRole("link", { name: "See the old and the new" })
    .focus();
  await page.keyboard.press("Tab");
  const first = card.getByRole("button").first();
  await expect(first).toBeFocused();
  await expect(first).toBeInViewport({ ratio: 0.99 });
  await expect(card).toHaveCSS("opacity", "1");
  await page.keyboard.press("Enter");
  await expect(first).toHaveAttribute("aria-pressed", "true");
  // Leaving the whole history clears it.
  await scrollSkills(page, 5000);
  await expect(first).toHaveAttribute("aria-pressed", "false");
});

for (const [width, height] of [
  [390, 844],
  [320, 568],
] as const)
  test(`every tool can be tapped on a ${width}×${height} phone`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width, height },
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    await page.goto("http://127.0.0.1:4322/");
    await page.evaluate(() => document.fonts.ready);
    await ready(page);
    await scrollSkills(page, 8950);
    const buttons = page.locator("button[data-tool]");
    await expect(buttons).toHaveCount(Object.keys(tools).length);
    // Tapped where they are, so nothing may be covering them.
    for (const button of await buttons.all()) {
      await button.evaluate((el) =>
        el.scrollIntoView({ block: "nearest", inline: "center" }),
      );
      const box = (await button.boundingBox())!;
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await expect(button).toHaveAttribute("aria-pressed", "true");
      // The answer never pushes the card up over the history.
      await expect(page.locator(".mini-name").last()).toBeInViewport();
    }
    const last = (await buttons.last().getAttribute("data-tool"))!;
    expect(
      await page
        .locator(".mini-name[data-lit]")
        .evaluateAll((names) =>
          names.map((name) => (name as HTMLElement).dataset.miniName),
        ),
    ).toEqual(
      usedIn(last)
        .map(({ id }) => id)
        .filter((id) => branches.some((branch) => branch.id === id)),
    );
    await context.close();
  });

test("reduced motion, short screens and failed scripts show the history as a plain page", async ({
  page,
}) => {
  test.setTimeout(60000);
  const plain = async (searches: boolean) => {
    await expect(page.locator("html")).not.toHaveAttribute("data-scenes", {
      timeout: 7000,
    });
    const lines = page.locator("[data-row]");
    await expect(lines).toHaveCount(rows.length);
    for (const row of await lines.all()) {
      await expect(row).toBeVisible();
      await expect(row).toHaveCSS("opacity", "1");
    }
    for (const note of await page
      .locator("#capabilities .note:not(.skills-search)")
      .all())
      await expect(note).toBeVisible();
    await expect(page.locator("[data-mini]")).toBeHidden();
    await expect(page.locator("[data-others]")).toBeHidden();
    // The list is above the first line and under the note.
    const [note, list, first] = await Promise.all(
      [".skills-ground + .note", "[data-log-list]", "[data-row] code"].map(
        async (part) =>
          (await page.locator(`#capabilities ${part}`).first().boundingBox())!,
      ),
    );
    expect(list!.y).toBeGreaterThan(note!.y + note!.height);
    expect(list!.y + list!.height).toBeLessThan(first!.y);
    // The search stays beside the history, and stops before the cards.
    await page.evaluate(() =>
      window.scrollTo({
        top:
          document.querySelector("#branch-salapiya")!.getBoundingClientRect()
            .top +
          scrollY -
          300,
        behavior: "instant",
      }),
    );
    expect(
      await page.evaluate(
        () =>
          document.querySelector("#branch-salapiya")!.getBoundingClientRect()
            .top -
          document.querySelector(".skills-end")!.getBoundingClientRect().bottom,
      ),
    ).toBeGreaterThan(0);
    await page.locator('[data-log-list] a[href="#branch-homeroom"]').click();
    await expect(page.locator("#branch-homeroom")).toBeInViewport();
    if (searches) {
      await page.locator('button[data-tool="sqlite"]').click();
      await expect(page.locator("[data-search-answer]")).toHaveText(
        "I used SQLite in Salapiya and HomeRoom.",
      );
      expect(await lit(page)).toEqual(using("sqlite"));
      await page.keyboard.press("Escape");
      await page.locator("[data-log-rows] [data-open-others]").click();
      await expect(page.locator("[data-others]")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.locator("[data-others]")).toBeHidden();
    } else {
      await expect(page.locator(".skills-search")).toBeHidden();
      // Nothing to open it with, so the links go to the page with all of them.
      await expect(
        page.locator("[data-log-list] [data-open-others]"),
      ).toHaveAttribute("href", "/projects/");
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(page.viewportSize()!.width);
  };
  await page.goto("/");
  await scrollSkills(page, 4000);
  // Switched off partway through, the page goes back to how it was written.
  await page.selectOption("#motion-preference", "reduced");
  await plain(true);
  await page.goto("/?reduced");
  await plain(true);
  await page.selectOption("#motion-preference", "full");
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("/?short");
  await plain(true);
  await page.setViewportSize({ width: 320, height: 500 });
  await page.goto("/?small");
  await plain(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/*.js", (route) => route.abort());
  await page.goto("/?failed");
  await plain(false);
});

test("every tool in the history comes from that project's own list", async () => {
  const pack = JSON.parse(await readFile("package.json", "utf8"));
  const packages = Object.keys({
    ...pack.dependencies,
    ...pack.devDependencies,
  });
  const known: Record<string, string> = {
    Astro: "astro",
    TypeScript: "typescript",
    "Tailwind CSS": "tailwindcss",
    "Anime.js": "animejs",
  };
  const lists = [
    ...branches.map(({ id }) => ({
      id: id as string,
      used: commits
        .filter(({ branch }) => branch === id)
        .flatMap((commit) => commit.tools),
    })),
    ...others.map(({ project, tools }) => ({ id: project.id, used: tools })),
  ];
  for (const { id, used: keys } of lists) {
    const used = keys.flatMap((tool) => tools[tool]!.covers);
    if (id === "portfolio") {
      for (const tool of used) expect(packages).toContain(known[tool]);
      continue;
    }
    const file = id === "old-portfolio" ? "portfolio" : id;
    const source = await readFile(`src/content/projects/${file}.md`, "utf8");
    const listed = source
      .match(/technologies:([\s\S]*?)\n\s*\n?role:/)![1]!
      .split(/[\n,[\]]/)
      .map((item) => item.replace(/[-"\s]*(.*?)["\s]*$/, "$1"))
      .filter(Boolean);
    for (const tool of used) expect(listed, id).toContain(tool);
  }
});

test("the history is drawn after a resize, however soon it's scrolled to", async ({
  page,
}) => {
  await page.goto("/");
  await ready(page);
  const last = page.locator("[data-log-rows] [data-open-others]");
  for (let turn = 0; turn < 6; turn++) {
    const wide = turn % 2 === 1;
    // Between a phone and a desktop everything is set up again.
    await page.setViewportSize(
      wide ? { width: 1440, height: 900 } : { width: 390, height: 844 },
    );
    // The resize can still move the page after this, so only then go there again.
    const arrived = () =>
      page.evaluate((time) => {
        const skills = document.querySelector<HTMLElement>("#capabilities")!;
        const top = skills.offsetTop + (time / 1000) * innerHeight;
        if (Math.abs(scrollY - top) < 2) return true;
        window.scrollTo({ top, behavior: "instant" });
        return false;
      }, inviteRest);
    await arrived();
    if (!wide) continue;
    await expect
      .poll(async () => (await arrived()) && (await last.isVisible()))
      .toBe(true);
  }
});

test("the other projects only open when they're asked for", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await ready(page);
  const branch = page.locator("[data-others]");
  const head = page.locator("[data-log-head]");
  // It comes last, and scrolling to it doesn't open it or check it out.
  expect(rows[0]).toMatchObject({ checkout: "salapiya" });
  expect(rows.at(-1)!.branch).toBe("other-projects");
  await expect(page.locator("[data-log-list] a").first()).toHaveAttribute(
    "href",
    "#branch-salapiya",
  );
  for (const time of [6900, 7100, 7200, 7300, 7400, 8000, inviteRest]) {
    await scrollSkills(page, time);
    await expect(branch).toBeHidden();
    await expect(head).not.toHaveText(/other-projects/);
  }
  await expect(head).toHaveText("HEAD → main");
  // Dotted at every size, so it looks different from the ones that are open.
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await ready(page);
    for (const time of [7300, inviteRest]) {
      await scrollSkills(page, time);
      const dashes = await page
        .locator(
          `[data-track="${width === 390 ? "tall" : "wide"}-other-projects"] path`,
        )
        .evaluate((path) => getComputedStyle(path).strokeDasharray);
      expect(
        dashes
          .split(/[\s,]+/)
          .slice(0, 2)
          .map(parseFloat),
      ).toEqual([0.09, 0.05]);
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await ready(page);
  await scrollSkills(page, inviteRest);
  // There's an invitation, with time to read it.
  const invite = page.locator("[data-log-rows] [data-open-others]");
  await expect(invite).toBeInViewport({ ratio: 1 });
  const before = await page.evaluate(() => scrollY);
  await invite.click();
  await expect(branch).toBeVisible();
  for (const { name, project } of others) {
    const link = branch.getByRole("link", { name });
    await expect(link).toHaveAttribute("href", project.href!);
    expect((await page.request.get(project.href!)).status()).toBe(200);
  }
  await expect(
    branch.getByRole("link", { name: "See all my projects" }),
  ).toHaveAttribute("href", "/projects/");
  const { violations } = await new AxeBuilder({ page })
    .include("[data-others]")
    .analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
  // Every project has a picture, and more than one can be moved through.
  for (const picture of await branch.locator("img").all()) {
    await picture.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        picture.evaluate((img) => (img as HTMLImageElement).naturalWidth),
      )
      .toBeGreaterThan(0);
  }
  const shots = branch.getByRole("group", {
    name: "Pictures of old-portfolio",
  });
  const pictures = shots.locator('img:not([alt=""])');
  const seen = async (index: number) => {
    await expect(pictures.nth(index)).toBeInViewport({ ratio: 0.95 });
    await expect(shots.locator("[data-shot-count]")).toHaveText(
      `${index + 1} / 3`,
    );
  };
  const next = shots.getByRole("button", { name: "Next picture" });
  await shots.locator("[data-shots-row]").evaluate((row) => {
    row.scrollTo({ left: 0, behavior: "instant" });
  });
  await seen(0);
  await next.click();
  await seen(1);
  await next.click();
  await seen(2);
  await next.click();
  await seen(0);
  await shots.getByRole("button", { name: "Previous picture" }).click();
  await seen(2);
  await expect(
    branch.getByRole("button", { name: "Next picture" }),
  ).toHaveCount(1);
  // The page behind it stays put, whichever way it's closed.
  const width = await page.evaluate(
    () => document.querySelector("#capabilities")!.clientWidth,
  );
  await page.mouse.wheel(0, 600);
  await page.keyboard.press("Escape");
  await expect(branch).toBeHidden();
  expect(await page.evaluate(() => scrollY)).toBe(before);
  expect(
    await page.evaluate(
      () => document.querySelector("#capabilities")!.clientWidth,
    ),
  ).toBe(width);
  await invite.click();
  await branch.getByRole("button", { name: "Close" }).click();
  await expect(branch).toBeHidden();
  await invite.click();
  await page.mouse.click(8, 450);
  await expect(branch).toBeHidden();
  expect(await page.evaluate(() => scrollY)).toBe(before);
  // Also from the list at the start, the note beside it, and the search.
  for (const [time, scope] of [
    [introRest, "[data-log-list]"],
    [introRest, "#capabilities .skills-ground + .note"],
    [8400, ".skills-search"],
  ] as const) {
    await scrollSkills(page, time);
    await page.locator(`${scope} [data-open-others]`).click();
    await expect(branch).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(branch).toBeHidden();
  }
});

for (const [width, height] of [
  [1440, 900],
  [390, 844],
] as const)
  test(`every project has pictures to look through at ${width}×${height}`, async ({
    browser,
  }) => {
    test.setTimeout(60000);
    const context = await browser.newContext({
      viewport: { width, height },
      hasTouch: width === 390,
    });
    const page = await context.newPage();
    await page.goto("http://127.0.0.1:4322/");
    await page.evaluate(() => document.fonts.ready);
    await ready(page);
    for (const [index, { id, name }] of branches.entries()) {
      await scrollSkills(page, cardRests[index]!);
      const shots = page
        .locator(`#branch-${id}`)
        .getByRole("group", { name: `Pictures of ${name}` });
      await expect(shots).toHaveCount(1);
      const pictures = shots.locator('img:not([alt=""])');
      const total = await pictures.count();
      const next = shots.getByRole("button", { name: "Next picture" });
      const count = shots.locator("[data-shot-count]");
      for (let i = 0; i < total; i++) {
        const picture = pictures.nth(i);
        await expect(picture).toBeInViewport({ ratio: 0.1 });
        await expect
          .poll(() =>
            picture.evaluate((img) => (img as HTMLImageElement).naturalWidth),
          )
          .toBeGreaterThan(0);
        // All of it shows, with a blurred copy behind it.
        await expect(picture).toHaveCSS("object-fit", "contain");
        await expect(shots.locator(".shot-fill").nth(i)).toBeInViewport({
          ratio: 0.1,
        });
        if (total === 1) continue;
        await expect(count).toHaveText(`${i + 1} / ${total}`);
        await next.click();
      }
      if (total === 1) {
        await expect(next).toHaveCount(0);
        continue;
      }
      // It starts over, and quick clicks all count.
      await expect(count).toHaveText(`1 / ${total}`);
      await expect
        .poll(() =>
          shots.locator("[data-shots-row]").evaluate((row) => row.scrollLeft),
        )
        .toBe(0);
      await next.click();
      await next.click();
      await expect(count).toHaveText(`3 / ${total}`);
      expect(
        await shots
          .getByRole("button")
          .evaluateAll((all) =>
            all.every((button) => button.getBoundingClientRect().width >= 44),
          ),
      ).toBe(true);
    }
    const { violations } = await new AxeBuilder({ page })
      .include("#branch-portfolio")
      .analyze();
    expect(violations.map(({ id }) => id)).toEqual([]);
    await context.close();
  });

/** A link has finished sliding the page somewhere. */
const arrived = (page: Page) =>
  expect(page.locator("html[data-travel]")).toHaveCount(0);

for (const slides of [true, false])
  test(`motion a link goes straight there, without playing what's between${slides ? "" : ", in a browser that can't slide"}`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    if (!slides)
      await page.addInitScript(() => {
        Object.assign(Document.prototype, { startViewTransition: undefined });
      });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    // Its first pass goes over the link, and a click then would take hold of it.
    await settled(page);
    await page.evaluate(() => {
      const seen = { places: [scrollY], shown: new Set<string>(), ways: "" };
      Object.assign(window, { seen });
      const look = () => {
        if (seen.places.at(-1) !== scrollY) seen.places.push(scrollY);
        const way = document.documentElement.dataset.travel;
        if (way && !seen.ways.endsWith(way)) seen.ways += way;
        for (const part of document.querySelectorAll<HTMLElement>(
          "#about [data-panel], .pull, [data-change]",
        )) {
          const { opacity, visibility } = getComputedStyle(part);
          const { top, bottom } = part.getBoundingClientRect();
          if (
            Number(opacity) > 0.05 &&
            visibility === "visible" &&
            part.checkVisibility({ contentVisibilityAuto: true }) &&
            top < innerHeight &&
            bottom > 0 &&
            // The desk is there under the history, out of sight.
            !(
              part.closest("#about") &&
              document.querySelector('[data-on="true"]')
            )
          )
            seen.shown.add(part.id || part.textContent!.trim().slice(0, 20));
        }
        requestAnimationFrame(look);
      };
      look();
    });
    const menu = page.getByRole("navigation", { name: "Main navigation" });
    const history = page.locator("[data-log-list]");
    const card = page.locator("#branch-tindatrack");
    for (const [link, goal, way, shown] of [
      [
        page.getByRole("link", { name: "See my work" }),
        history,
        "down",
        [] as string[],
      ],
      [
        history.getByRole("link", { name: "tindatrack" }),
        card,
        "down",
        ["branch-tindatrack"],
      ],
      [
        menu.getByRole("link", { name: "Contact" }),
        page.locator("#contact-title"),
        "down",
        undefined,
      ],
      [menu.getByRole("link", { name: "Work" }), history, "up", [] as string[]],
    ] as const) {
      const before = await page.evaluate(() => {
        const { seen } = window as unknown as {
          seen: { places: number[]; shown: Set<string>; ways: string };
        };
        seen.places = [scrollY];
        seen.ways = "";
        seen.shown.clear();
        return scrollY;
      });
      // Not `click`, which first scrolls the page for a link in the sticky header.
      const { x, y, width, height } = (await link.boundingBox())!;
      await page.mouse.click(x + width / 2, y + height / 2);
      await expect.poll(() => page.evaluate(() => scrollY)).not.toBe(before);
      await arrived(page);
      await expect(goal).toBeInViewport({ ratio: 0.99 });
      await expect(goal).toHaveCSS("opacity", "1");
      const seen = await page.evaluate(() => {
        const { seen } = window as unknown as {
          seen: { places: number[]; shown: Set<string>; ways: string };
        };
        return { ...seen, shown: [...seen.shown] };
      });
      expect(seen.places, "one move").toHaveLength(2);
      expect(seen.places[1]! > seen.places[0]!).toBe(way === "down");
      expect(seen.ways).toBe(slides ? way : "");
      // What's left behind may still be seen in the frame before it goes.
      if (shown && way === "down") expect(seen.shown).toEqual(shown);
    }
    await expect(page).toHaveURL(/#work$/);
    await expect(page.locator("#work")).toBeFocused();
    // The browser's own way back still works.
    await page.goBack();
    await expect(page).toHaveURL(/#contact$/);
    await expect(page.locator("#contact-title")).toBeInViewport({ ratio: 1 });
  });

for (const touch of [false, true])
  test(`the list of branches goes to each one by ${touch ? "touch" : "mouse and keyboard"}`, async ({
    browser,
  }) => {
    test.setTimeout(60000);
    const context = await browser.newContext(
      touch
        ? {
            viewport: { width: 390, height: 844 },
            isMobile: true,
            hasTouch: true,
          }
        : { viewport: { width: 1440, height: 900 } },
    );
    const page = await context.newPage();
    await page.goto("http://127.0.0.1:4322/");
    await page.evaluate(() => document.fonts.ready);
    await ready(page);
    for (const { id } of branches) {
      const name = page.locator(`[data-log-list] a[href="#branch-${id}"]`);
      await scrollSkills(page, introRest);
      if (touch) await name.tap();
      else await name.click();
      const card = page.locator(`#branch-${id}`);
      await expect(card).toHaveCSS("opacity", "1");
      await expect(card).toBeInViewport({ ratio: 0.99 });
      await expect(page.locator("[data-log-head]")).toHaveText(`HEAD → ${id}`);
      await arrived(page);
    }
    if (!touch) {
      // Tab reaches the list from the desk, before it's in view.
      await scrollAbout(page, 1);
      await page.locator("#about a").last().focus();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");
      const first = page.locator("[data-log-list] a").first();
      await expect(first).toBeFocused();
      await expect(first).toBeInViewport({ ratio: 1 });
      await page.keyboard.press("Tab");
      await page.keyboard.press("Enter");
      await expect(page.locator("#branch-travelwise")).toHaveCSS(
        "opacity",
        "1",
      );
      await expect(page.locator("#branch-travelwise")).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(
        page.getByRole("link", { name: "See TravelWise" }),
      ).toBeFocused();
    }
    await context.close();
  });

test("every branch is on the same side, and the old wording is gone", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await ready(page);
  await scrollSkills(page, 8400);
  const across = await page.evaluate(() =>
    [...document.querySelectorAll("[data-dot]")].map((dot) => {
      const { left, width } = dot.getBoundingClientRect();
      return { kind: (dot as HTMLElement).dataset.dot, x: left + width / 2 };
    }),
  );
  const main = across.find(({ kind }) => kind === "main")!.x;
  for (const { kind, x } of across)
    if (kind === "main") expect(x).toBeCloseTo(main, 0);
    else expect(x).toBeGreaterThan(main + 10);
  const text = await page.locator("#capabilities").textContent();
  expect(text).not.toMatch(/merge|this website|last project|initial commit/i);
  expect(text).toMatch(/Boyer–\u2060Moore handles\s+the search/);
});

test("fast scrolling never leaves the page blank", async ({ page }) => {
  test.setTimeout(60000);
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await ready(page);
  // Screens from the start of Skills, and how many to go through in a second.
  for (const [from, to, speed] of [
    [2.8, -1, 6],
    [6, -2, 12],
    [-2, 3, 12],
    [-0.2, 4, 15],
  ] as const) {
    await scrollSkills(page, from * 1000);
    const blank = await page.evaluate(
      ([from, to, speed]) =>
        new Promise<number>((resolve) => {
          const skills = document.querySelector<HTMLElement>("#capabilities")!;
          const desk = document.querySelector(".about-stage")!;
          const history = document.querySelector<HTMLElement>(".skills-stage")!;
          const covers = (stage: Element) => {
            const { top, bottom } = stage.getBoundingClientRect();
            return getComputedStyle(stage).visibility === "hidden"
              ? 0
              : (Math.min(bottom, innerHeight) - Math.max(top, 0)) /
                  innerHeight;
          };
          const began = performance.now();
          let blank = 0;
          const tick = () => {
            const past = ((performance.now() - began) / 1000) * speed;
            const at =
              from > to ? Math.max(to, from - past) : Math.min(to, from + past);
            window.scrollTo({
              top: skills.offsetTop + at * innerHeight,
              behavior: "instant",
            });
            const most = Math.max(
              covers(desk),
              history.dataset.on === "true" ? covers(history) : 0,
            );
            if (most < 0.95) blank++;
            if (performance.now() - began < 5000) requestAnimationFrame(tick);
            else resolve(blank);
          };
          requestAnimationFrame(tick);
        }),
      [from, to, speed] as const,
    );
    expect(blank, `${from} to ${to}`).toBe(0);
    // Nothing is held once it has caught up.
    await expect(page.locator(".skills-stage")).toHaveCSS("position", "sticky");
    await expect(page.locator(".about-stage")).toHaveCSS("position", "sticky");
  }
});
