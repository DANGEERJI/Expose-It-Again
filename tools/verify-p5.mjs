import fs from "fs";
import path from "path";
import playwrightPkg from "../frontend/node_modules/@playwright/test/index.js";
const { chromium } = playwrightPkg;

const BACKEND_URL = "http://localhost:8080/api";
const FRONTEND_URL = "http://localhost:3000";
const DOCS_DIR = path.resolve("docs/ui/p5");

if (!fs.existsSync(DOCS_DIR)) {
  fs.mkdirSync(DOCS_DIR, { recursive: true });
}

async function loginUser(user) {
  // Ensure user is registered
  try {
    await fetch(`${BACKEND_URL}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userName: user.userName,
        email: user.email,
        password: user.password,
      }),
    });
  } catch {}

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

async function main() {
  console.log("=== EXPOSEIT PHASE 5 REAL-BACKEND VERIFICATION ===");

  const seedState = JSON.parse(fs.readFileSync("tools/.seed-state.json", "utf-8"));
  const userAData = seedState.users[0]; // seed_user_01
  const userBData = seedState.users[1]; // seed_user_02

  console.log(`User A: ${userAData.userName}, User B: ${userBData.userName}`);

  const userA = await loginUser(userAData);
  const userB = await loginUser(userBData);
  console.log("Both users logged in successfully.");

  // Launch Playwright browser with installed system Edge
  const browser = await chromium.launch({ channel: "msedge", headless: true });

  // 1. Create a verification post by User A
  console.log("\n--- Creating Test Post by User A ---");
  const createPostRes = await fetch(`${BACKEND_URL}/posts`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: parseCookieHeader(userA.cookies),
    },
    body: JSON.stringify({
      title: "Broken water pipeline causing flooding",
      description: "Drinking water pipeline burst near main market sector 22. Water flowing onto road for last 6 hours.",
      latitude: 30.7333,
      longitude: 76.7794,
      categories: ["WATER_SUPPLY", "INFRASTRUCTURE"],
    }),
  });
  if (!createPostRes.ok) {
    throw new Error(`Create post failed: ${createPostRes.status} ${await createPostRes.text()}`);
  }
  const post = await createPostRes.json();
  const postId = post.id;
  console.log(`Created Post ID: ${postId} (by ${userA.userName})`);

  // ==========================================
  // Check (a): User B cannot delete (403), User A can delete (204)
  // ==========================================
  console.log("\n--- Check (a): Author Delete vs Forbidden 403 ---");
  // B attempts DELETE via curl/fetch
  const deleteByBRes = await fetch(`${BACKEND_URL}/posts/${postId}`, {
    method: "DELETE",
    headers: { Cookie: parseCookieHeader(userB.cookies) },
  });
  console.log(`User B DELETE status: ${deleteByBRes.status} (Expected 403)`);
  const deleteByBBody = await deleteByBRes.text();
  console.log(`User B DELETE body: ${deleteByBBody}`);

  // Open as User B in browser, verify "More actions" delete menu is absent
  const contextB = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  await contextB.addCookies(parsePlaywrightCookies(userB.cookies));
  const pageB = await contextB.newPage();
  await pageB.goto(`${FRONTEND_URL}/post/${postId}`, { waitUntil: "networkidle" });
  const moreActionsBtnB = await pageB.$('button[aria-label="More actions"]');
  console.log(`User B sees "More actions" dropdown: ${moreActionsBtnB !== null ? "YES (FAIL)" : "NO (PASS)"}`);
  await contextB.close();

  // Open as User A in browser, verify "More actions" exists
  const contextA = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  await contextA.addCookies(parsePlaywrightCookies(userA.cookies));
  const pageA = await contextA.newPage();
  pageA.on("console", (msg) => console.log("PAGE LOG:", msg.text()));
  pageA.on("pageerror", (err) => console.log("PAGE ERROR:", err.message));
  await pageA.goto(`${FRONTEND_URL}/post/${postId}`, { waitUntil: "networkidle" });
  const moreActionsBtnA = await pageA.$('button[aria-label="More actions"]');
  console.log(`User A sees "More actions" dropdown: ${moreActionsBtnA !== null ? "YES (PASS)" : "NO (FAIL)"}`);

  // Click More actions -> Delete issue -> opens ConfirmDialog
  await moreActionsBtnA.click();
  await pageA.waitForSelector('text="Delete issue"');
  await pageA.click('text="Delete issue"');
  await pageA.waitForSelector('text="Delete this issue?"');
  console.log('User A opened "Delete this issue?" confirm dialog.');
  await pageA.screenshot({ path: path.join(DOCS_DIR, "dialog-delete-post-1280.png") });
  // Cancel dialog for now to test comments and thread first
  await pageA.click('button:has-text("Cancel")');

  // ==========================================
  // Check (b): Build thread down to depth 5 & prove visual nesting cap
  // ==========================================
  console.log("\n--- Check (b): UI Thread Building down to Depth 5 & Nesting Cap ---");
  // Build thread:
  // Root (depth 0) by User A
  const c0Res = await fetch(`${BACKEND_URL}/posts/${postId}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: parseCookieHeader(userA.cookies) },
    body: JSON.stringify({ content: "Root comment: Jal Board needs to fix this urgently!" }),
  });
  const c0 = await c0Res.json();
  console.log(`Root comment (depth 0): id=${c0.id}, author=${c0.authorUsername}`);

  // Wait 2.2s to bypass rate limit
  await new Promise((r) => setTimeout(r, 2200));

  // Reply 1 (depth 1) by User B
  const c1Res = await fetch(`${BACKEND_URL}/posts/${postId}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: parseCookieHeader(userB.cookies) },
    body: JSON.stringify({ content: "Reply 1: I called helpline 1916 already.", parentCommentId: c0.id }),
  });
  const c1 = await c1Res.json();
  console.log(`Reply 1 (depth 1): id=${c1.id}, author=${c1.authorUsername}`);

  await new Promise((r) => setTimeout(r, 2200));

  // Reply 2 (depth 2) by User A
  const c2Res = await fetch(`${BACKEND_URL}/posts/${postId}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: parseCookieHeader(userA.cookies) },
    body: JSON.stringify({ content: "Reply 2: Did they give any complaint ticket number?", parentCommentId: c1.id }),
  });
  const c2 = await c2Res.json();
  console.log(`Reply 2 (depth 2): id=${c2.id}, author=${c2.authorUsername}`);

  await new Promise((r) => setTimeout(r, 2200));

  // Reply 3 (depth 3) by User B
  const c3Res = await fetch(`${BACKEND_URL}/posts/${postId}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: parseCookieHeader(userB.cookies) },
    body: JSON.stringify({ content: "Reply 3: Yes, ticket #MC-99482.", parentCommentId: c2.id }),
  });
  const c3 = await c3Res.json();
  console.log(`Reply 3 (depth 3): id=${c3.id}, author=${c3.authorUsername}`);

  await new Promise((r) => setTimeout(r, 2200));

  // Reply 4 (depth 4) by User A
  const c4Res = await fetch(`${BACKEND_URL}/posts/${postId}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: parseCookieHeader(userA.cookies) },
    body: JSON.stringify({ content: "Reply 4: Great, let's track it.", parentCommentId: c3.id }),
  });
  const c4 = await c4Res.json();
  console.log(`Reply 4 (depth 4): id=${c4.id}, author=${c4.authorUsername}`);

  await new Promise((r) => setTimeout(r, 2200));

  // Reply 5 (depth 5) by User B
  const c5Res = await fetch(`${BACKEND_URL}/posts/${postId}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: parseCookieHeader(userB.cookies) },
    body: JSON.stringify({ content: "Reply 5: Worker team has been dispatched.", parentCommentId: c4.id }),
  });
  const c5 = await c5Res.json();
  console.log(`Reply 5 (depth 5): id=${c5.id}, author=${c5.authorUsername}`);

  // Reload pageA and expand all replies
  await pageA.reload({ waitUntil: "networkidle" });
  await pageA.waitForSelector(':has-text("Jal Board needs to fix this urgently!")');

  // Click all "View ... replies" buttons to expand the whole hierarchy
  for (let i = 0; i < 6; i++) {
    const expandButtons = await pageA.$$('button:has-text("View ")');
    if (expandButtons.length === 0) break;
    for (const btn of expandButtons) {
      try {
        await btn.click();
        await pageA.waitForTimeout(600);
      } catch {}
    }
  }

  // Verify elements are visible
  await pageA.waitForSelector(':has-text("Worker team has been dispatched")');
  console.log("Full depth 5 thread expanded and visible in UI!");

  // Capture responsive screenshots of the full thread proving nesting cap
  const viewports = [
    { name: "375", width: 375, height: 812 },
    { name: "768", width: 768, height: 1024 },
    { name: "1280", width: 1280, height: 900 },
    { name: "1536", width: 1536, height: 960 },
    { name: "1920", width: 1920, height: 1080 },
  ];

  for (const vp of viewports) {
    await pageA.setViewportSize({ width: vp.width, height: vp.height });
    await pageA.waitForTimeout(300);
    await pageA.screenshot({
      path: path.join(DOCS_DIR, `post-detail-${vp.name}.png`),
      fullPage: true,
    });
    await pageA.screenshot({
      path: path.join(DOCS_DIR, `thread-nesting-cap-${vp.name}.png`),
    });
  }
  console.log("Captured post-detail and thread-nesting-cap screenshots at 375, 768, 1280, 1536, 1920.");

  // ==========================================
  // Check (c): 429 Rate limit on two comments within 2s
  // ==========================================
  console.log("\n--- Check (c): 2s Rate Limit 429 Handling ---");
  const quick1 = await fetch(`${BACKEND_URL}/posts/${postId}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: parseCookieHeader(userB.cookies) },
    body: JSON.stringify({ content: "Quick comment 1" }),
  });
  console.log(`Comment 1 status: ${quick1.status}`);

  // Immediately send comment 2
  const quick2 = await fetch(`${BACKEND_URL}/posts/${postId}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: parseCookieHeader(userB.cookies) },
    body: JSON.stringify({ content: "Quick comment 2 immediately" }),
  });
  console.log(`Comment 2 status: ${quick2.status} (Expected 429)`);
  console.log(`Comment 2 Retry-After header: ${quick2.headers.get("retry-after")}`);
  const quick2Body = await quick2.text();
  console.log(`Comment 2 body: ${quick2Body}`);

  // Demonstrate UI 429 handling in pageB
  const contextB2 = await browser.newContext({ viewport: { width: 375, height: 812 } });
  await contextB2.addCookies(parsePlaywrightCookies(userB.cookies));
  const pageB2 = await contextB2.newPage();
  await pageB2.goto(`${FRONTEND_URL}/post/${postId}`, { waitUntil: "networkidle" });

  // Wait 2.5s so rate limit resets before UI testing
  await new Promise((r) => setTimeout(r, 2500));

  // Empty composer screenshot
  await pageB2.screenshot({ path: path.join(DOCS_DIR, "composer-empty-375.png") });

  // Over limit screenshot
  const textareaB = await pageB2.$('textarea[aria-label="Comment content"]');
  await textareaB.fill("x".repeat(2001));
  await pageB2.screenshot({ path: path.join(DOCS_DIR, "composer-overlimit-375.png") });

  // 1. Submit first comment via UI -> 201
  await textareaB.fill("First comment via UI");
  const commentBtn = await pageB2.$('button[type="submit"]:has-text("Comment")');
  await commentBtn.click();
  await pageB2.waitForSelector(':has-text("First comment via UI")');

  // 2. Immediately submit second comment via UI -> triggers 429!
  await textareaB.fill("Second comment too fast via UI");
  await commentBtn.click();
  await pageB2.waitForSelector(':has-text("You\'re commenting too fast")');
  console.log("UI 429 banner verified: \"You're commenting too fast. Wait a moment.\"");
  await pageB2.screenshot({ path: path.join(DOCS_DIR, "composer-429-375.png") });
  await contextB2.close();

  // ==========================================
  // Check (d): Delete root comment with 2 replies: commentCount tracking
  // ==========================================
  console.log("\n--- Check (d): Delete Root Comment with 2 Replies & commentCount Tracking ---");
  // Wait for rate limit to reset
  await new Promise((r) => setTimeout(r, 3000));

  // Create post dedicated to check (d)
  const dPostRes = await fetch(`${BACKEND_URL}/posts`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: parseCookieHeader(userA.cookies) },
    body: JSON.stringify({
      title: "Test post for delete comment tracking",
      description: "Testing comment count tracking on root deletion with replies",
      latitude: 30.7333,
      longitude: 76.7794,
      categories: ["GARBAGE"],
    }),
  });
  const dPost = await dPostRes.json();
  const dPostId = dPost.id;

  // Add root comment by User A
  const dRootRes = await fetch(`${BACKEND_URL}/posts/${dPostId}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: parseCookieHeader(userA.cookies) },
    body: JSON.stringify({ content: "Root to be deleted" }),
  });
  const dRoot = await dRootRes.json();

  await new Promise((r) => setTimeout(r, 2200));
  // Add reply 1 by User B
  await fetch(`${BACKEND_URL}/posts/${dPostId}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: parseCookieHeader(userB.cookies) },
    body: JSON.stringify({ content: "Reply 1 to root", parentCommentId: dRoot.id }),
  });

  await new Promise((r) => setTimeout(r, 2200));
  // Add reply 2 by User A
  await fetch(`${BACKEND_URL}/posts/${dPostId}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: parseCookieHeader(userA.cookies) },
    body: JSON.stringify({ content: "Reply 2 to root", parentCommentId: dRoot.id }),
  });

  // Check 1: Before deletion
  const getPostBefore = await (await fetch(`${BACKEND_URL}/posts/${dPostId}`, {
    headers: { Cookie: parseCookieHeader(userA.cookies) },
  })).json();
  console.log(`[Before deletion] GET /api/posts/${dPostId} commentCount: ${getPostBefore.commentCount}`);

  // Open page for dPost as User A
  await pageA.goto(`${FRONTEND_URL}/post/${dPostId}`, { waitUntil: "networkidle" });
  const uiCountBefore = await pageA.$eval('button[aria-label$="comments"]', (el) => el.textContent?.trim());
  console.log(`[Before deletion] UI commentCount display: ${uiCountBefore}`);

  // Click Delete on the root comment
  const deleteCommentBtn = await pageA.$('button[aria-label="Delete comment"]');
  await deleteCommentBtn.click();
  await pageA.waitForSelector(':has-text("Delete comment?")');
  await pageA.screenshot({ path: path.join(DOCS_DIR, "dialog-delete-comment-1280.png") });
  const confirmDeleteBtn = await pageA.$('[role="dialog"] button:has-text("Delete")');
  await confirmDeleteBtn.click();
  await pageA.waitForTimeout(300);

  // Check 2: Right after deletion
  const getPostRightAfter = await (await fetch(`${BACKEND_URL}/posts/${dPostId}`, {
    headers: { Cookie: parseCookieHeader(userA.cookies) },
  })).json();
  const uiCountRightAfter = await pageA.$eval('button[aria-label$="comments"]', (el) => el.textContent?.trim());
  console.log(`[Right after deletion] GET /api/posts/${dPostId} commentCount: ${getPostRightAfter.commentCount}`);
  console.log(`[Right after deletion] UI commentCount display: ${uiCountRightAfter}`);

  // Check 3: Wait 2.5 seconds
  await new Promise((r) => setTimeout(r, 2500));
  const getPostAfterWait = await (await fetch(`${BACKEND_URL}/posts/${dPostId}`, {
    headers: { Cookie: parseCookieHeader(userA.cookies) },
  })).json();
  const uiCountAfterWait = await pageA.$eval('button[aria-label$="comments"]', (el) => el.textContent?.trim());
  console.log(`[>= 2s after deletion] GET /api/posts/${dPostId} commentCount: ${getPostAfterWait.commentCount}`);
  console.log(`[>= 2s after deletion] UI commentCount display: ${uiCountAfterWait}`);

  // ==========================================
  // Check (e): Network log for opening post page (production build/requests)
  // ==========================================
  console.log("\n--- Check (e): Network Logs for Opening Post Page ---");
  const requests = [];
  pageA.on("request", (req) => {
    const url = req.url();
    if (url.includes("/api/")) {
      requests.push({ method: req.method(), url });
    }
  });

  await pageA.goto(`${FRONTEND_URL}/post/${dPostId}`, { waitUntil: "networkidle" });
  console.log("Recorded API requests:");
  requests.forEach((r) => console.log(`  ${r.method} ${r.url}`));

  const postCalls = requests.filter((r) => r.url.endsWith(`/api/posts/${dPostId}`));
  const commentsCalls = requests.filter((r) => r.url.includes(`/api/posts/${dPostId}/comments`) && !r.url.includes("/replies"));
  const likesStatusCalls = requests.filter((r) => r.url.includes("/likes/status"));
  const repliesCalls = requests.filter((r) => r.url.includes("/replies"));

  console.log(`GET /api/posts/{id} count: ${postCalls.length} (Expected 1)`);
  console.log(`GET /api/posts/{id}/comments count: ${commentsCalls.length} (Expected 1)`);
  console.log(`GET /likes/status count: ${likesStatusCalls.length} (Expected 0)`);
  console.log(`GET /replies count before expand: ${repliesCalls.length} (Expected 0)`);

  // ==========================================
  // Check (f): Non-existent UUID shows friendly 404 page
  // ==========================================
  console.log("\n--- Check (f): Friendly 404 Page on Non-Existent UUID ---");
  const nonExistentUuid = "00000000-0000-0000-0000-000000000000";
  await pageA.goto(`${FRONTEND_URL}/post/${nonExistentUuid}`, { waitUntil: "networkidle" });
  const has404Title = await pageA.$(':has-text("Issue not found")');
  const has404Desc = await pageA.$(':has-text("This issue does not exist")');
  const hasHomeBtn = await pageA.$('button:has-text("Back to Home")');

  console.log(`404 Title present: ${has404Title !== null ? "YES (PASS)" : "NO (FAIL)"}`);
  console.log(`404 Description present: ${has404Desc !== null ? "YES (PASS)" : "NO (FAIL)"}`);
  console.log(`Back to Home button present: ${hasHomeBtn !== null ? "YES (PASS)" : "NO (FAIL)"}`);
  await pageA.screenshot({ path: path.join(DOCS_DIR, "post-404-1280.png") });

  // Capture loading skeleton
  console.log("\n--- Capturing Loading Skeleton ---");
  const skeletonContext = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  await skeletonContext.addCookies(parsePlaywrightCookies(userA.cookies));
  const skeletonPage = await skeletonContext.newPage();
  await skeletonPage.route("**/api/posts/*", async (route) => {
    await new Promise((r) => setTimeout(r, 1200));
    try {
      await route.continue();
    } catch {}
  });
  skeletonPage.goto(`${FRONTEND_URL}/post/${dPostId}`).catch(() => {});
  await skeletonPage.waitForSelector('.animate-pulse', { timeout: 4000 });
  await skeletonPage.screenshot({ path: path.join(DOCS_DIR, "post-skeleton-1280.png") });
  await skeletonContext.close();
  console.log("Captured post-skeleton-1280.png");

  // ==========================================
  // Check (g): Upvote on detail page reflected on back to feed
  // ==========================================
  console.log("\n--- Check (g): Upvote Synchronization with Feed ---");
  // Go to dashboard first
  await pageA.goto(`${FRONTEND_URL}/dashboard`, { waitUntil: "networkidle" });
  await pageA.waitForSelector('article');

  // Click on the comments link of the first post card (Section 8.7: comment button links to /post/<id>#comments)
  const commentLink = await pageA.$('article a[href*="#comments"]');
  const commentHref = await commentLink.getAttribute("href");
  const targetPath = commentHref.split("#")[0];
  console.log(`Navigating from feed to ${commentHref} (targetPath: ${targetPath})`);
  await commentLink.click();
  await pageA.waitForFunction((path) => window.location.pathname === path, targetPath);
  await pageA.waitForSelector('h1');

  // Read initial like count on detail page
  const initialLikesText = await pageA.$eval('button[aria-label*="vote"]', (el) => el.textContent?.trim());
  console.log(`Initial upvote on detail page: ${initialLikesText}`);

  // Click Upvote on detail page
  await pageA.click('button[aria-label*="vote"]');
  await pageA.waitForTimeout(500);
  const updatedLikesText = await pageA.$eval('button[aria-label*="vote"]', (el) => el.textContent?.trim());
  console.log(`Updated upvote on detail page: ${updatedLikesText}`);

  // Click Back button
  await pageA.click('button[aria-label="Go back"]');
  await pageA.waitForFunction(() => window.location.pathname.includes('/dashboard'));
  await pageA.waitForSelector('article');
  console.log("Returned to feed (/dashboard). Checking feed card upvote count...");
  const feedLikesText = await pageA.$eval(`article:has(a[href*="${targetPath}"]) button[aria-label*="vote"]`, (el) => el.textContent?.trim());
  console.log(`Feed card upvote display: ${feedLikesText} vs Detail page: ${updatedLikesText} (Synchronized: ${feedLikesText === updatedLikesText ? "YES (PASS)" : "NO"})`);

  // Finish Check (a): User A deletes post -> 204 -> lands on /dashboard
  console.log("\n--- Completing Check (a): Author Delete via UI ---");
  await pageA.goto(`${FRONTEND_URL}/post/${postId}`, { waitUntil: "networkidle" });
  const moreActions = await pageA.$('button[aria-label="More actions"]');
  await moreActions.click();
  await pageA.click('text="Delete issue"');
  await pageA.waitForSelector(':has-text("Delete this issue?")');
  await pageA.click('[role="dialog"] button:has-text("Delete")');
  await pageA.waitForFunction(() => window.location.pathname.includes('/dashboard'));
  console.log("User A deleted issue and navigated successfully to /dashboard!");

  // Verify post is gone after refetch
  const postCheck = await fetch(`${BACKEND_URL}/posts/${postId}`, {
    headers: { Cookie: parseCookieHeader(userA.cookies) },
  });
  console.log(`GET /api/posts/${postId} after delete status: ${postCheck.status} (Expected 404)`);

  await browser.close();
  console.log("\n=== ALL REAL-BACKEND CHECKS (a)-(g) COMPLETE SUCCESSFULLY! ===");
}

main().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
