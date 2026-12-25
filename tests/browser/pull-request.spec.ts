import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";
import { changes } from "../../src/data/pullRequest";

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
/** Where each part comes to rest, in thousandths of a screen from when it locks:
 *  the title, and the three changes. */
const rests = [230, 1120, 1940, 2730];

const ready = (page: Page) =>
  expect(page.locator("html")).toHaveAttribute("data-journey-motion", "true");

/** Goes there, and waits until nothing moves. */
const scrollTo = async (page: Page, time: number) => {
  await page.evaluate((time) => {
    const top = document.querySelector<HTMLElement>("#pull-request")!.offsetTop;
    window.scrollTo({
      top: top + (time / 1000) * innerHeight,
      behavior: "instant",
    });
  }, time);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const parts = document.querySelectorAll("#pull-request [style]");
        let last = "";
        let since = performance.now();
        let frames = 0;
        const check = () => {
          const now = [...parts].map((el) => el.getAttribute("style")).join();
          if (now !== last) {
            since = performance.now();
            frames = 0;
          }
          last = now;
          // Both, so a slow first frame isn't taken for the end.
          if (frames++ > 12 && performance.now() - since > 250) resolve();
          else requestAnimationFrame(check);
        };
        check();
      }),
  );
};

for (const [width, height] of sizes)
  test(`motion every change is readable and gets its check at ${width}×${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/?request");
    await ready(page);
    await page.evaluate(() => document.fonts.ready);
    for (const [index, rest] of rests.entries()) {
      await scrollTo(page, rest);
      const found = await page.evaluate((index) => {
        const stacked = matchMedia(
          "(max-width: 47.99rem), (max-aspect-ratio: 1/1)",
        ).matches;
        const every = [
          ...document.querySelectorAll<HTMLElement>("[data-change]"),
        ];
        // They stay as they come, or take turns where there's no room.
        const shown = index
          ? every.slice(stacked ? index - 1 : 0, index)
          : [document.querySelector<HTMLElement>("[data-request-title]")!];
        const header = document
          .querySelector(".site-header")!
          .getBoundingClientRect().bottom;
        const wrong: string[] = [];
        const boxes: { text: string; rect: DOMRect }[] = [];
        for (const part of [
          ...shown,
          document.querySelector("[data-request-bar]")!,
        ]) {
          const walker = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
          while (walker.nextNode()) {
            const text = walker.currentNode.textContent!.trim();
            const parent = walker.currentNode.parentElement!;
            if (!text || parent.closest(".sr-only")) continue;
            // The title in the bar only comes once the big one has gone.
            if (parent.checkVisibility({ opacityProperty: true }) === false)
              continue;
            const range = document.createRange();
            range.selectNodeContents(walker.currentNode);
            for (const rect of range.getClientRects())
              boxes.push({ text, rect });
          }
        }
        for (const { text, rect } of boxes)
          if (
            rect.left < 0 ||
            rect.right > innerWidth ||
            rect.top < header ||
            rect.bottom > innerHeight
          )
            wrong.push(`cut off: ${text}`);
        const picture = document
          .querySelector("[data-request-art]")!
          .getBoundingClientRect();
        if (
          picture.left < 0 ||
          picture.right > innerWidth ||
          picture.top < header ||
          picture.bottom > innerHeight
        )
          wrong.push("the picture is cut off");
        for (const { text, rect } of boxes)
          if (
            Math.min(rect.right, picture.right) -
              Math.max(rect.left, picture.left) >
              1 &&
            Math.min(rect.bottom, picture.bottom) -
              Math.max(rect.top, picture.top) >
              1
          )
            wrong.push(`the picture is on: ${text}`);
        // No line runs through what's to be read, or through the checks.
        const read = [
          ...boxes,
          ...[...document.querySelectorAll("[data-request-status] *")].map(
            (part) => ({
              text: "the checks",
              rect: part.getBoundingClientRect(),
            }),
          ),
        ];
        for (const path of document.querySelectorAll<SVGPathElement>(
          "[data-request-link]",
        )) {
          const matrix = path.getScreenCTM()!;
          const length = path.getTotalLength();
          for (let at = 0; at <= length; at += 4) {
            const { x, y } = path.getPointAtLength(at).matrixTransform(matrix);
            for (const { text, rect } of read)
              if (
                x > rect.left - 2 &&
                x < rect.right + 2 &&
                y > rect.top + 2 &&
                y < rect.bottom - 2
              )
                wrong.push(`line through: ${text}`);
          }
        }
        return {
          wrong: [...new Set(wrong)],
          size: Math.min(
            ...shown.flatMap((part) =>
              [...part.querySelectorAll("p, h2")].map((text) =>
                parseFloat(getComputedStyle(text).fontSize),
              ),
            ),
          ),
          seen: every.map((part) =>
            part.checkVisibility({ opacityProperty: true }),
          ),
          expected: every.map((part) => shown.includes(part)),
          checked: document.querySelectorAll(
            ".request-checks [data-check][data-done]",
          ).length,
        };
      }, index);
      expect(found.wrong, `part ${index}`).toEqual([]);
      expect(found.checked).toBe(index);
      expect(found.seen, `part ${index}`).toEqual(found.expected);
      expect(found.size).toBeGreaterThanOrEqual(15);
    }
    await expect(
      page.getByRole("link", { name: "Get Salapiya" }),
    ).toBeInViewport({ ratio: 1 });
  });

test("motion each change does something to the picture", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  const picture = () =>
    page.evaluate(() => {
      const seen = (selector: string) =>
        document
          .querySelector(selector)!
          .checkVisibility({ opacityProperty: true, visibilityProperty: true });
      return {
        notes: seen("[data-slip]"),
        wires: seen('[data-draw^="0"]'),
        screen: seen("[data-screen]"),
        phone: seen("[data-phone]"),
      };
    });
  const steps = [];
  for (const rest of rests) {
    await scrollTo(page, rest);
    steps.push(await picture());
  }
  const none = { notes: false, wires: false, screen: false, phone: false };
  expect(steps).toEqual([
    { ...none, notes: true },
    { ...none, wires: true },
    { ...none, wires: true, screen: true },
    { ...none, wires: true, screen: true, phone: true },
  ]);
});

for (const [width, height] of [
  [390, 844],
  [1440, 900],
] as const)
  test(`motion the pull request plays forwards and backwards to the same picture at ${width}×${height}`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await ready(page);
    const times = [-900, -300, 120, 400, 650, 850, 1400, 1700, 2300, 2800];
    const picture = async () => {
      // Its last bit is too small to see, so it can look still before it's there.
      await page.waitForTimeout(600);
      return page.evaluate(() =>
        [...document.querySelectorAll("#pull-request, #pull-request *")].map(
          (el) =>
            [
              // In whichever order they were set.
              (el.getAttribute("style") ?? "")
                .split(";")
                .map((rule) => rule.trim())
                .filter((rule) => rule && !rule.startsWith("will-change"))
                .sort(),
              el.hasAttribute("data-done"),
              el.getAttribute("d"),
            ].join(),
        ),
      );
    };
    const seen = [];
    for (const time of times) {
      await scrollTo(page, time);
      seen.push(await picture());
    }
    expect(new Set(seen.map(String)).size).toBe(times.length);
    for (const [index, time] of [...times.entries()].reverse()) {
      await scrollTo(page, time);
      expect(await picture(), `at ${time}`).toEqual(seen[index]);
    }
  });

test("motion the line arrives where the history left it, and goes on to the merge", async ({
  page,
}) => {
  for (const [width, height] of [
    [390, 844],
    [1024, 768],
    [1440, 900],
    [1920, 1080],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto(`/?${width}`);
    await ready(page);
    // The strip's top is where the history's stage ends.
    await scrollTo(page, -1000 - 120_000 / height);
    const entering = await page.evaluate(() => {
      const middle = (box: DOMRect) => box.left + box.width / 2;
      const exits = [
        ...document.querySelectorAll<HTMLElement>(
          "[data-main], [data-mini-exit]",
        ),
      ].map((el) => middle(el.getBoundingClientRect()));
      const bridge = document.querySelector("[data-bridge]")!;
      return {
        exits,
        line: middle(
          bridge.querySelector("[data-bridge-line]")!.getBoundingClientRect(),
        ),
        gap:
          bridge.getBoundingClientRect().top -
          document.querySelector(".skills-stage")!.getBoundingClientRect()
            .bottom,
      };
    });
    expect(Math.abs(entering.gap)).toBeLessThan(1.5);
    expect(
      Math.min(...entering.exits.map((x) => Math.abs(x - entering.line))),
    ).toBeLessThan(2);
    await scrollTo(page, 3100);
    const leaving = await page.evaluate(() => {
      const end = (path: SVGPathElement, at: number) =>
        path.getPointAtLength(at).matrixTransform(path.getScreenCTM()!);
      const last = [
        ...document.querySelectorAll<SVGPathElement>("[data-request-link]"),
      ].at(-1)!;
      const box = document.querySelector<SVGPathElement>("[data-merge-line]")!;
      const a = end(last, last.getTotalLength());
      const b = end(box, 0);
      return Math.hypot(a.x - b.x, a.y - b.y);
    });
    expect(leaving, `${width}`).toBeLessThan(1.5);
  }
});

for (const [width, height, pause] of [
  [1700, 955, 60],
  [1440, 900, 20],
  [390, 844, 40],
] as const)
  test(`motion a mouse wheel never pulls the page back and forth at ${width}×${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await ready(page);
    await scrollTo(page, -2400);
    await page.evaluate(() => {
      const stage = document.querySelector(".skills-stage")!;
      const seen: number[] = [];
      Object.assign(window, { seen });
      const look = () => {
        seen.push(stage.getBoundingClientRect().bottom);
        requestAnimationFrame(look);
      };
      look();
    });
    await page.mouse.move(width / 5, height / 2);
    for (let turn = 0; turn < 45; turn++) {
      await page.mouse.wheel(0, 100);
      await page.waitForTimeout(pause);
    }
    await page.waitForTimeout(1200);
    const back = await page.evaluate(() => {
      const { seen } = window as unknown as { seen: number[] };
      return {
        moved: seen[0]! - seen.at(-1)!,
        most: Math.max(...seen.slice(1).map((now, i) => now - seen[i]!)),
      };
    });
    expect(back.moved).toBeGreaterThan(height);
    expect(back.most).toBeLessThan(2);
  });

for (const [width, height, step, pause] of [
  [1904, 992, 300, 30],
  [1700, 955, 100, 8],
  [1280, 680, 100, 40],
  [390, 844, 120, 16],
] as const)
  test(`motion one line goes from the history to the merge at ${width}×${height}`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await ready(page);
    // It's set up when it gets near; then back to before the line leaves.
    await scrollTo(page, -1500);
    await scrollTo(page, -2900);
    await page.evaluate(() => {
      const get = (selector: string, at = 0) =>
        document.querySelectorAll<HTMLElement | SVGPathElement>(selector)[at]!;
      const drawn = (path: HTMLElement | SVGPathElement) =>
        path.style.visibility === "hidden" || path.style.opacity === "0"
          ? 0
          : parseFloat(path.style.strokeDasharray || "1");
      const grown = ({ style }: HTMLElement | SVGPathElement) =>
        parseFloat(style.transform.match(/scaleY\((.*)\)/)?.[1] ?? "1");
      const history = get("[data-main]", 1);
      const strip = get("[data-bridge-line]");
      const into = get("[data-request-link]");
      const picture = get("[data-morph]");
      const out = get("[data-request-link]", 1);
      const merge = get("[data-merge-line]");
      const dots = get("[data-merge-dots]");
      const seen: Record<string, number>[] = [];
      Object.assign(window, { seen });
      // In the order the line goes through them.
      const look = () => {
        seen.push({
          history: grown(history),
          strip: grown(strip),
          into: drawn(into),
          picture: drawn(picture),
          out: drawn(out),
          merge: drawn(merge),
          dots: dots.style.strokeDasharray ? drawn(dots) / 10 : drawn(dots),
        });
        requestAnimationFrame(look);
      };
      look();
    });
    const state = () =>
      page.evaluate(() =>
        Object.values(
          (window as unknown as { seen: Record<string, number>[] }).seen.at(
            -1,
          )!,
        ).slice(1),
      );
    await page.mouse.move(width / 5, height / 2);
    expect(await state()).toEqual([0, 0, 0, 0, 0, 0]);
    expect(
      await page.evaluate(
        () =>
          (window as unknown as { seen: Record<string, number>[] }).seen[0]!
            .history,
      ),
    ).toBeLessThan(1);
    // Down to the end of the page, and back.
    for (const way of [1, -1]) {
      for (let turn = 0; turn < (height * 7.2) / step; turn++) {
        await page.mouse.wheel(0, way * step);
        await page.waitForTimeout(pause);
      }
      const all = way > 0 ? 1 : 0;
      await expect.poll(state).toEqual([all, all, all, all, all, all]);
    }
    // Each part only once the one before it has arrived.
    const early = await page.evaluate(() => {
      const found: Record<string, string> = {};
      for (const parts of (
        window as unknown as { seen: Record<string, number>[] }
      ).seen) {
        const list = Object.entries(parts);
        list.slice(1).forEach(([name, share], i) => {
          const [before, whole] = list[i]!;
          if (share > 0 && whole < 1)
            found[`${name} before ${before}`] ??= `${share}, ${whole}`;
        });
      }
      return found;
    });
    expect(early).toEqual({});
  });

for (const [width, height, scale] of [
  [1904, 992, 0.9],
  [1904, 992, 0.8],
  [1530, 860, 1.1],
  [1360, 764, 1.25],
] as const)
  test(`motion no thin line shows between sections at ${scale * 100}%`, async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      baseURL,
      viewport: { width, height },
      deviceScaleFactor: scale,
    });
    const page = await context.newPage();
    await page.goto("/");
    await ready(page);
    await scrollTo(page, -700);
    const strip = page.locator("[data-bridge]");
    for (let turn = 0; turn < 12; turn++) {
      // Lands between pixels, on its way and at rest.
      await page.mouse.wheel(0, turn % 2 ? 7.3 : 3.7);
      await page.waitForTimeout(turn % 3 ? 30 : 250);
      const { top, bottom } = await strip.evaluate((strip) => {
        const { top, bottom } = strip.getBoundingClientRect();
        return { top, bottom };
      });
      const shot = await page.screenshot({ type: "png" });
      // A row of pixels that's like neither the one above nor the one below.
      const odd = await page.evaluate(
        async ([image, edges]) => {
          const picture = await createImageBitmap(
            await (await fetch(`data:image/png;base64,${image}`)).blob(),
          );
          const canvas = new OffscreenCanvas(picture.width, picture.height);
          const context = canvas.getContext("2d")!;
          context.drawImage(picture, 0, 0);
          // Clear of the line, the grid, and the words.
          const x = Math.round(picture.width * 0.6);
          const pixel = (y: number) => [
            ...context.getImageData(x, y, 1, 1).data,
          ];
          const apart = (a: number, b: number) =>
            Math.max(...pixel(a).map((v, i) => Math.abs(v - pixel(b)[i]!)));
          const found = apart(0, 4) > 8 ? ["above the header"] : [];
          for (const edge of edges) {
            const at = Math.round((edge * picture.height) / innerHeight);
            for (let y = at - 5; y <= at + 5; y++)
              if (Math.min(apart(y, y - 2), apart(y, y + 2)) > 12)
                found.push(`at ${y}, near ${at}`);
          }
          return found;
        },
        [shot.toString("base64"), [top, bottom]] as const,
      );
      expect(odd, `turn ${turn}`).toEqual([]);
    }
    await context.close();
  });

test("motion fast scrolling never leaves the pull request blank", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto("/");
  await ready(page);
  for (const [from, to, speed] of [
    [-3, 2.8, 8],
    [2.5, -4, 12],
    [-2.5, 2.6, 15],
  ] as const) {
    await scrollTo(page, from * 1000);
    const blank = await page.evaluate(
      ([from, to, speed]) =>
        new Promise<number>((resolve) => {
          const next = document.querySelector<HTMLElement>("#pull-request")!;
          const parts = [".skills-stage", "[data-bridge]", ".request-view"].map(
            (name) => document.querySelector(name)!,
          );
          const began = performance.now();
          let blank = 0;
          const tick = () => {
            const past = ((performance.now() - began) / 1000) * speed;
            const at =
              from > to ? Math.max(to, from - past) : Math.min(to, from + past);
            window.scrollTo({
              top: next.offsetTop + at * innerHeight,
              behavior: "instant",
            });
            let covered = 0;
            for (const part of parts) {
              const { top, bottom } = part.getBoundingClientRect();
              covered += Math.max(
                0,
                Math.min(bottom, innerHeight) - Math.max(top, 0),
              );
            }
            if (covered < innerHeight * 0.97) blank++;
            if (performance.now() - began < 4000) requestAnimationFrame(tick);
            else resolve(blank);
          };
          requestAnimationFrame(tick);
        }),
      [from, to, speed] as const,
    );
    expect(blank, `${from} to ${to}`).toBe(0);
  }
});

// Some browsers move the page before a script hears of it, so there a stage that's
// held in place while another passes it jumps.
test("motion the page itself moves the pull request over the history", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto("/");
  await ready(page);
  for (const [from, to, speed] of [
    [-3, 1.5, 9],
    [-1.6, 0.6, 2],
    [1.5, -1.6, 5],
  ] as const) {
    await scrollTo(page, from * 1000);
    const wrong = await page.evaluate(
      ([from, to, speed]) =>
        new Promise<{ request: number; history: number; seen: number }>(
          (resolve) => {
            const next = document.querySelector<HTMLElement>("#pull-request")!;
            const strip = document.querySelector("[data-bridge]")!;
            /** How far a stage is from where the page alone would have it. */
            const off = (section: Element) => {
              const box = section.getBoundingClientRect();
              const stage = section
                .querySelector(".scene-stage")!
                .getBoundingClientRect();
              return Math.abs(
                stage.top -
                  Math.min(Math.max(box.top, 0), box.bottom - stage.height),
              );
            };
            const history = document.querySelector("#capabilities")!;
            const began = performance.now();
            const wrong = { request: 0, history: 0, seen: 0 };
            let row = 0;
            const tick = () => {
              const { top, bottom } = strip.getBoundingClientRect();
              const start = next
                .querySelector(".scene-stage")!
                .getBoundingClientRect().top;
              if (off(next) > 1 || Math.abs(bottom - start) > 1)
                wrong.request++;
              if (top < innerHeight && bottom > 0) {
                wrong.seen++;
                // It may take two frames to let go of the history.
                row = off(history) > 1 ? row + 1 : 0;
                if (row > 2) wrong.history++;
              } else row = 0;
              const past = ((performance.now() - began) / 1000) * speed;
              const at =
                from > to
                  ? Math.max(to, from - past)
                  : Math.min(to, from + past);
              window.scrollTo({
                top: next.offsetTop + at * innerHeight,
                behavior: "instant",
              });
              if (performance.now() - began < 2500) requestAnimationFrame(tick);
              else resolve(wrong);
            };
            requestAnimationFrame(tick);
          },
        ),
      [from, to, speed] as const,
    );
    expect(wrong.seen, `${from} to ${to}`).toBeGreaterThan(3);
    expect(wrong, `${from} to ${to}`).toMatchObject({ request: 0, history: 0 });
  }
  // The desk is held after a fast scroll, so it needs a wall of its own.
  await expect(page.locator(".about-stage")).toHaveCSS(
    "background-color",
    "rgb(241, 235, 253)",
  );
});

test("keyboard focus brings the parts of the pull request into view", async ({
  page,
}) => {
  await page.goto("/");
  await ready(page);
  const get = page.getByRole("link", { name: "Get Salapiya" });
  const merge = page.getByRole("button", { name: /^Merge me/ });
  await page.locator(".email-link").focus();
  for (const name of ["Read it as a page", "View my résumé"]) {
    await page.keyboard.press("Shift+Tab");
    await expect(page.locator(":focus")).toHaveText(new RegExp(name));
  }
  await page.keyboard.press("Shift+Tab");
  await expect(merge).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(get).toBeFocused();
  await expect(get).toBeInViewport({ ratio: 1 });
  await expect(page.locator(".request-checks [data-done]")).toHaveCount(3);
});

test("every way to my résumé opens something that's there", async ({
  page,
  request,
}) => {
  await page.goto("/");
  const links = await page
    .locator('main a[href*="resume"]')
    .evaluateAll((all) =>
      all.map((link) => ({
        text: link.textContent!.trim(),
        href: link.getAttribute("href")!,
        tab: link.getAttribute("target"),
      })),
    );
  expect(links.map(({ text }) => text)).toEqual([
    "See my résumé",
    "here’s my résumé",
    "View my résumé",
    "Read it as a page",
  ]);
  for (const { href, tab } of links) {
    const response = await request.get(href);
    expect(response.status(), href).toBe(200);
    const pdf = href.endsWith(".pdf");
    expect(response.headers()["content-type"]).toContain(pdf ? "pdf" : "html");
    expect(tab).toBe(pdf ? "_blank" : null);
  }
});

test("nothing on my pages asks for a job", async ({ request }) => {
  for (const route of ["/", "/resume/", "/projects/", "/projects/salapiya/"]) {
    const html = await (await request.get(route)).text();
    expect(html, route).not.toMatch(
      /first (developer|professional)|hiring|seeking|entry-level|junior developer|looking for (a|my)/i,
    );
  }
});

test("reduced motion and short screens show the pull request as a plain page", async ({
  page,
}) => {
  for (const [width, height, reduced] of [
    [1440, 900, true],
    [390, 844, true],
    [844, 390, false],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.selectOption("#motion-preference", reduced ? "reduced" : "full");
    await page.reload();
    await expect(page.locator("html")).not.toHaveAttribute("data-scenes");
    for (const change of changes)
      for (const text of [change.without, change.with, change.proof])
        await expect(page.getByText(text)).toBeVisible();
    const plain = await page.evaluate(() => {
      const parts = [
        ...document.querySelectorAll(
          "#pull-request :is(.request-title, .request-art, [data-change])",
        ),
      ].map((el) => el.getBoundingClientRect());
      return {
        checks: document.querySelectorAll(
          ".request-checks [data-check][data-done]",
        ).length,
        hidden: [
          ...document.querySelectorAll(
            "#pull-request :is([data-draw], [data-fade])",
          ),
        ].filter((el) => {
          const { opacity, visibility } = getComputedStyle(el);
          return opacity !== "1" || visibility !== "visible";
        }).length,
        wide: parts.some(({ left, right }) => left < 0 || right > innerWidth),
        overlaps: parts.some((a, i) =>
          parts.some(
            (b, j) =>
              i < j &&
              Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1,
          ),
        ),
        // My lane is there without the line that draws it.
        lane: getComputedStyle(document.querySelector("[data-merge-lane]")!)
          .backgroundColor,
      };
    });
    expect(plain.checks).toBe(3);
    expect(plain.hidden).toBe(0);
    expect(plain.wide).toBe(false);
    expect(plain.overlaps).toBe(false);
    if (reduced) expect(plain.lane).toBe("rgb(107, 70, 156)");
    await page.selectOption("#motion-preference", "full");
  }
});

for (const width of [390, 1440])
  test(`motion the pull request and contact are accessible at ${width}px`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await ready(page);
    for (const time of [230, 1940, 2850, 3800]) {
      await scrollTo(page, time);
      await page.waitForTimeout(time > 3000 ? 1600 : 0);
      const { violations } = await new AxeBuilder({ page })
        .include("#pull-request")
        .include("#contact")
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => n.html),
        })),
      ).toEqual([]);
    }
  });
