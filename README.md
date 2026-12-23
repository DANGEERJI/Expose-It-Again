# ExposeIt

**Report, map, and discuss civic issues across India.**

![Java 25](https://img.shields.io/badge/Java-25-ED8B00?logo=openjdk&logoColor=white)
![Spring Boot 4.0.5](https://img.shields.io/badge/Spring%20Boot-4.0.5-6DB33F?logo=springboot&logoColor=white)
![Next.js 16.2.4](https://img.shields.io/badge/Next.js-16.2.4-000000?logo=nextdotjs&logoColor=white)
![React 19.2.4](https://img.shields.io/badge/React-19.2.4-61DAFB?logo=react&logoColor=000)
![TypeScript 5](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Elasticsearch](https://img.shields.io/badge/Elasticsearch-005571?logo=elasticsearch&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-DC382D?logo=redis&logoColor=white)
![Apache Kafka](https://img.shields.io/badge/Apache%20Kafka-231F20?logo=apachekafka&logoColor=white)

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Screenshots](#screenshots)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Running Tests](#running-tests)
- [API Overview](#api-overview)
- [Design System & UI Notes](#design-system--ui-notes)
- [Roadmap & Status](#roadmap--status)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)
- [License](#license)

---

## Overview

ExposeIt is a full-stack civic issue reporting platform built for India. Residents often lack a single, structured way to document local problems—damaged roads, uncollected garbage, water supply outages, broken public transport, or civic corruption—and see how issues cluster across their city or state.

ExposeIt lets authenticated users pin issues to exact coordinates within India (automatically resolved to one of 36 Indian states and union territories), tag them with up to 3 categories, browse and filter reports through a searchable geo-enabled feed, upvote issues, and hold threaded discussions.

---

## Features

| Area | Status | Details |
| :--- | :--- | :--- |
| **Authentication & Sessions** | Built | Registration, login, logout, and session refresh using `httpOnly` JWT access cookies (15 min) + database-backed refresh tokens (15 days), with `SameSite=Lax` and automatic 401 refresh queueing. |
| **Rate Limiting** | Built | Redis Lua-script rate limiters returning HTTP `429` with an exposed `Retry-After` header (10 registrations / 15 min / IP, 100 logins / 15 min / IP, 10 logins / 15 min / IP+user, 5 posts / min / user, 60 likes / min / user, 1 comment / 2 s / user). Live countdown shown in the UI. |
| **Issue Reporting (`/create`)** | Built | Title (max 200 chars), description (max 5000 chars), 1–3 categories (`EDUCATION`, `GARBAGE`, `INFRASTRUCTURE`, `WATER_SUPPLY`, `CORRUPTION`, `PUBLIC_TRANSPORT`, `OTHER`), interactive Leaflet pin picker with browser geolocation, live state detection, and server-side India-boundary validation via JTS Topology Suite. |
| **State Picker & India Map (`/pick-state`)** | Built | Interactive D3-Geo map of all 36 Indian states and union territories shaded by issue count, with keyboard navigation, hover tooltips, touch two-step panel, and searchable state list. |
| **Home Feed (`/dashboard`)** | Built | Full-bleed 3-column layout with infinite scroll, combined URL-synced filters (search query, categories, state, radius), sort tabs (`Latest`, `Top`, plus `Relevance` when searching), filter drawer/sheet, whole-card navigation, and optimistic upvoting. |
| **Explore (`/explore`)** | Built | Two modes synced with `?view=`: **Near a place** (Leaflet map with draggable pin, radius slider, highlighted result markers, compact list) and **By state** (choropleth India map + state panel linking to the filtered feed). |
| **Issue Detail (`/post/[id]`)** | Built | Full description, category badges, read-only Leaflet mini-map with Google Maps link, upvote/share actions, author-only delete with confirmation dialog, and friendly 404/error states. |
| **Threaded Comments** | Built | Root comments paginated newest-first, replies loaded on expand, backend depth capped at 5, visual nesting capped at 2 levels with `@mention` reply indicator, 2000-character composer with inline 429 handling, and delete confirmation showing reply count. |
| **User Profiles (`/u/[userName]`)** | Built | Public profile header (avatar, join date, issue count), infinite list of reported issues with `likedByMe` state, and own-profile logout (clears React Query cache and redirects to `/login`). |
| **Async Event Pipeline** | Built | Kafka-backed like and comment event consumers updating Redis/Elasticsearch counts, plus reconciliation jobs and startup Elasticsearch reindexing. |
| **Media File Uploads** | Planned | Backend `PostCreateRequest` accepts up to 10 `https://` `mediaFiles` URLs, but object storage / upload UI is not implemented yet. |
| **Admin Moderation UI** | Planned | Spring Security restricts `/api/admin/**` to `ROLE_ADMIN`, but no admin moderation endpoints or dashboard UI exist yet. |

---

## Screenshots

All screenshots are stored under [`docs/ui/`](docs/ui/).

| Login | State Picker |
| :---: | :---: |
| ![Login screen with split layout](docs/ui/p2/login-clean-1280.png) | ![Interactive India state picker map shaded by issue count](docs/ui/p3/pick-state-shaded-1280.png) |

| Home Feed | Issue Detail & Mini-Map |
| :---: | :---: |
| ![Full-bleed Home feed with rounded issue cards](docs/ui/p7b/after-home-1280.png) | ![Issue detail page with dark OpenStreetMap mini-map](docs/ui/p7b/after-post-detail-1280.png) |

| Nested Comment Threads | Explore (Near a Place) |
| :---: | :---: |
| ![Threaded comments with capped visual nesting](docs/ui/p5/thread-nesting-cap-1280.png) | ![Explore nearby issues with Leaflet map and radius slider](docs/ui/p7b/after-explore-near-1280.png) |

| Explore (By State) |
| :---: |
| ![Explore issues by state choropleth map and searchable state list](docs/ui/p6/explore-state-1280.png) |

---

## Tech Stack

| Layer | Technologies (from `frontend/package.json` & `backend/pom.xml`) |
| :--- | :--- |
| **Frontend** | Next.js `16.2.4` (App Router, Turbopack), React `19.2.4`, TypeScript `5`, Tailwind CSS `4`, TanStack React Query `5`, Axios `1`, React Hook Form `7`, Zod `4`, Radix UI (`dialog`, `dropdown-menu`, `tooltip`), Lucide React, Sonner, Class Variance Authority |
| **Maps & Geo** | `d3-geo` `3` (choropleth India map), `leaflet` `1.9.4` & `react-leaflet` `5` (interactive pin picker & mini-map), `org.locationtech.jts:jts-core` `1.20.0` (backend point-in-polygon state resolution) |
| **Backend** | Java `25`, Spring Boot `4.0.5` (WebMVC, Security, Data JPA, Validation, Actuator, DevTools), JJWT `0.13.0`, Lombok |
| **Database & Migrations** | PostgreSQL, Flyway (`V1`–`V10` SQL migrations), Hibernate (`ddl-auto: validate`) |
| **Search, Cache & Messaging** | Elasticsearch (`spring-boot-starter-data-elasticsearch`), Redis (`spring-boot-starter-data-redis`), Apache Kafka (`spring-kafka`) |
| **Testing** | Frontend: Vitest `5`, React Testing Library `16`, User Event `14`, MSW `3`, jsdom `29`, Playwright `1`. Backend: Spring Boot Test, Spring Security Test, Spring Kafka Test, Testcontainers `1.20.4` (PostgreSQL, Kafka, Elasticsearch, Redis). |

---

## Architecture

ExposeIt separates presentation, API/domain logic, and data/event infrastructure:

```mermaid
flowchart LR
    Client["Browser"] -->|HTTP + httpOnly cookies| Next["Next.js 16 Frontend<br/>(:3000, proxy.ts)"]
    Next -->|REST + credentials| API["Spring Boot 4 API<br/>(:8080, /api/**)"]
    API -->|JPA + Flyway| PG[("PostgreSQL<br/>(:5432)")]
    API -->|Search & geo queries| ES[("Elasticsearch<br/>(:9200)")]
    API -->|Rate limits & cache| Redis[("Redis<br/>(:6379)")]
    API -->|Publish events| Kafka[["Apache Kafka<br/>(:29092)"]]
    Kafka -->|Consume like & comment events| API
```

### Auth, Route Protection & Rate Limiting Flow

1. **Cookie-based JWT sessions:** `POST /api/auth/login` sets two `httpOnly`, `SameSite=Lax` cookies (`access_token`, 15 min TTL; `refresh_token`, 15 days TTL stored in PostgreSQL). `Secure` is controlled by `APPLICATION_SECURITY_COOKIE_SECURE` (`false` for local HTTP, `true` in HTTPS production).
2. **Next.js route protection ([`frontend/src/proxy.ts`](frontend/src/proxy.ts)):** Checks for `access_token` or `refresh_token` cookies on every matched route. Unauthenticated users visiting protected pages are redirected to `/login?next=<safePath>`; authenticated users on `/`, `/login`, or `/register` are redirected to `/dashboard`. In production, `/ui-kit` returns `404`.
3. **Axios 401 refresh queueing ([`frontend/src/lib/axios.ts`](frontend/src/lib/axios.ts)):** Uses `withCredentials: true`. On `401` (excluding `/auth/login`, `/auth/register`, `/auth/refresh`, `/auth/logout`), a single `POST /api/auth/refresh` request is sent while concurrent failed requests wait in a queue and replay once refreshed. If refresh fails, it calls `POST /api/auth/logout` and navigates to `/login`.
4. **Rate limiting & CORS:** `RateLimiter` executes an atomic Redis Lua script (`INCR` + `EXPIRE` + `TTL`), failing open if Redis is unreachable. Exceeded limits throw `RateLimitExceededException`, handled globally as HTTP `429 Too Many Requests` with the `Retry-After` header. `SecurityConfiguration` explicitly exposes `Retry-After` via CORS (`exposedHeaders`) so the browser can render live countdown timers.

---

## Project Structure

```text
Expose-It-Again/
├── backend/                          # Spring Boot 4 / Java 25 API
│   ├── Dockerfile                    # Multi-stage Maven + Temurin 25 JRE build
│   ├── mvnw / mvnw.cmd               # Maven wrapper (Maven 3.9.14)
│   ├── pom.xml                       # Dependencies & integration test profile
│   └── src/
│       ├── main/java/com/example/exposeit/
│       │   ├── Authentication/       # Security config, JWT filter, AuthController, refresh tokens
│       │   ├── Comment/              # Comments, replies, rate limiter, Kafka consumer & job
│       │   ├── Config/               # Kafka producer & consumer configuration
│       │   ├── Global/               # Exception handler, DTOs, shared Redis RateLimiter
│       │   ├── Like/                 # Upvotes, Kafka consumers (Redis & Elasticsearch)
│       │   ├── Post/                 # Posts, unified search/filter, JTS state resolver, ES sync
│       │   ├── State/                # Aggregated state summary counts endpoint
│       │   └── User/                 # User profile & authored posts endpoints
│       ├── main/resources/
│       │   ├── application.yaml      # Production/default config (env-var driven)
│       │   ├── application-local.yaml# Local dev profile (imports ../.env)
│       │   ├── db/migration/         # Flyway SQL migrations (V1–V10)
│       │   └── geo/india-states.geojson
│       └── test/                     # Unit & Testcontainers integration tests
├── frontend/                         # Next.js 16 / React 19 / TypeScript app
│   ├── .env.example                  # Frontend env template
│   ├── Dockerfile                    # Node 24 Alpine dev container
│   ├── package.json                  # Scripts & dependencies
│   ├── public/geo/
│   │   └── india-states.simplified.geojson
│   └── src/
│       ├── proxy.ts                  # Cookie-based route protection middleware
│       ├── app/
│       │   ├── (auth)/               # /login, /register
│       │   ├── (app)/pick-state/     # Full-screen India state picker
│       │   ├── (app)/(shell)/        # /dashboard, /explore, /create, /post/[id], /u/[userName]
│       │   └── (dev)/ui-kit/         # Component gallery (404 in production)
│       ├── components/               # UI primitives, shell, feed, map/leaflet, comments, create, explore, landing, auth
│       └── lib/                      # Axios client, React Query hooks, API helpers, Zod schemas, geo utilities
├── docs/ui/                          # Captured UI screenshots across viewports
├── tools/
│   ├── geo/
│   │   ├── DATA_SOURCES.md           # Geo dataset source & boundary disclaimer
│   │   └── prepare-geo.mjs           # Regenerates backend & frontend India GeoJSON files
│   ├── seed-dev-data.mjs             # Resumable dev data seeder (users, posts, threaded comments)
│   └── verify-*.mjs / capture-*.mjs  # Playwright layout verification & screenshot scripts
├── .env.example                      # Root backend env template
└── README.md
```

---

## Getting Started

### Prerequisites

- **Java JDK:** 25 (tested with OpenJDK Temurin `25.0.2`)
- **Node.js:** 22+ (`frontend/Dockerfile` targets Node `24-alpine`; verified with `v22.14.0`) and **npm** (`11+`)
- **Backing services** (running locally on default ports):
  - **PostgreSQL** (`localhost:5432`)
  - **Elasticsearch** (`localhost:9200`, HTTP without TLS for local dev)
  - **Redis** (`localhost:6379`)
  - **Apache Kafka** (`localhost:29092` external listener for the host-run backend)
- **Git**

> **Note:** No `docker-compose.yml` is included in this repository. Start PostgreSQL, Elasticsearch, Redis, and Kafka using your own Docker commands, local services, or Compose file configured to match the ports and credentials below.

### 1. Clone the repository

```bash
git clone https://github.com/DANGEERJI/Expose-It-Again.git
cd Expose-It-Again
```

### 2. Configure environment variables

Create `.env` in the repository root from [`.env.example`](.env.example):

**macOS / Linux**
```bash
cp .env.example .env
# Generate a Base64 JWT secret (minimum 256 bits)
openssl rand -base64 48
```

**Windows (PowerShell)**
```powershell
Copy-Item .env.example .env
# Generate a Base64 JWT secret (48 random bytes)
[Convert]::ToBase64String((1..48 | ForEach-Object { Get-Random -Maximum 256 }))
```

Root `.env` variables:

| Variable | Required | Default | Purpose |
| :--- | :--- | :--- | :--- |
| `POSTGRES_USER` | Yes (local) | `postgres` | PostgreSQL username (mapped into `SPRING_DATASOURCE_USERNAME` in `local` profile) |
| `POSTGRES_PASSWORD` | Yes (local) | — | PostgreSQL password (mapped into `SPRING_DATASOURCE_PASSWORD` in `local` profile) |
| `POSTGRES_DB` | Yes (local) | `exposeit_database` | Database name (default JDBC URL uses `jdbc:postgresql://localhost:5432/exposeit_database`) |
| `JWT_SECRET` | Yes | — | Base64-encoded signing key (≥ 256 bits / 32 bytes) |
| `SPRING_DATASOURCE_URL` | Default profile | `jdbc:postgresql://localhost:5432/exposeit_database` (local) | Full PostgreSQL JDBC URL |
| `SPRING_DATASOURCE_USERNAME` | Default profile | `${POSTGRES_USER}` (local) | Overrides DB username |
| `SPRING_DATASOURCE_PASSWORD` | Default profile | `${POSTGRES_PASSWORD}` (local) | Overrides DB password |
| `SPRING_ELASTICSEARCH_URIS` | No | `http://localhost:9200` | Elasticsearch endpoint |
| `SPRING_DATA_REDIS_HOST` | No | `localhost` | Redis host |
| `SPRING_DATA_REDIS_PORT` | No | `6379` | Redis port |
| `SPRING_KAFKA_BOOTSTRAP_SERVERS` | No | `localhost:29092` | Kafka bootstrap address |
| `APP_CORS_ALLOWED_ORIGINS` | No | `http://localhost:3000` | Comma-separated allowed frontend origins |
| `APPLICATION_SECURITY_COOKIE_SECURE` | No | `false` | Set `true` behind HTTPS |
| `APP_TRUST_FORWARDED_HEADERS` | No | `false` | Set `true` only behind a trusted reverse proxy |

Optionally copy [`frontend/.env.example`](frontend/.env.example) to `frontend/.env.local` if you need custom API or map tile settings:

| Variable | Required | Default | Purpose |
| :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | No | `http://localhost:8080/api` | Spring Boot API base URL (include `/api`) |
| `NEXT_PUBLIC_TILE_URL` | No | OpenStreetMap standard tiles (dark CSS filter) | Custom Leaflet tile template URL |
| `NEXT_PUBLIC_CARTO_API_KEY` | No | unset | If set (and `NEXT_PUBLIC_TILE_URL` is unset), switches to CARTO dark tiles |

### 3. Start the backend

The `local` Spring profile automatically reads `../.env` (`spring.config.import: optional:file:../.env[.properties]`), runs Flyway migrations (`V1`–`V10`), and reindexes posts into Elasticsearch on startup.

**macOS / Linux**
```bash
cd backend
./mvnw spring-boot:run -Dspring-boot.run.profiles=local
```

**Windows (PowerShell)**
```powershell
cd backend
.\mvnw.cmd spring-boot:run -Dspring-boot.run.profiles=local
```

Verify health: `http://localhost:8080/actuator/health`

### 4. Start the frontend

Open a second terminal:

```bash
cd frontend
npm ci
npm run dev
```

### 5. Open the app & create your first account

- **Frontend:** `http://localhost:3000`
- **Register:** `http://localhost:3000/register`
- **Login:** `http://localhost:3000/login`
- **Dev UI Kit (dev mode only):** `http://localhost:3000/ui-kit`
- **Backend Health:** `http://localhost:8080/actuator/health`

*(Optional)* Once both services are running, you can populate realistic users, issues, and multi-level comment threads using the resumable seeder (respects comment rate limits and writes local state to the git-ignored `tools/.seed-state.json`):

```bash
cd frontend
npm run seed:dev
```

---

## Running Tests

### Frontend (`frontend/`)

| Command | Purpose | Latest Verified Result |
| :--- | :--- | :--- |
| `npm test` | Runs Vitest unit & component tests (RTL + MSW + jsdom) covering UI primitives, auth schemas/errors, axios refresh logic, filters, geo utilities, IndiaMap/StateList, Leaflet wrappers, PostCard click/hover behavior, comments, create form, explore, and profile. | **38 test files passed, 218 tests passed** (`vitest run`) |
| `npm run lint` | Runs ESLint (`eslint-config-next` + project rules). | **Passed (0 errors, 0 warnings)** |
| `npm run build` | Builds the Next.js production bundle and runs TypeScript type checking. | **Passed** |

```bash
cd frontend
npm test
npm run lint
npm run build
```

### Backend (`backend/`)

The Maven `surefire` plugin excludes `@Tag("integration")` by default so unit tests run without Docker. Use `-Pintegration` to run the Testcontainers suite (requires Docker running locally).

**macOS / Linux**
```bash
cd backend
./mvnw test                  # Unit tests (no Docker required)
./mvnw test -Pintegration    # Integration tests (Testcontainers: PostgreSQL, Kafka, ES, Redis)
```

**Windows (PowerShell)**
```powershell
cd backend
.\mvnw.cmd test
.\mvnw.cmd test -Pintegration
```

Backend test suite includes 16 unit test classes (auth, JWT, comments, mentions, Kafka serialization, likes, posts, index repair, state resolver, rate limiter, global exception handler, users) and 5 integration test classes (`AuthIntegrationTest`, `CommentIntegrationTest`, `Phase0ABackendIntegrationTest`, `PostAndLikeIntegrationTest`, `UserIntegrationTest`). *(Backend tests were not re-run for this documentation-only update.)*

---

## API Overview

All `/api/**` endpoints except `/api/auth/**` (excluding `/api/auth/me`) and `/actuator/health` require a valid `access_token` cookie. Pagination accepts `page` (≥ 0) and `size` (1–50), with `(page + 1) * size <= 10,000`.

| Method | Endpoint | Auth | Rate Limit | Description |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | 10 / 15 min / IP | Register a new user account (`201`). |
| `POST` | `/api/auth/login` | Public | 100 / 15 min / IP; 10 / 15 min / IP+user | Authenticate and set `access_token` & `refresh_token` cookies. |
| `POST` | `/api/auth/refresh` | Cookie | — | Rotate `access_token` using `refresh_token` cookie. |
| `POST` | `/api/auth/logout` | Cookie | — | Revoke refresh token and clear auth cookies. |
| `GET` | `/api/auth/me` | Required | — | Return current username and role. |
| `GET` | `/api/posts` | Required | — | Unified feed with combinable `q`, `categories`, `state`, `lat`, `lon`, `radiusKm`, `sort`, `page`, `size` filters. |
| `POST` | `/api/posts` | Required | 5 / min / user | Create an issue (validates coordinates fall inside India and resolves `state`). |
| `GET` | `/api/posts/{id}` | Required | — | Fetch a single issue by UUID. |
| `DELETE` | `/api/posts/{id}` | Required (author) | — | Delete an issue (`204`, `403` if not author). |
| `POST` | `/api/posts/{postId}/likes` | Required | 60 / min / user | Upvote an issue (`201`). |
| `DELETE` | `/api/posts/{postId}/likes` | Required | 60 / min / user | Remove upvote (`204`). |
| `GET` | `/api/posts/{postId}/likes/status` | Required | — | Check whether the current user liked the issue. |
| `GET` | `/api/posts/{postId}/comments` | Required | — | Paginated root comments (default `size=20`). |
| `POST` | `/api/posts/{postId}/comments` | Required | 1 / 2 s / user | Create a root comment or reply (max depth `5`). |
| `GET` | `/api/posts/{postId}/comments/{commentId}/replies` | Required | — | Fetch replies for a comment. |
| `DELETE` | `/api/posts/{postId}/comments/{commentId}` | Required (author) | — | Delete a comment and its subtree (`204`). |
| `GET` | `/api/states` | Required | — | Issue counts grouped by Indian state/UT. |
| `GET` | `/api/users/{userName}` | Required | — | Public profile summary (username, join date, post count). |
| `GET` | `/api/users/{userName}/posts` | Required | — | Paginated list of issues authored by `{userName}`. |
| `GET` | `/actuator/health` | Public | — | Spring Boot health endpoint (`show-details: when-authorized`). |

*(Legacy deprecated endpoints `/api/posts/trending`, `/latest`, `/nearby`, `/nearby/trending`, `/filter`, and `/search` remain in `PostController` for backward compatibility; use `GET /api/posts` with query parameters instead.)*

---

## Design System & UI Notes

- **Theme & Tokens ([`frontend/src/app/globals.css`](frontend/src/app/globals.css)):** Dark-only interface (`color-scheme: dark`) built on Tailwind CSS v4 `@theme` tokens:
  - Canvas `#0B0D10`, Surface `#12151A`, Surface-2 `#181C22`, Surface-3 `#1F242C`
  - Hairline borders `#262C35` / `#333B46`
  - Primary accent `#FF7A1A` (`#FF8F3D` hover), semantic success/danger/warning/info colors
  - Radii: `--radius-card: 14px`, `--radius-control: 10px`
- **Typography & Icons:** `Inter` (`--font-sans`) and `Space Grotesk` (`--font-display`) via `next/font/google`; icons from `lucide-react`.
- **Layout:** Full-bleed app shell with left navigation rail pinned to `left: 0`, right rail (from `xl`) pinned to `right: 0`, centered feed container (`min(100%, clamp(34rem, 46vw, 56rem))`), solid sticky headers, and separate rounded cards (`box-shadow: none`) with subtle hover lift respecting `prefers-reduced-motion`.
- **Accessibility:** Skip link to main content, semantic landmarks, keyboard-navigable India map (all 36 states/UTs with `role="button"` and `aria-label`), Radix UI focus management for dialogs/menus/tooltips, `aria-expanded` on comment reply toggles, and visible `focus-visible` outlines.
- **Geo Data Source & Regeneration:** See [`tools/geo/DATA_SOURCES.md`](tools/geo/DATA_SOURCES.md). Currently sourced from `udit-001/india-maps-data` (dev-stage dataset; re-verify official Survey of India boundaries before public launch). To regenerate both `backend/src/main/resources/geo/india-states.geojson` and `frontend/public/geo/india-states.simplified.geojson`:
  ```bash
  node tools/geo/prepare-geo.mjs
  ```

---

## Roadmap & Status

**Completed:**
- Backend hardening: unified `GET /api/posts` filter endpoint, JTS state resolution for India, Flyway migrations (`V1`–`V10`), Kafka like/comment pipelines with reconciliation jobs, Redis Lua rate limiting, cookie-based JWT auth with refresh rotation.
- Frontend rebuild: design system & UI kit, split auth pages with live `Retry-After` countdowns, interactive D3-Geo India state picker, full-bleed Home feed (v4 rounded cards, hover states, whole-card stretched-link click-through), issue detail page with dark Leaflet mini-map, threaded comments with capped nesting, `/create` with live state hint & India boundary check, `/explore` (near-a-place & by-state views), and `/u/[userName]` profiles.
- Seed tooling: resumable dev seeder (`tools/seed-dev-data.mjs`) creating users, geo-distributed issues, and multi-depth comment threads.

**Planned:**
- Image/media upload pipeline (storage backend + UI for `mediaFiles`).
- Admin moderation endpoints and dashboard UI (`/api/admin/**`).
- Accessibility polish pass, end-to-end QA, and production deployment configuration (`docker-compose` / CI/CD).
- Re-verification of official Indian administrative boundary GeoJSON and adding a `LICENSE` file before public launch.

---

## Troubleshooting

- **CORS errors / missing `Retry-After` countdown in browser:** Ensure `APP_CORS_ALLOWED_ORIGINS` includes the exact frontend origin (default `http://localhost:3000`). `SecurityConfiguration` already sets `allowCredentials(true)` and exposes `Retry-After`.
- **Map shows `"API KEY REQUIRED"` tiles:** CARTO now requires an API key for `basemaps.cartocdn.com`. Leave `NEXT_PUBLIC_CARTO_API_KEY` and `NEXT_PUBLIC_TILE_URL` unset so [`LeafletBase.ts`](frontend/src/components/map/leaflet/LeafletBase.ts) falls back to keyless OpenStreetMap tiles styled dark via `.exposeit-dark-tiles`, or supply your own key/tile template.
- **HTTP `429 Too Many Requests`:** Expected when testing rapidly. Comments allow `1 / 2 s / user`, post creation allows `5 / min / user`, likes allow `60 / min / user`, and login allows `10 / 15 min / IP+user`. Wait for the `Retry-After` countdown (or clear the `ratelimit:*` key in Redis during local testing).
- **Newly created or deleted issues / counts lag slightly:** Search and feed counts are updated asynchronously via Kafka consumers into Redis and Elasticsearch. Wait a few seconds and refresh; on backend restart, `exposeit.search.reindex-on-startup: true` rebuilds the Elasticsearch index from PostgreSQL.
- **Auth cookies not stored on `http://localhost`:** Keep `APPLICATION_SECURITY_COOKIE_SECURE=false` for local HTTP development (`true` prevents browsers from saving cookies over plain HTTP).
- **Port conflicts:** Default ports are `3000` (Next.js), `8080` (Spring Boot), `5432` (PostgreSQL), `9200` (Elasticsearch), `6379` (Redis), and `29092` (Kafka external listener). Ensure the backend's `SPRING_KAFKA_BOOTSTRAP_SERVERS` points to Kafka's external listener advertised as `localhost:29092`.
- **Windows Next.js build font fetch error:** `next build` fetches `Inter` and `Space Grotesk` from Google Fonts via `next/font/google`, so an active internet connection is required during builds.

---

## Contributing

1. Fork the repository and create a feature branch from the active development branch.
2. Keep changes focused and add/update tests alongside code changes (`frontend`: Vitest/RTL; `backend`: JUnit/Testcontainers).
3. Run `npm test`, `npm run lint`, and `npm run build` in `frontend/` (and `./mvnw test` / `.\mvnw.cmd test` in `backend/` if touching Java code) before opening a pull request.
4. Never commit `.env` files, real credentials, IDE folders, or build outputs.

## License

`TODO`: No `LICENSE` file is currently present in this repository. Add one before publishing or accepting external contributions.
