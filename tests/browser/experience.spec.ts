import { test, expect } from "@playwright/test";

test("portfolio flow, section state and secondary return paths are clear", async ({
  page,
}) => {
  await page.goto("/#about");
  const order = await page
    .locator("[data-journey]")
    .evaluateAll((elements) =>
      elements.map((element) => element.getAttribute("data-journey")),
    );
  expect(order).toEqual([
    "home",
    "about",
    "capabilities",
    "pull-request",
    "contact",
  ]);
  await expect(page.locator('[data-nav-section="about"]')).toHaveAttribute(
    "aria-current",
    "location",
  );
  // The history is the work, whichever name its link uses.
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Work" })
    .click();
  await expect(page.locator('[data-nav-section="work"]')).toHaveAttribute(
    "aria-current",
    "location",
  );
  await expect(page.locator("#capabilities-title")).toBeInViewport();
  await page.goto("/projects/");
  await expect(
    page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name: "Projects", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await page.getByRole("link", { name: "Salapiya", exact: true }).click();
  await expect(page.locator("h1")).toHaveText("Salapiya");
  await page.getByRole("link", { name: "All projects", exact: true }).click();
  await expect(page).toHaveURL(/\/projects\/$/);
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Portfolio", exact: true })
    .click();
  await expect(page).toHaveURL(/:\d+\/$/);
});

test("motion journey progresses and reverses on desktop and mobile, then cleans up", async ({
  page,
}) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator("html")).toHaveAttribute(
      "data-journey-motion",
      "true",
    );
    const line = page.locator("[data-bridge-line]");
    // The strip above the pull request, as a share of a screen before it.
    const move = async (fraction: number) => {
      await page.evaluate((fraction) => {
        const next = document.querySelector<HTMLElement>("#pull-request")!;
        window.scrollTo({
          top: next.offsetTop - innerHeight * (1.15 - fraction * 0.15),
          behavior: "instant",
        });
      }, fraction);
      await page.evaluate(
        () =>
          new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      );
    };
    await move(0);
    await expect
      .poll(() => line.evaluate((el) => el.style.transform))
      .not.toBe("");
    const before = await line.evaluate((el) => el.style.transform);
    const beforeSize = await line.evaluate(
      (el) => new DOMMatrix(getComputedStyle(el).transform).m22,
    );
    await move(1);
    await expect
      .poll(() => line.evaluate((el) => el.style.transform))
      .not.toBe(before);
    await move(0);
    await expect
      .poll(async () =>
        Math.abs(
          (await line.evaluate(
            (el) => new DOMMatrix(getComputedStyle(el).transform).m22,
          )) - beforeSize,
        ),
      )
      .toBeLessThan(0.01);
    await page.selectOption("#motion-preference", "reduced");
    await expect(page.locator("html")).not.toHaveAttribute(
      "data-journey-motion",
    );
    await expect(line).not.toHaveAttribute("style", /transform/);
    await expect(page.locator("#capabilities-title")).toHaveText(
      "What I’ve been building",
    );
    await page.selectOption("#motion-preference", "full");
  }
});
