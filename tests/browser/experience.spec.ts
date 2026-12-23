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
    "work",
    "more-work",
    "contact",
  ]);
  await expect(page.locator('[data-nav-section="about"]')).toHaveAttribute(
    "aria-current",
    "location",
  );
  await page
    .getByRole("link", { name: "View all projects", exact: true })
    .click();
  await expect(
    page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name: "Projects", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await page
    .getByRole("link", { name: "Explore Salapiya", exact: true })
    .click();
  await expect(
    page.getByRole("navigation", { name: "Breadcrumb" }),
  ).toContainText("Portfolio");
  await page
    .getByRole("link", { name: "Back to portfolio", exact: true })
    .click();
  await expect(page).toHaveURL(/\/#work$/);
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
    const plane = page.locator("[data-tech-plane]").first();
    const move = async (fraction: number) => {
      await page.evaluate((fraction) => {
        const stack = document.querySelector(".tech-stack")!;
        const top = stack.getBoundingClientRect().top + scrollY;
        window.scrollTo({
          top: top - innerHeight * 0.7 + stack.clientHeight * fraction,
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
    await move(-0.5);
    await expect
      .poll(() => plane.evaluate((el) => el.style.transform))
      .not.toBe("");
    const before = await plane.evaluate((el) => el.style.transform);
    const beforeX = await plane.evaluate(
      (el) => new DOMMatrix(getComputedStyle(el).transform).m41,
    );
    await move(0.7);
    await expect
      .poll(() => plane.evaluate((el) => el.style.transform))
      .not.toBe(before);
    await move(-0.5);
    await expect
      .poll(async () =>
        Math.abs(
          (await plane.evaluate(
            (el) => new DOMMatrix(getComputedStyle(el).transform).m41,
          )) - beforeX,
        ),
      )
      .toBeLessThan(1);
    await page.selectOption("#motion-preference", "reduced");
    await expect(page.locator("html")).not.toHaveAttribute(
      "data-journey-motion",
    );
    await expect(page.locator(".text-mask")).toHaveCount(0);
    await expect(plane).not.toHaveAttribute("style", /transform/);
    await expect(page.locator("#tech-title")).toHaveText("Tech stack.");
    await page.selectOption("#motion-preference", "full");
  }
});
