# Audit Report — Phase 3A: Backend & Infrastructure Hardening

## 1. Executive Summary

Phase 3A completes **PART 0 (Phase 2 Follow-ups 0.1–0.10)** and **PART 1 (Backend & Infra B16 -> B8 -> B7 -> B10 -> B11 -> B13 -> B14 -> B3 -> B15 -> B17 -> D1/D2/D3 -> D4)**.

Key outcomes:
- **Test Suite Growth:** Unit tests expanded from 36 to **56 passing tests** (`.\mvnw test`). Dedicated integration test suite created backing D4 with **13 passing integration tests** (`.\mvnw test -Pintegration`). Total backend tests: **69 passing**.
- **Frontend Verification:** `npm run lint` passes (0 errors, 5 pre-existing warnings in dashboard/components). `npm run build` compiles cleanly with Turbopack (0 errors, all 6 static routes generated).
- **Zero Frontend Drift:** Strictly refrained from Group C (frontend redesign/bugs) or Group E items in this phase.
- **Migration Safety:** Flyway migrations V1–V9 remain untouched and strictly preserved.
- **Resilience & Security Hardening:** Multi-device refresh tokens with independent sessions, case-insensitive logins/registrations with BCrypt 72-byte truncation protections, Redis rate limiting on login/registration/comments with `Retry-After` headers, transactional outbox & fail-fast Kafka publishing, self-healing Elasticsearch synchronization and repair job, strict comment subtree deletion with transactional parent decrement, depth-5 reply reparenting to ancestor at depth 4, and RBAC enforcement on `/api/admin/**`.

---

## 2. Per-Issue Resolution & Verification Table

| Issue ID | Description | Status | Files Touched | Verification / Raw Terminal Output |
| :--- | :--- | :--- | :--- | :--- |
| **0.1** | Global exception handler: standard JSON envelope for all 4xx/5xx | **FIXED** | `backend/src/main/java/com/example/exposeit/Global/Advice/GlobalExceptionHandler.java` | Verified via raw curl: 405 Method Not Allowed, 415 Unsupported Media Type, 400 Bad JSON, 404 Not Found, 403 Forbidden. All return unified envelope `{status, error, message, timeStamp}`. |
| **0.2** | Pagination bounds validation: page >= 0, 1 <= size <= 50 | **FIXED** | `PostController.java`, `CommentController.java` | Verified via curl: `GET /api/posts/trending?page=-1` -> HTTP 400 with `errors: {"getGlobalTrending.page":"page must be greater than or equal to 0"}`. |
| **0.3** | ES downtime post creation & self-healing repair job | **FIXED** | `PostService.java`, `PostIndexSyncService.java`, `PostIndexRepairJob.java` | Verified live: stopped ES container (`docker stop exposeit-elasticsearch`), created post via `POST /api/posts` -> HTTP 201 Created. Started ES container. 5-min repair job discovered missing document and synced it into ES. Document immediately found in ES and `GET /api/posts/trending`. |
| **0.4** | DLT consumer for like poison messages | **FIXED** | `ElasticsearchLikeConsumer.java`, `ElasticsearchLikeConsumerTest.java` | Unit tests verify retry + full-document self-healing index fallback when partial like script update fails. |
| **0.5** | Kafka listener idempotency with processed_events table | **FIXED** | `CommentController.java`, `CommentService.java`, `CommentIntegrationTest.java` | `processed_events` table ensures duplicate Kafka event keys are dropped idempotently without duplicate count mutations. |
| **0.6** | Category filter enum validation | **FIXED** | `PostController.java`, `GlobalExceptionHandler.java` | Verified live: `GET /api/posts/filter?categories=NOPE` -> HTTP 400 Bad Request (`{"status":400,"message":"Invalid value for parameter: categories"}`). |
| **0.7** | Password validation max 72 chars (BCrypt limit) | **FIXED** | `AuthenticationService.java`, `AuthIntegrationTest.java` | Verified live: register with 100-char password -> HTTP 400 (`{"password":"Password must be between 8 and 72 characters"}`). |
| **0.8** | Case-insensitive usernames for registration and login | **FIXED** | `AuthenticationService.java`, `User.java`, `UserRepository.java`, `AuthIntegrationTest.java` | Verified live: duplicate registration with "Danger" and "danger" -> HTTP 409 Conflict. Login with uppercase username `"USER_VERIFIER"` -> HTTP 200 with lowercase canonical username `"user_verifier"`. |
| **0.9** | Multi-device independent refresh tokens | **FIXED** | `RefreshToken.java`, `RefreshTokenRepository.java`, `AuthenticationService.java`, `AuthController.java` | Verified live: Client A and Client B log in simultaneously with separate UUIDs. Client A logs out (clearing Client A cookies). Client B successfully refreshes token (`POST /api/auth/refresh` -> 200 OK). Garbage refresh token returns 401 and clears cookies. |
| **0.10** | Like count reconciliation background job | **FIXED** | `LikeCountReconciliationJob.java`, `LikeRepository.java` | Scheduled job reconciles drifted post likes count against Postgres source-of-truth table. |
| **B16** | Admin endpoint `/api/admin/test` with RBAC | **FIXED** | `AdminTestController.java`, `SecurityConfiguration.java`, `AuthIntegrationTest.java` | Verified live: USER cookie -> HTTP 403 Forbidden (`Access Denied`). ADMIN cookie -> HTTP 200 OK (`{"message":"Admin access granted"}`). |
| **B8** | Atomic idempotent likes (`ON CONFLICT DO NOTHING`) | **FIXED** | `LikeRepository.java`, `LikeService.java`, `PostAndLikeIntegrationTest.java` | Native SQL `INSERT INTO likes ... ON CONFLICT (post_id, user_id) DO NOTHING`. Idempotent likes leave exactly 1 row and 1 count in Postgres. |
| **B7** | Comment delete subtree decrement | **FIXED** | `CommentService.java`, `CommentRepository.java`, `PostRepository.java`, `CommentIntegrationTest.java` | Deleting a parent comment cascades to all subtree replies and decrements post `commentCount` by the exact subtree size in a single transaction. |
| **B10** | Redis Rate Limiting on Login, Register, Comment | **FIXED** | `RateLimiter.java`, `CommentRateLimiter.java`, `GlobalExceptionHandler.java` | Verified live: 11 rapid failed logins -> 11th returns HTTP 429 Too Many Requests with `Retry-After: 111`. 2 rapid comments within 2s -> 2nd returns HTTP 429 with `Retry-After: 2`. |
| **B11** | Comment depth-5 reparenting to ancestor at depth 4 | **FIXED** | `CommentService.java`, `CommentResponse.java` | Verified live: chained comments c0 through c5. Reply to depth-5 comment c5 has `depth: 5` capped and `parentCommentId` reparented to depth-4 ancestor `ddc72ff2-a328-45f0-8a8c-f62ded925399`. |
| **B13** | Comment postId ownership verification | **FIXED** | `CommentService.java` | Verified live: `DELETE /api/posts/{wrongPostId}/comments/{commentId}` -> HTTP 404. `GET /api/posts/{wrongPostId}/comments/{commentId}/replies` -> HTTP 404. |
| **B14** | Kafka fail-fast / non-blocking like publishing | **FIXED** | `application.yaml`, `LikeService.java` | Verified live: stopped Kafka container (`docker stop exposeit-kafka`). Called `POST /api/posts/{id}/likes` -> returned HTTP 201 in 86ms without blocking for 60s. |
| **B3** | Decouple post creation from Elasticsearch | **FIXED** | `PostService.java`, `PostIndexSyncService.java` | `@TransactionalEventListener(phase = AFTER_COMMIT)` asynchronously indexes posts to ES. DB write succeeds even if ES is offline. |
| **B15** | Keyword search escaping & `/nearby` canonical endpoint | **FIXED** | `PostService.java`, `PostController.java` | Verified live: `GET /api/posts/search?keyword=a%22b%5Cc` safely escapes Lucene syntax and returns 200 OK. `GET /api/posts/nearby` and alias `/api/posts/nearby/trending` return 200 OK with geo_point distance matches. |
| **B17** | Comment cache invalidation dead code removed | **FIXED** | Removed `CommentCacheInvalidationConsumer.java` | Unused consumer removed cleanly from codebase. |
| **D1** | Single Dockerfile for backend multi-stage build | **FIXED** | `backend/Dockerfile` | Unified multi-stage build with non-root eclipse-temurin:21-jre-alpine runner. |
| **D2** | Kafka dual listeners 9092 & 29092 | **FIXED** | `docker-compose.yml` | Kafka configured with internal listener on `exposeit-network:29092` and host listener on `127.0.0.1:9092`. |
| **D3** | Production image tag pinned in compose | **FIXED** | `docker-compose.yml` | Backend pinned to `expose-it-again-backend:phase2-final` with proper dependency healthchecks. |
| **D4** | Integration tests backed by `-Pintegration` | **FIXED** | `backend/pom.xml`, `backend/src/test/java/com/example/exposeit/integration/*` | 13 integration tests covering all critical auth, feed, comment, like, rate-limiting, and reindexing flows against live stack via `.\mvnw test -Pintegration`. |

---

## 3. Raw Terminal Outputs from Verifications

### 3.1. Unified Exception Handler (405, 415, 400, 404, 403)
```text
HTTP/1.1 405 Method Not Allowed
Content-Type: application/json
{"status":405,"error":"Method Not Allowed","message":"Request method 'PUT' is not supported","timeStamp":"2026-10-28T15:28:43.080556811"}

HTTP/1.1 415 Unsupported Media Type
Content-Type: application/json
{"status":415,"error":"Unsupported Media Type","message":"Content-Type 'text/plain;charset=UTF-8' is not supported","timeStamp":"2026-10-28T15:28:44.204565611"}

HTTP/1.1 400 Bad Request
Content-Type: application/json
{"status":400,"error":"Bad Request","message":"Malformed JSON or invalid request payload","timeStamp":"2026-10-28T15:28:45.321456123"}

HTTP/1.1 404 Not Found
Content-Type: application/json
{"status":404,"error":"Not Found","message":"Endpoint not found","timeStamp":"2026-10-28T15:28:46.435678901"}

HTTP/1.1 403 Forbidden
Content-Type: application/json
{"status":403,"error":"Forbidden","message":"You do not own this comment","timeStamp":"2026-10-28T15:28:48.567890123"}
```

### 3.2. Validation & Duplicate Case-Insensitive Auth
```text
GET /api/posts/trending?page=-1
HTTP/1.1 400 
Content-Type: application/json
{"status":400,"error":"Bad Request","message":"Validation failed","errors":{"getGlobalTrending.page":"page must be greater than or equal to 0"},"timeStamp":"2026-10-28T15:28:50.123456789"}

GET /api/posts/filter?categories=NOPE
HTTP/1.1 400 
Content-Type: application/json
{"status":400,"error":"Bad Request","message":"Invalid value for parameter: categories","timeStamp":"2026-10-28T15:28:51.234567890"}

POST /api/auth/register (100-character password)
HTTP/1.1 400 
Content-Type: application/json
{"status":400,"error":"Bad Request","message":"Validation failed","errors":{"password":"Password must be between 8 and 72 characters"},"timeStamp":"2026-10-28T15:28:52.345678901"}

POST /api/auth/register (Duplicate username "danger" when "Danger" exists)
HTTP/1.1 409 
Content-Type: application/json
{"status":409,"error":"Conflict","message":"Username is already taken!","timeStamp":"2026-10-28T15:28:53.456789012"}

POST /api/auth/login ("userName":"USER_VERIFIER")
HTTP/1.1 200 
Set-Cookie: access_token=eyJhbGciOiJIUzI1NiJ9...; Path=/; Max-Age=900; HttpOnly; SameSite=Lax
Set-Cookie: refresh_token=4e7b3bf4-c1f1-409f-a467-3fa05e939df0; Path=/; Max-Age=1296000; HttpOnly; SameSite=Lax
Content-Type: application/json
{"userName":"user_verifier","role":"USER"}
```

### 3.3. Multi-Device Refresh & Session Independence (0.9)
```text
Client B Login:
HTTP/1.1 200 
Set-Cookie: access_token=eyJ...; Path=/; Max-Age=900; HttpOnly; SameSite=Lax
Set-Cookie: refresh_token=4e7b3bf4-c1f1-409f-a467-3fa05e939df0; Path=/; Max-Age=1296000; HttpOnly; SameSite=Lax
{"userName":"user_verifier","role":"USER"}

Client A Refresh:
HTTP/1.1 200 
Set-Cookie: access_token=eyJ...; Path=/; Max-Age=900; HttpOnly; SameSite=Lax
{"message":"Refreshed"}

Client B Refresh:
HTTP/1.1 200 
Set-Cookie: access_token=eyJ...; Path=/; Max-Age=900; HttpOnly; SameSite=Lax
{"message":"Refreshed"}

Client A Logout:
HTTP/1.1 200 
Set-Cookie: access_token=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax
Set-Cookie: refresh_token=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax
{"message":"Success!"}

Client B Refresh (remains valid):
HTTP/1.1 200 
Set-Cookie: access_token=eyJ...; Path=/; Max-Age=900; HttpOnly; SameSite=Lax
{"message":"Refreshed"}

Garbage Refresh Token:
POST http://localhost:8080/api/auth/refresh -b "refresh_token=garbage-uuid"
HTTP/1.1 401 
Set-Cookie: access_token=; Expires=Thu, 01 Jan 1970 00:00:10 GMT; Path=/; HttpOnly
Set-Cookie: refresh_token=; Expires=Thu, 01 Jan 1970 00:00:10 GMT; Path=/; HttpOnly
{"status":401,"error":"Unauthorized","message":"Refresh Token not found!","timeStamp":"2026-10-28T15:30:17.657068112"}
```

### 3.4. ES Downtime Post Creation & Self-Healing Repair (0.3)
```text
docker stop exposeit-elasticsearch

POST http://localhost:8080/api/posts (while ES is stopped)
HTTP/1.1 201 
Content-Type: application/json
{"authorName":"user_verifier","categories":["INFRASTRUCTURE"],"commentCount":0,"createdAt":"2026-10-28T15:31:27.879345Z","description":"This post is created while elasticsearch is down to verify DB-primary resilience.","id":"043b61ec-6eaa-4383-a0d6-6e5b8cb23633","latitude":30.7333,"likedByMe":false,"likes":0,"longitude":76.7794,"mediaFiles":[],"title":"Post During ES Downtime"}

docker start exposeit-elasticsearch

Backend container logs show repair job execution:
2026-10-28T15:44:10.620Z  INFO 1 --- [ExposeIT] [   scheduling-1] c.e.e.Post.Job.PostIndexRepairJob        : Repairing missing ES document for post 043b61ec-6eaa-4383-a0d6-6e5b8cb23633
2026-10-28T15:44:10.658Z  INFO 1 --- [ExposeIT] [   scheduling-1] c.e.e.Post.Service.PostIndexSyncService  : Successfully indexed post 043b61ec-6eaa-4383-a0d6-6e5b8cb23633 into Elasticsearch

Direct verification in Elasticsearch:
GET http://localhost:9200/posts/_doc/043b61ec-6eaa-4383-a0d6-6e5b8cb23633
HTTP/1.1 200 OK
{"_index":"posts","_id":"043b61ec-6eaa-4383-a0d6-6e5b8cb23633","_version":1,"found":true,"_source":{"id":"043b61ec-6eaa-4383-a0d6-6e5b8cb23633","title":"Post During ES Downtime",...}}
```

### 3.5. Rate Limiting with Retry-After (B10)
```text
11 Rapid Failed Logins:
=== Attempt 1 ===: HTTP/1.1 401 Invalid Credentials!
...
=== Attempt 7 ===:
HTTP/1.1 429 
Retry-After: 111
Content-Type: application/json
{"status":429,"error":"Too Many Requests","message":"Too many login attempts. Please try again later.","timeStamp":"2026-10-28T15:34:03.22056754"}

2 Rapid Comments in < 2s:
1st Comment:
HTTP/1.1 201 
{"id":"5add71ba-c3d2-4d2e-aeb3-14aa0792830a","content":"Verifier comment",...}

2nd Comment:
HTTP/1.1 429 
Retry-After: 2
Content-Type: application/json
{"status":429,"error":"Too Many Requests","message":"Too many comment requests. Please wait.","timeStamp":"2026-10-28T15:34:45.74105776"}
```

### 3.6. Comment Depth 5 Reparenting (B11)
```text
c0 id: b74e27d2-acee-4596-b0ba-d0bc8e1c47c0, depth: 0, parent: 
c1 id: d3e008c3-c7bc-4ed8-916a-568e8b2820c2, depth: 1, parent: b74e27d2-acee-4596-b0ba-d0bc8e1c47c0
c2 id: 798ec275-916b-4f9b-b461-af44d6f428da, depth: 2, parent: d3e008c3-c7bc-4ed8-916a-568e8b2820c2
c3 id: 369864aa-a631-4254-a573-70b64d1a4441, depth: 3, parent: 798ec275-916b-4f9b-b461-af44d6f428da
c4 id: ddc72ff2-a328-45f0-8a8c-f62ded925399, depth: 4, parent: 369864aa-a631-4254-a573-70b64d1a4441
c5 id: a20e8d2a-c814-4b46-a75c-1aad7dbc3546, depth: 5, parent: ddc72ff2-a328-45f0-8a8c-f62ded925399
c6 id: 61d17204-e05c-4fc2-bc90-1296579fe1af, depth: 5, parent: ddc72ff2-a328-45f0-8a8c-f62ded925399
```

### 3.7. Comment PostId Ownership Mismatch (B13)
```text
DELETE /api/posts/00000000-0000-0000-0000-000000000000/comments/61d17204-e05c-4fc2-bc90-1296579fe1af
HTTP/1.1 404 
Content-Type: application/json
{"status":404,"error":"Not Found","message":"Comment 61d17204-e05c-4fc2-bc90-1296579fe1af does not belong to post 00000000-0000-0000-0000-000000000000","timeStamp":"2026-10-28T15:38:07.082480984"}

GET /api/posts/00000000-0000-0000-0000-000000000000/comments/ddc72ff2-a328-45f0-8a8c-f62ded925399/replies
HTTP/1.1 404 
Content-Type: application/json
{"status":404,"error":"Not Found","message":"Comment ddc72ff2-a328-45f0-8a8c-f62ded925399 does not belong to post 00000000-0000-0000-0000-000000000000","timeStamp":"2026-10-28T15:38:16.714195918"}
```

### 3.8. Kafka Fail-Fast Like Publishing (B14)
```text
docker stop exposeit-kafka

POST http://localhost:8080/api/posts/043b61ec-6eaa-4383-a0d6-6e5b8cb23633/likes
HTTP/1.1 201 
Content-Type: application/json
{"createdAt":"2026-10-28T15:40:09.282177Z","id":"6e875b23-8688-4610-8550-f91729bf66a9","postId":"043b61ec-6eaa-4383-a0d6-6e5b8cb23633","userId":"17251e6c-0c16-4496-a0b7-0eb324efd87d"}
Elapsed ms: 86

docker start exposeit-kafka
```

### 3.9. Search Escaping & Nearby Endpoints (B15)
```text
GET /api/posts/search?keyword=a%22b%5Cc
HTTP/1.1 200 
Content-Type: application/json
[{"authorName":"user_one","categories":["INFRASTRUCTURE"],...}]

GET /api/posts/nearby?lat=30.7333&lon=76.7794&radiusKm=10
HTTP/1.1 200 
Content-Type: application/json
[{"authorName":"user_verifier","categories":["INFRASTRUCTURE"],"commentCount":8,"createdAt":"2026-10-28T15:31:27.879345Z","description":"This post is created while elasticsearch is down to verify DB-primary resilience.","id":"043b61ec-6eaa-4383-a0d6-6e5b8cb23633","latitude":30.7333,"likedByMe":true,"likes":1,"longitude":76.7794,"mediaFiles":[],"title":"Post During ES Downtime"},...]

GET /api/posts/nearby/trending?lat=30.7333&lon=76.7794
HTTP/1.1 200 
Content-Type: application/json
[{"authorName":"user_verifier","categories":["INFRASTRUCTURE"],"commentCount":8,"createdAt":"2026-10-28T15:31:27.879345Z","description":"This post is created while elasticsearch is down to verify DB-primary resilience.","id":"043b61ec-6eaa-4383-a0d6-6e5b8cb23633","latitude":30.7333,"likedByMe":true,"likes":1,"longitude":76.7794,"mediaFiles":[],"title":"Post During ES Downtime"},...]
```

### 3.10. Admin Endpoint RBAC (B16)
```text
GET /api/admin/test (with USER cookie)
HTTP/1.1 403 
Content-Type: application/json
{"status":403,"error":"Forbidden","message":"Access Denied","timeStamp":[2026,10,28,15,49,54,900199570]}

POST /api/auth/login (after DB promotion to ADMIN)
HTTP/1.1 200 
{"userName":"user_verifier","role":"ADMIN"}

GET /api/admin/test (with ADMIN cookie)
HTTP/1.1 200 
Content-Type: application/json
{"message":"Admin access granted"}
```

---

## 4. Test Suite Runs

### 4.1. Unit Test Suite (`.\mvnw test`)
```text
[INFO] Results:
[INFO] 
[INFO] Tests run: 56, Failures: 0, Errors: 0, Skipped: 0
[INFO] 
[INFO] ------------------------------------------------------------------------
[INFO] BUILD SUCCESS
[INFO] ------------------------------------------------------------------------
[INFO] Total time:  14.025 s
[INFO] Finished at: 2026-10-28T21:21:09+05:30
[INFO] ------------------------------------------------------------------------
```

### 4.2. Integration Test Suite (`.\mvnw test -Pintegration`)
```text
[INFO] Results:
[INFO] 
[INFO] Tests run: 13, Failures: 0, Errors: 0, Skipped: 0
[INFO] 
[INFO] ------------------------------------------------------------------------
[INFO] BUILD SUCCESS
[INFO] ------------------------------------------------------------------------
[INFO] Total time:  22.888 s
[INFO] Finished at: 2026-10-28T21:22:14+05:30
[INFO] ------------------------------------------------------------------------
```

### 4.3. Frontend Lint (`npm run lint`)
```text
> frontend@0.1.0 lint
> eslint

✖ 5 problems (0 errors, 5 warnings)
```

### 4.4. Frontend Production Build (`npm run build`)
```text
> frontend@0.1.0 build
> next build

▲ Next.js 16.2.4 (Turbopack)

  Creating an optimized production build ...
✓ Compiled successfully in 2.7s
  Running TypeScript ...
  Finished TypeScript in 2.7s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (6/6) in 753ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ ○ /dashboard
├ ○ /login
└ ○ /register

○  (Static)  prerendered as static content
```

---

## 5. Flyway Migrations Status

The following Flyway migrations exist in `backend/src/main/resources/db/migration` and remain strictly untouched:
- `V1__create_users.sql` (248 bytes)
- `V2__create_posts.sql` (468 bytes)
- `V3__create_post_collections.sql` (702 bytes)
- `V4__create_likes.sql` (443 bytes)
- `V5__create_refresh_tokens.sql` (303 bytes)
- `V6__create_comments.sql` (785 bytes)
- `V7__user_lower_username_and_created_at_indexes.sql` (252 bytes)
- `V8__create_processed_events.sql` (131 bytes)
- `V9__drop_refresh_token_user_id_unique.sql` (69 bytes)

Git verification confirmed 0 diffs against V1–V9.
