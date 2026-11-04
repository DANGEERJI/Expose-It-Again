import fs from "fs";
import playwrightPkg from "../frontend/node_modules/@playwright/test/index.js";
const { chromium } = playwrightPkg;

const BACKEND_URL = "http://localhost:8080/api";
const FRONTEND_URL = "http://localhost:3000";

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
  { name: "1280", width: 1280, height: 800 },
  { name: "1536", width: 1536, height: 900 },
  { name: "1920", width: 1920, height: 1080 },
];

async function run() {
  console.log("=== P7-06 Playwright Layout Assertions ===");
  const seedState = JSON.parse(fs.readFileSync("tools/.seed-state.json", "utf-8"));
  const user = await loginUser(seedState.users[0]);
  console.log(`Logged in as ${user.userName}`);

  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext();
  await context.addCookies(parsePlaywrightCookies(user.cookies));

  const page = await context.newPage();
  await page.goto(`${FRONTEND_URL}/dashboard`, { waitUntil: "networkidle" });
  await page.waitForSelector("article", { state: "attached", timeout: 15000 });
  await page.waitForTimeout(1000);

  let allPassed = true;

  for (const vp of VIEWPORTS) {
    console.log(`\nTesting viewport: ${vp.name}px (${vp.width}x${vp.height})...`);
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.waitForTimeout(500);

    const layoutData = await page.evaluate(() => {
      // 1. Centred group container
      const group = document.querySelector('div.flex-1.w-full.max-w-\\[90rem\\].mx-auto') ||
                    document.querySelector('main')?.parentElement;
      const groupRect = group ? group.getBoundingClientRect() : null;
      const leftFreeSpace = groupRect ? groupRect.left : 0;
      const rightFreeSpace = groupRect ? window.innerWidth - groupRect.right : 0;
      const spaceDiff = Math.abs(leftFreeSpace - rightFreeSpace);

      // 2. Feed column
      const feedCol = document.querySelector('main');
      const feedRect = feedCol ? feedCol.getBoundingClientRect() : null;
      const feedWidth = feedRect ? feedRect.width : 0;

      // 3. Rails
      const leftRail = document.querySelector('nav[aria-label="Main Navigation"]');
      const rightRail = document.querySelector('aside[aria-label="Explore and categories"]') ||
                        document.querySelector('aside.hidden.xl\\:block');
      const leftRailVisible = leftRail ? window.getComputedStyle(leftRail).display !== "none" : false;
      const rightRailVisible = rightRail ? window.getComputedStyle(rightRail).display !== "none" : false;

      // 4. Horizontal scroll
      const hasHorizontalScroll = document.documentElement.scrollWidth > window.innerWidth;

      // 5. Sticky header solid alpha
      const header = document.querySelector('div.sticky.top-14') ||
                     document.querySelector('div.sticky');
      let headerAlpha = 1;
      let headerBg = "";
      if (header) {
        headerBg = window.getComputedStyle(header).backgroundColor;
        const rgbaMatch = headerBg.match(/rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*(?:,\s*([\d.]+)\s*)?\)/);
        if (rgbaMatch && rgbaMatch[1] !== undefined) {
          headerAlpha = parseFloat(rgbaMatch[1]);
        }
      }

      // 6. Rows border-bottom and zero box-shadow
      const firstRow = document.querySelector('article');
      let rowBoxShadow = "none";
      let rowBorderBottom = "";
      if (firstRow) {
        const rowStyle = window.getComputedStyle(firstRow);
        rowBoxShadow = rowStyle.boxShadow;
        rowBorderBottom = rowStyle.borderBottomWidth;
      }

      return {
        feedWidth,
        spaceDiff,
        leftFreeSpace,
        rightFreeSpace,
        leftRailVisible,
        rightRailVisible,
        hasHorizontalScroll,
        headerAlpha,
        headerBg,
        rowBoxShadow,
        rowBorderBottom,
      };
    });

    console.log(`  Feed Column Width: ${layoutData.feedWidth.toFixed(1)}px (Expected: 576px - 736px [36rem - 46rem])`);
    const feedWidthValid = layoutData.feedWidth >= 570 && layoutData.feedWidth <= 740;
    if (!feedWidthValid) {
      console.error(`  FAIL: Feed width out of range!`);
      allPassed = false;
    } else {
      console.log(`  PASS: Feed width in fluid clamp range.`);
    }

    console.log(`  Centred Group space: Left=${layoutData.leftFreeSpace.toFixed(1)}px, Right=${layoutData.rightFreeSpace.toFixed(1)}px, Diff=${layoutData.spaceDiff.toFixed(1)}px (Expected <= 2px)`);
    if (layoutData.spaceDiff > 2) {
      console.error(`  FAIL: Group not centred! Diff > 2px`);
      allPassed = false;
    } else {
      console.log(`  PASS: Centred group symmetric.`);
    }

    console.log(`  Rails visible: Left=${layoutData.leftRailVisible}, Right=${layoutData.rightRailVisible} (Expected: both true at >= 1280px)`);
    if (!layoutData.leftRailVisible || !layoutData.rightRailVisible) {
      console.error(`  FAIL: Rails not visible at xl!`);
      allPassed = false;
    } else {
      console.log(`  PASS: Both rails visible.`);
    }

    console.log(`  Horizontal Scroll: ${layoutData.hasHorizontalScroll} (Expected: false)`);
    if (layoutData.hasHorizontalScroll) {
      console.error(`  FAIL: Page has horizontal scrollbar!`);
      allPassed = false;
    } else {
      console.log(`  PASS: No horizontal scroll.`);
    }

    console.log(`  Sticky Header Alpha: ${layoutData.headerAlpha} (${layoutData.headerBg}) (Expected: 1.0)`);
    if (layoutData.headerAlpha < 0.99) {
      console.error(`  FAIL: Header background not solid!`);
      allPassed = false;
    } else {
      console.log(`  PASS: Header is solid.`);
    }

    console.log(`  Row Shadow: "${layoutData.rowBoxShadow}", Border Bottom: ${layoutData.rowBorderBottom}`);
    if (layoutData.rowBoxShadow !== "none") {
      console.error(`  FAIL: Row has box-shadow!`);
      allPassed = false;
    } else {
      console.log(`  PASS: Row has zero box-shadow.`);
    }
  }

  await browser.close();

  if (!allPassed) {
    console.error("\nP7-06 Layout assertions failed!");
    process.exit(1);
  } else {
    console.log("\nALL P7-06 Playwright layout assertions PASSED!");
  }
}

run().catch((err) => {
  console.error("Error executing layout assertions:", err);
  process.exit(1);
});
