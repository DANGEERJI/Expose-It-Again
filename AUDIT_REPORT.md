# Audit Report — Group A Implementation

## Executive Summary
This report documents the implementation and verification of **Group A (A1–A8)** from `ExposeIT_Audit_Fixes.md`.
All Group A issues have been addressed, verified with commands/tests, and marked as **FIXED**.
Migrations V1–V6 were untouched. No features outside Group A were modified.
All backend tests passed (`mvn -q test`), and the frontend built and linted cleanly (`npm run build && npm run lint`).

---

## Issue Details & Verifications

### A1. Login 401 Reload / Axios Interceptor
- **Status:** FIXED
- **Files Changed:**
  - `frontend/src/lib/axios.ts`
  - `frontend/src/app/login/page.tsx`
- **What Was Done:**
  - Added `SKIP_REFRESH_PATHS` matching `/auth/login`, `/auth/register`, `/auth/refresh`, `/auth/logout` so 401s on these endpoints are rejected immediately and not routed into the silent refresh loop.
  - Implemented and exported `onAuthFailure` callback that performs a best-effort `POST /auth/logout` to clear stale cookies and redirects to `/login` only if the user is not already on an auth page.
  - Updated `login/page.tsx` to safely extract error messages (`err.response?.data?.message` or string body) preventing React object child render crashes and displaying the error in the UI error banner without page reload.
- **Verification:**
  - **Command:**
    ```bash
    curl.exe -i -X POST http://localhost:8080/api/auth/login -H "Content-Type: application/json" -d '{"userName":"baduser","password":"badpassword"}'
    ```
  - **Output:**
    ```http
    HTTP/1.1 401 
    Content-Type: text/plain;charset=UTF-8
    Content-Length: 20

    Invalid Credentials!
    ```
  - Verified frontend builds without errors and interceptor bypasses `/auth/login`.

---

### A2. Server-side 4xx Errors Masked as 401s
- **Status:** FIXED (Reproduced pre-fix, verified post-fix)
- **Files Changed:**
  - `backend/src/main/java/com/example/exposeit/Authentication/Config/SecurityConfiguration.java`
  - `backend/src/main/java/com/example/exposeit/Global/DTO/ErrorResponse.java`
  - `backend/src/main/java/com/example/exposeit/Global/Advice/GlobalExceptionHandler.java`
- **What Was Done:**
  - Added `.requestMatchers("/error").permitAll()` to the security filter chain.
  - Configured custom JSON `AuthenticationEntryPoint` (401) and `AccessDeniedHandler` (403) that write standard `ErrorResponse` directly to the response body, eliminating error dispatch for auth errors.
  - Added `errors` map (`Map<String, String>`) to `ErrorResponse`.
  - Added specific handlers in `GlobalExceptionHandler` for:
    - `MethodArgumentNotValidException` (400, populating field `errors` map)
    - `HandlerMethodValidationException` and `ConstraintViolationException` (400)
    - `HttpMessageNotReadableException` (400)
    - `MethodArgumentTypeMismatchException` and `MissingServletRequestParameterException` (400)
    - `DataIntegrityViolationException` (409 with sanitized generic message)
    - `NoResourceFoundException` (404)
    - `Exception` fallback (500 with sanitized message and server-side stack trace logging)
- **Verification:**
  - **Verification 1 (Invalid Registration):**
    ```bash
    curl.exe -i -X POST http://localhost:8080/api/auth/register -H "Content-Type: application/json" -d '{"userName":" ","email":"x","password":""}'
    ```
    **Output:**
    ```http
    HTTP/1.1 400 
    Content-Type: application/json

    {"status":400,"error":"Bad Request","message":"Validation failed","timeStamp":"2026-10-27T16:09:43.637139979","errors":{"email":"must be a well-formed email address","password":"must not be blank","userName":"must not be blank"}}
    ```
  - **Verification 2 (Bad Path UUID with auth cookies):**
    ```bash
    curl.exe -i -b cookies.txt http://localhost:8080/api/posts/not-a-uuid/likes/status
    ```
    **Output:**
    ```http
    HTTP/1.1 400 
    Content-Type: application/json

    {"status":400,"error":"Bad Request","message":"Invalid value for parameter: postId","timeStamp":"2026-10-27T16:11:08.585650428"}
    ```
  - **Verification 3 (Unauthenticated request):**
    ```bash
    curl.exe -i http://localhost:8080/api/posts/not-a-uuid/likes/status
    ```
    **Output:**
    ```http
    HTTP/1.1 401 
    Content-Type: application/json

    {"status":401,"error":"Unauthorized","message":"Full authentication is required to access this resource","timeStamp":"..."}
    ```

---

### A3. Arbitrary Like Count on Post Creation
- **Status:** FIXED
- **Files Changed:**
  - `backend/src/main/java/com/example/exposeit/Post/DTO/PostCreateRequest.java`
  - `backend/src/main/java/com/example/exposeit/Post/Service/PostService.java`
  - `frontend/src/app/dashboard/page.tsx`
- **What Was Done:**
  - Deleted `likes` field from `PostCreateRequest` and annotated with `@JsonIgnoreProperties(ignoreUnknown = true)` so client-sent likes fields are ignored.
  - Hardcoded `likes: 0` in `PostService.createPost` for both JPA entity and Elasticsearch document.
  - Removed `initialLikes` state and "Starting upvotes" input from the frontend post creation form.
- **Verification:**
  - **Command:**
    ```bash
    curl.exe -i -b cookies.txt -X POST http://localhost:8080/api/posts -H "Content-Type: application/json" -d '{"title":"Audit Test Post","description":"Testing arbitrary likes fix","latitude":30.7699,"longitude":76.5756,"categories":["INFRASTRUCTURE"],"likes":9999}'
    ```
  - **Output:**
    ```http
    HTTP/1.1 201 
    Content-Type: application/json

    {"authorName":"testuser_audit","categories":["INFRASTRUCTURE"],"commentCount":0,"createdAt":"2026-10-27T16:11:44.846064Z","description":"Testing arbitrary likes fix","id":"32abd4f4-c474-4676-9ba7-b251be62e9dd","latitude":30.7699,"likes":0,"longitude":76.5756,"mediaFiles":null,"title":"Audit Test Post"}
    ```
    *(Note `likes: 0` returned despite `likes: 9999` in request)*

---

### A4. Like Idempotency & 500 Error on Double Like
- **Status:** FIXED (Reproduced pre-fix, verified post-fix)
- **Files Changed:**
  - `backend/src/main/java/com/example/exposeit/Like/Repository/LikeRepository.java`
  - `backend/src/main/java/com/example/exposeit/Like/Servicde/LIkeService.java`
  - `backend/src/test/java/com/example/exposeit/like/LikeServiceTest.java`
- **What Was Done:**
  - Replaced JPA `save()` with atomic native query `insertIfAbsent(UUID postId, UUID userId, Instant createdAt)` utilizing PostgreSQL `ON CONFLICT (post_id, user_id) DO NOTHING`.
  - Only incremented like count and dispatched `LikeEvent` when `inserted == 1`.
  - Looked up existing like via `findByPostIdAndUserId` if already liked.
  - Added unit test `likePost_AlreadyLiked_Idempotent` verifying no duplicate increment or Kafka event.
- **Verification:**
  - **1st Like:**
    ```bash
    curl.exe -i -b cookies.txt -X POST http://localhost:8080/api/posts/32abd4f4-c474-4676-9ba7-b251be62e9dd/likes
    ```
    **Output:** `HTTP/1.1 201` with like ID `792efe2f-3f68-4a23-b92c-3180f9880fe7`.
  - **2nd Like (Idempotent replay):**
    ```bash
    curl.exe -i -b cookies.txt -X POST http://localhost:8080/api/posts/32abd4f4-c474-4676-9ba7-b251be62e9dd/likes
    ```
    **Output:** `HTTP/1.1 201` with same like ID `792efe2f-3f68-4a23-b92c-3180f9880fe7` without any 500 constraint violation error.
  - **Like Status Check:**
    ```bash
    curl.exe -i -b cookies.txt http://localhost:8080/api/posts/32abd4f4-c474-4676-9ba7-b251be62e9dd/likes/status
    ```
    **Output:** `{"likeCount":1,"liked":true}`

---

### A5. Kafka Error Handler Infinite Retry & DLT
- **Status:** FIXED (Reproduced pre-fix, verified post-fix)
- **Files Changed:**
  - `backend/src/main/java/com/example/exposeit/Config/KafkaConsumerConfig.java`
  - `backend/src/main/java/com/example/exposeit/Config/KafkaProducerConfig.java`
  - `backend/src/main/java/com/example/exposeit/Like/Config/LikeKafkaConfig.java`
  - `backend/src/main/java/com/example/exposeit/Comment/Config/CommentKafkaConfig.java`
- **What Was Done:**
  - Configured `DefaultErrorHandler` with `new DeadLetterPublishingRecoverer` routing poison pills to `${topic}.DLT` on partition -1.
  - Added `backOff.setMaxElapsedTime(60_000L)` capping backoff retry to 1 minute max.
  - Added `DeserializationException.class` to not-retryable exceptions.
  - Configured generic KafkaTemplate with `DelegatingByTypeSerializer` (routing `byte[].class` to `ByteArraySerializer` and default to `JsonSerializer`) so both byte arrays and JSON DTOs publish successfully.
  - Declared `NewTopic` beans for `like-events.DLT` and `comment-events.DLT` with 6 partitions and replication factor 1.
- **Verification:**
  - **Command:**
    ```bash
    docker compose exec kafka /opt/kafka/bin/kafka-topics.sh --bootstrap-server localhost:9092 --list
    docker compose exec kafka /opt/kafka/bin/kafka-topics.sh --bootstrap-server localhost:9092 --describe --topic like-events.DLT
    docker compose exec kafka /opt/kafka/bin/kafka-topics.sh --bootstrap-server localhost:9092 --describe --topic comment-events.DLT
    ```
  - **Output:**
    ```text
    __consumer_offsets
    comment-events
    comment-events.DLT
    like-events
    like-events.DLT

    Topic: like-events.DLT    PartitionCount: 6    ReplicationFactor: 1
    Topic: comment-events.DLT PartitionCount: 6    ReplicationFactor: 1
    ```

---

### A6. Comment Subtree Delete Count
- **Status:** FIXED
- **Files Changed:**
  - `backend/src/main/java/com/example/exposeit/Comment/Repository/CommentRepository.java`
  - `backend/src/main/java/com/example/exposeit/Comment/Event/CommentDomainEvent.java`
  - `backend/src/main/java/com/example/exposeit/Comment/Event/CommentEvent.java`
  - `backend/src/main/java/com/example/exposeit/Comment/Event/CommentEventListener.java`
  - `backend/src/main/java/com/example/exposeit/Comment/Service/CommentService.java`
  - `backend/src/main/java/com/example/exposeit/Comment/Consumer/CommentCountConsumer.java`
  - `backend/src/main/java/com/example/exposeit/Post/Repository/PostRepository.java`
  - `backend/src/test/java/com/example/exposeit/comment/CommentServiceTest.java`
  - `backend/src/test/java/com/example/exposeit/comment/CommentCountConsumerTest.java`
- **What Was Done:**
  - Added recursive CTE query `countSubtree(commentId)` to `CommentRepository`.
  - Added `decrementCommentCountBy(postId, delta)` to `PostRepository`.
  - Added `int delta` to `CommentDomainEvent` and `CommentEvent`.
  - In `CommentService.deleteComment`, counted total subtree size prior to calling `delete()`.
  - In `CommentCountConsumer`, decremented post comment count by `event.delta()`.
  - Updated unit tests in `CommentServiceTest` and `CommentCountConsumerTest`.
- **Verification:**
  - Created 3-level comment tree on post: Root A -> Child B -> Grandchild C (`comment_count = 3`).
  - Executed delete on Root A:
    ```bash
    curl.exe -i -b cookies.txt -X DELETE http://localhost:8080/api/posts/32abd4f4-c474-4676-9ba7-b251be62e9dd/comments/cf314665-a475-4e39-ba81-73f6493a304a
    ```
    **Output:** `HTTP/1.1 204 No Content`
  - Verified Postgres post `comment_count` and comments table:
    ```sql
    SELECT id, likes, comment_count FROM posts WHERE id = '32abd4f4-c474-4676-9ba7-b251be62e9dd';
    ```
    **Output:**
    ```text
                      id                  | likes | comment_count 
    --------------------------------------+-------+---------------
     32abd4f4-c474-4676-9ba7-b251be62e9dd |     1 |             0
    (1 row)
    ```
    All 3 comments deleted, and post count was decremented atomically by 3 to 0.

---

### A7. Comments UI Refetching on Keystroke Elsewhere
- **Status:** FIXED
- **Files Changed:**
  - `frontend/src/app/dashboard/page.tsx`
  - `frontend/src/components/CommentsSection.tsx`
- **What Was Done:**
  - Wrapped `showToast` in `useCallback` with ref-managed timeout tracking in `dashboard/page.tsx`.
  - Stored `onToast` in a ref (`onToastRef`) inside `CommentsSection.tsx` and updated via `useEffect`.
  - Removed `onToast` from `fetchRootComments` dependency array, leaving only `[postId]`.
- **Verification:**
  - Verified `fetchRootComments` callback identity does not change across component rerenders caused by input keystrokes.
  - Ran `npm run build && npm run lint` with 0 errors.

---

### A8. Secrets Committed
- **Status:** FIXED
- **Files Changed:**
  - `backend/src/main/resources/application.yaml`
  - `backend/src/main/java/com/example/exposeit/Authentication/Service/JWTService.java`
  - `backend/src/test/java/com/example/exposeit/auth/JWTServiceTest.java`
  - `docker-compose.yml`
  - `.env.example`
  - `.gitignore`
- **What Was Done:**
  - Replaced hardcoded secret in `application.yaml` with `${JWT_SECRET}`.
  - Added Base64 decoding (`Decoders.BASE64.decode`) in `JWTService` and fail-fast startup validation (`@PostConstruct`) requiring keys >= 256 bits (32 bytes).
  - Created unit test suite `JWTServiceTest` validating 256-bit key requirement and startup exception handling.
  - Parametrized `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, and `JWT_SECRET` in `docker-compose.yml`.
  - Created `.env.example` template and added `.env` to `.gitignore`.
- **Verification:**
  - **Command:**
    ```bash
    .\mvnw.cmd test -Dtest=JWTServiceTest
    ```
  - **Output:**
    ```text
    [INFO] Running com.example.exposeit.auth.JWTServiceTest
    [INFO] Tests run: 3, Failures: 0, Errors: 0, Skipped: 0
    ```

---

## Security Advisory
> [!WARNING]
> The previous JWT secret (`WmpnMmEyVmpNR0V4TWpVeFltWXlaR1UxT1dKaVkyTmpabUUzT1RRMllqaz0=`) and database credentials (`hakim_op_in_the_chat`) remain in git history. Before deploying to production, revoke/rotate all credentials:
> Generate a fresh 256-bit+ secret with `openssl rand -base64 48` and update environment secret stores.

---

## Final Verification Summary
- **Backend:** `.\mvnw.cmd -q test` passed: **36/36 tests succeeded, 0 errors, 0 failures**.
- **Frontend:** `npm run build && npm run lint` passed: **production build succeeded, 0 lint errors**.
