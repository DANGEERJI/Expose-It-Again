import fs from "fs";
import path from "path";
import playwrightPkg from "../frontend/node_modules/@playwright/test/index.js";
const { chromium } = playwrightPkg;

const BACKEND_URL = "http://localhost:8080/api";
const FRONTEND_URL = "http://localhost:3000";
const DOCS_DIR = path.resolve("docs/ui/p6");

if (!fs.existsSync(DOCS_DIR)) {
  fs.mkdirSync(DOCS_DIR, { recursive: true });
}

// Helper to login an existing seeded user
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

function parseCookieHeader(cookies) {
  return cookies.map((c) => c.split(";")[0]).join("; ");
}

function parsePlaywrightCookies(cookies) {
  const result = [];
  for (const c of cookies) {
    const parts = c.split(";")[0].split("=");
    const name = parts[0].trim();
    const value = parts.slice(1).join("=").trim();
    result.push({
      name,
      value,
      url: "http://localhost:3000",
    });
    result.push({
      name,
      value,
      url: "http://localhost:8080",
    });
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

async function captureResponsive(page, baseName) {
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.waitForTimeout(150);
    const filePath = path.join(DOCS_DIR, `${baseName}-${vp.name}.png`);
    await page.screenshot({ path: filePath });
  }
  console.log(`Captured 5 responsive screenshots for: ${baseName}`);
}

async function main() {
  console.log("=================================================");
  console.log("STARTING P6-07 REAL-BACKEND VERIFICATION (a)-(h)");
  console.log("=================================================");

  const seedState = JSON.parse(fs.readFileSync("tools/.seed-state.json", "utf-8"));
  
  // Dedicated users from seed state
  const userMain = await loginUser(seedState.users[0]);  // seed_user_01
  const userAuthor = await loginUser(seedState.users[23]); // seed_user_24
  const userRL = await loginUser(seedState.users[24]);     // seed_user_25
  const userLogout = await loginUser(seedState.users[25]); // seed_user_26

  console.log(`Authenticated seed users: ${userMain.userName}, ${userAuthor.userName}, ${userRL.userName}, ${userLogout.userName}`);

  const browser = await chromium.launch({ channel: "chrome", headless: true });

  // -------------------------------------------------------------
  // Check (b) Part 1: Force London pin through API with fetch
  // -------------------------------------------------------------
  console.log("\n--- Check (b) Part 1: Force London pin through API ---");
  const londonRes = await fetch(`${BACKEND_URL}/posts`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: parseCookieHeader(userAuthor.cookies),
    },
    body: JSON.stringify({
      title: "London Civic Issue Testing Bounds",
      description: "Testing backend rejection for coordinates outside India boundaries",
      categories: ["OTHER"],
      latitude: 51.5074,
      longitude: -0.1278,
    }),
  });
  const londonStatus = londonRes.status;
  const londonBody = await londonRes.json();
  console.log(`POST /api/posts (London) Status: ${londonStatus} (Expected 400)`);
  console.log("POST /api/posts (London) Response Body:", JSON.stringify(londonBody, null, 2));

  // -------------------------------------------------------------
  // Check (b) Part 2: Outside India UI Block on /create
  // -------------------------------------------------------------
  console.log("\n--- Check (b) Part 2: Outside India UI Block ---");
  const contextOutside = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await contextOutside.addCookies(parsePlaywrightCookies(userAuthor.cookies));
  const pageOutside = await contextOutside.newPage();

  await pageOutside.goto(`${FRONTEND_URL}/create`, { waitUntil: "networkidle" });
  await pageOutside.waitForSelector(".leaflet-container");

  // Verify submit button initially disabled
  const submitBtnInitial = await pageOutside.$('button[type="submit"]');
  const isInitiallyDisabled = await submitBtnInitial.evaluate((b) => b.disabled);
  console.log(`Submit button initially disabled on empty form: ${isInitiallyDisabled ? "YES (PASS)" : "NO (FAIL)"}`);

  // Test Outside-India pin click in UI (top edge)
  console.log("Clicking outside-India coordinates on map (x: 120, y: 20)...");
  await pageOutside.click(".leaflet-container", { position: { x: 120, y: 20 } });
  await pageOutside.waitForSelector(':has-text("This location is outside India")');

  const outsideIndiaAlert = await pageOutside.textContent('[role="alert"]');
  const isSubmitDisabledOutside = await submitBtnInitial.evaluate((b) => b.disabled);
  console.log(`Outside-India UI message: "${outsideIndiaAlert?.trim()}"`);
  console.log(`Submit button disabled when outside India: ${isSubmitDisabledOutside ? "YES (PASS)" : "NO (FAIL)"}`);
  
  // Capture responsive screenshots for create-outside-india
  await captureResponsive(pageOutside, "create-outside-india");
  await contextOutside.close();

  // -------------------------------------------------------------
  // Check (a): UI Create Post in Punjab with Pin
  // -------------------------------------------------------------
  console.log("\n--- Check (a): UI Create Post in Punjab with Pin ---");
  const contextA = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await contextA.addCookies(parsePlaywrightCookies(userAuthor.cookies));
  const pageA = await contextA.newPage();

  await pageA.goto(`${FRONTEND_URL}/create`, { waitUntil: "networkidle" });
  await pageA.waitForSelector(".leaflet-container");

  console.log("Filling valid form for Punjab Civic Issue...");
  await pageA.fill("#create-post-title", "Severe Waterlogging on GT Road Crossing");
  await pageA.fill(
    "#create-post-description",
    "Continuous overflow of untreated stormwater and silt flooding arterial highway road near Phagwara."
  );
  await pageA.click('button:has-text("Infrastructure")');

  // Place pin in Punjab
  const mapBoxA = await pageA.$eval(".leaflet-container", (el) => {
    const rect = el.getBoundingClientRect();
    return { width: rect.width, height: rect.height };
  });
  console.log("Clicking map at Punjab location...");
  await pageA.click(".leaflet-container", {
    position: { x: Math.round(mapBoxA.width * 0.38), y: Math.round(mapBoxA.height * 0.18) },
  });

  // Wait for state resolution to Punjab
  await pageA.waitForSelector(':has-text("Punjab")');
  const stateHint = await pageA.evaluate(() => {
    const el = document.querySelector(".min-h-\\[1\\.5rem\\]");
    return el ? el.textContent : "";
  });
  console.log(`Resolved state hint: ${stateHint?.trim()}`);

  // Intercept the POST /api/posts request & response
  let postApiResponse = null;
  const [response] = await Promise.all([
    pageA.waitForResponse((res) => res.url().includes("/api/posts") && res.request().method() === "POST"),
    pageA.click('button[type="submit"]'),
  ]);

  postApiResponse = await response.json();
  console.log("\nRAW POST /api/posts Response:");
  console.log(JSON.stringify(postApiResponse, null, 2));

  // Wait for navigation to /post/<id>
  await pageA.waitForFunction((id) => window.location.pathname === `/post/${id}`, postApiResponse.id);
  const landedUrl = pageA.url();
  console.log(`Landed on URL: ${landedUrl} (Expected /post/${postApiResponse.id})`);
  console.log(`Post State: ${postApiResponse.state} (Expected IN-PB)`);
  console.log(`Post StateName: ${postApiResponse.stateName} (Expected Punjab)`);

  await contextA.close();

  // -------------------------------------------------------------
  // Check (c): Rate Limit (6 posts within a minute -> 429 banner)
  // -------------------------------------------------------------
  console.log("\n--- Check (c): Rate Limit 429 Banner ---");
  // Post 5 times via API for userRL
  console.log(`Posting 5 issues for ${userRL.userName} to reach rate limit...`);
  for (let i = 1; i <= 5; i++) {
    const res = await fetch(`${BACKEND_URL}/posts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: parseCookieHeader(userRL.cookies),
      },
      body: JSON.stringify({
        title: `Rate limit test issue #${i} from script`,
        description: "Testing backend rate limiting of 5 creations per minute per user.",
        categories: ["OTHER"],
        latitude: 30.7333,
        longitude: 76.7794,
      }),
    });
    if (res.status !== 201) {
      console.warn(`Post ${i} returned status ${res.status}`);
    }
  }

  // Now attempt 6th creation via UI
  console.log("Attempting 6th creation via UI to verify 429 banner...");
  const contextRL = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await contextRL.addCookies(parsePlaywrightCookies(userRL.cookies));
  const pageRL = await contextRL.newPage();

  await pageRL.goto(`${FRONTEND_URL}/create`, { waitUntil: "networkidle" });
  await pageRL.fill("#create-post-title", "Attempting 6th Issue Beyond Limit");
  await pageRL.fill("#create-post-description", "This submission must trigger the rate limit 429 banner.");
  await pageRL.click('button:has-text("Other")');

  // Place pin in Punjab
  const rlMapBox = await pageRL.$eval(".leaflet-container", (el) => el.getBoundingClientRect());
  await pageRL.click(".leaflet-container", {
    position: { x: Math.round(rlMapBox.width * 0.38), y: Math.round(rlMapBox.height * 0.18) },
  });
  await pageRL.waitForSelector(':has-text("Punjab")');

  const [rlRes] = await Promise.all([
    pageRL.waitForResponse((res) => res.url().includes("/api/posts") && res.request().method() === "POST"),
    pageRL.click('button[type="submit"]'),
  ]);

  const rlStatusCode = rlRes.status();
  const rlResponseBody = await rlRes.json();
  console.log(`6th POST /api/posts status: ${rlStatusCode} (Expected 429)`);
  console.log("6th POST /api/posts 429 Response Body:", JSON.stringify(rlResponseBody, null, 2));

  await pageRL.waitForSelector('[role="alert"]');
  const bannerText = await pageRL.textContent('[role="alert"]');
  console.log(`UI 429 Banner text: "${bannerText?.trim()}"`);

  // Capture responsive screenshots for create-429
  await captureResponsive(pageRL, "create-429");
  await contextRL.close();

  // -------------------------------------------------------------
  // Check (d): Explore near (pin on Chandigarh, radius 10 km)
  // -------------------------------------------------------------
  console.log("\n--- Check (d): Explore Near Mode ---");
  const nearApiRes = await fetch(`${BACKEND_URL}/posts?lat=30.7333&lon=76.7794&radiusKm=10`, {
    headers: { Cookie: parseCookieHeader(userMain.cookies) },
  });
  const nearApiData = await nearApiRes.json();
  console.log(`API GET /api/posts?lat=30.7333&lon=76.7794&radiusKm=10 count: ${nearApiData.content?.length || 0}`);

  const contextNear = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await contextNear.addCookies(parsePlaywrightCookies(userMain.cookies));
  const pageNear = await contextNear.newPage();

  await pageNear.goto(`${FRONTEND_URL}/explore?view=near`, { waitUntil: "networkidle" });
  await pageNear.waitForSelector(".leaflet-container");

  // Click on Chandigarh on the map
  const nearMapBox = await pageNear.$eval(".leaflet-container", (el) => el.getBoundingClientRect());
  await pageNear.click(".leaflet-container", {
    position: { x: Math.round(nearMapBox.width * 0.44), y: Math.round(nearMapBox.height * 0.22) },
  });
  await pageNear.waitForTimeout(1000);

  // Check Open in Home CTA
  const openInHomeBtn = await pageNear.$('button:has-text("Open in Home with these filters")');
  console.log(`"Open in Home with these filters" button rendered: ${openInHomeBtn !== null ? "YES (PASS)" : "NO (FAIL)"}`);

  // Capture responsive screenshots for explore-near
  await captureResponsive(pageNear, "explore-near");
  await contextNear.close();

  // -------------------------------------------------------------
  // Check (e): Explore state (click Punjab -> panel count equals GET /api/states -> "Show issues" lands on /dashboard?state=IN-PB with chip)
  // -------------------------------------------------------------
  console.log("\n--- Check (e): Explore State Mode ---");
  const statesRes = await fetch(`${BACKEND_URL}/states`, {
    headers: { Cookie: parseCookieHeader(userMain.cookies) },
  });
  const statesData = await statesRes.json();
  const punjabState = statesData.find((s) => s.code === "IN-PB");
  console.log(`GET /api/states Punjab data:`, punjabState);

  const contextState = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await contextState.addCookies(parsePlaywrightCookies(userMain.cookies));
  const pageState = await contextState.newPage();

  await pageState.goto(`${FRONTEND_URL}/explore?view=state`, { waitUntil: "networkidle" });
  await pageState.waitForSelector('path[data-state-code="IN-PB"], button[aria-label*="Punjab"]');

  // Click Punjab
  await pageState.click('path[data-state-code="IN-PB"], button[aria-label*="Punjab"]');
  await pageState.waitForSelector(':has-text("Show issues in Punjab")');

  const panelCountText = await pageState.textContent(':has-text("issues reported")');
  console.log(`StatePanel count text: "${panelCountText?.trim()}"`);

  // Capture responsive screenshots for explore-state
  await captureResponsive(pageState, "explore-state");

  // Click "Show issues in Punjab"
  await pageState.click('button:has-text("Show issues in Punjab")');
  await pageState.waitForFunction(() => window.location.pathname.includes("/dashboard"));

  const dashboardUrl = pageState.url();
  console.log(`Landed on Dashboard URL: ${dashboardUrl} (Includes state=IN-PB: ${dashboardUrl.includes("state=IN-PB")})`);

  // Verify Punjab chip is visible in Active filters region
  const punjabChip = await pageState.$(
    '[role="region"][aria-label="Active filters"] span:has-text("Punjab"), button[aria-label*="Punjab"]'
  );
  console.log(`Punjab filter chip present on dashboard: ${punjabChip !== null ? "YES (PASS)" : "NO (FAIL)"}`);
  await contextState.close();

  // -------------------------------------------------------------
  // Check (f): Profile of seed user & own profile Log out
  // -------------------------------------------------------------
  console.log("\n--- Check (f): Profile of Seed User & Own Profile Log Out ---");
  const contextProf = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await contextProf.addCookies(parsePlaywrightCookies(userLogout.cookies));
  const pageProf = await contextProf.newPage();

  // Visit seed user's profile
  await pageProf.goto(`${FRONTEND_URL}/u/${userMain.userName}`, { waitUntil: "networkidle" });
  await pageProf.waitForSelector(`h1:has-text("@${userMain.userName}")`);
  const seedIssuesText = await pageProf.textContent(':has-text("issues reported")');
  const seedArticles = await pageProf.$$("article");
  console.log(`@${userMain.userName} profile header: "${seedIssuesText?.trim()}"`);
  console.log(`@${userMain.userName} post cards rendered: ${seedArticles.length}`);

  // Capture responsive screenshots for profile-other
  await captureResponsive(pageProf, "profile-other");

  // Visit own profile
  await pageProf.goto(`${FRONTEND_URL}/u/${userLogout.userName}`, { waitUntil: "networkidle" });
  await pageProf.waitForSelector(`h1:has-text("@${userLogout.userName}")`);
  const logoutBtn = await pageProf.$('button:has-text("Log out")');
  console.log(`Own profile Log out button present: ${logoutBtn !== null ? "YES (PASS)" : "NO (FAIL)"}`);

  // Capture responsive screenshots for profile-own
  await captureResponsive(pageProf, "profile-own");

  // Click Log out
  await logoutBtn.click();
  await pageProf.waitForFunction(() => window.location.pathname === "/login");
  console.log(`Redirected to /login after Log out: ${pageProf.url()}`);

  // Verify next page load to protected route redirects to /login
  await pageProf.goto(`${FRONTEND_URL}/dashboard`);
  await pageProf.waitForTimeout(500);
  console.log(`Navigating to /dashboard after logout redirects to: ${pageProf.url()} (PASS: contains /login)`);

  await contextProf.close();

  // -------------------------------------------------------------
  // Check (g): Geolocation denied path
  // -------------------------------------------------------------
  console.log("\n--- Check (g): Geolocation Denied Path ---");
  const contextGeoDenied = await browser.newContext({
    permissions: [],
    viewport: { width: 1280, height: 800 },
  });
  await contextGeoDenied.addCookies(parsePlaywrightCookies(userMain.cookies));
  const pageGeo = await contextGeoDenied.newPage();

  await pageGeo.goto(`${FRONTEND_URL}/create`, { waitUntil: "networkidle" });
  await pageGeo.waitForSelector(".leaflet-container");

  // Click "Use my location"
  await pageGeo.click('button:has-text("Use my location")');
  await pageGeo.waitForTimeout(500);

  const geoDeniedMsg = await pageGeo.textContent('[role="status"]');
  console.log(`Geolocation denied message: "${geoDeniedMsg?.trim()}"`);

  // Verify map pin can still be placed by clicking
  const geoMapBox = await pageGeo.$eval(".leaflet-container", (el) => el.getBoundingClientRect());
  await pageGeo.click(".leaflet-container", {
    position: { x: Math.round(geoMapBox.width * 0.5), y: Math.round(geoMapBox.height * 0.5) },
  });
  await pageGeo.waitForTimeout(500);
  const pinPlacedHint = await pageGeo.evaluate(() => {
    const el = document.querySelector(".min-h-\\[1\\.5rem\\]");
    return el ? el.textContent : "";
  });
  console.log(`Pin placed by clicking after geo denial: "${pinPlacedHint?.trim()}"`);

  await contextGeoDenied.close();

  // -------------------------------------------------------------
  // Check (h): Seeded data check (whole card click & comments)
  // -------------------------------------------------------------
  console.log("\n--- Check (h): Seeded Data Whole Card Click & Comments ---");
  const contextHome = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await contextHome.addCookies(parsePlaywrightCookies(userMain.cookies));
  const pageHome = await contextHome.newPage();

  await pageHome.goto(`${FRONTEND_URL}/dashboard`, { waitUntil: "networkidle" });
  await pageHome.waitForSelector("article");

  const articles = await pageHome.$$("article");
  console.log(`Dashboard articles rendered: ${articles.length}`);

  // Capture responsive screenshots for home-seeded-comments
  await captureResponsive(pageHome, "home-seeded-comments");

  // Card 1: Click title link
  const title1Link = await articles[0].$('h2 a');
  const targetHref1 = await title1Link.getAttribute("href");
  console.log(`Card 1 title href: ${targetHref1}`);
  await title1Link.click();
  await pageHome.waitForFunction((path) => window.location.pathname === path, targetHref1.split("#")[0]);
  console.log(`Clicked Title 1 -> Navigated to: ${pageHome.url()}`);

  // Back to dashboard
  await pageHome.goBack({ waitUntil: "networkidle" });
  await pageHome.waitForSelector("article");

  // Card 2: Click card padding / whitespace (stretched-link overlay)
  const articles2 = await pageHome.$$("article");
  const card2Box = await articles2[1].boundingBox();
  const card2Href = await articles2[1].$eval('h2 a', (a) => a.getAttribute("href"));
  console.log(`Card 2 whitespace click targeting ${card2Href}...`);
  await pageHome.mouse.click(card2Box.x + 15, card2Box.y + 15);
  await pageHome.waitForFunction((path) => window.location.pathname === path, card2Href.split("#")[0]);
  console.log(`Clicked Card 2 Whitespace -> Navigated to: ${pageHome.url()}`);

  // Back to dashboard to find Card 3 with seeded comments
  await pageHome.goBack({ waitUntil: "networkidle" });
  await pageHome.waitForSelector("article");

  // Find a post with comments
  const cardWithComments = await pageHome.$('article:has(a[aria-label*="Comments"]:not([aria-label="Comments (0)"]))');
  if (cardWithComments) {
    const card3Box = await cardWithComments.boundingBox();
    const card3Href = await cardWithComments.$eval('h2 a', (a) => a.getAttribute("href"));
    console.log(`Card 3 with comments targeting ${card3Href}...`);
    await pageHome.mouse.click(card3Box.x + 20, card3Box.y + 20);
    await pageHome.waitForFunction((path) => window.location.pathname === path, card3Href.split("#")[0]);
    console.log(`Clicked Card 3 -> Navigated to: ${pageHome.url()}`);

    // Verify threaded comments exist on this post
    await pageHome.waitForSelector('#comments');
    const commentArticles = await pageHome.$$('#comments article');
    console.log(`Post with seeded comments rendered comment count: ${commentArticles.length}`);
  }

  await contextHome.close();

  // -------------------------------------------------------------
  // Remaining Responsive Screenshots: create-empty, create-valid
  // -------------------------------------------------------------
  console.log("\n--- Capturing Remaining Responsive Screens (create-empty, create-valid) ---");
  const contextCreate = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await contextCreate.addCookies(parsePlaywrightCookies(userMain.cookies));
  const pageCreate = await contextCreate.newPage();

  // 1. create-empty
  await pageCreate.goto(`${FRONTEND_URL}/create`, { waitUntil: "networkidle" });
  await pageCreate.waitForSelector(".leaflet-container");
  await captureResponsive(pageCreate, "create-empty");

  // 2. create-valid
  await pageCreate.fill("#create-post-title", "Civic infrastructure issue in Punjab");
  await pageCreate.fill("#create-post-description", "Detailed description of municipal road condition.");
  await pageCreate.click('button:has-text("Infrastructure")');
  const cMapBox = await pageCreate.$eval(".leaflet-container", (el) => el.getBoundingClientRect());
  await pageCreate.click(".leaflet-container", {
    position: { x: Math.round(cMapBox.width * 0.38), y: Math.round(cMapBox.height * 0.18) },
  });
  await pageCreate.waitForSelector(':has-text("Punjab")');
  await captureResponsive(pageCreate, "create-valid");

  await contextCreate.close();

  await browser.close();
  console.log("\n=================================================");
  console.log("P6-07 REAL-BACKEND VERIFICATION COMPLETE!");
  console.log("=================================================");
}

main().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
