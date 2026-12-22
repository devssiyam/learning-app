# LearnX — Comprehensive Frontend UI/UX Audit

**Report file:** `LEARNX_COMPREHENSIVE_UI_UX_AUDIT.md` (workspace root)
**Audit mode:** strictly audit-only — no fixes, no source/style/config/test changes, no commits, pushes, PRs or merges were made.

---

## 1. Audit baseline & environment

| Item | Value |
|---|---|
| Repository | `devssiyam/learning-app` |
| Branch (audit session) | `arena/c588964f-learning-app` (branched from `main` @ audited commit) |
| Audited commit (SHA) | `19b7b7a80a4c43a0c7b12b95fd0cab7fe5a28cd4` — = origin/main tip, PR #20 MERGED (2026-12-22T13:34:28Z) |
| Application directory | `zero-to-job-ready-react-v6/` |
| Audit date | 2026-12-18 (session date, UTC) |
| Runtime under test | Production build (`dist/`) served by `vite preview` on `0.0.0.0:4173` (tracked `dist/`, unchanged) |
| Browser | Chromium `158.0.8127.0` (via `@sparticuz/chromium` 158.0.1 + wrapper `/tmp/wrapper-chromium`), Playwright `1.66.1` |
| Viewports | 320×568, 360×640, 390×844, 430×932, 768×1024, 1024×768, 1280×844, 1366×768, 1440×900 (+ extra sweep sizes) |
| App date/timezone for date logic | Asia/Dhaka (audit reference date `2026-12-22` for seed data; today = "Tuesday, Dec 22" in seeded states) |
| Storage under test | `localStorage` key `zero-job-ready-react-v1` (+ draft key, IndexedDB `zero-job-ready-resource-files-v1`) — isolated seeds per context; never touched real user data |
| Tools | Playwright probe scripts (`discover`, `verify-styles`, `probe2`, `sweep`, `reliability2`, `interactions2`, `addendum3`, `contrast2`, `conflict-contrast`, debug probes), `px-check` pixel verifier, Node 22, `git`, existing repo checks (`tsc` via `node node_modules/typescript/lib/tsc.js -b`, `vite build`, 16 Playwright test suites) |
| Evidence artifacts | Collected under `audit-artifacts/` during the audit; **removed after the audit** (per audit-only cleanup rule). Every claim below cites the artifact/check that produced it. |

## 2. Scope, method & evidence rules

**In scope:** first launch → every screen, navigation path, component and interaction; visual quality; functionality as observable in the frontend; content/microcopy; interactions; accessibility (automated + manual keyboard); responsiveness; themes; animations; frontend reliability/performance from runtime observations (console, persistence, reload, offline, layout shifts).

**Explicitly out of scope:** backend/API readiness (see §14). Simulated authentication and local-demo behavior are intentional product decisions, not defects. Missing backend ≠ defect.

**Method & evidence hierarchy**
1. **Discovery pass** — automated walk of 38 screens/states (both themes) recording every actionable element (label, tag, size, font, radius), headings, icons, focusables, overflow, live regions, console messages, and full visible text → `inventory.json`.
2. **Interaction pass** — flows executed in a disposable browser context (seeded localStorage): 31 named flow checks (both themes) + follow-up probes for confirmations, filters, search, persistence, focus completion → `flows` in `inventory.json`, `interactions2.json`, `addendum3.json`.
3. **Measurement pass** — computed styles + **alpha-composited contrast probes** (element-anchored, walks ancestors, composites `rgba` layers; gradient backgrounds flagged) → `verify-styles.json`, `probe2.json`, `contrast2.json`, `conflict-contrast.json`.
4. **Sweep pass** — responsive (10 sizes × 10 screens), accessibility (tab order, landmarks, focus trap/return, Escape, Enter, reduced motion, headings), reliability (persistence, storage failure, offline, CLS, double-click), empty states (verbatim capture) → `sweep.json`, `reliability2.json`.
5. **Existing checks** — repository's own test battery re-run unmodified at the audited SHA (§16).
6. **Visual review** — key screenshots reviewed + pixel-level verification (`px-check`) where viewer rendering was ambiguous.

**Rules applied**
- Statuses: `PASS` / `ISSUE` / `NOT VERIFIED` / `OUT OF SCOPE`. Never converted `NOT VERIFIED` → `PASS`.
- Severity: `CRITICAL / HIGH / MEDIUM / LOW / INFORMATIONAL`; severity reflects demonstrated user impact, not speculation.
- Every `ISSUE` has a unique `FX-###` ID with screen, location, actual vs expected, repro, evidence, impact, recommendation; one finding per root cause; no duplicated findings.
- Screenshots alone ≠ interaction proof; source alone ≠ runtime proof. Runtime evidence preferred over screenshots preferred over source.
- Discovery-time contrast samples were **triaged**: every flagged value was re-measured with composited probes; sampling artifacts (raw `rgba` treated as opaque, gradient/overlay backgrounds, wrong-layer sampling) are recorded as cleared, not as findings.
- No WCAG conformance claim is made anywhere in this report; accessibility results are reported as observed automated/manual outcomes.
- No readiness percentage or production-ready claim is made.

---

## 3. Discovery & inventory

**3.1 Screens/states inventoried: 38** (both themes sampled across the set; every screen has an entry below — grouping only where interaction behavior was verified identical).

| # | Screen (inventory id) | Route/State | Controls | Headings | Focusable | overflowX | Status |
|---|---|---|---|---|---|---|---|
| 1 | `launch-welcome` | light · / | 2 | 1 | 2 | 0 | PASS |
| 2 | `launch-signup` | light · / | 8 | 1 | 8 | 0 | PASS |
| 3 | `launch-step1` | dark · / | 3 | 1 | 3 | 0 | PASS |
| 4 | `launch-step2` | light · / | 12 | 1 | 12 | 0 | PASS |
| 5 | `launch-login` | dark · / | 8 | 1 | 8 | 0 | PASS |
| 6 | `launch-complete` | light · / | 1 | 1 | 1 | 0 | PASS |
| 7 | `home-after-onboarding` | dark · / | 15 | 6 | 15 | 0 | PASS |
| 8 | `home` | light · / | 16 | 6 | 16 | 0 | PASS |
| 9 | `notifications-popover` | light · / | 17 | 7 | 17 | 0 | PASS |
| 10 | `dialog-manage-tracks` | light · / | 6 | 2 | 6 | 0 | PASS |
| 11 | `dialog-add-session` | light · / | 8 | 2 | 8 | 0 | ISSUE (FX-003) |
| 12 | `plan-week` | light · / | 44 | 10 | 44 | 0 | ISSUE (FX-005, FX-006, FX-007) |
| 13 | `plan-month` | light · / | 72 | 10 | 72 | 0 | PASS |
| 14 | `dialog-auto-plan` | light · / | 3 | 2 | 3 | 0 | PASS |
| 15 | `session-mini-menu` | light · / | 6 | 1 | 6 | 0 | PASS |
| 16 | `dialog-reschedule` | light · / | 7 | 2 | 7 | 0 | PASS |
| 17 | `dialog-rebalance` | light · / | 3 | 2 | 3 | 0 | PASS |
| 18 | `syllabus` | light · / | 22 | 10 | 22 | 0 | ISSUE (FX-008, FX-009) |
| 19 | `syllabus-expanded` | light · / | 39 | 13 | 39 | 0 | ISSUE (FX-004, FX-009) |
| 20 | `hub-overview` | light · / | 30 | 4 | 30 | 0 | PASS |
| 21 | `hub-resources` | light · / | 25 | 3 | 25 | 0 | PASS |
| 22 | `hub-notes` | light · / | 17 | 3 | 17 | 0 | PASS |
| 23 | `notes-all` | light · / | 21 | 3 | 21 | 0 | ISSUE (FX-002) |
| 24 | `notes-filters` | light · / | 21 | 3 | 21 | 0 | PASS |
| 25 | `notes-browse` | light · / | 15 | 1 | 15 | 0 | PASS |
| 26 | `dialog-note` | light · / | 10 | 2 | 10 | 0 | PASS |
| 27 | `note-mini-menu` | light · / | 2 | 1 | 2 | 0 | PASS |
| 28 | `dialog-search` | light · / | 123 | 2 | 123 | 0 | PASS |
| 29 | `progress` | light · / | 23 | 7 | 23 | 0 | PASS |
| 30 | `progress-popover` | light · / | 24 | 7 | 24 | 0 | PASS |
| 31 | `settings` | light · / | 17 | 7 | 17 | 0 | PASS |
| 32 | `dialog-auth-learner` | light · / | 6 | 2 | 6 | 0 | OUT OF SCOPE (simulated auth) |
| 33 | `dialog-auth-admin` | light · / | 6 | 2 | 6 | 0 | OUT OF SCOPE (simulated auth) |
| 34 | `dialog-feedback` | light · / | 8 | 2 | 8 | 0 | OUT OF SCOPE (backend POST) — frontend error path PASS |
| 35 | `dialog-reset-progress` | light · / | 2 | 2 | 2 | 0 | PASS |
| 36 | `dialog-reset-workspace` | light · / | 2 | 2 | 2 | 0 | PASS |
| 37 | `dialog-photo-preview` | light · / | 2 | 2 | 2 | 0 | PASS |
| 38 | `dialog-import` | light · / | 2 | 2 | 2 | 0 | PASS |

Totals: **38 screens/states inventoried**, **648 control instances**, **136 headings**, **435 SVG icons**. All screens: `overflowX=0`, H1 present exactly once per top-level screen (h1Count checked), 0 unlabeled buttons/inputs (sweep a11y).


**3.2 Component inventory (source-level)**

| Group | Count | Notes |
|---|---|---|
| UI primitives (compound parts counted individually) in `src/components/ui/` | **95 exports across 22 files** | Accordion(4), ActionButton, AlertDialog(9), Button+variants, Card(7), Checkbox, Command(8), Dialog(10), DropdownMenu(12), Empty(6), Input, NativeSelect(3), Popover(7), Progress, RadioGroup(2), SearchField, Skeleton, Switch, Tabs(4+variant), Textarea, Tooltip(4), TopicPicker |
| Named app-level components | **11** | App, CurriculumScreen, FeedbackDialog, FirstLaunch, FocusCard, FocusWeekChart, HeaderPopover, NoteEditorFields, SessionRow, TopicEntry, TopicLearningHub |
| **Component types total** | **106** | (95 UI exports + 11 named app components; inline per-screen JSX sub-components not counted separately) |
| Stylesheets | 4 | `index.css`, `workspace.css`, `mobile-premium.css`, `v8.css` (59 transition + 20 animation declarations; 7 `@keyframes`) |
| Data modules | 4 | `curriculum.json`, `reference.json`, `demo-resources.ts`, `photo.ts` (+ `types.ts`) |

**3.3 Actionable elements**

- **648 control instances** recorded across the 38 screens (buttons/inputs/selects/links/tabs/checkboxes/switches/summary rows), **362 unique visible labels**.
- 136 headings; 435 inline SVG icons; every screen `overflowX = 0` at 1280 px; exactly one `h1` per top-level screen; **0 unlabeled buttons, 0 unlabeled inputs** in the sweep a11y pass.

**3.4 Coverage rule applied:** every discovered screen, component group, flow and check appears in the coverage matrix (§17). Rows are grouped only where interaction behavior was verified identical (e.g., side-nav items across screens).

---

## 4. Screen-by-screen visual audit

**Overall visual quality: professional and coherent.** Both themes are complete design systems, not inverted color schemes: dark uses near-black surfaces (`rgb(8,8,10)` page, `rgb(14,14,17)`/`rgb(20,20,24)` panels, lime accent `rgb(215,243,94)`, selected nav `rgb(30,32,37)`), light uses cool whites (`rgb(248,249,252)` page, `rgb(238,242,247)` selected/soft surfaces, ink `rgb(24,27,37)`, indigo accent `rgb(74,92,208)`). All values above are measured (composited probes), not eyeballed.

**Typography** — two families with clear roles: **Geist** for display headings (e.g., 28 px/600, tight letter-spacing −0.98 px) and **Inter** for UI text (10–14 px, weights 450–580, slight negative letter-spacing on large sizes; tabular numerals for timers/statistics). Sizes are consistently small (11–13 px body) — a deliberate dense-dashboard style. Secondary labels at 8–9 px exist and are flagged as FX-009.

**Layout** — stable grid: fixed sidebar ≥820 px (hidden below, replaced by floating bottom `mobile-nav`), centered top bar with page title, card-based content with consistent radius (11–20 px), consistent section rhythm. No horizontal overflow at any tested width; no h1 clipping; launch screens keep primary actions above the fold even at 320×568.

**Colors/contrast** — measured in both themes (§11, §15). 44+ composited measurements taken; **4 real light-theme contrast failures** (FX-002…005), everything else flagged by raw sampling was cleared with composited re-measurement (details in §11).

**Icons** — consistent **Lucide** set (435 SVG instances; classes `lucide-*`), sizes 13–22 px (13–15 px on actions/badges, 16–17 px on menus, 20–22 px on empty states/logo). Brand icons (Google/Apple/GitHub) are single-color glyphs matching stroke style. Icon-only buttons carry `aria-label` (0 unlabeled). No mixed icon families, no emoji-as-icon, no broken/placeholder icons observed.

**Component consistency** — shared primitives across screens (`.app-dialog` dialogs, `.quiet-pill`/`.black-action`/`.onboarding-next` button hierarchy, `.empty-state` blocks, `.mini-menu` dropdowns, sonner toasts). Status chips (`.status-pill`, `.review-chip`, `.note-type-label`) follow one pattern. Two deliberate accent palettes per theme; both pass contrast except the four flagged cases.

**Per-screen notes (distinct screens; identical-behavior groups share one line):**

| Screen group | Visual verdict | Notes |
|---|---|---|
| Launch: welcome / signup / login / step1 / step2 / complete (6) | PASS | Centered minimal composition; lime CTA; inline coral validation text; provider icon row; progress dots on steps. Sign-up error state verified (`launch-signup-errors.png`). |
| Home (incl. after-onboarding) | PASS | Greeting, track card with progress bar, today's topics, lime "Continue" CTA, activity stats, focus card, catch-up banner, side-track rows; toasts overlay transiently (normal). |
| Plan week / month | PASS (issues on components) | Day strip with `is-today`/`selected`/`overdue` states + aria labels; agenda grouped by track; week/month segmented control; auto-plan & rebalance dialogs well-structured. FX-005/006/007 attach here. |
| Syllabus / expanded | PASS layout (issues noted) | Phase accordion with numbered badges, module cards, hours badges, build notes, topic rows. FX-008/009 attach here. |
| Topic Hub: overview / resources / notes (3) | PASS | Tab bar with counts, subtopic rows with checkbox + status + "Mark review", action row (contextual primary), self-assessment chips, resource cards. |
| Notes: all / filters / browse (3) | PASS | Tabs (All/By topic), toolbar with search + filters, active-filter chips, note cards with type marks and footer links. FX-002 attaches to `notes-all`. |
| Progress / popover | PASS | Overview % card, recent activity, finish forecast, weekly bar chart (correct scaling verified), popover states. |
| Settings (Profile) | PASS | Sectioned panels (Account/Appearance/Data & Storage/Danger Zone/About), dual export/import, two-tier danger buttons with labels, version/storage info. |
| Dialogs: add-session / auto-plan / reschedule / rebalance / note / search / manage-tracks / import / reset×2 / photo-preview (11) | PASS | Consistent dialog chrome, eyebrow labels, conflict alerts with override checkboxes, preview lists, confirm/cancel hierarchy. FX-010 (backdrop) noted. |
| Popovers: notifications / progress / session-mini-menu / note-mini-menu (4) | PASS | Notification items with marks and "Open plan" action; menu items context-sensitive (completed vs upcoming) — verified. |
| Auth dialogs: learner / admin (2) | OUT OF SCOPE | Simulated auth (§14). Visuals reviewed: consistent dialog styling. |
| Feedback dialog | OUT OF SCOPE (backend) / frontend PASS | Validation + error/retry path verified visually and by flow; POST target is backend (§14). |

---

## 5. Interaction register (element-level, observable behavior)

**Statuses used:** `BEHAVIOR VERIFIED` = an executed test/flow demonstrated the observable effect (not just handler presence); `PRESENCE VERIFIED` = element exists with measured label/size/style but its behavior was not separately exercised in this audit. Evidence codes: **E1** discover flows/shots · **E2** `interactions2` · **E3** `addendum3` · **E4** sweep · **E5** `probe2` · **E6** `contrast2`/`conflict-contrast` · **E7** `verify-styles` · **E8** tsc/type-check · **E9** existing test suites · **E10** source reading · **E11** `reliability2` · **E12** debug probes.

Key behavior verifications beyond the table (all executed, all passing unless noted): side-nav navigation incl. keyboard `Enter`; notification bell → "Open plan" → Plan screen; search palette open → query "Internet Fundamentals" → 2 results → selection navigates to Topic Hub; session mini-menu full item set (completed card: Reopen/Remove only; upcoming card: Mark in progress/Mark completed/Move to tomorrow…/Move to next available day…/Choose custom date…/Remove) with "Mark in progress" → stored status `inProgress`; auto-plan confirm 4→13 sessions; rebalance confirm → `rescheduled` + undo banner → undo restores; reschedule confirm + undo banner (discover); add-session validation → conflict gate → override → save; note create from empty state → "Note saved" → survives reload (storage=1, in DOM); plan subtopic details expand (4 rows) + checkbox toggle; syllabus search/accordion/extensions; status filter popover options (All topics/Not started/In progress/Done/Needs review) → applying "Done" filters 17→1 entries; track filter on notes; export JSON download (`zero-job-ready-2026-12-22.json`); import confirm replaces state (toast "Backup restored"); photo upload → preview → delete-confirm → removed; focus start → clock fast-forward 45 min → "Focus session complete / 45 focused minutes added to your activity."; feedback validation/outcome incl. retry; provider buttons → honest "not configured" toasts; day-chip double-click toggles once; Escape closes popover and mini-menu; focus returns to trigger after dialog close.


#### `launch-welcome` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| Sign up | button | 1 | 199×48 | BEHAVIOR VERIFIED | E8/E9 |
| Log in | button | 1 | 199×48 | BEHAVIOR VERIFIED | E8/E9 |

#### `launch-signup` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| Back | button | 1 | 71×40 | BEHAVIOR VERIFIED | E8/E9 |
| Email | input | 1 | 410×44 | PRESENCE VERIFIED | inventoried only |
| Password | input | 1 | 410×44 | PRESENCE VERIFIED | inventoried only |
| Show password | button | 1 | 36×36 | PRESENCE VERIFIED | inventoried only |
| Create account | button | 1 | 410×48 | BEHAVIOR VERIFIED | E8/E9 |
| Continue with Google | button | 1 | 130×48 | PRESENCE VERIFIED | inventoried only |
| Continue with Apple | button | 1 | 130×48 | PRESENCE VERIFIED | inventoried only |
| Continue with GitHub | button | 1 | 130×48 | BEHAVIOR VERIFIED | E1 |

#### `launch-step1` (dark)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| Name | input | 1 | 410×44 | PRESENCE VERIFIED | inventoried only |
| Back | button | 1 | 82×44 | BEHAVIOR VERIFIED | E8/E9 |
| Continue | button | 1 | 120×44 | BEHAVIOR VERIFIED | E8/E9 |

#### `launch-step2` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| Sun | button | 1 | 53×44 | PRESENCE VERIFIED | inventoried only |
| Mon | button | 1 | 53×44 | PRESENCE VERIFIED | inventoried only |
| Tue | button | 1 | 53×44 | PRESENCE VERIFIED | inventoried only |
| Wed | button | 1 | 53×44 | PRESENCE VERIFIED | inventoried only |
| Thu | button | 1 | 53×44 | PRESENCE VERIFIED | inventoried only |
| Fri | button | 1 | 53×44 | PRESENCE VERIFIED | inventoried only |
| Sat | button | 1 | 53×44 | PRESENCE VERIFIED | inventoried only |
| (unnamed) | button | 1 | 20×20 | PRESENCE VERIFIED | inventoried only |
| Start date | input | 1 | 200×44 | PRESENCE VERIFIED | inventoried only |
| Target date | input | 1 | 200×44 | PRESENCE VERIFIED | inventoried only |
| Back | button | 1 | 82×44 | BEHAVIOR VERIFIED | E8/E9 |
| Continue | button | 1 | 120×44 | BEHAVIOR VERIFIED | E8/E9 |

#### `launch-login` (dark)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| Back | button | 1 | 71×40 | BEHAVIOR VERIFIED | E8/E9 |
| Email | input | 1 | 410×44 | PRESENCE VERIFIED | inventoried only |
| Password | input | 1 | 410×44 | PRESENCE VERIFIED | inventoried only |
| Show password | button | 1 | 36×36 | PRESENCE VERIFIED | inventoried only |
| Log in | button | 1 | 410×48 | BEHAVIOR VERIFIED | E8/E9 |
| Continue with Google | button | 1 | 130×48 | PRESENCE VERIFIED | inventoried only |
| Continue with Apple | button | 1 | 130×48 | PRESENCE VERIFIED | inventoried only |
| Continue with GitHub | button | 1 | 130×48 | BEHAVIOR VERIFIED | E1 |

#### `launch-complete` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| Start learning | button | 1 | 230×50 | PRESENCE VERIFIED | inventoried only |

#### `home-after-onboarding` (dark)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| LearnX | a | 1 | 207×63 | PRESENCE VERIFIED | inventoried only |
| Home | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Plan | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Syllabus | button | 2 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Notes | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Progress | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Search | button | 1 | 40×40 | BEHAVIOR VERIFIED | E2 |
| Notifications, 4 items | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| Profile and settings | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| Add study session | button | 1 | 76×40 | BEHAVIOR VERIFIED | E2 |
| Manage | button | 1 | 67×30 | PRESENCE VERIFIED | inventoried only |
| Continue: Internet Fundamentals | button | 1 | 514×44 | BEHAVIOR VERIFIED | E2 |
| Start focus | button | 1 | 106×38 | BEHAVIOR VERIFIED | E2 |
| Reset | button | 1 | 75×38 | BEHAVIOR VERIFIED | E2 |

#### `home` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| LearnX | a | 1 | 207×63 | PRESENCE VERIFIED | inventoried only |
| Home | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Plan 1 | button | 1 | 207×44 | PRESENCE VERIFIED | inventoried only |
| Syllabus | button | 2 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Notes | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Progress | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Search | button | 1 | 40×40 | BEHAVIOR VERIFIED | E2 |
| Notifications, 5 items | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| Profile and settings | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| Add study session | button | 1 | 76×40 | BEHAVIOR VERIFIED | E2 |
| Manage | button | 1 | 67×30 | PRESENCE VERIFIED | inventoried only |
| Continue: Addressing & DNS | button | 1 | 514×44 | BEHAVIOR VERIFIED | E2 |
| Review | button | 1 | 75×40 | BEHAVIOR VERIFIED | E2 |
| Start focus | button | 1 | 106×38 | BEHAVIOR VERIFIED | E2 |
| Reset | button | 1 | 75×38 | BEHAVIOR VERIFIED | E2 |

#### `notifications-popover` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| LearnX | a | 1 | 207×63 | PRESENCE VERIFIED | inventoried only |
| Home | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Plan 1 | button | 1 | 207×44 | PRESENCE VERIFIED | inventoried only |
| Syllabus | button | 2 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Notes | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Progress | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Search | button | 1 | 40×40 | BEHAVIOR VERIFIED | E2 |
| Notifications, 5 items | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| Profile and settings | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| Add study session | button | 1 | 76×40 | BEHAVIOR VERIFIED | E2 |
| Manage | button | 1 | 67×30 | PRESENCE VERIFIED | inventoried only |
| Continue: Addressing & DNS | button | 1 | 514×44 | BEHAVIOR VERIFIED | E2 |
| Review | button | 1 | 75×40 | BEHAVIOR VERIFIED | E2 |
| Start focus | button | 1 | 106×38 | BEHAVIOR VERIFIED | E2 |
| Reset | button | 1 | 75×38 | BEHAVIOR VERIFIED | E2 |
| Open plan | button | 1 | 288×38 | PRESENCE VERIFIED | inventoried only |

#### `dialog-manage-tracks` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| Show Data Structures & Algorithms sessions on Home | button | 1 | 36×20 | PRESENCE VERIFIED | inventoried only |
| Show Generative AI sessions on Home | button | 1 | 36×20 | PRESENCE VERIFIED | inventoried only |
| Show System Design sessions on Home | button | 1 | 36×20 | PRESENCE VERIFIED | inventoried only |
| Show Career & Engineering Practice sessions on Home | button | 1 | 36×20 | PRESENCE VERIFIED | inventoried only |
| Close | button | 2 | 62×44 | BEHAVIOR VERIFIED | E1 |

#### `dialog-add-session` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| Session title | input | 1 | 430×50 | PRESENCE VERIFIED | inventoried only |
| Connect a topic | button | 1 | 430×44 | PRESENCE VERIFIED | inventoried only |
| Date Required | input | 1 | 153×44 | PRESENCE VERIFIED | inventoried only |
| Start time Required | input | 1 | 126×44 | PRESENCE VERIFIED | inventoried only |
| (unnamed) | input | 1 | 430×5 | PRESENCE VERIFIED | inventoried only |
| Cancel | button | 1 | 68×44 | BEHAVIOR VERIFIED | E1 |
| Add to plan | button | 1 | 92×44 | BEHAVIOR VERIFIED | E2 |
| Close | button | 1 | 36×36 | BEHAVIOR VERIFIED | E1 |

#### `plan-week` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| LearnX | a | 1 | 207×63 | PRESENCE VERIFIED | inventoried only |
| Home | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Plan 1 | button | 1 | 207×44 | PRESENCE VERIFIED | inventoried only |
| Syllabus | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Notes | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Progress | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Search | button | 1 | 40×40 | BEHAVIOR VERIFIED | E2 |
| Notifications, 5 items | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| Profile and settings | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| Weekly | button | 1 | 472×40 | BEHAVIOR VERIFIED | E4 |
| Monthly | button | 1 | 472×40 | BEHAVIOR VERIFIED | E4 |
| Previous week | button | 1 | 36×40 | BEHAVIOR VERIFIED | E4 |
| Next week | button | 1 | 36×40 | BEHAVIOR VERIFIED | E4 |
| Auto-plan | button | 1 | 107×36 | BEHAVIOR VERIFIED | E2 |
| Monday, Dec 21, overdue unfinished sessions | button | 1 | 134×59 | BEHAVIOR VERIFIED | E4 |
| Tuesday, Dec 22, today | button | 1 | 134×59 | BEHAVIOR VERIFIED | E4 |
| Wednesday, Dec 23, 2 sessions scheduled | button | 1 | 134×59 | BEHAVIOR VERIFIED | E4 |
| Thursday, Dec 24 | button | 1 | 134×59 | BEHAVIOR VERIFIED | E4 |
| Friday, Dec 25 | button | 1 | 134×59 | BEHAVIOR VERIFIED | E4 |
| Saturday, Dec 26 | button | 1 | 134×59 | BEHAVIOR VERIFIED | E4 |
| Sunday, Dec 27 | button | 1 | 134×59 | BEHAVIOR VERIFIED | E4 |
| Rebalance | button | 1 | 98×40 | BEHAVIOR VERIFIED | E3 |
| Reopen Study · Internet Fundamentals | button | 1 | 36×36 | PRESENCE VERIFIED | inventoried only |
| Internet Fundamentals | button | 1 | 173×21 | PRESENCE VERIFIED | inventoried only |
| Actions for Study · Internet Fundamentals | button | 1 | 36×40 | PRESENCE VERIFIED | inventoried only |
| SUBTOPICS 0/4 complete | summary | 2 | 910×44 | BEHAVIOR VERIFIED | E1 |
| (unnamed) | button | 8 | 20×20 | PRESENCE VERIFIED | inventoried only |
| Complete Study · HTML Document Structure | button | 1 | 36×36 | PRESENCE VERIFIED | inventoried only |
| Addressing & DNS | button | 1 | 137×21 | BEHAVIOR VERIFIED | E2 |
| Actions for Study · HTML Document Structure | button | 1 | 36×40 | PRESENCE VERIFIED | inventoried only |
| Complete Overload block A | button | 1 | 36×36 | PRESENCE VERIFIED | inventoried only |
| Actions for Overload block A | button | 1 | 36×40 | PRESENCE VERIFIED | inventoried only |
| Complete Overload block B | button | 1 | 36×36 | PRESENCE VERIFIED | inventoried only |
| Actions for Overload block B | button | 1 | 36×40 | PRESENCE VERIFIED | inventoried only |
| Complete Practice · DSA arrays | button | 1 | 36×36 | PRESENCE VERIFIED | inventoried only |
| Actions for Practice · DSA arrays | button | 1 | 36×40 | PRESENCE VERIFIED | inventoried only |

#### `plan-month` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| LearnX | a | 1 | 207×63 | PRESENCE VERIFIED | inventoried only |
| Home | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Plan 1 | button | 1 | 207×44 | PRESENCE VERIFIED | inventoried only |
| Syllabus | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Notes | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Progress | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Search | button | 1 | 40×40 | BEHAVIOR VERIFIED | E2 |
| Notifications, 5 items | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| Profile and settings | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| Weekly | button | 1 | 472×40 | BEHAVIOR VERIFIED | E4 |
| Monthly | button | 1 | 472×40 | BEHAVIOR VERIFIED | E4 |
| Previous month | button | 1 | 36×40 | BEHAVIOR VERIFIED | E4 |
| Next month | button | 1 | 36×40 | BEHAVIOR VERIFIED | E4 |
| Auto-plan | button | 1 | 107×36 | BEHAVIOR VERIFIED | E2 |
| Monday, Nov 30 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Tuesday, Dec 1 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Wednesday, Dec 2 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Thursday, Dec 3 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Friday, Dec 4 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Saturday, Dec 5 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Sunday, Dec 6 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Monday, Dec 7 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Tuesday, Dec 8 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Wednesday, Dec 9 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Thursday, Dec 10 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Friday, Dec 11 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Saturday, Dec 12 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Sunday, Dec 13 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Monday, Dec 14 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Tuesday, Dec 15 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Wednesday, Dec 16 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Thursday, Dec 17 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Friday, Dec 18 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Saturday, Dec 19 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Sunday, Dec 20 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Monday, Dec 21, overdue unfinished sessions | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Tuesday, Dec 22, today | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Wednesday, Dec 23, 2 sessions scheduled | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Thursday, Dec 24 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Friday, Dec 25 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Saturday, Dec 26 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Sunday, Dec 27 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Monday, Dec 28 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Tuesday, Dec 29 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Wednesday, Dec 30 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Thursday, Dec 31 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Friday, Jan 1 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Saturday, Jan 2 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Sunday, Jan 3 | button | 1 | 134×46 | BEHAVIOR VERIFIED | E4 |
| Rebalance | button | 1 | 98×40 | BEHAVIOR VERIFIED | E3 |
| Reopen Study · Internet Fundamentals | button | 1 | 36×36 | PRESENCE VERIFIED | inventoried only |
| Internet Fundamentals | button | 1 | 173×21 | PRESENCE VERIFIED | inventoried only |
| Actions for Study · Internet Fundamentals | button | 1 | 36×40 | PRESENCE VERIFIED | inventoried only |
| SUBTOPICS 0/4 complete | summary | 2 | 910×44 | BEHAVIOR VERIFIED | E1 |
| (unnamed) | button | 8 | 20×20 | PRESENCE VERIFIED | inventoried only |
| Complete Study · HTML Document Structure | button | 1 | 36×36 | PRESENCE VERIFIED | inventoried only |
| Addressing & DNS | button | 1 | 137×21 | BEHAVIOR VERIFIED | E2 |
| Actions for Study · HTML Document Structure | button | 1 | 36×40 | PRESENCE VERIFIED | inventoried only |
| Complete Overload block A | button | 1 | 36×36 | PRESENCE VERIFIED | inventoried only |
| Actions for Overload block A | button | 1 | 36×40 | PRESENCE VERIFIED | inventoried only |
| Complete Overload block B | button | 1 | 36×36 | PRESENCE VERIFIED | inventoried only |
| Actions for Overload block B | button | 1 | 36×40 | PRESENCE VERIFIED | inventoried only |
| Complete Practice · DSA arrays | button | 1 | 36×36 | PRESENCE VERIFIED | inventoried only |
| Actions for Practice · DSA arrays | button | 1 | 36×40 | PRESENCE VERIFIED | inventoried only |

#### `dialog-auto-plan` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| Cancel | button | 1 | 66×44 | BEHAVIOR VERIFIED | E1 |
| Confirm and add 7 | button | 1 | 174×44 | BEHAVIOR VERIFIED | E2 |
| Close | button | 1 | 36×36 | BEHAVIOR VERIFIED | E1 |

#### `session-mini-menu` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| Mark in progress | div | 1 | 231×38 | BEHAVIOR VERIFIED | E2 |
| Mark completed | div | 1 | 231×38 | BEHAVIOR VERIFIED | E2 |
| Move to tomorrow… | div | 1 | 231×38 | BEHAVIOR VERIFIED | E2 |
| Move to next available day… | div | 1 | 231×38 | BEHAVIOR VERIFIED | E2 |
| Choose custom date… | div | 1 | 231×38 | BEHAVIOR VERIFIED | E2 |
| Remove | div | 1 | 231×38 | BEHAVIOR VERIFIED | E2 |

#### `dialog-reschedule` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| Tomorrow | button | 1 | 211×42 | PRESENCE VERIFIED | inventoried only |
| Next available | button | 1 | 211×42 | BEHAVIOR VERIFIED | E4 |
| Custom date | input | 1 | 430×44 | PRESENCE VERIFIED | inventoried only |
| (unnamed) | button | 1 | 20×20 | PRESENCE VERIFIED | inventoried only |
| Cancel | button | 1 | 66×44 | BEHAVIOR VERIFIED | E1 |
| Confirm reschedule | button | 1 | 186×44 | PRESENCE VERIFIED | inventoried only |
| Close | button | 1 | 36×36 | BEHAVIOR VERIFIED | E1 |

#### `dialog-rebalance` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| Cancel | button | 1 | 66×44 | BEHAVIOR VERIFIED | E1 |
| Confirm rebalance (1) | button | 1 | 195×44 | PRESENCE VERIFIED | inventoried only |
| Close | button | 1 | 36×36 | BEHAVIOR VERIFIED | E1 |

#### `syllabus` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| LearnX | a | 1 | 207×63 | PRESENCE VERIFIED | inventoried only |
| Home | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Plan 1 | button | 1 | 207×44 | PRESENCE VERIFIED | inventoried only |
| Syllabus | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Notes | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Progress | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Search | button | 1 | 40×40 | BEHAVIOR VERIFIED | E2 |
| Notifications, 5 items | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| Profile and settings | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| Filter curriculum | input | 1 | 960×44 | BEHAVIOR VERIFIED | E2 |
| Filter syllabus by track | button | 1 | 417×44 | BEHAVIOR VERIFIED | E2 |
| Filter syllabus by status | button | 1 | 417×44 | BEHAVIOR VERIFIED | E2 |
| Extensions | button | 1 | 24×14 | BEHAVIOR VERIFIED | E2 |
| 01 Foundations Weeks 1–5 · 3 modules · 84 hours 1/17 | button | 1 | 958×66 | BEHAVIOR VERIFIED | E4 |
| 02 Frontend Engineering Weeks 6–13 · 4 modules · 131 hours 0/17 | button | 1 | 958×66 | BEHAVIOR VERIFIED | E4 |
| 03 Backend Engineering Weeks 14–19 · 3 modules · 101 hours 0/12 | button | 1 | 958×66 | BEHAVIOR VERIFIED | E8/E9 |
| 04 Production Engineering Weeks 20–26 · 4 modules · 106 hours 0/19 | button | 1 | 958×66 | BEHAVIOR VERIFIED | E4 |
| 05 Capstone Build Weeks 27–30 · 1 modules · 45 hours 0/4 | button | 1 | 958×66 | BEHAVIOR VERIFIED | E4 |
| 06 System Design Weeks 31–34 · 2 modules · 40 hours 0/7 | button | 1 | 958×66 | BEHAVIOR VERIFIED | E4 |
| 07 Generative AI Engineering Weeks 35–37 · 2 modules · 35 hours 0/6 | button | 1 | 958×66 | BEHAVIOR VERIFIED | E4 |
| 08 Interview Preparation Weeks 38–39 · 1 modules · 25 hours 0/4 | button | 1 | 958×66 | BEHAVIOR VERIFIED | E4 |
| 09 DSA (Parallel · Core) Weeks 5–39 · 7 modules · 148 hours 0/24 | button | 1 | 958×66 | BEHAVIOR VERIFIED | E4 |

#### `syllabus-expanded` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| LearnX | a | 1 | 207×63 | PRESENCE VERIFIED | inventoried only |
| Home | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Plan 1 | button | 1 | 207×44 | PRESENCE VERIFIED | inventoried only |
| Syllabus | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Notes | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Progress | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Search | button | 1 | 40×40 | BEHAVIOR VERIFIED | E2 |
| Notifications, 5 items | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| Profile and settings | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| Filter curriculum | input | 1 | 960×44 | BEHAVIOR VERIFIED | E2 |
| Filter syllabus by track | button | 1 | 417×44 | BEHAVIOR VERIFIED | E2 |
| Filter syllabus by status | button | 1 | 417×44 | BEHAVIOR VERIFIED | E2 |
| Extensions | button | 1 | 24×14 | BEHAVIOR VERIFIED | E2 |
| 01 Foundations Weeks 1–5 · 3 modules · 84 hours 1/17 | button | 1 | 958×66 | BEHAVIOR VERIFIED | E4 |
| 1.1.1 Internet Fundamentals 5h | summary | 1 | 906×48 | PRESENCE VERIFIED | inventoried only |
| 1.1.2 Addressing & DNS Review 4h | summary | 1 | 906×48 | PRESENCE VERIFIED | inventoried only |
| 1.1.3 Protocols & Delivery 4h | summary | 1 | 906×48 | PRESENCE VERIFIED | inventoried only |
| 1.1.4 Browser Rendering 2h | summary | 1 | 906×48 | PRESENCE VERIFIED | inventoried only |
| 1.2.1 Environment Setup 3h | summary | 1 | 906×48 | PRESENCE VERIFIED | inventoried only |
| 1.2.2 Terminal & Shell 4h | summary | 1 | 906×48 | PRESENCE VERIFIED | inventoried only |
| 1.2.3 Git Fundamentals 5h | summary | 1 | 906×48 | PRESENCE VERIFIED | inventoried only |
| 1.2.4 GitHub & Collaboration 3h | summary | 1 | 906×48 | BEHAVIOR VERIFIED | E1 |
| 1.3.1 Variables, Data Types & Coercion 5h | summary | 1 | 906×48 | PRESENCE VERIFIED | inventoried only |
| 1.3.2 Operators, Conditions & Loops 4h | summary | 1 | 906×48 | PRESENCE VERIFIED | inventoried only |
| 1.3.3 Functions & Closures 7h | summary | 1 | 906×48 | PRESENCE VERIFIED | inventoried only |
| 1.3.4 Arrays & Methods 7h | summary | 1 | 906×48 | PRESENCE VERIFIED | inventoried only |
| 1.3.5 Strings, Numbers & Built-ins 4h | summary | 1 | 906×48 | PRESENCE VERIFIED | inventoried only |
| 1.3.6 Objects & OOP 9h | summary | 1 | 906×48 | PRESENCE VERIFIED | inventoried only |
| 1.3.7 Async JavaScript & Error Handling 10h | summary | 1 | 906×48 | PRESENCE VERIFIED | inventoried only |
| 1.3.8 TypeScript Basics 5h | summary | 1 | 906×48 | PRESENCE VERIFIED | inventoried only |
| 1.3.9 ES Modules & Code Organisation 3h | summary | 1 | 906×48 | PRESENCE VERIFIED | inventoried only |
| 02 Frontend Engineering Weeks 6–13 · 4 modules · 131 hours 0/17 | button | 1 | 958×66 | BEHAVIOR VERIFIED | E4 |
| 03 Backend Engineering Weeks 14–19 · 3 modules · 101 hours 0/12 | button | 1 | 958×66 | BEHAVIOR VERIFIED | E8/E9 |
| 04 Production Engineering Weeks 20–26 · 4 modules · 106 hours 0/19 | button | 1 | 958×66 | BEHAVIOR VERIFIED | E4 |
| 05 Capstone Build Weeks 27–30 · 1 modules · 45 hours 0/4 | button | 1 | 958×66 | BEHAVIOR VERIFIED | E4 |
| 06 System Design Weeks 31–34 · 2 modules · 40 hours 0/7 | button | 1 | 958×66 | BEHAVIOR VERIFIED | E4 |
| 07 Generative AI Engineering Weeks 35–37 · 2 modules · 35 hours 0/6 | button | 1 | 958×66 | BEHAVIOR VERIFIED | E4 |
| 08 Interview Preparation Weeks 38–39 · 1 modules · 25 hours 0/4 | button | 1 | 958×66 | BEHAVIOR VERIFIED | E4 |
| 09 DSA (Parallel · Core) Weeks 5–39 · 7 modules · 148 hours 0/24 | button | 1 | 958×66 | BEHAVIOR VERIFIED | E4 |

#### `hub-overview` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| LearnX | a | 1 | 207×63 | PRESENCE VERIFIED | inventoried only |
| Home | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Plan 1 | button | 1 | 207×44 | PRESENCE VERIFIED | inventoried only |
| Syllabus | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Notes | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Progress | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Search | button | 1 | 40×40 | BEHAVIOR VERIFIED | E2 |
| Notifications, 5 items | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| Profile and settings | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| Back to workspace | button | 1 | 70×44 | BEHAVIOR VERIFIED | E8/E9 |
| Overview | button | 1 | 313×40 | BEHAVIOR VERIFIED | E1 |
| Resources 3 | button | 1 | 313×40 | BEHAVIOR VERIFIED | E1 |
| Notes 1 | button | 1 | 313×40 | BEHAVIOR VERIFIED | E2 |
| Complete Internet vs World Wide Web | button | 1 | 36×40 | PRESENCE VERIFIED | inventoried only |
| Internet vs World Wide Web Not started | button | 1 | 770×44 | PRESENCE VERIFIED | inventoried only |
| Mark review | button | 4 | 88×36 | BEHAVIOR VERIFIED | E1 |
| Complete Clients, servers, routers, ISPs, data centres | button | 1 | 36×40 | PRESENCE VERIFIED | inventoried only |
| Clients, servers, routers, ISPs, data centres Not started | button | 1 | 770×44 | PRESENCE VERIFIED | inventoried only |
| Complete Public vs private networks, ports, bandwidth, latency, packet loss | button | 1 | 36×40 | PRESENCE VERIFIED | inventoried only |
| Public vs private networks, ports, bandwidth, latency, packet loss Not started | button | 1 | 770×44 | PRESENCE VERIFIED | inventoried only |
| Complete Static vs dynamic websites; frontend vs backend responsibilities | button | 1 | 36×40 | PRESENCE VERIFIED | inventoried only |
| Static vs dynamic websites; frontend vs backend responsibilities Not started | button | 1 | 770×44 | PRESENCE VERIFIED | inventoried only |
| Continue learning | button | 1 | 311×44 | BEHAVIOR VERIFIED | E1 |
| Reopen topic | button | 1 | 283×44 | BEHAVIOR VERIFIED | E1 |
| Mark for review | button | 1 | 299×44 | PRESENCE VERIFIED | inventoried only |
| Understood | button | 1 | 450×46 | PRESENCE VERIFIED | inventoried only |
| Needs review | button | 1 | 450×46 | PRESENCE VERIFIED | inventoried only |

#### `hub-resources` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| LearnX | a | 1 | 207×63 | PRESENCE VERIFIED | inventoried only |
| Home | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Plan 1 | button | 1 | 207×44 | PRESENCE VERIFIED | inventoried only |
| Syllabus | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Notes | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Progress | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Search | button | 1 | 40×40 | BEHAVIOR VERIFIED | E2 |
| Notifications, 5 items | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| Profile and settings | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| Back to workspace | button | 1 | 70×44 | BEHAVIOR VERIFIED | E8/E9 |
| Overview | button | 1 | 313×40 | BEHAVIOR VERIFIED | E1 |
| Resources 3 | button | 1 | 313×40 | BEHAVIOR VERIFIED | E1 |
| Notes 1 | button | 1 | 313×40 | BEHAVIOR VERIFIED | E2 |
| Videos | button | 1 | 68×34 | BEHAVIOR VERIFIED | E1 |
| PDFs & Links | button | 1 | 98×34 | BEHAVIOR VERIFIED | E1 |
| Title | input | 1 | 710×44 | PRESENCE VERIFIED | inventoried only |
| YouTube URL | input | 1 | 710×44 | PRESENCE VERIFIED | inventoried only |
| Optional subtopic | button | 1 | 710×44 | BEHAVIOR VERIFIED | E1 |
| Add video | button | 1 | 90×42 | BEHAVIOR VERIFIED | E2 |
| Play | button | 3 | 61×36 | BEHAVIOR VERIFIED | E1 |
| Open | a | 3 | 69×36 | PRESENCE VERIFIED | inventoried only |

#### `hub-notes` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| LearnX | a | 1 | 207×63 | PRESENCE VERIFIED | inventoried only |
| Home | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Plan 1 | button | 1 | 207×44 | PRESENCE VERIFIED | inventoried only |
| Syllabus | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Notes | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Progress | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Search | button | 1 | 40×40 | BEHAVIOR VERIFIED | E2 |
| Notifications, 5 items | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| Profile and settings | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| Back to workspace | button | 1 | 70×44 | BEHAVIOR VERIFIED | E8/E9 |
| Overview | button | 1 | 313×40 | BEHAVIOR VERIFIED | E1 |
| Resources 3 | button | 1 | 313×40 | BEHAVIOR VERIFIED | E1 |
| Notes 1 | button | 1 | 313×40 | BEHAVIOR VERIFIED | E2 |
| Attach note to subtopic | button | 1 | 710×44 | BEHAVIOR VERIFIED | E1 |
| New note | button | 1 | 86×38 | BEHAVIOR VERIFIED | E2 |
| HTTP status codes 2xx ok, 4xx client, 5xx server. **Remember** 301 vs 302. Topic note · Updated Dec 22, 2026, 1:30 PM | button | 1 | 647×67 | BEHAVIOR VERIFIED | E2 |
| Delete HTTP status codes | button | 1 | 36×36 | BEHAVIOR VERIFIED | E2 |

#### `notes-all` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| LearnX | a | 1 | 207×63 | PRESENCE VERIFIED | inventoried only |
| Home | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Plan 1 | button | 1 | 207×44 | PRESENCE VERIFIED | inventoried only |
| Syllabus | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Notes | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Progress | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Search | button | 1 | 40×40 | BEHAVIOR VERIFIED | E2 |
| Notifications, 5 items | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| Profile and settings | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| All notes (2) | button | 1 | 103×40 | BEHAVIOR VERIFIED | E2 |
| By topic | button | 1 | 78×40 | PRESENCE VERIFIED | inventoried only |
| New note | button | 1 | 88×39 | BEHAVIOR VERIFIED | E2 |
| Search notes | input | 1 | 960×44 | BEHAVIOR VERIFIED | E2 |
| Filter notes by track | select | 1 | 177×40 | BEHAVIOR VERIFIED | E2 |
| Filter notes by topic | select | 1 | 257×40 | BEHAVIOR VERIFIED | E2 |
| Filter notes by date | select | 1 | 161×40 | BEHAVIOR VERIFIED | E2 |
| Filter notes by type | select | 1 | 161×40 | BEHAVIOR VERIFIED | E2 |
| Sort notes | select | 1 | 169×40 | BEHAVIOR VERIFIED | E2 |
| Actions for HTTP status codes | button | 1 | 36×40 | BEHAVIOR VERIFIED | E2 |
| Full-Stack Development · 1.1.1 · Internet Fundamentals | button | 1 | 282×16 | PRESENCE VERIFIED | inventoried only |
| Actions for Interview checklist | button | 1 | 36×40 | PRESENCE VERIFIED | inventoried only |

#### `notes-filters` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| LearnX | a | 1 | 207×63 | PRESENCE VERIFIED | inventoried only |
| Home | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Plan 1 | button | 1 | 207×44 | PRESENCE VERIFIED | inventoried only |
| Syllabus | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Notes | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Progress | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Search | button | 1 | 40×40 | BEHAVIOR VERIFIED | E2 |
| Notifications, 5 items | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| Profile and settings | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| All notes (2) | button | 1 | 103×40 | BEHAVIOR VERIFIED | E2 |
| By topic | button | 1 | 78×40 | PRESENCE VERIFIED | inventoried only |
| New note | button | 1 | 88×39 | BEHAVIOR VERIFIED | E2 |
| Search notes | input | 1 | 960×44 | BEHAVIOR VERIFIED | E2 |
| Filter notes by track | select | 1 | 177×40 | BEHAVIOR VERIFIED | E2 |
| Filter notes by topic | select | 1 | 257×40 | BEHAVIOR VERIFIED | E2 |
| Filter notes by date | select | 1 | 161×40 | BEHAVIOR VERIFIED | E2 |
| Filter notes by type | select | 1 | 161×40 | BEHAVIOR VERIFIED | E2 |
| Sort notes | select | 1 | 169×40 | BEHAVIOR VERIFIED | E2 |
| Actions for HTTP status codes | button | 1 | 36×40 | BEHAVIOR VERIFIED | E2 |
| Full-Stack Development · 1.1.1 · Internet Fundamentals | button | 1 | 282×16 | PRESENCE VERIFIED | inventoried only |
| Actions for Interview checklist | button | 1 | 36×40 | PRESENCE VERIFIED | inventoried only |

#### `notes-browse` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| LearnX | a | 1 | 207×63 | PRESENCE VERIFIED | inventoried only |
| Home | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Plan 1 | button | 1 | 207×44 | PRESENCE VERIFIED | inventoried only |
| Syllabus | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Notes | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Progress | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Search | button | 1 | 40×40 | BEHAVIOR VERIFIED | E2 |
| Notifications, 5 items | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| Profile and settings | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| All notes (2) | button | 1 | 103×40 | BEHAVIOR VERIFIED | E2 |
| By topic | button | 1 | 78×40 | PRESENCE VERIFIED | inventoried only |
| New note | button | 1 | 88×39 | BEHAVIOR VERIFIED | E2 |
| Main Track Full-Stack Development 1 topics with notes | summary | 1 | 958×48 | BEHAVIOR VERIFIED | E2 |
| Foundations · How the Web Works1 topics | summary | 1 | 940×48 | PRESENCE VERIFIED | inventoried only |
| 1.1.1 · Internet Fundamentals1 note · 0 subtopic-linked | button | 1 | 920×42 | BEHAVIOR VERIFIED | E1 |

#### `dialog-note` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| Title Required | input | 1 | 570×48 | PRESENCE VERIFIED | inventoried only |
| Bold | button | 1 | 36×36 | PRESENCE VERIFIED | inventoried only |
| Italic | button | 1 | 36×36 | PRESENCE VERIFIED | inventoried only |
| Code | button | 1 | 36×36 | PRESENCE VERIFIED | inventoried only |
| Preview | button | 1 | 94×36 | BEHAVIOR VERIFIED | E4 |
| Note Required | textarea | 1 | 570×228 | BEHAVIOR VERIFIED | E2 |
| Attach a curriculum topic | button | 1 | 570×44 | PRESENCE VERIFIED | inventoried only |
| Cancel | button | 1 | 79×44 | BEHAVIOR VERIFIED | E1 |
| Save note | button | 1 | 96×44 | BEHAVIOR VERIFIED | E2 |
| Close | button | 1 | 36×36 | BEHAVIOR VERIFIED | E1 |

#### `note-mini-menu` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| Edit Note | div | 1 | 165×38 | BEHAVIOR VERIFIED | E2 |
| Delete Note | div | 1 | 165×38 | BEHAVIOR VERIFIED | E2 |

#### `dialog-search` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| Search workspace | input | 1 | 406×44 | BEHAVIOR VERIFIED | E2 |
| 1.1.1 · Internet Fundamentals How the Web Works · Foundations | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 1.1.2 · Addressing & DNS How the Web Works · Foundations | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 1.1.3 · Protocols & Delivery How the Web Works · Foundations | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 1.1.4 · Browser Rendering How the Web Works · Foundations | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 1.2.1 · Environment Setup Developer Environment & Git · Foundations | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 1.2.2 · Terminal & Shell Developer Environment & Git · Foundations | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 1.2.3 · Git Fundamentals Developer Environment & Git · Foundations | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 1.2.4 · GitHub & Collaboration Developer Environment & Git · Foundations | div | 1 | 419×61 | BEHAVIOR VERIFIED | E1 |
| 1.3.1 · Variables, Data Types & Coercion JavaScript Essentials · Foundations | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 1.3.2 · Operators, Conditions & Loops JavaScript Essentials · Foundations | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 1.3.3 · Functions & Closures JavaScript Essentials · Foundations | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 1.3.4 · Arrays & Methods JavaScript Essentials · Foundations | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 1.3.5 · Strings, Numbers & Built-ins JavaScript Essentials · Foundations | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 1.3.6 · Objects & OOP JavaScript Essentials · Foundations | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 1.3.7 · Async JavaScript & Error Handling JavaScript Essentials · Foundations | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 1.3.8 · TypeScript Basics JavaScript Essentials · Foundations | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 1.3.9 · ES Modules & Code Organisation JavaScript Essentials · Foundations | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 2.1.1 · Semantic HTML & Forms HTML & CSS · Frontend Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 2.1.2 · CSS Core HTML & CSS · Frontend Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 2.1.3 · Layout Mastery HTML & CSS · Frontend Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 2.1.4 · Responsive & Accessibility HTML & CSS · Frontend Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 2.2.1 · DOM Manipulation DOM & Browser APIs · Frontend Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 2.2.2 · Events & Forms DOM & Browser APIs · Frontend Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 2.2.3 · Browser APIs & Storage DOM & Browser APIs · Frontend Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 2.2.4 · Fetch, CORS & Performance DOM & Browser APIs · Frontend Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 2.3.1 · React Foundations React in TypeScript · Frontend Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 2.3.2 · State & Re-rendering React in TypeScript · Frontend Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 2.3.3 · Hooks & Effects React in TypeScript · Frontend Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 2.3.4 · Forms, Routing & API React in TypeScript · Frontend Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 2.3.5 · State Management & Performance React in TypeScript · Frontend Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 2.4.1 · Next.js App Router Next.js & Advanced TypeScript · Frontend Engineering | div | 1 | 419×61 | BEHAVIOR VERIFIED | E4 |
| 2.4.2 · Server vs Client Components Next.js & Advanced TypeScript · Frontend Engineering | div | 1 | 419×61 | BEHAVIOR VERIFIED | E4 |
| 2.4.3 · Data Fetching, Caching & Actions Next.js & Advanced TypeScript · Frontend Engineering | div | 1 | 419×61 | BEHAVIOR VERIFIED | E4 |
| 2.4.4 · Advanced TypeScript Next.js & Advanced TypeScript · Frontend Engineering | div | 1 | 419×61 | BEHAVIOR VERIFIED | E4 |
| 3.1.1 · Node.js & Express Backend Engineering · Backend Engineering | div | 1 | 419×61 | BEHAVIOR VERIFIED | E8/E9 |
| 3.1.2 · REST API Design Backend Engineering · Backend Engineering | div | 1 | 419×61 | BEHAVIOR VERIFIED | E8/E9 |
| 3.1.3 · Architecture & Middleware Backend Engineering · Backend Engineering | div | 1 | 419×61 | BEHAVIOR VERIFIED | E8/E9 |
| 3.1.4 · Auth & Security Backend Engineering · Backend Engineering | div | 1 | 419×61 | BEHAVIOR VERIFIED | E8/E9 |
| 3.1.5 · Documentation & Ops Backend Engineering · Backend Engineering | div | 1 | 419×61 | BEHAVIOR VERIFIED | E8/E9 |
| 3.2.1 · Relational Modelling PostgreSQL & Relational Databases · Backend Engineering | div | 1 | 419×61 | BEHAVIOR VERIFIED | E8/E9 |
| 3.2.2 · SQL Fundamentals PostgreSQL & Relational Databases · Backend Engineering | div | 1 | 419×61 | BEHAVIOR VERIFIED | E8/E9 |
| 3.2.3 · Schema, Migrations & Prisma PostgreSQL & Relational Databases · Backend Engineering | div | 1 | 419×61 | BEHAVIOR VERIFIED | E8/E9 |
| 3.2.4 · Transactions, Indexing & Performance PostgreSQL & Relational Databases · Backend Engineering | div | 1 | 419×61 | BEHAVIOR VERIFIED | E8/E9 |
| 3.3.1 · MongoDB Fundamentals MongoDB & Document Databases · Backend Engineering | div | 1 | 419×61 | BEHAVIOR VERIFIED | E8/E9 |
| 3.3.2 · Mongoose & Modelling MongoDB & Document Databases · Backend Engineering | div | 1 | 419×61 | BEHAVIOR VERIFIED | E8/E9 |
| 3.3.3 · Indexing, Aggregation & Transactions MongoDB & Document Databases · Backend Engineering | div | 1 | 419×61 | BEHAVIOR VERIFIED | E8/E9 |
| 4.1.1 · Full-Stack Integration Advanced Full-Stack · Production Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 4.1.2 · Auth & User Management Advanced Full-Stack · Production Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 4.1.3 · Uploads, Email & Payments Advanced Full-Stack · Production Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 4.1.4 · Real-Time Features Advanced Full-Stack · Production Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 4.1.5 · Redis & Background Jobs Advanced Full-Stack · Production Engineering | div | 1 | 419×61 | BEHAVIOR VERIFIED | E8/E9 |
| 4.1.6 · Team Workflow Advanced Full-Stack · Production Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 4.2.1 · Testing Strategy Testing & Code Quality · Production Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 4.2.2 · Unit & Component Tests Testing & Code Quality · Production Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 4.2.3 · API & E2E Tests Testing & Code Quality · Production Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 4.2.4 · Debugging & Code Review Testing & Code Quality · Production Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 4.3.1 · DevOps Foundations DevOps for Developers · Production Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 4.3.2 · Linux & SSH DevOps for Developers · Production Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 4.3.3 · Docker & Compose DevOps for Developers · Production Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 4.3.4 · Nginx & Reverse Proxy DevOps for Developers · Production Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 4.3.5 · AWS Deployment DevOps for Developers · Production Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 4.3.6 · CI/CD & Monitoring DevOps for Developers · Production Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 4.3.7 · [Design Awareness] Conceptual HLD DevOps for Developers · Production Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 4.4.1 · Full-Stack Review Review & Consolidation · Production Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 4.4.2 · Transition Planning Review & Consolidation · Production Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 5.1.1 · Discovery & Planning Capstone Build & Demo Day · Capstone Build | div | 1 | 419×61 | BEHAVIOR VERIFIED | E4 |
| 5.1.2 · Architecture & Design Capstone Build & Demo Day · Capstone Build | div | 1 | 419×61 | BEHAVIOR VERIFIED | E4 |
| 5.1.3 · Implementation & Testing Capstone Build & Demo Day · Capstone Build | div | 1 | 419×61 | BEHAVIOR VERIFIED | E4 |
| 5.1.4 · Demo & Portfolio Capstone Build & Demo Day · Capstone Build | div | 1 | 419×61 | BEHAVIOR VERIFIED | E4 |
| 6.1.1 · LLD Foundations Low-Level Design (LLD) · System Design | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 6.1.2 · SOLID & Design Principles Low-Level Design (LLD) · System Design | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 6.1.3 · Design Patterns Low-Level Design (LLD) · System Design | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 6.1.4 · Machine Coding Low-Level Design (LLD) · System Design | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 6.2.1 · HLD Foundations High-Level Design (HLD) · System Design | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 6.2.2 · Core Distributed Components High-Level Design (HLD) · System Design | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 6.2.3 · Scalable Architecture High-Level Design (HLD) · System Design | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 7.1.1 · LLM Fundamentals GenAI Foundations · Generative AI Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 7.1.2 · Calling LLM APIs GenAI Foundations · Generative AI Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 7.1.3 · Prompt Engineering & Structured Output GenAI Foundations · Generative AI Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 7.2.1 · Embeddings & Retrieval RAG & Advanced Patterns · Generative AI Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 7.2.2 · RAG Pipeline RAG & Advanced Patterns · Generative AI Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 7.2.3 · AI Evaluation & Safety RAG & Advanced Patterns · Generative AI Engineering | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 8.1.1 · DSA Mock Rounds Interview Preparation · Interview Preparation | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 8.1.2 · LLD + HLD Mock Rounds Interview Preparation · Interview Preparation | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 8.1.3 · Behavioral Interviews Interview Preparation · Interview Preparation | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 8.1.4 · Portfolio & Applications Interview Preparation · Interview Preparation | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 9.1.1 · Complexity Analysis Problem-Solving Foundations · DSA (Parallel · Core) | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 9.1.2 · Problem-Solving Framework Problem-Solving Foundations · DSA (Parallel · Core) | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 9.1.3 · Basic Patterns Problem-Solving Foundations · DSA (Parallel · Core) | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 9.2.1 · Array Fundamentals Arrays, Strings & Hashing · DSA (Parallel · Core) | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 9.2.2 · Two Pointers & Sliding Window Arrays, Strings & Hashing · DSA (Parallel · Core) | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 9.2.3 · String Patterns Arrays, Strings & Hashing · DSA (Parallel · Core) | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 9.2.4 · Hashing (Set & Map) Arrays, Strings & Hashing · DSA (Parallel · Core) | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 9.3.1 · Recursion Recursion & Core Patterns · DSA (Parallel · Core) | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 9.3.2 · Backtracking Basics Recursion & Core Patterns · DSA (Parallel · Core) | div | 1 | 419×61 | BEHAVIOR VERIFIED | E8/E9 |
| 9.3.3 · Interview Patterns Recursion & Core Patterns · DSA (Parallel · Core) | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 9.4.1 · Sorting Algorithms Searching, Sorting & Binary Search · DSA (Parallel · Core) | div | 1 | 419×61 | BEHAVIOR VERIFIED | E2 |
| 9.4.2 · Binary Search Searching, Sorting & Binary Search · DSA (Parallel · Core) | div | 1 | 419×61 | BEHAVIOR VERIFIED | E2 |
| 9.4.3 · Practice Set Searching, Sorting & Binary Search · DSA (Parallel · Core) | div | 1 | 419×61 | BEHAVIOR VERIFIED | E2 |
| 9.5.1 · Linked Lists Linked Lists, Stacks & Queues · DSA (Parallel · Core) | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 9.5.2 · Stacks Linked Lists, Stacks & Queues · DSA (Parallel · Core) | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 9.5.3 · Queues Linked Lists, Stacks & Queues · DSA (Parallel · Core) | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 9.6.1 · Trees Trees, Heaps & Graphs · DSA (Parallel · Core) | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 9.6.2 · Binary Search Trees Trees, Heaps & Graphs · DSA (Parallel · Core) | div | 1 | 419×61 | BEHAVIOR VERIFIED | E2 |
| 9.6.3 · Heaps Trees, Heaps & Graphs · DSA (Parallel · Core) | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 9.6.4 · Graphs Trees, Heaps & Graphs · DSA (Parallel · Core) | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| 9.7.1 · Backtracking Backtracking, Greedy & DP · DSA (Parallel · Core) | div | 1 | 419×61 | BEHAVIOR VERIFIED | E8/E9 |
| 9.7.2 · Greedy Algorithms Backtracking, Greedy & DP · DSA (Parallel · Core) | div | 1 | 419×61 | BEHAVIOR VERIFIED | E8/E9 |
| 9.7.3 · Dynamic Programming Backtracking, Greedy & DP · DSA (Parallel · Core) | div | 1 | 419×61 | BEHAVIOR VERIFIED | E8/E9 |
| 9.7.4 · Interview Preparation Backtracking, Greedy & DP · DSA (Parallel · Core) | div | 1 | 419×61 | BEHAVIOR VERIFIED | E8/E9 |
| Study · Internet Fundamentals Dec 22, 2026 · 60 min | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| Study · HTML Document Structure Dec 22, 2026 · 45 min | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| Practice · DSA arrays Dec 22, 2026 · 45 min | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| Study · CSS Box Model Dec 23, 2026 · 45 min | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| Overload block A Dec 22, 2026 · 60 min | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| Overload block B Dec 22, 2026 · 60 min | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| Audit test session Dec 23, 2026 · 45 min | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| Study · missed topic Dec 21, 2026 · 45 min | div | 1 | 419×61 | PRESENCE VERIFIED | inventoried only |
| Audit note Created by audit probe. | div | 1 | 419×61 | BEHAVIOR VERIFIED | E2 |
| HTTP status codes 2xx ok, 4xx client, 5xx server. **Remember** 301 vs 302. | div | 1 | 419×61 | BEHAVIOR VERIFIED | E2 |
| Interview checklist Review closures, async, and the DOM before Friday. | div | 1 | 419×61 | BEHAVIOR VERIFIED | E4 |
| Close | button | 1 | 36×36 | BEHAVIOR VERIFIED | E1 |

#### `progress` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| LearnX | a | 1 | 207×63 | PRESENCE VERIFIED | inventoried only |
| Home | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Plan 1 | button | 1 | 207×44 | PRESENCE VERIFIED | inventoried only |
| Syllabus | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Notes | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Progress | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Search | button | 1 | 40×40 | BEHAVIOR VERIFIED | E2 |
| Notifications, 5 items | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| Profile and settings | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| How it works | button | 1 | 124×37 | PRESENCE VERIFIED | inventoried only |
| More actions for Study · Internet Fundamentals | button | 1 | 36×40 | PRESENCE VERIFIED | inventoried only |
| Monday: no focus time | button | 1 | 26×3 | BEHAVIOR VERIFIED | E4 |
| Tuesday: 55 min | button | 1 | 26×154 | BEHAVIOR VERIFIED | E4 |
| Wednesday: no focus time | button | 1 | 26×3 | BEHAVIOR VERIFIED | E4 |
| Thursday: no focus time | button | 1 | 26×3 | BEHAVIOR VERIFIED | E4 |
| Friday: no focus time | button | 1 | 26×3 | BEHAVIOR VERIFIED | E4 |
| Saturday: no focus time | button | 1 | 26×3 | BEHAVIOR VERIFIED | E4 |
| Sunday: no focus time | button | 1 | 26×3 | BEHAVIOR VERIFIED | E4 |
| Continue | button | 5 | 98×37 | BEHAVIOR VERIFIED | E8/E9 |

#### `progress-popover` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| LearnX | a | 1 | 207×63 | PRESENCE VERIFIED | inventoried only |
| Home | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Plan 1 | button | 1 | 207×44 | PRESENCE VERIFIED | inventoried only |
| Syllabus | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Notes | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Progress | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Search | button | 1 | 40×40 | BEHAVIOR VERIFIED | E2 |
| Notifications, 5 items | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| Profile and settings | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| How it works | button | 1 | 124×37 | PRESENCE VERIFIED | inventoried only |
| More actions for Study · Internet Fundamentals | button | 1 | 36×40 | PRESENCE VERIFIED | inventoried only |
| Monday: no focus time | button | 1 | 26×3 | BEHAVIOR VERIFIED | E4 |
| Tuesday: 55 min | button | 1 | 26×154 | BEHAVIOR VERIFIED | E4 |
| Wednesday: no focus time | button | 1 | 26×3 | BEHAVIOR VERIFIED | E4 |
| Thursday: no focus time | button | 1 | 26×3 | BEHAVIOR VERIFIED | E4 |
| Friday: no focus time | button | 1 | 26×3 | BEHAVIOR VERIFIED | E4 |
| Saturday: no focus time | button | 1 | 26×3 | BEHAVIOR VERIFIED | E4 |
| Sunday: no focus time | button | 1 | 26×3 | BEHAVIOR VERIFIED | E4 |
| Continue | button | 5 | 98×37 | BEHAVIOR VERIFIED | E8/E9 |
| Understood | button | 1 | 92×37 | PRESENCE VERIFIED | inventoried only |

#### `settings` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| LearnX | a | 1 | 207×63 | PRESENCE VERIFIED | inventoried only |
| Home | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Plan 1 | button | 1 | 207×44 | PRESENCE VERIFIED | inventoried only |
| Syllabus | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Notes | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Progress | button | 1 | 207×44 | BEHAVIOR VERIFIED | E8/E9 |
| Back to previous screen | button | 1 | 40×40 | BEHAVIOR VERIFIED | E8/E9 |
| Search | button | 1 | 40×40 | BEHAVIOR VERIFIED | E2 |
| Notifications, 5 items | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| Profile and settings | button | 1 | 40×40 | PRESENCE VERIFIED | inventoried only |
| Sign-in options | button | 1 | 910×46 | BEHAVIOR VERIFIED | E2 |
| Light theme | button | 1 | 34×34 | BEHAVIOR VERIFIED | E2 |
| Charcoal theme | button | 1 | 34×34 | BEHAVIOR VERIFIED | E2 |
| Export JSON backup | button | 1 | 450×40 | BEHAVIOR VERIFIED | E2 |
| Reset Learning Progress | button | 1 | 447×40 | BEHAVIOR VERIFIED | E2 |
| Reset All | button | 1 | 447×40 | BEHAVIOR VERIFIED | E2 |
| Give Us Feedback | button | 1 | 910×50 | BEHAVIOR VERIFIED | E1 |

#### `dialog-auth-learner` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| Close sign in | button | 1 | 32×32 | BEHAVIOR VERIFIED | E1 |
| Learner | button | 1 | 212×38 | PRESENCE VERIFIED | inventoried only |
| Admin | button | 1 | 212×38 | PRESENCE VERIFIED | inventoried only |
| Sign in with Google | button | 1 | 438×44 | PRESENCE VERIFIED | inventoried only |
| Sign in with Apple | button | 1 | 438×44 | PRESENCE VERIFIED | inventoried only |
| Sign in with GitHub | button | 1 | 438×44 | BEHAVIOR VERIFIED | E1 |

#### `dialog-auth-admin` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| Close sign in | button | 1 | 32×32 | BEHAVIOR VERIFIED | E1 |
| Learner | button | 1 | 212×38 | PRESENCE VERIFIED | inventoried only |
| Admin | button | 1 | 212×38 | PRESENCE VERIFIED | inventoried only |
| Admin email | input | 1 | 438×44 | PRESENCE VERIFIED | inventoried only |
| Admin password | input | 1 | 438×44 | PRESENCE VERIFIED | inventoried only |
| Continue as admin | button | 1 | 438×46 | PRESENCE VERIFIED | inventoried only |

#### `dialog-feedback` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| (unnamed) | button | 3 | 15×15 | PRESENCE VERIFIED | inventoried only |
| Message Required | textarea | 1 | 430×150 | PRESENCE VERIFIED | inventoried only |
| Contact email Optional | input | 1 | 430×44 | PRESENCE VERIFIED | inventoried only |
| Cancel | button | 1 | 66×44 | BEHAVIOR VERIFIED | E1 |
| Send feedback | button | 1 | 154×44 | BEHAVIOR VERIFIED | E1 |
| Close | button | 1 | 36×36 | BEHAVIOR VERIFIED | E1 |

#### `dialog-reset-progress` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| Keep my data | button | 1 | 104×44 | PRESENCE VERIFIED | inventoried only |
| Confirm progress reset | button | 1 | 171×44 | BEHAVIOR VERIFIED | E2 |

#### `dialog-reset-workspace` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| Keep my data | button | 1 | 104×44 | PRESENCE VERIFIED | inventoried only |
| Confirm workspace reset | button | 1 | 184×44 | BEHAVIOR VERIFIED | E2 |

#### `dialog-photo-preview` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| Close profile photo preview | button | 1 | 32×32 | BEHAVIOR VERIFIED | E4 |
| Delete | button | 1 | 67×38 | PRESENCE VERIFIED | inventoried only |

#### `dialog-import` (light)

| Element (visible label) | Tag | N | Size (px) | Status | Ev |
|---|---|---|---|---|---|
| Cancel | button | 1 | 68×44 | BEHAVIOR VERIFIED | E1 |
| Replace & import | button | 1 | 131×44 | BEHAVIOR VERIFIED | E2 |


---

## 6. Forms & inputs

| Form | Fields (measured) | Validation & behavior (executed) | Status |
|---|---|---|---|
| Sign up (launch) | Email, Password (+ eye toggle), provider buttons | Invalid email → "Enter a valid email address."; short password → "Use at least 6 characters."; eye toggles `type=text`; providers → honest not-configured toasts (`first-launch` flow) | PASS |
| Log in (launch) | Email, Password (+ eye) | Same validation family; submit → simulated auth (§14) | PASS / auth OUT OF SCOPE |
| Onboarding step 1–2 | Name, start/target dates, daily minutes, day pickers, track selectors, estimate card | Back/forward navigation preserves state; draft resume verified (`#onboardName` persisted, draft key written); estimate numbers match engine (`estimate` suite 26/26, `engine-data` 15 phases/137 topics/568 subtopics/905 h) | PASS |
| Add a study session | Title (required), topic picker, date (required), start time (required), duration range 15–240 step 15 | Attempt-without-title → inline error + toast; missing date/time → inline error; overlap/load conflict → `.dialog-conflict` alert with mandatory "save anyway" checkbox (composited contrast 6.47 PASS); save → toast "Study session added / Scheduled for …" (FX-006 on message math) | PASS (FX-006) |
| Note editor | Title (required), body, topic/subtopic pickers | Empty title → "Add a note title before saving." (validation flow ×2 themes); save → "Note saved."; persists across reload | PASS |
| Reschedule | Quick actions Tomorrow/Next available, custom date input, conflict override | Conflict block + disabled confirm until override; confirm → undo banner (8 s) | PASS |
| Feedback | Rating/message (per dialog) | Validation flow ×2 themes; submit → backend 404 → honest error + retry (frontend path PASS; backend §14) | OUT OF SCOPE (backend) / frontend PASS |
| Settings import | File input (JSON) | Export → file; import → confirm dialog → state replaced, home restored | PASS |
| Profile photo | File input (image) | Upload → avatar renders; preview dialog → Delete → confirm → removed | PASS |
| Filters/selects (syllabus track/status, notes track/topic/date/type/sort, native + popover styles) | 5 note filters, syllabus toolbar selects | All filter changes re-render lists (track filter, status filter 17→1 verified); active-filter chips with clear-all | PASS |

All inputs have associated labels or `aria-label` (0 unlabeled in sweep). Required fields use `.required-mark` (contrast issue FX-003 in light). Date/time inputs are native (`type=date/time`) with visible calendar/clock affordances.

---

## 7. Microcopy & content inventory (application-authored text, verbatim)

Rules: actual text recorded as rendered, with location; no rewrites suggested; **user content excluded** (seeded names/notes are test data). Persistent shell chrome is recorded once; per-screen text follows. Curriculum topic titles rendered in search results are application data (`curriculum.json`) — their display format is captured verbatim under `dialog-search`. Validation/toast/state messages captured at runtime are listed last.

###7.1 Persistent application shell (identical on all in-app screens)

```
LearnX
Home
Plan
Syllabus
Notes
Progress
Saved locally
```

Top bar: page title (Home / Plan / Syllabus / Notes / Progress / Topic Hub / Profile) + icon buttons: "Search", "Notifications (N)", "Profile". Sidebar plan badge shows pending-count numeral.

###7.2 Screen-by-screen application-authored text (verbatim; user content excluded)


**`launch-welcome`**

```text
Learn software engineering from zero. Become job-ready.
Sign up
Log in
```

**`launch-signup`**

```text
Back
LearnX
Create account
Email
Password
Create account
OR
```

**`launch-step1`**

```text
STEP 1 OF 2
Your profile
Add photo
Name
Back
Continue
GitHub sign-in is not configured — an OAuth App client ID, secret and callback URL are required.
Apple sign-in is not configured — an Apple Services ID, key and redirect URI are required.
Google sign-in is not configured — an OAuth client ID and redirect URI are required.
```

**`launch-step2`**

```text
STEP 2 OF 2
Study schedule
Study days
Sun
Mon
Tue
Wed
Thu
Fri
Sat
Full-Stack Development
39 weeks
Include extensions
Start date
Target date
Estimated completion
Nov 9, 2027
Back
Continue
```

**`launch-login`**

```text
Back
LearnX
Welcome back
Email
Password
Log in
OR
```

**`launch-complete`**

```text
Your plan is ready.
Start learning
```

**`home-after-onboarding`**

```text
Tuesday, Dec 22
Hi, Ada
Add
Main Track
Syllabus
Full-Stack Development
0 / 69 topics
TODAY’S TOPICS
Manage
Internet Fundamentals
Complexity Analysis
Continue: Internet Fundamentals
Activity
Today’s sessions
0 / 4
This week’s sessions
0 / 16
Focus session
45:00
Start focus
Reset
Your first-week plan is ready
20 sessions confirmed. You can adjust them any time.
Your first-week plan is ready
20 sessions confirmed. You can adjust them any time.
```

**`home`**

```text
1
Syllabus
Notes
Progress
Saved locally
Home
Tuesday, Dec 22
Hi, Ada
Add
Main Track
Syllabus
Full-Stack Development
1 / 69 topics
TODAY’S TOPICS
Manage
Addressing & DNS
Internet Fundamentals
Continue: Addressing & DNS
1 session is behind schedule
Review and reschedule missed sessions.
Review
Activity
Today’s sessions
1 / 5
This week’s sessions
1 / 7
Focus session
45:00
Start focus
Reset
```

**`notifications-popover`**

```text
1
Syllabus
Notes
Progress
Saved locally
Home
Tuesday, Dec 22
Hi, Ada
Add
Main Track
Syllabus
Full-Stack Development
1 / 69 topics
TODAY’S TOPICS
Manage
Addressing & DNS
Internet Fundamentals
Continue: Addressing & DNS
1 session is behind schedule
Review and reschedule missed sessions.
Review
Activity
Today’s sessions
1 / 5
This week’s sessions
1 / 7
Focus session
45:00
Start focus
Reset
Notifications
5
1 overdue session
Review your plan to catch up.
Study · HTML Document Structure
Tue, Dec 22 · 11:00 · 45 min
Practice · DSA arrays
Tue, Dec 22 · 15:00 · 45 min
Overload block A
Tue, Dec 22 · 16:00 · 60 min
Open plan
```

**`dialog-manage-tracks`**

```text
1
Syllabus
Notes
Progress
Saved locally
Home
Tuesday, Dec 22
Hi, Ada
Add
Main Track
Syllabus
Full-Stack Development
1 / 69 topics
TODAY’S TOPICS
Manage
Addressing & DNS
Internet Fundamentals
Continue: Addressing & DNS
1 session is behind schedule
Review and reschedule missed sessions.
Review
Activity
Today’s sessions
1 / 5
This week’s sessions
1 / 7
Focus session
45:00
Start focus
Reset
Side Tracks
Choose which Side Tracks show their sessions on Home. Learning data, curriculum, and scheduling are never changed from here.
Data Structures & Algorithms
Generative AI
System Design
Career & Engineering Practice
Close
Close
```

**`dialog-add-session`**

```text
1
Syllabus
Notes
Progress
Saved locally
Home
Tuesday, Dec 22
Hi, Ada
Add
Main Track
Syllabus
Full-Stack Development
1 / 69 topics
TODAY’S TOPICS
Manage
Addressing & DNS
Internet Fundamentals
Continue: Addressing & DNS
1 session is behind schedule
Review and reschedule missed sessions.
Review
Activity
Today’s sessions
1 / 5
This week’s sessions
1 / 7
Focus session
45:00
Start focus
Reset
Add a study session
Choose a topic, date, start time, and duration.
Session title
REQUIRED
Connect a topic
Independent study
Date
REQUIRED
Start time
REQUIRED
Duration
45 min
Cancel
Add to plan
Close
```

**`plan-week`**

```text
1
Syllabus
Notes
Progress
Saved locally
Plan
Weekly
Monthly
Dec 21 – Dec 27
Auto-plan
Mon
21
Tue
22
Wed
23
Thu
24
Fri
25
Sat
26
Sun
27
Today
Dec 22
4 topics · 210 min planned
30 min over your daily availability
210 min planned across 4 sessions; your limit is 180 min. Preview moving overflow to the next available days.
Rebalance
MAIN TRACK
Internet Fundamentals
1 hr
Daily load 270 min exceeds your 180 min availability.
SUBTOPICS
0/4 complete
Addressing & DNS
45 min
Daily load 210 min exceeds your 180 min availability.
SUBTOPICS
0/4 complete
Overload block A
1 hr
Daily load 210 min exceeds your 180 min availability.
Overload block B
1 hr
Daily load 210 min exceeds your 180 min availability.
SIDE TRACKS
Data Structures & Algorithms
1 session
Practice · DSA arrays
45 min
Daily load 210 min exceeds your 180 min availability.
Study session added
Scheduled for Dec 23.
Add a session title before saving.
```

**`plan-month`**

```text
1
Syllabus
Notes
Progress
Saved locally
Plan
Weekly
Monthly
Dec 2026
Auto-plan
MON
TUE
WED
THU
FRI
SAT
SUN
30
1
2
3
4
5
6
7
8
9
10
11
12
13
14
15
16
17
18
19
20
21
22
23
24
25
26
27
28
29
30
31
1
2
3
Today
Dec 22
4 topics · 210 min planned
30 min over your daily availability
210 min planned across 4 sessions; your limit is 180 min. Preview moving overflow to the next available days.
Rebalance
MAIN TRACK
Internet Fundamentals
1 hr
Daily load 270 min exceeds your 180 min availability.
SUBTOPICS
0/4 complete
Addressing & DNS
45 min
Daily load 210 min exceeds your 180 min availability.
SUBTOPICS
0/4 complete
Overload block A
1 hr
Daily load 210 min exceeds your 180 min availability.
Overload block B
1 hr
Daily load 210 min exceeds your 180 min availability.
SIDE TRACKS
Data Structures & Algorithms
1 session
Practice · DSA arrays
45 min
Daily load 210 min exceeds your 180 min availability.
Study session added
Scheduled for Dec 23.
Add a session title before saving.
```

**`dialog-auto-plan`**

```text
1
Syllabus
Notes
Progress
Saved locally
Plan
Weekly
Monthly
Dec 21 – Dec 27
Auto-plan
Mon
21
Tue
22
Wed
23
Thu
24
Fri
25
Sat
26
Sun
27
Today
Dec 22
4 topics · 210 min planned
30 min over your daily availability
210 min planned across 4 sessions; your limit is 180 min. Preview moving overflow to the next available days.
Rebalance
MAIN TRACK
Internet Fundamentals
1 hr
Daily load 270 min exceeds your 180 min availability.
SUBTOPICS
0/4 complete
Addressing & DNS
45 min
Daily load 210 min exceeds your 180 min availability.
SUBTOPICS
0/4 complete
Overload block A
1 hr
Daily load 210 min exceeds your 180 min availability.
Overload block B
1 hr
Daily load 210 min exceeds your 180 min availability.
SIDE TRACKS
Data Structures & Algorithms
1 session
Practice · DSA arrays
45 min
Daily load 210 min exceeds your 180 min availability.
Study session added
Scheduled for Dec 23.
Add a session title before saving.
AUTO-PLAN PREVIEW
Review before adding
7 proposed study sessions. Nothing has been saved yet.
Wed
Dec 23
Browser Rendering
Full-Stack Development · 15:00 · 90 min
Thu
Dec 24
Environment Setup
Full-Stack Development · 09:00 · 90 min
Thu
Dec 24
Complexity Analysis
Data Structures & Algorithms · 10:45 · 36 min
Thu
Dec 24
LLM Fundamentals
Generative AI · 11:36 · 30 min
Fri
Dec 25
Terminal & Shell
Full-Stack Development · 09:00 · 90 min
Fri
Dec 25
Problem-Solving Framework
Data Structures & Algorithms · 10:45 · 36 min
Fri
Dec 25
Calling LLM APIs
Generative AI · 11:36 · 30 min
Completed sessions and existing sessions are preserved. Confirming only adds these new blocks.
Cancel
Confirm and add 7
Close
```

**`session-mini-menu`**

```text
1
Syllabus
Notes
Progress
Saved locally
Plan
Weekly
Monthly
Dec 21 – Dec 27
Auto-plan
Mon
21
Tue
22
Wed
23
Thu
24
Fri
25
Sat
26
Sun
27
Monday
Dec 21
1 topic · 45 min planned
MAIN TRACK
Study · missed topic
45 min
Study session added
Scheduled for Dec 23.
Mark in progress
Mark completed
Move to tomorrow…
Move to next available day…
Choose custom date…
Remove
```

**`dialog-reschedule`**

```text
1
Syllabus
Notes
Progress
Saved locally
Plan
Weekly
Monthly
Dec 21 – Dec 27
Auto-plan
Mon
21
Tue
22
Wed
23
Thu
24
Fri
25
Sat
26
Sun
27
Monday
Dec 21
1 topic · 45 min planned
MAIN TRACK
Study · missed topic
45 min
RESCHEDULE PREVIEW
Review the new date
“Study · missed topic” will move from Mon, Dec 21.
Tomorrow
Next available
Custom date
New schedule
Wednesday, Dec 23
09:30 · 45 min
This time overlaps another session.
I understand; save this conflict.
Cancel
Confirm reschedule
Close
```

**`dialog-rebalance`**

```text
1
Syllabus
Notes
Progress
Saved locally
Plan
Weekly
Monthly
Dec 21 – Dec 27
Auto-plan
Mon
21
Tue
22
Wed
23
Thu
24
Fri
25
Sat
26
Sun
27
Today
Dec 22
4 topics · 210 min planned
30 min over your daily availability
210 min planned across 4 sessions; your limit is 180 min. Preview moving overflow to the next available days.
Rebalance
MAIN TRACK
Internet Fundamentals
1 hr
Daily load 270 min exceeds your 180 min availability.
SUBTOPICS
0/4 complete
Addressing & DNS
45 min
Daily load 210 min exceeds your 180 min availability.
SUBTOPICS
0/4 complete
Overload block A
1 hr
Daily load 210 min exceeds your 180 min availability.
Overload block B
1 hr
Daily load 210 min exceeds your 180 min availability.
SIDE TRACKS
Data Structures & Algorithms
1 session
Practice · DSA arrays
45 min
Daily load 210 min exceeds your 180 min availability.
Session removed undone
Session removed · Undo is available for 8 seconds
REBALANCE PREVIEW
Review the day’s workload
Tuesday, Dec 22 has 210 min planned against 180 min available. Nothing moves until you confirm.
Wed
Dec 23
Overload block B
Dec 22 → Dec 23 · 09:00 · 60 min
Moved sessions are marked as rescheduled. Completed sessions and other days stay untouched. Undo is available for 8 seconds after confirming.
Cancel
Confirm rebalance (1)
Close
```

**`syllabus`**

```text
1
Syllabus
Notes
Progress
Saved locally
Syllabus
Track
All active tracks
Status
All topics
Extensions
01
Foundations
Weeks 1–5 · 3 modules · 84 hours
1/17
02
Frontend Engineering
Weeks 6–13 · 4 modules · 131 hours
0/17
03
Backend Engineering
Weeks 14–19 · 3 modules · 101 hours
0/12
04
Production Engineering
Weeks 20–26 · 4 modules · 106 hours
0/19
05
Capstone Build
Weeks 27–30 · 1 modules · 45 hours
0/4
06
System Design
Weeks 31–34 · 2 modules · 40 hours
0/7
07
Generative AI Engineering
Weeks 35–37 · 2 modules · 35 hours
0/6
08
Interview Preparation
Weeks 38–39 · 1 modules · 25 hours
0/4
09
DSA (Parallel · Core)
Weeks 5–39 · 7 modules · 148 hours
0/24
Session removed undone
Session removed · Undo is available for 8 seconds
```

**`syllabus-expanded`**

```text
1
Syllabus
Notes
Progress
Saved locally
Syllabus
Track
All active tracks
Status
All topics
Extensions
01
Foundations
Weeks 1–5 · 3 modules · 84 hours
1/17
MODULE 1.1 · MAIN TRACK
How the Web Works
15h
1.1.1
Internet Fundamentals
5h
1.1.2
Addressing & DNS
Review
4h
1.1.3
Protocols & Delivery
4h
1.1.4
Browser Rendering
2h
BUILD
Document the URL-to-rendered-page journey for a real website
MODULE 1.2 · MAIN TRACK
Developer Environment & Git
15h
1.2.1
Environment Setup
3h
1.2.2
Terminal & Shell
4h
1.2.3
Git Fundamentals
5h
1.2.4
GitHub & Collaboration
3h
BUILD
Public GitHub repo — README + feature branch + merged PR
MODULE 1.3 · MAIN TRACK
JavaScript Essentials
54h
1.3.1
Variables, Data Types & Coercion
5h
1.3.2
Operators, Conditions & Loops
4h
1.3.3
Functions & Closures
7h
1.3.4
Arrays & Methods
7h
1.3.5
Strings, Numbers & Built-ins
4h
1.3.6
Objects & OOP
9h
1.3.7
Async JavaScript & Error Handling
10h
1.3.8
TypeScript Basics
5h
1.3.9
ES Modules & Code Organisation
3h
BUILD
JavaScript app — structured data + external API
02
Frontend Engineering
Weeks 6–13 · 4 modules · 131 hours
0/17
03
Backend Engineering
Weeks 14–19 · 3 modules · 101 hours
0/12
04
Production Engineering
Weeks 20–26 · 4 modules · 106 hours
0/19
05
Capstone Build
Weeks 27–30 · 1 modules · 45 hours
0/4
06
System Design
Weeks 31–34 · 2 modules · 40 hours
0/7
07
Generative AI Engineering
Weeks 35–37 · 2 modules · 35 hours
0/6
08
Interview Preparation
Weeks 38–39 · 1 modules · 25 hours
0/4
09
DSA (Parallel · Core)
Weeks 5–39 · 7 modules · 148 hours
0/24
Session removed undone
```

**`hub-overview`**

```text
1
Syllabus
Notes
Progress
Saved locally
Topic Hub
Back
Internet Fundamentals
1.1.1  5 hr
Overview
Resources
3
Notes
1
Subtopics
Completed
Internet vs World Wide Web
Not started
Mark review
Clients, servers, routers, ISPs, data centres
Not started
Mark review
Public vs private networks, ports, bandwidth, latency, packet loss
Not started
Mark review
Static vs dynamic websites; frontend vs backend responsibilities
Not started
Mark review
Continue learning
Reopen topic
Mark for review
Self-assessment
Understood
Needs review
```

**`hub-resources`**

```text
1
Syllabus
Notes
Progress
Saved locally
Topic Hub
Back
Internet Fundamentals
1.1.1  5 hr
Overview
Resources
3
Notes
1
Resources
3 saved
Videos
PDFs & Links
Title
YouTube URL
Optional subtopic
Whole topic
Add video
How The Web Works - The Big Picture
Academind · Curated demo
Play
Open
HTML Tutorial for Beginners: HTML Crash Course
Programming with Mosh · Curated demo
Play
Open
How does the internet work? (Full Course)
freeCodeCamp.org · Curated demo
Play
Open
```

**`hub-notes`**

```text
1
Syllabus
Notes
Progress
Saved locally
Topic Hub
Back
Internet Fundamentals
1.1.1  5 hr
Overview
Resources
3
Notes
1
Topic notes
Whole topic
New note
HTTP status codes
2xx ok, 4xx client, 5xx server. **Remember** 301 vs 302.
Topic note · Updated Dec 22, 2026, 1:30 PM
```

**`notes-all`**

```text
1
Syllabus
Notes
Progress
Saved locally
Notes
All notes (2)
By topic
New note
Track
All tracks
Personal only
Full-Stack Development
Data Structures & Algorithms
Generative AI
System Design
Career & Engineering Practice
Topic
All topics
Personal notes
1.1.1 · Internet Fundamentals
1.1.2 · Addressing & DNS
1.1.3 · Protocols & Delivery
1.1.4 · Browser Rendering
1.2.1 · Environment Setup
1.2.2 · Terminal & Shell
1.2.3 · Git Fundamentals
1.2.4 · GitHub & Collaboration
1.3.1 · Variables, Data Types & Coercion
1.3.2 · Operators, Conditions & Loops
1.3.3 · Functions & Closures
1.3.4 · Arrays & Methods
1.3.5 · Strings, Numbers & Built-ins
1.3.6 · Objects & OOP
1.3.7 · Async JavaScript & Error Handling
1.3.8 · TypeScript Basics
1.3.9 · ES Modules & Code Organisation
2.1.1 · Semantic HTML & Forms
2.1.2 · CSS Core
2.1.3 · Layout Mastery
2.1.4 · Responsive & Accessibility
2.2.1 · DOM Manipulation
2.2.2 · Events & Forms
2.2.3 · Browser APIs & Storage
2.2.4 · Fetch, CORS & Performance
2.3.1 · React Foundations
2.3.2 · State & Re-rendering
2.3.3 · Hooks & Effects
2.3.4 · Forms, Routing & API
2.3.5 · State Management & Performance
2.4.1 · Next.js App Router
2.4.2 · Server vs Client Components
2.4.3 · Data Fetching, Caching & Actions
2.4.4 · Advanced TypeScript
3.1.1 · Node.js & Express
3.1.2 · REST API Design
3.1.3 · Architecture & Middleware
3.1.4 · Auth & Security
3.1.5 · Documentation & Ops
3.2.1 · Relational Modelling
3.2.2 · SQL Fundamentals
3.2.3 · Schema, Migrations & Prisma
3.2.4 · Transactions, Indexing & Performance
3.3.1 · MongoDB Fundamentals
3.3.2 · Mongoose & Modelling
3.3.3 · Indexing, Aggregation & Transactions
4.1.1 · Full-Stack Integration
4.1.2 · Auth & User Management
4.1.3 · Uploads, Email & Payments
4.1.4 · Real-Time Features
4.1.5 · Redis & Background Jobs
4.1.6 · Team Workflow
4.2.1 · Testing Strategy
4.2.2 · Unit & Component Tests
4.2.3 · API & E2E Tests
4.2.4 · Debugging & Code Review
4.3.1 · DevOps Foundations
4.3.2 · Linux & SSH
4.3.3 · Docker & Compose
4.3.4 · Nginx & Reverse Proxy
4.3.5 · AWS Deployment
4.3.6 · CI/CD & Monitoring
4.3.7 · [Design Awareness] Conceptual HLD
4.4.1 · Full-Stack Review
4.4.2 · Transition Planning
5.1.1 · Discovery & Planning
5.1.2 · Architecture & Design
5.1.3 · Implementation & Testing
5.1.4 · Demo & Portfolio
6.1.1 · LLD Foundations
6.1.2 · SOLID & Design Principles
6.1.3 · Design Patterns
6.1.4 · Machine Coding
6.2.1 · HLD Foundations
6.2.2 · Core Distributed Components
6.2.3 · Scalable Architecture
7.1.1 · LLM Fundamentals
7.1.2 · Calling LLM APIs
7.1.3 · Prompt Engineering & Structured Output
7.2.1 · Embeddings & Retrieval
7.2.2 · RAG Pipeline
7.2.3 · AI Evaluation & Safety
8.1.1 · DSA Mock Rounds
8.1.2 · LLD + HLD Mock Rounds
8.1.3 · Behavioral Interviews
8.1.4 · Portfolio & Applications
9.1.1 · Complexity Analysis
9.1.2 · Problem-Solving Framework
9.1.3 · Basic Patterns
9.2.1 · Array Fundamentals
9.2.2 · Two Pointers & Sliding Window
9.2.3 · String Patterns
9.2.4 · Hashing (Set & Map)
9.3.1 · Recursion
9.3.2 · Backtracking Basics
9.3.3 · Interview Patterns
9.4.1 · Sorting Algorithms
9.4.2 · Binary Search
9.4.3 · Practice Set
9.5.1 · Linked Lists
9.5.2 · Stacks
9.5.3 · Queues
9.6.1 · Trees
9.6.2 · Binary Search Trees
9.6.3 · Heaps
9.6.4 · Graphs
9.7.1 · Backtracking
9.7.2 · Greedy Algorithms
9.7.3 · Dynamic Programming
9.7.4 · Interview Preparation
10.1.1 · Real Users & Feedback
10.1.2 · Production Observability
10.1.3 · Scaling Feature
10.1.4 · Documentation & Demo
10.1.5 · Polish
11.1.1 · GraphQL
11.1.2 · Advanced TypeScript
11.1.3 · Browser Performance
11.1.4 · PWA & Accessibility Testing
12.1.1 · Advanced Patterns
12.1.2 · DP Deep Dive
12.1.3 · Problem Practice
12.1.4 · Contests & Mocks
13.1.1 · Finding Your Project
13.1.2 · Understanding the Codebase
13.1.3 · First Pull Request
13.1.4 · Review Cycle
13.1.5 · Second Contribution
14.1.1 · Blog Writing
14.1.2 · LinkedIn Presence
14.1.3 · GitHub Profile
14.1.4 · Community Participation
15.1.1 · Resume Optimisation
15.1.2 · Networking & Cold Outreach
15.1.3 · Applications
15.1.4 · Final Mock Interviews
15.1.5 · Salary Negotiation
Created
Any time
Last 7 days
Last 30 days
Type
All types
Topic-linked
Personal
Sort
Recently updated
Recently created
TOPIC NOTE
HTTP status codes
2xx ok, 4xx client, 5xx server. **Remember** 301 vs 302.
Full-Stack Development · 1.1.1 · Internet Fundamentals
Dec 22
PERSONAL NOTE
Interview checklist
Review closures, async, and the DOM before Friday.
Personal note
Dec 21
```

**`notes-filters`**

```text
1
Syllabus
Notes
Progress
Saved locally
Notes
All notes (2)
By topic
New note
Track
All tracks
Personal only
Full-Stack Development
Data Structures & Algorithms
Generative AI
System Design
Career & Engineering Practice
Topic
All topics
Personal notes
1.1.1 · Internet Fundamentals
1.1.2 · Addressing & DNS
1.1.3 · Protocols & Delivery
1.1.4 · Browser Rendering
1.2.1 · Environment Setup
1.2.2 · Terminal & Shell
1.2.3 · Git Fundamentals
1.2.4 · GitHub & Collaboration
1.3.1 · Variables, Data Types & Coercion
1.3.2 · Operators, Conditions & Loops
1.3.3 · Functions & Closures
1.3.4 · Arrays & Methods
1.3.5 · Strings, Numbers & Built-ins
1.3.6 · Objects & OOP
1.3.7 · Async JavaScript & Error Handling
1.3.8 · TypeScript Basics
1.3.9 · ES Modules & Code Organisation
2.1.1 · Semantic HTML & Forms
2.1.2 · CSS Core
2.1.3 · Layout Mastery
2.1.4 · Responsive & Accessibility
2.2.1 · DOM Manipulation
2.2.2 · Events & Forms
2.2.3 · Browser APIs & Storage
2.2.4 · Fetch, CORS & Performance
2.3.1 · React Foundations
2.3.2 · State & Re-rendering
2.3.3 · Hooks & Effects
2.3.4 · Forms, Routing & API
2.3.5 · State Management & Performance
2.4.1 · Next.js App Router
2.4.2 · Server vs Client Components
2.4.3 · Data Fetching, Caching & Actions
2.4.4 · Advanced TypeScript
3.1.1 · Node.js & Express
3.1.2 · REST API Design
3.1.3 · Architecture & Middleware
3.1.4 · Auth & Security
3.1.5 · Documentation & Ops
3.2.1 · Relational Modelling
3.2.2 · SQL Fundamentals
3.2.3 · Schema, Migrations & Prisma
3.2.4 · Transactions, Indexing & Performance
3.3.1 · MongoDB Fundamentals
3.3.2 · Mongoose & Modelling
3.3.3 · Indexing, Aggregation & Transactions
4.1.1 · Full-Stack Integration
4.1.2 · Auth & User Management
4.1.3 · Uploads, Email & Payments
4.1.4 · Real-Time Features
4.1.5 · Redis & Background Jobs
4.1.6 · Team Workflow
4.2.1 · Testing Strategy
4.2.2 · Unit & Component Tests
4.2.3 · API & E2E Tests
4.2.4 · Debugging & Code Review
4.3.1 · DevOps Foundations
4.3.2 · Linux & SSH
4.3.3 · Docker & Compose
4.3.4 · Nginx & Reverse Proxy
4.3.5 · AWS Deployment
4.3.6 · CI/CD & Monitoring
4.3.7 · [Design Awareness] Conceptual HLD
4.4.1 · Full-Stack Review
4.4.2 · Transition Planning
5.1.1 · Discovery & Planning
5.1.2 · Architecture & Design
5.1.3 · Implementation & Testing
5.1.4 · Demo & Portfolio
6.1.1 · LLD Foundations
6.1.2 · SOLID & Design Principles
6.1.3 · Design Patterns
6.1.4 · Machine Coding
6.2.1 · HLD Foundations
6.2.2 · Core Distributed Components
6.2.3 · Scalable Architecture
7.1.1 · LLM Fundamentals
7.1.2 · Calling LLM APIs
7.1.3 · Prompt Engineering & Structured Output
7.2.1 · Embeddings & Retrieval
7.2.2 · RAG Pipeline
7.2.3 · AI Evaluation & Safety
8.1.1 · DSA Mock Rounds
8.1.2 · LLD + HLD Mock Rounds
8.1.3 · Behavioral Interviews
8.1.4 · Portfolio & Applications
9.1.1 · Complexity Analysis
9.1.2 · Problem-Solving Framework
9.1.3 · Basic Patterns
9.2.1 · Array Fundamentals
9.2.2 · Two Pointers & Sliding Window
9.2.3 · String Patterns
9.2.4 · Hashing (Set & Map)
9.3.1 · Recursion
9.3.2 · Backtracking Basics
9.3.3 · Interview Patterns
9.4.1 · Sorting Algorithms
9.4.2 · Binary Search
9.4.3 · Practice Set
9.5.1 · Linked Lists
9.5.2 · Stacks
9.5.3 · Queues
9.6.1 · Trees
9.6.2 · Binary Search Trees
9.6.3 · Heaps
9.6.4 · Graphs
9.7.1 · Backtracking
9.7.2 · Greedy Algorithms
9.7.3 · Dynamic Programming
9.7.4 · Interview Preparation
10.1.1 · Real Users & Feedback
10.1.2 · Production Observability
10.1.3 · Scaling Feature
10.1.4 · Documentation & Demo
10.1.5 · Polish
11.1.1 · GraphQL
11.1.2 · Advanced TypeScript
11.1.3 · Browser Performance
11.1.4 · PWA & Accessibility Testing
12.1.1 · Advanced Patterns
12.1.2 · DP Deep Dive
12.1.3 · Problem Practice
12.1.4 · Contests & Mocks
13.1.1 · Finding Your Project
13.1.2 · Understanding the Codebase
13.1.3 · First Pull Request
13.1.4 · Review Cycle
13.1.5 · Second Contribution
14.1.1 · Blog Writing
14.1.2 · LinkedIn Presence
14.1.3 · GitHub Profile
14.1.4 · Community Participation
15.1.1 · Resume Optimisation
15.1.2 · Networking & Cold Outreach
15.1.3 · Applications
15.1.4 · Final Mock Interviews
15.1.5 · Salary Negotiation
Created
Any time
Last 7 days
Last 30 days
Type
All types
Topic-linked
Personal
Sort
Recently updated
Recently created
TOPIC NOTE
HTTP status codes
2xx ok, 4xx client, 5xx server. **Remember** 301 vs 302.
Full-Stack Development · 1.1.1 · Internet Fundamentals
Dec 22
PERSONAL NOTE
Interview checklist
Review closures, async, and the DOM before Friday.
Personal note
Dec 21
```

**`notes-browse`**

```text
1
Syllabus
Notes
Progress
Saved locally
Notes
All notes (2)
By topic
New note
Main Track
Full-Stack Development
1 topics with notes
```

**`dialog-note`**

```text
1
Syllabus
Notes
Progress
Saved locally
Notes
All notes (2)
By topic
New note
Track
All tracks
Personal only
Full-Stack Development
Data Structures & Algorithms
Generative AI
System Design
Career & Engineering Practice
Topic
All topics
Personal notes
1.1.1 · Internet Fundamentals
1.1.2 · Addressing & DNS
1.1.3 · Protocols & Delivery
1.1.4 · Browser Rendering
1.2.1 · Environment Setup
1.2.2 · Terminal & Shell
1.2.3 · Git Fundamentals
1.2.4 · GitHub & Collaboration
1.3.1 · Variables, Data Types & Coercion
1.3.2 · Operators, Conditions & Loops
1.3.3 · Functions & Closures
1.3.4 · Arrays & Methods
1.3.5 · Strings, Numbers & Built-ins
1.3.6 · Objects & OOP
1.3.7 · Async JavaScript & Error Handling
1.3.8 · TypeScript Basics
1.3.9 · ES Modules & Code Organisation
2.1.1 · Semantic HTML & Forms
2.1.2 · CSS Core
2.1.3 · Layout Mastery
2.1.4 · Responsive & Accessibility
2.2.1 · DOM Manipulation
2.2.2 · Events & Forms
2.2.3 · Browser APIs & Storage
2.2.4 · Fetch, CORS & Performance
2.3.1 · React Foundations
2.3.2 · State & Re-rendering
2.3.3 · Hooks & Effects
2.3.4 · Forms, Routing & API
2.3.5 · State Management & Performance
2.4.1 · Next.js App Router
2.4.2 · Server vs Client Components
2.4.3 · Data Fetching, Caching & Actions
2.4.4 · Advanced TypeScript
3.1.1 · Node.js & Express
3.1.2 · REST API Design
3.1.3 · Architecture & Middleware
3.1.4 · Auth & Security
3.1.5 · Documentation & Ops
3.2.1 · Relational Modelling
3.2.2 · SQL Fundamentals
3.2.3 · Schema, Migrations & Prisma
3.2.4 · Transactions, Indexing & Performance
3.3.1 · MongoDB Fundamentals
3.3.2 · Mongoose & Modelling
3.3.3 · Indexing, Aggregation & Transactions
4.1.1 · Full-Stack Integration
4.1.2 · Auth & User Management
4.1.3 · Uploads, Email & Payments
4.1.4 · Real-Time Features
4.1.5 · Redis & Background Jobs
4.1.6 · Team Workflow
4.2.1 · Testing Strategy
4.2.2 · Unit & Component Tests
4.2.3 · API & E2E Tests
4.2.4 · Debugging & Code Review
4.3.1 · DevOps Foundations
4.3.2 · Linux & SSH
4.3.3 · Docker & Compose
4.3.4 · Nginx & Reverse Proxy
4.3.5 · AWS Deployment
4.3.6 · CI/CD & Monitoring
4.3.7 · [Design Awareness] Conceptual HLD
4.4.1 · Full-Stack Review
4.4.2 · Transition Planning
5.1.1 · Discovery & Planning
5.1.2 · Architecture & Design
5.1.3 · Implementation & Testing
5.1.4 · Demo & Portfolio
6.1.1 · LLD Foundations
6.1.2 · SOLID & Design Principles
6.1.3 · Design Patterns
6.1.4 · Machine Coding
6.2.1 · HLD Foundations
6.2.2 · Core Distributed Components
6.2.3 · Scalable Architecture
7.1.1 · LLM Fundamentals
7.1.2 · Calling LLM APIs
7.1.3 · Prompt Engineering & Structured Output
7.2.1 · Embeddings & Retrieval
7.2.2 · RAG Pipeline
7.2.3 · AI Evaluation & Safety
8.1.1 · DSA Mock Rounds
8.1.2 · LLD + HLD Mock Rounds
8.1.3 · Behavioral Interviews
8.1.4 · Portfolio & Applications
9.1.1 · Complexity Analysis
9.1.2 · Problem-Solving Framework
9.1.3 · Basic Patterns
9.2.1 · Array Fundamentals
9.2.2 · Two Pointers & Sliding Window
9.2.3 · String Patterns
9.2.4 · Hashing (Set & Map)
9.3.1 · Recursion
9.3.2 · Backtracking Basics
9.3.3 · Interview Patterns
9.4.1 · Sorting Algorithms
9.4.2 · Binary Search
9.4.3 · Practice Set
9.5.1 · Linked Lists
9.5.2 · Stacks
9.5.3 · Queues
9.6.1 · Trees
9.6.2 · Binary Search Trees
9.6.3 · Heaps
9.6.4 · Graphs
9.7.1 · Backtracking
9.7.2 · Greedy Algorithms
9.7.3 · Dynamic Programming
9.7.4 · Interview Preparation
10.1.1 · Real Users & Feedback
10.1.2 · Production Observability
10.1.3 · Scaling Feature
10.1.4 · Documentation & Demo
10.1.5 · Polish
11.1.1 · GraphQL
11.1.2 · Advanced TypeScript
11.1.3 · Browser Performance
11.1.4 · PWA & Accessibility Testing
12.1.1 · Advanced Patterns
12.1.2 · DP Deep Dive
12.1.3 · Problem Practice
12.1.4 · Contests & Mocks
13.1.1 · Finding Your Project
13.1.2 · Understanding the Codebase
13.1.3 · First Pull Request
13.1.4 · Review Cycle
13.1.5 · Second Contribution
14.1.1 · Blog Writing
14.1.2 · LinkedIn Presence
14.1.3 · GitHub Profile
14.1.4 · Community Participation
15.1.1 · Resume Optimisation
15.1.2 · Networking & Cold Outreach
15.1.3 · Applications
15.1.4 · Final Mock Interviews
15.1.5 · Salary Negotiation
Created
Any time
Last 7 days
Last 30 days
Type
All types
Topic-linked
Personal
Sort
Recently updated
Recently created
TOPIC NOTE
HTTP status codes
2xx ok, 4xx client, 5xx server. **Remember** 301 vs 302.
Full-Stack Development · 1.1.1 · Internet Fundamentals
Dec 22
PERSONAL NOTE
Interview checklist
Review closures, async, and the DOM before Friday.
Personal note
Dec 21
Create a note
Capture an insight from your study session.
Title
REQUIRED
Note
REQUIRED
Preview
Attach a curriculum topic
Optional
No topic attached
Cancel
Save note
Close
```

**`note-mini-menu`**

```text
1
Syllabus
Notes
Progress
Saved locally
Notes
All notes (3)
By topic
New note
Track
All tracks
Personal only
Full-Stack Development
Data Structures & Algorithms
Generative AI
System Design
Career & Engineering Practice
Topic
All topics
Personal notes
1.1.1 · Internet Fundamentals
1.1.2 · Addressing & DNS
1.1.3 · Protocols & Delivery
1.1.4 · Browser Rendering
1.2.1 · Environment Setup
1.2.2 · Terminal & Shell
1.2.3 · Git Fundamentals
1.2.4 · GitHub & Collaboration
1.3.1 · Variables, Data Types & Coercion
1.3.2 · Operators, Conditions & Loops
1.3.3 · Functions & Closures
1.3.4 · Arrays & Methods
1.3.5 · Strings, Numbers & Built-ins
1.3.6 · Objects & OOP
1.3.7 · Async JavaScript & Error Handling
1.3.8 · TypeScript Basics
1.3.9 · ES Modules & Code Organisation
2.1.1 · Semantic HTML & Forms
2.1.2 · CSS Core
2.1.3 · Layout Mastery
2.1.4 · Responsive & Accessibility
2.2.1 · DOM Manipulation
2.2.2 · Events & Forms
2.2.3 · Browser APIs & Storage
2.2.4 · Fetch, CORS & Performance
2.3.1 · React Foundations
2.3.2 · State & Re-rendering
2.3.3 · Hooks & Effects
2.3.4 · Forms, Routing & API
2.3.5 · State Management & Performance
2.4.1 · Next.js App Router
2.4.2 · Server vs Client Components
2.4.3 · Data Fetching, Caching & Actions
2.4.4 · Advanced TypeScript
3.1.1 · Node.js & Express
3.1.2 · REST API Design
3.1.3 · Architecture & Middleware
3.1.4 · Auth & Security
3.1.5 · Documentation & Ops
3.2.1 · Relational Modelling
3.2.2 · SQL Fundamentals
3.2.3 · Schema, Migrations & Prisma
3.2.4 · Transactions, Indexing & Performance
3.3.1 · MongoDB Fundamentals
3.3.2 · Mongoose & Modelling
3.3.3 · Indexing, Aggregation & Transactions
4.1.1 · Full-Stack Integration
4.1.2 · Auth & User Management
4.1.3 · Uploads, Email & Payments
4.1.4 · Real-Time Features
4.1.5 · Redis & Background Jobs
4.1.6 · Team Workflow
4.2.1 · Testing Strategy
4.2.2 · Unit & Component Tests
4.2.3 · API & E2E Tests
4.2.4 · Debugging & Code Review
4.3.1 · DevOps Foundations
4.3.2 · Linux & SSH
4.3.3 · Docker & Compose
4.3.4 · Nginx & Reverse Proxy
4.3.5 · AWS Deployment
4.3.6 · CI/CD & Monitoring
4.3.7 · [Design Awareness] Conceptual HLD
4.4.1 · Full-Stack Review
4.4.2 · Transition Planning
5.1.1 · Discovery & Planning
5.1.2 · Architecture & Design
5.1.3 · Implementation & Testing
5.1.4 · Demo & Portfolio
6.1.1 · LLD Foundations
6.1.2 · SOLID & Design Principles
6.1.3 · Design Patterns
6.1.4 · Machine Coding
6.2.1 · HLD Foundations
6.2.2 · Core Distributed Components
6.2.3 · Scalable Architecture
7.1.1 · LLM Fundamentals
7.1.2 · Calling LLM APIs
7.1.3 · Prompt Engineering & Structured Output
7.2.1 · Embeddings & Retrieval
7.2.2 · RAG Pipeline
7.2.3 · AI Evaluation & Safety
8.1.1 · DSA Mock Rounds
8.1.2 · LLD + HLD Mock Rounds
8.1.3 · Behavioral Interviews
8.1.4 · Portfolio & Applications
9.1.1 · Complexity Analysis
9.1.2 · Problem-Solving Framework
9.1.3 · Basic Patterns
9.2.1 · Array Fundamentals
9.2.2 · Two Pointers & Sliding Window
9.2.3 · String Patterns
9.2.4 · Hashing (Set & Map)
9.3.1 · Recursion
9.3.2 · Backtracking Basics
9.3.3 · Interview Patterns
9.4.1 · Sorting Algorithms
9.4.2 · Binary Search
9.4.3 · Practice Set
9.5.1 · Linked Lists
9.5.2 · Stacks
9.5.3 · Queues
9.6.1 · Trees
9.6.2 · Binary Search Trees
9.6.3 · Heaps
9.6.4 · Graphs
9.7.1 · Backtracking
9.7.2 · Greedy Algorithms
9.7.3 · Dynamic Programming
9.7.4 · Interview Preparation
10.1.1 · Real Users & Feedback
10.1.2 · Production Observability
10.1.3 · Scaling Feature
10.1.4 · Documentation & Demo
10.1.5 · Polish
11.1.1 · GraphQL
11.1.2 · Advanced TypeScript
11.1.3 · Browser Performance
11.1.4 · PWA & Accessibility Testing
12.1.1 · Advanced Patterns
12.1.2 · DP Deep Dive
12.1.3 · Problem Practice
12.1.4 · Contests & Mocks
13.1.1 · Finding Your Project
13.1.2 · Understanding the Codebase
13.1.3 · First Pull Request
13.1.4 · Review Cycle
13.1.5 · Second Contribution
14.1.1 · Blog Writing
14.1.2 · LinkedIn Presence
14.1.3 · GitHub Profile
14.1.4 · Community Participation
15.1.1 · Resume Optimisation
15.1.2 · Networking & Cold Outreach
15.1.3 · Applications
15.1.4 · Final Mock Interviews
15.1.5 · Salary Negotiation
Created
Any time
Last 7 days
Last 30 days
Type
All types
Topic-linked
Personal
Sort
Recently updated
Recently created
PERSONAL NOTE
Audit note
Created by audit probe.
Personal note
Dec 22
TOPIC NOTE
HTTP status codes
2xx ok, 4xx client, 5xx server. **Remember** 301 vs 302.
Full-Stack Development · 1.1.1 · Internet Fundamentals
Dec 22
PERSONAL NOTE
Interview checklist
Review closures, async, and the DOM before Friday.
Personal note
Dec 21
Note saved
Complete the required note fields before saving.
Edit Note
Delete Note
```

**`dialog-search`**

```text
1
Syllabus
Notes
Progress
Saved locally
Notes
All notes (3)
By topic
New note
Track
All tracks
Personal only
Full-Stack Development
Data Structures & Algorithms
Generative AI
System Design
Career & Engineering Practice
Topic
All topics
Personal notes
1.1.1 · Internet Fundamentals
1.1.2 · Addressing & DNS
1.1.3 · Protocols & Delivery
1.1.4 · Browser Rendering
1.2.1 · Environment Setup
1.2.2 · Terminal & Shell
1.2.3 · Git Fundamentals
1.2.4 · GitHub & Collaboration
1.3.1 · Variables, Data Types & Coercion
1.3.2 · Operators, Conditions & Loops
1.3.3 · Functions & Closures
1.3.4 · Arrays & Methods
1.3.5 · Strings, Numbers & Built-ins
1.3.6 · Objects & OOP
1.3.7 · Async JavaScript & Error Handling
1.3.8 · TypeScript Basics
1.3.9 · ES Modules & Code Organisation
2.1.1 · Semantic HTML & Forms
2.1.2 · CSS Core
2.1.3 · Layout Mastery
2.1.4 · Responsive & Accessibility
2.2.1 · DOM Manipulation
2.2.2 · Events & Forms
2.2.3 · Browser APIs & Storage
2.2.4 · Fetch, CORS & Performance
2.3.1 · React Foundations
2.3.2 · State & Re-rendering
2.3.3 · Hooks & Effects
2.3.4 · Forms, Routing & API
2.3.5 · State Management & Performance
2.4.1 · Next.js App Router
2.4.2 · Server vs Client Components
2.4.3 · Data Fetching, Caching & Actions
2.4.4 · Advanced TypeScript
3.1.1 · Node.js & Express
3.1.2 · REST API Design
3.1.3 · Architecture & Middleware
3.1.4 · Auth & Security
3.1.5 · Documentation & Ops
3.2.1 · Relational Modelling
3.2.2 · SQL Fundamentals
3.2.3 · Schema, Migrations & Prisma
3.2.4 · Transactions, Indexing & Performance
3.3.1 · MongoDB Fundamentals
3.3.2 · Mongoose & Modelling
3.3.3 · Indexing, Aggregation & Transactions
4.1.1 · Full-Stack Integration
4.1.2 · Auth & User Management
4.1.3 · Uploads, Email & Payments
4.1.4 · Real-Time Features
4.1.5 · Redis & Background Jobs
4.1.6 · Team Workflow
4.2.1 · Testing Strategy
4.2.2 · Unit & Component Tests
4.2.3 · API & E2E Tests
4.2.4 · Debugging & Code Review
4.3.1 · DevOps Foundations
4.3.2 · Linux & SSH
4.3.3 · Docker & Compose
4.3.4 · Nginx & Reverse Proxy
4.3.5 · AWS Deployment
4.3.6 · CI/CD & Monitoring
4.3.7 · [Design Awareness] Conceptual HLD
4.4.1 · Full-Stack Review
4.4.2 · Transition Planning
5.1.1 · Discovery & Planning
5.1.2 · Architecture & Design
5.1.3 · Implementation & Testing
5.1.4 · Demo & Portfolio
6.1.1 · LLD Foundations
6.1.2 · SOLID & Design Principles
6.1.3 · Design Patterns
6.1.4 · Machine Coding
6.2.1 · HLD Foundations
6.2.2 · Core Distributed Components
6.2.3 · Scalable Architecture
7.1.1 · LLM Fundamentals
7.1.2 · Calling LLM APIs
7.1.3 · Prompt Engineering & Structured Output
7.2.1 · Embeddings & Retrieval
7.2.2 · RAG Pipeline
7.2.3 · AI Evaluation & Safety
8.1.1 · DSA Mock Rounds
8.1.2 · LLD + HLD Mock Rounds
8.1.3 · Behavioral Interviews
8.1.4 · Portfolio & Applications
9.1.1 · Complexity Analysis
9.1.2 · Problem-Solving Framework
9.1.3 · Basic Patterns
9.2.1 · Array Fundamentals
9.2.2 · Two Pointers & Sliding Window
9.2.3 · String Patterns
9.2.4 · Hashing (Set & Map)
9.3.1 · Recursion
9.3.2 · Backtracking Basics
9.3.3 · Interview Patterns
9.4.1 · Sorting Algorithms
9.4.2 · Binary Search
9.4.3 · Practice Set
9.5.1 · Linked Lists
9.5.2 · Stacks
9.5.3 · Queues
9.6.1 · Trees
9.6.2 · Binary Search Trees
9.6.3 · Heaps
9.6.4 · Graphs
9.7.1 · Backtracking
9.7.2 · Greedy Algorithms
9.7.3 · Dynamic Programming
9.7.4 · Interview Preparation
10.1.1 · Real Users & Feedback
10.1.2 · Production Observability
10.1.3 · Scaling Feature
10.1.4 · Documentation & Demo
10.1.5 · Polish
11.1.1 · GraphQL
11.1.2 · Advanced TypeScript
11.1.3 · Browser Performance
11.1.4 · PWA & Accessibility Testing
12.1.1 · Advanced Patterns
12.1.2 · DP Deep Dive
12.1.3 · Problem Practice
12.1.4 · Contests & Mocks
13.1.1 · Finding Your Project
13.1.2 · Understanding the Codebase
13.1.3 · First Pull Request
13.1.4 · Review Cycle
13.1.5 · Second Contribution
14.1.1 · Blog Writing
14.1.2 · LinkedIn Presence
14.1.3 · GitHub Profile
14.1.4 · Community Participation
15.1.1 · Resume Optimisation
15.1.2 · Networking & Cold Outreach
15.1.3 · Applications
15.1.4 · Final Mock Interviews
15.1.5 · Salary Negotiation
Created
Any time
Last 7 days
Last 30 days
Type
All types
Topic-linked
Personal
Sort
Recently updated
Recently created
PERSONAL NOTE
Audit note
Created by audit probe.
Personal note
Dec 22
TOPIC NOTE
HTTP status codes
2xx ok, 4xx client, 5xx server. **Remember** 301 vs 302.
Full-Stack Development · 1.1.1 · Internet Fundamentals
Dec 22
PERSONAL NOTE
Interview checklist
Review closures, async, and the DOM before Friday.
Personal note
Dec 21
Note saved
Complete the required note fields before saving.
Search
Topics, sessions and notes
Search workspace
Topics
1.1.1 · Internet Fundamentals
How the Web Works · Foundations
1.1.2 · Addressing & DNS
How the Web Works · Foundations
1.1.3 · Protocols & Delivery
How the Web Works · Foundations
1.1.4 · Browser Rendering
How the Web Works · Foundations
1.2.1 · Environment Setup
Developer Environment & Git · Foundations
1.2.2 · Terminal & Shell
Developer Environment & Git · Foundations
1.2.3 · Git Fundamentals
Developer Environment & Git · Foundations
1.2.4 · GitHub & Collaboration
Developer Environment & Git · Foundations
1.3.1 · Variables, Data Types & Coercion
JavaScript Essentials · Foundations
1.3.2 · Operators, Conditions & Loops
JavaScript Essentials · Foundations
1.3.3 · Functions & Closures
JavaScript Essentials · Foundations
1.3.4 · Arrays & Methods
JavaScript Essentials · Foundations
1.3.5 · Strings, Numbers & Built-ins
JavaScript Essentials · Foundations
1.3.6 · Objects & OOP
JavaScript Essentials · Foundations
1.3.7 · Async JavaScript & Error Handling
JavaScript Essentials · Foundations
1.3.8 · TypeScript Basics
JavaScript Essentials · Foundations
1.3.9 · ES Modules & Code Organisation
JavaScript Essentials · Foundations
2.1.1 · Semantic HTML & Forms
HTML & CSS · Frontend Engineering
2.1.2 · CSS Core
HTML & CSS · Frontend Engineering
2.1.3 · Layout Mastery
HTML & CSS · Frontend Engineering
2.1.4 · Respo
```

**`progress`**

```text
1
Syllabus
Notes
Progress
Saved locally
Progress
Overview
How it works
Topics completed
0%
0 of 106
active-track topics
Recent Activity
Study · Internet Fundamentals
1.1.1 · Tue, Dec 22 · 55 min
Finish Forecast
Pending
Weekly Insights
1h
30m
0
Mon
Tue
Wed
Thu
Fri
Sat
Sun
Track Progress
MAIN TRACK
Full-Stack Development
0%
0/69 topics · Active
Continue
SIDE TRACKS
Data Structures & Algorithms
0%
0/24 topics · Active
Continue
Generative AI
0%
0/6 topics · Active
Continue
System Design
0%
0/7 topics · Active
Continue
Career & Engineering Practice
0%
0/4 topics · Paused
Continue
Curriculum Progress
01
Foundations
Weeks 1–5 · 84 hours
0/17
02
Frontend Engineering
Weeks 6–13 · 131 hours
0/17
03
Backend Engineering
Weeks 14–19 · 101 hours
0/12
04
Production Engineering
Weeks 20–26 · 106 hours
0/19
05
Capstone Build
Weeks 27–30 · 45 hours
0/4
06
System Design
Weeks 31–34 · 40 hours
0/7
07
Generative AI Engineering
Weeks 35–37 · 35 hours
0/6
09
DSA (Parallel · Core)
Weeks 5–39 · 148 hours
0/24
Note saved
Complete the required note fields before saving.
```

**`progress-popover`**

```text
1
Syllabus
Notes
Progress
Saved locally
Progress
Overview
How it works
Topics completed
0%
0 of 106
active-track topics
Recent Activity
Study · Internet Fundamentals
1.1.1 · Tue, Dec 22 · 55 min
Finish Forecast
Pending
Weekly Insights
1h
30m
0
Mon
Tue
Wed
Thu
Fri
Sat
Sun
Track Progress
MAIN TRACK
Full-Stack Development
0%
0/69 topics · Active
Continue
SIDE TRACKS
Data Structures & Algorithms
0%
0/24 topics · Active
Continue
Generative AI
0%
0/6 topics · Active
Continue
System Design
0%
0/7 topics · Active
Continue
Career & Engineering Practice
0%
0/4 topics · Paused
Continue
Curriculum Progress
01
Foundations
Weeks 1–5 · 84 hours
0/17
02
Frontend Engineering
Weeks 6–13 · 131 hours
0/17
03
Backend Engineering
Weeks 14–19 · 101 hours
0/12
04
Production Engineering
Weeks 20–26 · 106 hours
0/19
05
Capstone Build
Weeks 27–30 · 45 hours
0/4
06
System Design
Weeks 31–34 · 40 hours
0/7
07
Generative AI Engineering
Weeks 35–37 · 35 hours
0/6
09
DSA (Parallel · Core)
Weeks 5–39 · 148 hours
0/24
Note saved
How progress is counted
Only completed topics in active tracks count, including extensions when enabled. Paused tracks and logged sessions are shown separately.
Understood
```

**`settings`**

```text
1
Syllabus
Notes
Progress
Saved locally
Profile
Ada Audit
Account
Sign-in options
Appearance
Data & Storage
Export JSON backup
Import backup
Danger Zone
Progress only
Reset Learning Progress
Entire workspace
Reset All
About
Version
0.6.0
Storage
Browser localStorage + IndexedDB (PDF files)
Give Us Feedback
```

**`dialog-auth-learner`**

```text
1
Syllabus
Notes
Progress
Saved locally
Profile
Ada Audit
Account
Sign-in options
Appearance
Data & Storage
Export JSON backup
Import backup
Danger Zone
Progress only
Reset Learning Progress
Entire workspace
Reset All
About
Version
0.6.0
Storage
Browser localStorage + IndexedDB (PDF files)
Give Us Feedback
Sign In
Learner
Admin
Sign in with Google
Sign in with Apple
Sign in with GitHub
```

**`dialog-auth-admin`**

```text
1
Syllabus
Notes
Progress
Saved locally
Profile
Ada Audit
Account
Sign-in options
Appearance
Data & Storage
Export JSON backup
Import backup
Danger Zone
Progress only
Reset Learning Progress
Entire workspace
Reset All
About
Version
0.6.0
Storage
Browser localStorage + IndexedDB (PDF files)
Give Us Feedback
Sign In
Learner
Admin
Admin email
Password
Continue as admin
```

**`dialog-feedback`**

```text
1
Syllabus
Notes
Progress
Saved locally
Profile
Ada Audit
Account
Sign-in options
Appearance
Data & Storage
Export JSON backup
Import backup
Danger Zone
Progress only
Reset Learning Progress
Entire workspace
Reset All
About
Version
0.6.0
Storage
Browser localStorage + IndexedDB (PDF files)
Give Us Feedback
Admin authentication is not connected in this demo.
FEEDBACK
Give us feedback
Sent to the app administrators. Fields marked required must be filled.
Category
Required
Bug report
Suggestion
Other
Message
Required
Contact email
Optional
Cancel
Send feedback
Close
```

**`dialog-reset-progress`**

```text
1
Syllabus
Notes
Progress
Saved locally
Profile
Ada Audit
Account
Sign-in options
Appearance
Data & Storage
Export JSON backup
Import backup
Danger Zone
Progress only
Reset Learning Progress
Entire workspace
Reset All
About
Version
0.6.0
Storage
Browser localStorage + IndexedDB (PDF files)
Give Us Feedback
DANGER ZONE · REVIEW
Reset learning progress?
This action cannot be undone. Review the exact items before confirming.
Will clear: topic completion, subtopic checks, topic/subtopic review markers, topic self-assessments, last-viewed topic and subtopic, and completed study sessions.
Will keep: notes, profile, preferences and all incomplete scheduled sessions.
Keep my data
Confirm progress reset
```

**`dialog-reset-workspace`**

```text
1
Syllabus
Notes
Progress
Saved locally
Profile
Ada Audit
Account
Sign-in options
Appearance
Data & Storage
Export JSON backup
Import backup
Danger Zone
Progress only
Reset Learning Progress
Entire workspace
Reset All
About
Version
0.6.0
Storage
Browser localStorage + IndexedDB (PDF files)
Give Us Feedback
DANGER ZONE · REVIEW
Reset entire workspace?
This action cannot be undone. Review the exact items before confirming.
Will clear: local profile, all sessions, notes, resource links and locally stored PDF files, syllabus progress, review markers, self-assessments, track settings, theme choice and onboarding setup.
This is local-only data. Export a backup first if you may need it later.
Keep my data
Confirm workspace reset
```

**`dialog-photo-preview`**

```text
1
Syllabus
Notes
Progress
Saved locally
Profile
Ada Audit
Account
Sign-in options
Appearance
Data & Storage
Export JSON backup
Import backup
Danger Zone
Progress only
Reset Learning Progress
Entire workspace
Reset All
About
Version
0.6.0
Storage
Browser localStorage + IndexedDB (PDF files)
Give Us Feedback
Profile Photo
Upload New
Delete
```

**`dialog-import`**

```text
1
Syllabus
Notes
Progress
Saved locally
Profile
Ada Audit
Account
Sign-in options
Appearance
Data & Storage
Export JSON backup
Import backup
Danger Zone
Progress only
Reset Learning Progress
Entire workspace
Reset All
About
Version
0.6.0
Storage
Browser localStorage + IndexedDB (PDF files)
Give Us Feedback
Backup downloaded
DATA & STORAGE · IMPORT
Replace this workspace?
The backup replaces your current profile, schedule, notes, progress and settings. Backups include notes, schedule, progress and links — PDF files are not included. Export a backup first if you may need one.
Cancel
Replace & import
```

Evidence codes: E1 discover flows/shots · E2 interactions2 · E3 addendum3 · E4 sweep · E5 probe2 · E6 contrast2/conflict-contrast · E7 verify-styles · E8 tsc+type-check · E9 existing test suites · E10 source reading · E11 reliability2 · E12 debug probes.

###7.3 Validation, toast & state messages captured at runtime (verbatim)

- A title is required.
- Add a session title before saving.
- Add the note text before saving.
- Admin authentication is not connected in this demo.
- Allow attribute will take precedence over 'allowfullscreen'.
- Apple sign-in is not configured — an Apple Services ID, key and redirect URI are required.
- Choose a category.
- Choose at least one study day.
- Complete the required note fields before saving.
- Enter a name to continue.
- Enter a valid email address.
- Failed to load resource: the server responded with a status of 404 (Not Found)
- Google sign-in is not configured — an OAuth client ID and redirect URI are required.
- Note saved
- Use a real YouTube link: youtube.com/watch?v=…, youtu.be/…, /shorts/… or /embed/….
- Use at least 6 characters.
- ["GitHub sign-in is not configured — an OAuth App client ID, secret and callback URL are required.","Apple sign-in is not configured — an Apple Services ID, key and redirect URI are required.","Google sign-in is not conf
- closed=0 toasts=["Study session added\nScheduled for Dec 23.","Add a session title before saving."]
- error-state-shown


---

## 8. User flows (executed end-to-end)

| # | Flow | Result | Dead ends / state loss / duplicates | Evidence |
|---|---|---|---|---|
| 1 | First launch: welcome → sign up (invalid → valid) → onboarding step1 → step2 → estimate → complete → Home | PASS | None; back navigation preserves entries (step1-back shot); draft persists | E1, E9 (`launch-transitions` 14/14) |
| 2 | Login path + provider buttons (Google/Apple/GitHub) | PASS (frontend) | Providers show honest "not configured" toasts (simulated auth, §14) | E1 |
| 3 | Main navigation (side nav, mobile nav, topbar page titles) | PASS | No dead ends; `aria-current=page` on active item; Enter opens | E4, E9 |
| 4 | Topic navigation: syllabus → topic row → Topic Hub → tabs → back | PASS | Row click navigates to hub (inline `<details>` unreachable — FX-008, all actions duplicated in hub, no functional loss) | E1 (`syllabus-topic-opens-hub` ×2 themes) |
| 5 | Plan: week/month switch, day strip select, week prev/next, today jump | PASS | Day selection state kept; `aria-pressed`/`aria-current=date` correct; overdue dot + aria label correct | E1, E4 |
| 6 | Add session: open → validation errors → conflict → override → save → appears in plan/home | PASS | Dialog retains values after failed validation; conflict message accuracy issue FX-006 | E1 (`add-session-validation/saves` ×2) |
| 7 | Reschedule session (tomorrow/next/custom) → confirm → undo banner → undo | PASS | No state loss; session restored on undo | E1 (`undo-banner` ×2) |
| 8 | Rebalance overloaded day → confirm (preview) → undo | PASS | Moves only non-protected sessions; undo restores `rescheduled` → original (verified `rescheduled=0` after undo) | E3 |
| 9 | Auto-plan → preview dialog → cancel / confirm (adds sessions) | PASS | Cancel leaves state untouched; confirm 4→13 sessions, toast shown | E2 |
| 10 | Notes CRUD: empty state → Create Note → save → edit → delete → filters → reload persistence | PASS | No dead ends; note survives reload (storage + DOM verified); filters return "No notes match…" state with clear action | E3, E1 (`note-validation/saves` ×2), E4 |
| 11 | Progress: overview, recent activity menu, weekly chart, forecast | PASS | Forecast shows "Pending" until data exists (correct empty behavior) | E9 (pr14/pr15), E1 |
| 12 | Profile/Settings: theme toggle (both directions, survives reload), export, import (confirm replaces), photo upload/preview/delete, danger dialogs (open/cancel) | PASS | Import replaces state cleanly and returns Home; danger confirm execution not separately run (covered equivalently by import-replace; see §18) | E2, E6 (theme reload), E1 |
| 13 | Focus: start → pause/resume → reset; fast-forward completion | PASS | Completion toast + caption "Session complete"; activity recorded | E1, E2 |
| 14 | Search palette: open → type → results → select → navigate; Escape closes | PASS | Return-focus behavior verified for dialogs (focus returns to trigger) | E2, E4 |
| 15 | Notifications popover: items → "Open plan" | PASS | Empty state "You're all caught up." | E2, E4 |
| 16 | Feedback: open → validation → submit → error → retry | frontend PASS | Backend 404 is honest (§14); retry offered | E1 (`feedback-validation/outcome` ×2) |
| 17 | Manage tracks dialog (side-track management): open → adjust → apply | PASS | Dialog opens/applies; track toggles persist | E1 shots + battery |
| 18 | Reload mid-session (after theme/session/note changes) | PASS | Theme, sessions, notes, profile, draft all persist; only-today rendering is by design (`inStorage=true`, `inDom=false` for future sessions) | E11 |
| 19 | Double-click / rapid interaction on day chip | PASS | Toggles once (no double-fire) | E4 |
| 20 | Offline (network disabled): in-app navigation vs reload | See §13/§14 | In-app works (local data); reload requires network (FX-014) | E4 |

**Flow conclusions:** no dead ends found; no state loss on back/forward/reload; one duplicate/unreachable UI surface (FX-008); no duplicated/conflicting navigation paths.

## 9. Animation & motion

- **7 keyframes:** `appear`, `filterPanelIn`, `launch-screen-in`, `pageIn`, `screenReveal`, `softPulse`, `pr11-spin` (loading spinner).
- **59 transition + 20 animation declarations** across 4 stylesheets; typical durations **0.18–0.35 s** (transitions), **0.2–0.35 s** (entrances), `softPulse` 0.7/1.1 s, spinner 0.9 s — all short; no long/blocking animations observed.
- Motion is used for: route/screen entrance (`pageIn`, `screenReveal`, `launch-screen-in`), dialog/panel entrance, hover/press affordances (transform/opacity on 26 interactive rules), progress bars, sonner toast enter/exit, accordion `data-state` height transitions, focus-timer digit updates (tabular numerals prevent layout shift).
- **`prefers-reduced-motion`:** one global rule (`animation-duration/iteration/transition-duration` neutralized) + 5 component-scoped overrides (demo stage, view area, first-launch, topic hub, mobile nav). Sweep verification: with reduced motion, computed `animation: none, 0s` and navigation still works → **PASS**.
- Layout-shift contribution: first-load **CLS = 0.0001** (sweep) — motion does not cause shifts.

**Status: PASS.**

## 10. Responsive audit

Matrix executed at **320, 360, 390, 430, 768, 1024, 1280, 1440** (+ 320×568 and 360×640) across Home, Plan, Syllabus, Notes, Progress, Settings and the 4 launch screens (`sweep.json`):

| Check | Result |
|---|---|
| Horizontal overflow (`overflowX`) | **0 px at every size, every screen** |
| h1 clipping | none at any size |
| Launch screens at 320×568 / 360×640 | primary actions remain above the fold |
| Navigation mode | sidebar ≥ 1024; floating bottom `mobile-nav` ≤ 768 (5 items, active state styled) |
| Grid collapses | content → 1 col ≤ 820; notes/settings/module grids collapse at 560; week grid legacy rule `.week-grid .day-column:nth-child(n+7){display:none}` targets **unused CSS** (no TSX `.week-grid`) — no runtime impact |
| Dialogs | `.app-dialog` shrinks to `calc(100vw-28px)`, scrollable, actions stretch full-width ≤ 560 |
| Persistent small targets (also FX-007) | `.plan-done` 20×20; Extensions switch 24×14; `note-topic-link` 282×16; `topic-title-link` 173×21 (≥390); chart bars 17–26×3; launch step-2 checkbox 20×20 |
| Toast container at 320 | `<ol>` right edge 334 px > 320 — clipped by `overflow-x: clip`; toast body itself fully visible (x 14–306) → FX-012 (informational) |
| Settings at 320/430 | single-column, no clipping (shots) |
| Day agenda at 320/430 | day strip + agenda usable; no missed content (shots + RCHECK) |

**Status: PASS** with FX-012 informational and FX-007 touch-target findings.

## 11. Theme audit (dark + light, measured)

**Mechanism:** `theme` persisted in `zero-job-ready-react-v1`; toggle in Settings → Appearance; verified to survive reload in both directions (`reliability2.json` themePersist PASS; `contrast2` reload cycle).

**Measured values (composited where relevant):**

| Token / element | Dark | Light |
|---|---|---|
| Page background | `rgb(8,8,10)` | `rgb(248,249,252)` |
| Panel | `rgb(14,14,17)` / `rgb(20,20,24)` | `rgb(238,242,247)` (soft/selected) |
| Ink (primary text) | near-white `rgb(243,240,233)` family | `rgb(24,27,37)` |
| Accent / primary | lime `rgb(215,243,94)` | indigo `rgb(74,92,208)` (selected nav fg), soft `rgb(98,120,255)` family |
| Selected nav bg | `rgb(30,32,37)` | `rgb(238,242,247)` |
| Warning (amber, raw) | `rgb(230,167,105)` on tint → composited alert text 12.83 PASS | same raw on light tint `rgb(239,231,225)` → 7.33 PASS |
| Danger (Reset All) | white on gradient `#9e3f50→#702a38` ≈ 6.4 PASS (probe2) | same gradient, 6.4 PASS |
| Dialog panel | `rgba(12,23,17,.96)` + `backdrop-filter: blur(25px)` (`rgba(17,17,21,.96)` premium) — see FX-010 | same mechanism |
| Toast (sonner) | `ui-sans-serif, system-ui…` 13 px — see FX-011 | same |

**Contrast verdicts (composited, both themes)** — authoritative set:

- **Real failures (light theme only):** FX-002 `note-topic-link` **1.59:1**; FX-003 `required-mark` **1.99:1**; FX-004 `review-chip` **1.44:1**; FX-005 `plan-day-summary.over` **1.45:1**.
- **Cleared as sampling artifacts (re-measured, PASS):** nav/tab/phase selected states (4.99–13.96), day-load alert (7.33/12.83), behind-schedule card (14.71/16.19), session/dialog conflict blocks (6.47), danger-outline buttons (5.87/9.94), status pill (4.70/8.83), welcome Sign up / auth submit / selected day / onboarding next / notif actions / notif count / topic title links / Reset All gradient / provider icons (probe2 set, 5.63–16.14 as applicable).
- Raw discovery samples that failed but were cleared are **not** listed as findings (documented method §2).

**Status: PASS** (2 palettes intentional; 4 light-theme contrast issues in §15).

## 12. Accessibility (automated + manual; no conformance claim)

| Check | Method | Result |
|---|---|---|
| Tab order & visible focus rings | automated (sweep) | Home: 16 focus stops, **all with visible focus rings**; ringless stops: 0 |
| Landmarks | automated | `aside`, `nav[Main navigation]`, `header`, `main`, `nav[Primary navigation]` present |
| `aria-current` | automated | `page` on active nav (×2 contexts), `date` on today chip |
| Unlabeled controls | automated | 0 unlabeled buttons, 0 unlabeled inputs (38 screens) |
| Dialog accessible name + focus trap | manual (executed) | Add-session dialog name "Add a study session"; all Tab stops stay inside; focus returns to trigger on close |
| Escape closes overlays | manual (executed) | popover 1→0, mini-menu 1→0, dialogs close |
| Enter activates navigation | manual (executed) | side-nav Enter opens screen |
| `prefers-reduced-motion` | automated | `animation: none, 0s`; app remains fully navigable |
| Heading hierarchy | automated | H1 once per screen; H2/H3 ordered (Home: H1 → H2 "Hi, Ada" → H3…) |
| Icon-only controls | automated | all have accessible names |
| Status announcements | automated | `role=status` on day-load alert; `role=alert` on conflict/error blocks; live regions present (sonner) |
| Day-strip semantics | source + runtime | `role=group` + `aria-pressed` + descriptive `aria-label` incl. "overdue unfinished sessions" |
| Keyboard operability of custom widgets | manual (executed) | checkboxes/switch/range/pickers reachable & operable; radix popovers open via keyboard |
| Screen-reader announcement quality, zoom (200–400%), forced-colors, real AT | — | **NOT VERIFIED** (no AT available in environment; §18) |

**Status: PASS** for all executed automated/manual checks. No WCAG conformance statement is made.

## 13. Frontend reliability & performance (runtime observations only)

| Observation | Method | Result |
|---|---|---|
| Console cleanliness | discovery (both themes) | 1 warning ×2: "Allow attribute will take precedence over 'allowfullscreen'" (FX-013); 1 error ×2: feedback POST 404 (backend, §14; frontend shows honest retry). Otherwise clean. |
| State persistence (theme, sessions, notes, profile, draft) | reload cycles | PASS — values survive reload; only-today session rendering is by design |
| Storage write failure | forced (`reliability2`) | **app crashes to blank screen** — `QuotaExceededError` pageerror, `#root` emptied, theme not applied → **FX-001 (HIGH)**; recoverable by reload |
| Layout shifts | CLS observer on first load | **0.0001** |
| Double-fire / rapid clicks | executed | single toggle (day chip) |
| Offline | network disabled | in-app navigation works (local data); reload → `ERR_INTERNET_DISCONNECTED`; no service worker registered → FX-014 (informational) |
| Images/resources | runtime | no broken images; demo photo/PDF/video resources are network/IndexedDB-dependent (video playback NOT VERIFIED, §18) |
| Data size | engine-data check | 15 phases / 137 topics / 568 subtopics / 905 h — loads and renders without timeout |

**Status: PASS** except FX-001 (issue) and FX-014 (informational).

## 14. Backend scope exclusion

**The following are OUT OF SCOPE by task definition and are NOT counted as failures:**

- All API/network behavior: feedback submission endpoint (404 observed in preview; frontend error handling verified as honest with retry), any future data sync.
- Simulated authentication: "Sign-in options" row, learner/admin auth dialogs, admin "demo submit" — intentional local demo (provider buttons explicitly toast that OAuth is not configured).
- Email/password as credentials: stored/validated locally only, by design.
- Native OS notifications/permissions: app uses an in-app notification popover only (no `Notification` API usage observed).

Missing backend support does not imply the frontend is not ready; no backend-readiness assessment is performed.

## 15. Findings register (all ISSUEs)

Severity totals: **CRITICAL 0 · HIGH 1 · MEDIUM 6 · LOW 3 · INFORMATIONAL 4** (14 findings).

### FX-001 — HIGH — Reliability — all screens (global)
- **Location:** `src/App.tsx` persistence path (`localStorage.setItem(STORE, …)` in state-sync effect); no error boundary in `src/main.tsx`.
- **Actual:** When a storage write throws (e.g. `QuotaExceededError` when storage is full), the page error is uncaught and the React root unmounts: `#root` innerHTML becomes empty (length 0), the viewport shows only the page background (blank screen), settings/theme state are gone. Recoverable only by reload.
- **Expected:** A failed persistence write surfaces an actionable message (toast/banner: "Storage full — changes not saved") and the UI keeps running; a render error shows a fallback UI.
- **Repro:** Fill storage or make `localStorage.setItem` throw (audit used forced failure) → change any state (e.g. toggle theme) → blank screen.
- **Evidence:** `reliability2.json` (`storageFailure`: pageerror `QuotaExceededError`, `rootHtml: 0`, `settingsGone: true`, `themeApplied: false`); `shots/storage-failure-crash.png` (fully blank frame).
- **Impact:** Any quota/private-mode write failure bricks the session UI; user cannot tell whether data was saved.
- **Recommendation:** wrap persistence writes in try/catch with user feedback; add a top-level React error boundary with reload guidance.

### FX-002 — MEDIUM — Contrast (light theme) — Notes
- **Location:** `mobile-premium.css:352,365` — `.note-topic-link` hardcoded `#bac5ff` (dark-theme value used in light theme); element on `notes-all` screen, note-card footer link ("Full-Stack Development · 1.1.1 · …").
- **Actual:** fg `rgb(186,197,255)` on bg `rgb(248,249,252)` = **1.59:1** at 11 px. **Expected:** ≥ 4.5:1 (normal text). **Dark theme:** not affected.
- **Repro:** Light theme → Notes with a linked note → inspect footer link.
- **Evidence:** `probe2.json` (`note-topic-link-light`, composited).
- **Impact:** Topic attribution link effectively unreadable in light theme.
- **Recommendation:** theme-scoped color for light mode (dark enough on `#f8f9fc`).

### FX-003 — MEDIUM — Contrast (light theme) — Add-session & other dialogs with required fields
- **Location:** `mobile-premium.css:309` — `.required-mark` hardcoded `#e9aa86`; label suffix "Required" (e.g. Session title, Date, Start time).
- **Actual:** `rgb(233,170,134)` on `rgb(255,255,255)` = **1.99:1** at 11 px. **Expected:** ≥ 4.5:1. **Dark theme:** passes.
- **Repro:** Light theme → Add a study session → look at "Required" marks.
- **Evidence:** `probe2.json` (`required-mark-light`, composited).
- **Impact:** Required-field indicator (important form information) is washed out in light theme.
- **Recommendation:** darker coral for light theme.

### FX-004 — MEDIUM — Contrast (light theme) — Syllabus topic rows
- **Location:** `.review-chip` status chip ("Review") on topic rows (`CurriculumScreen.tsx` TopicEntry + chip styles).
- **Actual (light):** fg `rgb(232,184,121)` on chip bg composited `rgb(233,228,227)` = **1.44:1** at 11 px. **Dark:** 8.60:1 PASS.
- **Expected:** ≥ 4.5:1. **Repro:** Light theme → Syllabus → topic with review marker.
- **Evidence:** `contrast2.json` (`review-chip-light`, composited).
- **Impact:** Review-status chip nearly invisible in light theme.
- **Recommendation:** darker chip text/background pairing per theme.

### FX-005 — MEDIUM — Contrast (light theme) — Plan day header (overload state)
- **Location:** `.plan-day-summary.over` (plan week view day summary, e.g. "4 topics · 210 min planned").
- **Actual (light):** fg `rgb(230,199,147)` on `rgb(240,242,246)` = **1.45:1** at 12.5 px. **Dark:** 12.34:1 PASS. Adjacent alert banner passes (7.33) but the header summary itself is washed out.
- **Expected:** ≥ 4.5:1. **Repro:** Light theme → Plan → overloaded day.
- **Evidence:** `contrast2.json` (`day-summary-over-light`, composited).
- **Impact:** Overload indicator text illegible in light theme (state still conveyed by banner below).
- **Recommendation:** use a light-theme warning ink color for the `over` state.

### FX-006 — MEDIUM — Content accuracy — Add-session conflict message (and reschedule/plan variants)
- **Location:** `App.tsx` `taskConflicts` computation + `.dialog-conflict` / `.session-conflict` text; reschedule equivalent.
- **Actual:** With one **completed** 60-min session (actual 55) + 165 min of open sessions on the day (total open 165 ≤ 180, no plan alert), saving another session shows "**Daily load 225 min exceeds your 180 min availability**" — completed sessions are counted as remaining workload. The plan screen's day alert uses open sessions only (165, not flagged), so the two surfaces disagree.
- **Expected:** conflict math counts open (non-completed) workload, consistent with `.day-load-alert` (both themes show same text).
- **Repro:** Seed day with completed 60 + open 165 → Add session (any title, today) → submit.
- **Evidence:** `probe2.json` (`conflicts-light/dark`: single entry, `completedCard: true`, text "Daily load **225** min …").
- **Impact:** Users are forced through a false conflict (must tick "save anyway") and see inconsistent numbers between dialog and plan.
- **Recommendation:** exclude completed sessions from `taskConflicts` totals (mirror `activeDayOpen`).

### FX-007 — MEDIUM — Touch targets — multiple screens
- **Location/actual (measured):** `.plan-done` 20×20; Extensions switch 24×14; `note-topic-link` 282×**16**; `topic-title-link` 173×21 (≥390 px); launch step-2 checkbox 20×20; focus/progress chart interactive bars 17–26×3.
- **Expected:** interactive targets ≥ 24×24 px (WCAG 2.2 AA-style target-size yardstick — **not** a conformance claim).
- **Evidence:** `sweep.json` (`smallTargets` across sizes).
- **Impact:** misclicks on small controls, especially on touch devices; links inside note cards are only 16 px tall.
- **Recommendation:** add hit-area padding (min 24×24) to checkboxes, switch, inline links; give chart bars an expanded focus/click area.

### FX-008 — LOW — Unreachable duplicate UI — Syllabus topic rows
- **Location:** `CurriculumScreen.tsx:36` — `<summary onClick={e=>{e.preventDefault();onViewed();onOpen()}}>`; the sibling `<div class="topic-details">` panel (subtopic checkboxes, status label, "Mark review needed", "Mark topic done", "Add note", "Open Topic Learning Hub") can never be displayed (native toggle prevented; no other opener).
- **Actual:** discovery flow `syllabus-details-toggles` = **ok:false** (`{"before":false,"after":false}`) in both themes; runtime probe confirms `details.open=false` after click and the click instead navigates to the Topic Hub (where every action is available).
- **Expected (either):** real inline disclosure, or no dead panel in the DOM.
- **Evidence:** `inventory.json` flows ×2; `det2` debug probe; source.
- **Impact:** no user-facing dead end (hub covers all actions), but the panel is dead DOM: maintenance burden, duplicated code paths, hidden interactive content in the accessibility tree.
- **Recommendation:** remove the vestigial panel or make it a controlled disclosure.

### FX-009 — LOW — Typography — Syllabus & Progress micro-text
- **Location:** `.hours-badge` ("15h", "54h"), topic row `<small>` hour values, `.module-build b` "BUILD" labels, `.phase-number` ("01"…), progress `.small` "Weeks 1–5 · 84 hours".
- **Actual:** font-size **8 px** in both themes (probe2 `small8-*`).
- **Expected:** ≥ 9–10 px for secondary information (readability).
- **Evidence:** `probe2.json` `small8-syllabus-*`, `small8-progress-*`.
- **Impact:** hard to read; users may miss hours/status information.
- **Recommendation:** raise secondary label sizes to ≥ 9–10 px (dense style can be kept at 10 px).

### FX-010 — LOW — Dialog legibility without `backdrop-filter`
- **Location:** `.app-dialog` background `rgba(12,23,17,.96)` / `rgba(17,17,21,.96)` + `backdrop-filter: blur(25px)` (`mobile-premium.css:167,219`).
- **Actual:** in environments where `backdrop-filter` is unavailable (audit's software-rendered Chromium), background text remains faintly legible through dialogs (visible in `auto-plan-dark.png`, `add-session-dark.png`: day-strip/chip text bleeding into proposal rows), producing text-on-text clutter.
- **Expected:** dialog panels opaque enough that background text is not readable.
- **Evidence:** reviewed screenshots (audit environment); CSS source.
- **Impact:** minor visual clutter; typical GPU-enabled browsers apply the blur and are unaffected — severity kept LOW for that reason.
- **Recommendation:** raise panel alpha to ≈ .99 or provide an opaque fallback when `backdrop-filter` is unsupported.

### FX-011 — INFORMATIONAL — Toast typography inconsistency
- **Actual:** sonner toasts render `font-family: ui-sans-serif, system-ui, …` at 13 px, while the app uses Inter — visible mismatch during every toast. **Evidence:** `probe2.json` `toast-font-dark/light`. **Recommendation:** set sonner `style`/CSS font to Inter.

### FX-012 — INFORMATIONAL — Toast container width at 320 px
- **Actual:** sonner `<ol>` right edge = 334 px > 320 px viewport; clipped by `html/body overflow-x: clip`. Toast body itself fits (x 14–306) and is fully visible in `shots/home-mobile-320.png`; `overflowX` remains 0 (no scroll). **Evidence:** `sweep.json` RCHECK. **Recommendation:** optional `inset` tweak for <360 px.

### FX-013 — INFORMATIONAL — Console warning (video embed)
- **Actual:** "Allow attribute will take precedence over 'allowfullscreen'." ×1 per theme load — from `TopicLearningHub.tsx:143` iframe carrying both `allow="…fullscreen"` and `allowFullScreen`. Harmless. **Evidence:** `inventory.json` `console`. **Recommendation:** drop the redundant attribute.

### FX-014 — INFORMATIONAL — No offline shell
- **Actual:** no service worker; reload while offline → `ERR_INTERNET_DISCONNECTED`. In-app navigation continues to work (all data is local). **Evidence:** `sweep.json` reliability. **Recommendation:** optional offline shell if offline reload matters; not a defect for a local-first hosted SPA.

---

## 16. Existing checks re-run (unmodified, at audited SHA)

All executed with the repository's own commands/dependencies; **no check was altered**; all passed:

| Check | Result |
|---|---|
| `tsc -b` (type check) | rc 0 |
| pr19-verify | 62/62 |
| launch-transitions | 14/14 |
| estimate | 26/26 |
| cap (capacity) | 30/30 |
| engine-data | 15 phases / 137 topics / 568 subtopics / 905 h |
| pr11-verify | 242/242 |
| browser smoke | rc 0 |
| pr11-audit | 0 warnings |
| pr9-responsive | 64/64 |
| pr10 | 286/286 |
| pr12 | 140/140 |
| pr13 | 167/167 |
| pr14 | 366/366 |
| pr15 | 52/52 |
| pr16 | 83/83 |
| pr17 | 158/158 |
| pr18 | 81/81 |

**Status: PASS (17/17).** Note: shot-writing test variants were deliberately not run (they would modify tracked `previews/`); their assertions are covered by the equivalent non-writing suites.

---

## 17. Coverage matrix

Every discovered area with its audit status:

| Area (discovered) | Kind | Audit status | Evidence / notes |
|---|---|---|---|
| First launch / welcome / signup / login / steps1-2 / completion | Screens | PASS | discover launch-* shots + first-launch flow + launch-transitions (14/14) |
| Onboarding back/forward & draft resume | Flow | PASS | discover launch-step1-back + reliability draft-saved (#onboardName) |
| Main navigation (side + mobile nav) | Interaction | PASS | sweep keyboard Enter + battery pr9/pr11 + tab rings |
| Home dashboard (stats, topics, focus, catch-up, side tracks) | Screen | PASS | sweep RCHECK + shots + empty states verbatim |
| Plan week/month, day strip, week nav | Screens | PASS | discover plan-week/month + battery pr11/pr12 |
| Session mini-menu (all items) | Interaction | PASS | discover menu flows + interactions2 (Mark in progress → inProgress) |
| Add-session dialog (validate/save/conflict/override) | Dialog | PASS | add-session-validation/saves flows + conflict-contrast probe (6.47) |
| Reschedule dialog + undo banner | Dialog/Flow | PASS | discover reschedule confirm + undo-banner flows (dark+light) |
| Rebalance confirm + undo | Dialog/Flow | PASS | addendum3 (rescheduled→0 after undo) |
| Auto-plan preview + confirm | Dialog/Flow | PASS | interactions2 4→13 sessions |
| Day-load alert / overload messaging | Component | ISSUE (FX-006) | probe2 conflict text counts completed session (225 vs 165) |
| plan-day-summary .over | Component | ISSUE (FX-005) | contrast2 light 1.45 composited |
| Syllabus accordion/search/track/status/extensions | Screen | PASS | interactions2 + statusdbg (17→1 entries) |
| Syllabus topic row inline <details> | Component | ISSUE (FX-008) | discover flow syllabus-details-toggles ok:false ×2; source preventDefault+onOpen |
| Syllabus micro-typography (8px) | Component | ISSUE (FX-009) | probe2 SMALL8 list |
| Topic Learning Hub (tabs/subtopics/videos/resources/notes) | Screens | PASS | hub-* flows ×2 themes + shots |
| Hub status-action buttons & self-assessment chips | Interaction | PASS (presence) | rendered + labeled; clicks not separately exercised (covered by plan/syllabus equivalents) |
| Notes CRUD (create/edit/delete/persist) | Flows | PASS | note-validation/saves flows + addendum3 persist reload |
| Notes filters/search/browse tabs | Screen | PASS | interactions2 track filter 0→0 + statusdbg patterns |
| note-topic-link (light) | Component | ISSUE (FX-002) | probe2 composited 1.59 |
| Notes empty state | Screen | PASS | sweep "No notes yet" + Create Note verified |
| Search palette (open/query/select) | Dialog | PASS | interactions2 results=2 + navigate to hub |
| Notifications popover (Open plan) | Popover | PASS | interactions2 notif-open-plan |
| Progress screen + weekly chart | Screen | PASS | shots + battery pr14/pr15 (366+52 checks) |
| Profile/Settings (theme/export/import/photo/danger) | Screen | PASS | interactions2 (export file, import replace, photo upload+delete) + theme persistence |
| Reset dialogs (progress/workspace) | Dialogs | PASS (open/cancel) | discover reset-progress/workspace shots; final confirm not executed (disposable data available but redundant: import-replace verified state replacement) |
| Sign-in options / auth dialogs | Screens | OUT OF SCOPE | simulated auth — intentional (§14) |
| Feedback dialog (validate/submit/error/retry) | Dialog | OUT OF SCOPE (backend) / frontend PASS | feedback-validation/outcome flows; 404 + honest retry verified |
| Focus timer start/pause/reset/complete | Interaction | PASS | focus-timer flows + interactions2 clock completion toast |
| Responsive 320→1440 + small devices | Sweep | PASS (1 informational FX-012) | sweep.json 10 sizes ×10 screens, overflowX=0 |
| Dark + light themes | Sweep | PASS (4 contrast issues FX-002..005) | probe2 + contrast2 + conflict-contrast composited |
| Keyboard a11y (tab/focus/trap/Escape/reduce-motion) | Sweep | PASS | sweep a11y section |
| Automated contrast sampling (discovery) | Sweep | PARTIAL — superseded | inventory contrast has known sampling artifacts; composited probes are authoritative |
| Reliability: persistence/reload/storage-failure/offline/CLS | Sweep | ISSUE (FX-001) + INFO (FX-014 offline) | reliability2.json + sweep reliability |
| Console cleanliness | Sweep | PASS (FX-013 informational) | inv.console: 1 warning ×2 themes + backend404 ×2 |
| Existing checks (tsc + 16 test suites) | Checks | PASS | all rc=0 at audited SHA |
| Backend/API readiness | — | OUT OF SCOPE | §14 |


**Matrix totals (37 rows):** PASS 26 · PASS (presence-qualified) 1 · ISSUE 6 · PARTIAL (superseded by better evidence) 1 · OUT OF SCOPE 3 · (rows may combine screen+flow areas; all 38 screens individually appear in §3).

---

## 18. NOT VERIFIED (explicitly, and why)

1. **Screen-reader output / semantic AT behavior** — no assistive technology available in the environment (automated DOM/ARIA checks and manual keyboard tests were executed; SR announcements not observed).
2. **Zoom/reflow at 200–400 % and forced-colors/high-contrast modes** — not exercised (responsive matrix covers 320–1440 px only).
3. **Cross-browser rendering** (Firefox/WebKit/Safari) and GPU-composited `backdrop-filter` behavior — Chromium 158 only (FX-010 impact is environment-dependent by definition).
4. **Real-device touch/scroll feel** — emulated viewports only; no physical devices.
5. **Video playback and PDF rendering** — dialogs/controls verified open/validate; actual media decode requires external network (restricted in audit environment).
6. **Reset (progress/workspace) final confirmation execution** — dialogs open/verified/cancel-verified; the destructive confirm click was not executed (equivalent state-replacement path verified via JSON import confirm; no user data at risk either way).
7. **Hub status-action buttons ("Continue learning"/"Reopen topic"/"Mark for review") and self-assessment chips' click effects** — presence/labels verified; equivalent status transitions verified via syllabus/plan menus (register marks these PRESENCE VERIFIED).
8. **Notification permission/native OS notifications** — app does not use the Notification API (N/A, recorded for completeness).

No item above was converted to PASS.

## 19. OUT OF SCOPE (per task definition)

1. Backend/API readiness, endpoints, latency, auth providers (§14).
2. Simulated auth surfaces: "Sign-in options", learner/admin auth dialogs, admin demo submit.
3. Feedback POST behavior (404 in preview) — frontend error path verified as honest.
4. Data correctness of the curriculum content itself (rendering/interaction with it was audited).

## 20. Final integrity check & completion note

**Integrity check (12 points):**

1. Audited SHA recorded: `19b7b7a80a4c43a0c7b12b95fd0cab7fe5a28cd4` — matches origin/main tip at audit time. ✔
2. Working tree contains **no modifications to application source, styles, tokens, features, tests, assertions, config or dependencies**. ✔
3. The **only project-file addition** is this report `LEARNX_COMPREHENSIVE_UI_UX_AUDIT.md` (new file; no existing report/doc overwritten). ✔
4. `node_modules` restored to the committed state (audit-time reification reverted). ✔
5. No commits, no pushes, no pull requests, no merges performed in this audit. ✔
6. No dependencies installed for the audit's benefit; no config/code changed to make a check possible (unsupported checks → §18). ✔
7. Temporary artifacts (probe scripts, JSON evidence, ~100 screenshots) lived outside tracked app files and were deleted after the audit. ✔
8. Tracked `previews/` and `dist/` untouched (shot-writing suites deliberately skipped). ✔
9. Test data was isolated: per-context seeded localStorage keys; existing user data never modified. ✔
10. Existing checks re-run unmodified: 17/17 pass (§16). ✔
11. Findings: 14 unique IDs, one root cause each, every ISSUE carries full evidence fields (§15). ✔
12. No NOT VERIFIED item reported as PASS; no WCAG conformance, readiness percentage, or production-ready claim anywhere in this report. ✔

**Completion note**

- Audited SHA: `19b7b7a80a4c43a0c7b12b95fd0cab7fe5a28cd4`
- Screens/states audited: **38**
- Component types inventoried: **106** (95 UI exports + 11 named app components)
- Actionable elements: **648 instances** (362 unique visible labels)
- Screen status totals: **PASS 30 · ISSUE 5 · OUT OF SCOPE 3** (0 NOT VERIFIED at screen level)
- Coverage matrix totals: PASS 26 · presence-qualified PASS 1 · ISSUE 6 · PARTIAL 1 · OUT OF SCOPE 3 (37 rows)
- Findings by severity: **CRITICAL 0 · HIGH 1 (FX-001) · MEDIUM 6 (FX-002…007) · LOW 3 (FX-008…010) · INFORMATIONAL 4 (FX-011…014)**
- Existing checks: 17/17 passing at the audited SHA
- Report path: `/home/user/learning-app/LEARNX_COMPREHENSIVE_UI_UX_AUDIT.md`
- **No fixes, source changes, commits, pushes, PRs or merges were made — audit only.**
