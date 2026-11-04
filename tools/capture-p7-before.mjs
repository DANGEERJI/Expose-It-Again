import fs from "fs";
import path from "path";
import playwrightPkg from "../frontend/node_modules/@playwright/test/index.js";
const { chromium } = playwrightPkg;

const BACKEND_URL = "http://localhost:8080/api";
const FRONTEND_URL = "http://localhost:3000";
const DOCS_DIR = path.resolve("docs/ui/p7");

if (!fs.existsSync(DOCS_DIR)) {
  fs.mkdirSync(DOCS_DIR, { recursive: true });
}

async function loginUser(user) {
  const res = await fetch(`${BACKEND_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userName: user.userName, password: user.password }),
  });
  if (!res.ok) {
    throw new Error(`Login failed for ${user.userName}: ${res.status} ${await res.text()}`);
  }
  const cookies = res.headers.getSetCookie();
  return { userName: user.userName, cookies };
}

function parsePlaywrightCookies(cookies) {
  const result = [];
  for (const c of cookies) {
    const parts = c.split(";")[0].split("=");
    const name = parts[0].trim();
    const value = parts.slice(1).join("=").trim();
    result.push({ name, value, url: FRONTEND_URL });
    result.push({ name, value, url: BACKEND_URL });
  }
  return result;
}

const VIEWPORTS = [
  { name: "375", width: 375, height: 812 },
  { name: "768", width: 768, height: 1024 },
  { name: "1280", width: 1280, height: 800 },
  { name: "1536", width: 1536, height: 900 },
  { name: "1920", width: 1920, height: 1080 },
];

async function captureScreen(page, urlPath, baseName, readySelector) {
  console.log(`\nCapturing ${baseName} at ${urlPath}...`);
  await page.goto(`${FRONTEND_URL}${urlPath}`, { waitUntil: "networkidle" });
  if (readySelector) {
    await page.waitForSelector(readySelector, { state: "attached", timeout: 15000 });
  }
  await page.waitForTimeout(1000);

  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.waitForTimeout(400);
    const filePath = path.join(DOCS_DIR, `${baseName}-${vp.name}.png`);
    await page.screenshot({ path: filePath });
    console.log(`  Saved ${filePath}`);
  }
}

async function main() {
  const seedState = JSON.parse(fs.readFileSync("tools/.seed-state.json", "utf-8"));
  const user = await loginUser(seedState.users[0]);
  console.log(`Logged in as ${user.userName}`);

  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext();
  await context.addCookies(parsePlaywrightCookies(user.cookies));
  const page = await context.newPage();

  // 1. Home
  await captureScreen(page, "/dashboard", "before-home", "article");

  // Get a post ID from the dashboard
  const postHref = await page.locator("article h2 a").first().getAttribute("href");
  console.log(`Sample post link: ${postHref}`);

  // 2. Explore Near
  await captureScreen(page, "/explore?view=near", "before-explore-near", ".leaflet-container");

  // 3. Profile
  await captureScreen(page, `/u/${user.userName}`, "before-profile", "h1");

  // 4. Post Detail
  if (postHref) {
    await captureScreen(page, postHref, "before-post-detail", ".leaflet-container");
  }

  await browser.close();
  console.log("\nP7-00 before screenshots captured successfully!");
}

main().catch((err) => {
  console.error("Error capturing P7-00 before screenshots:", err);
  process.exit(1);
});

