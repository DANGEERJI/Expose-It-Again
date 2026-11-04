# ExposeIt — UI Build Plan (for Antigravity)

Audience: Antigravity (AI coding agent). Owner: Danger.
Goal: rebuild the ExposeIt frontend as a clean, modern, dark, responsive social-style civic app, plus the small backend additions the UI needs (state field, unified feed filter, state summary).

The backend audit is finished. The API contract is in `API_CONTRACT.md` and the TypeScript types are in `frontend/src/lib/types.ts`. **Those two files are the source of truth for every request and response.**

---

## 0. Rules of engagement (read first, they apply to every phase)

1. **Work one phase at a time** (Section 12). Do not start the next phase. Stop, write the report, commit.
2. **Use only the IDs and names in this file.** Do not rename, merge or re-describe tasks. Reports must use the same IDs (`P1-03`, etc.).
3. **Never invent API fields, endpoints or data.** If a screen needs something the contract does not provide, STOP that item, write it under "Contract gaps" in the report, and build the rest. No mock data in shipped code. No fake stats, testimonials, logos or counters anywhere.
4. **Dependency whitelist (Section 4).** Do not add any other runtime dependency without writing it in the report first with a reason.
5. **Read the docs before using Next.js APIs.** `frontend/AGENTS.md` warns that this Next version (16.x) differs from older training data. Check `node_modules/next/dist/docs/` for: middleware vs `proxy`, `useSearchParams` + Suspense, `next/font`, route groups, `next/dynamic` with `ssr: false` (only allowed inside client components).
6. **No secrets.** Never read or print `.env`. No credentials in code, tests or reports.
7. **No test-only code in production paths.** No `console.log` left behind. No `any` (use the types). No `dangerouslySetInnerHTML`.
8. **Evidence rules.** Paste terminal output exactly as printed (no hand-edited timestamps/ids). Anything you could not run or see = `NOT RUN` + why. For every screen you build, save screenshots at **375, 768, 1280, 1536 and 1920 px wide** (plus 2560 for Home, Landing and pick-state) to `docs/ui/<phase>/` (if you cannot take screenshots, say `NOT RUN`). Do not claim a screen is responsive without them.
9. **Report format** (`UI_REPORT_<phase>.md`): table first — `ID | required | DONE / PARTIAL / NOT DONE / NOT RUN | file:line proof` — then raw command outputs, then "Contract gaps", then "Deviations from the plan" (should be empty).
10. At the end of every phase run: `npm run lint`, `npm run build`, `npm test` (and `mvnw test` + `mvnw test -Pintegration` when backend files changed). Test count must grow. `git status` must be clean. Commit message: `ui: <phase>`.
11. **Commit in small steps.** After every finished item (or small group of items) run `git add -A && git commit -m "ui: <ID> <short summary>"`; never leave a phase as one big uncommitted change. If you are stopped, the last commit must be a working state. The final phase commit message stays `ui: <phase>`.

---

## 1. Scope

### What exists in the backend (use it)
Auth (register, login, refresh, logout, `GET /api/auth/me`), posts (create, get by id, delete own, feeds), upvotes (called "likes" in the API), comments with replies, users (`GET /api/users/{userName}`, `/posts`), rate limiting (429 + `Retry-After`).

### What does NOT exist (do not build UI that pretends it does)
Photo/video upload (the `mediaFiles` field exists but there is no upload), notifications, direct messages, editing posts or comments, reporting/moderation UI, email verification, password reset, place-name search/geocoding, verification/priority/government features. If a design element suggests these, leave it out.

### Brand name
The product is written **ExposeIt** (capital E, capital I, lowercase t) in every user-visible place: logo wordmark, page titles and metadata, landing copy, footer, auth pages, aria-labels, README. Wordmark = "Expose" in `fg` + "It" in `accent`, no space, one text node group with `aria-label="ExposeIt"`. Technical identifiers are **not** renamed (Java packages, Docker service/container names, `localStorage` keys, env var names, repository folder, file names of the planning documents).

### Language
UI says **"Upvote"** (icon: up-arrow) for what the API calls `likes`. Everything else uses plain civic wording ("issue", "report").

---

## 2. Decisions (already made, do not revisit)

| ID | Decision |
|---|---|
| D-UI-1 | Dark theme only for now; tokens are structured so a light theme can be added later. |
| D-UI-2 | One accent colour (ember orange). No gradients on text, no rainbow UI. Category colours are used only for small badges. |
| D-UI-3 | State filtering is **server-side**: every post stores a `state` (ISO 3166-2:IN code, e.g. `IN-PB`) resolved from its coordinates when it is created. |
| D-UI-4 | Posts outside India are rejected (400) at creation. |
| D-UI-5 | One **unified feed endpoint** `GET /api/posts` with combinable filters; filters live in the URL. |
| D-UI-6 | Post detail is a full page `/post/[id]` (not a modal). |
| D-UI-7 | State picker after login: shown after every login unless the user ticked "Don't show this again"; "Skip" just continues to the dashboard. |
| D-UI-8 | India states map is an SVG drawn from GeoJSON (d3-geo). The location pin picker is Leaflet on dark tiles. |
| D-UI-9 | Nearby search uses **distance (radius in km)**, not geohash. |

---

## 3. PHASE 0A — Backend additions (do this first, backend only)

Everything the UI needs from the server. Follow the existing conventions: feature packages, UUID keys, thin controllers, logic in services, Postgres is truth (ES/Redis are derived and rebuildable), errors are `ErrorResponse` JSON. Never edit migrations V1–V10 that already exist; the next free number goes first (expected `V10`, check the folder).

### 3.1 Geo data (you download and prepare it yourself; the user places nothing)
**Chosen source (do not shop around):** the **"States and Union Territories"** layer (all 36 states and UTs, sourced from LGD and Survey of India) published as a GeoJSON download in the GitHub releases of `yashveeeeeeer/india-geodata` (project page: `https://yashveeeeeer.github.io/india-geodata/`, which redirects to `yashveeeeeeer.github.io`). The repository name is spelled with six `e`s — copy the real URL from the release page instead of typing it.
**Fallback only if the primary cannot be downloaded or fails the checks below:** `udit-001/india-maps-data` (per-state GeoJSON files incl. Jammu and Kashmir and Ladakh; merge them into one collection and dissolve any district-level geometry with `mapshaper -dissolve`).
**Hard checks (script must assert them, and you paste the output):** exactly **36** features; **Jammu and Kashmir and Ladakh are two separate features**; **Telangana** is separate from Andhra Pradesh; **Dadra and Nagar Haveli and Daman and Diu is one merged feature**; **no feature is missing or duplicated** after mapping to the 36 codes below. If neither source passes, STOP and report exactly what failed — do not hand-edit geometry and do not substitute another dataset silently.
- `P0-01` Write `tools/geo/prepare-geo.mjs` (Node; may call `npx mapshaper`). It downloads the chosen file to `tools/geo/raw/` (**git-ignored**; never commit the raw download), maps the raw feature names to the 36 canonical entries below (handle spelling variants such as Orissa/Odisha, Jammu & Kashmir, NCT of Delhi), asserts the hard checks above, prints any raw name it could not map and **exits non-zero** instead of guessing, then writes:
  - `backend/src/main/resources/geo/india-states.geojson` (full resolution, used for point-in-polygon),
  - `frontend/public/geo/india-states.simplified.geojson` (simplified to ≲ 300 KB with `mapshaper -simplify keep-shapes`, used for drawing and client-side checks).
  Both files have properties `{ "code": "IN-PB", "name": "Punjab" }` only. Commit the two outputs, the script and `DATA_SOURCES.md`.
- `P0-02` Add `tools/geo/DATA_SOURCES.md`: exact download URL, licence **as stated by the source** (if the source does not state one, write "not stated by source"), download date, and this line: *"Boundaries should follow India's official external boundary (including Jammu & Kashmir and Ladakh as depicted by the Survey of India). Dev-stage dataset; re-verify before any public launch."*

Canonical states/UTs (36). The backend enum `IndianState(code, name)` and the frontend constant must match this table exactly.

| Code | Name | Code | Name |
|---|---|---|---|
| IN-AN | Andaman and Nicobar Islands | IN-MP | Madhya Pradesh |
| IN-AP | Andhra Pradesh | IN-MZ | Mizoram |
| IN-AR | Arunachal Pradesh | IN-NL | Nagaland |
| IN-AS | Assam | IN-OD | Odisha |
| IN-BR | Bihar | IN-PB | Punjab |
| IN-CH | Chandigarh | IN-PY | Puducherry |
| IN-CT | Chhattisgarh | IN-RJ | Rajasthan |
| IN-DH | Dadra and Nagar Haveli and Daman and Diu | IN-SK | Sikkim |
| IN-DL | Delhi | IN-TN | Tamil Nadu |
| IN-GA | Goa | IN-TG | Telangana |
| IN-GJ | Gujarat | IN-TR | Tripura |
| IN-HP | Himachal Pradesh | IN-UP | Uttar Pradesh |
| IN-HR | Haryana | IN-UK | Uttarakhand |
| IN-JH | Jharkhand | IN-WB | West Bengal |
| IN-JK | Jammu and Kashmir | IN-LA | Ladakh |
| IN-KA | Karnataka | IN-LD | Lakshadweep |
| IN-KL | Kerala | IN-MH | Maharashtra |
| IN-ML | Meghalaya | IN-MN | Manipur |

### 3.2 State resolver and post state
- `P0-03` `IndianState` enum (code, name, lookup by code, `fromCode` throws a validation exception for unknown codes).
- `P0-04` `StateResolverService` using JTS (`jts-core` + a GeoJSON reader): load the resource once at startup (fail fast with a clear error if it is missing or not 36 features), build an `STRtree` of `PreparedGeometry`. `resolve(lat, lon)` returns the containing state; if no polygon contains the point, return the **nearest state within 0.25°** (coastlines and simplification) else empty.
- `P0-05` `PostService.createPost` resolves the state; empty → 400 `ErrorResponse` with message `Location must be within India` and `errors: {"latitude": "..."}`. Saves `state` on the `Post` entity and on the `PostDocument` (keyword).
- `P0-06` Migration `V10__add_post_state.sql`: `ALTER TABLE posts ADD COLUMN state VARCHAR(8);` + index `(state, created_at DESC)`. Column stays nullable for legacy rows; **new posts always have a state**.
- `P0-07` Startup backfill job (guarded by `exposeit.geo.backfill-on-startup=true`, never crashes startup): keyset batches of 500 posts where `state IS NULL`, resolve and save, log counts only. Posts that resolve to nothing stay `NULL` and are logged once as a count.
- `P0-08` Bump the ES index version (the F-05 mechanism) so `state` is mapped; startup recreates and reindexes. The reindex and the repair job must write `state` too.
- `P0-09` `PostResponse` gains `state` (code, nullable) and `stateName` (nullable). Update `types.ts`, `API_CONTRACT.md` and every existing test/mapping.

### 3.3 Unified feed
- `P0-10` `GET /api/posts` (authenticated) with **all optional, combinable** parameters:

| Param | Rules |
|---|---|
| `q` | ≤ 100 chars, trimmed; blank = ignored. Multi-match on title (boost 3) + description, fuzziness AUTO. |
| `categories` | repeated or comma-separated `PostCategory` values; "any of". Unknown value → 400. |
| `state` | one `IndianState` code; unknown → 400. |
| `lat`, `lon`, `radiusKm` | `lat` and `lon` together or neither (else 400). `radiusKm` default 10, 0.1–100. |
| `sort` | `latest`, `top`, `relevance`. `relevance` only with `q`. Default: `relevance` if `q` else `latest`. |
| `page`, `size` | same limits as today (`page ≥ 0`, `1 ≤ size ≤ 50`, `(page+1)*size ≤ 10000`). |

  Sorting: `latest` = `createdAtEpoch DESC`; `top` = `likes DESC, createdAtEpoch DESC`; `relevance` = `_score DESC, createdAtEpoch DESC`. Build one ES bool query (must for `q`; filters for categories, state, geo_distance). Hydrate from Postgres exactly as the current feeds do (`likes`, `commentCount`, `likedByMe`, `state`). Response: `PagedResponse<PostResponse>`.
- `P0-11` Existing endpoints (`/trending`, `/latest`, `/filter`, `/search`, `/nearby`, `/nearby/trending`) stay, now as thin delegates to the same service method. Mark them "deprecated, kept for compatibility" in `API_CONTRACT.md`. The new frontend must call **only** `GET /api/posts`.

### 3.4 States summary
- `P0-12` `GET /api/states` (authenticated) → array of **all 36** `{ "code", "name", "postCount" }` sorted by name; zero counts included; counts from Postgres (`GROUP BY state`), cached 60 s in memory. Used by the India map shading and tooltips.

### 3.5 Tests and checks (backend)
- `P0-13` Unit tests for `StateResolverService` using the **full-resolution** file. Expected results: (30.7333, 76.7794) Chandigarh → IN-CH · (30.7046, 76.7179) Mohali → IN-PB · (19.0760, 72.8777) Mumbai → IN-MH · (28.6139, 77.2090) Delhi → IN-DL · (12.9716, 77.5946) Bengaluru → IN-KA · (34.0837, 74.7973) Srinagar → IN-JK · (34.1526, 77.5771) Leh → IN-LA · (11.6234, 92.7265) Port Blair → IN-AN · (20.4283, 72.8397) Daman → IN-DH · (51.5074, -0.1278) London → empty · (15.0, 68.0) Arabian Sea far offshore → empty. If any expected state is wrong, report it and **do not edit the expectations to match** — tell the user the dataset needs checking.
- `P0-14` Integration tests (Testcontainers): create post in Punjab → response has `state=IN-PB`; create post in London → 400; `GET /api/posts?state=IN-PB&categories=GARBAGE&q=pothole` returns only matching posts; `lat` without `lon` → 400; `sort=relevance` without `q` → 400; `GET /api/states` returns 36 entries and counts match; backfill resolves legacy rows.
- `P0-15` Raw curl output for: unified feed with each filter alone and combined, `/api/states`, post-outside-India 400, invalid `state` 400.

---

## 4. Tech stack and structure (frontend)

Already installed: Next 16.2.x, React 19.2, Tailwind 4, axios, leaflet, react-leaflet 5, vitest, React Testing Library.

**Allowed new runtime dependencies (nothing else):**
`@tanstack/react-query` (v5), `react-hook-form`, `zod`, `@hookform/resolvers`, `lucide-react`, `clsx`, `tailwind-merge`, `class-variance-authority`, `sonner`, `d3-geo` (+ `@types/d3-geo`), `@radix-ui/react-dialog`, `@radix-ui/react-tooltip`, `@radix-ui/react-dropdown-menu`.
**Allowed dev dependencies:** `msw`, `@playwright/test`, `@testing-library/user-event`.
No component libraries (no MUI, Chakra, shadcn CLI output copied wholesale), no CSS-in-JS, no framer-motion (use CSS transitions).

```
frontend/src/
  app/
    layout.tsx                  root: fonts, <Providers/>, <Toaster/>, metadata
    globals.css                 Tailwind + tokens (Section 5)
    page.tsx                    landing
    (auth)/login/page.tsx
    (auth)/register/page.tsx
    (app)/layout.tsx            auth gate + AppShell
    (onboarding)/layout.tsx     minimal auth gate, NO app shell
    (onboarding)/pick-state/page.tsx
    (app)/dashboard/page.tsx    Home feed
    (app)/explore/page.tsx
    (app)/create/page.tsx
    (app)/post/[id]/page.tsx
    (app)/u/[userName]/page.tsx
    not-found.tsx, error.tsx
  components/
    ui/        Button IconButton Input Textarea Badge Chip Avatar Card Skeleton Sheet Dialog ConfirmDialog Tooltip Segmented EmptyState ErrorState Spinner Logo
    layout/    AppShell SideNav BottomNav TopBar RightRail
    landing/   Hero HowItWorks CategoryGrid StatesTeaser CtaBand Footer
    auth/      AuthCard AuthSplitLayout PasswordInput FormError
    feed/      PostCard PostCardSkeleton FeedList FilterBar FilterChips FilterSheet SortToggle SearchInput
    post/      PostHeader PostActions UpvoteButton PostMeta LocationMiniMap DeletePostDialog
    comments/  CommentComposer CommentList CommentItem ReplyList
    map/       IndiaMap StateTooltip StatePanel StateList LocationPicker
    create/    PostForm CategoryPicker LocationField
  lib/
    axios.ts errors.ts types.ts           (exist; keep, extend only as needed)
    api/       auth.ts posts.ts comments.ts users.ts states.ts
    hooks/     useCurrentUser.ts usePostsFeed.ts usePost.ts useUpvote.ts useComments.ts useReplies.ts useCreatePost.ts useDeletePost.ts useStatesSummary.ts useFeedFilters.ts useGeolocation.ts useDebouncedValue.ts
    geo/       states.ts (36 constant table + helpers), findStateByPoint.ts (d3-geo geoContains over the simplified file)
    filters.ts            parse/serialize URL filters (Section 6)
    queryKeys.ts  time.ts  avatar.ts  categories.ts  cn.ts  prefs.ts
  proxy.ts or middleware.ts   (whichever the Next 16 docs require; see P1-06)
```

Delete the old `app/dashboard/page.tsx`, `components/CommentsSection.tsx` and `components/MapPicker.tsx` once their replacements exist (Phase 4/5/6), not before.

---

## 5. Design system

### 5.1 Tokens (put in `globals.css`; exact values)
```css
@import "tailwindcss";

@theme {
  --color-canvas: #0B0D10;        /* app background */
  --color-surface: #12151A;       /* cards, rails */
  --color-surface-2: #181C22;     /* inputs, hovers */
  --color-surface-3: #1F242C;     /* pressed, selected rows */
  --color-line: #262C35;          /* borders */
  --color-line-strong: #333B46;
  --color-fg: #EDF0F4;            /* primary text */
  --color-fg-muted: #A3ACB9;      /* secondary text */
  --color-fg-subtle: #6F7886;     /* hints, placeholders */
  --color-accent: #FF7A1A;
  --color-accent-hover: #FF8F3D;
  --color-accent-soft: rgb(255 122 26 / 0.12);
  --color-accent-fg: #0B0D10;     /* text on accent buttons */
  --color-success: #34D399;
  --color-danger: #F87171;
  --color-warning: #FBBF24;
  --color-info: #60A5FA;
  --font-sans: var(--font-inter), system-ui, sans-serif;
  --font-display: var(--font-space-grotesk), var(--font-inter), system-ui, sans-serif;
  --radius-card: 14px;
  --radius-control: 10px;
}
:root { color-scheme: dark; }
html { background: var(--color-canvas); color: var(--color-fg); }
body { font-family: var(--font-sans); -webkit-font-smoothing: antialiased; }
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; } }
```
Fonts via `next/font/google`: **Inter** (body/UI, variable `--font-inter`) and **Space Grotesk** (display headings only, variable `--font-space-grotesk`). No other fonts anywhere.

### 5.2 Rules
- Surfaces are separated with **1 px borders (`border-line`)**, not heavy shadows. Allowed shadow: only on floating layers (sheet, dialog, tooltip, dropdown): `0 12px 40px rgb(0 0 0 / 0.5)`.
- Radius: cards `rounded-[--radius-card]`, controls `rounded-[--radius-control]`, pills/chips `rounded-full`.
- Spacing scale: Tailwind default (4 px base). Page padding: `px-4` mobile, `px-6` ≥ md. Card padding `p-4` (mobile) / `p-5`.
- Type scale: display `font-display text-4xl md:text-6xl font-semibold tracking-tight` (landing hero only), page title `text-2xl font-semibold`, section title `text-lg font-semibold`, body `text-[15px] leading-6`, meta `text-[13px] text-fg-muted`.
- Minimum touch target 44×44 px for anything tappable on mobile.
- Focus: every interactive element shows `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent`. Never remove outlines without a replacement.
- **Sticky/fixed bars (header, search bar, top bar, bottom nav) have a SOLID background** (`bg-canvas`, optionally with a border); content must never be visible through them. No translucent/blurred backgrounds on bars that content scrolls under. Use explicit z-index layers: content `z-0`, sticky bars `z-30`, drawers/dialogs `z-50`.
- Motion: 150 ms `ease-out` for hover/press, 200 ms for sheets and dialogs. Nothing loops except the skeleton shimmer and (landing only) the pulsing map dots. Everything respects `prefers-reduced-motion`.
- Icons: `lucide-react`, 18 px inline / 20–24 px in nav, `strokeWidth 1.75`.
- Buttons: `primary` (accent bg, `text-accent-fg`), `secondary` (surface-2 + border), `ghost`, `danger`. Sizes `sm` (h-9), `md` (h-11), `lg` (h-12). Loading state shows a spinner and disables the button; width must not jump.

### 5.3 Categories (exact enum values from the backend)

| Value | Label | Icon (lucide) | Badge colour |
|---|---|---|---|
| `EDUCATION` | Education | `GraduationCap` | `#60A5FA` |
| `GARBAGE` | Garbage & Sanitation | `Trash2` | `#34D399` |
| `INFRASTRUCTURE` | Roads & Infrastructure | `Construction` | `#FBBF24` |
| `WATER_SUPPLY` | Water Supply | `Droplets` | `#22D3EE` |
| `CORRUPTION` | Corruption | `ShieldAlert` | `#F87171` |
| `PUBLIC_TRANSPORT` | Public Transport | `Bus` | `#A78BFA` |
| `OTHER` | Other | `CircleHelp` | `#94A3B8` |

A badge is: icon + label, text `fg`, background = colour at 14 % alpha, border = colour at 30 % alpha. Colour is never the only signal (icon + label always present).

### 5.4 Avatar
No images exist. Avatar = circle with the first letter (uppercase) of the username; colour picked deterministically from 8 palette hues by hashing the username; text is dark/white for AA contrast. Sizes 28/36/48/72.

### 5.5 Loading, empty, error states (mandatory for every data view)
- **Loading:** skeletons with the exact layout and height of the real content (no layout shift). Spinners only inside buttons.
- **Empty:** icon + one sentence + one action (e.g. "No issues match these filters" → "Clear filters").
- **Error:** message from `getErrorMessage(err)` + "Try again" button (refetch). 401 is handled globally by the axios interceptor, never shown as a screen error. 429: show "Slow down a little" with the `Retry-After` seconds when present.

### 5.6 Fluid layout rules (v2 — mandatory, supersedes any fixed widths elsewhere in this file)
Why: the first Home build used a fixed 680 px feed strip plus fixed 240/320 px rails, so on 1536–2560 px desktops it looked like a small phone-sized island with empty margins. The UI must scale with the screen.
- **Units:** container widths, gaps and type use `rem`, `%`, `fr`, `clamp()` or `minmax()`. No fixed `px` widths/min-widths/max-widths for layout containers (hairline borders, icon sizes and focus rings may stay in px). Never use `100vw` (use `100%`); use `dvh`, not `vh`, for full-height screens.
- **Root font size stays 16 px** (no global scaling steps: they enlarged screens that must not change, such as the pick-state map). Fluidity comes from the grid, `clamp()` and `minmax()` values, not from scaling the root.
- **App container:** `mx-auto w-full max-w-[120rem]` (it grows with the root font size). Page padding `clamp(1rem, 2vw, 2.5rem)`.
- **Shell grid:** mobile single column + bottom bar; `md` icon rail (4.5rem) + main; `lg` full left rail (15rem) + main; `xl` (≥ 1280 px) adds the right rail `clamp(18rem, 22vw, 23rem)`. Main is always `minmax(0, 1fr)` (never a fixed width). Rails are sticky, `h-dvh`, scroll internally if needed.
- **Layout v4 (supersedes v3; final):** the shell is **full-bleed**: it spans 100 % of the viewport (no centring group, no `max-w` on the shell). The **left rail is pinned to the left edge** and the **right rail to the right edge** of the screen (sticky, full height, a hairline toward the content), and the **centre area fills everything between them** (`min-w-0 flex-1`). Inside the centre area the feed is **one column of separate rounded cards** (never a grid) centred in a container `width: min(100%, clamp(34rem, 46vw, 56rem))` with side gutters `clamp(0.75rem, 2.5vw, 2.5rem)` — i.e. the posts do NOT stretch across the whole centre; breathing room is left on both sides of them. The sticky header spans the full centre area and its inner content is aligned with the card column. The right rail appears from `xl`.
- **Cards:** vertical gap `0.75rem` (mobile) / `1rem` (≥ sm) between cards, container padding-block `1rem`; see 8.6 (v4) for the card, hover and spacing spec.
- **Other shell pages use the same containers:** Explore = full centre width (map + results side by side from `xl`), Post detail = `max-w-[64rem]` centred with gutters, Create = `max-w-[40rem]` centred, Profile = same feed container as Home. Landing/auth: backgrounds, nav bars and borders run edge to edge; only text-heavy content is width-limited (`max-w-[100rem]` with fluid padding).
- **Search** lives in the right rail from `xl` and in the feed header (under the tabs) below `xl`; both write the same `q` URL param and only one is visible at a time (no duplicate requests). Chips wrap from `md` up (horizontal scroll only on mobile).
- **Post detail:** content column `max-w-[56rem]`; from `1536px` the location card + actions move to a sticky right column next to the thread.
- **Auth split layout:** both halves `flex-1`; form card `w-full max-w-[26rem]`. **Pick-state is FROZEN:** keep the map size/layout exactly as in the Phase 3 commit (`ui: phase 3`, screenshots in `docs/ui/p3/`). Do not apply the fluid rules to it except fixing a horizontal-scroll bug if one exists. (An earlier version of this rule enlarged the map and was reverted.)
- **Verification matrix (every screen, every phase):** 360, 390, 768, 1024, 1280, 1366, 1536, 1920, 2560 px wide. No horizontal page scroll at any width; no element narrower than its content needs; nothing stuck to the left with empty space on the right.

---

## 6. Information architecture

| Route | Access | Purpose |
|---|---|---|
| `/` | public | Landing. Authenticated visitors are redirected to `/dashboard`. |
| `/login`, `/register` | public only | Authenticated visitors → `/dashboard`. Support `?next=/some/path`. |
| `/pick-state` | auth | India map onboarding (own route group `(onboarding)`, full screen, never wrapped by the app shell). |
| `/dashboard` | auth | Home feed with search, filters, sort. |
| `/explore` | auth | "Near a place" (map + radius) and "By state" (India map). |
| `/create` | auth | Report an issue. |
| `/post/[id]` | auth | Full post + comments. |
| `/u/[userName]` | auth | Profile + that user's posts. |

**`next` safety:** only accept a `next` value that starts with a single `/` and not `//` or `/\`; otherwise ignore it (open-redirect protection).

**Navigation**
- **Mobile (< md):** top bar (logo, search/filter on Home) + **bottom tab bar** with 4 items: Home, Explore, Create (centre, accent filled circle), Profile. Bottom bar respects `env(safe-area-inset-bottom)`; content gets bottom padding so nothing hides behind it.
- **Tablet (md–lg):** left rail, icons only (72 px), tooltips on hover/focus.
- **Desktop (≥ lg):** left rail (15rem at `lg`, 17rem at `xl`): logo, nav items WITH labels (Home, Explore, Profile; active item bold with filled icon), a full-width pill **"Report an issue"** accent button, and at the bottom a user mini-card with a menu (Profile, Log out) · centre area filling the space between the rails, with the feed as one centred column of rounded cards inside it (Section 5.6 v4); both rails are pinned to the viewport edges · right rail `clamp(18rem, 22vw, 24rem)` (sticky, shown from `xl` only): search pill, panel "Browse by state" (top 5 states by `postCount`, links to `/dashboard?state=…`), panel "Categories" (quick filters), small footer. Panels are quiet: `bg-surface border border-line rounded-[--radius-card]`, list rows separated by hairlines.

**URL filter schema (Home):** `/dashboard?q=pothole&state=IN-PB&cat=GARBAGE,WATER_SUPPLY&sort=latest&lat=30.77&lon=76.57&r=10`
- `lib/filters.ts` exports `parseFilters(searchParams)` and `serializeFilters(filters)`. Invalid or unknown values are **dropped silently** (never crash). `sort` defaults: `relevance` if `q` else `latest`. `lat`/`lon` are accepted only together. `r` clamped to 0.1–100 (default 10).
- Filters are the single source of truth in the URL; components read from `useFeedFilters()` and update with `router.replace` (not `push`, to avoid history spam) except applying the filter sheet, which uses `push`.
- Pages are not in the URL (infinite scroll).
- **No hidden defaults:** a missing `state` param means "All India". Nothing (prefs, storage, effects, cookies) may re-apply a previously chosen state. The pick-state selection reaches the dashboard only through the navigation `/dashboard?state=<code>` and is a normal, removable filter. Removing a filter must survive reload and navigating Explore → Home.

---

## 7. Data layer

- `lib/axios.ts` (exists, tested): keep. `withCredentials: true`; base URL from `NEXT_PUBLIC_API_URL` (default `http://localhost:8080/api`). Login/register/refresh/logout 401s are never refreshed. A failed refresh calls logout then redirects to `/login` only if not already on an auth page.
- `lib/api/*.ts`: one function per endpoint, typed with `types.ts`; no component calls axios directly.
- **React Query** (`app/providers.tsx`): `staleTime 30 s`, `retry` only for network/5xx (never 4xx, max 2), `refetchOnWindowFocus: false`. Query keys come from `lib/queryKeys.ts` (`feed(filters)`, `post(id)`, `comments(postId)`, `replies(commentId)`, `states`, `me`, `userPosts(userName)`).
- **Feed:** `useInfiniteQuery`, page size 20, `getNextPageParam: last ? undefined : number + 1`. A changed filter is a new key; the previous request is aborted (React Query passes `signal` → axios).
- **Upvote (optimistic):** `useUpvote(postId)` toggles using `POST/DELETE /api/posts/{id}/likes`. `onMutate` updates `likedByMe` and `likes` (±1) in **every** cached feed page, the post detail and the user posts; `onError` rolls back and shows a toast (429 → "Slow down a little"); `onSettled` does nothing (counts converge on the next fetch). The button is disabled while its mutation is in flight.
- **Comments:** roots via `useInfiniteQuery` (size 10, "Load more" button, not auto-scroll); replies fetched on demand per comment with `useReplies(commentId)`. After creating a comment: append to the cached list (de-duplicate by `id`), `commentCount + 1` on the post. After deleting: remove from cache, `commentCount − (1 + number of loaded descendants)`, then `invalidateQueries(post)` after 1500 ms (the server count is eventually consistent).
- **Create post:** on success navigate to `/post/{id}` (the single-post endpoint reads Postgres, so it is available immediately; the feed index may lag a few seconds) and invalidate `feed`.
- **Delete post:** confirm dialog → `DELETE` → remove from caches → navigate to `/dashboard`.
- **Auth:** `useCurrentUser()` = `GET /api/auth/me` (`staleTime Infinity`, invalidated on login/logout). **No identity in `localStorage`.** Allowed `localStorage` use: `exposeit:prefs:<userName>` = `{ hideStatePicker: boolean }` via `lib/prefs.ts` (try/catch around every access).
- **Time:** `lib/time.ts` `timeAgo(iso)` using `Intl.RelativeTimeFormat`; tooltip/`title` shows the absolute local date-time. Used everywhere.

---

## 8. Screen specifications

### 8.1 Landing `/` (public)
Sections, in order:
1. **Navbar** (sticky, `backdrop-blur`, border-bottom): `Logo` left; right: "Log in" (ghost) + "Get started" (primary). On mobile only the two buttons are shown (no hamburger).
2. **Hero:** `display` headline, subtext, two CTAs ("Get started" → `/register`, "Log in" → `/login`). Right/behind: a decorative India outline drawn from `india-states.simplified.geojson` (dynamic import, `aria-hidden`, loads after first paint) with 5 softly pulsing accent dots at fixed, hard-coded decorative coordinates. If the file fails to load the hero still looks complete (subtle radial accent glow fallback).
3. **How it works** — 3 cards: **Report** (title, description, category and an exact map pin), **Rally** (upvote and discuss), **Discover** (filter by state, category, distance or keyword).
4. **What you can report** — grid of the 7 categories (icon + label from Section 5.3).
5. **See your state** — non-interactive mini India map with a "Create an account to explore" button (reuse `IndiaMap` in `static` mode).
6. **CTA band** and **Footer** (© ExposeIt, Log in, Register). No social links, no fake legal pages.

Exact copy (use as written; do not add claims):
- Headline: **"See the problem. Pin it. Make it impossible to ignore."**
- Subtext: "ExposeIt is a civic issue platform for India. Pin problems in your neighbourhood to a map, upvote the ones that matter, and explore reports by state, category or distance."
- CTA band: "Your street. Your city. Your voice." + "Get started".
Forbidden: user counts, "trusted by", testimonials, "government action", "verified", "resolved" statistics, stock photos.

### 8.2 Login / Register (public)
- **Layout:** ≥ lg split screen: left brand panel (logo, one-line value statement, faint map-grid/India outline art), right form card (max-w 420). < lg: single centred card with logo above.
- **Login fields:** username, password (show/hide toggle with `aria-pressed`), submit "Log in", link to register. `autocomplete="username"` / `"current-password"`.
- **Register fields:** username, email, password (show/hide). Helper text under each: username "3–30 letters, numbers or underscores", password "8–72 characters". Live client validation with `zod` mirroring the backend rules (username `^[A-Za-z0-9_]{3,30}$`, valid email ≤ 255, password 8–72), shown **on blur and on submit**, not on every keystroke.
- **Errors (must all be implemented and visible):**
  - field errors from the backend `errors` map are attached to the matching field;
  - `401` on login → form-level banner "Incorrect username or password";
  - `409` on register → banner with the server message;
  - `429` → banner "Too many attempts. Try again in N seconds." with a live countdown from `Retry-After`, submit disabled until it ends;
  - network error → "Can't reach the server. Check your connection.";
  - banner is `role="alert"`, danger tinted, with an icon; fields with errors get `aria-invalid` and a red border + message below.
- **Submitting:** button spinner, fields disabled, no double submit.
- **After login:** read `prefs.hideStatePicker`; `false` → `/pick-state` (carry `next` along), else `next` or `/dashboard`. **After register:** go to `/login` with a success banner "Account created. Log in to continue." (the API does not log you in).

### 8.3 Pick state `/pick-state`
- Full-height page, centred: title "Where do you want to look first?", subtitle "Pick a state to see its issues first. You can change this anytime."
- `IndiaMap` (Section 9) large; below/side: "Skip for now" (secondary button) and a checkbox **"Don't show this after login"**.
- Choosing a state: if the checkbox is ticked save `hideStatePicker=true`; navigate to `/dashboard?state=<code>`.
- Skip: if ticked save the pref; navigate to `/dashboard` (no filter).
- A small "or choose from a list" `StateList` (searchable) is always visible under the map (mobile: collapsed under a disclosure) — this is also the accessible, small-region and keyboard path.

### 8.4 App shell
`(app)/layout.tsx` calls `useCurrentUser()`. While loading: shell skeleton (nav + empty content). On 401 the interceptor redirects; do not render a "not logged in" screen. Includes a visually-hidden "Skip to content" link.

### 8.5 Home `/dashboard` (v3)
Centre column, top to bottom:
1. **Sticky header (SOLID, spans the full centre area; its content is aligned with the card column):** row 1 — page title "Home" (on mobile the logo) on the left, **Filters** icon-button on the right with an accent count badge when filters are active. Row 2 — X-style **tabs** `Latest | Top` (equal width, text only, active = `text-fg` + 2 px accent underline, inactive `text-fg-muted`; when `q` is set a first tab `Relevance` appears and is the default). Below `xl` only, row 3 — the search pill input (placeholder "Search issues", clear button, 300 ms debounce, Enter applies immediately, `role="search"`); from `xl` the same input sits at the top of the right rail.
2. **FilterChips** row inside the sticky header, only when chips exist: small quiet outline pills (`text-[13px]`, border `line`, ✕), one per active filter, each ✕ removes only that filter immediately (URL + refetch): `State: Punjab`, `Category: Garbage & Sanitation` (one per category), `Near: 10 km of 30.77, 76.57` (append the state name if the point resolves), `Search: "pothole"`, and a text button **Clear all** when ≥ 2 chips. `aria-label="Remove filter State: Punjab"`.
3. **Feed:** `PostCard` rows (Section 8.6), infinite scroll (IntersectionObserver sentinel, `rootMargin 400px`), loading more shows 3 skeleton rows, end of list shows "You're all caught up".
4. Empty/error states per Section 5.5. Empty with filters → "No issues match these filters" + "Clear filters".
- The **FilterSheet**: right drawer (≥ md, 420 px) / bottom sheet (< md, 85 vh, drag handle, scrollable body, sticky footer with "Reset" and "Show results"). Sections: **State** (searchable list + "Pick on map" opens a dialog with `IndiaMap`; "All India" option), **Category** (multi-select chips with icons), **Location** (button "Use my location", button "Pick on map" opening a `LocationPicker` dialog, radius slider 1–100 km step 1 with live label; "Remove location" link), **Sort**. The sheet edits a local draft; "Show results" applies it to the URL (`push`).

### 8.6 PostCard — feed row (v3; the component keeps the name `PostCard`, the look changes completely)
Anatomy (avatar column + content column inside a **rounded card**, card v4: `bg-surface`, `border border-line`, `rounded-[--radius-card]`, no shadow, no gradient):
- **Card v4:** `p-4 sm:p-5`, cards separated by the list gap (5.6), NOT by dividers. **Hover (only where `@media (hover:hover)`):** background → `surface-2`, border → `line-strong`, lift `translateY(-1px)`, all in 150 ms ease-out; pressed → no lift; `prefers-reduced-motion` → no transform; keyboard focus → accent outline (`focus-within` on the card). `cursor-pointer`.
- **v4 spacing:** meta → title `mt-1`; description `mt-2`, capped at `max-w-[70ch]`; context line `mt-3`; action row `mt-3`. Avatar-to-content gap `0.75rem`.
- Left: Avatar 40 (36 on mobile). Right column (`min-w-0`), top to bottom:
  1. **Meta line** `text-[13px] text-fg-muted`: **author** (`text-fg font-semibold`, link to the profile) · `timeAgo` (absolute time in `title`).
  2. **Title** `text-[17px] font-semibold leading-snug text-fg`, 2-line clamp — this is the real `Link` (stretched-link overlay keeps the whole row clickable; the P6-00a behaviour must keep working).
  3. **Description** `mt-1 text-[15px] leading-6 text-fg-muted`, 3-line clamp.
  4. **Context line** `mt-2 text-[13px] text-fg-subtle`, `flex-wrap gap-x-3`: `MapPin` 14 px + state name · up to **two** categories as `● label` (8 px coloured dot + label in `fg-muted`; any further categories collapse into `+N`). No filled pills, no borders on these.
  5. **Action row** `mt-3 pt-2 border-t border-line/60` (a hairline separates it from the text; buttons keep `-ml-2`): Upvote, Comments, Share as `h-9 min-w-9 px-2 rounded-full` buttons (icon 18 px + compact count, `tabular-nums`, colour `fg-subtle`). Hover: Upvote → `bg-accent-soft text-accent`; Comments/Share → `bg-surface-3 text-fg`. Upvote active = accent colour + filled icon. Spacing: `justify-between max-w-[22rem]`.
- Interactive children (author link, the three buttons) sit above the overlay (`relative z-10`).
- Never show the full description, comments or a map in the row. Counts use `Intl.NumberFormat` compact notation ≥ 1000. Icon buttons have `aria-label`.
- Variant `compact` (Explore results, small lists): `py-2`, no Share, and a highlighted state with a 2 px accent left border.
- The skeleton row mirrors this anatomy exactly (avatar circle, 4 text lines, action row).
- Future media slot (when uploads exist): a block `rounded-xl border border-line overflow-hidden mt-3` between the description and the context line — no layout change needed.
- Anti-"AI slop" rules for the whole app: one accent colour used only for primary actions, active states and the upvoted state; no decorative gradients/glows/shadows on app screens (the landing hero glow may stay); radii on feed cards, panels (`--radius-card`), inputs, buttons and pills only; at most two font weights per component; no emoji in UI chrome (use icons); consistent 18 px / 1.75 stroke icons.

### 8.7 Post detail `/post/[id]`
- Sticky top bar with a back button (`router.back()`, fallback `/dashboard`) and title "Issue".
- **Header:** avatar, author, timeAgo, state badge. **Title** (`text-2xl font-semibold`), **full description** (`whitespace-pre-wrap`, rendered as text only, no auto-linking), category badges.
- **Location card:** read-only Leaflet mini map (height 200, dark tiles, accent pin, no interactions except zoom buttons), text "lat, lon · State", link "Open in Google Maps" (`https://www.google.com/maps?q=<lat>,<lon>`, `target=_blank`, `rel="noopener noreferrer"`).
- **Action bar:** Upvote, Comments (scrolls to the composer), Share; **Delete** (only when `author === currentUser`) inside a dropdown "⋯" → `ConfirmDialog` ("Delete this issue? This also removes its comments and upvotes. This cannot be undone.").
- **Comments section** (8.8).
- 404 → friendly "Issue not found" with a link home. 403/other errors → `ErrorState`.

### 8.8 Comments
- **Composer** (top): textarea (auto-grow, max 2000 chars with counter that turns danger colour at 1900+), "Comment" button disabled when empty/over limit/submitting; on 429 show inline "You're commenting too fast. Wait a moment." and re-enable after `Retry-After`.
- **Root list:** newest first, 10 per page, "Load more comments" button (shows remaining count from `totalElements`).
- **CommentItem:** avatar 28, author (link to profile), timeAgo, content (`whitespace-pre-wrap`), actions: **Reply**, **Delete** (own comments only, confirm dialog), and **"View N replies" / "Hide replies"** when `replyCount > 0`.
- **Replies:** fetched when expanded (skeleton while loading). **Visual nesting is capped at 2 levels**: depth 0 = root, depth 1 = indented (`ml-8`, left border `line`), depth ≥ 2 rendered at the same indent as depth 1 with a small "↳ replying to @name" prefix. Reply composer appears inline under the comment being replied to; Escape closes it.
- Empty: "No comments yet. Start the discussion."
- Deleting a comment with replies: dialog text mentions "and its N replies" using `replyCount`.

### 8.9 Create `/create`
- Page title "Report an issue". Single column (`max-w-[40rem]`, centred in the fluid main area); on desktop the location map sits under the fields (no side-by-side).
- **Fields** (`react-hook-form` + `zod`, same limits as the backend): Title (1–200, counter), Description (1–5000, counter), **Category** (`CategoryPicker`: chips, select 1–3, error if 0 or > 3), **Location** (`LocationField`): required.
- **LocationField:** shows a `LocationPicker` map (height 320 mobile / 380 desktop). Nothing is pre-selected: Submit stays disabled until a pin exists. Buttons: "Use my location" (browser Geolocation; handle denied/unavailable with an inline message), and tap/click to place, drag to adjust. Below the map, a live line: `📍 Punjab` (client-side `findStateByPoint`) or, if it returns nothing, a danger message "This location is outside India. Pick a location within India." and Submit disabled. The server response is authoritative.
- No photo upload UI. A muted note is allowed: "Photo uploads aren't available yet."
- **Submit:** button spinner, fields disabled; errors from the backend `errors` map mapped to fields; 429 banner (5 posts per minute limit); success → toast "Issue reported" + navigate to `/post/<id>`.
- Unsaved changes: `beforeunload` warning only when the form is dirty.

### 8.10 Explore `/explore`
`Segmented` control at top: **Near a place | By state** (state stored in the URL: `?view=near|state`).
- **Near a place:** `LocationPicker` (map, with a radius circle) + radius slider (1–100 km) + "Use my location". Results come from `GET /api/posts` with `lat/lon/radiusKm` and `sort=latest`. Desktop: map left (sticky), results list right. Mobile: map on top (45 dvh), results below as cards. Result markers are drawn on the map for the loaded page; hovering/tapping a card highlights its marker. Initial state before any pin: prompt "Drop a pin or use your location to see nearby issues." (no request is sent).
  Button "Open in Home with these filters" → `/dashboard?lat=…&lon=…&r=…`.
- **By state:** large `IndiaMap` with shading by `postCount`, legend, `StateList` beside/under it. Selecting a state shows `StatePanel` (name, issue count, button "See issues" → `/dashboard?state=<code>`).

### 8.11 Profile `/u/[userName]`
Header: avatar 72, `@userName`, "Joined <month year>", "N issues reported". Below: that user's posts as `PostCard`s (infinite). Own profile shows a **Log out** button (calls logout, clears the React Query cache, navigates to `/login`). Unknown user → "User not found".

### 8.12 Global pages
`not-found.tsx` ("This page doesn't exist", button home). `error.tsx` (client error boundary with "Try again").

---

## 9. `IndiaMap` component (spec)

**Props:** `mode: 'select' | 'static'`, `counts?: Record<code, number>`, `selectedCode?: string | null`, `onSelect?(code)`, `onHover?(code | null)`, `className`.
**Rendering:** `d3-geo` (`geoMercator` + `fitSize` on the whole collection) → one `<path>` per state in an SVG with `viewBox` (responsive, `width:100%`, preserve aspect). Dynamic-imported (`ssr: false`), GeoJSON loaded once and cached in module scope.
**Visual:** state fill = `surface-2` baseline; with `counts`, a **single-hue ramp** of the accent (5 buckets by quantile of non-zero counts, alpha 0.18 → 0.65), zero = baseline. Stroke `line-strong` 0.6 px; hover: fill `accent-soft` stronger + stroke `accent` 1.2 px; selected: stroke `accent` 1.6 px + fill accent 0.35. Legend (5 swatches + "fewer → more issues") shown when `counts` is provided.
**Interaction (select mode):**
- Desktop (hover capable): floating **tooltip** follows the cursor with state name and, if counts exist, "N issues". Click selects immediately and calls `onSelect`.
- Touch (no hover): first tap highlights and opens `StatePanel` (bottom card) with name, count and the primary button **"Show issues in <State>"**; this prevents accidental selection and makes tiny regions usable. Tapping elsewhere clears.
- Every path has `role="button"`, `tabIndex=0`, `aria-label="<State name>, <N> issues"`, Enter/Space selects. Focus ring visible (stroke accent).
- **Small regions:** Chandigarh, Delhi, Puducherry, Lakshadweep, Andaman and Nicobar Islands and Dadra and Nagar Haveli and Daman and Diu get an invisible 12 px hit stroke so they are tappable, **and** appear as chips under the map ("Small regions"). The `StateList` is the guaranteed fallback.
- `static` mode: no handlers, `aria-hidden`, no tooltip.
**Data pitfall (must handle, this already broke the landing hero once):** `d3-geo` works on the sphere and expects polygon exterior rings in the **opposite winding** from RFC 7946 files (which `mapshaper` writes). With the wrong winding d3 treats each state as "the whole globe except the state": `fitSize` then picks a tiny scale and everything collapses into a small blob (outline invisible, points bunched together). Fix it **in `tools/geo/prepare-geo.mjs`** (write the simplified file with d3-compatible winding, or rewind every ring) and add a guard test: for all 36 features `geoArea(feature) < 0.1` steradians (India's whole area is ≈ 0.08 sr; a wrongly wound feature is ≈ 12.5). Every component that draws the file (hero, `IndiaMap`) uses the same loader in `lib/geo/` so the fix lives in one place.
**Data:** codes and names come from the canonical table in `lib/geo/states.ts`; the GeoJSON `code` property must match (assert in dev and log a clear error if a feature code is unknown).

`LocationPicker` (Leaflet, `react-leaflet`, dynamic import `ssr: false`): props `value: {lat, lon} | null`, `onChange`, `radiusKm?`, `markers?`, `height`. Dark tiles from `NEXT_PUBLIC_TILE_URL` (default CARTO Dark Matter `https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png`) with the required attribution (OpenStreetMap contributors + CARTO) always visible. Initial view centred on India (`[22.5, 79]`, zoom 4), `minZoom 4`, `maxBounds [[5, 66], [38.5, 99]]`. Pin is a `L.divIcon` with an inline SVG in accent colour (no image assets, no unpkg). Click places, marker is draggable, optional `Circle` for `radiusKm` (accent stroke, 8 % fill). Leaflet CSS imported once in the client wrapper.

---

## 10. Cross-cutting requirements

**Responsive:** design mobile-first; verify the full width matrix from Section 5.6 (360 … 2560). No horizontal scroll at any width (except the chip row). Sheets become bottom sheets under 768 px. Bottom nav ≥ 44 px targets.
**Accessibility:** WCAG AA contrast; semantic landmarks (`header`, `nav`, `main`, `aside`); one `h1` per page; labels on all inputs; `aria-live="polite"` for toasts; `role="alert"` for form errors; dialogs trap focus (Radix); the map has a list alternative; icons-only buttons have `aria-label`; `prefers-reduced-motion` respected.
**Performance:** maps and Leaflet are code-split; `next/font` only; no layout shift (skeletons match); `PostCard` is memoised; images: none. Target Lighthouse (mobile, production build) ≥ 90 performance on the landing page and ≥ 90 accessibility on every page — report actual numbers or `NOT RUN`.
**Security:** all user text rendered as text; no `dangerouslySetInnerHTML`; external links `rel="noopener noreferrer"`; `next` redirect validated (Section 6); add basic headers in `next.config.ts` (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`); no tokens in JS.
**Content:** plain, specific, no hype, no claims about features that do not exist (Section 1).

---

## 11. Testing and evidence
- **Vitest + RTL (+ MSW for API):** `filters.ts` parse/serialize (invalid values dropped, defaults, `lat/lon` together), `time.ts`, `avatar.ts`, `findStateByPoint` (Chandigarh, Mumbai, Delhi, London → none), `useUpvote` optimistic update + rollback on error, `PostCard` (link target, upvote button doesn't navigate), login form error mapping (401, 429 countdown, field errors), `IndiaMap` select via click and keyboard.
- **Playwright (Phase 7, needs the running stack):** register → login → pick-state skip → create post (pin + category) → lands on `/post/<id>` → upvote → comment → reply → back to Home → apply state filter chip → remove chip. Report `NOT RUN` honestly if the stack is not up.
- **Screenshots:** `docs/ui/<phase>/<screen>-<width>.png` for each screen at 375/768/1280/1536/1920.

---

## 12. Phases and prompts

Each phase ends with its own report file and a commit. **Do not start a phase until the user says the previous one is verified.** Items are numbered `P<phase>-NN`; if you add sub-tasks, number them `P<phase>-NNa`.

### Phase 0A — Backend (Section 3: P0-01 … P0-15)
Prompt:
```
Read ExposeIT_UI_Plan.md completely (Sections 0, 1, 2, 3). Do ONLY Phase 0A (P0-01 … P0-15), backend only.
You download the geo dataset yourself as described in 3.1 (no file is provided). If the network blocks the download, STOP and tell me.
Follow Section 0 exactly: your own IDs are forbidden, paste raw output, NOT RUN where applicable, never print .env.
Existing migrations are never edited; check the folder for the next free V-number.
Report: UI_REPORT_P0A.md. Commit: "ui: phase 0A".
```

### Phase 1 — Foundation
- `P1-01` Install the whitelisted dependencies (Section 4). Add `npm test` scripts if missing.
- `P1-02` `globals.css` tokens (5.1), `next/font` Inter + Space Grotesk in `layout.tsx`, metadata (title "ExposeIt", correct description), remove the old fonts/`@import`s.
- `P1-03` `lib/cn.ts`, `lib/categories.ts` (table 5.3), `lib/geo/states.ts` (36-row table, helpers), `lib/avatar.ts`, `lib/time.ts` (+ tests).
- `P1-04` UI primitives in `components/ui/` (Button, IconButton, Input, Textarea, Badge, Chip, Avatar, Card, Skeleton, Spinner, Sheet, Dialog, ConfirmDialog, Tooltip, Segmented, EmptyState, ErrorState, Logo) with all states (hover, focus, disabled, loading, error) and tests for Button/Input/Dialog behaviour.
- `P1-05` `app/providers.tsx` (React Query, Sonner `Toaster` themed to tokens), `lib/queryKeys.ts`, `lib/api/*.ts` modules, `lib/hooks/useCurrentUser.ts`, `lib/prefs.ts`.
- `P1-06` Route protection: read the Next 16 docs; if `middleware.ts` is deprecated in favour of `proxy.ts`, migrate. Rules: unauthenticated → `/login?next=<validated path>`; authenticated on `/`, `/login`, `/register` → `/dashboard`; matcher excludes `_next`, `geo/`, static files. Cookie presence check only (the API is the authority). Unit-test the `next` validator.
- `P1-07` Dev-only route `app/(dev)/ui-kit/page.tsx` (returns `notFound()` in production) showing every primitive in every state for visual review.
Prompt:
```
Read ExposeIT_UI_Plan.md completely (Sections 0, 4, 5, 6, 7). Do ONLY Phase 1 (P1-01 … P1-07).
Do not touch landing/auth/dashboard pages yet. Report: UI_REPORT_P1.md with screenshots of /ui-kit at 375/768/1280/1536/1920.
Commit: "ui: phase 1".
```

### Phase 2 — Landing, Login, Register
- `P2-01` Landing page (8.1) with exact copy and the lazy-loaded decorative map (needs `public/geo/india-states.simplified.geojson` from P0-01; if absent, build the fallback glow only and report it).
- `P2-02` Login and Register pages (8.2), `AuthSplitLayout`, `PasswordInput`, `FormError`, zod schemas, all error cases, `Retry-After` countdown, `next` handling.
- `P2-03` Tests: error mapping (401, 409, 429 countdown, field errors, network), schema tests, `next` redirect behaviour.
Prompt:
```
Read ExposeIT_UI_Plan.md (Sections 0, 5, 8.1, 8.2, 10). Do ONLY Phase 2 (P2-01 … P2-03).
Use the exact landing copy; invent no claims or numbers. Report: UI_REPORT_P2.md with screenshots (375/768/1280/1536/1920)
of landing, login (clean + each error state), register (clean + each error state). Commit: "ui: phase 2".
```

### Phase 3 — India map and state picker
- `P3-00` **Geo winding fix first** (Section 9 "Data pitfall"): fix `tools/geo/prepare-geo.mjs`, regenerate the simplified file, add the `geoArea` guard test, then fix the landing hero (`Hero` map) so it shows a recognisable India outline with 5 decorative dots on real city coordinates: Delhi (28.61, 77.21), Mumbai (19.08, 72.88), Bengaluru (12.97, 77.59), Kolkata (22.57, 88.36), Chennai (13.08, 80.27). Screenshots of the hero at 375/768/1280/1536/1920 prove it.
- `P3-01` `IndiaMap` (Section 9) incl. tooltip, touch panel, keyboard, small-region chips, legend, `static` mode; `StateList` (searchable); `StatePanel`. Shading must work with very few non-zero counts (1–5 distinct values): use rank-based buckets, never divide by zero; zero stays baseline. If `GET /api/states` fails the map still works without shading and shows one non-blocking toast.
- `P3-01a` A visually-hidden "Skip map, jump to state list" link before the map (36 map tab stops is a lot for keyboard users).
- `P3-02` `useStatesSummary` (`GET /api/states`), `(onboarding)/layout.tsx` (auth gate via `useCurrentUser`, no navigation chrome) and `/pick-state` (8.3) with Skip + "Don't show this after login" checkbox and prefs handling. Flip `STATE_PICKER_ENABLED` to `true` in `lib/routes.ts` and update its tests. Until Phase 4 the old dashboard ignores `?state=`; that is accepted, say so in the report.
- `P3-03` Tests: select by click and keyboard, touch two-step flow, prefs behaviour, shading buckets (including 0, 1 and many non-zero counts), winding guard.
Prompt:
```
Read ExposeIT_UI_Plan.md (Sections 0, 5, 8.3, 9, 10). Phases 0A, 1 and 2 are done. Do ONLY Phase 3 (P3-00 … P3-03, incl. P3-01a).
Start with P3-00: the landing hero map is broken (outline invisible, dots bunched into a tiny blob) — most likely the polygon winding problem
described in Section 9. Diagnose with geoArea first and paste the raw numbers before and after the fix.
Verify visually that J&K and Ladakh are drawn and that all 36 regions are present and selectable (list the codes you tested).
Report: UI_REPORT_P3.md with screenshots incl. fixed landing hero, hover tooltip, selected state, touch panel (375 px),
keyboard focus, shaded map with the real /api/states counts, and /pick-state at 375/768/1280/1536/1920.
Brand is "ExposeIt". Raw output only, NOT RUN where applicable, never print .env. Commit: "ui: phase 3".
```

### Phase 4 — App shell and Home
- `P4-01` AppShell (SideNav, BottomNav, TopBar, RightRail) and `(app)/layout.tsx` (8.4, Section 6 navigation).
- `P4-02` `lib/filters.ts` + `useFeedFilters`, `useDebouncedValue`, tests (Section 11).
- `P4-03` `PostCard`, `PostCardSkeleton`, `UpvoteButton` + `useUpvote` (optimistic, Section 7), share action.
- `P4-04` Home (8.5): SearchInput, SortToggle, FilterChips (individually removable + Clear all), FilterSheet (state list + map dialog, categories, location, sort), infinite feed, all states (loading/empty/error/end).
- `P4-05` Delete the old `app/dashboard/page.tsx` implementation (replace with the new one under `(app)`), remove dead code.
Prompt:
```
Read ExposeIT_UI_Plan.md (Sections 0, 5, 6, 7, 8.4, 8.5, 8.6, 10). Do ONLY Phase 4 (P4-01 … P4-05).
Only call GET /api/posts for feeds. Report: UI_REPORT_P4.md with screenshots of Home at 375/768/1280/1536/1920:
default, with each chip type, filter sheet open, empty state, error state, loading skeleton.
Show raw network log lines (method + URL) proving that typing in the search box sends one request after the
debounce, and that removing a chip sends one request. Commit: "ui: phase 4".
```

### Phase 5 — Post page and comments
Precondition: the Phase 4 fix-up is committed and the placeholder page at `/post/[id]` exists (you replace it now). Layout follows Section 5.6 (fluid, no fixed px containers).
- `P5-00` Baseline: paste `git status`, `git log -3 --oneline`, `npm test` summary (count to beat).
- `P5-01` Shared Leaflet base in `components/map/leaflet/` (dynamic import `ssr:false`, Leaflet CSS imported once, tile URL from `NEXT_PUBLIC_TILE_URL` with the CARTO dark default, always-visible attribution, `L.divIcon` accent SVG pin, India `maxBounds`) and the read-only `LocationMiniMap` built on it (Phase 6's `LocationPicker` will reuse the base).
- `P5-02` Data hooks: `usePost(id)`, `useDeletePost`, `useComments(postId)` (roots, infinite, size 10), `useReplies(postId, commentId)` (on demand), `useCreateComment`, `useDeleteComment`, with the cache rules from Section 7 (de-duplicate by `id`; `commentCount` adjusted locally then `invalidate` after 1500 ms; upvote keeps feed, post and user-post caches in sync). Use the types in `lib/types.ts` / `API_CONTRACT.md` for every field name.
- `P5-03` `/post/[id]` (8.7): the PostCard comment button links to `/post/<id>#comments`; the sticky top bar has a SOLID background (Section 5.2); sticky top bar with back button, header, title, full description (`whitespace-pre-wrap`, `overflow-wrap:anywhere`, never auto-linked), category badges, location card with the mini map and the "Open in Google Maps" link, action bar (Upvote, Comments → scrolls to and focuses the composer, Share), "⋯" menu with Delete for the author only + `ConfirmDialog`. From 1536 px the location card and actions sit in a sticky right column (Section 5.6). A `#comments` hash scrolls to the thread. 404 → "Issue not found" page; other errors → `ErrorState` with retry. Replace the placeholder.
- `P5-04` Comments (8.8): composer (auto-grow, 2000-char counter turning danger at 1900+, disabled when empty/over limit/sending, inline 429 message with re-enable after `Retry-After`), roots newest first with "Load more comments" (shows remaining count), `CommentItem` (avatar 28, author link, `timeAgo`, content, Reply, Delete for own comments, "View N replies" / "Hide replies" using `replyCount`, `aria-expanded`), replies fetched on expand with skeletons, **visual nesting capped at 2 levels** (depth ≥ 2 shown at level 2 with "↳ replying to @name"), inline reply composer (Escape closes, focus moves into it and returns to the Reply button), delete confirmation that mentions the number of replies, empty state "No comments yet. Start the discussion."
- `P5-05` Delete old `components/CommentsSection.tsx` (removes its lint warning) and any dead code it used.
- `P5-06` Tests (Vitest + RTL + MSW): comment add/delete cache updates and de-duplication, nesting rendering at depth 0/1/2/3+, delete confirmation text with replies, composer limits and 429 state, `usePost` 404 handling, author-only delete visibility, upvote optimistic update on the detail page also updating the feed cache.
- `P5-07` Real-backend checks with two users (author A, other user B; use accounts from the git-ignored `tools/.seed-state.json` created by `seed:dev`, never print their passwords, and reuse the seeded posts/comments where possible) — paste raw output (curl/Playwright network logs) or `NOT RUN`:
  (a) as B the Delete menu is absent, and `curl -X DELETE` on A's post with B's cookies returns 403; as A, delete → 204 → lands on `/dashboard` and the post is gone after refetch;
  (b) build a thread through the UI: root → reply → reply-to-reply → deeper (down to the backend max depth 5); screenshots prove the nesting cap;
  (c) two comments within 2 s → second is blocked: paste the 429 response and the exact UI message;
  (d) delete a root comment that has 2 replies: show the post's `commentCount` from `GET /api/posts/{id}` before, right after, and ≥ 2 s after, and the number shown in the UI each time;
  (e) network log for opening a post page: exactly one `GET /api/posts/{id}` and one `GET …/comments` (page 0), no `/likes/status`, replies requested only when expanded (production build);
  (f) `/post/00000000-0000-0000-0000-000000000000` shows the friendly 404 page;
  (g) upvote on the detail page, go back to the feed: the count is already updated.
Prompt:
```
Read ExposeIT_UI_Plan.md (Sections 0, 5, 5.6, 7, 8.7, 8.8, 9, 10). Do ONLY Phase 5 (P5-00 … P5-07).
Report: UI_REPORT_P5.md with screenshots (375/768/1280/1536/1920) of: post page, thread with nested replies (depth 0, 1, 2, 3+),
composer errors (empty, over limit, 429), delete-post dialog, delete-comment dialog with replies, 404 state, loading skeletons.
Commit after every finished P5 item ("ui: P5-0N <summary>"), final commit "ui: phase 5". Brand is "ExposeIt". Raw output only, NOT RUN where applicable, never print .env.
```

### Phase 6 — Create, Explore, Profile (+ two carry-over fixes)
Precondition: Phase 5 is committed. Layout follows Section 5.6; sticky bars are SOLID (5.2); commit after every item.
- `P6-00a` **PostCard click bug (Phase 4/5 defect):** today only the "Comments" button opens `/post/<id>`. The WHOLE card must open the post (stretched-link pattern from 8.6: the title is the real `<a>`/`Link` with an `::after` overlay covering the card; author link, Upvote, Comments, Share and any menu sit above it with `relative z-10`). Requirements: clicking blank card space, title, description, badges or footer gaps opens the post; clicking Upvote, Share, Comments (→ `#comments`) or the author link does NOT open the post; middle-click / Ctrl+click opens a new tab; keyboard Tab → Enter on the title works; visible focus ring on the card; text can still be selected. Applies everywhere PostCard is used (Home, Explore results, profile). Tests (RTL + Playwright) for each bullet.
- `P6-00b` **Seed script does not create comments (Phase 4 defect).** Fix `tools/seed-dev-data.mjs` so a run ends with real comment data: ≥ 60 posts with at least one comment, ≥ 25 posts with threads, ≥ 5 posts with a reply chain down to depth 5, ≥ 300 comments in total, authors rotated over the seed users. Never swallow errors: log every failed request (status + body) and the count of failures; respect the 1 comment / 2 s / user limit by pacing and rotating users; resumable top-up (running it again only adds what is missing and never duplicates posts). End-of-run verification table (from the API, not from local counters): total posts, total comments, comments per depth 0–5, posts with ≥ 1 comment, then wait ~10 s (comment counts are eventually consistent) and print the feed's `commentCount` sum; exit non-zero if any threshold is missed. Find and report why comments were not created before (e.g. wrong payload, 429s, errors ignored). Run it and paste the raw summary.
- `P6-01` `LocationPicker` on the shared Leaflet base from Phase 5 (Section 9): click to place, draggable pin, `radiusKm` circle, result `markers` with highlight, India bounds, `useGeolocation` hook (granted / denied / unavailable / timeout states).
- `P6-02` `/create` (8.9) with `PostForm`, `CategoryPicker` (1–3), `LocationField` with the live state hint via `findStateByPoint` and the outside-India block, zod rules identical to the backend, backend `errors` mapped to fields, 429 banner, `beforeunload` guard only when dirty, success → toast + navigate to `/post/<id>`; invalidate feeds. Replace the placeholder.
- `P6-03` `/explore` (8.10): `Segmented` Near a place | By state (URL `?view=`), near mode with radius slider and markers, state mode with the shaded `IndiaMap` (counts from `GET /api/states`), `StateList`, `StatePanel` → `/dashboard?state=<code>`, and "Open in Home with these filters" → `/dashboard?lat=&lon=&r=`. Replace the placeholder. Do not change the look of `/pick-state`.
- `P6-04` `/u/[userName]` (8.11): header, infinite list of that user's posts with `likedByMe`, own profile shows Log out (calls logout, clears the React Query cache, navigates to `/login`), unknown user → friendly "User not found". The nav Profile item points to `/u/<currentUser>`. Replace the placeholder.
- `P6-05` Delete `MapPicker.tsx` and any remaining unused code (lint warnings must reach 0).
- `P6-06` Tests (Vitest + RTL + MSW + Playwright where noted): `findStateByPoint`, form validation, create flow, outside-India blocks submit, geolocation denied path, Explore URL sync, profile pagination and logout, PostCard click behaviour (P6-00a).
- `P6-07` Real-backend checks (raw output or NOT RUN): (a) create a post in Punjab through the UI with the pin: paste the `POST /api/posts` response (`state: IN-PB`) and the page it lands on; (b) force a London pin through the API with curl: 400 `Location must be within India`, and in the UI the submit is blocked with the message; (c) create 6 posts within a minute: the 6th shows the 429 banner (paste the response); (d) Explore near: pin on Chandigarh, radius 10 km: results and markers match `GET /api/posts?lat&lon&radiusKm` output; (e) Explore state: click Punjab → panel count equals `GET /api/states` → "See issues" lands on `/dashboard?state=IN-PB` with the chip; (f) profile of a seed user shows their posts, own profile Log out works and the next page load redirects to `/login`; (g) geolocation denied (Playwright permission) shows the inline message and the pin can still be placed by clicking; (h) seeded data check: open 3 posts from Home by clicking different parts of the card; open a post that now has seeded comments.
Prompt:
```
Read ExposeIT_UI_Plan.md (Sections 0, 5, 5.2, 5.6, 7, 8.6, 8.9, 8.10, 8.11, 9, 10). Do ONLY Phase 6 (P6-00a … P6-07), using exactly these IDs.
Commit after every finished item ("ui: P6-0N <summary>"); final commit "ui: phase 6". Brand is "ExposeIt". Raw output only, NOT RUN where applicable,
never print .env or seed passwords. Do not touch backend files (git status --short backend must be empty) and do not change /pick-state.
Report: UI_REPORT_P6.md (table first: ID | required | DONE/PARTIAL/NOT DONE/NOT RUN | file:line proof) with screenshots (375/768/1280/1536/1920) of
create (empty, valid with state hint, outside-India error, 429/server error), explore near and state modes, profile (own and other), and a Home
screenshot after the seed fix showing posts with comment counts. List every file name.
```

### Phase 7 — Feed and visual redesign (v3)
Why: the auto-fill grid of boxed cards looked generic ("AI slop"). Social products people consider professional (X, Reddit, Instagram web) show posts as a single centred reading column of rows with hairline dividers, quiet metadata and a muted action row. Sections 5.6, 6, 8.5 and 8.6 describe the target; this phase implements it everywhere posts appear. Behaviour (filters, upvote optimism, click-through, infinite scroll, URL state) must not change.
- `P7-00` Baseline: `git status`, `git log -3 --oneline`, `npm test` count, and "before" screenshots of Home (seeded data), Explore near, profile and post detail at 375/768/1280/1536/1920 saved as `docs/ui/p7/before-*.png`.
- `P7-01` Shell v3 (5.6, 6): centred 3-column group (`max-w-[90rem]`), left rail with labelled nav + pill "Report an issue" + user mini-card menu, right rail from `xl` (search pill, "Browse by state" panel, "Categories" panel, footer), feed column with side hairlines; mobile bottom nav stays (solid).
- `P7-02` Home header v3 (8.5): title + Filters icon-button with badge, `Latest | Top` tabs (+ `Relevance` when `q`), quiet chips row, search in the right rail from `xl` and under the tabs below `xl`, one shared `q` URL param, no duplicate requests.
- `P7-03` `PostCard` row v3 (8.6) with matching skeleton and `compact` variant; delete the grid CSS and any grid-column logic.
- `P7-04` Reuse the row on Explore results (compact), profile lists and the post detail header typography; restyle `CommentItem` visually only: no boxes, avatar column, hairline dividers, a 1 px vertical thread line connecting replies, actions in the same muted style. Nesting cap and behaviour unchanged.
- `P7-05` Visual consistency sweep using the anti-slop rules at the end of 8.6: grep for gradients, glows, `shadow-*`, emoji used as icons, mixed radii and weights on app screens; fix them and list what was removed in a table (file, before, after). `/pick-state` stays frozen.
- `P7-06` Tests: replace grid assertions; RTL tests for the row (max two category dots + `+N`, compact variant, click-through and upvote behaviour unchanged), tabs (Relevance only with `q`, switching updates `sort` in the URL with exactly one request), search in rail and header sharing `q`; Playwright assertions at 1280/1536/1920: the feed column is between 36rem and 46rem wide, the group is centred (left and right free space differ by ≤ 2 px), rails are visible from `xl`, no horizontal scroll, sticky header background alpha = 1, rows use `border-bottom` and `box-shadow: none`.
- `P7-07` "After" screenshots with the same names/widths (`docs/ui/p7/after-*.png`) and a before/after table.
Prompt:
```
Read ExposeIT_UI_Plan.md (Sections 0, 5.2, 5.5, 5.6, 6, 8.5, 8.6, 8.7, 8.8, 10). Phases 0A–6 are committed. Do ONLY Phase 7 (P7-00 … P7-07), using exactly these IDs.
Commit after every finished item ("ui: P7-0N <summary>"); final commit "ui: phase 7". Brand is "ExposeIt". Raw output only, NOT RUN where applicable, never print .env.
Do not touch backend files and do not change /pick-state. Behaviour must not change: URL filters, optimistic upvote, whole-row click-through, infinite scroll,
solid sticky bars. Gates: npm run lint (0 warnings), npm run build, npm test (count must grow). Report: UI_REPORT_P7.md (table first:
ID | required | DONE/PARTIAL/NOT DONE/NOT RUN | file:line proof) with before/after screenshots at 375/768/1280/1536/1920 and the "removed styles" table from P7-05.
```

### Phase 7b — Layout and spacing refinement (v4)
Why: after Phase 7 the whole app sat in a centred strip with empty space at both ends of the screen, and the feed felt clustered. v4 (Section 5.6, 6, 8.5, 8.6) makes the shell full-bleed with rails pinned to the screen edges, and gives posts room: separate rounded cards with gaps, a hover effect, and space on both sides of the cards inside the centre area. Behaviour must not change.
- `P7B-00` Baseline BEFORE changing code (raw output): with seeded data, at 1280/1366/1536/1920/2560 px wide measure `getBoundingClientRect` of left rail (x, width), right rail (right edge vs `innerWidth`), centre area, header, card container, one card, plus free space left and right of the shell. Before screenshots `docs/ui/p7b/before-*.png`.
- `P7B-01` Full-bleed shell: remove the centring group/`max-w-[90rem]` from the shell; left rail pinned to the left edge, right rail (from `xl`) pinned to the right edge, centre `min-w-0 flex-1`, sticky header solid across the centre area with content aligned to the card column.
- `P7B-02` Card v4 + list gaps + hover (8.6, 5.6): rounded cards on `surface` with hairline border, gap 0.75/1 rem, container `min(100%, clamp(34rem, 46vw, 56rem))` centred with gutters, hairline above the action row, description capped at `70ch`, hover/pressed/focus behaviour as specified, matching skeleton cards, `compact` variant for Explore. Keep whole-card click-through, optimistic upvote and infinite scroll exactly as they are.
- `P7B-03` Apply the container rules to Explore, Profile, Post detail, Create and every other shell page (Section 5.6 "Other shell pages"); list each page's container width at 1280/1920/2560 in the report. Restyle nothing else.
- `P7B-04` Full-bleed audit of landing and auth pages: nav bars, backgrounds and borders edge to edge, content `max-w-[100rem]` with fluid padding. `/pick-state` stays frozen.
- `P7B-05` Tests: update/replace tests asserting the v3 layout; RTL tests for card hover classes/behaviour where testable; Playwright assertions at 1280/1366/1536/1920/2560 (xl+ means ≥ 1280): left rail left edge = 0 and right rail right edge = `innerWidth` (±1 px), centre area width = viewport − rails, card container ≤ 56rem and centred in the centre area (left/right free space differ ≤ 2 px), card side gutters ≥ 12 px, vertical gap between consecutive cards ≥ 12 px, card `border-radius` ≥ 12 px, `box-shadow: none`, hovering a card changes `background-color` and `border-color`, header background alpha = 1, no horizontal scroll.
- `P7B-06` "After" screenshots `docs/ui/p7b/after-*.png` (Home with seeded data at 375, 768, 1280, 1536, 1920, 2560; hover state at 1280; Explore, Profile, Post detail at 1280 and 1920) and a before/after measurement table.
Prompt:
```
Read ExposeIT_UI_Plan.md (Sections 0, 5.2, 5.5, 5.6, 6, 8.5, 8.6, 10). Phases 0A–7 are committed. Do ONLY Phase 7b (P7B-00 … P7B-06), using exactly these IDs.
Commit after every finished item ("ui: P7B-0N <summary>"); final commit "ui: phase 7b". Brand is "ExposeIt". Raw output only, NOT RUN where applicable, never print .env.
Do not touch backend files and do not change /pick-state. Behaviour must not change (URL filters, optimistic upvote, whole-card click-through, infinite scroll, solid sticky bars).
Gates: npm run lint (0 warnings), npm run build, npm test (count must grow). Report: UI_REPORT_P7B.md (table first: ID | required | DONE/PARTIAL/NOT DONE/NOT RUN | file:line proof)
with the before/after measurement table and screenshots.
```

### Phase 8 — Polish and QA
- `P8-01` Accessibility pass (keyboard-only walkthrough of every flow, focus order, labels, contrast), fix findings.
- `P8-02` Responsive audit at 320, 375, 768, 1024, 1280, 1536: no horizontal scroll, no overlap with the bottom bar.
- `P8-03` Playwright smoke test (Section 11) and `npm run test:e2e` script.
- `P8-04` Lighthouse (mobile, production build) for `/` and `/dashboard`; fix anything below targets.
- `P8-05` Security headers in `next.config.ts`; `frontend/README.md` (run, env vars, structure, how to swap tiles).
- `P8-06` Remove every leftover `console.log`, unused export, TODO without issue, and unused dependency.
Prompt:
```
Read ExposeIT_UI_Plan.md (Sections 0, 10, 11, 12). Do ONLY Phase 8 (P8-01 … P8-06).
Report: UI_REPORT_P8.md with the a11y findings table (found / fixed), Lighthouse numbers, Playwright output.
Commit: "ui: phase 8".
```

---

## 13. Final checklist (after Phase 8, the user sends the whole project without `.env`)
- Every phase report exists and every ID has `file:line` proof.
- `npm run lint`, `npm run build`, `npm test`, `npm run test:e2e`, `mvnw test`, `mvnw test -Pintegration` all pass (raw output).
- No `localStorage` identity, no `any`, no `dangerouslySetInnerHTML`, no unpkg/CDN images, no mock data, no secrets.
- `API_CONTRACT.md` and `types.ts` match the code (including `state`, `stateName`, `GET /api/posts`, `GET /api/states`).