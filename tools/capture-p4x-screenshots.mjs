import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pkg from "../frontend/node_modules/@playwright/test/index.js";
const { chromium } = pkg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STATE_FILE = path.join(__dirname, ".seed-state.json");
const OUTPUT_DIR = path.join(__dirname, "..", "docs", "ui", "p4x");

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";

if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

function loadSeedUser() {
  if (fs.existsSync(STATE_FILE)) {
    const s = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
    if (s.users && s.users.length > 0) {
      return s.users[0];
    }
  }
  return { userName: "seed_user_01", password: "SeedPass_default!" };
}

async function authenticateContext(context, user) {
  if (user.cookie) {
    const cookies = [];
    const parts = user.cookie.split(";").map((p) => p.trim());
    for (const part of parts) {
      const [name, val] = part.split("=");
      if (name && val) {
        cookies.push({
          name,
          value: val,
          domain: "localhost",
          path: "/",
          httpOnly: true,
          sameSite: "Lax",
        });
      }
    }
    await context.addCookies(cookies);
  }
}

async function capture() {
  console.log("=================================================");
  console.log("P4X-12 SCREENSHOT CAPTURE");
  console.log("=================================================\n");

  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  const user = loadSeedUser();
  await authenticateContext(context, user);

  const homeWidths = [375, 768, 1280, 1536, 1920];
  const capturedFiles = [];

  // 1. Home at 5 widths (scrolled halfway with 3 pages loaded)
  console.log("Capturing Home at 5 widths (3 pages loaded, scrolled halfway)...");
  for (const w of homeWidths) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto(`${BASE_URL}/dashboard`);
    await page.waitForLoadState("networkidle");

    // Scroll down twice to trigger infinite scroll for 3 pages of posts
    for (let p = 0; p < 2; p++) {
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(1000);
      await page.waitForLoadState("networkidle");
    }

    // Scroll halfway
    await page.evaluate(() => {
      const halfway = (document.body.scrollHeight - window.innerHeight) / 2;
      window.scrollTo(0, halfway > 0 ? halfway : 200);
    });
    await page.waitForTimeout(500);

    const filePath = path.join(OUTPUT_DIR, `home-${w}.png`);
    await page.screenshot({ path: filePath, fullPage: false });
    capturedFiles.push(`docs/ui/p4x/home-${w}.png`);
    console.log(`  Saved: docs/ui/p4x/home-${w}.png`);
  }

  // 2. Home filtered by one state
  console.log("\nCapturing Home filtered by one state (IN-MH)...");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${BASE_URL}/dashboard?state=IN-MH`);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);
  const filteredPath = path.join(OUTPUT_DIR, `home-filtered-state.png`);
  await page.screenshot({ path: filteredPath, fullPage: false });
  capturedFiles.push(`docs/ui/p4x/home-filtered-state.png`);
  console.log(`  Saved: docs/ui/p4x/home-filtered-state.png`);

  // 3. pick-state at the 4 widths (375, 768, 1280, 1920)
  console.log("\nCapturing /pick-state at 4 widths...");
  const pickStateWidths = [375, 768, 1280, 1920];
  for (const w of pickStateWidths) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto(`${BASE_URL}/pick-state`);
    await page.waitForSelector('svg[viewBox="0 0 500 580"]', { timeout: 10000 });
    await page.waitForTimeout(600);

    const filePath = path.join(OUTPUT_DIR, `pick-state-${w}.png`);
    await page.screenshot({ path: filePath, fullPage: false });
    capturedFiles.push(`docs/ui/p4x/pick-state-${w}.png`);
    console.log(`  Saved: docs/ui/p4x/pick-state-${w}.png`);
  }

  // 4. Landing hero at 5 widths (375, 768, 1280, 1536, 1920)
  console.log("\nCapturing Landing hero at 5 widths...");
  const landingWidths = [375, 768, 1280, 1536, 1920];
  for (const w of landingWidths) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto(`${BASE_URL}/`);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(600);

    const filePath = path.join(OUTPUT_DIR, `landing-hero-${w}.png`);
    await page.screenshot({ path: filePath, fullPage: false });
    capturedFiles.push(`docs/ui/p4x/landing-hero-${w}.png`);
    console.log(`  Saved: docs/ui/p4x/landing-hero-${w}.png`);
  }

  await browser.close();

  console.log("\n=================================================");
  console.log(`TOTAL SCREENSHOTS CAPTURED: ${capturedFiles.length}`);
  console.log("=================================================");
  capturedFiles.forEach((f) => console.log(`  - ${f}`));
}

capture().catch((err) => {
  console.error("Capture failed:", err);
  process.exit(1);
});

