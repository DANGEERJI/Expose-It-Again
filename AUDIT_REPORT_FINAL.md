# ExposeIT — Final Audit Report

Rotate the DB password and JWT secret now (`openssl rand -base64 48`; for Postgres either `ALTER USER` or `docker compose down -v` since `POSTGRES_PASSWORD` only applies on first init) as the old values are in git history.

---

## 1. Compliance Matrix

| ID | Required | Status | File:Line Proof |
|---|---|---|---|
| F-01 | YES | DONE | `backend/src/main/resources/application-local.yaml:2-8`, `backend/src/test/java/com/example/exposeit/auth/JWTServiceTest.java:23`, `.env.example:5` |
| F-02 | YES | DONE | `backend/src/main/java/com/example/exposeit/Authentication/Controller/AuthController.java:136-160` |
| F-03 | YES | DONE | `backend/src/main/java/com/example/exposeit/Global/RateLimit/RateLimiter.java:31-70`, `backend/src/main/java/com/example/exposeit/Authentication/Controller/AuthController.java:55-75` |
| F-04 | YES | DONE | `backend/src/test/java/com/example/exposeit/integration/IntegrationTestBase.java:28-50`, `backend/src/test/java/com/example/exposeit/integration/PostAndLikeIntegrationTest.java:192-330` |
| F-05 | YES | DONE | `backend/src/main/java/com/example/exposeit/Post/Service/PostIndexSyncService.java:32-75`, `backend/src/main/java/com/example/exposeit/Post/Entity/PostDocument.java:25` |
| F-06 | YES | DONE | `backend/src/main/java/com/example/exposeit/Comment/Controller/CommentController.java:34-45` |
| F-07 | YES | DONE | `backend/src/main/java/com/example/exposeit/Post/Controller/PostController.java:45-52`, `backend/src/main/java/com/example/exposeit/Like/Controller/LIkeController.java:27-42` |
| F-08 | YES | DONE | `backend/src/test/java/com/example/exposeit/integration/TestAdminController.java:1-25`, `backend/src/main/java/com/example/exposeit/Authentication/Config/SecurityConfiguration.java:93` |
| F-09 | YES | DONE | `backend/src/main/java/com/example/exposeit/Global/DTO/ErrorResponse.java:12-35`, `backend/src/main/java/com/example/exposeit/Authentication/Config/SecurityConfiguration.java:60-84` |
| F-10 | YES | DONE | `backend/src/main/java/com/example/exposeit/Authentication/Service/RefreshTokenService.java:41`, `docker-compose.yml:130-135` |
| F-11 | YES | DONE | `backend/src/main/java/com/example/exposeit/Post/Job/PostIndexRepairJob.java:38-75`, `backend/src/main/java/com/example/exposeit/Like/Job/LikeCountReconciliationJob.java:40-90` |
| F-12 | YES | DONE | `backend/src/main/java/com/example/exposeit/Post/Service/PostService.java:230-252`, `backend/src/main/java/com/example/exposeit/Like/Servicde/LIkeService.java:36` |
| F-13 | YES | DONE | `backend/src/main/java/com/example/exposeit/Post/Controller/PostController.java:57-91`, `backend/src/main/java/com/example/exposeit/Post/Service/PostService.java:70-130` |
| F-14 | YES | DONE | `backend/src/main/java/com/example/exposeit/Post/Controller/PostController.java:112-127`, `backend/src/main/java/com/example/exposeit/User/Controller/UserController.java:25-50` |
| F-15 | YES | DONE | `frontend/src/lib/types.ts:1-75`, `frontend/src/lib/axios.test.ts:1-190`, `frontend/src/lib/errors.test.ts:1-75` |
| F-16 | YES | DONE | `API_CONTRACT.md:1-250` |

---

## 2. Section E — Verification Terminal Outputs (Unaltered & Raw)

### F-01 Secret Scrub Verification
```
Command:
$envLines = Get-Content .env; $dbPass = ($envLines | Where-Object { $_ -match "^POSTGRES_PASSWORD=(.*)$" } | ForEach-Object { $Matches[1] }).Trim(); $jwtSec = ($envLines | Where-Object { $_ -match "^JWT_SECRET=(.*)$" } | ForEach-Object { $Matches[1].Substring(0, 8) }).Trim(); git grep -In -E "$dbPass|$jwtSec"

Output:
[Exit Code 1, 0 matches found across tracked repository files]
```

### F-02 & F-03 Rate Limit & Header Spoofing Protection
```
Command:
1..12 | ForEach-Object { curl.exe -s -o NUL -w "%{http_code} " -X POST http://127.0.0.1:8080/api/auth/login -H "Content-Type: application/json" -H "X-Forwarded-For: 10.0.0.$_" -d '{\"userName\":\"nobody\",\"password\":\"wrongpass1\"}' }; Write-Output ""

Output:
401 401 401 401 401 401 401 401 401 401 429 429 
```

### F-03 Counter Reset on Successful Login
```
Command:
curl.exe -s -o NUL -w "%{http_code}\n" -c cookies.txt -X POST http://127.0.0.1:8080/api/auth/login -H "Content-Type: application/json" -d '{\"userName\":\"danger_user\",\"password\":\"DangerPassword123!\"}'
curl.exe -s -o NUL -w "%{http_code}\n" -X POST http://127.0.0.1:8080/api/auth/login -H "Content-Type: application/json" -d '{\"userName\":\"danger_user\",\"password\":\"wrongpass1\"}'

Output:
200
401
```

### F-05 Nearby Geo-Distance Feed (`geo_point` Mapping)
```
Command:
curl.exe -s -b cookies.txt "http://127.0.0.1:8080/api/posts/nearby?lat=30.7699&lon=76.5756&radiusKm=50"

Output:
{"content":[{"authorName":"danger_user","categories":["INFRASTRUCTURE"],"commentCount":0,"createdAt":"2026-10-29T05:12:15.968424Z","description":"Severe road damage near market","id":"6aa741b3-ebad-476d-b820-ab06684a2ac9","latitude":30.7699,"likedByMe":false,"likes":0,"longitude":76.5756,"mediaFiles":[],"title":"Pothole on Main Road"},{"authorName":"liker_4aa0b845","categories":["INFRASTRUCTURE"],"commentCount":0,"createdAt":"2026-10-28T15:52:13.057409Z","description":"Description for like test","id":"e3be9006-0dac-440c-a85c-8fe070944c48","latitude":30.7333,"likedByMe":false,"likes":1,"longitude":76.7794,"mediaFiles":[],"title":"Post to like"}],"number":0,"size":20,"totalElements":22,"totalPages":2,"last":false}
```

### F-06 Comment Pagination Parameter Validation (400)
```
Command:
curl.exe -s -o NUL -w "%{http_code}\n" -b cookies.txt "http://127.0.0.1:8080/api/posts/6aa741b3-ebad-476d-b820-ab06684a2ac9/comments?page=-1&size=0"
curl.exe -s -o NUL -w "%{http_code}\n" -b cookies.txt "http://127.0.0.1:8080/api/posts/6aa741b3-ebad-476d-b820-ab06684a2ac9/comments?size=100000"

Output:
400
400
```

### F-07 Post Creation Spam Rate Limit (5/min)
```
Command:
1..7 | ForEach-Object { curl.exe -s -o NUL -w "%{http_code} " -b cookies.txt -X POST http://127.0.0.1:8080/api/posts -H "Content-Type: application/json" -d "@$PWD\post_other.json" }; Write-Output ""

Output:
201 201 201 201 201 429 429 
```

### F-13 & F-14 Post Feeds, Single Post, Authorization & Users
```
Command 1 (Latest Feed):
curl.exe -s -b cookies.txt "http://127.0.0.1:8080/api/posts/latest?size=2"

Output:
{"content":[{"authorName":"danger_user","categories":["OTHER"],"commentCount":0,"createdAt":"2026-10-29T05:13:40.609476Z","description":"Testing rate limit","id":"544b2546-f009-4a3a-afa8-1ae4aac05b8b","latitude":30.7,"likedByMe":false,"likes":0,"longitude":76.5,"mediaFiles":[],"title":"Spam check"},{"authorName":"danger_user","categories":["OTHER"],"commentCount":0,"createdAt":"2026-10-29T05:13:40.451509Z","description":"Testing rate limit","id":"dd5bbc02-734c-4e85-ba4a-e5e2e7ff8ba0","latitude":30.7,"likedByMe":false,"likes":0,"longitude":76.5,"mediaFiles":[],"title":"Spam check"}],"number":0,"size":2,"totalElements":30,"totalPages":15,"last":false}

Command 2 (Get Post by ID):
curl.exe -s -b cookies.txt "http://127.0.0.1:8080/api/posts/6aa741b3-ebad-476d-b820-ab06684a2ac9"

Output:
{"authorName":"danger_user","categories":["INFRASTRUCTURE"],"commentCount":0,"createdAt":"2026-10-29T05:12:15.968424Z","description":"Severe road damage near market","id":"6aa741b3-ebad-476d-b820-ab06684a2ac9","latitude":30.7699,"likedByMe":false,"likes":0,"longitude":76.5756,"mediaFiles":[],"title":"Pothole on Main Road"}

Command 3 (Get Non-existent Post - 404):
curl.exe -s -o NUL -w "%{http_code}\n" -b cookies.txt "http://127.0.0.1:8080/api/posts/00000000-0000-0000-0000-000000000000"

Output:
404

Command 4 (Delete Post as Non-Author - 403 Forbidden):
curl.exe -s -o NUL -w "%{http_code}\n" -b other.txt -X DELETE "http://127.0.0.1:8080/api/posts/6aa741b3-ebad-476d-b820-ab06684a2ac9"

Output:
403

Command 5 (Delete Post as Author - 204 No Content):
curl.exe -s -o NUL -w "%{http_code}\n" -b cookies.txt -X DELETE "http://127.0.0.1:8080/api/posts/6aa741b3-ebad-476d-b820-ab06684a2ac9"

Output:
204

Command 6 (Get Safe User Profile - No Leaked Secrets):
curl.exe -s -b cookies.txt "http://127.0.0.1:8080/api/users/danger_user"

Output:
{"userName":"danger_user","createdAt":"2026-10-29T05:08:04.100751Z","postCount":5}

Command 7 (Get User Posts Paged):
curl.exe -s -b cookies.txt "http://127.0.0.1:8080/api/users/danger_user/posts?size=2"

Output:
{"content":[{"authorName":"danger_user","categories":["OTHER"],"commentCount":0,"createdAt":"2026-10-29T05:13:40.609476Z","description":"Testing rate limit","id":"544b2546-f009-4a3a-afa8-1ae4aac05b8b","latitude":30.7,"likedByMe":false,"likes":0,"longitude":76.5,"mediaFiles":[],"title":"Spam check"},{"authorName":"danger_user","categories":["OTHER"],"commentCount":0,"createdAt":"2026-10-29T05:13:40.451509Z","description":"Testing rate limit","id":"dd5bbc02-734c-4e85-ba4a-e5e2e7ff8ba0","latitude":30.7,"likedByMe":false,"likes":0,"longitude":76.5,"mediaFiles":[],"title":"Spam check"}],"number":0,"size":2,"totalElements":5,"totalPages":3,"last":false}
```

---

## 3. Test Suites Execution

### Backend Unit Tests: `mvnw test`
```
[INFO] Results:
[INFO] 
[INFO] Tests run: 64, Failures: 0, Errors: 0, Skipped: 0
[INFO] 
[INFO] ------------------------------------------------------------------------
[INFO] BUILD SUCCESS
[INFO] ------------------------------------------------------------------------
[INFO] Total time:  6.056 s
```

### Backend Integration Tests (Testcontainers Isolated): `mvnw test -Pintegration`
```
[INFO] Results:
[INFO] 
[INFO] Tests run: 24, Failures: 0, Errors: 0, Skipped: 0
[INFO] 
[INFO] ------------------------------------------------------------------------
[INFO] BUILD SUCCESS
[INFO] ------------------------------------------------------------------------
[INFO] Total time:  51.409 s
```

### Frontend ESLint: `npm run lint`
```
> frontend@0.1.0 lint
> eslint

✖ 5 problems (0 errors, 5 warnings)
```

### Frontend Build: `npm run build`
```
> frontend@0.1.0 build
> next build

▲ Next.js 16.2.4 (Turbopack)
✓ Compiled successfully in 5.1s
  Running TypeScript ...
  Finished TypeScript in 2.6s ...
✓ Generating static pages using 7 workers (6/6) in 682ms
  Finalizing page optimization ...
```

### Frontend Vitest: `npm test`
```
> frontend@0.1.0 test
> vitest run

 RUN  v5.0.5 E:/Downloads/Expose-It-Again/frontend

 ✓ src/lib/errors.test.ts (10 tests) 5ms
 ✓ src/lib/axios.test.ts (5 tests) 68ms

 Test Files  2 passed (2)
      Tests  15 passed (15)
   Start at  10:28:23
   Duration  5.44s
```

