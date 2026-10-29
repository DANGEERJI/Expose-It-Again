import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pkg from "../frontend/node_modules/@playwright/test/index.js";
const { chromium } = pkg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STATE_FILE = path.join(__dirname, ".seed-state.json");
const BASE_URL = process.env.BASE_URL || "http://localhost:3000";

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
    return;
  }
}

async function run() {
  console.log("=================================================");
  console.log("P4X-11 RE-VERIFICATION SUITE");
  console.log("=================================================\n");

  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  const user = loadSeedUser();

  // -------------------------------------------------------------
  // 1. Wrong-password banner at 1920px
  // -------------------------------------------------------------
  console.log("--- [Item 1] Wrong-password banner at 1920px ---");
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(`${BASE_URL}/login`);
  await page.waitForLoadState("networkidle");

  await page.fill('input[id="login-username"]', user.userName);
  await page.fill('input[id="login-password"]', "WrongPassword123!");
  await page.click('button[type="submit"]');
  await page.waitForTimeout(1000);

  const formAlert = page.locator('form [role="alert"]').first();
  await formAlert.waitFor({ state: "visible", timeout: 8000 });
  const alertText = await formAlert.textContent();
  console.log(`  Alert banner text: "${alertText?.trim()}"`);

  const bannerStyles = await formAlert.evaluate((el) => {
    const s = window.getComputedStyle(el);
    return {
      color: s.color,
      backgroundColor: s.backgroundColor,
      borderColor: s.borderColor,
      borderRadius: s.borderRadius,
      display: s.display,
      fontSize: s.fontSize,
    };
  });
  console.log("  Alert banner computed styles:", JSON.stringify(bannerStyles, null, 2));

  // -------------------------------------------------------------
  // 2. /pick-state select + Skip
  // -------------------------------------------------------------
  console.log("\n--- [Item 2] /pick-state select + Skip ---");
  await authenticateContext(context, user);
  await page.goto(`${BASE_URL}/pick-state`);
  await page.waitForLoadState("networkidle");

  // Skip link test
  const skipLink = page.locator('a[href="#state-list"]').first();
  const skipLinkText = await skipLink.textContent();
  console.log(`  Skip link text: "${skipLinkText?.trim()}"`);

  await skipLink.focus();
  const skipLinkFocused = await page.evaluate(() => {
    const el = document.querySelector('a[href="#state-list"]');
    return el === document.activeElement;
  });
  console.log(`  Skip link is focusable: ${skipLinkFocused}`);

  // Test selecting a state
  const listBtn = page.locator('button:has-text("or choose from a list")');
  if (await listBtn.isVisible()) {
    await listBtn.click();
  }
  const karnatakaBtn = page.locator('button[role="option"]:has-text("Karnataka")').first();
  await karnatakaBtn.click();
  await page.waitForURL((url) => url.pathname.includes("/dashboard"), { timeout: 10000 });
  await page.waitForLoadState("networkidle");
  console.log(`  Navigated after select Karnataka: ${page.url()}`);

  // -------------------------------------------------------------
  // 3. Chip removal sends exactly 1 request
  // -------------------------------------------------------------
  console.log("\n--- [Item 3] Chip removal sends exactly 1 request ---");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);

  let postRequestCount = 0;
  let requestedUrls = [];
  page.on("request", (req) => {
    if (req.url().includes("/api/posts") && req.method() === "GET") {
      postRequestCount++;
      requestedUrls.push(req.url());
    }
  });

  const stateChipRemoveBtn = page.locator('button[aria-label*="Remove filter State"]').first();
  await stateChipRemoveBtn.click();
  await page.waitForTimeout(1500);
  await page.waitForLoadState("networkidle");

  console.log(`  Total GET /api/posts requests sent on chip removal: ${postRequestCount}`);
  requestedUrls.forEach((u, idx) => console.log(`    Request ${idx + 1}: ${u}`));

  // -------------------------------------------------------------
  // 4. Optimistic upvote
  // -------------------------------------------------------------
  console.log("\n--- [Item 4] Optimistic upvote ---");
  await page.goto(`${BASE_URL}/dashboard`);
  await page.waitForLoadState("networkidle");

  const upvoteBtn = page.locator('button[aria-label="Upvote"], button[aria-label="Remove upvote"]').first();
  await upvoteBtn.waitFor({ state: "visible", timeout: 8000 });
  const countSpan = upvoteBtn.locator("span").last();
  const initialText = (await countSpan.textContent())?.trim();
  const initialCount = parseInt(initialText || "0", 10);
  console.log(`  Initial upvote count: ${initialCount}`);

  await upvoteBtn.click();
  const immediateText = (await countSpan.textContent())?.trim();
  const immediateCount = parseInt(immediateText || "0", 10);
  console.log(`  Immediate (optimistic) count: ${immediateCount}`);

  await page.waitForTimeout(1500);
  const settledText = (await countSpan.textContent())?.trim();
  const settledCount = parseInt(settledText || "0", 10);
  console.log(`  Settled upvote count: ${settledCount}`);

  // -------------------------------------------------------------
  // 5. Keyboard focus rings visible on shell nav
  // -------------------------------------------------------------
  console.log("\n--- [Item 5] Keyboard focus rings on shell nav ---");
  await page.goto(`${BASE_URL}/dashboard`);
  await page.waitForLoadState("networkidle");

  const homeNav = page.locator('nav a[href="/dashboard"]').first();
  await homeNav.focus();
  const navFocusStyles = await homeNav.evaluate((el) => {
    const s = window.getComputedStyle(el);
    return {
      outline: s.outline,
      outlineWidth: s.outlineWidth,
      outlineStyle: s.outlineStyle,
      outlineColor: s.outlineColor,
      boxShadow: s.boxShadow,
      tagName: el.tagName,
      href: el.getAttribute("href"),
    };
  });
  console.log("  Shell Nav focus styles:\n", JSON.stringify(navFocusStyles, null, 2));

  await browser.close();
  console.log("\n=================================================");
  console.log("P4X-11 RE-VERIFICATION COMPLETE");
  console.log("=================================================");
}

run().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
