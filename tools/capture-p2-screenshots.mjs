import pkg from "../frontend/node_modules/@playwright/test/index.js";
const { chromium } = pkg;
import path from "path";
import fs from "fs";

const outDir = path.resolve("docs/ui/p2");
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

const VIEWPORTS = [
  { width: 375, height: 812, suffix: "375" },
  { width: 768, height: 1024, suffix: "768" },
  { width: 1280, height: 900, suffix: "1280" },
];

async function captureAll() {
  console.log("Launching Playwright Chromium...");
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
  });

  for (const vp of VIEWPORTS) {
    console.log(`\n=== Capturing viewports at ${vp.width}px (${vp.suffix}) ===`);

    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();

    // 1. Landing Page
    console.log(`[${vp.suffix}] 1. Landing`);
    await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
    await page.waitForTimeout(600);
    await page.screenshot({
      path: path.join(outDir, `landing-${vp.suffix}.png`),
      fullPage: true,
    });

    // 2. Login Clean
    console.log(`[${vp.suffix}] 2. Login Clean`);
    await page.goto("http://localhost:3000/login", { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    await page.screenshot({
      path: path.join(outDir, `login-clean-${vp.suffix}.png`),
      fullPage: true,
    });

    // 3. Login Field Errors
    console.log(`[${vp.suffix}] 3. Login Field Error`);
    await page.goto("http://localhost:3000/login", { waitUntil: "networkidle" });
    // Click submit with empty fields
    await page.click('button[type="submit"]');
    await page.waitForTimeout(400);
    await page.screenshot({
      path: path.join(outDir, `login-error-field-${vp.suffix}.png`),
      fullPage: true,
    });

    // 4. Login 401 Error
    console.log(`[${vp.suffix}] 4. Login 401 Error`);
    await page.goto("http://localhost:3000/login", { waitUntil: "networkidle" });
    await page.fill('input#login-username', 'some_unknown_user_999');
    await page.fill('input#login-password', 'WrongPassword123!');
    await page.click('button[type="submit"]');
    // Wait for the 401 alert banner
    await page.waitForSelector('[role="alert"]', { timeout: 5000 });
    await page.waitForTimeout(400);
    await page.screenshot({
      path: path.join(outDir, `login-error-401-${vp.suffix}.png`),
      fullPage: true,
    });

    // 5. Login 429 Error (Rate limit countdown)
    console.log(`[${vp.suffix}] 5. Login 429 Error`);
    await page.goto("http://localhost:3000/login", { waitUntil: "networkidle" });
    // Mock the 429 response with Retry-After: 45 to verify the exact UI countdown & disablement
    await page.route("**/api/auth/login", (route) => {
      route.fulfill({
        status: 429,
        headers: {
          "retry-after": "45",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          status: 429,
          error: "Too Many Requests",
          message: "Too many login attempts. Please try again later.",
        }),
      });
    });
    await page.fill('input#login-username', 'ratelimited_user');
    await page.fill('input#login-password', 'SomePassword123!');
    await page.click('button[type="submit"]');
    await page.waitForSelector('[role="alert"]', { timeout: 5000 });
    await page.waitForTimeout(400);
    await page.screenshot({
      path: path.join(outDir, `login-error-429-${vp.suffix}.png`),
      fullPage: true,
    });
    await page.unroute("**/api/auth/login");

    // 6. Login Network Error
    console.log(`[${vp.suffix}] 6. Login Network Error`);
    await page.goto("http://localhost:3000/login", { waitUntil: "networkidle" });
    await page.route("**/api/auth/login", (route) => route.abort("failed"));
    await page.fill('input#login-username', 'network_user');
    await page.fill('input#login-password', 'SomePassword123!');
    await page.click('button[type="submit"]');
    await page.waitForSelector('[role="alert"]', { timeout: 5000 });
    await page.waitForTimeout(400);
    await page.screenshot({
      path: path.join(outDir, `login-error-network-${vp.suffix}.png`),
      fullPage: true,
    });
    await page.unroute("**/api/auth/login");

    // 7. Register Clean
    console.log(`[${vp.suffix}] 7. Register Clean`);
    await page.goto("http://localhost:3000/register", { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    await page.screenshot({
      path: path.join(outDir, `register-clean-${vp.suffix}.png`),
      fullPage: true,
    });

    // 8. Register Field Errors
    console.log(`[${vp.suffix}] 8. Register Field Error`);
    await page.goto("http://localhost:3000/register", { waitUntil: "networkidle" });
    await page.fill('input#register-username', 'ab'); // too short
    await page.fill('input#register-email', 'invalid-email'); // bad email
    await page.fill('input#register-password', '123'); // too short
    await page.click('button[type="submit"]');
    await page.waitForTimeout(400);
    await page.screenshot({
      path: path.join(outDir, `register-error-field-${vp.suffix}.png`),
      fullPage: true,
    });

    // 9. Register 409 Conflict Error
    console.log(`[${vp.suffix}] 9. Register 409 Error`);
    await page.goto("http://localhost:3000/register", { waitUntil: "networkidle" });
    await page.route("**/api/auth/register", (route) => {
      route.fulfill({
        status: 409,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          status: 409,
          error: "Conflict",
          message: "Username is already taken",
        }),
      });
    });
    await page.fill('input#register-username', 'existing_citizen');
    await page.fill('input#register-email', 'citizen@example.com');
    await page.fill('input#register-password', 'SecurePassword123!');
    await page.click('button[type="submit"]');
    await page.waitForSelector('[role="alert"]', { timeout: 5000 });
    await page.waitForTimeout(400);
    await page.screenshot({
      path: path.join(outDir, `register-error-409-${vp.suffix}.png`),
      fullPage: true,
    });
    await page.unroute("**/api/auth/register");

    await context.close();
  }

  await browser.close();
  console.log("\nAll Phase 2 screenshots captured successfully!");
}

captureAll().catch((err) => {
  console.error("Capture failed:", err);
  process.exit(1);
});

