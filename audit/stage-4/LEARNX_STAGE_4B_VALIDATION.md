# LearnX — Stage 4B Independent Validation

## 1. Purpose and scope
Validate the Stage 4A audit. Validation and documentation only; no remediation.

**Independence limit:** Stage 4A was also produced by Claude, earlier in the same conversation. 4B used new probes, added edge cases and rechecked history, but it is not a review by a separate person or model.

## 2. Executive summary
All 19 findings are supported at the baseline and on current main: 17 CONFIRMED, 2 PARTIALLY CONFIRMED. Severity changed for 5. Three new findings were verified, including one P1 (offline Syllabus crash). 4A's findings are accurate in substance; its coverage had real gaps.

## 3. Baseline and environment
- Repository `devssiyam/learning-app`, branch `main`.
- 4A baseline `3f82e5277866ef39a18f401f555a8988a86f9acb` (from the 4A documents; matches history).
- Current main `ea7e5654abae019f1671b75db765f0010069e73c` (merge of PR #47; parents: baseline and `a16a16e58e359c6cfb72a6be1aede46a49724b4f`).
- Changes since baseline: the two Stage 4A documents only. No source, test, dependency or configuration change.
- Both 4A documents were found in `audit/stage-4/`, consistent with each other.
- Node v22.24.0, npm 10.9.9, Linux, installed Chromium headless shell build 1243 via the repository's Playwright, `vite preview` on localhost, fresh isolated contexts, invented test data.
- Run on 2026-12-31 (Asia/Dhaka). Not available: physical devices, Safari, Firefox, screen reader, deployment, CI workflow (none in repository).

## 4. Inventory and count reconciliation
19 unique IDs, S4-01 to S4-19; 19 register entries; original split P1 3, P2 11, P3 5, matching the report summary and handoff. No missing or duplicate IDs. The handoff names some findings as ranges. Overlaps (both kept): S4-02 and S4-17 (auth description); S4-01 and S4-12 (offline); S4-05 covers two entry points.

| ID | Original title | Original | Area | Source reference |
|---|---|---|---|---|
| S4-01 | App cannot be reloaded or reopened offline | P1 | Offline | index.html:1; src/main.tsx (no service-worker registration) |
| S4-02 | Account screens look real; any email with a 6+ character password proceeds | P1 | Onboarding, Settings | src/features/onboarding/FirstLaunch.tsx:207; src/app/App.tsx:911 |
| S4-03 | Study days, daily hours and tracks cannot be changed after setup | P1 | Settings, onboarding | src/app/App.tsx:894; src/features/onboarding/FirstLaunch.tsx:31 |
| S4-04 | A running focus session is lost on reload | P2 | Home focus timer | src/app/App.tsx:354 |
| S4-05 | Past dates are accepted for new and rescheduled sessions | P2 | Plan, Add session | src/app/App.tsx:598, src/app/App.tsx:638 |
| S4-06 | Only the latest deletion can be undone | P2 | Plan, Notes undo | src/app/App.tsx:610 |
| S4-07 | Escape discards a typed note without warning | P2 | Notes dialog | src/app/App.tsx:783 |
| S4-08 | Global search misses note text after the first 70 characters | P2 | Search | src/app/App.tsx:565 |
| S4-09 | Success and "Saved locally" shown while writes fail | P2 | Persistence feedback | src/app/App.tsx:54, src/app/App.tsx:768, src/app/App.tsx:819 |
| S4-10 | "Today" is fixed to Asia/Dhaka for every user | P2 | Dates | src/app/App.tsx:59 |
| S4-11 | Feedback always fails without a server endpoint | P2 | Settings feedback | src/features/feedback/FeedbackDialog.tsx:17 |
| S4-12 | No "No internet connection" state for videos | P2 | Topic Hub video | src/features/topic/TopicLearningHub.tsx:143 |
| S4-13 | Core dependencies are declared as "latest" | P2 | Build | package.json:20 |
| S4-14 | UI-07 suite fails near month end | P2 | Tests | tests/e2e/ui07-ui08-ui09-verify.mjs:34 |
| S4-15 | Low contrast on "Saved locally" (light theme, desktop) | P3 | Accessibility | src/app/App.tsx:819 |
| S4-16 | Imported resources are not checked for URL scheme or shape | P3 | Import | src/app/App.tsx:123 |
| S4-17 | README describes things the app does not do | P3 | Documentation | README.md:42 |
| S4-18 | A test run rewrites tracked screenshots | P3 | Tests | tests/e2e/pr27-verify.mjs:11 |
| S4-19 | One moderate npm audit advisory | P3 | Dependencies | package.json (devDependency shadcn) |

## 5. Method and evidence standards
E1 browser reproduction, E2 test or command output, E3 source analysis, E4 documentation or stated requirement. Temporary probe scripts were kept outside the repository and are not committed. Line numbers refer to `ea7e565`. Where an observation was made in the 4A session on identical code and not repeated, the record says "4A".

### Status summary
| Status | Count |
|---|---|
| CONFIRMED | 17 |
| PARTIALLY CONFIRMED | 2 |
| NOT CONFIRMED | 0 |
| ALREADY RESOLVED | 0 |
| NEEDS FURTHER EVIDENCE | 0 |
| Total | 19 |

### Severity summary
| Severity | Original (19) | Reassessed (19) | New (3) |
|---|---|---|---|
| P0 | 0 | 0 | 0 |
| P1 | 3 | 3 | 1 |
| P2 | 11 | 8 | 1 |
| P3 | 5 | 8 | 1 |

Valid at baseline: 19 (17 in full, 2 in part). Still present on current main: 19. Resolved since baseline: 0. Not conclusively validated: 0.

## 6. Validation of every original finding
### S4-01 — App cannot be reloaded or reopened offline
1. **ID / title:** S4-01, as above
2. **Original severity:** P1
3. **Baseline result:** valid (application code identical to current main)
4. **Current main:** present · **Status: CONFIRMED**
5. **Reassessed severity:** P1. Fundamental stated behaviour is missing. Data is not lost, so not P0.
6. **Files:** index.html:1; src/main.tsx (no service-worker registration)
7. **Commit:** `3f82e52` = app code at `ea7e565`; no behaviour-changing commit
8. **Method (E1, E3):** Offline reload in 4A session on identical code; repository search; 0 registrations
9. **Actual:** Offline reload fails with ERR_INTERNET_DISCONNECTED.
10. **Expected and source:** Usable offline after first visit (owner-stated launch requirement; not recorded in repository docs).
11. **Evidence:** items 6, 8 and 9
12. **Confidence:** High
13. **Uncertainty:** Cold start was inferred from reload failure; no real device or hosting.

### S4-02 — Account screens look real; any email with a 6+ character password proceeds
1. **ID / title:** S4-02, as above
2. **Original severity:** P1
3. **Baseline result:** valid (application code identical to current main)
4. **Current main:** present · **Status: CONFIRMED**
5. **Reassessed severity:** P1. Kept: the UI communicates an account or login that does not exist. P1 assumes a public release with these screens.
6. **Files:** src/features/onboarding/FirstLaunch.tsx:207; src/app/App.tsx:911
7. **Commit:** `3f82e52` = app code at `ea7e565`; no behaviour-changing commit
8. **Method (E1, E3, E4):** Browser: both Create account and Log in with an invented address
9. **Actual:** Both proceed to Profile & Setup. Email and password are NOT stored.
10. **Expected and source:** No implied account. README line 68 says auth is demo only and line 42 says choices are explicitly local-only; the screens do not say so.
11. **Evidence:** items 6, 8 and 9
12. **Confidence:** High
13. **Uncertainty:** Whether users would rely on it is a judgement, not measured.

### S4-03 — Study days, daily hours and tracks cannot be changed after setup
1. **ID / title:** S4-03, as above
2. **Original severity:** P1
3. **Baseline result:** valid (application code identical to current main)
4. **Current main:** present · **Status: CONFIRMED**
5. **Reassessed severity:** P1. Kept. 4A slightly misstated one point: Reset All allows new study days and dates, but not hours or tracks.
6. **Files:** src/app/App.tsx:894; src/features/onboarding/FirstLaunch.tsx:31
7. **Commit:** `3f82e52` = app code at `ea7e565`; no behaviour-changing commit
8. **Method (E1, E3, E4):** Browser: 0 preference controls on Settings; onboarding screen text; stored profile
9. **Actual:** Daily minutes fixed at 180, four tracks preset; neither is chosen or editable. Study days are chosen once.
10. **Expected and source:** Editable preferences (README lines 42 and Settings section).
11. **Evidence:** items 6, 8 and 9
12. **Confidence:** High
13. **Uncertainty:** Importing an edited backup can change values; not a user workflow.

### S4-04 — A running focus session is lost on reload
1. **ID / title:** S4-04, as above
2. **Original severity:** P2
3. **Baseline result:** valid (application code identical to current main)
4. **Current main:** present · **Status: CONFIRMED**
5. **Reassessed severity:** P2. Lost study time; restart is the only workaround.
6. **Files:** src/app/App.tsx:354
7. **Commit:** `3f82e52` = app code at `ea7e565`; no behaviour-changing commit
8. **Method (E1, E3):** Browser: start, wait, reload
9. **Actual:** 44:58 returns to 45:00.
10. **Expected and source:** Elapsed time survives reload (usability expectation; no written requirement).
11. **Evidence:** items 6, 8 and 9
12. **Confidence:** High
13. **Uncertainty:** Expiry while the tab is closed not simulated.

### S4-05 — Past dates are accepted for new and rescheduled sessions
1. **ID / title:** S4-05, as above
2. **Original severity:** P2
3. **Baseline result:** valid (application code identical to current main)
4. **Current main:** present · **Status: CONFIRMED**
5. **Reassessed severity:** P3 (changed from P2). Lowered: needs a deliberate date choice, is visible as overdue and can be rescheduled or removed.
6. **Files:** src/app/App.tsx:598, src/app/App.tsx:638
7. **Commit:** `3f82e52` = app code at `ea7e565`; no behaviour-changing commit
8. **Method (E1, E3):** Browser: yesterday submitted on both paths
9. **Actual:** Both saved 2026-12-30 on 2026-12-31.
10. **Expected and source:** Unclear. The reschedule input sets min=today, which suggests intent for that path; Add session has no limit.
11. **Evidence:** items 6, 8 and 9
12. **Confidence:** High
13. **Uncertainty:** Back-logging may be wanted.

### S4-06 — Only the latest deletion can be undone
1. **ID / title:** S4-06, as above
2. **Original severity:** P2
3. **Baseline result:** valid (application code identical to current main)
4. **Current main:** present · **Status: CONFIRMED**
5. **Reassessed severity:** P3 (changed from P2). Lowered: each delete is a deliberate menu action and single-level undo is a common pattern; the banner does not promise more.
6. **Files:** src/app/App.tsx:610
7. **Commit:** `3f82e52` = app code at `ea7e565`; no behaviour-changing commit
8. **Method (E1, E3):** Browser: two sessions (4A) and two notes (4B)
9. **Actual:** Only the second deleted item returns.
10. **Expected and source:** No written requirement for multi-level undo.
11. **Evidence:** items 6, 8 and 9
12. **Confidence:** High
13. **Uncertainty:** How often users delete twice within 8 s is unknown.

### S4-07 — Escape discards a typed note without warning
1. **ID / title:** S4-07, as above
2. **Original severity:** P2
3. **Baseline result:** valid (application code identical to current main)
4. **Current main:** present · **Status: CONFIRMED**
5. **Reassessed severity:** P2. Written work is lost by an easy accidental action.
6. **Files:** src/app/App.tsx:783
7. **Commit:** `3f82e52` = app code at `ea7e565`; no behaviour-changing commit
8. **Method (E1, E3):** Browser: Escape (4A); outside click and Back (4B)
9. **Actual:** All three close the dialog and the text is gone.
10. **Expected and source:** No silent loss of typed work.
11. **Evidence:** items 6, 8 and 9
12. **Confidence:** High
13. **Uncertainty:** Touch swipe gestures not tested.

### S4-08 — Global search misses note text after the first 70 characters
1. **ID / title:** S4-08, as above
2. **Original severity:** P2
3. **Baseline result:** valid (application code identical to current main)
4. **Current main:** present · **Status: CONFIRMED**
5. **Reassessed severity:** P2. Core lookup is unreliable; Notes search is a workaround.
6. **Files:** src/app/App.tsx:565
7. **Commit:** `3f82e52` = app code at `ea7e565`; no behaviour-changing commit
8. **Method (E1, E3):** Browser with a word at position 10 and about 120
9. **Actual:** 1 result at 10; 0 at 120.
10. **Expected and source:** Search finds note text, as the Notes screen search does.
11. **Evidence:** items 6, 8 and 9
12. **Confidence:** High
13. **Uncertainty:** None significant.

### S4-09 — Success and "Saved locally" shown while writes fail
1. **ID / title:** S4-09, as above
2. **Original severity:** P2
3. **Baseline result:** valid (application code identical to current main)
4. **Current main:** present · **Status: CONFIRMED**
5. **Reassessed severity:** P2. Kept. Scope is wider than 4A reported (add session also).
6. **Files:** src/app/App.tsx:54, src/app/App.tsx:768, src/app/App.tsx:819
7. **Commit:** `3f82e52` = app code at `ea7e565`; no behaviour-changing commit
8. **Method (E1, E3):** Fault injection: setItem throws; import, add session, reload
9. **Actual:** "Backup restored" and "Study session added" appear beside the failure toast; after reload the import is gone.
10. **Expected and source:** No success claim when the write failed.
11. **Evidence:** items 6, 8 and 9
12. **Confidence:** High
13. **Uncertainty:** Real quota exhaustion not produced.

### S4-10 — "Today" is fixed to Asia/Dhaka for every user
1. **ID / title:** S4-10, as above
2. **Original severity:** P2
3. **Baseline result:** valid (application code identical to current main)
4. **Current main:** present · **Status: CONFIRMED**
5. **Reassessed severity:** P2. Kept if users outside Bangladesh are in scope; otherwise it could be accepted.
6. **Files:** src/app/App.tsx:59
7. **Commit:** `3f82e52` = app code at `ea7e565`; no behaviour-changing commit
8. **Method (E1, E3):** Browser timezone America/New_York, fixed clock
9. **Actual:** App shows Jun 11 while device date is Jun 10.
10. **Expected and source:** Intended audience zone is not documented.
11. **Evidence:** items 6, 8 and 9
12. **Confidence:** Medium
13. **Uncertainty:** Product audience unknown. In a UTC browser a new note was also labelled Dec 30 while Home showed Dec 31.

### S4-11 — Feedback always fails without a server endpoint
1. **ID / title:** S4-11, as above
2. **Original severity:** P2
3. **Baseline result:** valid (application code identical to current main)
4. **Current main:** present · **Status: CONFIRMED**
5. **Reassessed severity:** P2. Kept: visible dead feature, honestly reported.
6. **Files:** src/features/feedback/FeedbackDialog.tsx:17
7. **Commit:** `3f82e52` = app code at `ea7e565`; no behaviour-changing commit
8. **Method (E1, E3):** Browser: send on the production preview
9. **Actual:** Honest "not configured" error; message kept.
10. **Expected and source:** A visible action can succeed.
11. **Evidence:** items 6, 8 and 9
12. **Confidence:** High
13. **Uncertainty:** A deployment could set VITE_FEEDBACK_ENDPOINT; none is visible.

### S4-12 — No "No internet connection" state for videos
1. **ID / title:** S4-12, as above
2. **Original severity:** P2
3. **Baseline result:** valid (application code identical to current main)
4. **Current main:** present · **Status: CONFIRMED**
5. **Reassessed severity:** P2. Kept. Evidence upgraded from code to browser.
6. **Files:** src/features/topic/TopicLearningHub.tsx:143
7. **Commit:** `3f82e52` = app code at `ea7e565`; no behaviour-changing commit
8. **Method (E1, E3, E4):** Browser offline, open a built-in video (4A: code only)
9. **Actual:** Dialog shows the title and "Open on YouTube"; no offline message.
10. **Expected and source:** Show "No internet connection" (owner statement outside the repository).
11. **Evidence:** items 6, 8 and 9
12. **Confidence:** Medium
13. **Uncertainty:** Headless browser; frame appearance not inspected.

### S4-13 — Core dependencies are declared as "latest"
1. **ID / title:** S4-13, as above
2. **Original severity:** P2
3. **Baseline result:** valid in part (application code identical to current main)
4. **Current main:** present · **Status: PARTIALLY CONFIRMED**
5. **Reassessed severity:** P3 (changed from P2). Confirmed: "latest". Overstated: impact, because the lockfile pins installs; risk arises on update or lockfile regeneration.
6. **Files:** package.json:20
7. **Commit:** `3f82e52` = app code at `ea7e565`; no behaviour-changing commit
8. **Method (E3):** Read package.json; npm ci and build
9. **Actual:** The declaration is true. npm ci installs the locked versions.
10. **Expected and source:** Explicit ranges (good practice).
11. **Evidence:** items 6, 8 and 9
12. **Confidence:** High
13. **Uncertainty:** Lockfile-regeneration behaviour was not executed.

### S4-14 — UI-07 suite fails near month end
1. **ID / title:** S4-14, as above
2. **Original severity:** P2
3. **Baseline result:** valid (application code identical to current main)
4. **Current main:** present · **Status: CONFIRMED**
5. **Reassessed severity:** P3 (changed from P2). Lowered: no user impact. Proven date-dependent test assumption, not an app defect. Same code at baseline.
6. **Files:** tests/e2e/ui07-ui08-ui09-verify.mjs:34
7. **Commit:** `3f82e52` = app code at `ea7e565`; no behaviour-changing commit
8. **Method (E2, E3):** Suite run; temporary copy outside the repo with fixed clocks
9. **Actual:** Clock 2026-12-14: 84 checks pass. Clock 2026-12-31: fails after 2 checks on the 2027-01-05 cell.
10. **Expected and source:** Date-independent result.
11. **Evidence:** items 6, 8 and 9
12. **Confidence:** High
13. **Uncertainty:** Other month boundaries not sampled.

### S4-15 — Low contrast on "Saved locally" (light theme, desktop)
1. **ID / title:** S4-15, as above
2. **Original severity:** P3
3. **Baseline result:** valid (application code identical to current main)
4. **Current main:** present · **Status: CONFIRMED**
5. **Reassessed severity:** P3. Minor text.
6. **Files:** src/app/App.tsx:819
7. **Commit:** `3f82e52` = app code at `ea7e565`; no behaviour-changing commit
8. **Method (E1):** axe at 940, 1280, 1366
9. **Actual:** 3.58:1.
10. **Expected and source:** 4.5:1 (WCAG 1.4.3).
11. **Evidence:** items 6, 8 and 9
12. **Confidence:** High
13. **Uncertainty:** None significant.

### S4-16 — Imported resources are not checked for URL scheme or shape
1. **ID / title:** S4-16, as above
2. **Original severity:** P3
3. **Baseline result:** valid in part (application code identical to current main)
4. **Current main:** present · **Status: PARTIALLY CONFIRMED**
5. **Reassessed severity:** P2 (changed from P3). Missing validation confirmed; script risk not demonstrated. Raised: an accepted file causes a persisting crash, which 4A did not find.
6. **Files:** src/app/App.tsx:123
7. **Commit:** `3f82e52` = app code at `ea7e565`; no behaviour-changing commit
8. **Method (E1, E3):** Crafted backups in the browser
9. **Actual:** A javascript: URL is kept but React blocks it (did not run). A non-string resource title is accepted and crashes the Resources tab to the error screen.
10. **Expected and source:** Invalid entries are rejected or repaired, as sessions and notes are.
11. **Evidence:** items 6, 8 and 9
12. **Confidence:** High
13. **Uncertainty:** Needs a crafted or corrupted file.

### S4-17 — README describes things the app does not do
1. **ID / title:** S4-17, as above
2. **Original severity:** P3
3. **Baseline result:** valid (application code identical to current main)
4. **Current main:** present · **Status: CONFIRMED**
5. **Reassessed severity:** P3. Kept; scope wider than 4A reported.
6. **Files:** README.md:42
7. **Commit:** `3f82e52` = app code at `ea7e565`; no behaviour-changing commit
8. **Method (E1, E3, E4):** README compared with screens
9. **Actual:** Also absent: Demo choice, daily hours and track selection, first-week preview with Confirm, Skip.
10. **Expected and source:** README matches the app.
11. **Evidence:** items 6, 8 and 9
12. **Confidence:** High
13. **Uncertainty:** Not every README sentence was tested.

### S4-18 — A test run rewrites tracked screenshots
1. **ID / title:** S4-18, as above
2. **Original severity:** P3
3. **Baseline result:** valid (application code identical to current main)
4. **Current main:** present · **Status: CONFIRMED**
5. **Reassessed severity:** P3. Kept.
6. **Files:** tests/e2e/pr27-verify.mjs:11
7. **Commit:** `3f82e52` = app code at `ea7e565`; no behaviour-changing commit
8. **Method (E2):** Ran pr27-verify then git status; restored
9. **Actual:** 37 tracked files modified.
10. **Expected and source:** Clean tree after tests.
11. **Evidence:** items 6, 8 and 9
12. **Confidence:** High
13. **Uncertainty:** None.

### S4-19 — One moderate npm audit advisory
1. **ID / title:** S4-19, as above
2. **Original severity:** P3
3. **Baseline result:** valid (application code identical to current main)
4. **Current main:** present · **Status: CONFIRMED**
5. **Reassessed severity:** P3. Kept. Traced to a devDependency, so not part of the app bundle by this path.
6. **Files:** package.json (devDependency shadcn)
7. **Commit:** `3f82e52` = app code at `ea7e565`; no behaviour-changing commit
8. **Method (E2):** npm audit; npm ls minimatch
9. **Actual:** shadcn > ts-morph > minimatch 11.0.15.
10. **Expected and source:** No open advisories.
11. **Evidence:** items 6, 8 and 9
12. **Confidence:** High
13. **Uncertainty:** Bundle contents not scanned.

## 7. Severity changes
S4-05 P2→P3, S4-06 P2→P3, S4-13 P2→P3, S4-14 P2→P3, S4-16 P3→P2. Reasons are in item 5 of each record. P2 goes from 11 to 8, P3 from 5 to 8. These are severities, not priorities.

## 8. Findings resolved after the baseline
None.

## 9. New verified findings
### B-NEW-01 · P1 — First visit to Syllabus while offline crashes the whole app, and "Try again" does not recover
- **Class:** FRONTEND DEFECT · **Evidence:** E1, E3 · **Confidence:** High
- **Files:** src/app/App.tsx:33, src/app/App.tsx:837; src/app/ErrorBoundary.tsx:27
- **Reproduce:** Load Home online, go offline, open Syllabus. Then go online and press Try again.
- **Actual / expected:** Full "Something went wrong" screen; Try again shows it again even online. / Syllabus works offline, or a local retryable message with navigation intact.
- **Cause and context:** The syllabus is a lazy chunk not fetched until first use; the only boundary wraps the whole app and a failed lazy import is not retried. A reload is needed, which fails while still offline (S4-01).
- **Why 4A missed it:** 4A tested offline reload only, and listed Syllabus as PASS.
- **Limitation:** Precaching (S4-01) would hide the offline trigger; a failed chunk after a new deployment is inferred, not tested.

### B-NEW-02 · P2 — Unsaved Topic Hub note draft is discarded on navigation
- **Class:** FRONTEND DEFECT · **Evidence:** E1, E3 · **Confidence:** High
- **Files:** src/features/topic/TopicLearningHub.tsx:78
- **Reproduce:** Topic Hub > Notes > new note, type, tap Plan.
- **Actual / expected:** The draft is not saved and no warning appears. / Keep the draft or confirm. Existing notes autosave, so users may expect it.
- **Cause and context:** Drafts are excluded from autosave and live in component state. The editor does label it "Unsaved draft".
- **Why 4A missed it:** 4A checked only the Notes-screen dialog (related to S4-07, different component).
- **Limitation:** Reload and tab switching inside the Hub not tested.

### B-NEW-03 · P3 — Small dialog text is below 4.5:1 contrast
- **Class:** FRONTEND DEFECT · **Evidence:** E1 · **Confidence:** High
- **Files:** .dialog-eyebrow, .minutes-hint, search group headings
- **Reproduce:** Open Reschedule, Reset, Add session or Search; run axe after animations settle.
- **Actual / expected:** Light 3.26 to 3.58:1; dark 4.3 to 4.4:1. / 4.5:1 (WCAG 1.4.3).
- **Cause and context:** Muted and accent tokens on dialog surfaces.
- **Why 4A missed it:** 4A did not scan open dialogs, as it stated.
- **Limitation:** Not every dialog state was scanned.

## 10. Unverified observations
- **U-1:** Pressing DONE in onboarding saves 20 study sessions without showing them first. README describes a preview and Confirm; a code comment describes the current flow as intended. Intent unclear.
- **U-2:** `f04-f12-verify.mjs` failed once (file-chooser event timeout) and passed 4 of 4 reruns. The suite comments describe this headless behaviour. Not evidence of an app defect.

## 11. Coverage matrix
| Area | Stage 4A coverage claim | Stage 4B verification | Coverage status | Evidence or gap |
|---|---|---|---|---|
| Routes and navigation | Suites, hash routing | Suites rerun; routes opened | PARTIALLY VALIDATED | Back/refresh not probed beyond suites |
| Home | Audited | Focus, add session, light view | VALIDATED | S4-04, 05 |
| Plan and sessions | Audited | Reschedule, delete, undo, dialogs | PARTIALLY VALIDATED | Auto-plan and Rebalance by suites only |
| Syllabus | PASS | Offline first load; light view | VALIDATED | B-NEW-01 contradicts PASS |
| Topics and Topic Hub | PARTIAL | Video, resources, draft | PARTIALLY VALIDATED | PDF flows by suites only |
| Notes and search | FAIL | Edge cases | VALIDATED | S4-07, 08; B-NEW-02 |
| Progress and study time | PASS | Suites; opened | PARTIALLY VALIDATED | Calculations not independently recomputed |
| Onboarding and profile | FAIL | Both auth paths; 54 axe/overflow scans | PARTIALLY VALIDATED | 4A matrix omitted onboarding; photo by suites only |
| Settings | FAIL | Controls, feedback | VALIDATED | S4-03, 11 |
| Import, export, backup, reset | Suites and probes | Crafted and malformed files; write failure | PARTIALLY VALIDATED | Export and reset by suites only |
| Persistence and integrity | Audited | Fault injection, crafted data | PARTIALLY VALIDATED | No real quota or large data |
| Offline-first | Reload only | Reload, lazy chunk, routes, video | VALIDATED | S4-01, B-NEW-01; no deployment |
| Responsive and mobile | 168 cells | 60 dialog and 54 onboarding scans, 320 to 1440 | PARTIALLY VALIDATED | 4A main matrix not rerun; no touch devices |
| Accessibility and keyboard | axe on pages | axe on dialogs and onboarding; suites | PARTIALLY VALIDATED | No screen reader or zoom |
| Dark and light themes | Dark visual only | Light, 6 screens at 390 | PARTIALLY VALIDATED | Light desktop not visually reviewed |
| Empty, loading, error, confirmation | Partial | Error screen, import rejection, dialogs | PARTIALLY VALIDATED | Not every empty state |
| Copy and feedback | Audited | Toasts and labels | VALIDATED | S4-02, 09, 17 |
| Performance | Build sizes only | Not repeated beyond build | NOT VALIDATED | No Lighthouse or profiling |
| Backend behaviour | Excluded | Excluded | NOT IN ORIGINAL SCOPE | Later stage |

## 12. Frontend and backend classification
| ID | Class |
|---|---|
| S4-01 | FRONTEND DEFECT |
| S4-02 | FRONTEND UX / FEEDBACK ISSUE (real login: CROSS-LAYER DEPENDENCY) |
| S4-03 | FRONTEND DEFECT |
| S4-04 | FRONTEND DEFECT |
| S4-05 | REQUIREMENT UNCLEAR |
| S4-06 | FRONTEND DEFECT |
| S4-07 | FRONTEND DEFECT |
| S4-08 | FRONTEND DEFECT |
| S4-09 | FRONTEND UX / FEEDBACK ISSUE |
| S4-10 | REQUIREMENT UNCLEAR |
| S4-11 | BACKEND DEPENDENCY (hiding the entry is frontend) |
| S4-12 | FRONTEND DEFECT |
| S4-13 | FRONTEND DEFECT (maintenance) |
| S4-14 | FRONTEND DEFECT (test only) |
| S4-15 | FRONTEND DEFECT |
| S4-16 | FRONTEND DEFECT |
| S4-17 | FRONTEND DEFECT (documentation) |
| S4-18 | FRONTEND DEFECT (test only) |
| S4-19 | FRONTEND DEFECT (tooling) |
| B-NEW-01 | FRONTEND DEFECT |
| B-NEW-02 | FRONTEND DEFECT |
| B-NEW-03 | FRONTEND DEFECT |

## 13. Test execution and results
| Command | Result |
|---|---|
| `git diff --stat 3f82e52 origin/main` | 2 documentation files |
| `npm ci` | completed |
| `npm run build` | PASS |
| `node tests/e2e/<file>.mjs`, all 41 files except `run-all.mjs` | 39 PASS, 2 FAIL |
| `ui07-ui08-ui09-verify.mjs` | FAIL (date-dependent, S4-14) |
| `f04-f12-verify.mjs` | 1 FAIL, then 4 of 4 PASS (U-2) |
| Temporary UI-07 copy, clock 12-14 / 12-31 | 84 checks PASS / FAIL |
| `npm audit` | 1 moderate |
| axe, open dialogs (60 scans) | contrast violations (S4-15, B-NEW-03); no overflow |
| axe and overflow, onboarding (54 scans) | no violations, no overflow |
| Lint | N/A (no script) |

Suites ran one by one in batches. One 4B command exceeded the tool time limit; its unfinished checks were rerun. The full suite is **not** passing.

## 14. Unverified areas and limitations
Physical devices and touch gestures; Safari and Firefox; screen readers; zoom; real YouTube playback; deployed hosting and service-worker behaviour there; real storage quota; large PDFs and data; performance; GitHub checks. Several areas rest on existing suites (see section 11). Parts of the source were not read line by line.

## 15. Disagreements with Stage 4A
- Syllabus was marked PASS; it can crash the app when first opened offline (B-NEW-01, E1).
- S4-16: script risk was not demonstrated (React blocks it), while a crash risk was missed.
- S4-13: impact overstated because of the lockfile.
- S4-05, 06, 14: rated higher than the user impact supports.
- S4-09 and S4-17: understated.
- 4A said screenshots were visually reviewed at 320 and 1366; its 1366 Syllabus capture showed only the loading placeholder, so desktop Syllabus was not reviewed.

## 16. Accuracy and completeness assessment
**Accuracy:** good. No finding was false; two were partly inaccurate. **Completeness:** moderate. It missed one high-severity offline failure, a second draft-loss path and dialog contrast, and left onboarding and dialogs out of its scans.

## 17. Stage 4B verdict
**COMPLETE WITH LIMITATIONS** (section 14 and the independence limit in section 1). This is not a release-readiness decision; that is Stage 4D.
