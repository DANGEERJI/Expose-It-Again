# ExposeIT — FINAL Fix List (backend hardening + API contract, before the frontend rebuild)

Audience: Antigravity. Owner: Danger.
This replaces the "3A fix-up" and "3B" prompts. Phases 1, 2 and 3A are already in the code (verified by reading it): refresh-token fetch join, open-in-view=false, Kafka DLT, idempotent consumers, repair job, geo_distance search, rate limiter, PagedResponse for comments, `replyCount`, `likedByMe`, `/api/auth/me`, SameSite cookies, compose fixes. **Do not redo any of that.**

The frontend dashboard/comment UI will be **rebuilt from scratch** afterwards, so the old UI fixes (C2–C7) are dropped. Only the shared frontend library files are in scope here (F-15).

## 0. Ground rules (read first)

1. **Use only the IDs below (F-01 … F-16).** Do not rename, merge, re-describe or re-number them. The report starts with a table: `ID | required | DONE / PARTIAL / NOT DONE / NOT RUN | file:line proof` (paste the grep line or `git diff --stat` line).
2. **Raw output only.** Paste terminal output exactly as printed. No hand-edited timestamps, ids or values. If something wasn't run, write `NOT RUN` and why.
3. **Real endpoints only:** `/api/posts/trending`, `/latest` (new), `/filter`, `/search`, `/nearby` (+ alias `/nearby/trending`), `/api/posts/{id}`, `/api/posts/{postId}/comments[/{commentId}[/replies]]`, `/api/posts/{postId}/likes[/status]`, `/api/auth/*`, `/api/users/*`.
4. **No secrets anywhere.** Do not read or print `.env`. Do not paste passwords, JWT keys or tokens into reports, logs, tests or code.
5. Migrations V1–V9 are applied: never edit them. New migrations start at V10 and only if truly needed (say why).
6. No features beyond this list. No test-only code in `src/main`. Mocked unit tests do not prove DB/Kafka/ES/security behaviour: verify against the running stack or Testcontainers.
7. Show a short plan first. At the end run: `mvnw test`, `mvnw test -Pintegration`, `npm run lint`, `npm run build`, `npm test` (vitest). The test count must grow. Finish with `git diff --stat` and a clean `git status`. Commit: `audit: final`.

Severity: **Critical** · **High** · **Medium** · **Low**.

---

# A. Security and secrets

## F-01 Real secrets are still committed — Critical
**Evidence:** the same DB password and JWT secret that were in the original `application.yaml` still appear in tracked/shipped files: `backend/src/main/resources/application-local.yaml` (as `${...:default}` fallbacks), `.env.example` (real values instead of placeholders), `backend/src/test/.../auth/JWTServiceTest.java`, and `AUDIT_REPORT.md`. The real `.env` currently holds those same values, so **rotation never happened**. The DB username used in examples also appears in `AUDIT_REPORT_PHASE2.md`.
**Fix:**
1. `.env.example`: placeholders only (`POSTGRES_PASSWORD=change-me`, `JWT_SECRET=<output of: openssl rand -base64 48>`).
2. `application-local.yaml`: **no fallback values for password or JWT secret**. Read from env or from the root `.env` via `spring.config.import: optional:file:../.env[.properties]`. Keep harmless localhost URLs/hosts as defaults, never credentials.
3. `JWTServiceTest`: generate a random key at runtime (`Jwts.SIG.HS256.key().build()` encoded to Base64) — no literal secret.
4. Scrub the old password/secret/username from every `AUDIT_REPORT*.md` and `ExposeIT_Audit_Fixes.md` (replace with `<redacted>`).
5. Final check, paste raw output: `grep -rIn "<old password>\|<first 8 chars of old secret>"` over tracked files returns nothing. (Use the values from `.env` as search terms **without printing them**, e.g. read them into shell variables.)
6. Tell Danger in the report, in one line: rotate the DB password and JWT secret now (`openssl rand -base64 48`; for Postgres either `ALTER USER` or `docker compose down -v` since `POSTGRES_PASSWORD` only applies on first init) and that the old values are in git history.
**Done when:** the grep is empty; the app still starts with the rotated `.env`; `.env` stays git-ignored.

## F-02 Login/register rate limits can be bypassed with a header — High
**Where:** `AuthController.getClientIp`
**Problem:** it trusts `X-Forwarded-For` unconditionally. An attacker sends a random value per request and gets a fresh counter every time (and floods Redis with keys).
**Fix:** use `request.getRemoteAddr()` by default. Trust forwarded headers only when explicitly configured (`app.trust-forwarded-headers=true`, intended for deployment behind a known proxy), and then take the **last** hop appended by your proxy, not the first. Cap the key length.
**Done when (raw output):** 12 wrong logins with a different `X-Forwarded-For` each → 429 on the 11th.

## F-03 Rate limiter semantics — Medium
**Where:** `Global/RateLimit/RateLimiter`, `AuthController`
- Successful logins count toward the limit (10 logins in 15 min lock out a legitimate user). **Reset the per-user counter on a successful login.**
- Only a per-(IP+user) key exists, so one IP can try unlimited different usernames. **Add a per-IP limit** (e.g. 100 attempts / 15 min) on `/auth/login`.
- If Redis is down, `login/register/comment/like/post` throw a 500. **Fail open with an ERROR log** (availability over strictness) and make that behaviour a documented, tested choice.
- Make INCR+EXPIRE atomic (small Lua script or `SET NX EX` + `INCR`) so a key can never exist without a TTL.
**Done when:** attempts 1–10 → 401, 11th → 429 with `Retry-After`; successful login clears the counter; stopping Redis does not turn login into a 500.

## F-07 No spam control on posts and likes — Medium
Add per-user limits using the shared `RateLimiter`: create post ≤ 5/min, like/unlike ≤ 60/min. Over the limit → `RateLimitExceededException` → 429 JSON with `Retry-After` (reuse the existing handler).

## F-08 `AdminTestController` is in production code — Low
`User/Controller/AdminTestController.java` exposes `/api/admin/test` in the real app. Delete it from `src/main`. Keep the ADMIN-role coverage as an integration test using a test-only controller registered from `src/test`. Keep `/api/admin/**` → `hasRole("ADMIN")` in `SecurityConfiguration`.

## F-09 Error timestamps differ between layers — Low
`SecurityConfiguration` writes 401/403 with its own `ObjectMapper`, so `timeStamp` is an **array** (`[2026,10,28,...]`) there but an ISO string from `GlobalExceptionHandler`. Make `ErrorResponse.timeStamp` a single consistent ISO-8601 string (e.g. store `Instant.now().toString()` as `String`, or force `@JsonFormat(shape = STRING)` and disable `WRITE_DATES_AS_TIMESTAMPS` on the writer). One shared helper writes the error body for the entry point and the access-denied handler.

## F-10 Small auth items — Low
- `RefreshTokenService.verifyExpiration` deletes the expired token and then throws, but `@Transactional` rolls the delete back. Add `noRollbackFor = InvalidRefreshTokenException.class`.
- Compose passes through `APP_CORS_ALLOWED_ORIGINS` and `APPLICATION_SECURITY_COOKIE_SECURE` (defaults `http://localhost:3000` / `false`) so production settings need no code change.

---

# B. Data layer, search and jobs

## F-04 Integration tests hit your real dev stack — High
**Where:** `integration/IntegrationTestBase` uses `@ActiveProfiles("local")` against `localhost` Postgres/Redis/Kafka/ES. They create users/posts in the dev database and `KEYS ratelimit:*`-delete from the dev Redis. This is also why `application-local.yaml` carried credentials.
**Fix:** Testcontainers (Postgres 15, Redis, Kafka, Elasticsearch) with `@ServiceConnection` / `@DynamicPropertySource`; no `local` profile in tests; a random JWT secret injected for tests. Keep the `integration` tag so plain `mvn test` stays fast. Keep the existing scenarios and add: expired access cookie + valid refresh cookie → `/auth/refresh` 200; feed returns `likes`, `commentCount`, `likedByMe` from Postgres with ≤ 5 SQL statements for a 20-post page (use Hibernate statistics); poison message → `like-events.DLT` and later events still flow; ES doc missing → like event self-heals (doc appears); ES stopped → post create 201 → ES started → repair job indexes it without restart; mapping check from F-05.
**Done when:** `mvnw test -Pintegration` passes on a machine with Docker running and **nothing else** running, and does not touch the dev containers' data.

## F-05 Existing Elasticsearch index may lack the `geo_point` mapping — High
**Problem:** Spring Data only creates the `posts` mapping when the index does not exist. An index created before `location` was added (any existing `esdata` volume) maps it dynamically as an object, so `/api/posts/nearby` fails or returns nothing until the index is recreated. The geohash fields and helpers are leftovers from the old nearby approach.
**Fix:**
1. On startup (guarded, never crashing the app if ES is down): read the `posts` mapping; if `location` is not `geo_point` (or the index is missing), delete and recreate it with the current mapping and run `reindexAll()`. Log what happened.
2. Remove dead geohash code: `PostDocument.geohash`, `geohashPrefix`, `PostElasticSearchRepository.findByGeohashPrefixIn`, `SpatialIndexingUtils` (and the geohash dependency if nothing else uses it). This forces the same recreate path, so do it in the same change.
3. Add an index-version constant and log it; bumping it later triggers the same recreate+reindex.
**Done when (raw output):** start the stack with an ES volume that holds an old-mapping `posts` index → backend logs the recreate → `/api/posts/nearby?lat=..&lon=..` returns the seeded posts; a normal restart does not recreate again.

## F-11 Background jobs do O(N) work with N round trips — Medium
- `PostIndexRepairJob.repairRecentPosts`: one `exists` call per post from the last 24h, every 5 minutes. Use a single multi-get/ids query and index only the missing ones.
- `LikeCountReconciliationJob.dailyFullReconcile`: `postRepository.findAll()` loads every post, then one ES update + Redis call per post, sequentially. Page through ids (keyset, chunks of 500) and send ES bulk updates.
- `reindexAll` and the jobs must log counts, not per-post lines, at INFO.
**Done when:** with 1,000 seeded posts the 5-minute job makes ≤ 2 ES calls per run when nothing is missing (show the debug count).

## F-12 Smaller data-layer cleanups — Low
- `PostService.mapPostToResponse` wraps lazy collection reads in `catch (Exception ignored)`. Remove the try/catch (reads run inside the transaction with batch fetching); a real failure must surface.
- Use `findByUserNameIgnoreCase` everywhere a user is looked up by username (`PostService.createPost`, `LIkeService`, `CommentService`).

---

# C. API contract finalisation (the frontend will be built against this)

## F-06 Comment endpoints accept unbounded / invalid paging — Medium
`CommentController.getRoots` has no validation: `size=100000` is allowed and `page=-1`/`size=0` hit `PageRequest.of` → `IllegalArgumentException` → now a 500. Add `@Validated`, `page ≥ 0`, `1 ≤ size ≤ 50`, window cap `(page+1)*size ≤ 10000` (same rules and `BadRequestException` as the post feeds). Return 400 JSON.

## F-13 Feeds need a final shape — Medium
Decide once, because the new frontend depends on it:
1. All post feeds (`/trending`, `/latest`, `/filter`, `/search`, `/nearby`) return `PagedResponse<PostResponse>` with the same field names as comments: `content, number, size, totalElements, totalPages, last` (use ES total hits).
2. Add `GET /api/posts/latest` (global feed, newest first, `createdAtEpoch DESC`). Right now the only global feed is "trending by likes".
3. Keep `/api/posts/nearby/trending` as an alias of `/nearby`.
4. `PostResponse` stays as is (`likes`, `commentCount`, `likedByMe` from Postgres).
Update the existing unit/integration tests to the new shape.

## F-14 Missing endpoints the frontend needs — High
Thin controllers, logic in services, standard `ErrorResponse` for errors, all authenticated:
- **E2** `GET /api/posts/{id}` → `PostResponse` incl. `likedByMe`; 404 if missing.
- **E3** `DELETE /api/posts/{id}`: author only (403 otherwise, 404 if missing). Deletes the Postgres row (likes/comments/media/categories cascade), the ES doc and the Redis like key. ES/Redis failure must not fail or roll back the request (log; the repair/reconcile jobs handle leftovers). Returns 204.
- **E4** `GET /api/users/{userName}` → `{ userName, createdAt, postCount }`, case-insensitive, 404 if missing. Must never expose email, role or password hash.
- **E5** `GET /api/users/{userName}/posts` → `PagedResponse<PostResponse>` with `likedByMe` for the caller; same paging rules as F-06.
`GET /api/auth/me` already exists: confirm it returns `{userName, role}` with `role` = `USER`/`ADMIN`.
Integration tests: E3 as non-author → 403; E3 with the ES doc already gone → 204; E4 leaks no private fields; E5 paging and `likedByMe`.

## F-16 Write `API_CONTRACT.md` — Medium
Generate it **from the code and a live run**, not from memory. For every endpoint: method + path, auth required, query/body params with limits, success JSON (a real response copied from a curl run, ids shortened is fine, nothing else edited), every error status with a real `ErrorResponse` example, rate limits, cookie behaviour (names, SameSite, refresh flow), and the paging convention. Also a short "How the frontend should behave" section (401 → one refresh attempt → retry → logout; 429 → read `Retry-After`; counts are eventually consistent for ES-backed values).

---

# D. Frontend shared library only

## F-15 Keep the API layer solid; do not touch the UI — Medium
- `frontend/src/lib/types.ts` (new): TypeScript types that mirror `API_CONTRACT.md` exactly (`PostResponse`, `CommentResponse`, `PagedResponse<T>`, `ErrorResponse`, `LoginResponse`, `LikeStatusResponse`, user profile).
- Add Vitest + React Testing Library (dev dependency, `npm test`) and tests for `lib/axios.ts`: login 401 does **not** trigger refresh/redirect; an expired access token triggers one refresh then retries the original request once; a failed refresh calls logout and redirects only when not already on an auth page; concurrent 401s share a single refresh. Tests for `lib/errors.ts`: string body, `{message}`, `{errors}`, network error, 429.
- Do **not** modify `dashboard/page.tsx`, `CommentsSection.tsx`, `MapPicker.tsx` or the landing page; they are being replaced.

---

# E. Final verification script (run it, paste raw output)

```bash
# F-01
grep -rIn "<old-password>\|<old-secret-prefix>" . --exclude-dir=node_modules --exclude-dir=.next --exclude-dir=target --exclude=.env   # empty

# F-02 / F-03  (use curl.exe on Windows)
for i in $(seq 1 12); do curl -s -o /dev/null -w "%{http_code} " -X POST localhost:8080/api/auth/login \
  -H "Content-Type: application/json" -H "X-Forwarded-For: 10.0.0.$i" -d '{"userName":"nobody","password":"wrongpass1"}'; done; echo   # 401 x10 then 429 429
# successful login then wrong attempts again: counter was reset

# F-05
curl -s -b cookies.txt "localhost:8080/api/posts/nearby?lat=30.7699&lon=76.5756&radiusKm=50"        # PagedResponse with content

# F-06
curl -s -o /dev/null -w "%{http_code}\n" -b cookies.txt "localhost:8080/api/posts/<id>/comments?page=-1&size=0"     # 400
curl -s -o /dev/null -w "%{http_code}\n" -b cookies.txt "localhost:8080/api/posts/<id>/comments?size=100000"       # 400

# F-07
for i in $(seq 1 7); do curl -s -o /dev/null -w "%{http_code} " -b cookies.txt -X POST localhost:8080/api/posts \
  -H "Content-Type: application/json" -d '{"title":"t","description":"d","latitude":30.7,"longitude":76.5,"categories":["OTHER"]}'; done; echo   # 201 x5 then 429

# F-13 / F-14
curl -s -b cookies.txt "localhost:8080/api/posts/latest?size=2"          # PagedResponse
curl -s -b cookies.txt  localhost:8080/api/posts/<id>                    # 200 (404 for a random uuid)
curl -s -o /dev/null -w "%{http_code}\n" -b other.txt -X DELETE localhost:8080/api/posts/<id>   # 403
curl -s -o /dev/null -w "%{http_code}\n" -b cookies.txt -X DELETE localhost:8080/api/posts/<id> # 204
curl -s -b cookies.txt localhost:8080/api/users/<userName>               # no email / role / password
curl -s -b cookies.txt "localhost:8080/api/users/<userName>/posts?size=2" # PagedResponse
```

When finished, write `AUDIT_REPORT_FINAL.md` (table first, then raw outputs) and send the whole project **without `.env`**.
