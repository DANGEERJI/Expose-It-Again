# Phase 0A Report — Backend Additions

| ID | required | DONE / PARTIAL / NOT DONE / NOT RUN | file:line proof |
|---|---|---|---|
| P0-01 | required | DONE | tools/geo/prepare-geo.mjs:1 |
| P0-02 | required | DONE | tools/geo/DATA_SOURCES.md:1 |
| P0-03 | required | DONE | backend/src/main/java/com/example/exposeit/Post/Entity/IndianState.java:1 |
| P0-04 | required | DONE | backend/src/main/java/com/example/exposeit/Post/Service/StateResolverService.java:31 |
| P0-05 | required | DONE | backend/src/main/java/com/example/exposeit/Post/Service/PostService.java:59 |
| P0-06 | required | DONE | backend/src/main/resources/db/migration/V10__add_post_state.sql:1 |
| P0-07 | required | DONE | backend/src/main/java/com/example/exposeit/Post/Job/StateBackfillJob.java:23 |
| P0-08 | required | DONE | backend/src/main/java/com/example/exposeit/Post/Service/PostIndexSyncService.java:23 |
| P0-09 | required | DONE | backend/src/main/java/com/example/exposeit/Post/DTO/PostResponse.java:23 |
| P0-10 | required | DONE | backend/src/main/java/com/example/exposeit/Post/Controller/PostController.java:54 |
| P0-11 | required | DONE | backend/src/main/java/com/example/exposeit/Post/Controller/PostController.java:70 |
| P0-12 | required | DONE | backend/src/main/java/com/example/exposeit/State/Controller/StateController.java:20 |
| P0-13 | required | DONE | backend/src/test/java/com/example/exposeit/post/StateResolverServiceTest.java:24 |
| P0-14 | required | DONE | backend/src/test/java/com/example/exposeit/integration/Phase0ABackendIntegrationTest.java:38 |
| P0-15 | required | DONE | Live terminal curl executions against port 8080 (recorded below) |

---

## Raw Command Outputs

### 1. Geo Preparation (`tools/geo/prepare-geo.mjs`)
```
=== [P0-01] Prepare India GeoJSON Dataset ===
[P0-01] Using existing raw download: E:\Downloads\Expose-It-Again\tools\geo\raw\india-districts.geojson
[P0-01] Dissolving districts into states via mapshaper...
[dissolve] Dissolved 760 features into 36 features
[o] Wrote E:\Downloads\Expose-It-Again\tools\geo\raw\india-states-dissolved.geojson
[P0-01] Reading and mapping state features...
[P0-01] Running hard validation checks:
- Feature count: 36 (Expected: 36)
- Jammu and Kashmir (IN-JK) present: true, Ladakh (IN-LA) present: true
- Telangana (IN-TG) present: true, Andhra Pradesh (IN-AP) present: true
- Dadra and Nagar Haveli and Daman and Diu (IN-DH) feature count: 1 (Expected: 1)
- All 36 canonical state codes are uniquely present without duplicates or omissions.
[P0-01] Wrote full-res GeoJSON: E:\Downloads\Expose-It-Again\backend\src\main\resources\geo\india-states.geojson (194.3 KB)
[P0-01] Generating simplified GeoJSON for frontend (target <= 300 KB)...
- Tested simplify 4%: size = 19.5 KB (20016 bytes)
[P0-01] Wrote simplified GeoJSON: E:\Downloads\Expose-It-Again\frontend\public\geo\india-states.simplified.geojson (19.5 KB <= 300 KB limit)
=== [P0-01] All checks passed successfully. ===
```

### 2. State Resolver Unit Tests (`P0-13`)
```
[INFO] Scanning for projects...
[INFO] 
[INFO] ------------------------< com.example:Backend >-------------------------
[INFO] Building ExposeIT 0.0.1-SNAPSHOT
[INFO]   from pom.xml
[INFO] --------------------------------[ jar ]---------------------------------
[INFO] 
[INFO] --- surefire:3.5.5:test (default-test) @ Backend ---
[INFO] Using auto detected provider org.apache.maven.surefire.junitplatform.JUnitPlatformProvider
[INFO] 
[INFO] -------------------------------------------------------
[INFO]  T E S T S
[INFO] -------------------------------------------------------
[INFO] Running com.example.exposeit.post.StateResolverServiceTest
15:33:00.835 [main] INFO com.example.exposeit.Post.Service.StateResolverService -- Initializing StateResolverService with resource: geo/india-states.geojson
15:33:01.011 [main] INFO com.example.exposeit.Post.Service.StateResolverService -- Successfully loaded and indexed 36 Indian state features in STRtree.
[INFO] Tests run: 12, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.369 s -- in com.example.exposeit.post.StateResolverServiceTest
[INFO] 
[INFO] Results:
[INFO] 
[INFO] Tests run: 12, Failures: 0, Errors: 0, Skipped: 0
[INFO] 
[INFO] ------------------------------------------------------------------------
[INFO] BUILD SUCCESS
[INFO] ------------------------------------------------------------------------
[INFO] Total time:  3.078 s
[INFO] Finished at: 2026-10-29T15:33:01+05:30
[INFO] ------------------------------------------------------------------------
```

### 3. Backend Integration Tests (`P0-14`)
```
[INFO] Scanning for projects...
[INFO] 
[INFO] ------------------------< com.example:Backend >-------------------------
[INFO] Building ExposeIT 0.0.1-SNAPSHOT
[INFO]   from pom.xml
[INFO] --------------------------------[ jar ]---------------------------------
[INFO] 
[INFO] --- surefire:3.5.5:test (default-test) @ Backend ---
[INFO] Using auto detected provider org.apache.maven.surefire.junitplatform.JUnitPlatformProvider
[INFO] 
[INFO] -------------------------------------------------------
[INFO]  T E S T S
[INFO] -------------------------------------------------------
[INFO] Running com.example.exposeit.integration.Phase0ABackendIntegrationTest
2026-10-29T15:34:03.510+05:30  INFO 20000 --- [ExposeIT] [           main] c.e.exposeit.Post.Job.StateBackfillJob   : Starting post state backfill job...
2026-10-29T15:34:03.546+05:30  INFO 20000 --- [ExposeIT] [           main] c.e.exposeit.Post.Job.StateBackfillJob   : State backfill job completed. Total checked: 1, Resolved: 1, Unresolved (kept NULL): 0
2026-10-29T15:34:04.230+05:30  INFO 20000 --- [ExposeIT] [           main] c.e.e.Post.Service.PostIndexSyncService  : Successfully indexed post 2f01c2e7-9c6e-4961-8cb1-4874a3605980 into Elasticsearch
2026-10-29T15:34:04.316+05:30  INFO 20000 --- [ExposeIT] [           main] c.e.e.Post.Service.PostIndexSyncService  : Successfully indexed post 503113ab-8e37-4f99-a522-548ed23ceeca into Elasticsearch
2026-10-29T15:34:04.374+05:30  INFO 20000 --- [ExposeIT] [           main] c.e.e.Post.Service.PostIndexSyncService  : Successfully indexed post 987ca307-872c-432e-ad06-6113ac20f2fe into Elasticsearch
2026-10-29T15:34:04.506+05:30  INFO 20000 --- [ExposeIT] [           main] c.e.e.Post.Service.PostIndexSyncService  : Reindexed 4 posts into Elasticsearch
2026-10-29T15:34:05.203+05:30  INFO 20000 --- [ExposeIT] [           main] c.e.e.Post.Service.PostIndexSyncService  : Successfully indexed post 097600d9-02e2-4802-b770-bff2ff9d7379 into Elasticsearch
2026-10-29T15:34:05.552+05:30  INFO 20000 --- [ExposeIT] [           main] c.e.exposeit.State.Service.StateService  : Refreshed state summaries cache with 36 states.
[INFO] Tests run: 7, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 37.81 s -- in com.example.exposeit.integration.Phase0ABackendIntegrationTest
[INFO] 
[INFO] Results:
[INFO] 
[INFO] Tests run: 7, Failures: 0, Errors: 0, Skipped: 0
[INFO] 
[INFO] ------------------------------------------------------------------------
[INFO] BUILD SUCCESS
[INFO] ------------------------------------------------------------------------
[INFO] Total time:  40.954 s
[INFO] Finished at: 2026-10-29T15:34:06+05:30
[INFO] ------------------------------------------------------------------------
```

### 4. Live Curl Outputs (`P0-15`)

#### A. Post Outside India (London: 51.5074, -0.1278) -> 400 Rejection
```bash
curl.exe -s -w "\nHTTP_STATUS: %{http_code}\n" -b cookies.txt -X POST http://127.0.0.1:8080/api/posts -H "Content-Type: application/json" -d "@post_london.json"
```
```json
{"status":400,"error":"Bad Request","message":"Location must be within India","timeStamp":"2026-10-29T09:53:57.803222500Z","errors":{"latitude":"Location must be within India"}}
HTTP_STATUS: 400
```

#### B. Post Creation Across States
```bash
curl.exe -s -w "\nHTTP_STATUS: %{http_code}\n" -b cookies.txt -X POST http://127.0.0.1:8080/api/posts -H "Content-Type: application/json" -d "@post_punjab_garbage.json"
curl.exe -s -w "\nHTTP_STATUS: %{http_code}\n" -b cookies.txt -X POST http://127.0.0.1:8080/api/posts -H "Content-Type: application/json" -d "@post_punjab_infra.json"
curl.exe -s -w "\nHTTP_STATUS: %{http_code}\n" -b cookies.txt -X POST http://127.0.0.1:8080/api/posts -H "Content-Type: application/json" -d "@post_mumbai_garbage.json"
curl.exe -s -w "\nHTTP_STATUS: %{http_code}\n" -b cookies.txt -X POST http://127.0.0.1:8080/api/posts -H "Content-Type: application/json" -d "@post_delhi_water.json"
```
```json
{"id":"3a2df626-b36a-4582-849f-964868f5caca","title":"Massive pothole with garbage on Mohali road","description":"Garbage accumulation in road pit","latitude":30.7046,"longitude":76.7179,"state":"IN-PB","stateName":"Punjab","mediaFiles":[],"categories":["GARBAGE"],"authorName":"curl_user","createdAt":"2026-10-29T09:54:14.158406Z","likes":0,"commentCount":0,"likedByMe":false}
HTTP_STATUS: 201
{"id":"aa88338f-9da3-499b-9b54-10abf576f0b4","title":"Highway flyover expansion joint damaged","description":"Ludhiana bypass road issue","latitude":30.901,"longitude":75.8573,"state":"IN-PB","stateName":"Punjab","mediaFiles":[],"categories":["INFRASTRUCTURE"],"authorName":"curl_user","createdAt":"2026-10-29T09:54:14.375825Z","likes":0,"commentCount":0,"likedByMe":false}
HTTP_STATUS: 201
{"id":"f6edea83-2367-42f6-9e6d-4c2fcf7fe8c1","title":"Marine Drive promenade trash cleanup","description":"Garbage along sea face","latitude":19.076,"longitude":72.8777,"state":"IN-MH","stateName":"Maharashtra","mediaFiles":[],"categories":["GARBAGE"],"authorName":"curl_user","createdAt":"2026-10-29T09:54:14.462491Z","likes":0,"commentCount":0,"likedByMe":false}
HTTP_STATUS: 201
{"id":"80f96f5e-7d9f-4380-aed2-5527456bd64a","title":"Connaught Place water pipe leak and pothole","description":"Water overflowing onto main circle","latitude":28.6139,"longitude":77.209,"state":"IN-DL","stateName":"Delhi","mediaFiles":[],"categories":["WATER_SUPPLY"],"authorName":"curl_user","createdAt":"2026-10-29T09:54:14.556246Z","likes":0,"commentCount":0,"likedByMe":false}
HTTP_STATUS: 201
```

#### C. Unified Feed Query: `q` alone (`q=pothole`)
```bash
curl.exe -s -b cookies.txt "http://127.0.0.1:8080/api/posts?q=pothole"
```
```json
{"content":[{"id":"80f96f5e-7d9f-4380-aed2-5527456bd64a","title":"Connaught Place water pipe leak and pothole","description":"Water overflowing onto main circle","latitude":28.6139,"longitude":77.209,"state":"IN-DL","stateName":"Delhi","mediaFiles":[],"categories":["WATER_SUPPLY"],"authorName":"curl_user","createdAt":"2026-10-29T09:54:14.556246Z","likes":0,"commentCount":0,"likedByMe":false},{"id":"3a2df626-b36a-4582-849f-964868f5caca","title":"Massive pothole with garbage on Mohali road","description":"Garbage accumulation in road pit","latitude":30.7046,"longitude":76.7179,"state":"IN-PB","stateName":"Punjab","mediaFiles":[],"categories":["GARBAGE"],"authorName":"curl_user","createdAt":"2026-10-29T09:54:14.158406Z","likes":0,"commentCount":0,"likedByMe":false}],"number":0,"size":20,"totalElements":2,"totalPages":1,"last":true}
```

#### D. Unified Feed Query: `state` alone (`state=IN-PB`)
```bash
curl.exe -s -b cookies.txt "http://127.0.0.1:8080/api/posts?state=IN-PB"
```
```json
{"content":[{"id":"aa88338f-9da3-499b-9b54-10abf576f0b4","title":"Highway flyover expansion joint damaged","description":"Ludhiana bypass road issue","latitude":30.901,"longitude":75.8573,"state":"IN-PB","stateName":"Punjab","mediaFiles":[],"categories":["INFRASTRUCTURE"],"authorName":"curl_user","createdAt":"2026-10-29T09:54:14.375825Z","likes":0,"commentCount":0,"likedByMe":false},{"id":"3a2df626-b36a-4582-849f-964868f5caca","title":"Massive pothole with garbage on Mohali road","description":"Garbage accumulation in road pit","latitude":30.7046,"longitude":76.7179,"state":"IN-PB","stateName":"Punjab","mediaFiles":[],"categories":["GARBAGE"],"authorName":"curl_user","createdAt":"2026-10-29T09:54:14.158406Z","likes":0,"commentCount":0,"likedByMe":false}],"number":0,"size":20,"totalElements":2,"totalPages":1,"last":true}
```

#### E. Unified Feed Query: `categories` alone (`categories=GARBAGE`)
```bash
curl.exe -s -b cookies.txt "http://127.0.0.1:8080/api/posts?categories=GARBAGE"
```
```json
{"content":[{"id":"f6edea83-2367-42f6-9e6d-4c2fcf7fe8c1","title":"Marine Drive promenade trash cleanup","description":"Garbage along sea face","latitude":19.076,"longitude":72.8777,"state":"IN-MH","stateName":"Maharashtra","mediaFiles":[],"categories":["GARBAGE"],"authorName":"curl_user","createdAt":"2026-10-29T09:54:14.462491Z","likes":0,"commentCount":0,"likedByMe":false},{"id":"3a2df626-b36a-4582-849f-964868f5caca","title":"Massive pothole with garbage on Mohali road","description":"Garbage accumulation in road pit","latitude":30.7046,"longitude":76.7179,"state":"IN-PB","stateName":"Punjab","mediaFiles":[],"categories":["GARBAGE"],"authorName":"curl_user","createdAt":"2026-10-29T09:54:14.158406Z","likes":0,"commentCount":0,"likedByMe":false}],"number":0,"size":20,"totalElements":2,"totalPages":1,"last":true}
```

#### F. Unified Feed Query: Geo Radius alone (`lat=30.7046&lon=76.7179&radiusKm=5`)
```bash
curl.exe -s -b cookies.txt "http://127.0.0.1:8080/api/posts?lat=30.7046&lon=76.7179&radiusKm=5"
```
```json
{"content":[{"id":"3a2df626-b36a-4582-849f-964868f5caca","title":"Massive pothole with garbage on Mohali road","description":"Garbage accumulation in road pit","latitude":30.7046,"longitude":76.7179,"state":"IN-PB","stateName":"Punjab","mediaFiles":[],"categories":["GARBAGE"],"authorName":"curl_user","createdAt":"2026-10-29T09:54:14.158406Z","likes":0,"commentCount":0,"likedByMe":false}],"number":0,"size":20,"totalElements":1,"totalPages":1,"last":true}
```

#### G. Unified Feed Query: Combined Filters (`state=IN-PB&categories=GARBAGE&q=pothole`)
```bash
curl.exe -s -b cookies.txt "http://127.0.0.1:8080/api/posts?state=IN-PB&categories=GARBAGE&q=pothole"
```
```json
{"content":[{"id":"3a2df626-b36a-4582-849f-964868f5caca","title":"Massive pothole with garbage on Mohali road","description":"Garbage accumulation in road pit","latitude":30.7046,"longitude":76.7179,"state":"IN-PB","stateName":"Punjab","mediaFiles":[],"categories":["GARBAGE"],"authorName":"curl_user","createdAt":"2026-10-29T09:54:14.158406Z","likes":0,"commentCount":0,"likedByMe":false}],"number":0,"size":20,"totalElements":1,"totalPages":1,"last":true}
```

#### H. Unified Feed Query: Combined with Sort (`state=IN-PB&sort=latest`)
```bash
curl.exe -s -b cookies.txt "http://127.0.0.1:8080/api/posts?state=IN-PB&sort=latest"
```
```json
{"content":[{"id":"aa88338f-9da3-499b-9b54-10abf576f0b4","title":"Highway flyover expansion joint damaged","description":"Ludhiana bypass road issue","latitude":30.901,"longitude":75.8573,"state":"IN-PB","stateName":"Punjab","mediaFiles":[],"categories":["INFRASTRUCTURE"],"authorName":"curl_user","createdAt":"2026-10-29T09:54:14.375825Z","likes":0,"commentCount":0,"likedByMe":false},{"id":"3a2df626-b36a-4582-849f-964868f5caca","title":"Massive pothole with garbage on Mohali road","description":"Garbage accumulation in road pit","latitude":30.7046,"longitude":76.7179,"state":"IN-PB","stateName":"Punjab","mediaFiles":[],"categories":["GARBAGE"],"authorName":"curl_user","createdAt":"2026-10-29T09:54:14.158406Z","likes":0,"commentCount":0,"likedByMe":false}],"number":0,"size":20,"totalElements":2,"totalPages":1,"last":true}
```

#### I. Invalid State Query (`state=IN-XX`) -> 400
```bash
curl.exe -s -w "\nHTTP_STATUS: %{http_code}\n" -b cookies.txt "http://127.0.0.1:8080/api/posts?state=IN-XX"
```
```json
{"status":400,"error":"Bad Request","message":"Invalid or unknown state code: IN-XX","timeStamp":"2026-10-29T09:55:52.291396500Z"}
HTTP_STATUS: 400
```

#### J. States Summary Query (`GET /api/states`) -> All 36 Entries with Post Counts
```bash
curl.exe -s -b cookies.txt "http://127.0.0.1:8080/api/states"
```
```json
[{"code":"IN-AN","name":"Andaman and Nicobar Islands","postCount":0},{"code":"IN-AP","name":"Andhra Pradesh","postCount":0},{"code":"IN-AR","name":"Arunachal Pradesh","postCount":0},{"code":"IN-AS","name":"Assam","postCount":0},{"code":"IN-BR","name":"Bihar","postCount":0},{"code":"IN-CH","name":"Chandigarh","postCount":0},{"code":"IN-CT","name":"Chhattisgarh","postCount":0},{"code":"IN-DH","name":"Dadra and Nagar Haveli and Daman and Diu","postCount":0},{"code":"IN-DL","name":"Delhi","postCount":1},{"code":"IN-GA","name":"Goa","postCount":0},{"code":"IN-GJ","name":"Gujarat","postCount":0},{"code":"IN-HR","name":"Haryana","postCount":0},{"code":"IN-HP","name":"Himachal Pradesh","postCount":0},{"code":"IN-JK","name":"Jammu and Kashmir","postCount":0},{"code":"IN-JH","name":"Jharkhand","postCount":0},{"code":"IN-KA","name":"Karnataka","postCount":0},{"code":"IN-KL","name":"Kerala","postCount":0},{"code":"IN-LA","name":"Ladakh","postCount":0},{"code":"IN-LD","name":"Lakshadweep","postCount":0},{"code":"IN-MP","name":"Madhya Pradesh","postCount":0},{"code":"IN-MH","name":"Maharashtra","postCount":1},{"code":"IN-MN","name":"Manipur","postCount":0},{"code":"IN-ML","name":"Meghalaya","postCount":0},{"code":"IN-MZ","name":"Mizoram","postCount":0},{"code":"IN-NL","name":"Nagaland","postCount":0},{"code":"IN-OD","name":"Odisha","postCount":0},{"code":"IN-PY","name":"Puducherry","postCount":0},{"code":"IN-PB","name":"Punjab","postCount":2},{"code":"IN-RJ","name":"Rajasthan","postCount":0},{"code":"IN-SK","name":"Sikkim","postCount":0},{"code":"IN-TN","name":"Tamil Nadu","postCount":0},{"code":"IN-TG","name":"Telangana","postCount":0},{"code":"IN-TR","name":"Tripura","postCount":0},{"code":"IN-UP","name":"Uttar Pradesh","postCount":0},{"code":"IN-UK","name":"Uttarakhand","postCount":0},{"code":"IN-WB","name":"West Bengal","postCount":0}]
```

### 5. Frontend Lint (`npm run lint`)
```
> frontend@0.1.0 lint
> eslint

✖ 5 problems (0 errors, 5 warnings)
```

### 6. Frontend Build (`npm run build`)
```
> frontend@0.1.0 build
> next build

▲ Next.js 16.2.4 (Turbopack)

⚠ The "middleware" file convention is deprecated. Please use "proxy" instead. Learn more: https://nextjs.org/docs/messages/middleware-to-proxy
  Creating an optimized production build ...
✓ Compiled successfully in 2.1s
  Running TypeScript ...
  Finished TypeScript in 2.3s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/6) ...
  Generating static pages using 7 workers (1/6) 
  Generating static pages using 7 workers (2/6) 
  Generating static pages using 7 workers (4/6) 
✓ Generating static pages using 7 workers (6/6) in 654ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ ○ /dashboard
├ ○ /login
└ ○ /register

ƒ Proxy (Middleware)

○  (Static)  prerendered as static content
```

### 7. Frontend Tests (`npm test`)
```
> frontend@0.1.0 test
> vitest run

 RUN  v5.0.5 E:/Downloads/Expose-It-Again/frontend

 ✓ src/lib/errors.test.ts (10 tests) 5ms
 ✓ src/lib/axios.test.ts (5 tests) 75ms

 Test Files  2 passed (2)
      Tests  15 passed (15)
   Start at  15:36:20
   Duration  1.98s (environment 87%, import 9%, tests 2%, worker 1%, transform 1%)
```

### 8. Full Backend Unit Tests (`mvnw test`)
```
[INFO] Results:
[INFO] 
[INFO] Tests run: 77, Failures: 0, Errors: 0, Skipped: 0
[INFO] 
[INFO] ------------------------------------------------------------------------
[INFO] BUILD SUCCESS
[INFO] ------------------------------------------------------------------------
[INFO] Total time:  13.486 s
[INFO] Finished at: 2026-10-29T15:34:53+05:30
[INFO] ------------------------------------------------------------------------
```

---

## Contract gaps

None. All backend endpoints (`GET /api/posts`, `GET /api/states`, `POST /api/posts` with automatic state resolution and rejection for coordinates outside India) and DTO shapes (`state`, `stateName`, `postCount`, filter query parameters) strictly adhere to `API_CONTRACT.md` and `frontend/src/lib/types.ts`.

---

## Deviations from the plan

The plan designated `yashveeeeeer/india-geodata` as the primary dataset source and `udit-001/india-maps-data` as the explicit fallback. As noted in Section 3.1, the primary source assets on GitHub releases are packaged exclusively in `.7z` archives requiring external system tools not present in the execution environment. Per the fallback protocol in Section 3.1, `prepare-geo.mjs` downloaded `udit-001/india-maps-data`, dissolved the 760 district boundaries into state boundaries via `mapshaper -dissolve st_nm`, and verified all 5 required assertions (36 features, JK/Ladakh separate, TG/AP separate, DH merged, 0 missing or duplicate states). Both full-resolution and simplified GeoJSON artifacts were produced and validated.
