# LearnX — Stage 4 Final Frontend Audit

## 1. Executive summary
**Verdict: NOT READY.** Three P1 findings are open: no offline reload (S4-01), account screens that imply accounts which do not exist (S4-02), and no way to change study preferences or tracks (S4-03).

Findings: P0 0, P1 3, P2 11, P3 5. No P0 was found within the tested scope. The build passes and the existing suites pass except one date-dependent suite.

## 2. Baseline and environment
- Baseline: `origin/main` at `3f82e5277866ef39a18f401f555a8988a86f9acb` (merge of PR #46); merge commits for #41–#46 confirmed. `main` had not advanced at the end of the audit.
- Audit date: 2026-12-31 (Asia/Dhaka). Branch: `audit/stage-4-final-frontend`.
- Linux, Node v22.24.0, Playwright from the lockfile driving the installed Chromium headless shell (build 1243). Production build served by `vite preview`, fresh isolated browser contexts; no real user data used.
- **GitHub Actions: N/A** (no `.github/` directory). The commit check-runs API was rate limited, so external checks are NOT TESTED.

## 3. Screen and feature inventory
| Area | Contents | Status |
|---|---|---|
| Onboarding | Welcome, Sign up / Log in, provider buttons, Profile & Setup, Ready, draft resume | FAIL (S4-02, S4-03) |
| Home | Main track, week chart, overdue card, activity, today's topics, Side Tracks dialog, Add session, Focus timer | FAIL (S4-04, S4-05) |
| Plan | Week/month, day strip, session menu, subtopics, Auto-plan, Reschedule, Rebalance, undo | FAIL (S4-05, S4-06) |
| Syllabus | Search, track/status filters, extensions, phase accordion | PASS (suites, overflow, axe) |
| Topic Hub | Overview, subtopics, status, review, self-assessment; videos, links, PDFs; notes with autosave | PARTIAL (S4-12) |
| Notes | All / By topic, search, filters, sort, create, edit, delete | FAIL (S4-07) |
| Progress | Totals, recent activity, forecast, weekly focus, tracks, phases | PASS (suites) |
| Search | Topics, sessions, notes | FAIL (S4-08) |
| Header | Notifications, profile button | PARTIAL (see observations) |
| Settings | Photo, sign-in options, theme, export, import, two resets, about, feedback | FAIL (S4-03, S4-09, S4-11) |
| System | Hash routes, Back/refresh, error fallback, storage warning, cross-tab sync, toasts | PASS (suites/code) |

## 4. Functional results
Existing suites cover sessions, reschedule, auto-plan, undo, topic/subtopic progress, notes, search landing, import, reset and recovery backups; see section 9. Additional probes are recorded per finding. Malformed imports (`{bad`, `null`, `sessions:[null]`) were rejected with data unchanged: PASS.

## 5. Data integrity and offline-first
State is in localStorage (`zero-job-ready-react-v1`); PDF bytes are in IndexedDB and excluded from JSON backup (ACCEPTED RISK: disclosed in the import dialog). Migration, unreadable-data protection, cross-tab adoption and confirmed reset exist and their suites pass. Offline reload: FAIL (S4-01). Weak points: S4-04, 06, 07, 09.

## 6. Responsive and visual
168 cells (7 routes × 12 widths: 320, 360, 375, 390, 430, 767, 768, 939, 940, 1280, 1366, 1440 × dark and light): no page or main-column horizontal overflow: PASS. Screenshots were visually reviewed for dark theme at 320 and 1366 only; 390 captures and light theme were not visually reviewed (PARTIAL). A nav label that looked clipped in a 320px capture was re-measured and fits: rejected as a false positive. Dialog layout at each width relies on existing suites.

## 7. Accessibility
axe-core 4.10.2, WCAG A/AA tags, 7 routes, both themes, 320/390/1280: one violation type (S4-15). Keyboard, focus return, tabs and accessible names are covered by existing suites that passed. Screen readers, 200% zoom and axe scans of open dialogs: NOT TESTED.

## 8. Technical quality, performance, reliability
- Build output: main JS 468.67 kB (135.41 gzip), React vendor 217.84 kB (67.89), CSS 315.12 kB (55.15). Syllabus is lazy-loaded.
- Observations (not defects): `App.tsx` holds most state and screens in about 960 very long lines; six layered stylesheets make overrides hard to follow.
- No page errors were reported in the 24 theme/width sessions of the matrix.
- Lighthouse, runtime profiling and large-data stress: NOT TESTED. Hosting configuration: none in the repository.

## 9. Tests and exact results
| Command | Result |
|---|---|
| `npm ci` | PASS |
| `npm run build` (`tsc -b && vite build`) | PASS, 1717 modules |
| `node tests/e2e/<file>.mjs` for each file except `run-all.mjs`, with `CHROMIUM_PATH` and `APP_URL` | 41 files: 40 passed, 1 failed |
| `ui07-ui08-ui09-verify.mjs` retry | FAIL again (S4-14) |
| Lint | N/A (no lint script) |
| `npm audit` | 1 moderate (S4-19) |

Files were run one by one, in time-limited batches, instead of through `run-all.mjs`; `engine-data.mjs`, which `run-all` skips, was included. Because one suite failed, the full suite is **not** passing. Passing suites do not cover the findings above; regression tests are needed for each fix.

## 10. Misleading or inaccurate behaviour
S4-02 (accounts), S4-03 (messages pointing to missing settings), S4-09 (false success), S4-11 (feedback button), S4-17 (README).

## 11. Strengths worth preserving
- Guarded writes, unreadable-data backup, and a separate explicit choice before deleting recovery copies.
- Previews before Auto-plan, Rebalance, Reschedule, Import and Reset.
- Tolerant data migration and cross-tab sync.
- Hash routing with working Back/refresh; no overflow across the width matrix.
- Strong regression suite and accessibility work; honest feedback error.
- The LearnX Green system and Green Gradient; no change to them is proposed beyond one muted text colour.

## 12. Optional improvements and observations (not defects)
- Make focus length and track selectable (today 45 minutes, logged to the main track). Improves accuracy of activity data.
- Notifications list at most four upcoming sessions, so the badge count is not a full total (code inspection).
- Export filenames and storage keys still use "zero-job-ready"; renaming keys would need migration, so keep them.
- Add CI running build and suites, and one `npm test` script; it would catch S4-14-type problems early.
- Split `App.tsx` gradually, only with tests in place.

## 13. Findings register
### S4-01 · P1 · App cannot be reloaded or reopened offline
- **Status:** FAIL · **Category:** Offline-first
- **Evidence:** Browser: 0 service-worker registrations; offline reload -> net::ERR_INTERNET_DISCONNECTED. Code: no service worker or web manifest in the repository.
- **Reproduce:** Load Home, set the browser offline, reload.
- **Current / expected:** The page fails to load. / After one online visit, the shell, fonts and syllabus load offline.
- **Root cause:** No service worker or manifest was built.
- **Impact:** The product cannot be used offline, although offline use is a stated launch requirement.
- **Recommended action and rationale:** Precache the build output with a service worker, add a manifest and an update prompt. Local data already works without a server.
- **Dependencies:** Production hosting; update strategy.
- **Acceptance:** Offline reload and cold start render every route; an update never discards data.
- **Verify by:** Browser test: visit, go offline, reload each route; then deploy a new build and check the update.

### S4-02 · P1 · Account screens look real; any email with a 6+ character password proceeds
- **Status:** FAIL · **Category:** Misleading behaviour / account
- **Evidence:** Browser: "Create account" with a@b.co / secret123 went to "Profile & Setup" with no demo notice. Providers only show a "not configured" toast after a click. Settings > Sign-in options also shows a Learner/Admin choice and an admin password form.
- **Reproduce:** Fresh profile > Get Started > enter any email/password > Create account.
- **Current / expected:** The user can reasonably believe an account exists. None does, and nothing syncs. / Either working authentication, or a clearly labelled local-only entry with no password field or admin tab.
- **Root cause:** Demo UI; no backend (out of scope so far).
- **Impact:** False expectation of an account, backup and sync; users may type a real password; data is lost if browser data is cleared.
- **Recommended action and rationale:** For a frontend-only release, replace with an explicit "Use on this device" entry and hide the admin option. Real login belongs to the backend stage.
- **Dependencies:** Product decision: local-only release or wait for login.
- **Acceptance:** No screen claims or implies an account that does not exist; no password is requested without authentication.
- **Verify by:** Walk onboarding and Settings; inspect every label and message.

### S4-03 · P1 · Study days, daily hours and tracks cannot be changed after setup
- **Status:** FAIL · **Category:** Core functionality / Settings
- **Evidence:** Browser: Settings contains only profile photo, sign-in, theme, export/import, reset, about, feedback. Onboarding setup shows name, study days, extensions and dates; no track or daily-hours control. Code: dailyMinutes is fixed at 180 (SCHEDULE_DAILY_MINUTES); no action edits activeTracks, pausedTracks, allocation or availableDays after onboarding. "career" is not active by default.
- **Reproduce:** Complete onboarding, open Settings and look for availability or tracks.
- **Current / expected:** Preferences are permanent short of Reset All. "Manage" on Home only changes Home visibility. The Rebalance empty state says to add a study day in Settings, and the all-complete message says to resume a paused track; neither control exists. / Availability, daily time and active/paused tracks are editable without losing data.
- **Root cause:** The controls are absent from the current Settings screen.
- **Impact:** Plans and progress totals cannot match the learner's life; Career track cannot be activated; guidance leads to a dead end.
- **Recommended action and rationale:** Add a Learning Preferences section in Settings using the existing state fields.
- **Dependencies:** Decision on which preferences to expose.
- **Acceptance:** Each preference can be changed, persists after reload, and affects Auto-plan and Progress; no message points to a missing control.
- **Verify by:** Browser test changing each value, then reload, Auto-plan and Rebalance.

### S4-04 · P2 · A running focus session is lost on reload
- **Status:** FAIL · **Category:** Reliability
- **Evidence:** Browser: timer 44:58 survived navigation, returned to 45:00 after reload.
- **Reproduce:** Start focus, wait, reload.
- **Current / expected:** Elapsed time disappears with no warning. / The timer resumes from a saved deadline.
- **Root cause:** Timer state lives only in React state.
- **Impact:** Real study time goes unrecorded, more likely on mobile where tabs are discarded.
- **Recommended action and rationale:** Persist the deadline and paused remainder; record a finished session once.
- **Dependencies:** None.
- **Acceptance:** Reload or tab restore keeps the time; completion is logged exactly once.
- **Verify by:** Browser clock test with reload, including expiry while closed.

### S4-05 · P2 · Past dates are accepted for new and rescheduled sessions
- **Status:** FAIL · **Category:** Validation
- **Evidence:** Browser: a session dated 2020-01-01 was saved by Add session and by custom reschedule.
- **Reproduce:** Add or reschedule a session and type 2020-01-01.
- **Current / expected:** It is saved and immediately counts as missed. / Past dates are rejected with an inline message, unless back-logging is intended.
- **Root cause:** Only format is validated; the input min attribute does not block typed values, and Add session has none.
- **Impact:** Accidental overdue items and distorted schedule data.
- **Recommended action and rationale:** Validate date >= today in createTask and confirmReschedule.
- **Dependencies:** Decide whether back-logging is a feature.
- **Acceptance:** Both paths behave as decided.
- **Verify by:** Negative and boundary tests (yesterday, today).

### S4-06 · P2 · Only the latest deletion can be undone
- **Status:** FAIL · **Category:** Data safety
- **Evidence:** Browser: removed Alpha, then Beta, pressed Undo; Beta returned, Alpha did not.
- **Reproduce:** Delete two sessions within 8 seconds, then Undo.
- **Current / expected:** The first item is permanently lost. / Both are recoverable, or the user is told only the last is.
- **Root cause:** undoInfo holds a single entry and is overwritten.
- **Impact:** Permanent loss of a session or note through quick deletes.
- **Recommended action and rationale:** Keep a short undo stack, or group consecutive deletions.
- **Dependencies:** None.
- **Acceptance:** Two quick deletes can both be restored.
- **Verify by:** Browser test for sessions and notes.

### S4-07 · P2 · Escape discards a typed note without warning
- **Status:** FAIL · **Category:** Data safety
- **Evidence:** Browser: typed a title and body, pressed Escape; no confirmation; New note reopened empty.
- **Reproduce:** Notes > New note > type > Escape.
- **Current / expected:** Text is discarded. / Draft is kept or discard is confirmed.
- **Root cause:** openNewNote resets fields; closing has no dirty check.
- **Impact:** Loss of written work.
- **Recommended action and rationale:** Confirm discard when the form has changes (also backdrop and Back).
- **Dependencies:** None.
- **Acceptance:** No silent loss by Escape, outside click or browser Back.
- **Verify by:** Browser test for all three.

### S4-08 · P2 · Global search misses note text after the first 70 characters
- **Status:** FAIL · **Category:** Search
- **Evidence:** Browser: a word at about character 120 gave 0 palette results; the Notes screen search found it.
- **Reproduce:** Create a long note; search a late word with the header Search.
- **Current / expected:** "No matches". / The note is found.
- **Root cause:** The palette indexes n.body.slice(0,70).
- **Impact:** Users may think a note is gone.
- **Recommended action and rationale:** Index the full body as keywords and keep the short preview.
- **Dependencies:** None.
- **Acceptance:** Any word in a note body returns that note.
- **Verify by:** Browser test with a late keyword.

### S4-09 · P2 · Success and "Saved locally" shown while writes fail
- **Status:** FAIL · **Category:** Persistence feedback
- **Evidence:** Browser with setItem forced to throw: import showed both the save-failure toast and "Backup restored"; desktop footer still read "Saved locally".
- **Reproduce:** Make storage writes fail, then import a backup.
- **Current / expected:** Contradictory messages; the import is gone after reload. / No success message and a visible unsaved state.
- **Root cause:** confirmImport does not check the persist result; the footer text is static.
- **Impact:** The user may delete the backup file believing it was restored.
- **Recommended action and rationale:** Persist first and report the result; drive the footer from write state.
- **Dependencies:** None.
- **Acceptance:** With writes failing, nothing claims success.
- **Verify by:** Fault-injection test.

### S4-10 · P2 · "Today" is fixed to Asia/Dhaka for every user
- **Status:** FAIL · **Category:** Dates
- **Evidence:** Browser set to America/New_York at 2026-06-10T20:00Z: app showed Thursday, Jun 11; device date was Wed Jun 10.
- **Reproduce:** Change the browser time zone and compare.
- **Current / expected:** Today, overdue and week boundaries follow Dhaka. / They follow the device zone, or Dhaka-only is stated.
- **Root cause:** todayISO hard-codes timeZone: Asia/Dhaka (also in onboarding).
- **Impact:** Wrong overdue flags and dates outside Bangladesh.
- **Recommended action and rationale:** Use the device zone. Keeping Dhaka is acceptable if the audience is Bangladesh only; the owner decides.
- **Dependencies:** Test seeds that assume Dhaka.
- **Acceptance:** Dates match the chosen rule in at least two zones.
- **Verify by:** Browser tests with timezoneId.

### S4-11 · P2 · Feedback always fails without a server endpoint
- **Status:** FAIL · **Category:** Feature
- **Evidence:** Browser on the production preview: "Feedback delivery is not configured on this deployment".
- **Reproduce:** Settings > Give Us Feedback > fill > Send.
- **Current / expected:** The visible button cannot succeed (the error itself is honest). / It delivers, or is hidden until it can.
- **Root cause:** Default POST /api/feedback has no server here; VITE_FEEDBACK_ENDPOINT is unset.
- **Impact:** Dead feature at release; reports are not received.
- **Recommended action and rationale:** Configure an endpoint or hide the entry.
- **Dependencies:** Hosting/backend choice.
- **Acceptance:** A submission arrives, or no entry is shown.
- **Verify by:** End-to-end submission on the deployed build.

### S4-12 · P2 · No "No internet connection" state for videos
- **Status:** PARTIAL (code inspection) · **Category:** Offline UX
- **Evidence:** Code inspection: no navigator.onLine or online/offline handling; the video dialog renders a YouTube iframe directly. Not browser-tested with real YouTube.
- **Reproduce:** Offline, open a saved video.
- **Current / expected:** Expected to show the browser's own failed frame (inferred). / The message "No internet connection", as specified for launch.
- **Root cause:** Not implemented.
- **Impact:** Confusing blank or error frame.
- **Recommended action and rationale:** Check connectivity before embedding and show the message.
- **Dependencies:** S4-01.
- **Acceptance:** Offline click shows the message; reconnecting allows playback.
- **Verify by:** Browser offline test.

### S4-13 · P2 · Core dependencies are declared as "latest"
- **Status:** FAIL · **Category:** Build
- **Evidence:** package.json: react, react-dom, vite, typescript, @vitejs/plugin-react and type packages. Installed via lockfile: React 19.3.1, Vite 8.4.4, TypeScript 7.0.2.
- **Reproduce:** Inspect package.json.
- **Current / expected:** Any install that refreshes the lockfile can jump major versions. / Explicit version ranges.
- **Root cause:** Scaffold defaults kept.
- **Impact:** Unplanned build or runtime breakage.
- **Recommended action and rationale:** Pin to caret ranges of the currently verified versions.
- **Dependencies:** Lockfile update.
- **Acceptance:** No "latest" left; npm ci, build and tests pass.
- **Verify by:** Clean install.

### S4-14 · P2 · UI-07 suite fails near month end
- **Status:** FAIL · **Category:** Test reliability
- **Evidence:** node tests/e2e/ui07-ui08-ui09-verify.mjs failed twice on 2026-12-31 (Dhaka): month cell for 2027-01-05 missing. Present on baseline main.
- **Reproduce:** Run the suite when today+5 falls outside the visible month grid.
- **Current / expected:** False failure; later assertions in the suite do not run. / Deterministic on any date.
- **Root cause:** Seeds relative to the real date without fixing the clock.
- **Impact:** UI-07/08/09 protection is lost on those days.
- **Recommended action and rationale:** Fix the browser clock in the suite.
- **Dependencies:** None.
- **Acceptance:** Passes with mid-month and month-end clocks.
- **Verify by:** Run under both.

### S4-15 · P3 · Low contrast on "Saved locally" (light theme, desktop)
- **Status:** FAIL · **Category:** Accessibility
- **Evidence:** axe: color-contrast serious, .side-footer, 3.58:1 (#7a8b84 on #ffffff, 11.5px), 1280px, all light-theme routes scanned.
- **Reproduce:** Light theme at 1280px; run axe.
- **Current / expected:** 3.58:1. / At least 4.5:1.
- **Root cause:** Muted colour too light for small text.
- **Impact:** Hard to read; WCAG 1.4.3.
- **Recommended action and rationale:** Darken that token within the LearnX Green system.
- **Dependencies:** None.
- **Acceptance:** axe reports no contrast violation.
- **Verify by:** Re-run axe.

### S4-16 · P3 · Imported resources are not checked for URL scheme or shape
- **Status:** PARTIAL (code inspection) · **Category:** Import hardening
- **Evidence:** Code inspection: normalizeState keeps any resource with id, topicId and title; URL rules apply only when adding in the UI. Exploitability not tested.
- **Reproduce:** Import a backup with an unusual resource url or kind.
- **Current / expected:** The value is kept and may reach a link or iframe. / Only http(s) URLs and known kinds are kept.
- **Root cause:** Validation is not shared between add and import.
- **Impact:** Defence-in-depth gap for untrusted backup files.
- **Recommended action and rationale:** Apply the same validation on import.
- **Dependencies:** None.
- **Acceptance:** Non-http(s) entries are dropped safely.
- **Verify by:** Import tests with crafted files.

### S4-17 · P3 · README describes things the app does not do
- **Status:** FAIL · **Category:** Documentation
- **Evidence:** README lists Learning Preferences and Track Management in Settings, planned-versus-focus hours on Progress, and honest empty resource states; the code has no such settings or comparison and ships three demo videos.
- **Reproduce:** Compare README with the app.
- **Current / expected:** Inaccurate description. / README matches the release.
- **Root cause:** Not updated after redesigns.
- **Impact:** Misleads reviewers and future work.
- **Recommended action and rationale:** Update after S4-02 and S4-03 are decided.
- **Dependencies:** S4-02, S4-03.
- **Acceptance:** Every feature claim is observable.
- **Verify by:** Manual review.

### S4-18 · P3 · A test run rewrites tracked screenshots
- **Status:** FAIL · **Category:** Test hygiene
- **Evidence:** After the full run, git status showed 37 modified files in screenshots/pr27/ (restored in the audit clone).
- **Reproduce:** Run pr27-verify.mjs, then git status.
- **Current / expected:** Working tree becomes dirty. / Test output goes to a temporary or ignored folder.
- **Root cause:** pr27-verify writes into a tracked path.
- **Impact:** Accidental binary commits.
- **Recommended action and rationale:** Redirect output.
- **Dependencies:** None.
- **Acceptance:** Clean tree after tests.
- **Verify by:** git status after the run.

### S4-19 · P3 · One moderate npm audit advisory
- **Status:** FAIL · **Category:** Dependencies
- **Evidence:** npm audit: minimatch 11.0.0-11.0.24, GHSA-p9q2-3w37-w9wr. Whether it reaches the browser bundle was not traced.
- **Reproduce:** npm audit.
- **Current / expected:** 1 moderate. / 0, or documented as tooling-only.
- **Root cause:** Transitive dependency.
- **Impact:** Likely limited to tooling (not verified).
- **Recommended action and rationale:** Update the lockfile.
- **Dependencies:** S4-13.
- **Acceptance:** Audit is clean; tests pass.
- **Verify by:** npm audit and suites.

## 14. Remediation sequence (not implemented)
| Step | Work | Gate |
|---|---|---|
| 0 | Owner decisions: local-only or login release (S4-02); time zone (S4-10); feedback (S4-11); back-logging (S4-05) | Decisions recorded |
| 1 | S4-14, S4-18, S4-13 | Clean, repeatable baseline |
| 2 | S4-09, S4-06, S4-07, S4-04 | No silent loss or false success |
| 3 | S4-03, S4-02 | Both P1s meet acceptance |
| 4 | S4-01, then S4-12 | Offline reload and message verified |
| 5 | S4-05, 08, 10, 11, 15, 16, 19 | Targeted tests |
| 6 | S4-17, full regression, deployed-build check on real devices | Re-issue verdict |

Each step's acceptance criteria are the "Acceptance" lines in section 13.

## 15. Blockers, accepted risks, unverified
- **Blockers:** S4-01, S4-02, S4-03.
- **Accepted risks:** PDFs are not in JSON backup (disclosed). No backend or sync in this stage; this becomes a blocker if the first public release must include login and sync, which the current plan states.
- **NOT TESTED:** physical devices; Safari/iOS and Firefox; screen readers; zoom; real YouTube playback; large PDFs and storage quota on real browsers; deployed hosting; CI; Lighthouse.
- **Coverage limit:** parts of the source (UI primitives, photo processing, stylesheets, parts of onboarding and syllabus code) were not reviewed line by line. The inventory lists reachable features, but not every dialog state was exercised by hand.

## 16. Verdict
**NOT READY**
