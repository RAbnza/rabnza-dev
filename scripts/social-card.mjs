/* global document */
// The picture shown when someone shares a link: a photo of the landing itself,
// laid out for 1200 x 630. Run it while `npm run dev` is running, or pass the
// address of another copy: node scripts/social-card.mjs http://localhost:4322
import { chromium } from "@playwright/test";
import process from "node:process";
import sharp from "sharp";

const address = process.argv[2] ?? "http://localhost:4321";

// Only what a small picture needs: larger words, and no buttons or small notes.
const layout = `
  .site-header, .landing-actions, .landing-sweep > span, .tag-name,
  .tag-source, astro-dev-toolbar { display: none !important; }
  .landing-name { top: 22px !important; font-size: 366px !important; }
  .landing-figure { height: 455px !important; margin-left: -150px !important; }
  .piece-left { left: -172px !important; top: 166px !important; }
  .piece-right { left: 560px !important; right: auto !important;
    top: 158px !important; }
  .piece .tag { left: 42px !important; top: 112% !important;
    font-size: 20px !important; }
  .landing-words { left: 64px !important; bottom: 40px !important; }
  .landing-words p { width: 370px !important; max-width: none !important;
    font-size: 34px !important; font-weight: 600 !important;
    line-height: 1.26 !important; }
`;

const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
  });
  await page.addInitScript((css) => {
    document.addEventListener("DOMContentLoaded", () => {
      const style = document.createElement("style");
      style.textContent = css;
      document.head.append(style);
    });
  }, layout);
  await page.goto(address);
  // The line crosses the page once, then rests partway through the name.
  await page.waitForFunction(
    () => document.documentElement.dataset.journeyMotion,
  );
  await page.waitForTimeout(5000);
  await sharp(await page.screenshot())
    .png({ palette: true, quality: 95, compressionLevel: 9 })
    .toFile("public/social-card.png");
} finally {
  await browser.close();
}
