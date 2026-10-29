import http from "http";

const BASE_URL = "http://localhost:8080/api";

const devUser1 = process.env.DEV_USER_1 || `dev_phase4_u1_${Date.now()}`;
const devUser2 = process.env.DEV_USER_2 || `dev_phase4_u2_${Date.now()}`;
const devPassword = process.env.DEV_USER_PASS || `P4ssw0rd!_${Date.now()}`;

async function request(path, options = {}) {
  const url = `${BASE_URL}${path}`;
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  const res = await fetch(url, {
    method: options.method || "GET",
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const setCookie = res.headers.get("set-cookie");
  let data = null;
  const text = await res.text();
  try {
    data = JSON.parse(text);
  } catch (e) {
    data = text;
  }

  return { status: res.status, headers: res.headers, setCookie, data };
}

async function loginOrRegister(userName, email, password) {
  // Try register first
  await request("/auth/register", {
    method: "POST",
    body: { userName, email, password },
  });

  // Then login
  const loginRes = await request("/auth/login", {
    method: "POST",
    body: { userName, password },
  });

  if (loginRes.status !== 200) {
    throw new Error(`Failed to login as ${userName}: ${loginRes.status} ${JSON.stringify(loginRes.data)}`);
  }

  // Extract cookies
  const cookies = loginRes.headers.get("set-cookie") || "";
  return cookies;
}

const POST_DEFINITIONS = [
  // Punjab (IN-PB)
  {
    title: "Massive pothole on GT Road near Ludhiana bypass",
    description: "Deep potholes on the outer bypass causing frequent traffic jams and damage to suspensions.",
    latitude: 30.9010,
    longitude: 75.8573,
    categories: ["INFRASTRUCTURE"],
  },
  {
    title: "Contaminated tap water reported in Mohali Sector 70",
    description: "Residents have reported yellowish tap water with bad odor over the past three days.",
    latitude: 30.7046,
    longitude: 76.7179,
    categories: ["WATER_SUPPLY"],
  },
  {
    title: "Garbage dump accumulating near SAS Nagar bus stand",
    description: "Municipal waste has not been collected for over a week, overflowing onto the sidewalk.",
    latitude: 30.7333,
    longitude: 76.7794,
    categories: ["GARBAGE"],
  },

  // Delhi (IN-DL)
  {
    title: "Broken streetlight cluster around Connaught Place Block B",
    description: "Several overhead streetlights are flickering or completely dead, making pedestrians feel unsafe at night.",
    latitude: 28.6328,
    longitude: 77.2197,
    categories: ["INFRASTRUCTURE"],
  },
  {
    title: "Overfilled municipal dumpster outside Sarojini Nagar market",
    description: "Commercial and organic waste spilling onto parking zones, attracting stray animals.",
    latitude: 28.5779,
    longitude: 77.1983,
    categories: ["GARBAGE"],
  },
  {
    title: "Govt secondary school roof leakage in Old Delhi",
    description: "Rainwater leakage in three classrooms during recent showers, repairs urgently needed.",
    latitude: 28.6562,
    longitude: 77.2410,
    categories: ["EDUCATION"],
  },

  // Maharashtra (IN-MH)
  {
    title: "Water pipeline rupture causing flood in Dadar West",
    description: "Major water supply line burst this morning, flooding street and wasting thousands of liters.",
    latitude: 19.0178,
    longitude: 72.8478,
    categories: ["WATER_SUPPLY"],
  },
  {
    title: "Unlicensed toll collection booth near Pune expressway exit",
    description: "Unidentified persons asking for unofficial entry toll fees without proper receipts.",
    latitude: 18.5204,
    longitude: 73.8567,
    categories: ["CORRUPTION"],
  },

  // Karnataka (IN-KA)
  {
    title: "Heavy traffic bottleneck due to delayed metro roadwork on Outer Ring Road",
    description: "Barricades left abandoned for weeks with no active construction crew present.",
    latitude: 12.9716,
    longitude: 77.5946,
    categories: ["INFRASTRUCTURE"],
  },
  {
    title: "Untreated sewage flowing into stormwater drain in HSR Layout",
    description: "Raw sewage being redirected into open stormwater drain, releasing toxic fumes.",
    latitude: 12.9121,
    longitude: 77.6446,
    categories: ["GARBAGE", "WATER_SUPPLY"],
  },
];

async function seed() {
  console.log("--- Seeding Dev Data (P4-04b) ---");

  // User 1
  console.log("Authenticating Dev User 1...");
  const cookie1 = await loginOrRegister(devUser1, `${devUser1}@example.com`, devPassword);
  console.log("User 1 authenticated.");

  // User 2
  console.log("Authenticating Dev User 2...");
  const cookie2 = await loginOrRegister(devUser2, `${devUser2}@example.com`, devPassword);
  console.log("User 2 authenticated.");

  const createdPosts = [];

  // Create posts using User 1 (first 5) and User 2 (next 5)
  for (let i = 0; i < POST_DEFINITIONS.length; i++) {
    const postDef = POST_DEFINITIONS[i];
    const cookie = i < 5 ? cookie1 : cookie2;
    const author = i < 5 ? devUser1 : devUser2;

    const res = await request("/posts", {
      method: "POST",
      headers: { Cookie: cookie },
      body: postDef,
    });

    if (res.status === 201) {
      console.log(`[POST CREATED] [${res.data.state || "NO_STATE"}] ${res.data.id}: "${res.data.title}" by ${author}`);
      createdPosts.push(res.data);
    } else {
      console.error(`Failed to create post "${postDef.title}":`, res.status, res.data);
    }

    // Small delay to be polite
    await new Promise((r) => setTimeout(r, 200));
  }

  console.log(`Total posts created: ${createdPosts.length}`);

  // Add comments and likes across posts
  console.log("\nAdding comments and likes...");
  for (let i = 0; i < createdPosts.length; i++) {
    const post = createdPosts[i];

    // User 2 likes posts 0, 1, 2, 3, 4
    if (i < 5) {
      const likeRes = await request(`/posts/${post.id}/likes`, {
        method: "POST",
        headers: { Cookie: cookie2 },
      });
      console.log(`User 2 liked post ${post.id}: status ${likeRes.status}`);

      const commentRes = await request(`/posts/${post.id}/comments`, {
        method: "POST",
        headers: { Cookie: cookie2 },
        body: { content: `Verified this issue on ground. It has been persistent for days.` },
      });
      console.log(`User 2 commented on post ${post.id}: status ${commentRes.status}`);
    }

    // User 1 likes posts 5, 6, 7, 8, 9
    if (i >= 5) {
      const likeRes = await request(`/posts/${post.id}/likes`, {
        method: "POST",
        headers: { Cookie: cookie1 },
      });
      console.log(`User 1 liked post ${post.id}: status ${likeRes.status}`);

      const commentRes = await request(`/posts/${post.id}/comments`, {
        method: "POST",
        headers: { Cookie: cookie1 },
        body: { content: `Forwarding this report to the local authority.` },
      });
      console.log(`User 1 commented on post ${post.id}: status ${commentRes.status}`);
    }
  }

  // Poll GET /api/posts until all seeded posts appear in search
  console.log("\nWaiting for Elasticsearch indexing...");
  let indexed = false;
  for (let attempt = 1; attempt <= 20; attempt++) {
    const res = await request("/posts?size=50", {
      headers: { Cookie: cookie1 },
    });

    if (res.status === 200 && res.data && res.data.content) {
      const count = res.data.content.length;
      console.log(`Attempt ${attempt}: Found ${count} posts in GET /api/posts`);
      if (count >= createdPosts.length) {
        indexed = true;
        break;
      }
    }
    await new Promise((r) => setTimeout(r, 1000));
  }

  if (indexed) {
    console.log("PASS: Elasticsearch indexing complete!");
  } else {
    console.warn("WARNING: Not all posts indexed within timeout; proceeding anyway.");
  }

  // Check state summaries
  const statesRes = await request("/states", {
    headers: { Cookie: cookie1 },
  });
  console.log(`\nState summary response status: ${statesRes.status}`);
  if (statesRes.status === 200 && Array.isArray(statesRes.data)) {
    const nonZeroStates = statesRes.data.filter((s) => s.postCount > 0);
    console.log(`States with non-zero post count (${nonZeroStates.length}):`);
    for (const s of nonZeroStates) {
      console.log(`  - ${s.code} (${s.name}): ${s.postCount} posts`);
    }
  }

  console.log("\nDev data seeding completed successfully!");
}

seed().catch((err) => {
  console.error("Seeding failed:", err);
  process.exit(1);
});
