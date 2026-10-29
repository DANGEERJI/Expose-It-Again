import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pkg from "../../frontend/node_modules/@playwright/test/index.js";
const { chromium } = pkg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STATE_FILE = path.join(__dirname, "..", ".seed-state.json");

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

  // Fallback: login via API and set cookies
  const res = await fetch("http://localhost:8080/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userName: user.userName, password: user.password }),
  });
  if (res.ok) {
    const setCookie = res.headers.get("set-cookie") || "";
    const cookies = [];
    const parts = setCookie.split(",").map((c) => c.split(";")[0].trim());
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

function parseRgbAlpha(colorStr) {
  if (!colorStr) return 0;
  if (colorStr.startsWith("rgba")) {
    const match = colorStr.match(/rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*([\d.]+)\s*\)/);
    return match ? parseFloat(match[1]) : 1;
  }
  if (colorStr.startsWith("rgb")) return 1;
  return 0;
}

async function run() {
  console.log("=================================================");
  console.log("P4X-10 REGRESSION E2E SUITE");
  console.log("=================================================\n");

  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  const user = loadSeedUser();
  console.log(`[Auth] Authenticating context as ${user.userName}...`);
  await authenticateContext(context, user);
  await page.goto(`${BASE_URL}/dashboard`);
  await page.waitForLoadState("networkidle");
  console.log(`[Auth] Authenticated successfully. Current URL: ${page.url()}`);

  let passedTests = 0;
  let totalTests = 0;

  function assert(condition, message) {
    totalTests++;
    if (condition) {
      console.log(`  ✓ PASS: ${message}`);
      passedTests++;
    } else {
      console.error(`  ✕ FAIL: ${message}`);
      throw new Error(`Assertion failed: ${message}`);
    }
  }

  // -------------------------------------------------------------
  // TEST 1: Bug 1 - State filter removal (chip ✕ and sheet Clear)
  // -------------------------------------------------------------
  console.log("\n--- [Test 1] Bug 1 Regression: State filter removal ---");
  let postRequests = [];
  page.on("request", (req) => {
    if (req.url().includes("/api/posts") && req.method() === "GET") {
      postRequests.push(req.url());
    }
  });

  // Pick Maharashtra (IN-MH)
  await page.goto(`${BASE_URL}/pick-state`);
  await page.waitForLoadState("networkidle");
  const listToggle = page.locator('button:has-text("or choose from a list")');
  if (await listToggle.isVisible()) {
    await listToggle.click();
  }
  const mhOption = page.locator('button[role="option"]:has-text("Maharashtra")').first();
  await mhOption.click();
  await page.waitForURL((url) => url.pathname.includes("/dashboard"), { timeout: 10000 });
  await page.waitForLoadState("networkidle");

  assert(page.url().includes("state=IN-MH"), "URL has state=IN-MH after state picker");

  // Step 1: Remove via chip ✕
  postRequests = [];
  const stateChipRemoveBtn = page.locator('button[aria-label*="Remove filter State"]').first();
  assert(await stateChipRemoveBtn.isVisible(), "State chip ✕ button is visible");
  console.log(`URL before clicking chip ✕: ${page.url()}`);
  await stateChipRemoveBtn.click();
  await page.waitForTimeout(1000);
  console.log(`URL after clicking chip ✕: ${page.url()}`);
  await page.waitForLoadState("networkidle");

  assert(!page.url().includes("state="), "URL loses state param after chip ✕");
  assert(
    postRequests.some((url) => !url.includes("state=")),
    "GET /api/posts requested without state param"
  );

  // Reload to verify it stays removed
  await page.reload();
  await page.waitForLoadState("networkidle");
  assert(!page.url().includes("state="), "URL remains without state param after reload");

  // Step 2: Pick Punjab via FilterSheet, then Clear via FilterSheet
  await page.click('button:has-text("Filters")');
  await page.waitForTimeout(500);

  // Filter for Punjab in StateList search
  const stateSearchInput = page.locator('#state-search-input').last();
  await stateSearchInput.fill("Punjab");
  await page.waitForTimeout(300);

  const punjabOption = page.locator('button[role="option"]:has-text("Punjab")').last();
  await punjabOption.click();

  await page.locator('button:has-text("Show results")').click();
  await page.waitForTimeout(1000);
  await page.waitForLoadState("networkidle");
  console.log(`URL after selecting Punjab from sheet: ${page.url()}`);
  assert(page.url().includes("state=IN-PB"), "URL has state=IN-PB after selecting from sheet");

  // Open sheet again, click Clear on state, and Show results
  await page.click('button:has-text("Filters")');
  await page.waitForTimeout(500);
  const clearBtn = page.locator('button:has-text("Clear")').first();
  await clearBtn.click();
  await page.locator('button:has-text("Show results")').click();
  await page.waitForTimeout(1000);
  await page.waitForLoadState("networkidle");
  console.log(`URL after clearing state from sheet: ${page.url()}`);
  assert(!page.url().includes("state="), "URL loses state param after FilterSheet Clear + Show results");

  // -------------------------------------------------------------
  // TEST 2: Bug 2 - Sticky bars solid background (alpha = 1)
  // -------------------------------------------------------------
  console.log("\n--- [Test 2] Bug 2 Regression: Solid sticky bar background (alpha = 1) ---");
  await page.goto(`${BASE_URL}/dashboard`);
  await page.waitForLoadState("networkidle");

  const headerBg = await page.evaluate(() => {
    const el = document.querySelector('.sticky');
    if (!el) return null;
    const style = window.getComputedStyle(el);
    return {
      backgroundColor: style.backgroundColor,
      backdropFilter: style.backdropFilter || style.webkitBackdropFilter || "none",
    };
  });

  assert(headerBg !== null, "Sticky header container found on dashboard");
  const alpha = parseRgbAlpha(headerBg.backgroundColor);
  assert(alpha === 1, `Sticky header background alpha is 1 (solid). Found: ${headerBg.backgroundColor}`);
  assert(
    !headerBg.backdropFilter || headerBg.backdropFilter === "none",
    `Sticky header backdrop-filter is none. Found: ${headerBg.backdropFilter}`
  );

  // -------------------------------------------------------------
  // TEST 3: No horizontal scroll across 7 viewport widths
  // -------------------------------------------------------------
  console.log("\n--- [Test 3] Horizontal scroll check (360, 768, 1024, 1366, 1536, 1920, 2560) ---");
  const widths = [360, 768, 1024, 1366, 1536, 1920, 2560];
  const pagesToCheck = [
    { name: "Home", url: `${BASE_URL}/dashboard` },
    { name: "Landing", url: `${BASE_URL}/` },
    { name: "Login", url: `${BASE_URL}/login` },
    { name: "Register", url: `${BASE_URL}/register` },
    { name: "PickState", url: `${BASE_URL}/pick-state` },
  ];

  for (const pageInfo of pagesToCheck) {
    for (const w of widths) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto(pageInfo.url);
      await page.waitForLoadState("networkidle");
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      assert(
        scrollWidth <= w,
        `${pageInfo.name} at ${w}px width has no horizontal scroll (scrollWidth: ${scrollWidth}px <= ${w}px)`
      );
    }
  }

  // -------------------------------------------------------------
  // TEST 4: Fluid layout main width scaling (1920 > 1280)
  // -------------------------------------------------------------
  console.log("\n--- [Test 4] Main width scaling (1920px > 1280px) ---");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${BASE_URL}/dashboard`);
  await page.waitForLoadState("networkidle");
  const mainWidth1280 = await page.evaluate(() => {
    return document.querySelector("main")?.getBoundingClientRect().width || 0;
  });

  await page.setViewportSize({ width: 1920, height: 900 });
  await page.reload();
  await page.waitForLoadState("networkidle");
  const mainWidth1920 = await page.evaluate(() => {
    return document.querySelector("main")?.getBoundingClientRect().width || 0;
  });

  console.log(`  Main width at 1280px: ${mainWidth1280.toFixed(1)}px`);
  console.log(`  Main width at 1920px: ${mainWidth1920.toFixed(1)}px`);
  assert(
    mainWidth1920 > mainWidth1280,
    `Main width at 1920px (${mainWidth1920.toFixed(1)}px) > main width at 1280px (${mainWidth1280.toFixed(1)}px)`
  );

  // -------------------------------------------------------------
  // TEST 5: Home shows >= 2 cards per row at 1920px
  // -------------------------------------------------------------
  console.log("\n--- [Test 5] Home feed cards per row at 1920px ---");
  await page.setViewportSize({ width: 1920, height: 900 });
  await page.goto(`${BASE_URL}/dashboard`);
  await page.waitForLoadState("networkidle");

  const cardsPerRow = await page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll('article'));
    if (cards.length < 2) return cards.length;
    const top0 = cards[0].getBoundingClientRect().top;
    let count = 0;
    for (const c of cards) {
      if (Math.abs(c.getBoundingClientRect().top - top0) < 10) {
        count++;
      }
    }
    return count;
  });

  console.log(`  Detected cards per row at 1920px: ${cardsPerRow}`);
  assert(cardsPerRow >= 2, `Home shows >= 2 cards per row at 1920px (found: ${cardsPerRow})`);

  // -------------------------------------------------------------
  // TEST 6: /pick-state map bounding box within ±3% of Phase 3
  // Phase 3 baseline at 1280px / 1920px: 500 x 580 px (ratio ~0.862)
  // -------------------------------------------------------------
  console.log("\n--- [Test 6] /pick-state map bounding box within ±3% of Phase 3 ---");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${BASE_URL}/pick-state`);
  await page.waitForSelector('svg[viewBox="0 0 500 580"]', { timeout: 10000 });
  await page.waitForTimeout(500);

  const mapBox1280 = await page.evaluate(() => {
    const el = document.querySelector('svg[viewBox="0 0 500 580"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { width: r.width, height: r.height };
  });

  assert(mapBox1280 !== null, "IndiaMap SVG element found on /pick-state");
  const p3Width = 500;
  const p3Height = 580;
  const wDiff = Math.abs(mapBox1280.width - p3Width) / p3Width;
  const hDiff = Math.abs(mapBox1280.height - p3Height) / p3Height;
  console.log(`  Map bbox at 1280px: ${mapBox1280.width.toFixed(1)} x ${mapBox1280.height.toFixed(1)} px`);
  console.log(`  Phase 3 baseline: ${p3Width} x ${p3Height} px`);
  console.log(`  Width diff: ${(wDiff * 100).toFixed(2)}%, Height diff: ${(hDiff * 100).toFixed(2)}%`);
  assert(wDiff <= 0.03, `Map width is within ±3% of Phase 3 (${(wDiff * 100).toFixed(2)}% <= 3%)`);
  assert(hDiff <= 0.03, `Map height is within ±3% of Phase 3 (${(hDiff * 100).toFixed(2)}% <= 3%)`);

  await browser.close();

  console.log("\n=================================================");
  console.log(`RESULTS: ${passedTests}/${totalTests} TESTS PASSED`);
  console.log("=================================================");
}

run().catch((err) => {
  console.error("Test run failed:", err);
  process.exit(1);
});
