import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import ts from "typescript";

// Component test: run the actual contact module against the rendered form with
// injected test identifiers. All provider requests are intercepted; no mail is sent.
const source = readFileSync("src/lib/contact.ts", "utf8").replaceAll(
  /import\.meta\.env\.PUBLIC_EMAILJS_[A-Z_]+/g,
  '""',
);
const code = ts.transpileModule(source, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
  },
}).outputText;
async function configure(page: Page) {
  await page.goto("/#contact");
  await page.evaluate(async (code) => {
    const module = await import(
      `data:text/javascript,${encodeURIComponent(code)}`
    );
    module.setupContactForm({
      service: "test-service",
      template: "test-template",
      publicKey: "test-public-key",
    });
  }, code);
}
const mergeButton = (page: Page) =>
  page.getByRole("button", { name: "Merge me into your project" });
const nameField = (page: Page) => page.getByLabel("Name", { exact: true });
async function fill(page: Page) {
  await page.getByLabel("Name", { exact: true }).fill("Portfolio test");
  await page.getByLabel("Email", { exact: true }).fill("test@example.com");
  await page
    .getByLabel("Message", { exact: true })
    .fill("A test message that is intercepted and never delivered.");
}
test("unconfigured form is honest and direct email remains available", async ({
  page,
}) => {
  await page.goto("/#contact");
  await expect(
    page.getByRole("button", { name: "Confirm merge" }),
  ).toBeDisabled();
  await expect(page.locator("[data-form-status]")).toContainText(
    "being connected",
  );
  // Nothing to open: the form explains itself.
  await expect(mergeButton(page)).toBeHidden();
  await expect(nameField(page)).toBeVisible();
  await expect(page.locator(".email-link")).toHaveAttribute(
    "href",
    "mailto:abainzarendel11@gmail.com",
  );
});
for (const kind of ["mouse", "touch", "keyboard"] as const)
  test(`the merge button opens the message, and Cancel keeps what was typed: ${kind}`, async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      baseURL,
      viewport:
        kind === "touch"
          ? { width: 390, height: 844 }
          : { width: 1440, height: 900 },
      hasTouch: kind === "touch",
    });
    const page = await context.newPage();
    const press = async (name: string) => {
      const button = page.getByRole("button", { name });
      if (kind === "touch") {
        // A tap on a page that's still scrolling only stops it.
        await button.scrollIntoViewIfNeeded();
        await page.evaluate(
          () =>
            new Promise<void>((resolve) => {
              let last = scrollY;
              let still = 0;
              const check = () => {
                still = scrollY === last ? still + 1 : 0;
                last = scrollY;
                if (still > 10) resolve();
                else requestAnimationFrame(check);
              };
              check();
            }),
        );
        await button.tap();
      } else if (kind === "mouse") await button.click();
      else {
        await button.focus();
        await page.keyboard.press("Enter");
      }
    };
    await configure(page);
    await expect(nameField(page)).toBeHidden();
    // Folded away for Tab too.
    await mergeButton(page).focus();
    await page.keyboard.press("Tab");
    await expect(page.locator(":focus")).toHaveText("View my résumé");
    await press("Merge me into your project");
    await expect(nameField(page)).toBeFocused();
    await expect(nameField(page)).toBeInViewport({ ratio: 1 });
    await expect(mergeButton(page)).toBeHidden();
    await fill(page);
    await press("Cancel");
    await expect(mergeButton(page)).toBeFocused();
    await expect(nameField(page)).toBeHidden();
    await press("Merge me into your project");
    await expect(nameField(page)).toHaveValue("Portfolio test");
    await context.close();
  });
for (const [width, height] of [
  [1904, 992],
  [1440, 900],
  [1280, 680],
  [1024, 768],
  [390, 844],
] as const)
  test(`the open form fits on the screen at ${width}×${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await configure(page);
    await mergeButton(page).click();
    await expect(nameField(page)).toBeFocused();
    const box = page.locator("[data-merge]");
    await expect(box).toBeInViewport({ ratio: 1 });
    // Under the header, and with everything to send it.
    await expect
      .poll(() =>
        box.evaluate(
          (box) =>
            box.getBoundingClientRect().top -
            document.querySelector(".site-header")!.getBoundingClientRect()
              .bottom,
        ),
      )
      .toBeGreaterThanOrEqual(0);
    await expect(
      page.getByRole("button", { name: "Confirm merge" }),
    ).toBeInViewport({ ratio: 1 });
  });
test("contact validation, send payload, success and duplicate suppression", async ({
  page,
}) => {
  let sent = 0;
  await page.route(
    "https://api.emailjs.com/api/v1.0/email/send",
    async (route) => {
      sent++;
      const payload = route.request().postDataJSON();
      expect(payload.template_params.reply_to).toBe("test@example.com");
      expect(payload.template_params.message).toContain("intercepted");
      expect(payload.template_params.subject).toBe(
        "Message from Portfolio test",
      );
      expect(payload).not.toHaveProperty("accessToken");
      await route.fulfill({
        status: 200,
        body: "OK",
        headers: { "Access-Control-Allow-Origin": "*" },
      });
    },
  );
  await configure(page);
  await mergeButton(page).click();
  await page.getByRole("button", { name: "Confirm merge" }).click();
  await expect(page.getByLabel("Name", { exact: true })).toBeFocused();
  await expect(page.locator("#name-error")).toContainText("Please enter");
  await expect(page.locator(".merge [data-request-badge]")).toHaveText("Open");
  expect(sent).toBe(0);
  await fill(page);
  await page.getByRole("button", { name: "Confirm merge" }).click();
  const done = page.locator("[data-merge-done]");
  await expect(done).toHaveText(
    "Merged! Thanks for the message. I’ll reply by email.",
  );
  await expect(done).toBeFocused();
  await expect(done).toBeInViewport({ ratio: 1 });
  await expect(page.locator(".join-line")).toBeVisible();
  // The pull request is merged everywhere it's shown.
  for (const badge of await page.locator("[data-request-badge]").all()) {
    await expect(badge).toHaveText("Merged");
    await expect(badge).toHaveAttribute("data-request-badge", "merged");
  }
  expect(sent).toBe(1);
  // It can't be sent again.
  await expect(nameField(page)).toBeHidden();
  await expect(mergeButton(page)).toBeHidden();
  await expect(page.getByLabel("Message", { exact: true })).toHaveValue("");
});
test("failed delivery preserves text and honeypot blocks provider requests", async ({
  page,
}) => {
  let sent = 0;
  await page.route(
    "https://api.emailjs.com/api/v1.0/email/send",
    async (route) => {
      sent++;
      await route.fulfill({
        status: 503,
        body: "Unavailable",
        headers: { "Access-Control-Allow-Origin": "*" },
      });
    },
  );
  await configure(page);
  await mergeButton(page).click();
  await fill(page);
  await page.getByRole("button", { name: "Confirm merge" }).click();
  await expect(page.locator("[data-form-status]")).toContainText(
    "could not be confirmed",
  );
  await expect(page.getByLabel("Message", { exact: true })).not.toHaveValue("");
  await page
    .locator('[name="website"]')
    .evaluate((input: HTMLInputElement) => (input.value = "bot.example"));
  await page.getByRole("button", { name: "Confirm merge" }).click();
  await expect(page.locator("[data-form-status]")).toContainText(
    "use the email link",
  );
  for (const badge of await page.locator("[data-request-badge]").all())
    await expect(badge).toHaveText("Open");
  await expect(page.locator("[data-merge-done]")).toBeHidden();
  await expect(page.locator(".join-line")).toBeHidden();
  await expect(nameField(page)).toBeVisible();
  expect(sent).toBe(1);
});
