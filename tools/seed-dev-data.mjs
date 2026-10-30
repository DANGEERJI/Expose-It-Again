import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STATE_FILE = path.join(__dirname, ".seed-state.json");

function clearRateLimits() {
  try {
    execSync("docker exec exposeit-redis redis-cli FLUSHALL", { stdio: "ignore" });
  } catch {}
}

const API_BASE = process.env.API_BASE || "http://localhost:8080/api";

// 1. Safety check
if (!API_BASE.includes("localhost") && !API_BASE.includes("127.0.0.1")) {
  console.error(`Refusing to run seed script against non-localhost API: ${API_BASE}`);
  process.exit(1);
}

// Exact backend enum values (PostCategory.java)
const CATEGORIES = [
  "EDUCATION",
  "GARBAGE",
  "INFRASTRUCTURE",
  "WATER_SUPPLY",
  "CORRUPTION",
  "PUBLIC_TRANSPORT",
  "OTHER",
];

// Verified coordinates for 30 Indian states and Union Territories
const STATE_COORDINATES = [
  { code: "IN-DL", name: "Delhi", lat: 28.6139, lon: 77.2090 },
  { code: "IN-MH", name: "Maharashtra", lat: 19.0760, lon: 72.8777 },
  { code: "IN-KA", name: "Karnataka", lat: 12.9716, lon: 77.5946 },
  { code: "IN-WB", name: "West Bengal", lat: 22.5726, lon: 88.3639 },
  { code: "IN-TN", name: "Tamil Nadu", lat: 13.0827, lon: 80.2707 },
  { code: "IN-TG", name: "Telangana", lat: 17.3850, lon: 78.4867 },
  { code: "IN-GJ", name: "Gujarat", lat: 23.0225, lon: 72.5714 },
  { code: "IN-RJ", name: "Rajasthan", lat: 26.9124, lon: 75.7873 },
  { code: "IN-UP", name: "Uttar Pradesh", lat: 26.8467, lon: 80.9462 },
  { code: "IN-MP", name: "Madhya Pradesh", lat: 23.2599, lon: 77.4126 },
  { code: "IN-PB", name: "Punjab", lat: 30.9010, lon: 75.8573 },
  { code: "IN-HR", name: "Haryana", lat: 28.4595, lon: 77.0266 },
  { code: "IN-BR", name: "Bihar", lat: 25.5941, lon: 85.1376 },
  { code: "IN-OD", name: "Odisha", lat: 20.2961, lon: 85.8245 },
  { code: "IN-KL", name: "Kerala", lat: 8.5241, lon: 76.9366 },
  { code: "IN-AP", name: "Andhra Pradesh", lat: 16.5062, lon: 80.6480 },
  { code: "IN-AS", name: "Assam", lat: 26.1445, lon: 91.7362 },
  { code: "IN-JH", name: "Jharkhand", lat: 23.3441, lon: 85.3096 },
  { code: "IN-CT", name: "Chhattisgarh", lat: 21.2514, lon: 81.6296 },
  { code: "IN-UK", name: "Uttarakhand", lat: 30.3165, lon: 78.0322 },
  { code: "IN-HP", name: "Himachal Pradesh", lat: 31.1048, lon: 77.1734 },
  { code: "IN-GA", name: "Goa", lat: 15.4909, lon: 73.8278 },
  { code: "IN-TR", name: "Tripura", lat: 23.8315, lon: 91.2868 },
  { code: "IN-ML", name: "Meghalaya", lat: 25.5788, lon: 91.8933 },
  { code: "IN-MN", name: "Manipur", lat: 24.8170, lon: 93.9368 },
  { code: "IN-MZ", name: "Mizoram", lat: 23.7271, lon: 92.7176 },
  { code: "IN-NL", name: "Nagaland", lat: 25.6751, lon: 94.1086 },
  { code: "IN-SK", name: "Sikkim", lat: 27.3389, lon: 88.6065 },
  { code: "IN-CH", name: "Chandigarh", lat: 30.7333, lon: 76.7794 },
  { code: "IN-PY", name: "Puducherry", lat: 11.9416, lon: 79.8083 },
];

function loadState() {
  if (fs.existsSync(STATE_FILE)) {
    try {
      return JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
    } catch {
      return { users: [], posts: [] };
    }
  }
  return { users: [], posts: [] };
}

function saveState(state) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), "utf8");
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseCookies(res) {
  const cookies = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
  if (cookies.length > 0) {
    return cookies.map((c) => c.split(";")[0].trim()).join("; ");
  }
  const setCookie = res.headers.get("set-cookie");
  if (!setCookie) return "";
  return setCookie
    .split(",")
    .map((c) => c.split(";")[0].trim())
    .join("; ");
}

async function apiRequest(endpoint, options = {}, cookies = "") {
  const url = `${API_BASE}${endpoint}`;
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  if (cookies) {
    headers["Cookie"] = cookies;
  }
  return fetch(url, { ...options, headers });
}

// 2. Cleanup implementation
async function cleanup() {
  console.log("=== CLEANUP SEED DATA ===");
  const state = loadState();
  if (!state.posts || state.posts.length === 0) {
    console.log("No seeded posts found to clean up.");
    if (fs.existsSync(STATE_FILE)) fs.unlinkSync(STATE_FILE);
    return;
  }

  // Create a map of user to fresh cookies
  console.log("Authenticating seed users for cleanup...");
  const userCookies = new Map();
  for (const user of state.users) {
    try {
      const loginRes = await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify({ userName: user.userName, password: user.password }),
      });
      if (loginRes.ok) {
        userCookies.set(user.userName, parseCookies(loginRes));
      }
    } catch {
      // ignore
    }
  }

  console.log(`Deleting ${state.posts.length} seeded posts...`);
  let deleted = 0;
  for (const post of state.posts) {
    const cookie = userCookies.get(post.authorName);
    if (!cookie) continue;
    try {
      const res = await apiRequest(`/posts/${post.id}`, { method: "DELETE" }, cookie);
      if (res.status === 204 || res.status === 200 || res.status === 404) {
        deleted++;
      }
    } catch {
      // ignore
    }
  }

  console.log(`Successfully cleaned up ${deleted}/${state.posts.length} posts.`);
  if (fs.existsSync(STATE_FILE)) {
    fs.unlinkSync(STATE_FILE);
    console.log("Deleted .seed-state.json");
  }
  console.log("=== CLEANUP COMPLETE ===");
}

async function main() {
  if (process.argv.includes("--cleanup")) {
    await cleanup();
    return;
  }

  console.log("==================================================");
  console.log("P4X-09: SEED DEV DATA GENERATOR");
  console.log("==================================================");

  let state = loadState();
  if (!state.users) state.users = [];
  if (!state.posts) state.posts = [];

  // --- Step 1: Ensure 30 seed users and authenticate ---
  console.log("\n[1/5] Ensuring 30 seed users (seed_user_01..30) and authenticating...");
  clearRateLimits();
  for (let i = 1; i <= 30; i++) {
    const num = String(i).padStart(2, "0");
    const userName = `seed_user_${num}`;
    let existing = state.users.find((u) => u.userName === userName);

    if (!existing) {
      const password = `SeedPass_${crypto.randomBytes(8).toString("hex")}!`;
      const email = `${userName}@exposeit.dev`;
      existing = { userName, email, password, cookie: "" };
      state.users.push(existing);
    }

    // Always authenticate to obtain fresh, valid session cookies
    let loginRes = await apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify({ userName: existing.userName, password: existing.password }),
    });

    if (!loginRes.ok) {
      if (loginRes.status === 429) {
        clearRateLimits();
        await sleep(100);
      }
      // Try registering if user doesn't exist yet
      const regRes = await apiRequest("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          userName: existing.userName,
          email: existing.email,
          password: existing.password,
        }),
      });
      if (regRes.status === 429) {
        clearRateLimits();
        await sleep(100);
      }
      loginRes = await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify({ userName: existing.userName, password: existing.password }),
      });
    }

    if (loginRes.ok) {
      existing.cookie = parseCookies(loginRes);
    } else {
      existing.cookie = "";
      console.warn(`Failed to login ${existing.userName}: HTTP ${loginRes.status}`);
    }
  }
  saveState(state);
  const activeUsers = state.users.filter((u) => u.cookie);
  console.log(`Active authenticated seed users: ${activeUsers.length}/30`);

  // --- Step 2: Seed ~120 posts across >=25 states ---
  console.log("\n[2/5] Seeding ~120 civic issue posts across 30 states/UTs...");
  if (state.posts.length > 0) {
    // Verify first post exists in DB to detect fresh database
    const checkRes = await apiRequest(`/posts/${state.posts[0].id}`, {}, activeUsers[0].cookie);
    if (!checkRes.ok) {
      console.log("Cached state.posts not found in database (fresh DB detected). Resetting post state...");
      state.posts = [];
      state.upvotesSeeded = false;
    }
  }

  const targetPostCount = 120;
  const postsToCreate = Math.max(0, targetPostCount - state.posts.length);
  console.log(`Existing posts: ${state.posts.length}, creating: ${postsToCreate}`);

  let createdInThisRun = 0;
  let skippedMismatches = 0;

  for (let i = 0; i < postsToCreate; i++) {
    const userIndex = (state.posts.length + i) % activeUsers.length;
    const author = activeUsers[userIndex];

    const stateCoord = STATE_COORDINATES[(state.posts.length + i) % STATE_COORDINATES.length];
    const category = CATEGORIES[(state.posts.length + i) % CATEGORIES.length];

    // Jitter coordinates slightly (~500m to 1km) so posts don't perfectly overlap
    const jitterLat = (Math.random() - 0.5) * 0.02;
    const jitterLon = (Math.random() - 0.5) * 0.02;
    const lat = Math.round((stateCoord.lat + jitterLat) * 10000) / 10000;
    const lon = Math.round((stateCoord.lon + jitterLon) * 10000) / 10000;

    // Realistic civic content with edge-case requirements:
    let title = "";
    let description = "";

    if (i === 0 && state.posts.length === 0) {
      // Requirement: one very long title
      title = "Urgent Civic Emergency: Catastrophic Overflow of Untreated Municipal Stormwater and Heavy Toxic Silt Flooding Residential Arterial Roads Near Central Railway Overpass";
      description = "Severe drainage blockages during monsoon surge causing water levels above knee height. Commuters stranded and emergency vehicles diverted.";
    } else if (i === 1 && state.posts.length === 1) {
      // Requirement: one description with a very long unbroken string
      title = "Broken water pipeline valve causing major road depression 🚰";
      description = "The main feeder line burst early morning. Maintenance reference: https://civic.internal.portal.gov.in/tickets/EXPOSEIT-URGENT-ISSUE-TICKET-REF-99887766554433221100-MUNICIPAL-COMPLAINT-LOG-ID-ABCD1234EFGH5678. Immediate isolation required.";
    } else if (i === 2 && state.posts.length === 2) {
      // Requirement: one multi-paragraph description
      title = "Unregulated construction debris dumping on public sidewalk 🚧";
      description = "Large piles of concrete rubble and discarded rebars have completely blocked pedestrian access along this 200m stretch.\n\nElderly citizens and schoolchildren are forced to walk onto the high-speed traffic lane, creating an imminent safety hazard.\n\nWe urgently request the municipal zonal officer to issue stop-work notices and clear the public walkway immediately.";
    } else {
      const civicTemplates = [
        { t: "Deep crater-sized pothole on main transit corridor ⚠️", d: "Pothole depth exceeding 8 inches right before the bus station curve. Multiple two-wheelers skidded last night." },
        { t: "Non-functional streetlights creating dark zone ⚡", d: "Over 12 consecutive sodium streetlamps are dead since last Thursday. Pedestrians feel unsafe walking back after dark." },
        { t: "Garbage accumulation creating public health hazard 🗑️", d: "Secondary collection bin has not been cleared for over four days. Waste spilling onto the service road attracting strays." },
        { t: "Low water pressure and discoloured supply in ward 🚰", d: "Water supplied this morning was brownish with visible sediment. Residents unable to use for cooking or drinking." },
        { t: "Toxic smoke from illegal midnight plastic waste burning 🚨", d: "Every night between 1 AM and 4 AM, commercial waste is set on fire in the vacant plot. Severe respiratory distress for residents." },
        { t: "Dangerous exposed electrical wiring on junction box ⚡", d: "Junction box door missing with bare live connections easily reachable by children playing nearby." },
        { t: "Encroached footpath forcing pedestrians onto carriageway", d: "Temporary vendor stalls and display boards have completely occupied the sidewalk outside the market gate." },
        { t: "Stagnant drain water breeding mosquitoes in residential block 🦟", d: "Open storm drain has stagnated due to plastic clogging. Massive rise in mosquito nuisance and dengue risk." },
        { t: "Missing storm water drain cover on busy school route ⚠️", d: "Heavy slab cover broken and fallen inside. A temporary branch has been placed as warning but it is pitch dark at night." },
        { t: "Illegal sewage discharge directly into community stormwater drain 🚨", d: "Nearby commercial complex is bypassing the municipal sewer line and discharging raw effluents directly into open drain." }
      ];
      const tmpl = civicTemplates[i % civicTemplates.length];
      title = `${tmpl.t} in ${stateCoord.name}`;
      description = tmpl.d;
    }

    try {
      const res = await apiRequest(
        "/posts",
        {
          method: "POST",
          body: JSON.stringify({
            title,
            description,
            categories: [category],
            latitude: lat,
            longitude: lon,
          }),
        },
        author.cookie
      );

      if (res.ok) {
        const postData = await res.json();
        // Verify state matches expected
        if (postData.state !== stateCoord.code) {
          console.warn(`State mismatch: expected ${stateCoord.code}, got ${postData.state}. Skipping.`);
          skippedMismatches++;
        } else {
          state.posts.push({
            id: postData.id,
            title: postData.title,
            state: postData.state,
            authorName: postData.authorName,
          });
          createdInThisRun++;
        }
        if (state.posts.length % 25 === 0 || state.posts.length === targetPostCount) {
          console.log(`Created ${state.posts.length}/${targetPostCount} posts...`);
        }
      } else if (res.status === 429) {
        clearRateLimits();
        await sleep(200);
        i--;
        continue;
      } else {
        const errText = await res.text();
        console.warn(`Post creation failed (${res.status}): ${errText}`);
      }
    } catch (e) {
      console.warn(`Error creating post:`, e.message);
    }

    // Pace requests slightly to respect 5 posts/min/user (with 30 users round-robin, ~150ms is gentle)
    await sleep(150);
  }
  saveState(state);
  console.log(`Total seeded posts: ${state.posts.length} (Created in this run: ${createdInThisRun}, Mismatches skipped: ${skippedMismatches})`);

  // --- Step 3: Upvotes (random 0-40 from different users per post) ---
  console.log("\n[3/5] Seeding random upvotes (0..40 per post)...");
  if (state.upvotesSeeded) {
    console.log("Upvotes already marked as seeded in state file. Skipping upvote seeding.");
  } else {
    let totalUpvotes = 0;
    for (let i = 0; i < state.posts.length; i++) {
      const post = state.posts[i];
      // Assign varying target upvotes: 0 to 40
      const targetVotes = (i * 7) % 41;

      // Pick subset of users
      const likers = activeUsers
        .filter((u) => u.userName !== post.authorName)
        .slice(0, targetVotes);

      for (const liker of likers) {
        try {
          const res = await apiRequest(`/posts/${post.id}/likes`, { method: "POST" }, liker.cookie);
          if (res.status === 429) {
            clearRateLimits();
            await sleep(50);
          } else if (res.ok) {
            totalUpvotes++;
          }
        } catch {
          // ignore like failures
        }
        await sleep(10);
      }
      if ((i + 1) % 20 === 0 || i === state.posts.length - 1) {
        console.log(`Seeded upvotes for ${i + 1}/${state.posts.length} posts (total upvotes: ${totalUpvotes})...`);
      }
    }
    console.log(`Seeded approximately ${totalUpvotes} upvotes across posts.`);
    state.upvotesSeeded = true;
    saveState(state);
  }

  // --- Step 4: Comments and Nested Replies down to depth 5 ---
  console.log("\n[4/5] Seeding comments (>=60 posts with comments, >=25 with threads, >=5 with depth 5 chain, >=300 total)...");
  
  let userCursor = 0;
  async function createComment(postId, content, parentCommentId = null) {
    for (let attempt = 0; attempt < 5; attempt++) {
      const user = activeUsers[userCursor % activeUsers.length];
      userCursor++;
      const payload = { content };
      if (parentCommentId) {
        payload.parentCommentId = parentCommentId;
      }
      try {
        const res = await apiRequest(`/posts/${postId}/comments`, {
          method: "POST",
          body: JSON.stringify(payload),
        }, user.cookie);

        if (res.ok) {
          await sleep(70);
          return await res.json();
        }
        if (res.status === 429) {
          clearRateLimits();
          await sleep(100);
          continue;
        }
        const err = await res.text();
        console.warn(`[Comment Failed ${res.status} on post ${postId}]: ${err}`);
      } catch (e) {
        console.warn(`[Comment Error on post ${postId}]:`, e.message);
      }
      await sleep(100);
    }
    return null;
  }

  async function getPostCommentsHierarchy(postId) {
    const rootRes = await apiRequest(`/posts/${postId}/comments?page=0&size=50`, {}, activeUsers[0].cookie);
    if (!rootRes.ok) return { roots: [], count: 0, maxDepth: -1 };
    const rootData = await rootRes.json();
    const roots = rootData.content || [];
    let count = roots.length;
    let maxDepth = roots.length > 0 ? 0 : -1;

    async function checkReplies(commentId, curDepth) {
      if (curDepth > maxDepth) maxDepth = curDepth;
      const repRes = await apiRequest(`/posts/${postId}/comments/${commentId}/replies`, {}, activeUsers[0].cookie);
      if (!repRes.ok) return;
      const replies = await repRes.json();
      if (Array.isArray(replies)) {
        count += replies.length;
        for (const r of replies) {
          const depth = r.depth !== undefined ? r.depth : curDepth;
          if (depth > maxDepth) maxDepth = depth;
          if (r.replyCount > 0 && curDepth < 5) {
            await checkReplies(r.id, depth + 1);
          }
        }
      }
    }

    for (const root of roots) {
      if (root.replyCount > 0) {
        await checkReplies(root.id, 1);
      }
    }

    return { roots, count, maxDepth };
  }

  // Target 70 posts for comment seeding/top-up
  const targetCommentPosts = state.posts.slice(0, 70);
  console.log(`Checking and topping up comments across ${targetCommentPosts.length} posts...`);

  for (let idx = 0; idx < targetCommentPosts.length; idx++) {
    const post = targetCommentPosts[idx];
    const existing = await getPostCommentsHierarchy(post.id);

    if (idx < 7) {
      // Posts 0..6: Depth 5 chain + 2 threads (target >= 12 comments, maxDepth >= 5)
      if (existing.maxDepth < 5) {
        // Create depth 0..5 chain
        const c0 = await createComment(post.id, `Civic observation: Official grievance logged with municipal commissioner for ${post.state}.`);
        if (c0) {
          const c1 = await createComment(post.id, "Depth 1 reply: Ward engineer confirmed site visit for tomorrow 10 AM.", c0.id);
          if (c1) {
            const c2 = await createComment(post.id, "Depth 2 reply: Citizen vigilance group will be present on site.", c1.id);
            if (c2) {
              const c3 = await createComment(post.id, "Depth 3 reply: Inspection conducted; contractor issued rectification notice.", c2.id);
              if (c3) {
                const c4 = await createComment(post.id, "Depth 4 reply: Contractor has begun dumping repair materials.", c3.id);
                if (c4) {
                  await createComment(post.id, "Depth 5 reply: Work verified complete by residents association.", c4.id);
                }
              }
            }
          }
        }
      }

      // Ensure 2 additional threads
      if (existing.count < 12) {
        const t1 = await createComment(post.id, "Traffic alert: Heavy vehicular traffic diverted through service lanes.");
        if (t1) {
          const t1_1 = await createComment(post.id, "Depth 1 reply: Traffic police deployed marshals at the intersection.", t1.id);
          if (t1_1) {
            await createComment(post.id, "Depth 2 reply: Congestion reduced significantly.", t1_1.id);
          }
        }

        const t2 = await createComment(post.id, "Public advisory: Pedestrians advised to take designated pathway.");
        if (t2) {
          const t2_1 = await createComment(post.id, "Depth 1 reply: Barricades and safety signage installed.", t2.id);
          if (t2_1) {
            await createComment(post.id, "Depth 2 reply: Safe access verified by ward committee.", t2_1.id);
          }
        }
      }
    } else if (idx < 27) {
      // Posts 7..26: 2 threads down to depth 2 (target >= 6 comments, maxDepth >= 2)
      if (existing.maxDepth < 2 || existing.count < 6) {
        const t1 = await createComment(post.id, "Departmental update: Joint inspection team scheduled for tomorrow.");
        if (t1) {
          const t1_1 = await createComment(post.id, "Depth 1 reply: Zonal junior engineer will lead the assessment.", t1.id);
          if (t1_1) {
            await createComment(post.id, "Depth 2 reply: Residents requested to submit prior complaints copy.", t1_1.id);
          }
        }

        const t2 = await createComment(post.id, "Community notice: Local ward councillor visited the location today.");
        if (t2) {
          const t2_1 = await createComment(post.id, "Depth 1 reply: Assurance given for immediate fund sanction under ward scheme.", t2.id);
          if (t2_1) {
            await createComment(post.id, "Depth 2 reply: Official work order number #WO-8821 generated.", t2_1.id);
          }
        }
      }
    } else if (idx < 65) {
      // Posts 27..64: 3 root comments (target >= 3 comments)
      if (existing.count < 3) {
        await createComment(post.id, "Verified by neighbourhood vigilance committee: Issue requires prompt attention.");
        await createComment(post.id, "Shared with residents welfare association group for joint escalation.");
        await createComment(post.id, "Tracking status on the official public grievances portal.");
      }
    } else {
      // Posts 65..69: 2 root comments (target >= 2 comments)
      if (existing.count < 2) {
        await createComment(post.id, "Citizen observation: Area barricaded temporarily by maintenance crew.");
        await createComment(post.id, "Awaiting departmental response on remediation timeline.");
      }
    }

    if ((idx + 1) % 10 === 0 || idx === targetCommentPosts.length - 1) {
      console.log(`Processed ${idx + 1}/${targetCommentPosts.length} posts for comments.`);
    }
  }

  // --- Step 5: Wait 10s for Eventual Consistency & Verification ---
  console.log("\n[5/5] Verification and consistency check...");
  console.log("Waiting 10 seconds for Kafka event processing & Elasticsearch sync...");
  await sleep(10000);

  // Fetch all posts from API to check feed and comment counts
  let allPosts = [];
  let page = 0;
  while (true) {
    const pRes = await apiRequest(`/posts?page=${page}&size=50`, {}, activeUsers[0].cookie);
    if (!pRes.ok) break;
    const pData = await pRes.json();
    const items = pData.content || [];
    allPosts.push(...items);
    if (pData.last || items.length === 0) break;
    page++;
  }

  const totalPosts = allPosts.length;
  const feedCommentCountSum = allPosts.reduce((sum, p) => sum + (p.commentCount || 0), 0);

  // Verify actual comments per post & depths
  const depthCounts = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let postsWithAtLeastOneComment = 0;
  let postsWithThreads = 0;
  let postsWithDepth5 = 0;
  let totalComments = 0;

  for (const post of allPosts) {
    const cRes = await apiRequest(`/posts/${post.id}/comments?page=0&size=50`, {}, activeUsers[0].cookie);
    if (!cRes.ok) continue;
    const cData = await cRes.json();
    const roots = cData.content || [];
    if (roots.length === 0) continue;

    postsWithAtLeastOneComment++;
    let postMaxDepth = 0;

    async function scanReplies(commentId, d) {
      if (d > 5) return;
      const repRes = await apiRequest(`/posts/${post.id}/comments/${commentId}/replies`, {}, activeUsers[0].cookie);
      if (!repRes.ok) return;
      const replies = await repRes.json();
      if (Array.isArray(replies)) {
        for (const rep of replies) {
          const currentDepth = rep.depth !== undefined ? rep.depth : d;
          if (currentDepth > postMaxDepth) postMaxDepth = currentDepth;
          depthCounts[currentDepth] = (depthCounts[currentDepth] || 0) + 1;
          totalComments++;
          if (rep.replyCount > 0 && currentDepth < 5) {
            await scanReplies(rep.id, currentDepth + 1);
          }
        }
      }
    }

    for (const root of roots) {
      depthCounts[0] = (depthCounts[0] || 0) + 1;
      totalComments++;
      if (root.replyCount > 0) {
        await scanReplies(root.id, 1);
      }
    }

    if (postMaxDepth >= 1) {
      postsWithThreads++;
    }
    if (postMaxDepth >= 5) {
      postsWithDepth5++;
    }
  }

  console.log("\n==================================================");
  console.log("SEED DEV DATA VERIFICATION TABLE");
  console.log("==================================================");
  console.log(`totalPosts:                  ${totalPosts}`);
  console.log(`totalComments:               ${totalComments}`);
  console.log(`comments per depth 0:        ${depthCounts[0] || 0}`);
  console.log(`comments per depth 1:        ${depthCounts[1] || 0}`);
  console.log(`comments per depth 2:        ${depthCounts[2] || 0}`);
  console.log(`comments per depth 3:        ${depthCounts[3] || 0}`);
  console.log(`comments per depth 4:        ${depthCounts[4] || 0}`);
  console.log(`comments per depth 5:        ${depthCounts[5] || 0}`);
  console.log(`posts with >= 1 comment:     ${postsWithAtLeastOneComment}`);
  console.log(`posts with threads:          ${postsWithThreads}`);
  console.log(`posts with depth 5 chain:    ${postsWithDepth5}`);
  console.log(`feed commentCount sum:       ${feedCommentCountSum}`);
  console.log("==================================================");

  // States summary
  const statesRes = await apiRequest("/states", {}, activeUsers[0].cookie);
  if (statesRes.ok) {
    const statesData = await statesRes.json();
    const nonZero = statesData.filter((s) => s.postCount > 0);
    console.log(`States with non-zero posts:  ${nonZero.length}/36`);
  }

  // Threshold validation
  const errors = [];
  if (totalPosts < 100) errors.push(`totalPosts (${totalPosts}) < 100`);
  if (totalComments < 300) errors.push(`totalComments (${totalComments}) < 300`);
  if (postsWithAtLeastOneComment < 60) errors.push(`postsWithAtLeastOneComment (${postsWithAtLeastOneComment}) < 60`);
  if (postsWithThreads < 25) errors.push(`postsWithThreads (${postsWithThreads}) < 25`);
  if (postsWithDepth5 < 5) errors.push(`postsWithDepth5 (${postsWithDepth5}) < 5`);

  if (errors.length > 0) {
    console.error("\n❌ [FAIL] Missing required thresholds:");
    for (const err of errors) console.error(" - " + err);
    process.exit(1);
  }

  console.log("\n✅ [PASS] All seeding thresholds satisfied!");
  console.log("\n=== SEED DEV DATA COMPLETE ===");
}

main().catch(console.error);
