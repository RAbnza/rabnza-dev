import { test, expect, type Page } from "@playwright/test";
import { experience, skills, work } from "../../src/data/resume";

const parts = ["Experience", "Projects", "Skills", "Education"];
const ready = (page: Page) =>
  expect(page.locator("html")).toHaveAttribute("data-resume-motion", "true");
const go = (page: Page, top: number) =>
  page.evaluate((top) => scrollTo({ top, behavior: "instant" }), top);
/** How much of each piece of the line is drawn, and which dots are filled. */
const line = (page: Page) =>
  page.locator("[data-part]").evaluateAll((parts) => ({
    drawn: parts
      .slice(0, -1)
      .map(
        (part) => new DOMMatrix(getComputedStyle(part, "::before").transform).d,
      ),
    filled: parts.map(
      (part) =>
        getComputedStyle(part.querySelector("h2")!, "::before")
          .backgroundColor !== "rgb(255, 255, 255)",
    ),
  }));

test("the résumé has everything on it, each thing once", async ({
  page,
  browser,
  baseURL,
}) => {
  const plain = await browser.newContext({ baseURL, javaScriptEnabled: false });
  for (const where of [page, await plain.newPage()]) {
    await where.goto("/resume/");
    const sheet = where.locator("main");
    expect(
      await sheet.getByRole("heading", { level: 2 }).allInnerTexts(),
    ).toEqual(parts);
    for (const { title, dates, points, href, source } of [
      ...experience,
      ...work,
    ]) {
      await expect(
        sheet.getByRole("heading", { name: title, exact: true }),
      ).toHaveCount(1);
      if (dates) await expect(sheet.getByText(dates)).toBeVisible();
      for (const point of points)
        await expect(sheet.getByText(point)).toBeVisible();
      await expect(
        sheet.getByRole("link", { name: title, exact: true }),
      ).toHaveCount(href ? 1 : 0);
      await expect(
        sheet.getByRole("link", { name: `${title} on GitHub` }),
      ).toHaveCount(source ? 1 : 0);
    }
    for (const { name, list } of skills) {
      await expect(sheet.getByText(name, { exact: true })).toBeVisible();
      await expect(
        sheet.getByText(list.join(", "), { exact: true }),
      ).toBeVisible();
    }
    const pdf = sheet.getByRole("link", { name: "View the PDF" });
    await expect(pdf).toHaveAttribute("target", "_blank");
    const file = await where.request.get((await pdf.getAttribute("href"))!);
    expect(file.headers()["content-type"]).toContain("pdf");
    // Only the PDF has my phone number.
    expect(await where.content()).not.toMatch(/\b09\d{9}\b|\+63/);
  }
  await plain.close();
});

test("motion nothing on the résumé waits to be read", async ({ page }) => {
  // From the very first picture of the page on.
  await page.addInitScript(() => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    const look = () => {
      document.querySelectorAll(".sheet *").forEach((element) => {
        const { opacity, visibility, clipPath } = getComputedStyle(element);
        if (opacity !== "1" || visibility !== "visible" || clipPath !== "none")
          seen.push(element.outerHTML.slice(0, 80));
      });
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.goto("/resume/");
  await ready(page);
  await page.waitForTimeout(800);
  expect(
    await page.evaluate(() => (window as unknown as { seen: string[] }).seen),
  ).toEqual([]);
});

for (const [width, height] of [
  [390, 844],
  [1280, 680],
  [1700, 955],
  [2560, 1300],
  // Nearly all of it at once.
  [1080, 1900],
] as const)
  test(`motion the résumé's line reaches each part in order at ${width}×${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/resume/");
    await ready(page);
    const end = await page.evaluate(
      () => document.documentElement.scrollHeight - innerHeight,
    );
    for (const way of [1, -1]) {
      for (let step = 0; step <= 14; step++) {
        await go(page, end * (way > 0 ? step / 14 : 1 - step / 14));
        await page.waitForTimeout(90);
        const { drawn } = await line(page);
        // A piece only once all of the one before it is there.
        drawn.slice(1).forEach((share, i) => {
          if (share > 0) expect(drawn[i]).toBeGreaterThan(0.999);
        });
      }
      const all = way > 0;
      if (all) {
        await expect
          .poll(() => line(page))
          .toEqual({ drawn: [1, 1, 1], filled: [true, true, true, true] });
        await expect(
          page.getByRole("heading", { name: "Education" }),
        ).toBeInViewport();
      } else {
        await expect
          .poll(async () => (await line(page)).filled.at(-1))
          .toBe(false);
        expect((await line(page)).filled[0]).toBe(true);
      }
    }
  });

test("the résumé's line is finished without motion and on paper", async ({
  page,
}) => {
  const whole = { drawn: [1, 1, 1], filled: [true, true, true, true] };
  await page.goto("/resume/");
  await ready(page);
  await page.emulateMedia({ media: "print" });
  await expect.poll(() => line(page)).toEqual(whole);
  for (const part of [".site-header", ".site-footer", ".outline-button"])
    await expect(page.locator(part)).toBeHidden();
  await expect(page.locator(".sheet")).toHaveCSS("box-shadow", "none");
  await page.emulateMedia({ media: "screen" });
  await page.selectOption("#motion-preference", "reduced");
  await expect.poll(() => line(page)).toEqual(whole);
  await page.reload();
  expect(await line(page)).toEqual(whole);
  await page.selectOption("#motion-preference", "full");
  await ready(page);
  await go(page, 0);
  await expect.poll(async () => (await line(page)).filled.at(-1)).toBe(false);
});

test("the top bar blends into the résumé's background", async ({ page }) => {
  await page.goto("/resume/");
  const wall = "rgb(241, 235, 253)";
  await expect(page.locator(".site-header")).toHaveCSS(
    "background-color",
    wall,
  );
  await expect(page.locator("main")).toHaveCSS("background-color", wall);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
    "content",
    "#f1ebfd",
  );
});
