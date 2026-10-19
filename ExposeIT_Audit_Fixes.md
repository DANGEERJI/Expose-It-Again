# ExposeIT — Audit & Fix List (pre-frontend-rebuild pass)

Audience: Antigravity (AI coding agent). Owner: Danger.
Scope: the current "social-media core" of ExposeIT (auth, posts, likes, comments, feed, search) — backend, the frontend's API layer / comment + feed behaviour, and infra config. **No new product features in this pass.**

## 0. Ground rules (read first)

1. **Static review only.** The auditor read the code but did not compile or run it. Every issue carries a confidence tag:
   - `CONFIRMED` — follows directly from the code as written.
   - `VERIFY FIRST` — very likely, but reproduce it (command given) *before* changing code. If it does not reproduce, say so in your report and skip it.
2. **Keep the established conventions:** feature-based packaging, UUID primary keys, fat service / thin controller, **"Postgres is truth"** (Elasticsearch/Redis are derived and must be rebuildable from Postgres).
3. **Never edit Flyway migrations V1–V6** (already applied). New schema changes go in **V7, V8, V9…** (listed below).
4. **Existing unit tests are Mockito-only.** They cannot catch most issues below (DB constraints, security filter chain, Kafka behaviour). Do not treat "48/all tests pass" as proof. Each group ends with integration checks; add the tests in Section D4.
5. **Contract changes are listed in one table (Section F).** Do not change API field names/shapes anywhere else.
6. Report back **per issue ID**: `FIXED / SKIPPED (reason) / PARTIAL`, files touched, and how you verified (command or test name). Do not claim FIXED without running it.
7. Do not do the "Out of scope" items (Section G).

Severity: **Critical** (wrong behaviour users will hit now / security) · **High** · **Medium** · **Low**.

Decisions that default as stated unless Danger overrides (flagged `DECISION`):
- **D-1** Comment counts stay async via Kafka (keep architecture), made exact + idempotent (B12).
- **D-2** Multi-device login allowed (B9).
- **D-3** Redis like-counter consumer is kept (future trending ZSET) but made idempotent; the comment cache-invalidation consumer is removed (nothing ever caches).

---

# GROUP A — Fix first (Critical / High, user-visible or security)

## A1. Wrong password on login never shows an error; page just reloads — Critical — CONFIRMED
**Where:** `frontend/src/lib/axios.ts`, used by `login/page.tsx`
**Problem:** The response interceptor treats *every* 401 as "access token expired". `POST /auth/login` with bad credentials returns 401 → interceptor calls `/auth/refresh` → no refresh cookie → 401 → catch block does `window.location.href = "/login"` → hard reload, error message lost. Same for any 401 on `/auth/register`, `/auth/logout`.
**Fix:**
- Skip the refresh logic when `originalRequest.url` matches `/auth/login`, `/auth/register`, `/auth/refresh`, `/auth/logout` (reject the error untouched).
- On refresh failure: best-effort `POST /auth/logout` (to clear stale cookies, otherwise `middleware` bounces `/login` → `/dashboard` in a loop), then redirect to `/login` **only if not already on an auth page**.
- Replace `window.location.href` with a single exported `onAuthFailure` handler so it is testable.
**Done when:** wrong password shows the backend message in the red box with no reload; expired access token still refreshes silently.

## A2. Server-side 4xx errors are (very likely) turned into 401s — Critical — VERIFY FIRST
**Where:** `SecurityConfiguration.java`, `GlobalExceptionHandler.java`
**Problem:** `/error` is not permitted, and `GlobalExceptionHandler` has no handlers for validation/parse errors. Anything resolved via `response.sendError(...)` (bean-validation failure, malformed JSON, bad UUID in a path, missing request param, unknown enum value, 404 on unknown route) is re-dispatched to `/error`, which falls under `anyRequest().authenticated()`. Expected symptom: the client gets **401** instead of 400/404, and the frontend interceptor then runs the refresh dance.
**Verify:** `curl -i -X POST localhost:8080/api/auth/register -H 'Content-Type: application/json' -d '{"userName":" ","email":"x","password":""}'` — if status is 401 (not 400), confirmed. Also `curl -i -b cookies.txt localhost:8080/api/posts/not-a-uuid/likes/status`.
**Fix:**
1. `SecurityConfiguration`: add `.requestMatchers("/error").permitAll()`.
2. Replace `authenticationEntryPoint` (`sendError`) with a handler that writes the standard `ErrorResponse` JSON (401). Add an `AccessDeniedHandler` doing the same (403). This removes the ERROR-dispatch path for auth errors entirely.
3. `GlobalExceptionHandler` — add handlers returning `ErrorResponse` (with new optional `errors` map, see Section F):
   - `MethodArgumentNotValidException` → 400 with `errors: {field: message}`
   - `HandlerMethodValidationException` and `ConstraintViolationException` → 400
   - `HttpMessageNotReadableException` (malformed JSON, bad enum) → 400
   - `MethodArgumentTypeMismatchException`, `MissingServletRequestParameterException` → 400
   - `DataIntegrityViolationException` → 409 with a **generic** message (never the SQL text)
   - `NoResourceFoundException` → 404
   - `Exception` (fallback) → 500, log with stack trace, generic message to client.
**Done when:** all of the curl cases above return the correct 4xx JSON with the same `ErrorResponse` shape.

## A3. Any user can create a post with an arbitrary like count — Critical — CONFIRMED
**Where:** `PostCreateRequest.likes`, `PostService.createPost` (`.likes(request.getLikes() ...)`), `dashboard/page.tsx` ("Starting upvotes" input)
**Problem:** Vote manipulation on a civic platform. It also desyncs counts: `posts.likes` is seeded with the fake number but `likeCount` shown after `/likes/status` is `COUNT(*)` of real like rows, so the UI number jumps.
**Fix:** Delete `likes` from `PostCreateRequest`; `createPost` always starts at 0 (ES doc too). Remove the "Starting upvotes" field and `initialLikes` state from the frontend. If `@JsonIgnoreProperties(ignoreUnknown)` is default, old clients sending `likes` are harmlessly ignored — confirm.
**Done when:** `POST /api/posts` with `"likes": 9999` yields a post with `likes: 0`.

## A4. Liking a post twice returns 500 instead of being idempotent — High — VERIFY FIRST
**Where:** `LIkeService.likePost`, `LikeRepository`
**Problem:** The try/catch for `DataIntegrityViolationException` is meant to make a repeat like idempotent, but the `Like` insert is flushed at commit (or aborts the Postgres transaction), i.e. outside/after the catch, so the error escapes as a 500 (or `UnexpectedRollbackException`). `LikeAlreadyExistsException` exists and is mapped but is never thrown. The Mockito test cannot see this.
**Verify:** `curl -X POST .../api/posts/{id}/likes` twice with the same cookie → second call should currently fail.
**Fix:** Make the insert atomic and let the DB decide:
```java
@Modifying
@Query(value = """
  INSERT INTO likes (id, post_id, user_id, created_at)
  VALUES (gen_random_uuid(), :postId, :userId, :createdAt)
  ON CONFLICT (post_id, user_id) DO NOTHING
  """, nativeQuery = true)
int insertIfAbsent(UUID postId, UUID userId, Instant createdAt);
```
In `likePost`: `if (insertIfAbsent(...) == 1) { postRepository.incrementLikes(postId); publish LIKED event; }` then return the existing like row (`findByPostIdAndUserId`). Remove the catch block. Controller: return 201 when newly created, 200 when it already existed (or keep 201 — but never 500). Delete `LikeAlreadyExistsException` + its handler if no longer used.
`unlikePost` is already correct (it uses the deleted-row count) — keep.
**Done when:** double POST → same like id, `posts.likes` incremented once, one Kafka event.

## A5. Kafka error handler can retry forever and the DLT is likely broken — High — CONFIRMED (retry) / VERIFY FIRST (DLT)
**Where:** `Config/KafkaConsumerConfig.java`, topic configs
**Problem:**
1. `new ExponentialBackOff(1000, 2.0)` has no max elapsed time/attempts → a failing record (e.g. ES doc missing for a like event) is retried **forever** and blocks its partition; it never reaches the DLT.
2. `DeadLetterPublishingRecoverer` publishes to `<topic>.DLT` **on the same partition number**. Nothing creates `like-events.DLT` / `comment-events.DLT`; if the broker auto-creates them they get 1 partition and publishing to partition 3 fails → record dropped/stuck.
3. The generic template uses `JsonSerializer`; records that failed *deserialization* carry raw bytes and would be double-encoded.
**Fix:**
- `ExponentialBackOffWithMaxRetries(5)` (initial 1s, ×2, max 30s) — or `setMaxElapsedTime(60_000)`.
- Declare `NewTopic` beans for `like-events.DLT` and `comment-events.DLT` (6 partitions, same as source) **or** make the resolver return `new TopicPartition(topic + ".DLT", -1)`.
- Add `DeserializationException` to non-retryable exceptions; configure the DLT template so `byte[]` values use `ByteArraySerializer` (e.g. `DelegatingByTypeSerializer`).
- Remove unused `LikeEvent` imports in both Kafka config classes.
**Done when (manual test):** produce garbage bytes and a valid event for a non-existent post to `like-events`; both land in `like-events.DLT` within ~1 minute and later valid events keep flowing.

## A6. Deleting a comment that has replies drops the post's comment count by only 1 — High — CONFIRMED
**Where:** `CommentService.deleteComment`, `CommentCountConsumer`, `CommentEvent`
**Problem:** The DB cascade removes the whole reply subtree, but one `DELETED` event decrements the counter by 1. Counts drift upward permanently (the reconciliation job only looks at recently active posts and deletes leave no trace).
**Fix (DECISION D-1 default):** keep the async design, but make events carry the amount:
- Before deleting, count the subtree (`WITH RECURSIVE` native query, root included).
- Add `int delta` to `CommentDomainEvent` and `CommentEvent` (always 1 for CREATED).
- Consumer applies `commentCount = GREATEST(commentCount - :delta, 0)`; add repository method `decrementCommentCountBy(postId, delta)`.
- Combine with B12 (idempotent consumer).
*Alternative if Danger prefers simplicity:* update `posts.comment_count` synchronously in the same transaction as the insert/delete (it is Postgres data anyway) and keep Kafka only for downstream consumers.
**Done when:** root comment with 3 replies deleted → count drops by 4.

## A7. Opening comments makes the UI refetch them on every keystroke elsewhere — High — CONFIRMED
**Where:** `dashboard/page.tsx` (`showToast`), `components/CommentsSection.tsx` (`fetchRootComments` deps)
**Problem:** `showToast` is recreated on every render of `DashboardPage` and passed down as `onToast`. `fetchRootComments` is a `useCallback` depending on `onToast`, and a `useEffect` re-runs it whenever its identity changes. So: open a comments panel, type in the "Report Issue" title box (or trigger any toast) → page re-renders → comments refetch page 0, flash "Loading discussion…", lose expanded replies and pagination.
**Fix:** wrap `showToast` in `useCallback` (use a ref for the timeout) **and** in `CommentsSection` keep `onToast` in a ref so it is not a dependency. Clear the previous toast timer when a new toast fires (currently an old timeout can dismiss a newer toast early).
**Done when:** with a comments panel open, typing in the title box produces zero network requests.

## A8. Secrets are committed — High — CONFIRMED
**Where:** `application.yaml` (`application.security.jwt`), `docker-compose.yml` (Postgres user/password in two places)
**Fix:**
- JWT secret from env: `jwt: ${JWT_SECRET}` (no default). Decode it as Base64 (`Decoders.BASE64.decode`) instead of `String.getBytes()` (platform charset); require ≥ 256 bits and fail fast at startup if shorter.
- Compose reads `${POSTGRES_USER}`, `${POSTGRES_PASSWORD}`, `${POSTGRES_DB}`, `${JWT_SECRET}` from a git-ignored `.env`; add `.env.example` with placeholders; add `.env` to `.gitignore`.
- Tell Danger in your report: **the existing JWT secret and DB password are in git history — rotate them** (`openssl rand -base64 48`).

---

# GROUP B — Backend correctness, integrity, hardening

## B1. Like counters in Elasticsearch/Redis drift (non-idempotent, lossy) — High — CONFIRMED
**Where:** `ElasticsearchLikeConsumer`, `RedisLikeConsumer`, `KafkaLikeEventPublisher`
**Problem:** Both consumers apply `+1/-1` deltas: Kafka is at-least-once, so a redelivery double-counts. The publisher is fire-and-forget after commit — if Kafka is down the event is lost and ES `likes` (which drives the trending sort) is wrong forever. There is no repair path.
**Fix:**
- Consumers set the **absolute** value, read from Postgres (`posts.likes` by `event.postId()`) — idempotent and order-insensitive. ES: `ctx._source.likes = params.likes`; Redis: `SET`. Handle "post not found in Postgres" (deleted) by acking.
- Add a scheduled repair job (reuse the shape of `CommentCountReconciliationJob`): for posts with recent like activity, push the Postgres count to ES; plus the full reindex tool from B2.
- Remove the `decrement`-then-`set 0` race in the Redis consumer (resolved by absolute SET).

## B2. Post creation writes to Elasticsearch inside the DB transaction; no way to rebuild the index — High — CONFIRMED
**Where:** `PostService.createPost`
**Problem:** `esRepository.save` runs inside `@Transactional`. ES down → nobody can post (and the error is reported as a 400). If the later commit fails, an orphan ES doc remains. If the ES volume is wiped, the feed is empty although Postgres still has every post.
**Fix:**
- Publish a `PostCreatedEvent` (Spring event) and index in an `@TransactionalEventListener(AFTER_COMMIT)` — failure logs and is repairable, it must not fail the request.
- Add `PostIndexSyncService.reindexAll()` (batched by `id`, 500 at a time) and run it at startup when the ES index is empty but Postgres has posts (property-guarded: `exposeit.search.reindex-on-startup=true`). This is the "rebuildable from Postgres" guarantee.
- Use Spring's `org.springframework.transaction.annotation.Transactional` (not `jakarta.transaction`) in `PostService` and `RefreshTokenService`, consistent with the rest.

## B3. Feeds read counts from ES; the UI makes 1 extra request per post — High — CONFIRMED
**Where:** `PostService.get*` (all feed methods), `PostResponse`, `dashboard/page.tsx` (`PostCard` calls `/likes/status` per card)
**Problem:** `likes` in feeds comes from ES (eventually consistent) while `commentCount` comes from Postgres and like status from another endpoint → three sources of truth, and 20 posts = 20 extra HTTP calls + 40 queries on every refresh. Posts deleted from Postgres (future) would still show.
**Fix:** ES is for **ranking/search only**. Each feed method: ES returns ordered ids → one Postgres batch load (`findAllById` with author fetched; set `hibernate.default_batch_fetch_size: 50` or an `@EntityGraph` so categories/mediaFiles don't N+1) → map **in ES order**, drop ids missing in Postgres. `likes` and `commentCount` come from Postgres. Add `likedByMe` using one query: `SELECT l.postId FROM Like l WHERE l.userId = :uid AND l.postId IN :ids`. Feed endpoints take the current user (`Principal`). Frontend: use `post.likedByMe`/`post.likes` and **delete the per-card `/likes/status` effect**. Keep the `/likes/status` endpoint.

## B4. Missing input validation (500s, SQL error leaks, ES abuse) — High — CONFIRMED
**Where:** `PostCreateRequest`, `PostController`, `AuthRegister`, `AuthRequest`
- `title` `@Size(max=200)` (DB column is VARCHAR(200) → currently a SQL error leaked to the client); `description` `@Size(max=5000)`.
- `latitude` `@DecimalMin("-90") @DecimalMax("90")`, `longitude` ±180 (the geohash library throws on out-of-range, after the row is saved).
- `categories` `@Size(max=3)`; `mediaFiles` `@Size(max=10)`, each `@Size(max=2048)` and `https://` only (nothing renders them yet, but this field is a stored-XSS vector later). Frontend currently always sends `[]`.
- Controller: add `@Validated`; `page` `@Min(0)`, `size` `@Min(1) @Max(50)`; reject `(page+1)*size > 10000` (ES default result window → 500 today); `keyword` `@NotBlank @Size(max=100)`; `lat/lon` range-checked on `/nearby`; `categories` bound as `Set<PostCategory>` (invalid value → 400) and converted to names in the service.
- Negative `page` currently throws `IllegalArgumentException` from `PageRequest.of` → 500.

## B5. `PostController.createPost` catch-all leaks internals and mislabels errors — Medium — CONFIRMED
`catch (Exception e) → 400 "Error occurred: " + e.getMessage()`. Remove the try/catch and let `GlobalExceptionHandler` (A2) answer. Infra failures must not look like client errors.

## B6. Registration: wrong status codes, race, case-sensitive identities, weak rules — High — CONFIRMED
**Where:** `AuthController.register`, `AuthenticationService.register`, `AuthRegister`, `User`
- `catch (RuntimeException) → 409` turns *any* failure (DB down, NPE) into "409 Conflict" with the raw exception message. Introduce `UserAlreadyExistsException` (→ 409 via handler) and delete the try/catch. The check-then-insert has a race; also map `DataIntegrityViolationException` on save to the same 409.
- `Danger` and `danger` (and `Danger `) can both register (case-sensitive unique constraint, no trim) → impersonation on a platform about accountability, and the frontend's case-insensitive `isOwner` disagrees with the backend. **Fix:** trim username; lowercase email; look up with case-insensitive match (`findByUserNameIgnoreCase`); migration **V7** adds `CREATE UNIQUE INDEX uq_users_user_name_lower ON users (lower(user_name));` (check for existing duplicates first; report if any).
- Validation: `userName` `@Pattern("^[A-Za-z0-9_]{3,30}$")` (also what `@mentions` expect — `\w+`), `email` `@Size(max=255)`, `password` `@Size(min=8, max=72)` (BCrypt ignores/limits beyond 72 bytes).
- Make the whole auth controller return the standard `ErrorResponse` JSON on errors (today it mixes plain-text bodies and JSON) and return small JSON on success (see F: login returns `{userName, role}`).

## B7. Auth cookies: no `Secure`, no explicit `SameSite` — Medium — CONFIRMED
**Where:** `AuthenticationService.createTokenCookie`
CSRF protection is disabled and auth is cookie-based, so `SameSite` is the CSRF defence. `jakarta.servlet.http.Cookie` cannot set it. **Fix:** build cookies with `ResponseCookie` (`httpOnly(true)`, `sameSite("Lax")`, `secure(${application.security.cookie-secure:false})`, `path("/")`, `maxAge`) and add via `Set-Cookie` header. Also make `JwtExpiration` / `RefreshExpiration` `Long` (a 30-day value overflows `Integer` and breaks startup). **Do NOT** narrow the refresh cookie `Path` to `/api/auth`: the Next `middleware` reads it at other paths.

## B8. JWT filter blocks auth endpoints and swallows errors — Medium — CONFIRMED
**Where:** `JWTAuthenticationFilter`
- It runs for `/api/auth/**` and returns a plain-text 401 "Token Expired" for a stale `access_token` cookie *before* the controller runs — so `/auth/refresh` and `/auth/logout` can be blocked by the very cookie they exist to replace.
- **Fix:** `shouldNotFilter` returns true for `/api/auth/`; on any `JwtException` (expired included) clear the context and continue the chain (the entry point from A2 produces the 401 JSON). Replace `System.out.println` with a logger at debug.
- Remove the redundant `@CrossOrigin` on `AuthController` (global CORS config exists); make allowed origins configurable (`${app.cors.allowed-origins:http://localhost:3000}`).

## B9. Refresh tokens: single device, race, logs users out on server hiccups — Medium — CONFIRMED
**Where:** `RefreshTokenService`, `RefreshToken`, `AuthController.refreshToken`, `V5`
- `user_id` is UNIQUE and `createRefreshToken` deletes the previous token → logging in on a second browser/phone silently kills the first session. **(D-2)** migration **V9** drops the unique constraint (`refresh_token_user_id_key`), entity becomes `@ManyToOne`, logout deletes only the presented token; add a scheduled cleanup of expired rows.
- `createRefreshToken` does find → delete → flush → save without a transaction: concurrent logins can hit the unique constraint → 500. Annotate `@Transactional`.
- `AuthController.refreshToken` catches `Exception`, **deletes the refresh token** and returns `e.getMessage()` — a transient DB error therefore logs the user out and leaks text. Introduce `InvalidRefreshTokenException` (not found / expired → 401 + clear cookies); let anything else become a 500 **without** touching the token.
- Optional hardening (do last): rotate the refresh token on every `/refresh`; store a SHA-256 hash of the token instead of the raw value.

## B10. Rate limiter can lock a user out forever; no brute-force protection — Medium — CONFIRMED
**Where:** `CommentRateLimiter`, `AuthController`
- `INCR` then a separate `EXPIRE`: if the process dies between them the key has no TTL and the user is blocked permanently. Replace with the atomic `setIfAbsent(key, "1", Duration.ofSeconds(2))` (same 1-per-2s semantics).
- Create a small reusable `RateLimiter` (Lua script or `SET NX EX` + counter) in `Global/` and apply it to `/auth/login` (e.g. 10 attempts / 15 min per IP+username) and `/auth/register` (per IP); respond 429 with `Retry-After`. Optional: cap like/unlike toggles per user.

## B11. Comment depth cap is wrong; `findAncestorAtDepth` is dead code — Low — CONFIRMED
**Where:** `CommentService.createComment`
When the parent is already at `MAX_DEPTH`, the loop never runs, so the reply is attached to that parent but stored with the parent's own depth (child depth == parent depth). **Fix:** when `parent.getDepth() + 1 > MAX_DEPTH`, attach the reply to `parent.getParentComment()` (flatten to a sibling) and set `depth = MAX_DEPTH`. Delete the dead helper. Also: missing post should throw `PostNotFoundException` (not `CommentNotFoundException`).

## B12. Comment-count pipeline: dedupe ordering, reconciliation gaps — Medium — CONFIRMED
**Where:** `CommentCountConsumer`, `CommentCountReconciliationJob`, `PostRepository.findPostIdsWithRecentActivity`
- Consumer marks the event processed in Redis **before** the DB update; if the update throws, the retry is skipped and the count is lost. **Fix:** migration **V8** adds `processed_events(event_id UUID PRIMARY KEY, processed_at TIMESTAMP NOT NULL DEFAULT now())`; consumer (one `@Transactional`) does `INSERT ... ON CONFLICT DO NOTHING`, and only if 1 row was inserted applies the delta. Scheduled cleanup of rows older than 7 days. Remove the Redis dedupe key.
- `findPostIdsWithRecentActivity` is a correlated `OR EXISTS(...)` over all posts (full scan every 5 min). Rewrite as a `UNION` of three indexed lookups (`posts.created_at`, `comments.created_at`, `likes.created_at >= :since`) and add those indexes in **V7**. Run each `reconcileCommentCount` in its own transaction (today one failed statement poisons the whole `@Transactional` loop).
- Deletes leave no trace for the "recent activity" query: add a once-daily full reconcile (single `UPDATE posts SET comment_count = (...) WHERE comment_count IS DISTINCT FROM (...)`).

## B13. Comment API gaps — Medium — CONFIRMED
**Where:** `CommentController`, `CommentService`, `CommentRepository`, `CommentResponse`
- `DELETE /posts/{postId}/comments/{commentId}` and `GET .../{commentId}/replies` ignore `postId`; verify the comment belongs to that post (404/400 otherwise).
- `CommentResponse` has no reply count, so the UI shows "View replies" on leaf comments. Add `int replyCount` (one grouped query for the ids on the page; no N+1). `replies` field stays (always empty list) for compatibility.
- Returning Spring's `Page` directly triggers Spring Data's unstable-`PageImpl`-serialization warning and ties the frontend to its shape. Introduce `PagedResponse<T>(content, number, size, totalElements, totalPages, last)` — same field names the frontend reads today.
- Add an explicit `countQuery` to `findRootCommentsByPostId` (it uses `JOIN FETCH`; derived count queries are fragile — VERIFY FIRST that page 0 with `totalElements` works).
- Add tie-breaker `ORDER BY c.createdAt DESC, c.id DESC` (roots) / `ASC, id ASC` (replies). Frontend must also de-duplicate by `id` when appending pages (new local comment + "load more" otherwise duplicates rows).

## B14. Kafka publish can hang the request thread for 60 s — Medium — CONFIRMED
`KafkaTemplate.send` blocks on metadata for `max.block.ms` (default 60 s) inside the after-commit hook, so a Kafka outage stalls like/comment requests. Add producer properties in `application.yaml`: `max.block.ms: 2000`, `request.timeout.ms: 5000`, `delivery.timeout.ms: 10000`.

## B15. Search/feed query quality — Medium — CONFIRMED
- `PostElasticSearchRepository.searchByKeyword` interpolates the raw keyword into a JSON string via `?0` (quotes/backslashes can break or alter the query — VERIFY FIRST with keyword `a"b\c`). Rewrite with `NativeQuery` + `multiMatch` builder.
- `/posts/trending` sorts by `likes` only → ties paginate unpredictably. Sort `likes DESC, createdAtEpoch DESC`.
- `/posts/nearby/trending` (name) actually returns *recent* posts within a ~117 × 58 km geohash-4 block with no distance filter. Rename to `/posts/nearby`, **keep the old path as an alias** for one release, and move to a real `geo_point` + `geo_distance` query with `radiusKm` (default 10, max 100). This changes the ES mapping → requires the reindex tool from B2; do it after B2.
- `mapDocToResponse` NPEs if `categories` is null on an old document; null-guard.

## B16. `User.getAuthorities()` has no `ROLE_` prefix — Medium (forward-looking) — CONFIRMED
Returns `"USER"`/`"ADMIN"`, so `hasRole("ADMIN")` / `@PreAuthorize("hasRole('ADMIN')")` will never match — this will bite the moment moderation/government features are built. Return `"ROLE_" + role.name()`.

## B17. Misc backend hygiene — Low
- `spring.jpa.open-in-view: false` (run the test suite + manual smoke after).
- `show-sql` / `format_sql` only in a `local` profile.
- `spring.jpa.properties.hibernate.jdbc.time_zone: UTC` (timestamps are `TIMESTAMP` without zone; Hibernate `Instant` values can shift if JVM and DB session zones differ). New columns in V7+ should use `TIMESTAMPTZ`.
- `management.endpoint.health.show-details: when-authorized` — currently public and lists infra status.
- `@Data` on JPA entities (`User`, `RefreshToken`, `Like`): `toString`/`equals` include the password hash and every field. Use `@Getter @Setter`.
- **D-3:** remove `CommentCacheInvalidationConsumer` (deletes a Redis key that nothing ever writes). `MentionUtils` is unused outside its test — leave it, add a `// TODO(mentions)` note. `AccountStatus` and the commented-out `status` field in `User` are dead — leave or delete, but don't half-wire.
- `post_media_urls.mediaFiles` is a bag with no order column; add a `position` column + `@OrderColumn` in V7 if media ordering ever matters (optional).

---

# GROUP C — Frontend bugs (behaviour, not redesign)

## C1. Error handling can crash the page and shows useless messages — High — CONFIRMED
`login/register` do `setError(err.response?.data ...)`; if the body is JSON (validation errors, any `ErrorResponse`) React throws "Objects are not valid as a React child". Elsewhere `e instanceof Error ? e.message` yields "Request failed with status code 400" instead of the server message.
**Fix:** one helper `getErrorMessage(err: unknown): string` in `src/lib/errors.ts`: handles string bodies, `{message}`, `{errors: {...}}` (join), network error ("Can't reach server"), 429 ("Too many requests, slow down"), fallback. Use it in login, register, feed, post creation, comments, likes.

## C2. Replying before expanding replies hides all existing replies — Medium — CONFIRMED
**Where:** `CommentsSection.tsx` → `handleSendReply`
It sets `repliesLoaded = true` after pushing only the new reply into an empty local list, so earlier replies are never fetched. **Fix:** if replies weren't loaded, fetch them first (or refetch after posting) and then show; use `replyCount` (B13) for the "View N replies" label and hide the button when 0.

## C3. Search fires on every keystroke, races, and ignores out-of-order responses — Medium — CONFIRMED
`fetchFeed` depends on `searchQuery`, so the effect re-runs per keystroke (plus Enter/Search button also fetch). Use a separate `submittedQuery` (set on Enter/Search click, or debounce 300 ms) and an `AbortController` / request counter so a slow older response can't overwrite a newer one. Same protection for filter toggles and mode switches.

## C4. Map picker issues — Medium — CONFIRMED
**Where:** `MapPicker.tsx`, `dashboard/page.tsx`
- The picker's inner div is `300px` tall inside a `h-52` (208 px) wrapper → the map spills over the "Active pin" bar. Use `height: 100%` and `overflow-hidden` on the wrapper.
- The "report location" and the "nearby feed location" are the same state, so every map click refetches the Nearby feed, and posting without clicking silently uses a hard-coded default (30.7699, 76.5756). **Fix:** separate `reportLocation` (null until the user picks a pin → disable Submit and show a hint) from `feedLocation` (browser geolocation with permission prompt, falling back to the default).
- `LocationMarker` is declared inside `MapPicker` (new component identity every render); move it out.
- Marker icons load from `unpkg.com` at runtime; import the images from `leaflet/dist/images` so they work offline/behind CSP.

## C5. Wrong product copy on landing page — Low — CONFIRMED
`app/page.tsx` says "Student Project Verification … academic projects" (copy from another project). Replace with ExposeIT copy; fix `metadata.description` ("You will see soon!") in `layout.tsx`.

## C6. Nested comment indentation compounds and breaks on phones — Low/Medium — CONFIRMED
Each nested `CommentNode` adds `ml-4/6 + pl-3` inside its parent's box, so depth 5 is ~180 px+ of indent; `visualDepth` only toggles indent on/off, it caps nothing. Cap visual nesting at 2–3 levels (flatten deeper replies, keep the "replying to @user" label).

## C7. Stale counts and silent failures — Medium — CONFIRMED
- Comment count on the card never updates after adding/deleting comments (and the backend count is async). Lift count state: `CommentsSection` reports `delta` to `PostCard`, which adjusts a local `commentCount`.
- `PostCard` initialises like state once from props; a feed refresh doesn't update it. Derive from props (with optimistic override) once B3 lands.
- Like rollback on error is silent → toast via `getErrorMessage`.
- Remove duplicate `timeAgo` implementations → `src/lib/time.ts`.

## C8. Current username comes from `localStorage` — Medium — CONFIRMED
The owner check (delete buttons) depends on `exposeit_username` written at login; cleared storage or a second browser → logged in but no delete buttons. **Fix:** new `GET /api/auth/me` (Section F) and a `useCurrentUser` hook/context fed by it (and by the login response). Remove all `localStorage` use for identity. Compare usernames case-insensitively only if the backend still allows it; after B6, exact compare is fine.

## C9. Next.js file conventions — Low — VERIFY FIRST
`frontend/AGENTS.md` warns this Next version differs from training data. Read `node_modules/next/dist/docs/` about `middleware`; if `middleware.ts` is deprecated in favour of `proxy.ts`, rename `src/middleware.ts` → `src/proxy.ts` and export `proxy`. Inline `@import` of Google Fonts in `dashboard/page.tsx` should become `next/font` (layout loads Inter, dashboard uses Instrument Sans + Playfair — pick one set).

---

# GROUP D — Infra, config, tests

## D1. docker-compose — Medium
- **Typo:** `KAFKA_ADVERTISED_LISTENER` → `KAFKA_ADVERTISED_LISTENERS` (VERIFY FIRST: check the broker log for the advertised listeners; the broker likely advertises a container hostname and only works by accident).
- A backend started from the IDE (`localhost:9092` default in `application.yaml`) cannot work today because the broker advertises its internal name. Add a second listener: `EXTERNAL://:29092`, advertised `EXTERNAL://localhost:29092`, protocol map `EXTERNAL:PLAINTEXT`, publish `29092`; containers keep using `kafka:9092`.
- Bind published ports to loopback: `127.0.0.1:5432:5432`, `127.0.0.1:6379:6379`, `127.0.0.1:9200:9200` (Redis has no password and ES has security disabled — reachable from the LAN today).
- Put Kibana behind `profiles: ["debug"]`; drop the `-amd64` suffix on the ES image (forces emulation on ARM).
- Secrets via `.env` (A8).

## D2. application.yaml defaults/profiles — Low
`SPRING_DATASOURCE_*` have no defaults (app can't start outside compose); ES default is the docker hostname while Redis/Kafka default to `localhost`. Add `application-local.yaml` (localhost defaults, show-sql on) and document `SPRING_PROFILES_ACTIVE=local`.

## D3. Backend Dockerfile — Low
Cache dependencies (`COPY pom.xml` → `mvn -B dependency:go-offline` → copy `src`), run as a non-root user, add `-XX:MaxRAMPercentage=75`.

## D4. Tests — High
- `ExposeItApplicationTests.contextLoads` requires live Postgres/ES/Kafka/Redis and has no test config → fails on any machine without the stack. Replace with a Testcontainers-based integration base class (Postgres, Redis, Kafka, ES) and tag integration tests so `mvn test` stays fast and `mvn verify -Pintegration` runs them.
- Add integration tests (MockMvc/`TestRestTemplate` against the **real** security filter chain):
  1. wrong password → 401 JSON `Invalid Credentials`, no refresh attempt (backend side of A1)
  2. register with blank/invalid fields → 400 with `errors` map (A2); duplicate username differing only by case → 409 (B6)
  3. like the same post twice → one row, `posts.likes == 1`, one event (A4)
  4. delete a comment with 3 replies → `comment_count` decreases by 4 (A6); same event delivered twice → applied once (B12)
  5. expired/invalid `access_token` cookie + valid `refresh_token` → `/auth/refresh` still succeeds (B8)
  6. login on two clients → both refresh tokens remain valid (B9)
  7. feed response has `likes`, `commentCount`, `likedByMe` from Postgres and no N+1 (assert query count ≤ 5) (B3)
  8. poison message → lands in DLT, partition keeps flowing (A5)
  9. rate limiter key always has a TTL (B10)
  10. ES wiped → startup reindex restores feed (B2)
- Frontend: add Vitest + React Testing Library tests for the axios interceptor (A1) and `getErrorMessage` (C1).

## D5. New migrations summary
- **V7** — unique `lower(user_name)`; indexes `posts(created_at)`, `comments(created_at)`, `likes(created_at)`; (optional) `post_media_urls.position`.
- **V8** — `processed_events`.
- **V9** — `refresh_token`: drop unique on `user_id`.

---

# GROUP E — API gaps the feed-style frontend will need (do AFTER A–D are verified)

Small, additive endpoints so the new frontend does not need workarounds:
- `GET /api/auth/me` → `{ userName, role }`
- `GET /api/posts/{id}` (single post page, same shape as feed items incl. `likedByMe`)
- `DELETE /api/posts/{id}` (author only; removes Postgres row, ES doc, cascades likes/comments)
- `GET /api/users/{userName}` (public profile: userName, bio, createdAt, post count) and `GET /api/users/{userName}/posts` (paged)
- Feed endpoints return `PagedResponse<PostResponse>` **or** keep the bare list plus an `X-Has-Next` header (pick one, document it) so the UI can paginate / infinite-scroll.

---

# SECTION F — Contract changes (everything else must stay as-is)

| Item | Change |
|---|---|
| `ErrorResponse` | add nullable `errors: Map<String,String>` (field → message); `message` stays a single readable string |
| `POST /api/auth/login` | success body becomes JSON `{ "userName": "...", "role": "USER" }` (cookies as before) |
| `POST /api/auth/register`, `/refresh`, `/logout` | success body becomes JSON `{ "message": "..." }`; errors are `ErrorResponse` JSON (no plain text) |
| `PostCreateRequest` | **remove** `likes` |
| `PostResponse` | add `likedByMe: boolean`; `likes`/`commentCount` now both from Postgres |
| `CommentResponse` | add `replyCount: int` |
| Comment list | `PagedResponse` with fields `content, number, size, totalElements, totalPages, last` |
| `GET /api/posts/nearby/trending` | alias kept; canonical path `/api/posts/nearby` (+ optional `radiusKm`) |
| Kafka `CommentEvent` / `CommentDomainEvent` | add `delta: int` |

---

# SECTION G — Out of scope (do not start)

Media upload/storage, email verification / password reset, notifications & real `@mention` handling, admin moderation, real "trending" algorithm (time-decay), ExposeIT's differentiating features (verification, prioritisation, government engagement), frontend visual redesign, renaming the capitalised Java package directories or the `Servicde` / `LIkeService` / `LIkeController` typos (cosmetic; separate PR if wanted).

---

# SECTION H — Final verification script (run and paste the output in your report)

```bash
# A1/A2 — error shapes
curl -i -X POST localhost:8080/api/auth/login -H 'Content-Type: application/json' -d '{"userName":"nobody","password":"wrongpass1"}'   # 401 JSON
curl -i -X POST localhost:8080/api/auth/register -H 'Content-Type: application/json' -d '{"userName":" ","email":"x","password":""}'     # 400 JSON with errors map
curl -i -b cookies.txt localhost:8080/api/posts/not-a-uuid/likes/status                                                                  # 400 JSON

# A3 — fake likes ignored
curl -s -b cookies.txt -X POST localhost:8080/api/posts -H 'Content-Type: application/json' \
  -d '{"title":"t","description":"d","latitude":30.7,"longitude":76.5,"categories":["OTHER"],"likes":9999}'                              # likes == 0

# A4 — idempotent like
curl -s -b cookies.txt -X POST localhost:8080/api/posts/$POST/likes; curl -s -b cookies.txt -X POST localhost:8080/api/posts/$POST/likes # no 500, count 1

# A6 — comment subtree delete: create root + 3 replies, wait 3s, delete root, wait 3s, GET feed -> commentCount back to previous value
# A5 — poison messages -> DLT: use kafka-console-producer into like-events, then kafka-console-consumer on like-events.DLT
# B2 — docker compose down -v only the esdata volume, restart backend, GET /api/posts/trending returns posts again
```

When done, send back: the per-issue report (Section 0 rule 6), the list of new migrations, and the Maven + `npm run build` + `npm run lint` outputs.
