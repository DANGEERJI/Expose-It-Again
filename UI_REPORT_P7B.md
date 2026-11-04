# Phase 7b Implementation Report: Layout and Spacing Refinement (v4)

## 1. Compliance Matrix

| ID | Required | Status | File:Line Proof |
| :--- | :--- | :--- | :--- |
| **P7B-00** | Baseline BEFORE changing code (raw output): with seeded data, at 1280/1366/1536/1920/2560 px wide measure `getBoundingClientRect` of left rail (x, width), right rail (right edge vs `innerWidth`), centre area, header, card container, one card, plus free space left and right of the shell. Before screenshots in `docs/ui/p7b/before-*.png`. | **DONE** | [measure-and-capture-p7b-before.mjs:1-372](file:///e:/Downloads/Expose-It-Again/tools/measure-and-capture-p7b-before.mjs#L1-L372)<br>[measurements-before.json](file:///e:/Downloads/Expose-It-Again/docs/ui/p7b/measurements-before.json)<br>13 files in `docs/ui/p7b/before-*`<br>Commit `7669af3` |
| **P7B-01** | Full-bleed shell: remove the centring group/`max-w-[90rem]` from the shell; left rail pinned to the left edge (`left: 0`, `border-r border-line`), right rail (from `xl`) pinned to the right edge (`right: 0`, `border-l border-line`), centre `min-w-0 flex-1`, sticky header solid across the centre area with content aligned to the card column. | **DONE** | [AppShell.tsx:327-375](file:///e:/Downloads/Expose-It-Again/frontend/src/components/shell/AppShell.tsx#L327-L375)<br>[dashboard/page.tsx:156-235](file:///e:/Downloads/Expose-It-Again/frontend/src/app/(app)/(shell)/dashboard/page.tsx#L156-L235)<br>Commit `a82a802` |
| **P7B-02** | Card v4 + list gaps + hover (8.6, 5.6): rounded cards on `surface` with hairline border, gap 0.75/1 rem, container `min(100%, clamp(34rem, 46vw, 56rem))` centred with gutters, hairline above the action row, description capped at `70ch`, hover/pressed/focus behaviour as specified, matching skeleton cards, `compact` variant for Explore. Keep whole-card click-through, optimistic upvote and infinite scroll exactly as they are. | **DONE** | [PostCard.tsx:57-70](file:///e:/Downloads/Expose-It-Again/frontend/src/components/feed/PostCard.tsx#L57-L70)<br>[PostCardSkeleton.tsx:15-23](file:///e:/Downloads/Expose-It-Again/frontend/src/components/feed/PostCardSkeleton.tsx#L15-L23)<br>[dashboard/page.tsx:238-255](file:///e:/Downloads/Expose-It-Again/frontend/src/app/(app)/(shell)/dashboard/page.tsx#L238-L255)<br>Commit `3ad1131` |
| **P7B-03** | Apply the container rules to Explore, Profile, Post detail, Create and every other shell page (Section 5.6 "Other shell pages"); list each page's container width at 1280/1920/2560 in the report. Restyle nothing else. | **DONE** | [explore/page.tsx:42-50](file:///e:/Downloads/Expose-It-Again/frontend/src/app/(app)/(shell)/explore/page.tsx#L42-L50)<br>[u/[userName]/page.tsx:128](file:///e:/Downloads/Expose-It-Again/frontend/src/app/(app)/(shell)/u/[userName]/page.tsx#L128)<br>[post/[id]/page.tsx:129, 235](file:///e:/Downloads/Expose-It-Again/frontend/src/app/(app)/(shell)/post/[id]/page.tsx#L129)<br>[create/page.tsx:14](file:///e:/Downloads/Expose-It-Again/frontend/src/app/(app)/(shell)/create/page.tsx#L14)<br>Commit `4dfabed` |
| **P7B-04** | Full-bleed audit of landing and auth pages: nav bars, backgrounds and borders edge to edge, content `max-w-[100rem]` with fluid padding. `/pick-state` stays frozen. | **DONE** | [Navbar.tsx:16-18](file:///e:/Downloads/Expose-It-Again/frontend/src/components/landing/Navbar.tsx#L16-L18)<br>[Hero.tsx:12-14](file:///e:/Downloads/Expose-It-Again/frontend/src/components/landing/Hero.tsx#L12-L14)<br>[HowItWorks.tsx:8-10](file:///e:/Downloads/Expose-It-Again/frontend/src/components/landing/HowItWorks.tsx#L8-L10)<br>[CategoryGrid.tsx:8-10](file:///e:/Downloads/Expose-It-Again/frontend/src/components/landing/CategoryGrid.tsx#L8-L10)<br>[StatesTeaser.tsx:7-9](file:///e:/Downloads/Expose-It-Again/frontend/src/components/landing/StatesTeaser.tsx#L7-L9)<br>[CtaBand.tsx:7-9](file:///e:/Downloads/Expose-It-Again/frontend/src/components/landing/CtaBand.tsx#L7-L9)<br>[Footer.tsx:7-9](file:///e:/Downloads/Expose-It-Again/frontend/src/components/landing/Footer.tsx#L7-L9)<br>Commit `a75d5f9` |
| **P7B-05** | Tests: update/replace tests asserting the v3 layout; RTL tests for card hover classes/behaviour where testable; Playwright assertions at 1280/1366/1536/1920/2560 (xl+ means ≥ 1280): left rail left edge = 0 and right rail right edge = `innerWidth` (±1 px), centre area width = viewport - rails, card container ≤ 56rem and centred in the centre area (left/right free space differ ≤ 2 px), card side gutters ≥ 12 px, vertical gap between consecutive cards ≥ 12 px, card `border-radius` ≥ 12 px, `box-shadow: none`, hovering a card changes `background-color` and `border-color`, header background alpha = 1, no horizontal scroll. | **DONE** | [PostCard.test.tsx:213-241](file:///e:/Downloads/Expose-It-Again/frontend/src/components/feed/PostCard.test.tsx#L213-L241)<br>[DashboardTabs.test.tsx:73-84](file:///e:/Downloads/Expose-It-Again/frontend/src/app/(app)/(shell)/dashboard/DashboardTabs.test.tsx#L73-L84)<br>[verify-p7b-layout.mjs:1-369](file:///e:/Downloads/Expose-It-Again/tools/verify-p7b-layout.mjs#L1-L369)<br>Commit `497ec7d` |
| **P7B-06** | "After" screenshots `docs/ui/p7b/after-*.png` (Home with seeded data at 375, 768, 1280, 1536, 1920, 2560; hover state at 1280; Explore, Profile, Post detail at 1280 and 1920) and a before/after measurement table. | **DONE** | [measure-and-capture-p7b-after.mjs:1-428](file:///e:/Downloads/Expose-It-Again/tools/measure-and-capture-p7b-after.mjs#L1-L428)<br>[measurements-after.json](file:///e:/Downloads/Expose-It-Again/docs/ui/p7b/measurements-after.json)<br>16 files in `docs/ui/p7b/after-*`<br>Commit pending |

---

## 2. Before vs After Measurements Table

Measurements gathered via headless Chrome Playwright `getBoundingClientRect()` with seeded backend data on `/dashboard`:

| Metric | 1280px (Before / After) | 1366px (Before / After) | 1536px (Before / After) | 1920px (Before / After) | 2560px (Before / After) | Target Spec |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Left Rail X** | 72.0px / **0.0px** | 96.2px / **0.0px** | 125.1px / **0.0px** | 264.0px / **0.0px** | 584.0px / **0.0px** | Pinned to left edge (`left: 0`) |
| **Left Rail Width** | 272.0px / 272.0px | 272.0px / 272.0px | 272.0px / 272.0px | 272.0px / 272.0px | 272.0px / 272.0px | Standard 272px rail width |
| **Right Rail Edge Gap** | 72.0px / **0.0px** | 96.2px / **0.0px** | 125.1px / **0.0px** | 264.0px / **0.0px** | 584.0px / **0.0px** | Pinned to right edge (`right: 0`) |
| **Right Rail Width** | 288.0px / 288.0px | 300.5px / 300.5px | 337.9px / 337.9px | 384.0px / 384.0px | 384.0px / 384.0px | `clamp(18rem, 22vw, 24rem)` |
| **Centre Area Width** | 576.0px / **720.0px** | 601.0px / **793.5px** | 675.8px / **926.1px** | 736.0px / **1264.0px** | 736.0px / **1904.0px** | Fills entire space (`viewport - rails`) |
| **Sticky Header Width** | 574.0px / **720.0px** | 599.0px / **793.5px** | 673.8px / **926.1px** | 734.0px / **1264.0px** | 734.0px / **1904.0px** | Spans full centre area width |
| **Card Container Width** | 574.0px / **540.8px** | 599.0px / **580.4px** | 673.8px / **658.5px** | 734.0px / **835.2px** | 734.0px / **848.0px** | `min(100%, clamp(34rem, 46vw, 56rem))` (≤ 896px) |
| **Centre Free Margins (L / R)** | 0.0 / **89.6px / 89.6px** | 0.0 / **106.6px / 106.6px** | 0.0 / **133.8px / 133.8px** | 0.0 / **214.4px / 214.4px** | 0.0 / **528.0px / 528.0px** | Centered in centre area (diff ≤ 2px) |
| **Card Border Radius** | 0px / **14px** | 0px / **14px** | 0px / **14px** | 0px / **14px** | 0px / **14px** | `--radius-card` (`14px`) |
| **Card Box Shadow** | none / **none** | none / **none** | none / **none** | none / **none** | none / **none** | `box-shadow: none` |
| **Shell Screen Margins (L / R)** | 72px / **0.0px** | 96px / **0.0px** | 125px / **0.0px** | 264px / **0.0px** | 560px / **0.0px** | Full bleed (0px empty screen margins) |

---

## 3. Other Shell Pages Container Widths (Section 5.6)

Container widths measured across desktop viewports (1280, 1920, and 2560 px):

| Page | 1280px Container Width | 1920px Container Width | 2560px Container Width | Container Rule |
| :--- | :--- | :--- | :--- | :--- |
| **Explore** (`/explore?view=near`) | **720.0px** | **1264.0px** | **1904.0px** | Full centre width (`w-full px-4 sm:px-6`) |
| **Profile** (`/u/[userName]`) | **540.8px** | **835.2px** | **848.0px** | Same container as Home (`max-w-[min(100%,clamp(34rem,46vw,56rem))] mx-auto px-3 sm:px-6`) |
| **Post Detail** (`/post/[id]`) | **720.0px** | **1024.0px** | **1024.0px** | Clamped at `max-w-[64rem]` (`1024px`) with `p-4 sm:p-6 lg:p-8` |
| **Create** (`/create`) | **640.0px** | **640.0px** | **640.0px** | Fixed form container `max-w-[40rem]` (`640px`) |

---

## 4. Screenshots Inventory

All screenshots have been captured and saved to `docs/ui/p7b/`:

| Screen / Page | Viewport | Before Screenshot | After Screenshot |
| :--- | :--- | :--- | :--- |
| Home (Dashboard) | 375 px | `before-home-375.png` | `after-home-375.png` |
| Home (Dashboard) | 768 px | `before-home-768.png` | `after-home-768.png` |
| Home (Dashboard) | 1280 px | `before-home-1280.png` | `after-home-1280.png` |
| Home (Dashboard) | 1366 px | `before-home-1366.png` | `after-home-1366.png` |
| Home (Dashboard) | 1536 px | `before-home-1536.png` | `after-home-1536.png` |
| Home (Dashboard) | 1920 px | `before-home-1920.png` | `after-home-1920.png` |
| Home (Dashboard) | 2560 px | `before-home-2560.png` | `after-home-2560.png` |
| Home (Card Hover) | 1280 px | *(baseline)* | `after-home-hover-1280.png` |
| Explore Near | 1280 px | `before-explore-near-1280.png` | `after-explore-near-1280.png` |
| Explore Near | 1920 px | `before-explore-near-1920.png` | `after-explore-near-1920.png` |
| Profile | 1280 px | `before-profile-1280.png` | `after-profile-1280.png` |
| Profile | 1920 px | `before-profile-1920.png` | `after-profile-1920.png` |
| Post Detail | 1280 px | `before-post-detail-1280.png` | `after-post-detail-1280.png` |
| Post Detail | 1920 px | `before-post-detail-1920.png` | `after-post-detail-1920.png` |
| Create | 1280 px | *(baseline)* | `after-create-1280.png` |
| Create | 1920 px | *(baseline)* | `after-create-1920.png` |

---

## 5. Playwright Layout Assertions Output (P7B-05)

Command: `node tools/verify-p7b-layout.mjs`

```
=== P7B-05 Playwright Layout Assertions ===
Starting Next.js server on port 3001...
▲ Next.js 16.2.4
- Local:         http://localhost:3001
- Network:       http://10.193.119.177:3001
✓ Ready in 357ms
Server ready at http://localhost:3001

Testing viewport: 1280px (1280x800)...
  PASS: Left rail pinned to left edge (left: 0 ± 1px) -> 0.0px
  PASS: Right rail pinned to right edge (innerWidth - right: 0 ± 1px) -> 0.0px
  PASS: Centre area width = viewport - rails (diff <= 2px) -> Center=720.0px, Expected=720.0px (diff=0.0px)
  PASS: Card container <= 56rem (896px) -> 588.8px
  PASS: Card container centred in centre area (left/right free space diff <= 2px) -> Left=65.6px, Right=65.6px, Diff=0.0px
  PASS: Card side gutters >= 12px -> PaddingLeft=24px, PaddingRight=24px
  PASS: Vertical gap between consecutive cards >= 12px -> 16.0px
  PASS: Card border-radius >= 12px -> 14px
  PASS: Card box-shadow: none -> none
  PASS: Header background alpha = 1 (SOLID) -> rgb(11, 13, 16) (alpha=1)
  PASS: No horizontal scroll (scrollWidth <= innerWidth) -> scrollWidth=1280, innerWidth=1280
  PASS: Hovering card changes background-color and border-color -> Before: bg=rgb(18, 21, 26), border=rgb(38, 44, 53) | After: bg=rgb(24, 28, 34), border=rgb(51, 59, 70)

Testing viewport: 1366px (1366x800)...
  PASS: Left rail pinned to left edge (left: 0 ± 1px) -> 0.0px
  PASS: Right rail pinned to right edge (innerWidth - right: 0 ± 1px) -> 0.0px
  PASS: Centre area width = viewport - rails (diff <= 2px) -> Center=793.5px, Expected=793.5px (diff=0.0px)
  PASS: Card container <= 56rem (896px) -> 628.4px
  PASS: Card container centred in centre area (left/right free space diff <= 2px) -> Left=82.6px, Right=82.6px, Diff=0.0px
  PASS: Card side gutters >= 12px -> PaddingLeft=24px, PaddingRight=24px
  PASS: Vertical gap between consecutive cards >= 12px -> 16.0px
  PASS: Card border-radius >= 12px -> 14px
  PASS: Card box-shadow: none -> none
  PASS: Header background alpha = 1 (SOLID) -> rgb(11, 13, 16) (alpha=1)
  PASS: No horizontal scroll (scrollWidth <= innerWidth) -> scrollWidth=1366, innerWidth=1366
  PASS: Hovering card changes background-color and border-color -> Before: bg=rgb(18, 21, 26), border=rgb(38, 44, 53) | After: bg=rgb(24, 28, 34), border=rgb(51, 59, 70)

Testing viewport: 1536px (1536x800)...
  PASS: Left rail pinned to left edge (left: 0 ± 1px) -> 0.0px
  PASS: Right rail pinned to right edge (innerWidth - right: 0 ± 1px) -> 0.0px
  PASS: Centre area width = viewport - rails (diff <= 2px) -> Center=926.1px, Expected=926.1px (diff=0.0px)
  PASS: Card container <= 56rem (896px) -> 706.5px
  PASS: Card container centred in centre area (left/right free space diff <= 2px) -> Left=109.8px, Right=109.8px, Diff=0.0px
  PASS: Card side gutters >= 12px -> PaddingLeft=24px, PaddingRight=24px
  PASS: Vertical gap between consecutive cards >= 12px -> 16.0px
  PASS: Card border-radius >= 12px -> 14px
  PASS: Card box-shadow: none -> none
  PASS: Header background alpha = 1 (SOLID) -> rgb(11, 13, 16) (alpha=1)
  PASS: No horizontal scroll (scrollWidth <= innerWidth) -> scrollWidth=1536, innerWidth=1536
  PASS: Hovering card changes background-color and border-color -> Before: bg=rgb(18, 21, 26), border=rgb(38, 44, 53) | After: bg=rgb(24, 28, 34), border=rgb(51, 59, 70)

Testing viewport: 1920px (1920x1080)...
  PASS: Left rail pinned to left edge (left: 0 ± 1px) -> 0.0px
  PASS: Right rail pinned to right edge (innerWidth - right: 0 ± 1px) -> 0.0px
  PASS: Centre area width = viewport - rails (diff <= 2px) -> Center=1264.0px, Expected=1264.0px (diff=0.0px)
  PASS: Card container <= 56rem (896px) -> 883.2px
  PASS: Card container centred in centre area (left/right free space diff <= 2px) -> Left=190.4px, Right=190.4px, Diff=0.0px
  PASS: Card side gutters >= 12px -> PaddingLeft=24px, PaddingRight=24px
  PASS: Vertical gap between consecutive cards >= 12px -> 16.0px
  PASS: Card border-radius >= 12px -> 14px
  PASS: Card box-shadow: none -> none
  PASS: Header background alpha = 1 (SOLID) -> rgb(11, 13, 16) (alpha=1)
  PASS: No horizontal scroll (scrollWidth <= innerWidth) -> scrollWidth=1920, innerWidth=1920
  PASS: Hovering card changes background-color and border-color -> Before: bg=rgb(18, 21, 26), border=rgb(38, 44, 53) | After: bg=rgb(24, 28, 34), border=rgb(51, 59, 70)

Testing viewport: 2560px (2560x1080)...
  PASS: Left rail pinned to left edge (left: 0 ± 1px) -> 0.0px
  PASS: Right rail pinned to right edge (innerWidth - right: 0 ± 1px) -> 0.0px
  PASS: Centre area width = viewport - rails (diff <= 2px) -> Center=1904.0px, Expected=1904.0px (diff=0.0px)
  PASS: Card container <= 56rem (896px) -> 896.0px
  PASS: Card container centred in centre area (left/right free space diff <= 2px) -> Left=504.0px, Right=504.0px, Diff=0.0px
  PASS: Card side gutters >= 12px -> PaddingLeft=24px, PaddingRight=24px
  PASS: Vertical gap between consecutive cards >= 12px -> 16.0px
  PASS: Card border-radius >= 12px -> 14px
  PASS: Card box-shadow: none -> none
  PASS: Header background alpha = 1 (SOLID) -> rgb(11, 13, 16) (alpha=1)
  PASS: No horizontal scroll (scrollWidth <= innerWidth) -> scrollWidth=2560, innerWidth=2560
  PASS: Hovering card changes background-color and border-color -> Before: bg=rgb(18, 21, 26), border=rgb(38, 44, 53) | After: bg=rgb(24, 28, 34), border=rgb(51, 59, 70)

ALL P7B-05 PLAYWRIGHT LAYOUT ASSERTIONS PASSED!
```

---

## 6. Gates Verification

### Vitest Unit Tests (Count must grow beyond baseline 216)
Command: `cd frontend; npx vitest run`
```
 Test Files  38 passed (38)
      Tests  218 passed (218)
   Start at  19:42:45
   Duration  32.01s
```
*(Grew from 216 to 218 passed tests across 38 suites)*

### ESLint (0 warnings)
Command: `cd frontend; npm run lint`
```
> frontend@0.1.0 lint
> eslint
```
*(Exited with code 0, 0 errors, 0 warnings)*

### Next.js Production Build
Command: `cd frontend; npm run build`
```
▲ Next.js 16.2.4 (Turbopack)
  Creating an optimized production build ...
✓ Compiled successfully in 3.5s
  Running TypeScript ...
  Finished TypeScript in 5.9s ...
  Collecting page data using 13 workers ...
✓ Generating static pages using 13 workers (10/10) in 1131ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ ○ /create
├ ○ /dashboard
├ ○ /explore
├ ○ /login
├ ○ /pick-state
├ ƒ /post/[id]
├ ○ /register
├ ƒ /u/[userName]
└ ○ /ui-kit
```
*(Exited with code 0)*
