import { readFile } from "node:fs/promises";
import { test, expect, type Page } from "@playwright/test";

const names = [
  "Salapiya",
  "TindaTrack",
  "HomeRoom",
  "TravelWise",
  "RADMedics",
  "My portfolio",
  "RentEase",
];
const ids = names.map((name) => name.split(" ").at(-1)!.toLowerCase());
const ready = (page: Page) =>
  expect(page.locator("html")).toHaveAttribute("data-projects-motion", "true");
const go = (page: Page, top: number) =>
  page.evaluate((top) => scrollTo({ top, behavior: "instant" }), top);
/** How much of each piece between two projects is drawn. */
const line = (page: Page) =>
  page
    .locator("[data-bend]:visible, [data-bend][data-empty]")
    .evaluateAll((bends) =>
      bends
        .filter((bend) => bend.getBoundingClientRect().width)
        .map((bend) => {
          const style = getComputedStyle(bend.querySelector("path")!);
          return bend.hasAttribute("data-empty")
            ? 0
            : 1 - parseFloat(style.strokeDashoffset);
        }),
    );

/** It glides after the scroll, in as many frames as the computer can give it. Between
 *  two pieces nothing changes for a while, so that alone doesn't mean it's there. */
const glided = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const paths = [...document.querySelectorAll("[data-bend] path")];
        let last = "";
        let quiet = 0;
        const check = () => {
          const now = paths
            .map((path) => getComputedStyle(path).strokeDashoffset)
            .join();
          quiet = now === last ? quiet + 1 : 0;
          last = now;
          if (quiet > 60) resolve();
          else requestAnimationFrame(check);
        };
        check();
      }),
  );

test("every project is on the list once, in order, and opens", async ({
  page,
  browser,
  baseURL,
}) => {
  const plain = await browser.newContext({ baseURL, javaScriptEnabled: false });
  for (const where of [page, await plain.newPage()]) {
    await where.goto("/projects/");
    const main = where.locator("main");
    expect(
      await main.getByRole("heading", { level: 2 }).allInnerTexts(),
    ).toEqual(names);
    for (const [i, name] of names.entries()) {
      const link = main.getByRole("link", { name, exact: true });
      await expect(link).toHaveCount(1);
      await expect(link).toHaveAttribute("href", `/projects/${ids[i]}/`);
      // The picture opens it too.
      await expect(
        main.locator(`.row-picture a[href="/projects/${ids[i]}/"] img`),
      ).toBeVisible();
    }
  }
  await plain.close();
});

for (const [width, height] of [
  [390, 844],
  [1700, 955],
  [2560, 1300],
] as const)
  test(`motion the line winds through the projects and back at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/projects/");
    await ready(page);
    const end = await page.evaluate(
      () => document.documentElement.scrollHeight - innerHeight,
    );
    const down: number[][] = [];
    for (let step = 0; step <= 8; step++) {
      await go(page, (end * step) / 8);
      await glided(page);
      const drawn = await line(page);
      expect(drawn).toHaveLength(names.length);
      // Never a later piece before the one it comes from is done.
      const open = drawn.findIndex((part) => part < 1);
      if (open >= 0)
        for (const part of drawn.slice(open + 1)) expect(part).toBe(0);
      down.push(drawn);
    }
    const sum = (parts: number[]) => parts.reduce((a, b) => a + b, 0);
    down
      .slice(1)
      .forEach((parts, i) =>
        expect(sum(parts)).toBeGreaterThanOrEqual(sum(down[i]!)),
      );
    expect(sum(down[0]!)).toBeLessThan(names.length - 1);
    expect(down.at(-1)).toEqual(names.map(() => 1));
    await go(page, 0);
    await expect
      .poll(async () => sum(await line(page)))
      .toBeCloseTo(sum(down[0]!), 1);
  });

test("motion the line joins one picture to the next", async ({ page }) => {
  for (const width of [390, 768, 820, 1024, 1700]) {
    await page.setViewportSize({ width, height: 955 });
    await page.goto("/projects/");
    await ready(page);
    const joints = await page.evaluate(() => {
      const box = (part: Element) => part.getBoundingClientRect();
      const pictures = [...document.querySelectorAll(".row-picture")].map(box);
      return [...document.querySelectorAll<SVGSVGElement>("[data-bend]")]
        .filter((bend) => box(bend).width)
        .map((bend, i) => {
          const path = bend.querySelector("path")!;
          const [first, last] = [0, path.getTotalLength()].map((at) =>
            path.getPointAtLength(at).matrixTransform(bend.getScreenCTM()!),
          );
          const inside = (point: DOMPoint, picture: DOMRect) =>
            point.x > picture.left &&
            point.x < picture.right &&
            point.y > picture.top - 1 &&
            point.y < picture.bottom + 1;
          return (
            (!i || inside(first!, pictures[i - 1]!)) &&
            inside(last!, pictures[i]!)
          );
        });
    });
    // Both ends are behind a picture.
    expect(joints, `at ${width}`).toEqual(names.map(() => true));
  }
});

test("each circle is around the right part of its picture", async ({
  page,
}) => {
  test.setTimeout(60000);
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [820, 1100],
    [1280, 680],
    [1904, 992],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const id of ids) {
      if (id === "portfolio") continue;
      const source = await readFile(`src/content/projects/${id}.md`, "utf8");
      const written = [...source.matchAll(/mark: \[(.+)\]/g)].map((match) =>
        match[1]!.split(",").map(Number),
      );
      await page.goto(`/projects/${id}/`);
      await ready(page);
      const phone = width < 768;
      // Salapiya has a picture for each, one after the other.
      const expected =
        id === "salapiya"
          ? written.filter((_, i) => i % 2 === (phone ? 1 : 0))
          : written;
      const circles = await page
        .locator("[data-pointer]:visible")
        .evaluateAll((pictures) =>
          pictures.map((picture) => {
            const image = picture.querySelector("img")!;
            const frame = image.getBoundingClientRect();
            const scale =
              Number(image.getAttribute("width")) / Math.max(1, frame.width);
            const svg = [
              ...picture.querySelectorAll<SVGSVGElement>(".pointed-line"),
            ].find((line) => line.getBoundingClientRect().width)!;
            // Around, but not the way out of it.
            const path = svg.querySelector("path")!;
            const total = path.getTotalLength();
            const points = Array.from({ length: 400 }, (_, i) =>
              path
                .getPointAtLength((total * i) / 399)
                .matrixTransform(svg.getScreenCTM()!),
            ).map(({ x, y }) => [
              (x - frame.left) * scale,
              (y - frame.top) * scale,
            ]);
            return { points, wide: Number(image.getAttribute("width")) };
          }),
        );
      expect(circles).toHaveLength(expected.length);
      circles.forEach(({ points, wide }, i) => {
        const [left, top, w, h] = expected[i]! as [
          number,
          number,
          number,
          number,
        ];
        const at = `${id} ${i} at ${width}px`;
        const near = (value: number, goal: number) =>
          Math.abs(value - goal) < wide * 0.004;
        const has = (test: (x: number, y: number) => boolean) =>
          points.some(([x, y]) => test(x!, y!));
        // It touches all four sides, and nothing of it is inside.
        expect(
          has((x) => near(x, left)),
          at,
        ).toBe(true);
        expect(
          has((x) => near(x, left + w)),
          at,
        ).toBe(true);
        expect(
          has((_, y) => near(y, top)),
          at,
        ).toBe(true);
        expect(
          has((_, y) => near(y, top + h)),
          at,
        ).toBe(true);
        expect(
          has(
            (x, y) =>
              x > left + w * 0.15 &&
              x < left + w * 0.85 &&
              y > top + h * 0.1 &&
              y < top + h * 0.9,
          ),
          at,
        ).toBe(false);
      });
    }
  }
});

test("motion a circle is drawn once its picture is in view, and undone below it", async ({
  page,
}) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/projects/salapiya/");
    await ready(page);
    const pictures = page.locator("[data-pointer]:visible");
    await expect(pictures).toHaveCount(4);
    const last = pictures.last();
    const offset = () =>
      last
        .locator("path")
        .last()
        .evaluate((path) =>
          parseFloat(getComputedStyle(path).strokeDashoffset),
        );
    await expect(last).not.toHaveAttribute("data-drawn");
    await expect.poll(offset).toBeGreaterThan(1);
    const mark = await last
      .locator("[data-mark]")
      .evaluate((mark) => mark.getBoundingClientRect().top + scrollY);
    await go(page, mark - 450);
    await expect(last).toHaveAttribute("data-drawn");
    await expect.poll(offset).toBe(0);
    for (const picture of await pictures.all())
      await expect(picture).toHaveAttribute("data-drawn");
    await go(page, 0);
    await expect(last).not.toHaveAttribute("data-drawn");
    await expect.poll(offset).toBeGreaterThan(1);
  }
});

test("phones get pictures and parts they can read", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/projects/salapiya/");
  await expect(page.locator(".pointed-phone:visible")).toHaveCount(4);
  await expect(page.locator(".pointed-wide:visible")).toHaveCount(0);
  for (const [id, count] of [
    ["tindatrack", 3],
    ["homeroom", 1],
    ["radmedics", 1],
  ] as const) {
    await page.goto(`/projects/${id}/`);
    const parts = page.locator(".pointed-near:visible");
    await expect(parts).toHaveCount(count);
    for (const part of await parts.all()) {
      await part.scrollIntoViewIfNeeded();
      // Larger than in the picture above it, and it fills its frame.
      const fit = await part.evaluate((part) => {
        const small = part.parentElement!.querySelector("img")!;
        const large = part.querySelector("img")!;
        const [a, b] = [large, part.firstElementChild!].map((element) =>
          element.getBoundingClientRect(),
        );
        return {
          times: a!.width / small.getBoundingClientRect().width,
          covered:
            a!.left <= b!.left + 4 &&
            a!.right >= b!.right - 4 &&
            a!.top <= b!.top + 4 &&
            a!.bottom >= b!.bottom - 4,
        };
      });
      expect(fit.times).toBeGreaterThan(1.7);
      expect(fit.covered).toBe(true);
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator(".pointed-near:visible")).toHaveCount(0);
  await page.goto("/projects/salapiya/");
  await expect(page.locator(".pointed-wide:visible")).toHaveCount(4);
  await expect(page.locator(".phones img:visible")).toHaveCount(4);
});

test("motion nothing on the project pages waits to be read", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    const look = () => {
      document
        .querySelectorAll("main :is(h1, h2, h3, p, li, figcaption, a, img)")
        .forEach((element) => {
          const { opacity, visibility, clipPath } = getComputedStyle(element);
          if (
            opacity !== "1" ||
            visibility !== "visible" ||
            clipPath !== "none"
          )
            seen.push(element.outerHTML.slice(0, 80));
        });
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  for (const path of ["", "salapiya/", "portfolio/"]) {
    await page.goto(`/projects/${path}`);
    await ready(page);
    await page.waitForTimeout(500);
    expect(
      await page.evaluate(() => (window as unknown as { seen: string[] }).seen),
    ).toEqual([]);
  }
});

test("every line is there with reduced motion, without a script, and on paper", async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(60000);
  const whole = async (where: Page, how: string) => {
    for (const path of ["", ...ids.map((id) => `${id}/`)]) {
      await where.goto(`/projects/${path}`);
      if (how === "paper") {
        // From the top, where most of it hasn't been drawn yet.
        await ready(where);
        await where.emulateMedia({ media: "print" });
      }
      const lines = await where.evaluate(() =>
        [...document.querySelectorAll(".bend path, .pointed-line path")]
          .filter((path) => path.getBoundingClientRect().height)
          .map((path) => {
            const style = getComputedStyle(path);
            return (
              style.visibility === "visible" &&
              (style.strokeDasharray === "none" ||
                parseFloat(style.strokeDashoffset) === 0)
            );
          }),
      );
      expect(lines.length, `${path} ${how}`).toBeGreaterThan(0);
      expect(lines, `${path} ${how}`).not.toContain(false);
    }
  };
  const plain = await browser.newContext({ baseURL, javaScriptEnabled: false });
  await whole(await plain.newPage(), "without a script");
  await page.goto("/projects/");
  await ready(page);
  await page.selectOption("#motion-preference", "reduced");
  await expect(page.locator("html")).not.toHaveAttribute(
    "data-projects-motion",
  );
  // Switched off partway, the pieces are put back as they were written.
  await expect(page.locator("[data-bend]").first()).toHaveAttribute(
    "viewBox",
    "0 0 1 1",
  );
  await whole(page, "reduced");
  await page.selectOption("#motion-preference", "full");
  await whole(page, "paper");
  await plain.close();
});

test("my old portfolio's address still works", async ({ page }) => {
  await page.goto("/projects/original-portfolio/");
  await expect(page).toHaveURL(/\/projects\/portfolio\/$/);
  await expect(page.locator("h1")).toHaveText("My portfolio");
  for (const name of ["Before", "Now"])
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
});

test("the project pages say what I did, and lead on", async ({ page }) => {
  for (const [i, id] of ids.entries()) {
    await page.goto(`/projects/${id}/`);
    const main = page.locator("main");
    await expect(main.locator("h1")).toHaveText(names[i]!);
    expect(await main.innerText()).toMatch(/\bI (built|worked|wanted|keep)\b/);
    expect(await main.innerText()).not.toMatch(
      /verif|not attributed|case study|archive|claim|evidence|Status/i,
    );
    await expect(
      main.getByRole("link", { name: "All projects" }),
    ).toHaveAttribute("href", "/projects/");
    await expect(
      main.getByRole("link", { name: `Next ${names[(i + 1) % 7]}` }),
    ).toHaveAttribute("href", `/projects/${ids[(i + 1) % 7]}/`);
  }
});
