import fs from "fs";
import path from "path";
import { spawn } from "child_process";
import playwrightPkg from "../frontend/node_modules/@playwright/test/index.js";
const { chromium } = playwrightPkg;

const PORT = 3001;
const BASE_URL = `http://localhost:${PORT}`;
const DOCS_DIR = path.resolve("docs/ui/p7b");

if (!fs.existsSync(DOCS_DIR)) {
  fs.mkdirSync(DOCS_DIR, { recursive: true });
}

// 1. Load Seed Data
const seedState = fs.existsSync("tools/.seed-state.json")
  ? JSON.parse(fs.readFileSync("tools/.seed-state.json", "utf-8"))
  : { users: [{ userName: "seed_user_01" }], posts: [] };

const sampleUser = seedState.users[0]?.userName || "seed_user_01";

const mockPosts = (seedState.posts && seedState.posts.length > 0
  ? seedState.posts
  : Array.from({ length: 20 }, (_, i) => ({
      id: `mock-post-${i + 1}`,
      title: `Sample civic issue report #${i + 1}`,
      state: "IN-PB",
      authorName: sampleUser,
    }))
).map((p, idx) => ({
  id: p.id || `post-${idx}`,
  title: p.title || "Civic hazard in residential area",
  description:
    "Persistent municipal infrastructure failure causing severe disruption to local transport, public safety hazard and water logging during peak hours.",
  latitude: 30.9047,
  longitude: 75.8667,
  state: p.state || "IN-PB",
  stateName: p.state === "IN-DL" ? "Delhi" : "Punjab",
  categories: ["INFRASTRUCTURE", "WATER_SUPPLY"],
  likes: 12 - (idx % 8),
  commentCount: (idx % 5) + 1,
  likedByMe: idx % 3 === 0,
  authorName: p.authorName || sampleUser,
  userName: p.authorName || sampleUser,
  createdAt: new Date(Date.now() - idx * 3600000 * 4).toISOString(),
}));

const samplePostId = mockPosts[0].id;

const mockStates = [
  { code: "IN-PB", name: "Punjab", postCount: 28 },
  { code: "IN-DL", name: "Delhi", postCount: 22 },
  { code: "IN-MH", name: "Maharashtra", postCount: 19 },
  { code: "IN-KA", name: "Karnataka", postCount: 15 },
  { code: "IN-TN", name: "Tamil Nadu", postCount: 12 },
  { code: "IN-UP", name: "Uttar Pradesh", postCount: 9 },
  { code: "IN-HR", name: "Haryana", postCount: 7 },
  { code: "IN-WB", name: "West Bengal", postCount: 6 },
];

async function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status < 500) return true;
    } catch {
      // wait
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Server at ${url} did not start within ${timeoutMs}ms`);
}

async function setupApiMocks(context) {
  await context.route("**/api/**", async (route) => {
    const req = route.request();
    const url = req.url();
    const method = req.method();

    if (url.includes("/api/auth/me")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: "usr-01",
          userName: sampleUser,
          role: "USER",
          createdAt: "2026-09-01T00:00:00Z",
        }),
      });
    }

    if (url.includes("/api/states")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(mockStates),
      });
    }

    if (url.includes("/api/users/")) {
      const uName = url.split("/api/users/")[1]?.split("?")[0] || sampleUser;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: "usr-01",
          userName: uName,
          createdAt: "2026-09-01T00:00:00Z",
          postCount: mockPosts.filter((p) => p.authorName === uName).length || 8,
        }),
      });
    }

    if (url.includes(`/api/posts/${samplePostId}/comments`) || url.includes("/comments")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          content: [
            {
              id: "comment-1",
              postId: samplePostId,
              authorName: "seed_user_02",
              content: "This has been reported multiple times to the municipal corporation.",
              replyCount: 1,
              createdAt: new Date(Date.now() - 3600000).toISOString(),
            },
            {
              id: "comment-2",
              postId: samplePostId,
              authorName: sampleUser,
              content: "Thanks for highlighting, adding more photographic evidence soon.",
              replyCount: 0,
              createdAt: new Date(Date.now() - 1800000).toISOString(),
            },
          ],
          totalElements: 2,
          totalPages: 1,
          size: 10,
          number: 0,
          last: true,
          first: true,
        }),
      });
    }

    if (url.match(/\/api\/posts\/[0-9a-fA-F-]+$/)) {
      const pid = url.split("/api/posts/")[1]?.split("?")[0];
      const found = mockPosts.find((p) => p.id === pid) || mockPosts[0];
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(found),
      });
    }

    if (url.includes("/api/posts")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          content: mockPosts.slice(0, 20),
          totalElements: mockPosts.length,
          totalPages: Math.ceil(mockPosts.length / 20),
          size: 20,
          number: 0,
          last: false,
          first: true,
        }),
      });
    }

    return route.fulfill({ status: 200, json: {} });
  });
}

async function main() {
  console.log("=== P7B-00 Baseline Measurement and Before Screenshots ===");
  console.log(`Starting Next.js server on port ${PORT}...`);

  const nextBin = path.resolve("frontend/node_modules/next/dist/bin/next");
  const serverProcess = spawn("node", [nextBin, "start", "frontend", "-p", String(PORT)], {
    stdio: "inherit",
    shell: false,
  });

  const cleanupServer = () => {
    try {
      serverProcess.kill("SIGKILL");
    } catch {}
  };
  process.on("exit", cleanupServer);
  process.on("SIGINT", () => {
    cleanupServer();
    process.exit(1);
  });

  await waitForServer(`${BASE_URL}/dashboard`);
  console.log(`Next.js server ready at ${BASE_URL}`);

  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext();

  await context.addCookies([
    {
      name: "access_token",
      value: "mock_access_token_for_playwright",
      domain: "localhost",
      path: "/",
    },
    {
      name: "refresh_token",
      value: "mock_refresh_token_for_playwright",
      domain: "localhost",
      path: "/",
    },
  ]);

  await setupApiMocks(context);

  const page = await context.newPage();
  console.log("Navigating to /dashboard...");
  await page.goto(`${BASE_URL}/dashboard`, { waitUntil: "networkidle" });
  await page.waitForSelector("article", { state: "attached", timeout: 15000 });
  await page.waitForTimeout(1000);

  // Measure getBoundingClientRect across viewports
  const MEASURE_VIEWPORTS = [1280, 1366, 1536, 1920, 2560];
  const measurements = [];

  console.log("\n--- BASELINE MEASUREMENTS (BEFORE P7B) ---");
  for (const width of MEASURE_VIEWPORTS) {
    const height = width >= 1920 ? 1080 : 800;
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(500);

    const data = await page.evaluate(() => {
      // 1. Shell container group
      const group =
        document.querySelector("div.flex-1.w-full.max-w-\\[90rem\\].mx-auto") ||
        document.querySelector("main")?.parentElement;
      const groupRect = group ? group.getBoundingClientRect() : { left: 0, right: window.innerWidth, width: window.innerWidth };
      const leftFreeSpace = groupRect.left;
      const rightFreeSpace = window.innerWidth - groupRect.right;

      // 2. Left Rail
      const leftRail = document.querySelector('nav[aria-label="Main Navigation"]');
      const leftRailRect = leftRail ? leftRail.getBoundingClientRect() : { x: 0, width: 0 };

      // 3. Right Rail
      const rightRail =
        document.querySelector('aside[aria-label="Explore and categories"]') ||
        document.querySelector("aside.hidden.xl\\:block");
      const rightRailRect = rightRail ? rightRail.getBoundingClientRect() : { x: 0, right: 0, width: 0 };
      const rightEdgeVsInnerWidth = window.innerWidth - rightRailRect.right;

      // 4. Centre Area / Main
      const main = document.querySelector("main");
      const mainRect = main ? main.getBoundingClientRect() : { x: 0, width: 0 };

      // 5. Sticky Header
      const header = document.querySelector("div.sticky.top-14") || document.querySelector("div.sticky");
      const headerRect = header ? header.getBoundingClientRect() : { x: 0, width: 0 };

      // 6. Card container / feed list
      const firstArticle = document.querySelector("article");
      const cardContainer = firstArticle?.parentElement;
      const cardContainerRect = cardContainer ? cardContainer.getBoundingClientRect() : { x: 0, width: 0 };

      // 7. One Card
      const cardRect = firstArticle ? firstArticle.getBoundingClientRect() : { x: 0, width: 0 };
      const cardComputed = firstArticle ? window.getComputedStyle(firstArticle) : null;

      return {
        viewportWidth: window.innerWidth,
        leftRailX: leftRailRect.x,
        leftRailWidth: leftRailRect.width,
        rightRailRightEdgeVsInnerWidth: rightEdgeVsInnerWidth,
        rightRailWidth: rightRailRect.width,
        centreAreaX: mainRect.x,
        centreAreaWidth: mainRect.width,
        headerX: headerRect.x,
        headerWidth: headerRect.width,
        cardContainerX: cardContainerRect.x,
        cardContainerWidth: cardContainerRect.width,
        cardX: cardRect.x,
        cardWidth: cardRect.width,
        cardBorderRadius: cardComputed ? cardComputed.borderRadius : "0px",
        cardBoxShadow: cardComputed ? cardComputed.boxShadow : "none",
        freeSpaceLeft: leftFreeSpace,
        freeSpaceRight: rightFreeSpace,
      };
    });

    measurements.push(data);
    console.log(
      `Viewport ${width}px | LeftRail: x=${data.leftRailX.toFixed(1)}, w=${data.leftRailWidth.toFixed(1)} | RightRail gap=${data.rightRailRightEdgeVsInnerWidth.toFixed(1)} | Centre: x=${data.centreAreaX.toFixed(1)}, w=${data.centreAreaWidth.toFixed(1)} | Header: w=${data.headerWidth.toFixed(1)} | Container: w=${data.cardContainerWidth.toFixed(1)} | Card: w=${data.cardWidth.toFixed(1)} (r=${data.cardBorderRadius}) | Shell Margin: L=${data.freeSpaceLeft.toFixed(1)}, R=${data.freeSpaceRight.toFixed(1)}`
    );
  }

  // Save measurement data to json for later comparison
  fs.writeFileSync("docs/ui/p7b/measurements-before.json", JSON.stringify(measurements, null, 2));

  // Capture Before Screenshots
  const SCREENSHOT_VIEWPORTS = [
    { name: "375", width: 375, height: 812 },
    { name: "768", width: 768, height: 1024 },
    { name: "1280", width: 1280, height: 800 },
    { name: "1366", width: 1366, height: 800 },
    { name: "1536", width: 1536, height: 900 },
    { name: "1920", width: 1920, height: 1080 },
    { name: "2560", width: 2560, height: 1440 },
  ];

  console.log("\n--- CAPTURING BEFORE SCREENSHOTS ---");

  // 1. Home at all viewports
  for (const vp of SCREENSHOT_VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.waitForTimeout(400);
    const dest = path.join(DOCS_DIR, `before-home-${vp.name}.png`);
    await page.screenshot({ path: dest });
    console.log(`Saved ${dest}`);
  }

  // Helper for other pages
  async function capturePage(urlPath, baseName, viewports, readySelector) {
    await page.goto(`${BASE_URL}${urlPath}`, { waitUntil: "networkidle" });
    if (readySelector) {
      try {
        await page.waitForSelector(readySelector, { state: "attached", timeout: 8000 });
      } catch {}
    }
    await page.waitForTimeout(500);

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(400);
      const dest = path.join(DOCS_DIR, `${baseName}-${vp.name}.png`);
      await page.screenshot({ path: dest });
      console.log(`Saved ${dest}`);
    }
  }

  const DESKTOP_VPS = [
    { name: "1280", width: 1280, height: 800 },
    { name: "1920", width: 1920, height: 1080 },
  ];

  // 2. Explore Near
  console.log("\nCapturing Explore Near...");
  await capturePage("/explore?view=near", "before-explore-near", DESKTOP_VPS, ".leaflet-container, button");

  // 3. Profile
  console.log("\nCapturing Profile...");
  await capturePage(`/u/${sampleUser}`, "before-profile", DESKTOP_VPS, "h1");

  // 4. Post Detail
  console.log("\nCapturing Post Detail...");
  await capturePage(`/post/${samplePostId}`, "before-post-detail", DESKTOP_VPS, "article, h1");

  await browser.close();
  cleanupServer();
  console.log("\nP7B-00 Baseline measurement and before screenshots complete!");
}

main().catch((err) => {
  console.error("Error during P7B-00 execution:", err);
  process.exit(1);
});
