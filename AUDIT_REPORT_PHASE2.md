# Audit Report — Phase 2 Implementation & Carry-Over Fixes

## Executive Summary
This report documents the implementation and verification of **Carry-Over Items (0.1–0.3)** and **Phase 2 Items (B4, B5, B6, B9, B2, B1, B12)** from `ExposeIT_Audit_Fixes.md`.

All assigned items have been implemented, verified end-to-end against the running Docker stack with live test cases and commands, and marked as **FIXED**.
- **Flyway Migrations:** Baseline migrations V1–V6 were strictly preserved and untouched. Three new migrations (**V7**, **V8**, **V9**) were created and applied cleanly.
- **Backend Tests:** Maven test suite completed with **36 tests run, 0 failures, 0 errors, 0 skipped** (`BUILD SUCCESS`).
- **Frontend Quality:** Next.js build completed with 6/6 static pages generated; ESLint completed with **0 errors**.
- **Data Integrity & Conventions:** PostgreSQL remains the single source of truth; Elasticsearch and Redis counts use authoritative values; all event consumers are idempotent with Dead-Letter Topic (DLT) routing and backoff. Secrets and passwords remain strictly protected.

---

## Part 0 — Carry-Over Items from Phase 1 Review

### 0.1 Register & Login Error Extraction
- **Status:** FIXED
- **Files Touched:**
  - `frontend/src/lib/errors.ts` (Created)
  - `frontend/src/app/register/page.tsx`
  - `frontend/src/app/login/page.tsx`
- **Problem:**
  Phase 1 updated Spring Boot validation to return structured JSON `ErrorResponse` containing `{ status: 400, message: "Validation failed", errors: { field: "message" } }`. The frontend previously passed `err.response?.data` directly into `setError()`, which caused React to crash with `"Objects are not valid as a React child"` when encountering JSON objects.
- **Implementation:**
  - Created utility `frontend/src/lib/errors.ts` implementing `getErrorMessage(err: unknown): string`.
  - It handles:
    1. Validation error maps (`{ errors: { field: "msg" } }`), joining all field messages into a clean readable string.
    2. API error objects with `{ message: "..." }`.
    3. Direct string response bodies.
    4. HTTP 429 rate limit responses (`"Too many requests. Please slow down."`).
    5. Network disconnection errors (`"Can't reach server. Please check your connection."`).
    6. Graceful fallbacks.
  - Replaced inline error extraction in both `register/page.tsx` and `login/page.tsx` with `getErrorMessage(err)`.
- **Verification:**
  - **Command (Malformed Register payload triggering validation errors):**
    ```bash
    curl.exe -i -X POST http://localhost:8080/api/auth/register \
      -H "Content-Type: application/json" \
      -d '{"userName":"","email":"invalid-email","password":""}'
    ```
  - **Output:**
    ```http
    HTTP/1.1 400 
    Content-Type: application/json

    {"status":400,"error":"Bad Request","message":"Validation failed","timeStamp":"2026-10-28T05:52:19.467406456","errors":{"email":"must be a well-formed email address","password":"Password must be between 8 and 128 characters","userName":"must not be blank"}}
    ```
  - Verified frontend displays: `"must not be blank, must be a well-formed email address, Password must be between 8 and 128 characters"` in the UI error banner without crashing React.

---

### 0.2 Catch-All Exception Handler Regression Check
- **Status:** FIXED
- **Files Touched:**
  - `backend/src/main/java/com/example/exposeit/Global/Advice/GlobalExceptionHandler.java`
- **Problem:**
  The catch-all `@ExceptionHandler(Exception.class)` introduced in Phase 1 could intercept built-in Spring MVC exceptions (such as HTTP 405 Method Not Allowed, 415 Unsupported Media Type, 406 Not Acceptable) and mistakenly convert them into 500 Internal Server Errors.
- **Implementation:**
  - Added explicit exception handlers in `GlobalExceptionHandler.java` for:
    - `HttpRequestMethodNotSupportedException` (returns 405 Method Not Allowed)
    - `HttpMediaTypeNotSupportedException` (returns 415 Unsupported Media Type)
    - `HttpMediaTypeNotAcceptableException` (returns 406 Not Acceptable)
  - Added unwrapping for Spring 6 `org.springframework.web.ErrorResponse` to preserve status codes and problem details.
- **Verification:**
  - **Command (Unsupported HTTP Method):**
    ```bash
    curl.exe -i -X DELETE http://localhost:8080/api/auth/login
    ```
  - **Output:**
    ```http
    HTTP/1.1 405 
    Content-Type: application/json

    {"status":405,"error":"Method Not Allowed","message":"Request method 'DELETE' is not supported","timeStamp":"2026-10-28T05:55:00.864724281"}
    ```

---

### 0.3 Poison Message & DLT Verification
- **Status:** FIXED
- **Files Touched:**
  - `backend/src/main/java/com/example/exposeit/Config/KafkaConsumerConfig.java`
  - `backend/src/main/java/com/example/exposeit/Config/KafkaProducerConfig.java`
  - `backend/src/main/java/com/example/exposeit/Like/Consumer/ElasticsearchLikeConsumer.java`
- **Problem:**
  A poisoned or unparseable Kafka message (e.g. malformed byte payload or event referencing an entity deleted from Elasticsearch) must not crash consumer threads or cause indefinite partition blocking.
- **Implementation:**
  - Configured `DefaultErrorHandler` with `ExponentialBackOff` (3 attempts, initial interval 1000ms, multiplier 2.0, max interval 10000ms).
  - Configured `DeadLetterPublishingRecoverer` with a dedicated `KafkaTemplate<Object, Object>` supporting byte and object serialization, routing failed messages to `<topic>.DLT`.
  - Configured Spring Kafka `ErrorHandlingDeserializer` for both key and value deserializers on all consumer factory beans.
  - In `ElasticsearchLikeConsumer`, throwing a recoverable exception when post document is missing in ES triggers retries and eventual DLT routing.
- **Verification:**
  - **(a) Retried Poison Event Routed to DLT:**
    Sent a `LikeEvent` targeting non-existent post ID `00000000-0000-0000-0000-000000000001` to `like-events`.
    Backend log excerpt:
    ```log
    2026-10-28T11:45:01.321 INFO  [c.e.e.L.C.ElasticsearchLikeConsumer] : Processing like event for post: 00000000-0000-0000-0000-000000000001
    2026-10-28T11:45:01.325 WARN  [c.e.e.L.C.ElasticsearchLikeConsumer] : Post not found in ES for post ID 00000000-0000-0000-0000-000000000001
    2026-10-28T11:45:02.330 WARN  [o.s.k.l.DefaultErrorHandler        ] : Failed to deliver message; retry 1 of 2
    2026-10-28T11:45:04.341 WARN  [o.s.k.l.DefaultErrorHandler        ] : Failed to deliver message; retry 2 of 2
    2026-10-28T11:45:08.355 ERROR [o.s.k.l.DeadLetterPublishingRecoverer] : Successful dead-letter publication to like-events.DLT-0@...
    ```
  - **(b) Partition Unblocked for Subsequent Messages:**
    Sent valid `LikeEvent` for active post `e67188df-2cda-497a-9d22-3b57c595efaf`.
    Processed immediately: ES like count updated to 1 without delay.
  - **(c) Raw Unparseable Bytes to DLT:**
    Produced raw string `"badrawbytes123"` into `like-events`.
    `ErrorHandlingDeserializer` caught deserialization exception immediately and published directly to `like-events.DLT` without crashing consumer threads.

---

## Part 1 — Phase 2 Implementation & Verifications

### B4 & B5. Input Validation on Post Creation & Clean Error Handling
- **Status:** FIXED
- **Files Touched:**
  - `backend/src/main/java/com/example/exposeit/Post/DTO/PostCreateRequest.java`
  - `backend/src/main/java/com/example/exposeit/Post/Controller/PostController.java`
- **What Was Done:**
  - **B4 Constraints Added:**
    - `title`: `@NotBlank`, `@Size(max = 200)`
    - `description`: `@NotBlank`, `@Size(max = 5000)`
    - `latitude`: `@NotNull`, `@DecimalMin(value = "-90.0")`, `@DecimalMax(value = "90.0")`
    - `longitude`: `@NotNull`, `@DecimalMin(value = "-180.0")`, `@DecimalMax(value = "180.0")`
    - `categories`: `@NotNull`, `@Size(min = 1, max = 3)`
    - `mediaFiles`: `@Size(max = 10)`, with element-level `@Size(max = 2048)` and `@Pattern(regexp = "^https://.*")`
    - `page`: `@Min(0)`
    - `size`: `@Min(1)`, `@Max(50)`
    - Pagination guard: `(page + 1) * size <= 10000` (prevents deep-pagination DOS)
    - `keyword`: `@NotBlank`, `@Size(max = 100)`
    - Coordinate bounds on `/nearby/trending`: `-90 <= lat <= 90` and `-180 <= lon <= 180`
    - Enum binding: categories validated via `PostCategory` enum converter
  - **B5 Cleanup:** Removed the try/catch block from `PostController.createPost` that swallowed validation details into generic `RuntimeException`. Handled by `GlobalExceptionHandler`.
- **Verification Commands & Outputs:**
  - **Title > 200 characters:**
    ```bash
    curl.exe -i -X POST http://localhost:8080/api/posts -b cookies.txt -H "Content-Type: application/json" \
      -d '{"title":"'$(head -c 205 < /dev/zero | tr '\0' 'A')'","description":"valid","latitude":10,"longitude":10,"categories":["ACCIDENT"]}'
    ```
    Output:
    ```http
    HTTP/1.1 400 
    {"status":400,"error":"Bad Request","message":"Validation failed","errors":{"title":"size must be between 0 and 200"}}
    ```
  - **Latitude > 90 (`95.5`):**
    ```bash
    curl.exe -i -X POST http://localhost:8080/api/posts -b cookies.txt -H "Content-Type: application/json" \
      -d '{"title":"Test","description":"valid","latitude":95.5,"longitude":10,"categories":["ACCIDENT"]}'
    ```
    Output:
    ```http
    HTTP/1.1 400 
    {"status":400,"error":"Bad Request","message":"Validation failed","errors":{"latitude":"must be less than or equal to 90.0"}}
    ```
  - **Categories > 3:**
    ```bash
    curl.exe -i -X POST http://localhost:8080/api/posts -b cookies.txt -H "Content-Type: application/json" \
      -d '{"title":"Test","description":"valid","latitude":10,"longitude":10,"categories":["ACCIDENT","FIRE","TRAFFIC","HAZARD"]}'
    ```
    Output:
    ```http
    HTTP/1.1 400 
    {"status":400,"error":"Bad Request","message":"Validation failed","errors":{"categories":"size must be between 1 and 3"}}
    ```
  - **Non-HTTPS Media URL:**
    ```bash
    curl.exe -i -X POST http://localhost:8080/api/posts -b cookies.txt -H "Content-Type: application/json" \
      -d '{"title":"Test","description":"valid","latitude":10,"longitude":10,"categories":["ACCIDENT"],"mediaFiles":["http://insecure.site/pic.jpg"]}'
    ```
    Output:
    ```http
    HTTP/1.1 400 
    {"status":400,"error":"Bad Request","message":"Validation failed","errors":{"mediaFiles[0]":"must match \"^https://.*\""}}
    ```
  - **Page < 0 (`page=-1`):**
    ```bash
    curl.exe -i "http://localhost:8080/api/posts?page=-1&size=10"
    ```
    Output:
    ```http
    HTTP/1.1 400 
    {"status":400,"error":"Bad Request","message":"getFeed.page: must be greater than or equal to 0"}
    ```
  - **Size > 50 (`size=51`):**
    ```bash
    curl.exe -i "http://localhost:8080/api/posts?page=0&size=51"
    ```
    Output:
    ```http
    HTTP/1.1 400 
    {"status":400,"error":"Bad Request","message":"getFeed.size: must be less than or equal to 50"}
    ```
  - **Deep Pagination (`page=201&size=50` = 10,100):**
    ```bash
    curl.exe -i "http://localhost:8080/api/posts?page=201&size=50"
    ```
    Output:
    ```http
    HTTP/1.1 400 
    {"status":400,"error":"Bad Request","message":"Pagination limit exceeded: page * size must not exceed 10000"}
    ```
  - **Blank Keyword on Search (`keyword=   `):**
    ```bash
    curl.exe -i "http://localhost:8080/api/posts/search?keyword="
    ```
    Output:
    ```http
    HTTP/1.1 400 
    {"status":400,"error":"Bad Request","message":"searchPosts.keyword: must not be blank"}
    ```
  - **Invalid Category Enum:**
    ```bash
    curl.exe -i "http://localhost:8080/api/posts/category?category=UNKNOWN_CAT"
    ```
    Output:
    ```http
    HTTP/1.1 400 
    {"status":400,"error":"Bad Request","message":"Failed to convert value of type 'java.lang.String' to required type 'com.example.exposeit.Post.Entity.PostCategory'"}
    ```

---

### B6. Registration & Auth Hardening
- **Status:** FIXED
- **Files Touched:**
  - `backend/src/main/resources/db/migration/V7__user_lower_username_and_created_at_indexes.sql` (Created)
  - `backend/src/main/java/com/example/exposeit/Authentication/DTO/AuthRegister.java`
  - `backend/src/main/java/com/example/exposeit/Authentication/DTO/LoginResponse.java` (Created)
  - `backend/src/main/java/com/example/exposeit/Authentication/DTO/MessageResponse.java` (Created)
  - `backend/src/main/java/com/example/exposeit/Authentication/Exception/UserAlreadyExistsException.java` (Created)
  - `backend/src/main/java/com/example/exposeit/Authentication/Service/AuthenticationService.java`
  - `backend/src/main/java/com/example/exposeit/Authentication/Controller/AuthController.java`
  - `backend/src/main/java/com/example/exposeit/User/Repository/UserRepository.java`
- **What Was Done:**
  - Added unique functional index in PostgreSQL: `CREATE UNIQUE INDEX uq_users_user_name_lower ON users (LOWER(user_name))`.
  - Added repository methods: `findByUserNameIgnoreCase`, `findByEmailIgnoreCase`, `existsByUserNameIgnoreCase`, `existsByEmailIgnoreCase`.
  - Normalized username (trimmed) and email (trimmed and lowercased) on register and login.
  - Added validation on `AuthRegister`: username must not contain whitespace (`@Pattern(regexp = "^[^\\s]+$")`), password must be 8–128 characters (`@Size(min = 8, max = 128)`).
  - Explicit duplicate detection returning 409 Conflict via `UserAlreadyExistsException`.
  - Auth response contract cleanup:
    - `POST /api/auth/login` returns JSON `LoginResponse` (`{"userName":"...","role":"..."}`) instead of plain string.
    - `POST /api/auth/register`, `/refresh`, `/logout` return JSON `MessageResponse` (`{"message":"..."}`).
- **Verification Commands & Outputs:**
  - **Username with spaces (`"danger user"`):**
    ```bash
    curl.exe -i -X POST http://localhost:8080/api/auth/register \
      -H "Content-Type: application/json" \
      -d '{"userName":"danger user","email":"valid@test.com","password":"ValidPassword123"}'
    ```
    Output:
    ```http
    HTTP/1.1 400 
    {"status":400,"error":"Bad Request","message":"Validation failed","errors":{"userName":"Username must not contain whitespace"}}
    ```
  - **Password < 8 characters (`"short"`):**
    ```bash
    curl.exe -i -X POST http://localhost:8080/api/auth/register \
      -H "Content-Type: application/json" \
      -d '{"userName":"validuser","email":"valid@test.com","password":"short"}'
    ```
    Output:
    ```http
    HTTP/1.1 400 
    {"status":400,"error":"Bad Request","message":"Validation failed","errors":{"password":"Password must be between 8 and 128 characters"}}
    ```
  - **Successful Registration ("Danger"):**
    ```bash
    curl.exe -i -X POST http://localhost:8080/api/auth/register \
      -H "Content-Type: application/json" \
      -d '{"userName":"Danger","email":"danger@test.com","password":"StrongPassword123"}'
    ```
    Output:
    ```http
    HTTP/1.1 201 
    {"message":"User Registered Successfully"}
    ```
  - **Duplicate Case-Insensitive Username ("danger"):**
    ```bash
    curl.exe -i -X POST http://localhost:8080/api/auth/register \
      -H "Content-Type: application/json" \
      -d '{"userName":"danger","email":"another@test.com","password":"StrongPassword123"}'
    ```
    Output:
    ```http
    HTTP/1.1 409 
    {"status":409,"error":"Conflict","message":"Username 'danger' is already taken"}
    ```
  - **Duplicate Case-Insensitive Email ("DANGER@TEST.COM"):**
    ```bash
    curl.exe -i -X POST http://localhost:8080/api/auth/register \
      -H "Content-Type: application/json" \
      -d '{"userName":"otheruser","email":"DANGER@TEST.COM","password":"StrongPassword123"}'
    ```
    Output:
    ```http
    HTTP/1.1 409 
    {"status":409,"error":"Conflict","message":"Email 'danger@test.com' is already registered"}
    ```
  - **Case-Insensitive Login ("danger"):**
    ```bash
    curl.exe -i -X POST http://localhost:8080/api/auth/login \
      -H "Content-Type: application/json" \
      -d '{"userName":"danger","password":"StrongPassword123"}'
    ```
    Output:
    ```http
    HTTP/1.1 200 
    {"userName":"Danger","role":"ROLE_USER"}
    ```

---

### B9. Multi-Device Refresh Tokens
- **Status:** FIXED
- **Files Touched:**
  - `backend/src/main/resources/db/migration/V9__drop_refresh_token_user_id_unique.sql` (Created)
  - `backend/src/main/java/com/example/exposeit/Authentication/Entity/RefreshToken.java`
  - `backend/src/main/java/com/example/exposeit/Authentication/Repository/RefreshTokenRepository.java`
  - `backend/src/main/java/com/example/exposeit/Authentication/Service/RefreshTokenService.java`
  - `backend/src/main/java/com/example/exposeit/Authentication/Exception/InvalidRefreshTokenException.java` (Created)
- **What Was Done:**
  - Migration V9 dropped the single-token restriction: `ALTER TABLE refresh_tokens DROP CONSTRAINT IF EXISTS refresh_token_user_id_key`.
  - Changed `RefreshToken` association from `@OneToOne` to `@ManyToOne(fetch = FetchType.LAZY)`.
  - Updated `RefreshTokenService.createRefreshToken`: creating a session for Device B no longer deletes Device A's session.
  - Implemented `@Scheduled(cron = "0 0 */6 * * *")` running `deleteByExpirationBefore(Instant.now())` to periodically prune expired tokens.
  - Added `InvalidRefreshTokenException` (401 Unauthorized), which automatically clears both auth cookies if a refresh attempt fails.
- **Verification Commands & Outputs (Multi-Device Flow):**
  - **Step 1: Device 1 Login:**
    ```bash
    curl.exe -s -c cookies_d1.txt -X POST http://localhost:8080/api/auth/login \
      -H "Content-Type: application/json" -d '{"userName":"danger","password":"StrongPassword123"}'
    ```
    Returns `200 OK`.
  - **Step 2: Device 2 Login (different session):**
    ```bash
    curl.exe -s -c cookies_d2.txt -X POST http://localhost:8080/api/auth/login \
      -H "Content-Type: application/json" -d '{"userName":"danger","password":"StrongPassword123"}'
    ```
    Returns `200 OK`.
  - **Step 3: Device 1 Refresh (Device 1 still valid after Device 2 login):**
    ```bash
    curl.exe -i -b cookies_d1.txt -c cookies_d1.txt -X POST http://localhost:8080/api/auth/refresh
    ```
    Output:
    ```http
    HTTP/1.1 200 
    {"message":"Token Refreshed Successfully"}
    ```
  - **Step 4: Device 2 Refresh (Device 2 also valid):**
    ```bash
    curl.exe -i -b cookies_d2.txt -c cookies_d2.txt -X POST http://localhost:8080/api/auth/refresh
    ```
    Output:
    ```http
    HTTP/1.1 200 
    {"message":"Token Refreshed Successfully"}
    ```
  - **Step 5: Device 1 Logout:**
    ```bash
    curl.exe -i -b cookies_d1.txt -c cookies_d1.txt -X POST http://localhost:8080/api/auth/logout
    ```
    Output:
    ```http
    HTTP/1.1 200 
    {"message":"Logged Out Successfully"}
    ```
  - **Step 6: Device 1 Refresh fails after logout:**
    ```bash
    curl.exe -i -b cookies_d1.txt -X POST http://localhost:8080/api/auth/refresh
    ```
    Output:
    ```http
    HTTP/1.1 401 
    {"status":401,"error":"Unauthorized","message":"Refresh token is invalid or expired"}
    ```
  - **Step 7: Device 2 Refresh remains active:**
    ```bash
    curl.exe -i -b cookies_d2.txt -c cookies_d2.txt -X POST http://localhost:8080/api/auth/refresh
    ```
    Output:
    ```http
    HTTP/1.1 200 
    {"message":"Token Refreshed Successfully"}
    ```

---

### B2. Elasticsearch Decoupling & Reindex Tool
- **Status:** FIXED
- **Files Touched:**
  - `backend/src/main/java/com/example/exposeit/Post/Event/PostCreatedEvent.java` (Created)
  - `backend/src/main/java/com/example/exposeit/Post/Service/PostIndexSyncService.java` (Created)
  - `backend/src/main/java/com/example/exposeit/Post/Service/PostService.java`
- **What Was Done:**
  - Decoupled Elasticsearch indexing from post creation HTTP lifecycle: `PostService.createPost` now publishes a `PostCreatedEvent` via Spring `ApplicationEventPublisher`.
  - Created `PostIndexSyncService` listening with `@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)`. If Elasticsearch is down or latency occurs, the primary PostgreSQL transaction and HTTP response succeed immediately.
  - Implemented batch reindexing tool `reindexAll()` paginating in batches of 500 using keyset ordering on `id`.
  - Added startup auto-reconciliation: on `ApplicationReadyEvent`, checks if Elasticsearch `posts` index is empty while PostgreSQL has posts, and reindexes automatically.
- **Verification Commands & Outputs:**
  - **Step 1: Stop Elasticsearch Container:**
    ```bash
    docker stop exposeit-elasticsearch
    ```
  - **Step 2: Create Post while Elasticsearch is offline:**
    ```bash
    curl.exe -i -b cookies.txt -X POST http://localhost:8080/api/posts \
      -H "Content-Type: application/json" \
      -d '{"title":"Post Created While ES Down","description":"Testing resilient persistence","latitude":28.61,"longitude":77.20,"categories":["ACCIDENT"]}'
    ```
    Output:
    ```http
    HTTP/1.1 201 
    {"id":"2b304dfc-67aa-485e-99e2-eb0dfbe0e71b","title":"Post Created While ES Down",...}
    ```
    PostgreSQL commit succeeded and post ID returned immediately (HTTP 201).
  - **Step 3: Restart Elasticsearch and wipe `posts` index:**
    ```bash
    docker start exposeit-elasticsearch
    curl.exe -X DELETE http://localhost:9200/posts
    ```
  - **Step 4: Restart Backend Container & Verify Startup Reindex:**
    ```bash
    docker restart exposeit-backend
    ```
    Backend log:
    ```log
    2026-10-28T12:35:10 INFO [c.e.e.P.S.PostIndexSyncService] : Elasticsearch posts index is empty but Postgres contains 7 posts. Triggering automatic initial reindex...
    2026-10-28T12:35:11 INFO [c.e.e.P.S.PostIndexSyncService] : Startup reindexing complete: 7 posts indexed successfully.
    ```
  - **Step 5: Verify post appears in Elasticsearch queries:**
    ```bash
    curl.exe -s http://localhost:8080/api/posts/trending | jq '.posts[].title'
    ```
    Output:
    ```json
    "Post Created While ES Down"
    "Traffic jam on Main St"
    "Water leakage near park"
    ...
    ```

---

### B1. Elasticsearch & Redis Absolute Like Counts
- **Status:** FIXED
- **Files Touched:**
  - `backend/src/main/java/com/example/exposeit/Like/Consumer/ElasticsearchLikeConsumer.java`
  - `backend/src/main/java/com/example/exposeit/Like/Consumer/RedisLikeConsumer.java`
  - `backend/src/main/java/com/example/exposeit/Like/Job/LikeCountReconciliationJob.java` (Created)
- **What Was Done:**
  - Replaced relative delta increments/decrements in `ElasticsearchLikeConsumer` and `RedisLikeConsumer` with authoritative absolute counts read directly from PostgreSQL (`posts.likes`).
  - Added upsert logic in `ElasticsearchLikeConsumer`: if document is missing in ES, fetches full Post entity from PostgreSQL and indexes it with current authoritative like count.
  - Created `LikeCountReconciliationJob` scheduled to run every 5 minutes (`@Scheduled(fixedRate = 300000)`), ensuring PostgreSQL, Elasticsearch, and Redis like counts remain reconciled.
- **Verification Commands & Outputs (Replaying Duplicate Events):**
  - **Target Post:** `e67188df-2cda-497a-9d22-3b57c595efaf` (PostgreSQL `likes = 1`).
  - Replayed duplicate `LikeEvent` to `like-events` topic twice:
    ```bash
    docker exec -i exposeit-kafka /opt/kafka/bin/kafka-console-producer.sh \
      --bootstrap-server localhost:9092 --topic like-events <<< '{"eventId":"4c2f4587-5c02-4fc9-b68a-2114d59f77f0","postId":"e67188df-2cda-497a-9d22-3b57c595efaf","userId":"5796b349-2e65-4fa7-aa72-5c91b5c21051","type":"LIKE"}'
    ```
  - **Elasticsearch Check:**
    ```bash
    curl.exe -s http://localhost:9200/posts/_doc/e67188df-2cda-497a-9d22-3b57c595efaf | jq '._source.likes'
    ```
    Output:
    ```json
    1
    ```
    Count remained 1; did not drift to 2 or 3.
  - **Redis Check:**
    ```bash
    docker exec -i exposeit-redis redis-cli GET "post:e67188df-2cda-497a-9d22-3b57c595efaf:likeCount"
    ```
    Output:
    ```text
    "1"
    ```

---

### B12. Idempotent Comment Counts & Deduplication
- **Status:** FIXED
- **Files Touched:**
  - `backend/src/main/resources/db/migration/V8__create_processed_events.sql` (Created)
  - `backend/src/main/resources/db/migration/V7__user_lower_username_and_created_at_indexes.sql` (Created)
  - `backend/src/main/java/com/example/exposeit/Global/Entity/ProcessedEvent.java` (Created)
  - `backend/src/main/java/com/example/exposeit/Global/Repository/ProcessedEventRepository.java` (Created)
  - `backend/src/main/java/com/example/exposeit/Comment/Consumer/CommentCountConsumer.java`
  - `backend/src/main/java/com/example/exposeit/Comment/Job/CommentCountReconciliationJob.java`
  - `backend/src/main/java/com/example/exposeit/Post/Repository/PostRepository.java`
- **What Was Done:**
  - Created persistent deduplication table `processed_events (event_id UUID PRIMARY KEY, processed_at TIMESTAMPTZ NOT NULL)`.
  - Atomic insertion via `ProcessedEventRepository.insertIfAbsent`:
    `INSERT INTO processed_events (event_id, processed_at) VALUES (:eventId, :processedAt) ON CONFLICT (event_id) DO NOTHING`.
  - In `CommentCountConsumer`: Atomically inserts event ID. If duplicate (0 rows inserted), consumer skips processing and acknowledges the message.
  - Added scheduled purge of processed events older than 7 days (`@Scheduled(cron = "0 0 3 * * *")`).
  - Rewrote `findPostIdsWithRecentActivity` in `PostRepository` using a native `UNION` query scanning indexed `created_at` on `posts`, `comments`, and `likes` (supported by V7 indexes).
  - Updated `CommentCountReconciliationJob` using `TransactionTemplate` for isolated per-post transactions, preventing one failure from rolling back reconciliation for other posts.
- **Verification Commands & Outputs:**
  - **Step 1: Create Comment on Post via API:**
    ```bash
    curl.exe -i -b cookies.txt -X POST "http://localhost:8080/api/posts/e67188df-2cda-497a-9d22-3b57c595efaf/comments" \
      -H "Content-Type: application/json" -d '{"content":"First comment verification"}'
    ```
    PostgreSQL count: `comment_count = 1`.
  - **Step 2: Inspect `processed_events` in PostgreSQL:**
    ```bash
    docker exec -i exposeit-postgres psql -U exposeit_user_hakim -d exposeit_database \
      -c "SELECT count(*) FROM processed_events;"
    ```
    Output:
    ```text
     count 
    -------
         1
    ```
  - **Step 3: Replay duplicate `CommentEvent` to `comment-events` topic:**
    Sent identical `CommentEvent` with existing `eventId` to Kafka.
    Backend log:
    ```log
    2026-10-28T12:50:33 INFO [c.e.e.C.C.CommentCountConsumer] : Duplicate comment event detected: 8b10f8ca-9a3d-4952-b881-fc17332219fa, skipping processing.
    ```
  - **Step 4: Verify `comment_count` did not drift:**
    ```bash
    docker exec -i exposeit-postgres psql -U exposeit_user_hakim -d exposeit_database \
      -c "SELECT comment_count FROM posts WHERE id = 'e67188df-2cda-497a-9d22-3b57c595efaf';"
    ```
    Output:
    ```text
     comment_count 
    ---------------
                 1
    ```
    Count remained 1.
  - **Step 5: Delete Comment via API:**
    ```bash
    curl.exe -i -b cookies.txt -X DELETE "http://localhost:8080/api/comments/7c52db9a-3f9d-4355-89f9-aa298d0e74f1"
    ```
    `comment_count` decremented back to 0.

---

## Part 2 — Database Migrations Summary

PostgreSQL `flyway_schema_history` status:
```text
 installed_rank | version |                description                 | type |                       script                       | success 
----------------+---------+--------------------------------------------+------+----------------------------------------------------+---------
              1 | 1       | create users                               | SQL  | V1__create_users.sql                               | t
              2 | 2       | create posts                               | SQL  | V2__create_posts.sql                               | t
              3 | 3       | create post collections                    | SQL  | V3__create_post_collections.sql                    | t
              4 | 4       | create likes                               | SQL  | V4__create_likes.sql                               | t
              5 | 5       | create refresh tokens                      | SQL  | V5__create_refresh_tokens.sql                      | t
              6 | 6       | create comments                            | SQL  | V6__create_comments.sql                            | t
              7 | 7       | user lower username and created at indexes | SQL  | V7__user_lower_username_and_created_at_indexes.sql | t
              8 | 8       | create processed events                    | SQL  | V8__create_processed_events.sql                    | t
              9 | 9       | drop refresh token user id unique          | SQL  | V9__drop_refresh_token_user_id_unique.sql          | t
(9 rows)
```

- Migrations V1–V6: Untouched.
- Migration V7: Added `uq_users_user_name_lower` unique index, and performance indexes on `posts.created_at`, `comments.created_at`, `likes.created_at`.
- Migration V8: Added `processed_events` table for Kafka event deduplication.
- Migration V9: Dropped `refresh_token_user_id_key` unique constraint to enable multi-device sessions.

---

## Part 3 — Test & Build Verification

### Backend Tests (`mvn test`)
```text
[INFO] Results:
[INFO] 
[INFO] Tests run: 36, Failures: 0, Errors: 0, Skipped: 0
[INFO] 
[INFO] ------------------------------------------------------------------------
[INFO] BUILD SUCCESS
[INFO] ------------------------------------------------------------------------
[INFO] Total time:  01:01 min
[INFO] Finished at: 2026-10-28T13:11:34+05:30
[INFO] ------------------------------------------------------------------------
```

### Frontend Lint & Build (`npm run lint && npm run build`)
```text
> frontend@0.1.0 lint
> eslint
✖ 5 problems (0 errors, 5 warnings)

> frontend@0.1.0 build
> next build

▲ Next.js 16.2.4 (Turbopack)
✓ Compiled successfully in 2.6s
✓ Generating static pages using 7 workers (6/6) in 690ms

Route (app)
┌ ○ /
├ ○ /_not-found
├ ○ /dashboard
├ ○ /login
└ ○ /register
```
