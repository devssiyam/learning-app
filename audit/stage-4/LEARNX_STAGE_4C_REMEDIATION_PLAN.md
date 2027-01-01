# LearnX — Stage 4C Remediation Plan

## 1. Purpose and boundary
Planning only. Nothing was fixed, and no release verdict is given. Revised after owner review of PR #49.

**Stage boundary:** Stage 5 is backend planning and data preparation. Stage 6 is the implementation of backend integration, authentication and synchronization. The disposition label "D. STAGE 5 / BACKEND DEPENDENCY" means the item is planned in Stage 5; any backend implementation happens in Stage 6.

## 2. Executive summary
19 original Stage 4A findings (17 CONFIRMED, 2 PARTIALLY CONFIRMED) plus 3 verified Stage 4B findings, 22 in total. Severity, all 22: P0 0, P1 4, P2 9, P3 9 (original 19 after 4B: P1 3, P2 8, P3 8; new 3: one each). Changes: S4-05, 06, 13, 14 P2→P3; S4-16 P3→P2. None is resolved on current main. Dispositions: A 15, B 2, C 2, D 1, E 2, F 0. There are 17 remediation tasks and 2 investigations. Start with offline reliability (C-01, C-02), after the small test fix C-11.

## 3. Baseline
- Repository `devssiyam/learning-app`, branch `main`, HEAD `446670f1e246c82dfe8cc9d32efa6a71f8a14ede` (merge of PR #48).
- 4A baseline `3f82e5277866ef39a18f401f555a8988a86f9acb`; 4B validated `ea7e5654abae019f1671b75db765f0010069e73c`.
- Since 4A: four audit documents added. Since 4B validation: the two 4B documents. No application, test, dependency or configuration change.
- Working tree clean before writing.

## 4. Sources and method
`audit/stage-4/`: LEARNX_STAGE_4_FINAL_AUDIT.md, STAGE_4_HANDOFF.md, LEARNX_STAGE_4B_VALIDATION.md, STAGE_4B_HANDOFF.md. 4B governs status and severity. The register was parsed from the 4B report and original severities checked against 4A. The 4B files are identical to those produced in the session that wrote them; all four documents come from Claude in this conversation, so review is not independent. Code relevant to each task was inspected at HEAD; behaviour was not re-run in 4C (application code is unchanged since 4B). A production build was run for chunk sizes. Labels: VERIFIED, LIKELY, UNKNOWN; PROPOSAL marks a suggested approach.

## 5. Inventory and reconciliation
19 original Stage 4A findings (17 CONFIRMED, 2 PARTIALLY CONFIRMED) plus 3 verified Stage 4B findings, 22 in total. Severity, all 22: P0 0, P1 4, P2 9, P3 9 (original 19 after 4B: P1 3, P2 8, P3 8; new 3: one each). Changes: S4-05, 06, 13, 14 P2→P3; S4-16 P3→P2. IDs and titles are unchanged. No missing or duplicate IDs. Overlaps kept separate: S4-02/S4-17 (auth text), S4-01/S4-12/B-NEW-01 (offline), S4-07/B-NEW-02 (drafts), S4-15/B-NEW-03 (contrast). U-1 and U-2 are observations, not findings.

### A. Canonical finding register
| ID | Title | Validation status | Severity (4A → 4B) | Current state | Disposition | Task(s) |
|---|---|---|---|---|---|---|
| S4-01 | App cannot be reloaded or reopened offline | CONFIRMED | P1 → P1 | Unresolved | A. IMPLEMENT | C-02 |
| S4-02 | Account screens look real; any email with a 6+ character password proceeds | CONFIRMED | P1 → P1 | Unresolved | B. IMPLEMENT AFTER PREREQUISITE | C-03 |
| S4-03 | Study days, daily hours and tracks cannot be changed after setup | CONFIRMED | P1 → P1 | Unresolved | A. IMPLEMENT | C-04 |
| S4-04 | A running focus session is lost on reload | CONFIRMED | P2 → P2 | Unresolved | A. IMPLEMENT | C-08 |
| S4-05 | Past dates are accepted for new and rescheduled sessions | CONFIRMED | P2 → P3 | Unresolved | C. INVESTIGATE BEFORE IMPLEMENTATION | INV-01 |
| S4-06 | Only the latest deletion can be undone | CONFIRMED | P2 → P3 | Unresolved | E. DEFER | — |
| S4-07 | Escape discards a typed note without warning | CONFIRMED | P2 → P2 | Unresolved | A. IMPLEMENT | C-06 |
| S4-08 | Global search misses note text after the first 70 characters | CONFIRMED | P2 → P2 | Unresolved | A. IMPLEMENT | C-13 |
| S4-09 | Success and "Saved locally" shown while writes fail | CONFIRMED | P2 → P2 | Unresolved | A. IMPLEMENT | C-05 |
| S4-10 | "Today" is fixed to Asia/Dhaka for every user | CONFIRMED | P2 → P2 | Unresolved | C. INVESTIGATE BEFORE IMPLEMENTATION | INV-02 |
| S4-11 | Feedback always fails without a server endpoint | CONFIRMED | P2 → P2 | Unresolved | D. STAGE 5 / BACKEND DEPENDENCY | C-10 |
| S4-12 | No "No internet connection" state for videos | CONFIRMED | P2 → P2 | Unresolved | A. IMPLEMENT | C-09 |
| S4-13 | Core dependencies are declared as "latest" | PARTIALLY CONFIRMED | P2 → P3 | Unresolved | A. IMPLEMENT | C-15 |
| S4-14 | UI-07 suite fails near month end | CONFIRMED | P2 → P3 | Unresolved | A. IMPLEMENT | C-11 |
| S4-15 | Low contrast on "Saved locally" (light theme, desktop) | CONFIRMED | P3 → P3 | Unresolved | A. IMPLEMENT | C-14 |
| S4-16 | Imported resources are not checked for URL scheme or shape | PARTIALLY CONFIRMED | P3 → P2 | Unresolved | A. IMPLEMENT | C-12 |
| S4-17 | README describes things the app does not do | CONFIRMED | P3 → P3 | Unresolved | B. IMPLEMENT AFTER PREREQUISITE | C-17 |
| S4-18 | A test run rewrites tracked screenshots | CONFIRMED | P3 → P3 | Unresolved | A. IMPLEMENT | C-16 |
| S4-19 | One moderate npm audit advisory | CONFIRMED | P3 → P3 | Unresolved | E. DEFER | — |
| B-NEW-01 | First visit to Syllabus while offline crashes the whole app, and "Try again" does not recover | NEW, VERIFIED | — → P1 | Unresolved | A. IMPLEMENT | C-01 |
| B-NEW-02 | Unsaved Topic Hub note draft is discarded on navigation | NEW, VERIFIED | — → P2 | Unresolved | A. IMPLEMENT | C-07 |
| B-NEW-03 | Small dialog text is below 4.5:1 contrast | NEW, VERIFIED | — → P3 | Unresolved | A. IMPLEMENT | C-14 |

## 6. Disposition by finding
- **S4-01** (A. IMPLEMENT): CONFIRMED, unresolved. Offline use is a stated launch requirement and fails on any reload; no workaround without a network. Evidence: index.html:1; src/main.tsx (no service-worker registration). Confidence High; limit: Cold start was inferred from reload failure; no real device or hosting.
- **S4-02** (B. IMPLEMENT AFTER PREREQUISITE): CONFIRMED, unresolved. Misleading on the first screen, but no data is lost or transmitted. Needs decision DEC-1. Evidence: src/features/onboarding/FirstLaunch.tsx:207; src/app/App.tsx:911. Confidence High; limit: Whether users would rely on it is a judgement, not measured.
- **S4-03** (A. IMPLEMENT): CONFIRMED, unresolved. Blocks adapting the plan, with no workaround for hours or tracks; no data risk, so after offline reliability. Evidence: src/app/App.tsx:894; src/features/onboarding/FirstLaunch.tsx:31. Confidence High; limit: Importing an edited backup can change values; not a user workflow.
- **S4-04** (A. IMPLEMENT): CONFIRMED, unresolved. Silently loses recorded study time in an ordinary situation (reload). Evidence: src/app/App.tsx:354. Confidence High; limit: Expiry while the tab is closed not simulated.
- **S4-05** (C. INVESTIGATE BEFORE IMPLEMENTATION): CONFIRMED, unresolved. Behaviour is verified; whether back-logging is intended is not. Recoverable by rescheduling. Evidence: src/app/App.tsx:598, src/app/App.tsx:638. Confidence High; limit: Back-logging may be wanted.
- **S4-06** (E. DEFER): CONFIRMED, unresolved. Deliberate menu deletes with single-level undo. Reconsider on a user report of lost items, or if bulk or swipe delete is added. Evidence: src/app/App.tsx:610. Confidence High; limit: How often users delete twice within 8 s is unknown.
- **S4-07** (A. IMPLEMENT): CONFIRMED, unresolved. Typed work is lost by an easy accidental action. Evidence: src/app/App.tsx:783. Confidence High; limit: Touch swipe gestures not tested.
- **S4-08** (A. IMPLEMENT): CONFIRMED, unresolved. Notes screen search is a working alternative. Evidence: src/app/App.tsx:565. Confidence High; limit: None significant.
- **S4-09** (A. IMPLEMENT): CONFIRMED, unresolved. False success can lead a user to discard a backup. Needs a storage failure, so not IMMEDIATE. Evidence: src/app/App.tsx:54, src/app/App.tsx:768, src/app/App.tsx:819. Confidence High; limit: Real quota exhaustion not produced.
- **S4-10** (C. INVESTIGATE BEFORE IMPLEMENTATION): CONFIRMED, unresolved. Wrong dates outside Bangladesh if such users are in scope; the audience is undocumented. Evidence: src/app/App.tsx:59. Confidence Medium; limit: Product audience unknown. In a UTC browser a new note was also labelled Dec 30 while Home showed Dec 31.
- **S4-11** (D. STAGE 5 / BACKEND DEPENDENCY): CONFIRMED, unresolved. Delivery needs a server. Hiding the dead entry meanwhile is a small frontend task. Evidence: src/features/feedback/FeedbackDialog.tsx:17. Confidence High; limit: A deployment could set VITE_FEEDBACK_ENDPOINT; none is visible.
- **S4-12** (A. IMPLEMENT): CONFIRMED, unresolved. Owner-stated offline behaviour; small and independent. Evidence: src/features/topic/TopicLearningHub.tsx:143. Confidence Medium; limit: Headless browser; frame appearance not inspected.
- **S4-13** (A. IMPLEMENT): PARTIALLY CONFIRMED, unresolved. Lockfile already protects installs. Evidence: package.json:20. Confidence High; limit: Lockfile-regeneration behaviour was not executed.
- **S4-14** (A. IMPLEMENT): CONFIRMED, unresolved. No user impact, but later UI-07/08/09 checks do not run on some dates, weakening verification of other tasks. Evidence: tests/e2e/ui07-ui08-ui09-verify.mjs:34. Confidence High; limit: Other month boundaries not sampled.
- **S4-15** (A. IMPLEMENT): CONFIRMED, unresolved. Small non-blocking text; AA failure should still be closed. Evidence: src/app/App.tsx:819. Confidence High; limit: None significant.
- **S4-16** (A. IMPLEMENT): PARTIALLY CONFIRMED, unresolved. Needs a crafted or corrupted backup; ordinary exports are not known to trigger it. Evidence: src/app/App.tsx:123. Confidence High; limit: Needs a crafted or corrupted file.
- **S4-17** (B. IMPLEMENT AFTER PREREQUISITE): CONFIRMED, unresolved. Text must describe the result of C-03 and C-04. Evidence: README.md:42. Confidence High; limit: Not every README sentence was tested.
- **S4-18** (A. IMPLEMENT): CONFIRMED, unresolved. Developer friction only. Evidence: tests/e2e/pr27-verify.mjs:11. Confidence High; limit: None.
- **S4-19** (E. DEFER): CONFIRMED, unresolved. DevDependency path only. Reconsider if severity rises, it reaches the bundle, or during C-15 lockfile work. Evidence: package.json (devDependency shadcn). Confidence High; limit: Bundle contents not scanned.
- **B-NEW-01** (A. IMPLEMENT): NEW, VERIFIED, unresolved. An ordinary offline tap replaces the whole app with an error screen that cannot recover offline. Evidence: src/app/App.tsx:33, src/app/App.tsx:837; src/app/ErrorBoundary.tsx:27. Confidence High; limit: Precaching (S4-01) would hide the offline trigger; a failed chunk after a new deployment is inferred, not tested.
- **B-NEW-02** (A. IMPLEMENT): NEW, VERIFIED, unresolved. Typed work is lost by normal navigation. Evidence: src/features/topic/TopicLearningHub.tsx:78. Confidence High; limit: Reload and tab switching inside the Hub not tested.
- **B-NEW-03** (A. IMPLEMENT): NEW, VERIFIED, unresolved. Readability issue close to the AA threshold in dark, further below it in light. Evidence: .dialog-eyebrow, .minutes-hint, search group headings. Confidence High; limit: Not every dialog state was scanned.

### B. Disposition summary
| Disposition | Findings | Count |
|---|---|---|
| A. IMPLEMENT | S4-01, S4-03, S4-04, S4-07, S4-08, S4-09, S4-12, S4-13, S4-14, S4-15, S4-16, S4-18, B-NEW-01, B-NEW-02, B-NEW-03 | 15 |
| B. IMPLEMENT AFTER PREREQUISITE | S4-02, S4-17 | 2 |
| C. INVESTIGATE BEFORE IMPLEMENTATION | S4-05, S4-10 | 2 |
| D. STAGE 5 / BACKEND DEPENDENCY | S4-11 | 1 |
| E. DEFER | S4-06, S4-19 | 2 |
| F. NO REMEDIATION REQUIRED | — | 0 |
| Total |  | 22 |

## 7. Severity versus execution priority
Severity (P0 to P3) is the 4B impact rating. Execution priority weighs data-loss risk, offline reliability, workaround, frequency where known, and uncertainty. Release relevance is a separate input to 4D. No numeric scoring is used. Frequency was not measured.

## 8. Priority assessment
### C. Priority summary
| Execution priority | Findings | Tasks |
|---|---|---|
| IMMEDIATE | 2 | 2 |
| BEFORE RELEASE | 10 | 10 |
| NEXT ITERATION | 8 | 7 |
| DEFERRED | 2 | 0 |
| Total | 22 | 19 |

Per-finding rationale is in section 6.

**B-NEW-01.** The trigger is isolated to Syllabus, the only lazy-loaded screen (VERIFIED by source search and build output). The effect is global: the single boundary replaces the whole app. Local data does not help, because the missing item is code, not data. Recovery needs a page reload with a network; without C-02 an offline reload fails. Priority IMMEDIATE.

**Drafts (S4-07, B-NEW-02).** Both lose typed text, by different mechanisms. **Contrast.** Readability only; NEXT ITERATION.

## 9. Root causes and groupings
- **Grouped: S4-15 + B-NEW-03 (C-14).** Shared `--soft` text colour: VERIFIED for footer value, dialog eyebrows and search headings; LIKELY for the rest. One change and one axe run are safer than two competing colour edits. Risk: the token is widely used.
- **Not grouped: S4-01 and B-NEW-01.** Precaching would hide the offline trigger, but the lazy import and unrecoverable boundary are a separate cause.
- **Not grouped: S4-07 and B-NEW-02.** Different components and state; they only share a PR group.
- **Not grouped: S4-13 and S4-19** (same lockfile, different causes) or **S4-14 and S4-18** (different test files).

## 10. Remediation tasks
### D. Task inventory
| Task | Title | Source | Priority | Class | Release relevance |
|---|---|---|---|---|---|
| C-01 | Open the Syllabus offline without an app-wide error | B-NEW-01 | IMMEDIATE | FRONTEND-ONLY | POTENTIAL RELEASE BLOCKER |
| C-02 | Make the app load and reload offline | S4-01 | IMMEDIATE | FRONTEND-ONLY | POTENTIAL RELEASE BLOCKER |
| C-03 | Replace account-like screens with an honest local entry | S4-02 | BEFORE RELEASE | REQUIREMENT/PRODUCT DECISION REQUIRED | POTENTIAL RELEASE BLOCKER |
| C-04 | Let the learner change study days, daily time and tracks | S4-03 | BEFORE RELEASE | FRONTEND-ONLY | POTENTIAL RELEASE BLOCKER |
| C-05 | Report success only when data was saved | S4-09 | BEFORE RELEASE | FRONTEND-ONLY | REQUIRED FOR AFFECTED CORE WORKFLOW |
| C-06 | Protect the note dialog draft | S4-07 | BEFORE RELEASE | FRONTEND-ONLY | REQUIRED FOR AFFECTED CORE WORKFLOW |
| C-07 | Protect the unsaved Topic Hub draft | B-NEW-02 | BEFORE RELEASE | FRONTEND-ONLY | REQUIRED FOR AFFECTED CORE WORKFLOW |
| C-08 | Keep the focus timer across reload | S4-04 | BEFORE RELEASE | FRONTEND-ONLY | REQUIRED FOR AFFECTED CORE WORKFLOW |
| C-09 | Show "No internet connection" for videos when offline | S4-12 | BEFORE RELEASE | FRONTEND-ONLY | REQUIRED FOR AFFECTED CORE WORKFLOW |
| C-10 | Hide the feedback entry until delivery is configured | S4-11 | BEFORE RELEASE | CROSS-LAYER | IMPORTANT BUT NON-BLOCKING |
| C-11 | Make the UI-07 suite independent of the date | S4-14 | BEFORE RELEASE | FRONTEND-ONLY | IMPORTANT BUT NON-BLOCKING |
| C-12 | Validate imported resources and fields before use | S4-16 | NEXT ITERATION | FRONTEND-ONLY | IMPORTANT BUT NON-BLOCKING |
| C-13 | Search the whole note body | S4-08 | NEXT ITERATION | FRONTEND-ONLY | IMPORTANT BUT NON-BLOCKING |
| C-14 | Bring small muted text to 4.5:1 | S4-15, B-NEW-03 | NEXT ITERATION | FRONTEND-ONLY | IMPORTANT BUT NON-BLOCKING |
| C-15 | Pin direct dependencies to their locked versions | S4-13 | NEXT ITERATION | FRONTEND-ONLY | IMPORTANT BUT NON-BLOCKING |
| C-16 | Keep test runs from changing tracked screenshots | S4-18 | NEXT ITERATION | FRONTEND-ONLY | OPTIONAL / DEFERRED |
| C-17 | Align the README with the released app | S4-17 | NEXT ITERATION | FRONTEND-ONLY | OPTIONAL / DEFERRED |
| INV-01 | Decide whether past-dated sessions are allowed | S4-05 | NEXT ITERATION | REQUIREMENT/PRODUCT DECISION REQUIRED | IMPORTANT BUT NON-BLOCKING |
| INV-02 | Decide which time zone defines "today" | S4-10 | BEFORE RELEASE | REQUIREMENT/PRODUCT DECISION REQUIRED | REQUIRED FOR AFFECTED CORE WORKFLOW |

### C-01 — Open the Syllabus offline without an app-wide error
1. **Task:** C-01, Open the Syllabus offline without an app-wide error
2. **Source findings:** B-NEW-01
3. **Verified problem:** First Syllabus visit while offline shows the full error screen; Try again fails even after reconnecting (E1, 4B).
4. **Impact:** Core screen and all navigation are lost until a reload, which itself fails offline.
5. **Technical context:** VERIFIED: CurriculumScreen is the only lazy() import (src/app/App.tsx:33), built as a separate 12.71 kB chunk (4.49 kB gzip). Curriculum data is already in the main bundle. The only ErrorBoundary wraps the whole app (src/main.tsx). React keeps a rejected lazy import, so resetting the boundary cannot recover.
6. **Priority:** IMMEDIATE. An ordinary offline tap replaces the whole app with an error screen that cannot recover offline.
7. **Source severity:** B-NEW-01: — → P1
8. **Objective:** The Syllabus renders offline once the app has loaded.
9. **Approach:** PROPOSAL: import CurriculumScreen statically and remove its Suspense fallback. It removes the failing request for about 4.5 kB gzip. A per-view boundary is an alternative only if code splitting must stay.
10. **Expected areas:** src/app/App.tsx
11. **In scope:** Loading of the Syllabus screen.
12. **Out of scope:** Service worker (C-02), Syllabus design, boundary redesign.
13. **Dependencies:** None.
14. **Acceptance criteria:**
    - Online load, then offline, then first Syllabus visit renders the phase list.
    - No "Something went wrong" screen and no console error.
    - Deep link #/curriculum online still works; build passes.
15. **Verification:** Browser offline test on a production build; existing Syllabus and search suites.
16. **Regression risks:** Initial bundle grows slightly; .curriculum-loading style and tests waiting on it may need attention.
17. **Completion evidence:** New offline test that fails before and passes after; build size before and after.
18. **Complexity:** S
- **Class / release relevance:** FRONTEND-ONLY / POTENTIAL RELEASE BLOCKER

### C-02 — Make the app load and reload offline
1. **Task:** C-02, Make the app load and reload offline
2. **Source findings:** S4-01
3. **Verified problem:** Offline reload fails with ERR_INTERNET_DISCONNECTED; no service worker or manifest.
4. **Impact:** The app cannot be opened without a network.
5. **Technical context:** VERIFIED: Vite build with hashed assets and three local fonts; user data is already local. UNKNOWN: hosting platform, base path, cache headers.
6. **Priority:** IMMEDIATE. Offline use is a stated launch requirement and fails on any reload; no workaround without a network.
7. **Source severity:** S4-01: P1 → P1
8. **Objective:** After one successful online visit, the app shell and locally available routes and data work offline, including after a reload.
9. **Approach:** PROPOSAL: a service worker that precaches the build output, plus a manifest. A small hand-written worker with a build-generated file list avoids a dependency; a maintained plugin is the alternative if that proves fragile. Decide in the PR.
10. **Expected areas:** index.html, src/main.tsx, vite.config.ts, new worker and manifest files
11. **In scope:** App shell, bundled JavaScript, CSS, fonts and icons, all app routes, update handling.
12. **Out of scope:** Caching YouTube videos or other external resources, data storage changes, sync.
13. **Dependencies:** Hosting facts needed before release verification, not before development.
14. **Acceptance criteria:**
    - Precondition for every offline check: the app was loaded online once and the service worker is installed and active. A first-ever visit without a network is not expected to work.
    - App shell: starting, reloading and reopening offline renders the app with its styles, fonts and icons.
    - Local routes: Home, Plan, Syllabus, Notes, Progress, Settings and a Topic Hub deep link each render offline, by navigation and by reload.
    - Local data: saved sessions, notes and progress can be read and changed offline and are still present after a reload. PDFs stored on the device open offline (to be verified; the file bytes are in IndexedDB).
    - External resources (YouTube videos and "Open on YouTube", external links, PDFs referenced by a remote URL, feedback submission) need a network and are not expected to work offline. Trying them offline must not crash the app or remove the saved item. The video message itself is C-09.
    - A new deployment is picked up without losing stored data or leaving a mixed old/new shell.
    - Installing or updating the worker leaves localStorage and IndexedDB content unchanged.
15. **Verification:** Offline/online browser tests; two-build update test; check on the real host.
16. **Regression risks:** Stale shell after release; worker interfering with existing tests; cache growth.
17. **Completion evidence:** Offline and update test results on a production build, and one deployed-host check.
18. **Complexity:** M (hosting and update behaviour are uncertain)
- **Class / release relevance:** FRONTEND-ONLY / POTENTIAL RELEASE BLOCKER

### C-03 — Replace account-like screens with an honest local entry
1. **Task:** C-03, Replace account-like screens with an honest local entry
2. **Source findings:** S4-02
3. **Verified problem:** Any invented email and password proceeds through Create account or Log in; nothing is stored and no account exists.
4. **Impact:** Users may believe they have an account and a backup.
5. **Technical context:** VERIFIED: onboarding goes to setup from the auth screen (src/features/onboarding/FirstLaunch.tsx:207); Settings has a sign-in dialog with provider and admin options (src/app/App.tsx:911). entryMethod values demo, signin, signup already exist in stored state.
6. **Priority:** BEFORE RELEASE. Misleading on the first screen, but no data is lost or transmitted. Needs decision DEC-1.
7. **Source severity:** S4-02: P1 → P1
8. **Objective:** No screen presents a fake account or login as real. A local-only preview says it is one; the login-enabled production release uses real authentication.
9. **Approach:** PROPOSAL for any build published without real authentication (a local-only preview): one "Use on this device" entry, no password field or Admin tab, and a plain statement that this is a preview, no account is created and data stays in this browser. Keep stored entryMethod values readable. This task does not build authentication and does not by itself make the app ready for the login-enabled production release.
10. **Expected areas:** src/features/onboarding/FirstLaunch.tsx, src/app/App.tsx
11. **In scope:** Welcome, auth step, Settings sign-in entry, preview labelling.
12. **Out of scope:** Real authentication, synchronization and the account data model (planned in Stage 5, implemented in Stage 6).
13. **Dependencies:** DEC-1 (unresolved): whether a local-only preview is published, or publication waits for the login-enabled production release (Stage 6).
14. **Acceptance criteria:**
    - In a build without real authentication, no password input exists.
    - That build has no wording that creates, signs in to or implies an account, and states that it is a local-only preview.
    - An existing onboarding draft on the auth step and existing users still load.
15. **Verification:** Onboarding journey tests, draft resume, keyboard and both themes.
16. **Regression risks:** Draft migration and onboarding suites that drive the auth step.
17. **Completion evidence:** Screens of each changed step and passing updated suites, with test changes justified.
18. **Complexity:** M
- **Class / release relevance:** REQUIREMENT/PRODUCT DECISION REQUIRED / POTENTIAL RELEASE BLOCKER

### C-04 — Let the learner change study days, daily time and tracks
1. **Task:** C-04, Let the learner change study days, daily time and tracks
2. **Source findings:** S4-03
3. **Verified problem:** Settings has no preference controls; daily minutes is fixed at 180 and tracks are preset.
4. **Impact:** Plans and totals cannot match the learner; messages point to controls that do not exist.
5. **Technical context:** VERIFIED: state already holds availableDays, restDays, dailyMinutes (30 to 480), activeTracks, pausedTracks, trackAllocation (src/app/App.tsx:78-124); Auto-plan and Rebalance already read them (src/app/App.tsx:634-740). fullstack is always kept active.
6. **Priority:** BEFORE RELEASE. Blocks adapting the plan, with no workaround for hours or tracks; no data risk, so after offline reliability.
7. **Source severity:** S4-03: P1 → P1
8. **Objective:** These preferences can be viewed, changed and persisted after onboarding.
9. **Approach:** PROPOSAL: a Learning Preferences section in Settings writing through the existing update path, keeping restDays consistent with availableDays. Changes apply to future planning only.
10. **Expected areas:** src/app/App.tsx
11. **In scope:** Study days, daily minutes, active and paused side tracks.
12. **Out of scope:** Editing allocation percentages or target date (optional later), onboarding redesign, rewriting existing sessions.
13. **Dependencies:** None technical.
14. **Acceptance criteria:**
    - At least one study day is required; minutes are limited to 30 to 480.
    - Values persist after reload and appear in export.
    - Auto-plan uses the new days, minutes and tracks.
    - Existing and completed sessions are unchanged.
    - The Rebalance and all-complete messages lead to a control that exists.
15. **Verification:** Browser tests per field, boundary values, reload, Auto-plan; keyboard, 320px, both themes.
16. **Regression risks:** Progress totals change when tracks change; overload warnings on existing days.
17. **Completion evidence:** Before/after plan preview and passing suites.
18. **Complexity:** L (several consumers of these fields)
- **Class / release relevance:** FRONTEND-ONLY / POTENTIAL RELEASE BLOCKER

### C-05 — Report success only when data was saved
1. **Task:** C-05, Report success only when data was saved
2. **Source findings:** S4-09
3. **Verified problem:** With writes failing, "Backup restored" and "Study session added" appear and the footer still says "Saved locally"; the import is gone after reload.
4. **Impact:** A user may trust an unsaved change or delete a backup.
5. **Technical context:** VERIFIED: persistState returns a boolean and raises one failure toast per streak (src/app/App.tsx:54); confirmImport and add actions toast success without it (src/app/App.tsx:768); footer text is static (src/app/App.tsx:819). LIKELY: persistence runs after the state update, so actions cannot currently see the result.
6. **Priority:** BEFORE RELEASE. False success can lead a user to discard a backup. Needs a storage failure, so not IMMEDIATE.
7. **Source severity:** S4-09: P2 → P2
8. **Objective:** No success claim when the write failed, and the unsaved state stays visible.
9. **Approach:** PROPOSAL: expose the last write result as state for the footer; have success messages respect it; for import, write first and report the result. Keep the current in-memory behaviour.
10. **Expected areas:** src/app/App.tsx
11. **In scope:** Success messages and save indicator.
12. **Out of scope:** Storage engine change, retry queue, IndexedDB migration.
13. **Dependencies:** None.
14. **Acceptance criteria:**
    - With setItem failing, no success toast appears for import, add session or save note.
    - Footer shows an unsaved state and returns to saved after a successful write.
    - The blocked unreadable-data mode behaves the same way.
15. **Verification:** Fault-injection browser tests; existing data-safety suite.
16. **Regression risks:** Duplicate or missing toasts; the recovery backup logic must not change.
17. **Completion evidence:** Fault-injection test results.
18. **Complexity:** M
- **Class / release relevance:** FRONTEND-ONLY / REQUIRED FOR AFFECTED CORE WORKFLOW

### C-06 — Protect the note dialog draft
1. **Task:** C-06, Protect the note dialog draft
2. **Source findings:** S4-07
3. **Verified problem:** Escape, outside click or Back closes the note dialog and drops typed text.
4. **Impact:** Written work is lost.
5. **Technical context:** VERIFIED: closing calls setNoteOpen (src/app/App.tsx:910); popstate also closes dialogs (src/app/App.tsx:268); openNewNote clears fields (src/app/App.tsx:783).
6. **Priority:** BEFORE RELEASE. Typed work is lost by an easy accidental action.
7. **Source severity:** S4-07: P2 → P2
8. **Objective:** Unsaved changes are never dropped without an explicit choice.
9. **Approach:** PROPOSAL: compare with the opening values and confirm discard using the existing alert dialog, or keep the draft for reopening. Cover the Back path.
10. **Expected areas:** src/app/App.tsx
11. **In scope:** Create and edit in this dialog.
12. **Out of scope:** Topic Hub editor (C-07), autosave redesign.
13. **Dependencies:** None.
14. **Acceptance criteria:**
    - Escape, outside click and Back with changes do not silently lose text.
    - Unchanged or empty dialog closes immediately.
    - Focus returns correctly.
15. **Verification:** Browser tests for three close paths, create and edit; keyboard.
16. **Regression risks:** Back navigation and focus return; existing note suites.
17. **Completion evidence:** Tests for each path.
18. **Complexity:** S
- **Class / release relevance:** FRONTEND-ONLY / REQUIRED FOR AFFECTED CORE WORKFLOW

### C-07 — Protect the unsaved Topic Hub draft
1. **Task:** C-07, Protect the unsaved Topic Hub draft
2. **Source findings:** B-NEW-02
3. **Verified problem:** A new Hub note is lost when navigating away.
4. **Impact:** Written work is lost by normal navigation.
5. **Technical context:** VERIFIED: drafts are excluded from autosave (draftNew, src/features/topic/TopicLearningHub.tsx:61) and live in component state; existing notes flush on change (src/features/topic/TopicLearningHub.tsx:58).
6. **Priority:** BEFORE RELEASE. Typed work is lost by normal navigation.
7. **Source severity:** B-NEW-02: — → P2
8. **Objective:** An unsaved new draft is preserved across in-app navigation, with explicit Save and Cancel unchanged. Leaving never creates a note.
9. **Approach:** PROPOSAL: hold the unsaved draft (title, body, subtopic) per topic in state that outlives the Topic Hub, and restore it on return. Saving it as a note on leave is not part of this task and would need explicit owner approval.
10. **Expected areas:** src/features/topic/TopicLearningHub.tsx, src/app/App.tsx
11. **In scope:** New-note draft in the Hub, for in-app navigation.
12. **Out of scope:** Existing-note autosave, editor redesign, keeping drafts across reload or tab close.
13. **Dependencies:** None.
14. **Acceptance criteria:**
    - After leaving by bottom navigation, Back, Hub tab switch or another topic and returning, the draft text and subtopic are restored.
    - Each topic shows only its own draft.
    - No note is created or saved until the user presses Save.
    - Save creates exactly one note and clears the draft; Cancel discards it.
    - Opening an existing note does not silently drop the draft.
    - Reset and import clear held drafts.
15. **Verification:** Browser navigation tests, tab switching, reload behaviour recorded.
16. **Regression risks:** Duplicate notes; autosave flush order; a draft shown under the wrong topic.
17. **Completion evidence:** Navigation tests.
18. **Complexity:** M
- **Class / release relevance:** FRONTEND-ONLY / REQUIRED FOR AFFECTED CORE WORKFLOW

### C-08 — Keep the focus timer across reload
1. **Task:** C-08, Keep the focus timer across reload
2. **Source findings:** S4-04
3. **Verified problem:** A running timer returns to 45:00 after reload.
4. **Impact:** Study time goes unrecorded.
5. **Technical context:** VERIFIED: the deadline exists only inside the interval effect (src/app/App.tsx:354); completion creates a session with FOCUS_DEFAULT_MIN.
6. **Priority:** BEFORE RELEASE. Silently loses recorded study time in an ordinary situation (reload).
7. **Source severity:** S4-04: P2 → P2
8. **Objective:** A running or paused timer survives reload and is recorded exactly once.
9. **Approach:** PROPOSAL: store deadline or paused remainder under a separate local key and reconcile on load. Owner decides how to treat a deadline that passed while closed.
10. **Expected areas:** src/app/App.tsx
11. **In scope:** Timer persistence and completion.
12. **Out of scope:** Custom durations, track choice, background notifications.
13. **Dependencies:** None technical.
14. **Acceptance criteria:**
    - Reload keeps remaining time within 2 seconds.
    - Expiry while closed follows the decided rule and logs at most one session.
    - Reset and import clear the stored timer.
    - Two tabs do not log twice.
15. **Verification:** Controlled-clock browser tests; cross-tab test.
16. **Regression risks:** Double logging; interaction with reset.
17. **Completion evidence:** Tests for reload, expiry and two tabs.
18. **Complexity:** M
- **Class / release relevance:** FRONTEND-ONLY / REQUIRED FOR AFFECTED CORE WORKFLOW

### C-09 — Show "No internet connection" for videos when offline
1. **Task:** C-09, Show "No internet connection" for videos when offline
2. **Source findings:** S4-12
3. **Verified problem:** Offline, the video dialog shows the title and "Open on YouTube" with no explanation.
4. **Impact:** The user cannot tell why the video does not play.
5. **Technical context:** VERIFIED: the iframe is rendered whenever a video is selected (src/features/topic/TopicLearningHub.tsx:145). No online/offline handling exists.
6. **Priority:** BEFORE RELEASE. Owner-stated offline behaviour; small and independent.
7. **Source severity:** S4-12: P2 → P2
8. **Objective:** Offline users see the stated message.
9. **Approach:** PROPOSAL: subscribe to online/offline events and show the message instead of the iframe. navigator.onLine can report true without real access; record that limit.
10. **Expected areas:** src/features/topic/TopicLearningHub.tsx
11. **In scope:** Video dialog.
12. **Out of scope:** Video download or caching, link and PDF resources.
13. **Dependencies:** None. Reload-offline coverage comes from C-02.
14. **Acceptance criteria:**
    - Offline open shows "No internet connection" and no iframe.
    - Reconnecting while open restores the player.
    - The message is announced to assistive technology.
15. **Verification:** Offline/online browser test.
16. **Regression risks:** Dialog focus handling.
17. **Completion evidence:** Test results.
18. **Complexity:** S
- **Class / release relevance:** FRONTEND-ONLY / REQUIRED FOR AFFECTED CORE WORKFLOW

### C-10 — Hide the feedback entry until delivery is configured
1. **Task:** C-10, Hide the feedback entry until delivery is configured
2. **Source findings:** S4-11
3. **Verified problem:** Sending always fails without an endpoint, with an honest error.
4. **Impact:** A visible action cannot succeed.
5. **Technical context:** VERIFIED: ENDPOINT comes from configuration with a /api/feedback default (src/features/feedback/FeedbackDialog.tsx:17).
6. **Priority:** BEFORE RELEASE. Delivery needs a server. Hiding the dead entry meanwhile is a small frontend task.
7. **Source severity:** S4-11: P2 → P2
8. **Objective:** No entry is offered that cannot work.
9. **Approach:** PROPOSAL: show the entry only when VITE_FEEDBACK_ENDPOINT is set. If the owner configures an endpoint instead, drop this task. Delivery is planned in Stage 5; backend integration is implemented in Stage 6.
10. **Expected areas:** src/features/feedback/FeedbackDialog.tsx, src/app/App.tsx
11. **In scope:** Entry visibility.
12. **Out of scope:** Endpoint, payload contract, backend.
13. **Dependencies:** DEC-2: hide, or provide an endpoint.
14. **Acceptance criteria:**
    - Unconfigured build shows no feedback entry.
    - Configured build shows it and keeps current error handling.
15. **Verification:** Builds with and without the variable; existing tests that open the dialog.
16. **Regression risks:** Existing suites expecting the button.
17. **Completion evidence:** Both build results.
18. **Complexity:** S
- **Class / release relevance:** CROSS-LAYER / IMPORTANT BUT NON-BLOCKING

### C-11 — Make the UI-07 suite independent of the date
1. **Task:** C-11, Make the UI-07 suite independent of the date
2. **Source findings:** S4-14
3. **Verified problem:** A temporary copy passed 84 checks with clock 2026-12-14 and failed with 2026-12-31.
4. **Impact:** Regression checks are skipped on some dates.
5. **Technical context:** VERIFIED: seeds derive from the real date (tests/e2e/ui07-ui08-ui09-verify.mjs:34).
6. **Priority:** BEFORE RELEASE. No user impact, but later UI-07/08/09 checks do not run on some dates, weakening verification of other tasks.
7. **Source severity:** S4-14: P2 → P3
8. **Objective:** The suite gives the same result on any run date.
9. **Approach:** PROPOSAL: fix both the test date and the browser clock; keep assertions.
10. **Expected areas:** tests/e2e/ui07-ui08-ui09-verify.mjs
11. **In scope:** This suite.
12. **Out of scope:** Application code, weakening assertions.
13. **Dependencies:** None.
14. **Acceptance criteria:**
    - Passes when run on any date, including month end.
    - Number of checks is not reduced.
15. **Verification:** Run with mid-month and month-end clocks.
16. **Regression risks:** Fixed clock could hide real date bugs; keep one boundary case.
17. **Completion evidence:** Both run logs.
18. **Complexity:** S
- **Class / release relevance:** FRONTEND-ONLY / IMPORTANT BUT NON-BLOCKING

### C-12 — Validate imported resources and fields before use
1. **Task:** C-12, Validate imported resources and fields before use
2. **Source findings:** S4-16
3. **Verified problem:** A non-string resource title is accepted and crashes the Resources tab; a javascript: URL is kept but React blocked it.
4. **Impact:** An accepted file can leave a repeatable crash.
5. **Technical context:** VERIFIED: resources are filtered only for presence of id, topicId, title (src/app/App.tsx:123); URL protocol is checked only when adding (src/features/topic/TopicLearningHub.tsx:88).
6. **Priority:** NEXT ITERATION. Needs a crafted or corrupted backup; ordinary exports are not known to trigger it.
7. **Source severity:** S4-16: P3 → P2
8. **Objective:** Invalid resources are dropped or repaired during normalisation.
9. **Approach:** PROPOSAL: type and protocol checks in normalizeState, following the notes and sessions handling. Preserve every valid entry, including PDF entries.
10. **Expected areas:** src/app/App.tsx
11. **In scope:** Resource validation on load and import.
12. **Out of scope:** Schema version change, claims of script exploitation (not demonstrated).
13. **Dependencies:** None.
14. **Acceptance criteria:**
    - Crafted title and URL cases do not crash and are not rendered.
    - A current export round-trips with no loss.
    - PDF resources keep their file link.
15. **Verification:** Import tests with crafted and real exports.
16. **Regression risks:** normalizeState also runs on stored data: an over-strict rule would delete user resources.
17. **Completion evidence:** Round-trip comparison and crafted-file tests.
18. **Complexity:** M
- **Class / release relevance:** FRONTEND-ONLY / IMPORTANT BUT NON-BLOCKING

### C-13 — Search the whole note body
1. **Task:** C-13, Search the whole note body
2. **Source findings:** S4-08
3. **Verified problem:** A word at about position 120 is not found in global search.
4. **Impact:** A user may think a note is missing.
5. **Technical context:** VERIFIED: description is n.body.slice(0,70) and is what gets indexed (src/app/App.tsx:565).
6. **Priority:** NEXT ITERATION. Notes screen search is a working alternative.
7. **Source severity:** S4-08: P2 → P2
8. **Objective:** Any word in a note body finds the note.
9. **Approach:** PROPOSAL: add the full body to the item keywords; keep the short preview. Check how the command component matches long keywords.
10. **Expected areas:** src/app/App.tsx
11. **In scope:** Note search index.
12. **Out of scope:** Ranking redesign, other search layers.
13. **Dependencies:** None.
14. **Acceptance criteria:**
    - A word at the end of a long note returns that note.
    - Preview length unchanged.
15. **Verification:** Browser test; large-note check.
16. **Regression risks:** Noisier fuzzy matches.
17. **Completion evidence:** Test result.
18. **Complexity:** S
- **Class / release relevance:** FRONTEND-ONLY / IMPORTANT BUT NON-BLOCKING

### C-14 — Bring small muted text to 4.5:1
1. **Task:** C-14, Bring small muted text to 4.5:1
2. **Source findings:** S4-15, B-NEW-03
3. **Verified problem:** Footer 3.58:1; dialog text 3.26 to 3.58:1 light and 4.3 to 4.4:1 dark.
4. **Impact:** Small text is hard to read.
5. **Technical context:** VERIFIED: light --soft is #7A8B84, the measured footer colour; dialog eyebrows (src/styles/pr26.css:695) and search headings (src/styles/v8.css:109) use var(--soft). LIKELY: the other failing dialog text shares it. --soft is used in many rules and declared in several stylesheets.
6. **Priority:** NEXT ITERATION. Small non-blocking text; AA failure should still be closed. Readability issue close to the AA threshold in dark, further below it in light.
7. **Source severity:** S4-15: P3 → P3; B-NEW-03: — → P3
8. **Objective:** All reported text meets 4.5:1 in both themes.
9. **Approach:** PROPOSAL: either adjust --soft in every declaration, or move only failing text to --muted. Prefer the second if a token change shifts too much UI. Green Gradient unchanged.
10. **Expected areas:** src/styles/
11. **In scope:** Failing text colours.
12. **Out of scope:** Palette redesign, gradient, layout.
13. **Dependencies:** None.
14. **Acceptance criteria:**
    - axe reports no contrast violation on the footer and listed dialogs in both themes.
    - Green Gradient and accent values unchanged.
15. **Verification:** axe on dialogs after animation, both themes, 320 and 1280; existing contrast suite.
16. **Regression risks:** Wide visual effect of a token change; cascade overrides.
17. **Completion evidence:** axe output and screenshots.
18. **Complexity:** S
- **Class / release relevance:** FRONTEND-ONLY / IMPORTANT BUT NON-BLOCKING

### C-15 — Pin direct dependencies to their locked versions
1. **Task:** C-15, Pin direct dependencies to their locked versions
2. **Source findings:** S4-13
3. **Verified problem:** Core packages are declared "latest". The lockfile still pins installs.
4. **Impact:** Lockfile regeneration could jump versions.
5. **Technical context:** VERIFIED: 8 direct packages are declared "latest" (locked: react 19.3.1, react-dom 19.3.1, vite 8.4.4, typescript 7.0.2, @vitejs/plugin-react 6.3.1, @types/node 26.6.12, @types/react 19.3.4, @types/react-dom 19.3.0); 10 use caret ranges; shadcn is already exact. Caret ranges allow newer compatible releases, so they do not pin a version.
6. **Priority:** NEXT ITERATION. Lockfile already protects installs.
7. **Source severity:** S4-13: P2 → P3
8. **Objective:** Regenerating the lockfile does not change any direct dependency version.
9. **Approach:** PROPOSAL: declare exact versions (no ^ or ~) equal to the currently locked ones for all direct dependencies, and keep installing with npm ci from the committed lockfile. Including the caret ranges goes beyond the "latest" entries in S4-13, because otherwise they could still move. LIMIT: exact direct versions do not pin transitive dependencies; only the committed lockfile does, so it should not be deleted and regenerated without reviewing the diff.
10. **Expected areas:** package.json, package-lock.json
11. **In scope:** Version declarations of direct dependencies.
12. **Out of scope:** Version upgrades, new packages.
13. **Dependencies:** None.
14. **Acceptance criteria:**
    - No "latest", ^ or ~ remains in dependencies or devDependencies.
    - Every declared version equals the version locked before the change.
    - Resolved versions in the lockfile, direct and transitive, are unchanged.
    - npm ci and build pass.
15. **Verification:** Lockfile diff, npm ci, build, suites.
16. **Regression risks:** Accidental upgrades.
17. **Completion evidence:** Lockfile diff.
18. **Complexity:** S
- **Class / release relevance:** FRONTEND-ONLY / IMPORTANT BUT NON-BLOCKING

### C-16 — Keep test runs from changing tracked screenshots
1. **Task:** C-16, Keep test runs from changing tracked screenshots
2. **Source findings:** S4-18
3. **Verified problem:** pr27-verify changes 37 tracked files.
4. **Impact:** Accidental binary commits.
5. **Technical context:** VERIFIED: output path set in tests/e2e/pr27-verify.mjs:11.
6. **Priority:** NEXT ITERATION. Developer friction only.
7. **Source severity:** S4-18: P3 → P3
8. **Objective:** Working tree stays clean after tests.
9. **Approach:** PROPOSAL: write to a temporary directory, as newer suites do; keep reference images.
10. **Expected areas:** tests/e2e/pr27-verify.mjs
11. **In scope:** Output location.
12. **Out of scope:** Deleting existing screenshots.
13. **Dependencies:** None.
14. **Acceptance criteria:**
    - git status is clean after the run.
    - Suite checks unchanged and passing.
15. **Verification:** Run suite, then git status.
16. **Regression risks:** Docs that expect regenerated images.
17. **Completion evidence:** Clean status output.
18. **Complexity:** S
- **Class / release relevance:** FRONTEND-ONLY / OPTIONAL / DEFERRED

### C-17 — Align the README with the released app
1. **Task:** C-17, Align the README with the released app
2. **Source findings:** S4-17
3. **Verified problem:** README describes a Demo choice, preferences, preview and other features that are absent.
4. **Impact:** Misleads reviewers and future work.
5. **Technical context:** VERIFIED: README.md:42 and following.
6. **Priority:** NEXT ITERATION. Text must describe the result of C-03 and C-04.
7. **Source severity:** S4-17: P3 → P3
8. **Objective:** Every feature claim is observable.
9. **Approach:** PROPOSAL: edit after C-03 and C-04 settle the behaviour.
10. **Expected areas:** README.md
11. **In scope:** Documentation.
12. **Out of scope:** Building features to match the README.
13. **Dependencies:** C-03, C-04.
14. **Acceptance criteria:**
    - Each described screen and control exists.
    - The README states whether a build is a local-only preview or the login-enabled release, and claims no account feature that is not implemented.
15. **Verification:** Manual walkthrough.
16. **Regression risks:** None to runtime.
17. **Completion evidence:** Checklist of claims against screens.
18. **Complexity:** S
- **Class / release relevance:** FRONTEND-ONLY / OPTIONAL / DEFERRED

## 11. Investigation tasks
### INV-01 — Decide whether past-dated sessions are allowed
- **Source:** S4-05 (P2 → P3) · **Priority:** NEXT ITERATION · **Class:** REQUIREMENT/PRODUCT DECISION REQUIRED · **Release relevance:** IMPORTANT BUT NON-BLOCKING
- **Unresolved question:** Is back-logging past study intended?
- **Why evidence is insufficient:** Reschedule sets a minimum of today on the input, Add session does not, and no requirement exists.
- **Inspection and evidence to collect:** Owner answer; review of how missed past sessions appear in Progress.
- **Possible outcomes:** (a) Reject past dates on both paths; (b) allow Add as a completed back-log entry; (c) leave as is.
- **Exit criteria:** Decision recorded. Create a task only for (a) or (b), with acceptance tests.

### INV-02 — Decide which time zone defines "today"
- **Source:** S4-10 (P2 → P2) · **Priority:** BEFORE RELEASE · **Class:** REQUIREMENT/PRODUCT DECISION REQUIRED · **Release relevance:** REQUIRED FOR AFFECTED CORE WORKFLOW
- **Unresolved question:** Are users outside Bangladesh in scope?
- **Why evidence is insufficient:** Asia/Dhaka is hard-coded (src/app/App.tsx:59 and in FirstLaunch); audience is not documented.
- **Inspection and evidence to collect:** Owner answer; list every date derivation, including note date labels, and the tests that assume Dhaka.
- **Possible outcomes:** (a) Keep Dhaka and record as accepted; (b) use the device zone, with rules for stored date strings.
- **Exit criteria:** Decision recorded. For (b), define an implementation task covering both files and tests.

## 12. Frontend, cross-layer, backend
### F. Breakdown
| Class | Tasks |
|---|---|
| FRONTEND-ONLY | C-01, C-02, C-04, C-05, C-06, C-07, C-08, C-09, C-11, C-12, C-13, C-14, C-15, C-16, C-17 |
| CROSS-LAYER | C-10 |
| BACKEND-DEPENDENT | — |
| REQUIREMENT/PRODUCT DECISION REQUIRED | C-03, INV-01, INV-02 |

S4-11 is the only finding whose primary disposition is backend. No task is purely backend-dependent.

## 13. Stage 5 and Stage 6 dependency register
| Item | Related | Stage 5: planning and data preparation | Stage 6: implementation |
|---|---|---|---|
| Authentication and synchronization | S4-02 | How is existing local data kept when accounts arrive? What data must be prepared? | Real account creation, login and synchronization |
| Feedback delivery | S4-11 | Where should feedback go, and who receives it? | Endpoint integration |

No contracts or schemas are proposed.

## 14. Dependency matrix
### E.
| Task ID | Priority | Depends on | Independent? | Reason |
|---|---|---|---|---|
| C-01 | IMMEDIATE | — | Yes | Self-contained import change |
| C-02 | IMMEDIATE | — | Yes | Host facts needed only for release verification |
| C-03 | BEFORE RELEASE | DEC-1 | No | Product decision |
| C-04 | BEFORE RELEASE | — | Yes | State fields exist |
| C-05 | BEFORE RELEASE | — | Yes |  |
| C-06 | BEFORE RELEASE | — | Yes |  |
| C-07 | BEFORE RELEASE | — | Yes | Different component from C-06 |
| C-08 | BEFORE RELEASE | — | Yes | Closed-expiry rule decided within task |
| C-09 | BEFORE RELEASE | — | Yes |  |
| C-10 | BEFORE RELEASE | DEC-2 | No | Hide or configure |
| C-11 | BEFORE RELEASE | — | Yes | Test only |
| C-12 | NEXT ITERATION | — | Yes |  |
| C-13 | NEXT ITERATION | — | Yes |  |
| C-14 | NEXT ITERATION | — | Yes |  |
| C-15 | NEXT ITERATION | — | Yes |  |
| C-16 | NEXT ITERATION | — | Yes |  |
| C-17 | NEXT ITERATION | C-03, C-04 | No | Describes their result |
| INV-01 | NEXT ITERATION | Owner answer | No |  |
| INV-02 | BEFORE RELEASE | Owner answer | No |  |

**Shared-file caution:** C-01, C-03, C-04, C-05, C-06, C-07, C-08, C-10, C-12 and C-13 edit `src/app/App.tsx`, which has very long lines. Merge them one at a time. C-07 and C-09 share the Topic Hub file. Others can run in parallel.

## 15. Recommended sequence
| # | Task | Why here | Prerequisite | Exit condition |
|---|---|---|---|---|
| 1 | C-11 | Cheap; restores a skipped regression suite (recommended, not required) | — | Suite passes on any date |
| 2 | C-01 | Worst verified failure, small change | — | Offline Syllabus test passes |
| 3 | C-02 | Completes offline reliability | — | Offline reload and update tests pass |
| 4 | C-05 | Makes save feedback trustworthy before more data features | — | Fault tests pass |
| 5 | C-06 | Draft protection | — | Three close paths safe |
| 6 | C-07 | Draft protection in the Hub | — | Navigation tests pass |
| 7 | C-08 | Study-time protection | — | Reload and two-tab tests pass |
| 8 | C-04 | Largest change; follows data-safety work | — | Preference tests pass |
| 9 | C-03 | When DEC-1 is answered; may move earlier | DEC-1 | No false account claim |
| 10 | C-09 | Small offline message | — | Offline video test passes |
| 11 | C-10 | Small | DEC-2 | No dead entry |
| 12 | INV-02 | Owner question; ask now, act when answered | Answer | Decision recorded |
| 13 | C-12 | Import hardening | — | Round-trip unchanged |
| 14 | C-13 | Search | — | Late-word test passes |
| 15 | C-14 | Contrast | — | axe clean |
| 16 | C-15 | Dependency pinning | — | Lockfile versions unchanged |
| 17 | C-16 | Test hygiene | — | Clean tree |
| 18 | INV-01 | Low impact decision | Answer | Decision recorded |
| 19 | C-17 | Last, describes the result | C-03, C-04 | Claims verified |

## 16. Future PR groups
| PR group | Tasks | Findings | Regression coverage and review boundary |
|---|---|---|---|
| Test reliability | C-11, C-16 | S4-14, S4-18 | Test files only |
| Offline Syllabus | C-01 | B-NEW-01 | New offline test |
| Offline shell | C-02 | S4-01 | Offline and update tests |
| Honest save feedback | C-05 | S4-09 | Fault injection |
| Note drafts | C-06, C-07 | S4-07, B-NEW-02 | Same user outcome, separate commits; split if either grows |
| Focus timer | C-08 | S4-04 | Clock tests |
| Learning preferences | C-04 | S4-03 | Settings and planning |
| Local-only entry | C-03 | S4-02 | Onboarding |
| Offline video message | C-09 | S4-12 | Offline test |
| Feedback visibility | C-10 | S4-11 | Two builds |
| Import hardening | C-12 | S4-16 | Round-trip |
| Search | C-13 | S4-08 | Search test |
| Contrast | C-14 | S4-15, B-NEW-03 | axe and screenshots |
| Dependency pinning | C-15 | S4-13 | Lockfile diff |
| README | C-17 | S4-17 | Docs only |

Add a regression test with each behaviour fix. The repository has no `npm test` script or CI; run suites with `node tests/e2e/<file>.mjs`.

## 17. Release relevance
Two release targets are kept separate:

- **Local-only preview:** a build without accounts. It must be labelled as a preview and must not present fake authentication as account creation (C-03). Whether to publish one is part of DEC-1.
- **Login-enabled production release:** the intended production release. It needs real authentication, planned in Stage 5 and implemented in Stage 6. Completing C-01 to C-17 does not provide it, so it is a potential blocker for this target.

### H.
| Release relevance | Tasks | Why |
|---|---|---|
| POTENTIAL RELEASE BLOCKER | C-01, C-02, C-03, C-04 | P1 findings: offline use, false account, fixed preferences |
| REQUIRED FOR AFFECTED CORE WORKFLOW | C-05, C-06, C-07, C-08, C-09, INV-02 | User work, recorded time, or correct feedback in a core flow |
| IMPORTANT BUT NON-BLOCKING | C-10, C-11, C-12, C-13, C-14, C-15, INV-01 | Quality, verification or rare conditions |
| OPTIONAL / DEFERRED | C-16, C-17 | Documentation and developer hygiene |

Potential blockers are inputs to 4D, not a verdict.

## 18. Risks, assumptions, open questions
- **DEC-1 (unresolved):** is a local-only preview published before the login-enabled production release, or does publication wait for login? The intended production release is login-enabled; C-03 alone does not deliver it.
- **DEC-2 (unresolved):** hide feedback, or provide an endpoint?
- **INV-01, INV-02 (unresolved):** await owner answers. Hosting platform is UNKNOWN (affects C-02).
- **U-1:** onboarding DONE saves sessions without showing them; intent unclear. Confirm during C-03 or C-04.
- **U-2:** one intermittent file-chooser test failure; watch it.
- Not verified: real devices, Safari, Firefox, screen readers, zoom, deployment, performance, real storage quota.
- Approaches were not prototyped. Complexity sizes are relative.

## 19. Deferred, resolved, excluded
### G. Findings with no current remediation task
| ID | Disposition | Reason and reconsideration |
|---|---|---|
| S4-06 | E. DEFER | Deliberate menu deletes with single-level undo. Reconsider on a user report of lost items, or if bulk or swipe delete is added. |
| S4-19 | E. DEFER | DevDependency path only. Reconsider if severity rises, it reaches the bundle, or during C-15 lockfile work. |

Resolved: none. Excluded as not confirmed: none.

## 20. Verdict
**COMPLETE WITH LIMITATIONS.** All 22 findings have a disposition. Open items: DEC-1, DEC-2, INV-01, INV-02, hosting facts, and the audit's unverified areas.
