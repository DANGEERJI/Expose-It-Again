import fs from "fs";
import path from "path";
import { spawn } from "child_process";
import playwrightPkg from "../frontend/node_modules/@playwright/test/index.js";
const { chromium } = playwrightPkg;

const PORT = 3001;
const BASE_URL = `http://localhost:${PORT}`;

// Load Seed Data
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
    } catch {}
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Server at ${url} did not start within ${timeoutMs}ms`);
}

async function setupApiMocks(context) {
  await context.route("**/api/**", async (route) => {
    const url = route.request().url();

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

const VIEWPORTS = [1280, 1366, 1536, 1920, 2560];

async function run() {
  console.log("=== P7B-05 Playwright Layout Assertions ===");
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
  console.log(`Server ready at ${BASE_URL}`);

  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext();

  await context.addCookies([
    {
      name: "access_token",
      value: "mock_token",
      domain: "localhost",
      path: "/",
    },
    {
      name: "refresh_token",
      value: "mock_token",
      domain: "localhost",
      path: "/",
    },
  ]);

  await setupApiMocks(context);

  const page = await context.newPage();
  await page.goto(`${BASE_URL}/dashboard`, { waitUntil: "networkidle" });
  await page.waitForSelector("article", { state: "attached", timeout: 15000 });
  await page.waitForTimeout(1000);

  let allPassed = true;

  for (const width of VIEWPORTS) {
    const height = width >= 1920 ? 1080 : 800;
    console.log(`\nTesting viewport: ${width}px (${width}x${height})...`);
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(400);

    const assertions = await page.evaluate(async () => {
      const results = [];

      // 1. Left Rail (pinned to left edge)
      const leftRail = document.querySelector('nav[aria-label="Main Navigation"]');
      const leftRailRect = leftRail ? leftRail.getBoundingClientRect() : null;
      const leftRailLeft = leftRailRect ? leftRailRect.left : -999;
      const leftRailPinned = Math.abs(leftRailLeft) <= 1;
      results.push({
        name: "Left rail pinned to left edge (left: 0 ± 1px)",
        actual: `${leftRailLeft.toFixed(1)}px`,
        pass: leftRailPinned,
      });

      // 2. Right Rail (pinned to right edge)
      const rightRail =
        document.querySelector('aside[aria-label="Explore and categories"]') ||
        document.querySelector("aside.hidden.xl\\:block");
      const rightRailRect = rightRail ? rightRail.getBoundingClientRect() : null;
      const rightRailRightGap = rightRailRect ? window.innerWidth - rightRailRect.right : -999;
      const rightRailPinned = Math.abs(rightRailRightGap) <= 1;
      results.push({
        name: "Right rail pinned to right edge (innerWidth - right: 0 ± 1px)",
        actual: `${rightRailRightGap.toFixed(1)}px`,
        pass: rightRailPinned,
      });

      // 3. Centre Area (fills space between rails)
      const main = document.querySelector("main");
      const mainRect = main ? main.getBoundingClientRect() : null;
      const railsWidth = (leftRailRect?.width || 0) + (rightRailRect?.width || 0);
      const expectedCenterWidth = window.innerWidth - railsWidth;
      const centerWidthDiff = Math.abs((mainRect?.width || 0) - expectedCenterWidth);
      const centerFills = centerWidthDiff <= 2;
      results.push({
        name: "Centre area width = viewport - rails (diff <= 2px)",
        actual: `Center=${mainRect?.width.toFixed(1)}px, Expected=${expectedCenterWidth.toFixed(1)}px (diff=${centerWidthDiff.toFixed(1)}px)`,
        pass: centerFills,
      });

      // 4. Card Container <= 56rem (896px) and centered in centre area (diff <= 2px)
      const cardContainer = document.querySelector("main .max-w-\\[min\\(100\\%\\,clamp\\(34rem\\,46vw\\,56rem\\)\\)\\]");
      const containerRect = cardContainer ? cardContainer.getBoundingClientRect() : null;
      const containerWidth = containerRect ? containerRect.width : 0;
      const containerWithinLimit = containerWidth <= 896 + 2; // 56rem * 16 = 896px

      const mainLeft = mainRect ? mainRect.left : 0;
      const mainRight = mainRect ? mainRect.right : window.innerWidth;
      const containerLeftFree = containerRect ? containerRect.left - mainLeft : 0;
      const containerRightFree = containerRect ? mainRight - containerRect.right : 0;
      const containerCenteredDiff = Math.abs(containerLeftFree - containerRightFree);
      const containerCentered = containerCenteredDiff <= 2;

      results.push({
        name: "Card container <= 56rem (896px)",
        actual: `${containerWidth.toFixed(1)}px`,
        pass: containerWithinLimit,
      });

      results.push({
        name: "Card container centred in centre area (left/right free space diff <= 2px)",
        actual: `Left=${containerLeftFree.toFixed(1)}px, Right=${containerRightFree.toFixed(1)}px, Diff=${containerCenteredDiff.toFixed(1)}px`,
        pass: containerCentered,
      });

      // 5. Card side gutters >= 12px
      const firstArticle = document.querySelector("article");
      const articleRect = firstArticle ? firstArticle.getBoundingClientRect() : null;
      const sideGutterLeft = articleRect && containerRect ? articleRect.left - containerRect.left : 0;
      const sideGutterRight = articleRect && containerRect ? containerRect.right - articleRect.right : 0;
      // In our v4 container, px-3 sm:px-6 gives padding >= 12px
      const computedContainerStyle = cardContainer ? window.getComputedStyle(cardContainer) : null;
      const paddingLeft = parseFloat(computedContainerStyle?.paddingLeft || "0");
      const paddingRight = parseFloat(computedContainerStyle?.paddingRight || "0");
      const guttersPass = paddingLeft >= 12 && paddingRight >= 12;

      results.push({
        name: "Card side gutters >= 12px",
        actual: `PaddingLeft=${paddingLeft}px, PaddingRight=${paddingRight}px`,
        pass: guttersPass,
      });

      // 6. Vertical gap between consecutive cards >= 12px
      const articles = document.querySelectorAll("article");
      let verticalGapPass = false;
      let actualGap = 0;
      if (articles.length >= 2) {
        const rect0 = articles[0].getBoundingClientRect();
        const rect1 = articles[1].getBoundingClientRect();
        actualGap = rect1.top - rect0.bottom;
        verticalGapPass = actualGap >= 12; // 0.75rem = 12px
      }
      results.push({
        name: "Vertical gap between consecutive cards >= 12px",
        actual: `${actualGap.toFixed(1)}px`,
        pass: verticalGapPass,
      });

      // 7. Card border-radius >= 12px
      const cardComputed = firstArticle ? window.getComputedStyle(firstArticle) : null;
      const cardRadius = parseFloat(cardComputed?.borderRadius || "0");
      results.push({
        name: "Card border-radius >= 12px",
        actual: `${cardRadius}px`,
        pass: cardRadius >= 12,
      });

      // 8. Box-shadow: none
      const cardShadow = cardComputed?.boxShadow || "none";
      const shadowPass =
        cardShadow === "none" ||
        cardShadow === "" ||
        cardShadow.includes("0px 0px 0px 0px") ||
        /^(\s*rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\s*\)\s*0px\s*0px\s*0px\s*0px\s*,?)+$/.test(cardShadow);
      results.push({
        name: "Card box-shadow: none",
        actual: shadowPass ? "none" : cardShadow,
        pass: shadowPass,
      });

      // 9. Sticky Header background alpha = 1
      const header = document.querySelector("div.sticky.top-14") || document.querySelector("div.sticky");
      let headerAlpha = 0;
      let headerBg = "";
      if (header) {
        headerBg = window.getComputedStyle(header).backgroundColor;
        const rgbaMatch = headerBg.match(/rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*(?:,\s*([\d.]+)\s*)?\)/);
        if (rgbaMatch) {
          headerAlpha = rgbaMatch[1] !== undefined ? parseFloat(rgbaMatch[1]) : 1;
        }
      }
      results.push({
        name: "Header background alpha = 1 (SOLID)",
        actual: `${headerBg} (alpha=${headerAlpha})`,
        pass: headerAlpha === 1,
      });

      // 10. No horizontal scroll
      const hasHorizontalScroll = document.documentElement.scrollWidth > window.innerWidth;
      results.push({
        name: "No horizontal scroll (scrollWidth <= innerWidth)",
        actual: `scrollWidth=${document.documentElement.scrollWidth}, innerWidth=${window.innerWidth}`,
        pass: !hasHorizontalScroll,
      });

      return results;
    });

    for (const r of assertions) {
      console.log(`  ${r.pass ? "PASS" : "FAIL"}: ${r.name} -> ${r.actual}`);
      if (!r.pass) allPassed = false;
    }

    // 11. Hover test: hovering card changes background-color and border-color
    await page.mouse.move(0, 0);
    await page.waitForTimeout(300);

    const firstArticleLocator = page.locator("article").first();
    const beforeHover = await firstArticleLocator.evaluate((el) => {
      const cs = window.getComputedStyle(el);
      return { bg: cs.backgroundColor, border: cs.borderColor };
    });

    await firstArticleLocator.hover();
    await page.waitForTimeout(300);

    const afterHover = await firstArticleLocator.evaluate((el) => {
      const cs = window.getComputedStyle(el);
      return { bg: cs.backgroundColor, border: cs.borderColor };
    });

    const bgChanged = beforeHover.bg !== afterHover.bg;
    const borderChanged = beforeHover.border !== afterHover.border;
    const hoverPass = bgChanged && borderChanged;

    console.log(
      `  ${hoverPass ? "PASS" : "FAIL"}: Hovering card changes background-color and border-color -> Before: bg=${beforeHover.bg}, border=${beforeHover.border} | After: bg=${afterHover.bg}, border=${afterHover.border}`
    );
    if (!hoverPass) allPassed = false;

    // Reset mouse to 0,0 after hover test
    await page.mouse.move(0, 0);
    await page.waitForTimeout(200);
  }

  await browser.close();
  cleanupServer();

  if (allPassed) {
    console.log("\nALL P7B-05 PLAYWRIGHT LAYOUT ASSERTIONS PASSED!");
  } else {
    console.error("\nSOME P7B-05 PLAYWRIGHT LAYOUT ASSERTIONS FAILED!");
    process.exit(1);
  }
}

run().catch((err) => {
  console.error("Error during P7B-05 execution:", err);
  process.exit(1);
});
