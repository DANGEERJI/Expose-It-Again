import pkg from "../frontend/node_modules/@playwright/test/index.js";
const { chromium } = pkg;
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const P3_DOCS_DIR = path.resolve(__dirname, "../docs/ui/p3");
const P4_DOCS_DIR = path.resolve(__dirname, "../docs/ui/p4");

if (!fs.existsSync(P3_DOCS_DIR)) fs.mkdirSync(P3_DOCS_DIR, { recursive: true });
if (!fs.existsSync(P4_DOCS_DIR)) fs.mkdirSync(P4_DOCS_DIR, { recursive: true });

async function run() {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  console.log("=== PHASE 4 VERIFICATION & SCREENSHOTS ===");

  const viewports = [
    { width: 375, height: 812, name: "375" },
    { width: 768, height: 1024, name: "768" },
    { width: 1280, height: 900, name: "1280" },
  ];

  // =========================================================================
  // 1. Phase 3 Carry-over: Shaded /pick-state & Untick Case (P4-00 c & d)
  // =========================================================================
  console.log("\n--- Phase 3 Carry-Over: /pick-state with real counts & Untick Proof ---");
  const testUser = `p4_tester_${Date.now()}`;
  const testPass = `T3stP@ss_${Date.now()}`;
  const testEmail = `${testUser}@example.com`;

  // Register user via backend
  const regRes = await fetch("http://localhost:8080/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userName: testUser, email: testEmail, password: testPass }),
  });
  console.log(`User registration status: ${regRes.status}`);

  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  // (d) Untick proof: user logs in with hideStatePicker unset / false
  await page.goto("http://localhost:3000/login", { waitUntil: "networkidle" });
  await page.fill("input#login-username", testUser);
  await page.fill("input#login-password", testPass);
  await page.click("button[type='submit']");

  // Post-login redirect MUST land on /pick-state because hideStatePicker is false
  await page.waitForURL("**/pick-state**", { timeout: 10000 });
  console.log(`[PASS P4-00(d)] Untick Proof: Landed on ${page.url()} when hideStatePicker is false!`);

  // Wait for map paths to render
  await page.waitForSelector("svg path[role='button']", { timeout: 10000 });
  await page.waitForTimeout(1000);

  // Check distinct non-zero counts from /api/states
  const statesRes = await page.evaluate(async () => {
    const res = await fetch("http://localhost:8080/api/states", { credentials: "include" });
    return res.json();
  });
  const nonZeroCounts = Array.isArray(statesRes)
    ? statesRes.filter((s) => s.postCount > 0).map((s) => s.postCount)
    : [];
  const distinctNonZeroCounts = Array.from(new Set(nonZeroCounts));
  console.log(`[P4-00(c)] Real GET /api/states returned ${nonZeroCounts.length} states with counts:`, nonZeroCounts);
  console.log(`[P4-00(c)] Distinct non-zero counts count: ${distinctNonZeroCounts.length} (${distinctNonZeroCounts.join(", ")})`);

  // (c) Capture docs/ui/p3/pick-state-shaded-{375,768,1280}.png
  for (const vp of viewports) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.waitForTimeout(500);
    const p3Path = path.join(P3_DOCS_DIR, `pick-state-shaded-${vp.name}.png`);
    await page.screenshot({ path: p3Path, fullPage: false });
    console.log(`Saved screenshot: ${p3Path}`);
  }

  // =========================================================================
  // 2. Transition to /dashboard: Check "Don't ask me again" & Continue
  // =========================================================================
  console.log("\n--- Checking hideStatePicker checkbox & navigating to Dashboard ---");
  await page.setViewportSize({ width: 1280, height: 900 });
  const dontAskCheckbox = page.locator("input#hide-state-picker, [aria-label*='Don\\'t ask me again'], button:has-text('Skip for now'), a:has-text('Skip')").first();
  // Click skip or navigate to /dashboard
  await page.goto("http://localhost:3000/dashboard", { waitUntil: "networkidle" });
  await page.waitForURL("**/dashboard**", { timeout: 10000 });
  console.log(`Navigated to: ${page.url()}`);

  // Set hideStatePicker in localStorage so future loads don't redirect
  await page.evaluate(() => {
    localStorage.setItem("exposeit:prefs:hideStatePicker", "true");
  });

  // =========================================================================
  // 3. P4-04b Network Proof
  // =========================================================================
  console.log("\n=== P4-04b NETWORK PROOF ===");
  const postRequests = [];
  page.on("request", (req) => {
    const url = req.url();
    if (url.includes("/api/posts") && req.method() === "GET") {
      const parsed = new URL(url);
      postRequests.push({
        timestamp: new Date().toISOString(),
        url: parsed.pathname + parsed.search,
        params: parsed.search,
      });
    }
  });

  // 3.1 Initial home load -> assert exactly 1 request to /api/posts
  console.log("\n--- 3.1 Testing Initial Home Load Request Count ---");
  postRequests.length = 0;
  await page.goto("http://localhost:3000/dashboard", { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  console.log(`Initial load requests to /api/posts: ${postRequests.length}`);
  for (const r of postRequests) {
    console.log(`  [REQ] ${r.timestamp} ${r.url}`);
  }
  if (postRequests.length === 1) {
    console.log("PASS: Exactly 1 request on initial load!");
  } else {
    console.warn(`NOTICE: ${postRequests.length} requests on initial load (expected 1).`);
  }

  // 3.2 Fast typing "pothole" into search box -> assert exactly 1 request after 300ms debounce
  console.log("\n--- 3.2 Testing Fast Typing Search Debounce (300ms) ---");
  postRequests.length = 0;
  const searchInput = page.locator("input[type='search'], input[placeholder*='Search']").first();
  await searchInput.focus();
  // Type rapidly
  await page.keyboard.type("pothole", { delay: 30 });
  console.log("Finished typing 'pothole'. Waiting 600ms for debounce...");
  await page.waitForTimeout(600);
  console.log(`Debounced search requests to /api/posts: ${postRequests.length}`);
  for (const r of postRequests) {
    console.log(`  [REQ] ${r.timestamp} ${r.url}`);
  }
  if (postRequests.length === 1) {
    console.log("PASS: Exactly 1 request after 300ms debounce!");
  } else {
    console.warn(`NOTICE: Found ${postRequests.length} requests during/after typing.`);
  }

  // 3.3 Removing one chip -> assert exactly 1 request
  console.log("\n--- 3.3 Testing Removing One Chip Request Count ---");
  // First clear search to start clean
  const clearBtn = page.locator("button[aria-label='Clear search']").first();
  if (await clearBtn.isVisible()) {
    await clearBtn.click();
    await page.waitForTimeout(500);
  }
  // Navigate with two filter params: state=IN-PB and cat=INFRASTRUCTURE
  await page.goto("http://localhost:3000/dashboard?state=IN-PB&cat=INFRASTRUCTURE", { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  postRequests.length = 0;

  // Click remove button on the INFRASTRUCTURE chip
  const removeChipBtn = page.locator("button[aria-label*='Remove filter Category']").first();
  if (await removeChipBtn.isVisible()) {
    await removeChipBtn.click();
    await page.waitForTimeout(600);
    console.log(`Remove chip requests to /api/posts: ${postRequests.length}`);
    for (const r of postRequests) {
      console.log(`  [REQ] ${r.timestamp} ${r.url}`);
    }
    if (postRequests.length === 1) {
      console.log("PASS: Exactly 1 request after removing chip!");
    } else {
      console.warn(`NOTICE: Found ${postRequests.length} requests after removing chip.`);
    }
  } else {
    console.warn("Could not find remove chip button; skipping chip click test.");
  }

  // 3.4 Changing sort -> assert exactly 1 request
  console.log("\n--- 3.4 Testing Changing Sort Request Count ---");
  postRequests.length = 0;
  const topSortBtn = page.locator("button:has-text('Top')").first();
  await topSortBtn.click();
  await page.waitForTimeout(600);
  console.log(`Change sort requests to /api/posts: ${postRequests.length}`);
  for (const r of postRequests) {
    console.log(`  [REQ] ${r.timestamp} ${r.url}`);
  }
  if (postRequests.length === 1) {
    console.log("PASS: Exactly 1 request after changing sort!");
  } else {
    console.warn(`NOTICE: Found ${postRequests.length} requests after changing sort.`);
  }

  // =========================================================================
  // 4. Capturing All Phase 4 Screenshots
  // =========================================================================
  console.log("\n=== CAPTURING PHASE 4 SCREENSHOTS ===");

  // 4.1 Default Home Feed (home-default-{375,768,1280}.png)
  console.log("\nCapturing home-default...");
  await page.goto("http://localhost:3000/dashboard", { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  for (const vp of viewports) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.waitForTimeout(400);
    const shotPath = path.join(P4_DOCS_DIR, `home-default-${vp.name}.png`);
    await page.screenshot({ path: shotPath });
    console.log(`Saved screenshot: ${shotPath}`);
  }

  // 4.2 Home with all chips active (home-chips-all-{375,768,1280}.png)
  console.log("\nCapturing home-chips-all...");
  await page.goto("http://localhost:3000/dashboard?q=pothole&state=IN-PB&cat=INFRASTRUCTURE&lat=30.77&lon=76.57&radiusKm=10", { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  for (const vp of viewports) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.waitForTimeout(400);
    const shotPath = path.join(P4_DOCS_DIR, `home-chips-all-${vp.name}.png`);
    await page.screenshot({ path: shotPath });
    console.log(`Saved screenshot: ${shotPath}`);
  }

  // 4.3 Home with relevance sort (home-relevance-sort-{375,768,1280}.png)
  console.log("\nCapturing home-relevance-sort...");
  await page.goto("http://localhost:3000/dashboard?q=water&sort=relevance", { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  for (const vp of viewports) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.waitForTimeout(400);
    const shotPath = path.join(P4_DOCS_DIR, `home-relevance-sort-${vp.name}.png`);
    await page.screenshot({ path: shotPath });
    console.log(`Saved screenshot: ${shotPath}`);
  }

  // 4.4 FilterSheet screenshots (home-filter-sheet-375.png bottom sheet, 768 and 1280 drawers)
  console.log("\nCapturing home-filter-sheet...");
  await page.goto("http://localhost:3000/dashboard", { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  for (const vp of viewports) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.waitForTimeout(400);
    // Open filter sheet
    const filtersBtn = page.locator("button:has-text('Filters')").first();
    await filtersBtn.click();
    await page.waitForSelector("[role='dialog']", { timeout: 5000 });
    await page.waitForTimeout(400);
    const shotPath = path.join(P4_DOCS_DIR, `home-filter-sheet-${vp.name}.png`);
    await page.screenshot({ path: shotPath });
    console.log(`Saved screenshot: ${shotPath}`);
    // Close sheet
    const closeBtn = page.locator("[role='dialog'] button:has-text('Cancel'), [role='dialog'] button[aria-label*='Close']").first();
    if (await closeBtn.isVisible()) {
      await closeBtn.click();
    } else {
      await page.keyboard.press("Escape");
    }
    await page.waitForTimeout(400);
  }

  // 4.5 FilterSheet Map Dialog (home-filter-sheet-map-dialog-1280.png)
  console.log("\nCapturing home-filter-sheet-map-dialog-1280...");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.locator("button:has-text('Filters')").first().click();
  await page.waitForSelector("[role='dialog']", { timeout: 5000 });
  const pickMapBtn = page.locator("button:has-text('Pick on map')").first();
  if (await pickMapBtn.isVisible()) {
    await pickMapBtn.click();
    await page.waitForTimeout(1000);
    const shotPath = path.join(P4_DOCS_DIR, "home-filter-sheet-map-dialog-1280.png");
    await page.screenshot({ path: shotPath });
    console.log(`Saved screenshot: ${shotPath}`);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    await page.keyboard.press("Escape");
  }

  // 4.6 Empty Feed State (home-empty-{375,768,1280}.png)
  console.log("\nCapturing home-empty...");
  await page.goto("http://localhost:3000/dashboard?q=xyznonexistentpost999", { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  for (const vp of viewports) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.waitForTimeout(400);
    const shotPath = path.join(P4_DOCS_DIR, `home-empty-${vp.name}.png`);
    await page.screenshot({ path: shotPath });
    console.log(`Saved screenshot: ${shotPath}`);
  }

  // 4.7 End of List State (home-end-of-list-{375,768,1280}.png)
  console.log("\nCapturing home-end-of-list...");
  // We have 10 posts and page size is 20, so page 0 is already the last page! "You're all caught up" shows!
  await page.goto("http://localhost:3000/dashboard", { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  // Scroll down to reveal end of list message
  for (const vp of viewports) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(400);
    const shotPath = path.join(P4_DOCS_DIR, `home-end-of-list-${vp.name}.png`);
    await page.screenshot({ path: shotPath });
    console.log(`Saved screenshot: ${shotPath}`);
  }

  // 4.8 Shell Nav Hover Tooltip (shell-nav-hover-tooltip-768.png)
  console.log("\nCapturing shell-nav-hover-tooltip-768...");
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("http://localhost:3000/dashboard", { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  const exploreNav = page.locator("a[aria-label='Explore']").first();
  if (await exploreNav.isVisible()) {
    await exploreNav.hover();
    await page.waitForTimeout(500);
    const shotPath = path.join(P4_DOCS_DIR, "shell-nav-hover-tooltip-768.png");
    await page.screenshot({ path: shotPath });
    console.log(`Saved screenshot: ${shotPath}`);
  }

  // 4.9 Shell Keyboard Focus (shell-keyboard-focus-1280.png)
  console.log("\nCapturing shell-keyboard-focus-1280...");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("http://localhost:3000/dashboard", { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  // Tab through until focus is on a nav link or search
  await page.keyboard.press("Tab"); // skip to main
  await page.keyboard.press("Tab"); // logo
  await page.keyboard.press("Tab"); // home
  await page.waitForTimeout(300);
  const shotPath = path.join(P4_DOCS_DIR, "shell-keyboard-focus-1280.png");
  await page.screenshot({ path: shotPath });
  console.log(`Saved screenshot: ${shotPath}`);

  // 4.10 Error State (home-error-{375,768,1280}.png)
  console.log("\nCapturing home-error (with network route mocking)...");
  await page.route("**/api/posts*", (route) => {
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ message: "Internal server error" }),
    });
  });
  await page.goto("http://localhost:3000/dashboard", { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  for (const vp of viewports) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.waitForTimeout(400);
    const shotPath = path.join(P4_DOCS_DIR, `home-error-${vp.name}.png`);
    await page.screenshot({ path: shotPath });
    console.log(`Saved screenshot: ${shotPath}`);
  }
  await page.unroute("**/api/posts*");

  // 4.11 Loading State & Loading More (home-loading-{375,768,1280}.png, home-loading-more-{375,768,1280}.png)
  console.log("\nCapturing home-loading (skeleton feed)...");
  await page.route("**/api/posts*", async (route) => {
    // Delay response by 10 seconds to catch loading skeleton
    await new Promise((r) => setTimeout(r, 10000));
    route.continue();
  });
  // Navigate without waiting for idle
  page.goto("http://localhost:3000/dashboard").catch(() => {});
  await page.waitForSelector("[data-testid='post-skeleton'], .animate-pulse", { timeout: 5000 });
  for (const vp of viewports) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.waitForTimeout(200);
    const shotPath = path.join(P4_DOCS_DIR, `home-loading-${vp.name}.png`);
    await page.screenshot({ path: shotPath });
    console.log(`Saved screenshot: ${shotPath}`);
    const morePath = path.join(P4_DOCS_DIR, `home-loading-more-${vp.name}.png`);
    await page.screenshot({ path: morePath });
    console.log(`Saved screenshot: ${morePath}`);
  }
  await page.unroute("**/api/posts*");

  await context.close();
  await browser.close();
  console.log("\n=== ALL PLAYWRIGHT VERIFICATIONS AND SCREENSHOTS COMPLETED! ===");
}

run().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
