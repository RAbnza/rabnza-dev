import sharp from "sharp";
import { Buffer } from "node:buffer";
import { writeFile, copyFile } from "node:fs/promises";

// The sharing picture is made by social-card.mjs instead.
const mark = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"><rect width="180" height="180" rx="36" fill="#111116"/><path d="M35 125V66h15v10c7-9 14-12 25-11v16c-17-2-24 5-24 22v22zm87-2c-7 4-13 6-20 6-17 0-28-13-28-33s11-33 28-33c8 0 14 3 20 8v-6h16v60h-16zm-15-9c10 0 16-7 16-18s-6-18-16-18-16 7-16 18 6 18 16 18" fill="#f7f7fa"/><circle cx="153" cy="119" r="8" fill="#c8b6f2"/></svg>`;
await writeFile("public/favicon.svg", mark);
await sharp(Buffer.from(mark))
  .resize(180, 180)
  .png()
  .toFile("public/apple-touch-icon.png");
await copyFile(
  "node_modules/@fontsource-variable/geist/LICENSE",
  "public/GEIST-LICENSE.txt",
);
