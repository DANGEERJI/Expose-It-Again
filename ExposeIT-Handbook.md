# ExposeIT — Architecture Handbook

*A civic issue reporting platform. This document is the fast, no-code-required orientation to how the backend is designed and why.*

---

## 1. What is ExposeIT?

ExposeIT is a backend (Next.js frontend + **Spring Boot** backend) that lets citizens report, discover, and track real-world public issues — potholes, garbage, water shortages, power outages, illegal dumping, corruption, and similar problems. Every report is tied to a **physical location**, making geography a first-class concern rather than an afterthought.

The backend owns authentication, issue creation, discovery, search, and (eventually) the social layer around all of that — likes, comments, follows, notifications — behind a secure REST API.

**Non-functional priorities, in order:** security, scalability, maintainability, readability, extensibility, performance. Fewer lines of code is never the goal.

---

## 2. Core Philosophy (7 rules that shape every decision)

| # | Principle | In practice |
|---|-----------|-------------|
| 1 | **PostgreSQL is the single source of truth** | If Redis and Elasticsearch both vanished, the app could rebuild itself entirely from Postgres. Never violated. |
| 2 | **Search is independent from storage** | Elasticsearch holds a *duplicate*, search-optimized copy of certain data. Postgres changes → Elasticsearch is synced to match. |
| 3 | **Business logic lives only in Services** | Controllers, Repositories, and Entities are never allowed to contain business rules. |
| 4 | **Authentication is stateless** | JWT access tokens, no server-side sessions. Refresh tokens exist purely so users aren't forced to re-login constantly. |
| 5 | **Strict layer separation** | Controller → Service → Repository → Database. Skipping a layer is treated as an architectural regression. |
| 6 | **Location is a first-class concept** | Coordinates, geohashing, spatial indexing, and geo-filtering are core features, not bolt-ons. |
| 7 | **Design for future scale** | Stateless auth, dedicated search engine, external cache, UUID IDs, and layered architecture all exist so the monolith can later be split into services if needed. |

---

## 3. Request Lifecycle (the one diagram that explains everything)

```
Client
  → Spring Security Filter Chain
  → JWTAuthenticationFilter        (identifies the user, once per request)
  → Controller                    (HTTP in/out only)
  → DTO Validation
  → Service                       (all business rules live here)
  → Repository                    (persistence only)
  → PostgreSQL                    (source of truth)
       → Elasticsearch sync       (for searchable data)
       → Redis                    (optional cache / counters)
```

Every layer has **exactly one job**. Breaking that boundary — a Controller querying a Repository directly, an Entity containing a `login()` method, a Service manually parsing a JWT — is considered a bug in the architecture, not a style preference.

---

## 4. Project Structure

ExposeIT uses **feature-based packaging**, not the traditional "all controllers in one folder" layout. Each business capability is a self-contained module owning its own Controller, DTOs, Entities, Repository, Service, and Config.

```
com.exposeit
 ├── Authentication   → identity, JWT, refresh tokens, login/logout
 ├── User             → profile data, relationships (not identity verification)
 ├── Post             → the core civic-issue reporting feature
 ├── Config           → framework/infrastructure wiring only
 └── ExposeItApplication
```

**Why:** easier navigation, less coupling, and — if it's ever needed — each module can be lifted out into its own microservice with minimal rework.

**Ownership rule:** every class has exactly one clear owner. `NotificationService` never implements authentication; `AuthenticationService` never sends notifications. Dependencies only ever point *downward* (Controller → Service → Repository), never sideways or up.

**Planned future modules** (same pattern, same discipline): Comment, Bookmark, Notification, Follow, Admin, Analytics, Moderation, Media, Search.

---

## 5. Foundation & Infrastructure

- **Language:** Java 25 — modern features (records, pattern matching, text blocks) preferred over legacy style.
- **Framework:** Spring Boot 4.x, relying on its conventions rather than custom infrastructure.
- **Build tool:** Maven — all dependencies, compilation, and packaging.
- **Config:** centralized in `application.yaml`; nothing is hardcoded into Java classes. Environments (dev/test/prod) differ only in config, never in code.
- **Containerization:** Docker, for reproducible deployment.
- **External systems:** PostgreSQL (storage), Elasticsearch (search), Redis (cache) — three systems, three distinct jobs, none replaces another.
- Everything is Spring-managed (dependency injection). Services never do `new SomeService()`; they get things injected.

---

## 6. Authentication Module

**Question it answers:** *"Who is making this request?"*

Design goals: secure, stateless, centralized (only `AuthenticationService` ever touches JWTs/passwords/refresh tokens), framework-driven (leans on Spring Security rather than hand-rolled logic), and future-proof (OAuth, MFA, email verification can be added without a redesign).

**Login flow:**
```
POST /auth/login → AuthController → AuthenticationService
  → AuthenticationManager → DaoAuthenticationProvider → UserDetailsService
  → UserRepository → password verified via BCrypt
  → JWTService generates access token
  → RefreshTokenService generates + persists refresh token
  → Cookies set on response
```

- **Passwords:** hashed with BCrypt, never recoverable, never compared manually.
- **Access tokens (JWT):** short-lived, stateless, verified on every request.
- **Refresh tokens:** the opposite of a JWT — deliberately **stored in PostgreSQL** so the app can support logout and revocation now, with rotation and multi-device sessions as designed-for, not-yet-built extensions (see §12.1). As implemented today, `POST /refresh` only reissues the access token — the refresh token itself is never rotated — and each new login deletes the user's existing refresh token, so a user has exactly one active session at a time.
- **Delivery:** via HTTP cookies rather than `Authorization` headers, so the browser handles it automatically.
- **Logout:** deletes the refresh token and expires cookies — it doesn't touch the user account itself.

---

## 7. Security Architecture

`JWTAuthenticationFilter` runs once per request (`OncePerRequestFilter`) and does exactly one job: read the cookie → validate the JWT via `JWTService` → load the user → populate Spring's `SecurityContext`. It does **not** check permissions, call unrelated services, or return responses.

```
Authentication Module   → "Who is the user?"
Security (filter chain) → "Can the request execute at all?"
Service layer           → "Can *this* authenticated user do *this* action?"
```

- Public endpoints (register, login, refresh) are explicitly allow-listed; everything else is denied by default.
- CORS is configured centrally in `SecurityConfiguration` — never handled ad hoc in a controller.
- Because auth is JWT/stateless, traditional session-based CSRF protection isn't the primary defense; any change touching cookies should be re-evaluated for CSRF implications.

---

## 8. Domain Model (current entities)

```
        User
       /    \
  RefreshToken   Post
```

| Entity | Represents | Notes |
|---|---|---|
| **User** | A registered citizen | Stores identity, auth info, and profile. Deliberately kept independent of Spring Security — `UserDetailsService` adapts it, rather than the entity being reshaped around the framework. An `AccountStatus` enum (`ACTIVE`/`BLOCKED`) is defined for future account-state handling but isn't yet a field on the entity — nothing enforces it today. |
| **RefreshToken** | Persistent login state | Has its own lifecycle (created → validated → revoked → deleted), which is why it's a full Entity rather than a field on User. The relationship is currently **one user → one token**: creating a new one deletes the user's previous token, so multi-device sessions are a planned extension, not current behavior. |
| **Post** | A reported civic issue | The platform's central object. Stores issue details, location, ownership, timestamps, category, visibility, and search metadata. Nearly every future feature (comments, likes, bookmarks, moderation) will hang off Post. |

All entities use **UUIDs** as identifiers (safer for distributed systems, harder to enumerate, database-independent).

**Golden rule:** Entities model data, not behavior. `User.login()` or `User.generateJWT()` should never exist — that logic belongs in a Service. Entities are also never serialized directly to JSON; they're always translated through a DTO first.

---

## 9. Search Layer (Elasticsearch)

**Why it exists:** PostgreSQL is excellent at structured, transactional data — but full-text search, fuzzy matching, autocomplete, relevance ranking, and geospatial queries at scale are not its strength. Rather than force SQL to do this job, ExposeIT keeps a second, search-optimized copy of relevant data in Elasticsearch.

```
Post Entity → PostgreSQL (source of truth)
                 → sync →  PostDocument in Elasticsearch (search only)
```

- Elasticsearch **never** owns authentication, relationships, business rules, or ownership checks — those stay in Postgres/Service layer.
- If Postgres and Elasticsearch ever disagree, **Postgres always wins**. Elasticsearch is a mirror, not a second brain.

---

## 10. Caching Layer (Redis)

Redis is a **performance optimization**, never a data store. It exists to cut latency and database load for frequently-read data, counters, trending calculations, and short-lived state.

```
PostgreSQL      → permanent business data
Elasticsearch   → search optimization
Redis           → temporary performance layer
```

**Rule of thumb:**
- Use Redis for: hot reads, counters, rate limiting, trending, temporary state.
- Never use Redis for: anything that must survive a restart, relationships, audit trails, or authentication ownership. If Redis is wiped, the app should recover by rebuilding from Postgres — nothing should be *lost*.

---

## 11. The REST API

Convention: resource-oriented, stateless, consistent error shapes. Current base paths are `/api/auth` and `/api/posts` (no version prefix yet — a `/v1` convention is intended for when a breaking change first requires it, but hasn't been introduced).

### Live today

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Create account, hash password |
| POST | `/api/auth/login` | Public | Verify credentials via `AuthenticationManager`, issue access + refresh cookies |
| POST | `/api/auth/refresh` | Refresh-token cookie | Verify refresh token, issue a new access token (refresh token itself is not rotated) |
| POST | `/api/auth/logout` | Refresh-token cookie (optional) | Delete refresh token, expire cookies |
| POST | `/api/posts` | Required | Create a civic issue → persist to Postgres → index into Elasticsearch |
| GET | `/api/posts/trending` | Required | Global trending posts, paged, sorted by likes |
| GET | `/api/posts/nearby/trending` | Required | Posts near a given lat/lon, paged, sorted by recency |
| GET | `/api/posts/filter` | Required | Posts matching one or more categories, paged, sorted by recency |
| GET | `/api/posts/search` | Required | Fuzzy keyword search across title + description |

There is currently no unauthenticated read access anywhere under `/api/posts` — every route requires a valid `access_token` cookie under the present `SecurityConfiguration`. See §12.3 for full request/response shapes.

### Planned

`POST /comments` · `DELETE /comments/{id}` · `POST /bookmarks` · `DELETE /bookmarks` · `GET /notifications` · `POST /follow` · `DELETE /follow` · `GET /feed`

**Status code conventions:** `200` OK · `201` created · `400` bad request · `401` unauthenticated · `403` forbidden · `404` not found · `409` conflict · `500` server error. Error responses never leak stack traces, SQL errors, or internal class names.

---

## 12. Module Interface Reference

*This section exists so you (or an assistant helping you) can look up what a module accepts and returns without opening the source — the authoritative, code-accurate reference. Earlier narrative sections have been updated to match; a few implementation details worth keeping in mind day-to-day are still called out below as **Note**s.*

For each endpoint: **Auth** describes what the current `SecurityConfiguration` actually enforces (only `/api/auth/**` and `/actuator/health` are public — every other endpoint, including all of Post, requires a valid `access_token` cookie).

---

### 12.1 Authentication Module

**Base path:** `/api/auth`

| Method | Path | Auth | Request body | Success | Failure |
|---|---|---|---|---|---|
| POST | `/register` | Public | `AuthRegister` | `201` + `"Registration Successful!"` | `409` + message if username/email taken |
| POST | `/login` | Public | `AuthRequest` | `200` + `"Login Successful!"`; sets `access_token` + `refresh_token` cookies | `401` + `"Invalid Credentials!"` |
| POST | `/refresh` | Cookie `refresh_token` | none | `200` + `"Refreshed"`; rotates `access_token` cookie only | `401` + error message; also deletes the refresh token and clears both cookies |
| POST | `/logout` | Cookie `refresh_token` (optional) | none | `200` + `"Success!"`; clears both cookies, deletes refresh token from DB | — |

**Request/response DTOs**

| DTO | Fields |
|---|---|
| `AuthRegister` | `userName` (required), `email` (required, must be valid email), `password` (required) |
| `AuthRequest` | `userName` (required), `password` (required) |

**Cookies issued** (both `HttpOnly`, `Path=/`):

| Cookie | Lifetime | Set by |
|---|---|---|
| `access_token` | 900s / 15 min (`application.security.jwt-expiration`) | login, refresh |
| `refresh_token` | 1,296,000s / 15 days (`application.security.refresh-expiration`) | login only |

**Service methods** (in case another module needs to call in-process rather than via HTTP):

| Class.method | Signature | Behavior / throws |
|---|---|---|
| `AuthenticationService.register` | `(AuthRegister request) -> void` | Throws `RuntimeException` if username or email already taken |
| `AuthenticationService.login` | `(AuthRequest, HttpServletResponse) -> void` | Authenticates via `AuthenticationManager`, sets both cookies. Throws `AuthenticationException` |
| `AuthenticationService.refreshToken` | `(String refreshToken, HttpServletResponse) -> void` | Verifies expiry, issues a **new access token only**. Throws `RuntimeException` (not found) / `IllegalStateException` (expired) |
| `AuthenticationService.logout` | `(String refreshToken, HttpServletResponse) -> void` | Deletes refresh token (if present), expires both cookies |
| `JWTService.generateToken` | `(UserDetails)` or `(Map<String,Object> extraClaims, UserDetails) -> String` | Signs a JWT, subject = username |
| `JWTService.extractUsername` | `(String token) -> String` | |
| `JWTService.isTokenValid` | `(String token, UserDetails) -> Boolean` | Checks subject match + expiry |
| `RefreshTokenService.createRefreshToken` | `(String username) -> RefreshToken` | Deletes any existing refresh token for that user first — enforces **one active session per user** (see §8) |
| `RefreshTokenService.verifyExpiration` | `(RefreshToken) -> RefreshToken` | Deletes the token and throws `IllegalStateException` if expired |
| `RefreshTokenService.deleteByToken` | `(String token) -> void` | |

---

### 12.2 User Module

No controller, service, or DTOs exist yet — this module is currently just the `User` entity + `UserRepository`, consumed internally by Authentication and Post.

**`User` entity fields:** `id` (UUID), `userName` (unique), `email` (unique), `password` (BCrypt hash), `role` (`Role` enum: `USER` default / `ADMIN`), `bio` (nullable), `createdAt`.

**Note:** `AccountStatus` (`ACTIVE` / `BLOCKED`) exists as an enum but the field on `User` is commented out — account blocking isn't wired up yet (see §8).

**`UserRepository` methods:** `findByUserName(String) -> Optional<User>` · `findByEmail(String) -> Optional<User>`

No profile-read/edit REST surface exists yet (matches the roadmap — planned).

---

### 12.3 Post Module

**Base path:** `/api/posts` — every route below requires authentication under the current security config, including the GETs (see §11).

| Method | Path | Query params | Request body | Returns |
|---|---|---|---|---|
| POST | `/api/posts` | — | `PostCreateRequest` | `201` + `PostResponse` |
| GET | `/api/posts/trending` | `page` (default 0), `size` (default 20) | — | `List<PostResponse>`, sorted by likes desc |
| GET | `/api/posts/nearby/trending` | `lat`, `lon` (required), `page`, `size` | — | `List<PostResponse>`, geohash 9-box search, sorted by recency |
| GET | `/api/posts/filter` | `categories` (Set<String>, required), `page`, `size` | — | `List<PostResponse>`, sorted by recency |
| GET | `/api/posts/search` | `keyword` (required), `page`, `size` | — | `List<PostResponse>`, fuzzy full-text match |

Create-post failure modes: `401` if the author (from the JWT principal) no longer exists; `400` for any other error, with the message included.

**`PostCreateRequest` fields:** `title` (required), `description` (required), `latitude` (required), `longitude` (required), `categories` (`Set<PostCategory>`, required, non-empty), `mediaFiles` (`List<String>`, optional), `likes` (`Integer`, optional — defaults to `0`).

**`PostCategory` enum:** `EDUCATION`, `GARBAGE`, `INFRASTRUCTURE`, `WATER_SUPPLY`, `CORRUPTION`, `PUBLIC_TRANSPORT`, `OTHER`.

**`PostResponse` fields:** `id` (string UUID), `title`, `description`, `latitude`, `longitude`, `mediaFiles` (`List<String>`), `categories` (`Set<PostCategory>`), `author` (username string), `createdAt` (`Instant`), `likes` (`Integer`).

**`PostService` methods:**

| Method | Signature | What it does |
|---|---|---|
| `createPost` | `(PostCreateRequest, String username) -> PostResponse` | Saves to Postgres, computes a 7-char exact geohash + 4-char bounding-box geohash, indexes a mirror `PostDocument` into Elasticsearch. Throws `UsernameNotFoundException` if the author doesn't resolve |
| `getGlobalTrending` | `(int page, int size) -> List<PostResponse>` | Reads from Elasticsearch, sorted by `likes` desc |
| `getNearbyRecent` | `(double lat, double lon, int page, int size) -> List<PostResponse>` | Builds the center geohash cell (precision 4) + its 8 neighbors, queries ES for any post in those cells, sorted by `createdAt` desc |
| `getPostByCategory` | `(Set<String> categories, int page, int size) -> List<PostResponse>` | ES term filter on `categories`, sorted by `createdAt` desc |
| `getPostByKeyword` | `(String keyword, int page, int size) -> List<PostResponse>` | ES `multi_match` fuzzy query across `title` (3x boost) and `description` |

**`SpatialIndexingUtils`** (static helpers, no Spring dependency):

| Method | Returns |
|---|---|
| `getExactGeoHash(lat, lon)` | 7-character geohash (stored on the document, currently *not* indexed as a searchable keyword field — the `@Field` annotation is commented out) |
| `getBoundingBoxPrefix(lat, lon)` | 4-character geohash prefix (indexed, used for regional bucketing) |
| `getNineBoxGeohashes(lat, lon)` | `List<String>` — the center 4-char cell plus its 8 adjacent cells, used to fake a "nearby" radius search |

**Repositories:**
- `PostRepository` (JPA): standard CRUD, plus `updateLikeCount(postId, likeCount)` — **Note:** exists but nothing currently calls it; it's a stub for the future likes feature.
- `PostElasticSearchRepository`: `findByGeohashPrefixIn`, `findByCategoriesIn`, `searchByKeyword` (custom `multi_match` query annotation).

---

### 12.4 Config Module

Not a REST-facing module, but worth knowing its exposed beans if you're wiring in something new:

| Class | Provides |
|---|---|
| `ApplicationConfig` | `UserDetailsService` bean (backed by `UserRepository.findByUserName`), `PasswordEncoder` bean (`BCryptPasswordEncoder`), `AuthenticationProvider` bean (`DaoAuthenticationProvider`), `AuthenticationManager` bean |
| `JWTAuthenticationFilter` | Runs once per request; reads `access_token` cookie → validates via `JWTService` → populates `SecurityContext`. On an expired token it short-circuits with `401` + `"Token Expired"` directly from the filter (bypassing the controller). On any other validation failure it logs and lets the request continue **unauthenticated** rather than rejecting it outright |
| `SecurityConfiguration` | CORS (origin `http://localhost:3000`, credentials allowed, methods `GET/POST/PUT/DELETE/OPTIONS`, all headers), CSRF disabled, stateless sessions, `/api/auth/**` and `/actuator/health` public, everything else authenticated, custom `401` entry point on unauthenticated access |

---

## 13. Guardrails — Absolute Rules

These are non-negotiable, regardless of how urgent a feature request seems:

- Never generate a JWT outside `JWTService`.
- Never authenticate manually or bypass `AuthenticationManager`.
- Never return raw Entity objects from an API — always go through a DTO/Mapper.
- Never let Redis or Elasticsearch become the authoritative source of data.
- Never put business logic in a Controller, Repository, or Entity.
- Never duplicate a Service (e.g. `AuthService` + `LoginService` + `CredentialService` all doing overlapping things).
- Never introduce circular dependencies between services.
- Never skip validation or wrap multi-step writes without a transaction.

### Common anti-patterns to watch for
- **Fat controllers** — a controller that validates, checks ownership, queries repos, updates the cache, *and* updates Elasticsearch. All of that belongs in a Service.
- **God services** — one service with 15 injected dependencies handling posts, comments, notifications, and search all at once. Split by responsibility instead.
- **Multiple sources of truth** — Postgres and Elasticsearch modified independently instead of one syncing from the other.
- **Premature optimization** — adding Redis or async pipelines before there's a measured problem to solve.

**Smell checklist:** if a controller exceeds ~150 lines, a service needs 10+ injected dependencies, or the same business rule is implemented in two places — stop and refactor before adding more.

---

## 14. Roadmap

**Functional:** profiles, likes, comments, bookmarks, notifications, follows, issue status tracking, admin moderation, recommendations, media uploads, real-time notifications, analytics.

**Already built:** Spring Boot + Security configuration, JWT auth, refresh tokens, user persistence, Postgres/Elasticsearch/Redis integration, and the foundational Post/issue management model.

**Long-term vision:** citizens report issues quickly, communities verify them, authorities discover what matters, search stays fast at any scale, and location-aware recommendations become possible — all without ever compromising the layer boundaries above.

---

### When extending this project, in order of preference:
1. Stay consistent with existing patterns.
2. Extend an existing module/service rather than creating a new one.
3. Prefer readability and explicit code over cleverness.
4. Never invent a second architecture alongside this one.
