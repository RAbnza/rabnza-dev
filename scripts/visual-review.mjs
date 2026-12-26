/* global console, document, window */
import { chromium, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
await mkdir("artifacts", { recursive: true });
const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", (error) => console.log("PAGE ERROR", error.message));
await page.goto("http://localhost:4321/", { waitUntil: "domcontentloaded" });
await page.evaluate(() => document.fonts.ready);
// The landing draws itself in about 2.5 seconds.
await page.waitForTimeout(3000);
await page.screenshot({ path: "artifacts/home-desktop.png" });
await page.locator("#about").scrollIntoViewIfNeeded();
await page.screenshot({ path: "artifacts/about-desktop.png" });
await page.locator("#contact").scrollIntoViewIfNeeded();
await page.screenshot({ path: "artifacts/contact-desktop.png" });
await page.evaluate(() => {
  const next = document.getElementById("pull-request");
  // The first change, made.
  window.scrollTo({
    top: next.offsetTop + window.innerHeight * 1.18,
    behavior: "instant",
  });
});
await page.waitForTimeout(1500);
await page.screenshot({ path: "artifacts/pull-request-desktop.png" });
await page.setViewportSize({ width: 390, height: 844 });
await page.goto("http://localhost:4321/");
await page.waitForTimeout(3000);
for (const img of await page.locator("main img").all()) {
  if (await img.isVisible()) {
    await img.scrollIntoViewIfNeeded();
    await expect
      .poll(() => img.evaluate((i) => i.complete && i.naturalWidth > 0))
      .toBeTruthy();
  }
}
await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
await page.screenshot({ path: "artifacts/home-mobile.png", fullPage: true });
await page.screenshot({ path: "artifacts/mobile-top.png" });
await page.locator("#pull-request").scrollIntoViewIfNeeded();
await page.screenshot({ path: "artifacts/mobile-pull-request.png" });
await page.locator("#contact").scrollIntoViewIfNeeded();
await page.screenshot({ path: "artifacts/contact-mobile.png" });
await page.goto("http://localhost:4321/projects/");
await expect
  .poll(() =>
    page
      .locator("main img")
      .first()
      .evaluate((img) => img.complete && img.naturalWidth > 0),
  )
  .toBeTruthy();
await page.screenshot({ path: "artifacts/archive-mobile.png" });
await page.goto("http://localhost:4321/projects/salapiya/");
for (const img of await page.locator("main img").all()) {
  await img.scrollIntoViewIfNeeded();
  await expect
    .poll(() => img.evaluate((i) => i.complete && i.naturalWidth > 0))
    .toBeTruthy();
}
await page.screenshot({ path: "artifacts/case-mobile.png", fullPage: true });
await browser.close();
