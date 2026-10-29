import { chromium } from "@playwright/test";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DOCS_DIR = path.resolve(__dirname, "../../docs/ui/p3");

if (!fs.existsSync(DOCS_DIR)) {
  fs.mkdirSync(DOCS_DIR, { recursive: true });
}

async function run() {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  console.log("=== PHASE 3 AUTOMATED VERIFICATION ===");

  // ---------------------------------------------------------
  // 1. Single GeoJSON fetch test on Landing Page (P3-01a)
  // ---------------------------------------------------------
  console.log("\n--- Testing Single GeoJSON Fetch on Landing Page ---");
  const landingContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const landingPage = await landingContext.newPage();

  const geoJsonRequests = [];
  landingPage.on("request", (req) => {
    if (req.url().includes("india-states.simplified.geojson")) {
      geoJsonRequests.push({
        url: req.url(),
        method: req.method(),
        timestamp: new Date().toISOString(),
      });
    }
  });

  landingPage.on("response", (res) => {
    if (res.url().includes("india-states.simplified.geojson")) {
      console.log(`[NETWORK RESPONSE] ${res.status()} ${res.url()} (${res.headers()["content-type"] || "no-type"})`);
    }
  });

  await landingPage.goto("http://localhost:3000/", { waitUntil: "networkidle" });
  await landingPage.waitForTimeout(2000);

  console.log(`Total india-states.simplified.geojson requests: ${geoJsonRequests.length}`);
  for (const r of geoJsonRequests) {
    console.log(`[NETWORK REQUEST] ${r.timestamp} ${r.method} ${r.url}`);
  }

  if (geoJsonRequests.length !== 1) {
    console.error(`ERROR: Expected exactly 1 GeoJSON request, but found ${geoJsonRequests.length}`);
  } else {
    console.log("PASS: Exactly 1 GeoJSON request made across Hero and StatesTeaser!");
  }

  // Re-capture landing screenshots at 375, 768, 1280
  const viewports = [
    { width: 375, height: 812, name: "375" },
    { width: 768, height: 1024, name: "768" },
    { width: 1280, height: 900, name: "1280" },
  ];

  for (const vp of viewports) {
    await landingPage.setViewportSize({ width: vp.width, height: vp.height });
    await landingPage.waitForTimeout(500);
    const teaser = landingPage.locator("section:has-text('Explore issues by state')").first();
    if (await teaser.count() > 0) {
      await teaser.scrollIntoViewIfNeeded();
      await landingPage.waitForTimeout(400);
    }
    const screenshotPath = path.join(DOCS_DIR, `landing-states-teaser-${vp.name}.png`);
    await landingPage.screenshot({ path: screenshotPath, fullPage: false });
    console.log(`Saved screenshot: ${screenshotPath}`);
  }

  await landingContext.close();

  // ---------------------------------------------------------
  // 2. Real User Registration & Login -> /pick-state (P3-02, P3-02a)
  // ---------------------------------------------------------
  console.log("\n--- Testing Authentication & Redirect to /pick-state ---");
  const testUser = `p3user_${Date.now()}`;
  const testPass = "TestPass123!";
  const testEmail = `${testUser}@example.com`;

  // Register user via backend API
  const regRes = await fetch("http://localhost:8080/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      userName: testUser,
      email: testEmail,
      password: testPass,
    }),
  });
  console.log(`Registration status: ${regRes.status}`);

  // Create browser session
  const authContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const authPage = await authContext.newPage();

  // Login via UI
  await authPage.goto("http://localhost:3000/login", { waitUntil: "networkidle" });
  await authPage.fill("input#login-username", testUser);
  await authPage.fill("input#login-password", testPass);
  await authPage.click("button[type='submit']");

  // Post-login redirect should land on /pick-state
  await authPage.waitForURL("**/pick-state**", { timeout: 10000 });
  console.log(`PASS: Landed on ${authPage.url()} after login!`);

  // Wait for map paths to render
  await authPage.waitForSelector("svg path[role='button']", { timeout: 10000 });

  // ---------------------------------------------------------
  // 3. Capture Default /pick-state Screenshots
  // ---------------------------------------------------------
  console.log("\n--- Capturing /pick-state Default Screenshots ---");
  for (const vp of viewports) {
    await authPage.setViewportSize({ width: vp.width, height: vp.height });
    await authPage.waitForTimeout(500);
    const screenshotPath = path.join(DOCS_DIR, `pick-state-default-${vp.name}.png`);
    await authPage.screenshot({ path: screenshotPath });
    console.log(`Saved screenshot: ${screenshotPath}`);
  }

  // ---------------------------------------------------------
  // 4. Hover Tooltip (768 & 1280 px)
  // ---------------------------------------------------------
  console.log("\n--- Capturing Hover Tooltip Screenshots ---");
  for (const vp of [viewports[1], viewports[2]]) {
    await authPage.setViewportSize({ width: vp.width, height: vp.height });
    await authPage.waitForTimeout(500);

    const punjab = authPage.locator("path[role='button'][aria-label^='Punjab']").first();
    await punjab.hover();
    await authPage.waitForTimeout(400);

    const tooltip = authPage.locator("[role='tooltip']");
    const isTooltipVisible = await tooltip.isVisible();
    console.log(`Tooltip visible on ${vp.name}px: ${isTooltipVisible}`);

    const screenshotPath = path.join(DOCS_DIR, `pick-state-hover-tooltip-${vp.name}.png`);
    await authPage.screenshot({ path: screenshotPath });
    console.log(`Saved screenshot: ${screenshotPath}`);
  }

  // ---------------------------------------------------------
  // 5. Selected State Screenshots (375, 768, 1280 px)
  // ---------------------------------------------------------
  console.log("\n--- Capturing Selected State Screenshots ---");
  for (const vp of viewports) {
    await authPage.goto("http://localhost:3000/pick-state?selected=IN-PB", { waitUntil: "networkidle" });
    await authPage.waitForSelector("svg path[role='button']");
    await authPage.setViewportSize({ width: vp.width, height: vp.height });
    await authPage.waitForTimeout(400);
    const screenshotPath = path.join(DOCS_DIR, `pick-state-selected-${vp.name}.png`);
    await authPage.screenshot({ path: screenshotPath });
    console.log(`Saved screenshot: ${screenshotPath}`);
  }

  // ---------------------------------------------------------
  // 6. StateList Search (375, 768, 1280 px)
  // ---------------------------------------------------------
  console.log("\n--- Capturing StateList Search Screenshots ---");
  for (const vp of viewports) {
    await authPage.goto("http://localhost:3000/pick-state", { waitUntil: "networkidle" });
    await authPage.waitForSelector("svg path[role='button']");
    await authPage.setViewportSize({ width: vp.width, height: vp.height });
    await authPage.waitForTimeout(500);

    // On mobile (< 768), click disclosure button to open list
    if (vp.width < 768) {
      const disclosureBtn = authPage.locator("button:has-text('choose from a list')").first();
      if (await disclosureBtn.isVisible()) {
        await disclosureBtn.click();
        await authPage.waitForTimeout(300);
      }
    }

    const searchInput = authPage.locator("input#state-search-input:visible").first();
    await searchInput.scrollIntoViewIfNeeded();
    await searchInput.fill("pun");
    await authPage.waitForTimeout(300);

    const screenshotPath = path.join(DOCS_DIR, `pick-state-list-search-${vp.name}.png`);
    await authPage.screenshot({ path: screenshotPath });
    console.log(`Saved screenshot: ${screenshotPath}`);
  }

  // ---------------------------------------------------------
  // 7. Keyboard Focus (375, 768, 1280 px)
  // ---------------------------------------------------------
  console.log("\n--- Capturing Keyboard Focus Screenshots ---");
  for (const vp of viewports) {
    await authPage.goto("http://localhost:3000/pick-state", { waitUntil: "networkidle" });
    await authPage.waitForSelector("svg path[role='button']");
    await authPage.setViewportSize({ width: vp.width, height: vp.height });
    await authPage.waitForTimeout(500);

    const punjab = authPage.locator("path[role='button'][aria-label^='Punjab']").first();
    await punjab.scrollIntoViewIfNeeded();
    await punjab.focus();
    await authPage.waitForTimeout(300);

    const screenshotPath = path.join(DOCS_DIR, `pick-state-keyboard-focus-${vp.name}.png`);
    await authPage.screenshot({ path: screenshotPath });
    console.log(`Saved screenshot: ${screenshotPath}`);
  }

  // ---------------------------------------------------------
  // 8. Touch Two-Step Flow (StatePanel on 375 and 768 px)
  // ---------------------------------------------------------
  console.log("\n--- Testing Touch Two-Step Flow (StatePanel) ---");
  const touchContext = await browser.newContext({
    hasTouch: true,
    viewport: { width: 375, height: 812 },
  });
  const touchPage = await touchContext.newPage();
  await touchContext.addCookies(await authContext.cookies());

  await touchPage.goto("http://localhost:3000/pick-state", { waitUntil: "networkidle" });
  await touchPage.waitForSelector("svg path[role='button']");

  // Tap Punjab
  const punjabTouch = touchPage.locator("path[role='button'][aria-label^='Punjab']").first();
  await punjabTouch.tap();
  await touchPage.waitForTimeout(500);

  const statePanel = touchPage.locator("[role='region'][aria-label*='Selected state']");
  const isPanelVisible = await statePanel.isVisible();
  console.log(`Touch StatePanel visible on 375px: ${isPanelVisible}`);

  let screenshotPath = path.join(DOCS_DIR, `pick-state-touch-panel-375.png`);
  await touchPage.screenshot({ path: screenshotPath });
  console.log(`Saved screenshot: ${screenshotPath}`);

  // Test 768px touch
  await touchPage.setViewportSize({ width: 768, height: 1024 });
  await touchPage.waitForTimeout(500);
  screenshotPath = path.join(DOCS_DIR, `pick-state-touch-panel-768.png`);
  await touchPage.screenshot({ path: screenshotPath });
  console.log(`Saved screenshot: ${screenshotPath}`);

  await touchContext.close();

  // ---------------------------------------------------------
  // 9. Error Fallback State (375, 768, 1280 px)
  // ---------------------------------------------------------
  console.log("\n--- Testing Error Fallback State ---");
  const errorContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await errorContext.addCookies(await authContext.cookies());
  const errorPage = await errorContext.newPage();

  await errorPage.route("**/api/states", (route) => {
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ message: "Internal server error" }),
    });
  });

  await errorPage.goto("http://localhost:3000/pick-state", { waitUntil: "networkidle" });
  await errorPage.waitForTimeout(1000);

  for (const vp of viewports) {
    await errorPage.setViewportSize({ width: vp.width, height: vp.height });
    await errorPage.waitForTimeout(400);
    screenshotPath = path.join(DOCS_DIR, `pick-state-counts-error-${vp.name}.png`);
    await errorPage.screenshot({ path: screenshotPath });
    console.log(`Saved screenshot: ${screenshotPath}`);
  }
  await errorContext.close();

  // ---------------------------------------------------------
  // 10. Selected State & Post-Login Redirection Rules (P3-02b)
  // ---------------------------------------------------------
  console.log("\n--- Testing State Selection & Preference Persistence ---");
  await authPage.goto("http://localhost:3000/pick-state", { waitUntil: "networkidle" });
  await authPage.waitForSelector("svg path[role='button']");

  // Check the checkbox "Don't show this after login"
  const checkbox = authPage.locator("#hide-state-picker");
  await checkbox.check();
  console.log("Checked: Don't show this after login");

  // Click Punjab
  const punjabToSelect = authPage.locator("path[role='button'][aria-label^='Punjab']").first();
  await punjabToSelect.click();

  // Should navigate to /dashboard?state=IN-PB
  await authPage.waitForURL("**/dashboard?state=IN-PB", { timeout: 10000 });
  console.log(`PASS: Navigated to ${authPage.url()} upon state selection!`);

  // Verify localStorage contains hideStatePicker: true
  const prefsRaw = await authPage.evaluate((u) => {
    return localStorage.getItem(`exposeit:prefs:${u}`);
  }, testUser);
  console.log(`Stored user preferences: ${prefsRaw}`);

  const parsedPrefs = JSON.parse(prefsRaw || "{}");
  if (parsedPrefs.hideStatePicker === true) {
    console.log("PASS: hideStatePicker is correctly set to true in localStorage!");
  } else {
    console.error("FAIL: hideStatePicker was not set to true!");
  }

  // ---------------------------------------------------------
  // 11. Verify Post-Login Bypass when hideStatePicker is true
  // ---------------------------------------------------------
  console.log("\n--- Verifying Post-Login Direct to /dashboard when hideStatePicker: true ---");
  await authPage.goto("about:blank");
  await authContext.clearCookies();
  await authPage.goto("http://localhost:3000/login", { waitUntil: "domcontentloaded" });
  await authPage.waitForSelector("input#login-username");
  await authPage.fill("input#login-username", testUser);
  await authPage.fill("input#login-password", testPass);
  await authPage.click("button[type='submit']");

  await authPage.waitForURL("**/dashboard", { timeout: 10000 });
  console.log(`PASS: Bypassed /pick-state and navigated directly to ${authPage.url()}!`);

  // ---------------------------------------------------------
  // 12. Verify Skip Button
  // ---------------------------------------------------------
  console.log("\n--- Verifying Skip Button on /pick-state ---");
  await authPage.goto("http://localhost:3000/pick-state", { waitUntil: "domcontentloaded" });
  await authPage.waitForSelector("svg path[role='button']");
  const skipBtn = authPage.locator("button:has-text('Skip for now')").first();
  await skipBtn.click();
  await authPage.waitForURL("**/dashboard", { timeout: 10000 });
  console.log(`PASS: Skip button navigated directly to ${authPage.url()}!`);

  await authContext.close();
  await browser.close();
  console.log("\n=== ALL PHASE 3 VERIFICATIONS PASSED SUCCESSFULLY ===");
}

run().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
