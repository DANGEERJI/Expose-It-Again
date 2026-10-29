import pkg from "../frontend/node_modules/@playwright/test/index.js";
const { chromium } = pkg;
import path from "path";
import fs from "fs";

const outDir = path.resolve("docs/ui/p1");
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

async function capture() {
  console.log("Launching browser via Playwright (channel: chrome)...");
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
  });

  const targets = [
    { width: 375, height: 812, name: "ui-kit-375.png" },
    { width: 768, height: 1024, name: "ui-kit-768.png" },
    { width: 1280, height: 900, name: "ui-kit-1280.png" },
  ];

  for (const t of targets) {
    const context = await browser.newContext({
      viewport: { width: t.width, height: t.height },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();
    console.log(`Navigating to http://localhost:3000/ui-kit at ${t.width}px...`);
    await page.goto("http://localhost:3000/ui-kit", { waitUntil: "networkidle" });
    await page.waitForTimeout(500);

    const outPath = path.join(outDir, t.name);
    await page.screenshot({ path: outPath, fullPage: true });
    console.log(`Saved screenshot: ${outPath} (${t.width}px)`);
    await context.close();
  }

  await browser.close();
  console.log("All screenshots captured successfully.");
}

capture().catch((err) => {
  console.error("Screenshot capture failed:", err);
  process.exit(1);
});
