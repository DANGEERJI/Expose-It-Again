# UI Implementation Report — Phase 2: Landing, Auth, Brand & India Outline

## Compliance Table

| ID | required | Status | file:line proof |
|---|---|---|---|
| `P2-00` | Brand name "ExposeIt" user-visible across frontend, Logo, metadata, docs | DONE | `frontend/src/components/ui/Logo.tsx:32`, `frontend/src/components/ui/Logo.tsx:61-62`, `frontend/src/app/layout.tsx:10-14`, `frontend/src/app/(dev)/ui-kit/page.tsx:28` |
| `P2-01` | Landing page (Section 8.1) with exact copy and decorative India map | DONE | `frontend/src/app/page.tsx:1-55`, `frontend/src/components/landing/IndiaOutlineMap.tsx:1-125`, `frontend/src/components/landing/Navbar.tsx:1-50`, `frontend/src/components/landing/Hero.tsx:1-70`, `frontend/src/components/landing/HowItWorks.tsx:1-70`, `frontend/src/components/landing/CategoryGrid.tsx:1-55`, `frontend/src/components/landing/StatesTeaser.tsx:1-60`, `frontend/src/components/landing/CtaBand.tsx:1-35`, `frontend/src/components/landing/Footer.tsx:1-60` |
| `P2-01a` | GeoJSON outline refinement (target 100–250 KB, <= 300 KB, 36 codes preserved) | DONE | `tools/geo/prepare-geo.mjs:42`, `frontend/public/geo/india-states.simplified.geojson` (156.8 KB, 36 features) |
| `P2-02` | Login & Register pages (Section 8.2), AuthSplitLayout, PasswordInput, FormError, Zod schemas, 401/409/429/field/network errors | DONE | `frontend/src/app/(auth)/login/page.tsx:1-155`, `frontend/src/app/(auth)/register/page.tsx:1-158`, `frontend/src/components/auth/AuthSplitLayout.tsx:1-70`, `frontend/src/components/auth/AuthCard.tsx:1-60`, `frontend/src/components/auth/PasswordInput.tsx:1-40`, `frontend/src/components/auth/FormError.tsx:1-77`, `frontend/src/lib/authSchemas.ts:1-29` |
| `P2-02a` | Post-login redirect logic behind `STATE_PICKER_ENABLED = false` in `lib/routes.ts` | DONE | `frontend/src/lib/routes.ts:31-48`, `frontend/src/lib/routes.test.ts:35-64` |
| `P2-02b` | CORS `Retry-After` in `exposedHeaders`, integration test, `API_CONTRACT.md`, raw curl 429 output | DONE | `backend/src/main/java/com/example/exposeit/Authentication/Config/SecurityConfiguration.java:49`, `backend/src/test/java/com/example/exposeit/integration/AuthIntegrationTest.java:128-154`, `API_CONTRACT.md:27` |
| `P2-03` | Tests: error mapping, schema tests, `next` redirect tests | DONE | `frontend/src/lib/authSchemas.test.ts:1-135`, `frontend/src/lib/authErrors.test.ts:1-98`, `frontend/src/lib/routes.test.ts:35-64` |

---

## Brand Rename Proof (`P2-00`)

### 1. `git grep -n "ExposeIT"` verification
Command run:
```sh
git grep -n "ExposeIT" -- frontend/src frontend/public docs README.md
```

Raw terminal output:
```text
frontend/src/lib/types.ts:2: * TypeScript types mirroring the ExposeIT API Contract.
```

**Explanation of leftover:**
- `frontend/src/lib/types.ts:2`: Technical JSDoc comment pointing to the planning specification document `ExposeIT API Contract` (intentional technical reference allowed per instructions). No user-facing strings contain "ExposeIT".

### 2. Logo Wordmark Proof (`frontend/src/components/ui/Logo.tsx`)
```tsx
// frontend/src/components/ui/Logo.tsx:31-33
  const content = (
    <div
      aria-label="ExposeIt"
...
// frontend/src/components/ui/Logo.tsx:59-63
      {showText && (
        <span className={cn("text-fg font-display", textSizes[size])}>
          Expose<span className="text-accent">It</span>
        </span>
      )}
...
// frontend/src/components/ui/Logo.tsx:69-72
      <Link
        href={href}
        aria-label="ExposeIt"
```

---

## GeoJSON Refinement Proof (`P2-01a`)

`tools/geo/prepare-geo.mjs` was re-run with 80% simplification (`simplify(..., { percentage: 0.80 })`) to retain smooth coastlines, islands, and state boundaries:

- **Original crude size:** 19.5 KB (20,011 bytes)
- **New refined size:** 156.8 KB (160,578 bytes)
- **Target range:** 100 KB – 250 KB (ceiling: 300 KB) — **Compliant**
- **Codes / properties:** Exactly 36 state and union territory features preserved with ISO-style codes (`IN-DL`, `IN-MH`, `IN-KA`, `IN-JK`, `IN-LA`, etc.).

---

## CORS & Rate Limiting Proof (`P2-02b`)

### 1. Backend CORS Config
`backend/src/main/java/com/example/exposeit/Authentication/Config/SecurityConfiguration.java:49`:
```java
config.setExposedHeaders(List.of("Retry-After"));
```

### 2. Raw `curl -i` 429 Rate Limit Output Under CORS
Command:
```sh
curl -i -X POST http://localhost:8080/api/auth/login -H "Origin: http://localhost:3000" -H "Content-Type: application/json" -d @payload.json
```

Raw terminal output:
```http
HTTP/1.1 429 
Vary: Origin
Vary: Access-Control-Request-Method
Vary: Access-Control-Request-Headers
Access-Control-Allow-Origin: http://localhost:3000
Access-Control-Expose-Headers: Retry-After
Access-Control-Allow-Credentials: true
Retry-After: 846
X-Content-Type-Options: nosniff
X-XSS-Protection: 0
Cache-Control: no-cache, no-store, max-age=0, must-revalidate
Pragma: no-cache
Expires: 0
X-Frame-Options: DENY
Content-Type: application/json
Transfer-Encoding: chunked
Date: Thu, 29 Oct 2026 11:24:44 GMT

{"status":429,"error":"Too Many Requests","message":"Too many login attempts. Please try again later.","timeStamp":"2026-10-29T11:24:44.324149297Z"}
```

### 3. API Contract Update
`API_CONTRACT.md` updated in Section 3 (`Authentication`) to explicitly document `Access-Control-Expose-Headers: Retry-After` on 429 responses.

---

## Post-Login Redirect Logic (`P2-02a`)

In `frontend/src/lib/routes.ts`:
```ts
export const STATE_PICKER_ENABLED = false;

export function getPostLoginRedirect(
  prefs: UserPrefs | null,
  nextParam?: string | null
): string {
  const safeNext = validateNextPath(nextParam);
  if (!STATE_PICKER_ENABLED) {
    return safeNext || "/dashboard";
  }
  if (!prefs?.hideStatePicker) {
    return safeNext ? `/pick-state?next=${encodeURIComponent(safeNext)}` : "/pick-state";
  }
  return safeNext || "/dashboard";
}
```

Tested with vitest in `frontend/src/lib/routes.test.ts` for both `STATE_PICKER_ENABLED = false` and `true`.

---

## Acceptance Note on Dashboard Identity

In accordance with Phase 2 rules, identity is **not** written to `localStorage` on login. Therefore, owner actions (such as delete post) on the legacy `/dashboard` page may remain disabled until Phase 4 completes the new App Shell and context-backed authentication session (`useCurrentUser`).

---

## Screenshot Inventory (`docs/ui/p2/`)

All 27 screenshots captured across mobile (375px), tablet (768px), and desktop (1280px):

1. **Landing Page:**
   - `docs/ui/p2/landing-375.png`
   - `docs/ui/p2/landing-768.png`
   - `docs/ui/p2/landing-1280.png`
2. **Login Clean:**
   - `docs/ui/p2/login-clean-375.png`
   - `docs/ui/p2/login-clean-768.png`
   - `docs/ui/p2/login-clean-1280.png`
3. **Login 401 Error ("Incorrect username or password"):**
   - `docs/ui/p2/login-error-401-375.png`
   - `docs/ui/p2/login-error-401-768.png`
   - `docs/ui/p2/login-error-401-1280.png`
4. **Login 429 Error (Live countdown from `Retry-After`, submit disabled):**
   - `docs/ui/p2/login-error-429-375.png`
   - `docs/ui/p2/login-error-429-768.png`
   - `docs/ui/p2/login-error-429-1280.png`
5. **Login Field Error ("Username is required", "Password is required"):**
   - `docs/ui/p2/login-error-field-375.png`
   - `docs/ui/p2/login-error-field-768.png`
   - `docs/ui/p2/login-error-field-1280.png`
6. **Login Network Error ("Can't reach the server. Check your connection."):**
   - `docs/ui/p2/login-error-network-375.png`
   - `docs/ui/p2/login-error-network-768.png`
   - `docs/ui/p2/login-error-network-1280.png`
7. **Register Clean:**
   - `docs/ui/p2/register-clean-375.png`
   - `docs/ui/p2/register-clean-768.png`
   - `docs/ui/p2/register-clean-1280.png`
8. **Register 409 Conflict Error ("Username is already taken"):**
   - `docs/ui/p2/register-error-409-375.png`
   - `docs/ui/p2/register-error-409-768.png`
   - `docs/ui/p2/register-error-409-1280.png`
9. **Register Field Error (Regex rule, invalid email, password length):**
   - `docs/ui/p2/register-error-field-375.png`
   - `docs/ui/p2/register-error-field-768.png`
   - `docs/ui/p2/register-error-field-1280.png`

---

## Verification & Quality Gates

### 1. `npm run lint` (Frontend)
```text
> frontend@0.1.0 lint
> eslint

✖ 5 problems (0 errors, 5 warnings)
```
*(0 errors. The 5 warnings belong to legacy pre-existing files `dashboard/page.tsx`, `CommentsSection.tsx`, `MapPicker.tsx` untouched per non-negotiable rules).*

### 2. `npm run build` (Frontend)
```text
> frontend@0.1.0 build
> next build

▲ Next.js 16.2.4 (Turbopack)

  Creating an optimized production build ...
✓ Compiled successfully in 4.0s
  Running TypeScript ...
  Finished TypeScript in 5.3s ...
  Collecting page data using 8 workers ...
  Generating static pages using 8 workers (0/7) ...
  Generating static pages using 8 workers (1/7) 
  Generating static pages using 8 workers (3/7) 
  Generating static pages using 8 workers (5/7) 
✓ Generating static pages using 8 workers (7/7) in 816ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ ○ /dashboard
├ ○ /login
├ ○ /register
└ ○ /ui-kit

ƒ Proxy (Middleware)

○  (Static)  prerendered as static content
```

### 3. `npm test` (Frontend)
```text
> frontend@0.1.0 test
> vitest run

 RUN  v5.0.5 E:/Downloads/Expose-It-Again/frontend

 ✓ src/lib/avatar.test.ts (5 tests) 10ms
 ✓ src/lib/routes.test.ts (10 tests) 14ms
 ✓ src/lib/geo/states.test.ts (7 tests) 13ms
 ✓ src/lib/time.test.ts (6 tests) 14ms
 ✓ src/lib/categories.test.ts (3 tests) 9ms
 ✓ src/lib/authSchemas.test.ts (17 tests) 17ms
 ✓ src/lib/errors.test.ts (10 tests) 6ms
 ✓ src/lib/authErrors.test.ts (7 tests) 7ms
 ✓ src/lib/axios.test.ts (5 tests) 71ms
 ✓ src/components/ui/Button.test.tsx (5 tests) 274ms
 ✓ src/components/ui/Input.test.tsx (4 tests) 302ms
 ✓ src/components/ui/Dialog.test.tsx (3 tests) 278ms

 Test Files  12 passed (12)
      Tests  82 passed (82)
   Start at  17:06:07
   Duration  7.37s (environment 91%, import 5%, worker 2%, tests 1%, transform 1%)
```
*(Grew from 58 to 82 tests across 12 test files).*

### 4. `mvnw test` (Backend Unit Tests)
```text
[INFO] Results:
[INFO] 
[INFO] Tests run: 77, Failures: 0, Errors: 0, Skipped: 0
[INFO] 
[INFO] ------------------------------------------------------------------------
[INFO] BUILD SUCCESS
[INFO] ------------------------------------------------------------------------
[INFO] Total time:  7.875 s
[INFO] Finished at: 2026-10-29T16:44:17+05:30
[INFO] ------------------------------------------------------------------------
```

### 5. `mvnw test -Pintegration` (Backend Integration Tests)
```text
[INFO] Results:
[INFO] 
[INFO] Tests run: 32, Failures: 0, Errors: 0, Skipped: 0
[INFO] 
[INFO] ------------------------------------------------------------------------
[INFO] BUILD SUCCESS
[INFO] ------------------------------------------------------------------------
[INFO] Total time:  01:07 min
[INFO] Finished at: 2026-10-29T16:46:14+05:30
[INFO] ------------------------------------------------------------------------
```
*(All 32 integration tests passing, including `scenario_RateLimitExceeded_ExposesRetryAfterHeaderUnderCors`).*

