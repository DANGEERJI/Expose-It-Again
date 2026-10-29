import pkg from "../frontend/node_modules/@playwright/test/index.js";
const { chromium } = pkg;

const BASE_URL = "http://localhost:3000";
const API_URL = "http://localhost:8080/api";

async function loginUser(page) {
  const userName = `p4x_rep_${Date.now()}`;
  const password = "Password123!";
  const email = `${userName}@example.com`;

  // Register via API
  await fetch(`${API_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userName, email, password }),
  });

  // Navigate to login page
  await page.goto(`${BASE_URL}/login`);
  await page.fill('input[id="login-username"]', userName);
  await page.fill('input[id="login-password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 10000 });
}

async function main() {
  console.log("=================================================");
  console.log("P4X-00 DIAGNOSTIC REPRODUCTION SUITE");
  console.log("=================================================\n");

  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  // Track all GET /api/posts requests
  page.on("request", (req) => {
    const url = req.url();
    if (url.includes("/api/posts") && req.method() === "GET") {
      console.log(`[NETWORK GET /api/posts] ${url}`);
    }
  });

  // Track URL changes
  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame()) {
      console.log(`[URL NAVIGATED] ${frame.url()}`);
    }
  });

  console.log("--- 1. Authenticating test user ---");
  await loginUser(page);
  console.log(`Current page URL after login: ${page.url()}`);

  console.log("\n=================================================");
  console.log("BUG 1 REPRODUCTION: State filter removal issue");
  console.log("=================================================");

  // Step 1: Navigate to /pick-state and select Punjab (IN-PB)
  console.log("\n[Bug 1 Step 1] Navigating to /pick-state...");
  await page.goto(`${BASE_URL}/pick-state`);
  await page.waitForLoadState("networkidle");

  console.log("[Bug 1 Step 1] Selecting Punjab (IN-PB)...");
  const punjabOption = page.locator('button[role="option"]:has-text("Punjab")').first();
  if (await punjabOption.isVisible()) {
    await punjabOption.click();
  } else {
    const listBtn = page.locator('button:has-text("or choose from a list")');
    if (await listBtn.isVisible()) {
      await listBtn.click();
    }
    await page.locator('button[role="option"]:has-text("Punjab")').first().click();
  }

  await page.waitForURL((url) => url.pathname.includes("/dashboard"), { timeout: 10000 });
  console.log(`URL after picking Punjab: ${page.url()}`);
  await page.waitForTimeout(1000);

  let chips = await page.locator('[role="region"][aria-label="Active filters"] span.inline-flex').allTextContents();
  console.log(`Active chips after picking Punjab: ${JSON.stringify(chips.map(s => s.trim()))}`);

  // Step 2: Click chip ✕ on the state chip
  console.log("\n[Bug 1 Step 2] Attempting to remove state chip via ✕ button...");
  const stateChipRemoveBtn = page.locator('button[aria-label*="Remove filter State"]').first();
  if (await stateChipRemoveBtn.isVisible()) {
    console.log("State chip ✕ button is visible. Clicking it...");
    await stateChipRemoveBtn.click();
    await page.waitForTimeout(1500);
  } else {
    console.log("State chip ✕ button NOT visible!");
  }
  console.log(`URL after clicking chip ✕: ${page.url()}`);
  chips = await page.locator('[role="region"][aria-label="Active filters"] span.inline-flex').allTextContents();
  console.log(`Active chips after chip ✕: ${JSON.stringify(chips.map(s => s.trim()))}`);

  // Step 3: Reload page
  console.log("\n[Bug 1 Step 3] Reloading page...");
  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1000);
  console.log(`URL after reload: ${page.url()}`);
  chips = await page.locator('[role="region"][aria-label="Active filters"] span.inline-flex').allTextContents();
  console.log(`Active chips after reload: ${JSON.stringify(chips.map(s => s.trim()))}`);

  // Step 4: Open FilterSheet, click Clear on state, and click Show results
  console.log("\n[Bug 1 Step 4] Opening FilterSheet to Clear state...");
  const filterBtn = page.locator('button[aria-label*="Open filters"]').first();
  await filterBtn.click();
  await page.waitForTimeout(500);

  const clearStateBtn = page.locator('button:has-text("Clear")').first();
  if (await clearStateBtn.isVisible()) {
    console.log("Clicking 'Clear' in FilterSheet state section...");
    await clearStateBtn.click();
  } else {
    console.log("'Clear' button not visible; clicking 'All India (no filter)'...");
    const allIndiaBtn = page.locator('button:has-text("All India (no filter)")').first();
    if (await allIndiaBtn.isVisible()) {
      await allIndiaBtn.click();
    }
  }

  const showResultsBtn = page.locator('button:has-text("Show results")').first();
  if (await showResultsBtn.isVisible()) {
    console.log("Clicking 'Show results'...");
    await showResultsBtn.click();
  }
  await page.waitForTimeout(1500);
  console.log(`URL after FilterSheet Clear + Show results: ${page.url()}`);
  chips = await page.locator('[role="region"][aria-label="Active filters"] span.inline-flex').allTextContents();
  console.log(`Active chips after FilterSheet Clear + Show results: ${JSON.stringify(chips.map(s => s.trim()))}`);

  // Step 5: Pick IN-MH (Maharashtra) then remove it
  console.log("\n[Bug 1 Step 5] Picking IN-MH (Maharashtra)...");
  await filterBtn.click();
  await page.waitForTimeout(500);
  const mhOption = page.locator('button[role="option"]:has-text("Maharashtra")').first();
  if (await mhOption.isVisible()) {
    await mhOption.click();
  }
  const showResultsBtn2 = page.locator('button:has-text("Show results")').first();
  if (await showResultsBtn2.isVisible()) {
    await showResultsBtn2.click();
  }
  await page.waitForTimeout(1500);
  console.log(`URL after selecting Maharashtra: ${page.url()}`);
  chips = await page.locator('[role="region"][aria-label="Active filters"] span.inline-flex').allTextContents();
  console.log(`Active chips after selecting Maharashtra: ${JSON.stringify(chips.map(s => s.trim()))}`);

  console.log("\n[Bug 1 Step 5b] Removing Maharashtra chip via ✕...");
  const mhRemoveBtn = page.locator('button[aria-label*="Remove filter State"]').first();
  if (await mhRemoveBtn.isVisible()) {
    await mhRemoveBtn.click();
    await page.waitForTimeout(1500);
  }
  console.log(`URL after removing Maharashtra chip: ${page.url()}`);
  chips = await page.locator('[role="region"][aria-label="Active filters"] span.inline-flex').allTextContents();
  console.log(`Active chips after removing Maharashtra: ${JSON.stringify(chips.map(s => s.trim()))}`);

  console.log("\n=================================================");
  console.log("BUG 2 REPRODUCTION: Sticky header computed styles");
  console.log("=================================================");

  await page.goto(`${BASE_URL}/dashboard`);
  await page.waitForLoadState("networkidle");
  // Scroll down
  await page.evaluate(() => window.scrollBy(0, 300));
  await page.waitForTimeout(500);

  const stickyHeaderStyles = await page.evaluate(() => {
    // TopBar on mobile or sticky search bar on desktop
    const searchHeader = document.querySelector('.sticky.top-0, .sticky.top-6');
    const mobileTopBar = document.querySelector('header.md\\:hidden');
    const bottomNav = document.querySelector('nav.md\\:hidden');

    const getStyle = (el) => {
      if (!el) return null;
      const s = window.getComputedStyle(el);
      return {
        className: el.className,
        backgroundColor: s.backgroundColor,
        backdropFilter: s.backdropFilter || s.webkitBackdropFilter || "none",
        opacity: s.opacity,
        position: s.position,
        zIndex: s.zIndex,
      };
    };

    return {
      searchHeader: getStyle(searchHeader),
      mobileTopBar: getStyle(mobileTopBar),
      bottomNav: getStyle(bottomNav),
    };
  });
  console.log("Sticky bars computed styles on scroll:\n", JSON.stringify(stickyHeaderStyles, null, 2));

  console.log("\n=================================================");
  console.log("BUG 3 REPRODUCTION: Pick-state map bounding boxes");
  console.log("=================================================");

  const mapWidths = [375, 768, 1280, 1920];
  for (const w of mapWidths) {
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto(`${BASE_URL}/pick-state`);
    await page.waitForSelector('svg[viewBox="0 0 500 580"]', { timeout: 10000 });
    await page.waitForTimeout(500);

    const bbox = await page.evaluate(() => {
      const svg = document.querySelector('svg[viewBox="0 0 500 580"]');
      const container = svg ? svg.parentElement : null;
      const getB = (el) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return {
          x: Math.round(r.x),
          y: Math.round(r.y),
          width: Math.round(r.width),
          height: Math.round(r.height),
        };
      };
      return {
        svg: getB(svg),
        container: getB(container),
      };
    });
    console.log(`Viewport ${w}px -> Map container bbox:`, JSON.stringify(bbox.container));
    console.log(`Viewport ${w}px -> Map SVG bbox:`, JSON.stringify(bbox.svg));
  }

  console.log("\n=================================================");
  console.log("BUG 4 REPRODUCTION: Desktop widths (fixed island)");
  console.log("=================================================");

  const desktopWidths = [1366, 1536, 1920, 2560];
  for (const w of desktopWidths) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto(`${BASE_URL}/dashboard`);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(500);

    const widths = await page.evaluate(() => {
      const getW = (sel) => {
        const el = document.querySelector(sel);
        return el ? Math.round(el.getBoundingClientRect().width) : null;
      };
      return {
        html: getW('html'),
        body: getW('body'),
        shellRoot: getW('.max-w-7xl, [class*="max-w-"]'),
        leftRail: getW('nav[aria-label="Main Navigation"]'),
        main: getW('main#main-content, main'),
        feedContainer: getW('.space-y-4'),
        onePostCard: getW('article'),
        rightRail: getW('aside[aria-label="Explore and categories"]'),
      };
    });
    console.log(`Desktop ${w}px layout widths:`, JSON.stringify(widths));
  }

  await browser.close();
  console.log("\n=== P4X-00 DIAGNOSTICS COMPLETE ===");
}

main().catch((err) => {
  console.error("DIAGNOSTIC FAILED:", err);
  process.exit(1);
});
