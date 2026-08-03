# ExposeIT 



## 1. Test Infrastructure (Framework Layer)

**Location:** `backend/src/test/java/com/example/exposeit/testinfra/`

These are not tests themselves — they're the reusable scaffolding every
other test type builds on. No feature-specific logic lives here.

| File | Purpose |
|---|---|
| `containers/ContainerRegistry.java` | Starts PostgreSQL, Elasticsearch, and Redis as singleton Testcontainers, once per JVM, shared across the whole suite so containers aren't re-launched per test class. |
| `BaseUnitTest.java` | Parent class for pure logic tests. Enables Mockito, boots **no** Spring context and **no** containers — guarantees unit tests stay fast and isolated. |
| `BaseIntegrationTest.java` | Parent class for anything needing the full Spring context. Wires Postgres, Elasticsearch, and Redis via `@DynamicPropertySource` so tests run against real infra, not mocks. |
| `BaseApiTest.java` | Extends `BaseIntegrationTest`; adds a random HTTP port + REST Assured setup for black-box endpoint testing. |
| `BaseRedisTest.java` | Extends `BaseIntegrationTest`; scoped for tests that specifically assert cache behavior. |
| `BaseElasticTest.java` | Extends `BaseIntegrationTest`; scoped for tests that specifically assert Elasticsearch indexing/query behavior. |

**Why this matters:** any brand-new feature module (Comment, Bookmark, etc.)
should be able to get full test coverage by extending these — without
touching this folder at all.

---

## 2. Test Data Fixtures (Test Data Management Layer)

**Location:** `backend/src/test/java/com/example/exposeit/fixtures/`

Purpose: eliminate scattered `new User(...)` / `new PostCreateRequest(...)`
construction across every test file — one factory, reused everywhere.

| File | Purpose |
|---|---|
| `TestDataFactory.java` | Produces ready-to-use domain objects: users, posts (across all `PostCategory` values), coordinates, etc. |
| `TestObjectBuilder.java` | Fluent/builder-style construction for objects that need partial customization per test (e.g. "a post with an empty category set"). |
| `RandomDataGenerator.java` | Generates randomized valid inputs — emails, passwords, UUIDs — for tests that need variety instead of fixed fixtures. |
| `JwtFixture.java` | Produces a ready authenticated JWT/cookie so API and integration tests don't have to manually run the login flow every time. |
| `TestDataFactoryTest.java` | **Meta-test**: verifies the factories themselves produce valid, non-null output. This isn't testing ExposeIT — it's testing the test tooling. |

---

## 3. Unit Tests (Business Logic Layer)

**Purpose:** verify pure business rules in isolation. No Spring context,
no database, no network — all collaborators are mocked. These should run
in milliseconds.

| File | Location | What it verifies |
|---|---|---|
| `AuthenticationServiceTest.java` | `Authentication/Service/` | Login, register, and logout business logic — e.g. correct BCrypt verification, correct exception thrown on duplicate username/email, cookies set correctly — all with mocked repositories. |
| `JWTServiceTest.java` | `Authentication/Service/` | Token generation, subject extraction, and expiry/validity checks in `JWTService`, independent of any real HTTP request. |
| `RefreshTokenServiceTest.java` | `Authentication/Service/` | Refresh-token creation (and the "only one active session" rule — old token deleted on new login), expiry verification, deletion. |
| `PostServiceTest.java` | `Post/Service/` | Post creation logic, geohash computation calls, trending/nearby/filter/search method behavior — with Postgres/Elasticsearch repositories mocked out. |
| `SpatialIndexingUtilsTest.java` | `Post/Utils/` | Pure geohash math: exact geohash generation, bounding-box prefix, and the nine-box neighbor calculation used for "nearby" search. No Spring involved at all. |

**How to confirm these are real, not decorative:** temporarily break the
corresponding logic in `src/main` (e.g. invert a password check) and
confirm the matching test fails. See the verification guide for the
exact steps.

---

## 4. Integration Tests (Real Infrastructure Layer)

**Location:** `backend/src/test/java/com/example/exposeit/integration/`

**Purpose:** verify the app behaves correctly against **real** Postgres,
Elasticsearch, and Redis (via Testcontainers) — not mocks. This is where
the architecture handbook's core guarantees actually get proven.

| File | What it verifies |
|---|---|
| `RepositoryIntegrationTest.java` | JPA repository methods (`UserRepository`, `PostRepository`, etc.) actually persist and retrieve correctly against a real Postgres instance. |
| `PostSyncIntegrationTest.java` | Creating a post in Postgres results in a correctly mirrored `PostDocument` appearing in Elasticsearch — the sync described in handbook §9. |
| `SourceOfTruthIntegrationTest.java` | Proves the "if Postgres and Elasticsearch disagree, Postgres wins" rule (handbook principle #2) — simulates a mismatch and asserts the app trusts Postgres. |
| `RefreshTokenLifecycleIntegrationTest.java` | Full refresh-token lifecycle against real Postgres: creation, one-active-session-per-user enforcement, expiry, deletion on logout. |
| `EdgeCaseIntegrationTest.java` | Failure-mode and boundary-condition coverage — expired/invalid JWTs, duplicate refresh token creation, oversized post fields, invalid coordinates, empty category sets, and similar edge cases from Module 7 of the roadmap. **Action item:** confirm this single file actually covers all the categories it was meant to (auth, post, Redis, ES, concurrency) — worth double-checking nothing was silently dropped into a smaller scope. |

**Why these need real containers:** a mocked repository can't tell you
whether your actual SQL/ES query logic is correct — only a real database
roundtrip can.

---

## 5. API / Contract Tests (Black-Box HTTP Layer)

**Location:** `backend/src/test/java/com/example/exposeit/api/`

**Purpose:** hit real HTTP endpoints (via REST Assured, extending
`BaseApiTest`) and verify the actual wire contract — status codes, cookies,
JSON shape — matches what the handbook's API reference (§11/§12) promises.
This is closer to what a real frontend client would experience.

| File | What it verifies |
|---|---|
| `AuthApiTest.java` | `/api/auth/register`, `/login`, `/refresh`, `/logout` — correct status codes (`201`/`200`/`401`/`409`), correct cookie names (`access_token`, `refresh_token`) and lifetimes, correct response messages. |
| `PostApiTest.java` | `/api/posts` and all its query endpoints (`/trending`, `/nearby/trending`, `/filter`, `/search`) — correct request/response DTO shapes, pagination params, category filtering, correct `201`/`400`/`401` behavior. |
| `UnauthenticatedScanApiTest.java` | Automated sweep confirming **every** endpoint outside the `/api/auth/**` and `/actuator/health` allow-list rejects unauthenticated requests with `401` — enforces the security default-deny rule from handbook §7/§12.4 without needing a manually maintained list. |

**How to sanity-check this one specifically:** manually `curl` an endpoint
with no auth cookie and confirm you get a real `401` matching what
`UnauthenticatedScanApiTest` claims — this is the test most likely to give
a false positive if written loosely.

Supporting doc: `testing-docs/module-6-endpoint-coverage.md` — a table of
every live endpoint and whether it currently has test coverage.

---

## 6. Infrastructure / Pipeline Smoke Tests

| File | Location | Purpose |
|---|---|---|
| `ModuleOneVerificationTest.java` | `src/test/java/com/example/exposeit/` | Context-free placeholder proving the Maven/JaCoCo pipeline itself compiles and runs correctly, without requiring any containers — built in Module 1 before real infra existed. |
| `ExposeItApplicationTests.java` | `src/test/java/com/example/exposeit/` | The permanent full Spring Boot context health check — extends `BaseIntegrationTest`, so this confirms the entire application (JPA, Elasticsearch client, Redis, Security config) wires together correctly against real containers. If this ever fails, it means the app itself can't start — not a specific feature bug. |

---

## 7. Performance / Load Tests (k6)

**Location:** `performance/k6/` (outside the Java test tree — these hit a
real *running* instance of the app over HTTP, not the test JVM)

| File | What it measures |
|---|---|
| `login.js` | Throughput and latency of `/api/auth/login` under load. |
| `create_post.js` | Throughput and latency of `POST /api/posts` — the full create → Postgres → Elasticsearch-index path under load. |
| `trending.js` | Latency of the global trending read path (`GET /api/posts/trending`) under load. |
| `nearby_trending.js` | Latency of the geohash-based nearby search under load — the most computationally distinct query, worth watching separately from generic reads. |
| `search.js` | Latency of the fuzzy Elasticsearch keyword search under load. |
| `thresholds.json` | The actual pass/fail performance budget (e.g. p95 latency ceilings, max error rate) each script above is measured against. |

**Output location:** `testing-docs/reports/k6/*_summary.json` — one JSON
summary per scenario, containing the real p50/p95/p99 and error-rate
numbers from the last run.

**Important:** these only prove anything if run against a real running
instance — check the summary JSONs' timestamps to confirm they're recent,
not stale from an earlier build.

---
