# LearnX — Stage 4D Final Frontend Readiness Assessment

Date: 2027-01-01 (Asia/Dhaka). Revised the same day after documentation review: C-10, C-11, S4-19, C-12, INV-01, INV-02 and one test-run count. Second revision: C-12 release gate and import readiness.

**Audit completion:** COMPLETE WITH LIMITATIONS
**Local-only preview (public):** NOT READY
**Login-enabled production:** NOT READY

## 1. Purpose and scope
Final review of Stages 4A–4C, targeted verification, release-readiness assessment and Stage 5 handoff. Documentation only. No fix, test change, dependency change or backend design.

Labels: **VERIFIED** (observed at runtime or by command), **SOURCE** (code or document inspection only), **NOT VERIFIED**, **INFERRED**, **PROPOSED**, **OPEN DECISION**.

## 2. Executive summary
- `main` is `e362d75`. Only audit documents were added since the 4A baseline, so no remediation has been implemented.
- All 22 findings are open. Of the 19 tasks, 14 are NOT STARTED, 3 are BLOCKED by a dependency and 2 are INVESTIGATION REQUIRED.
- A public local-only preview is blocked by C-01 (offline Syllabus crash), C-02 (no offline reload) and C-03 (account screens without accounts). C-04 (fixed preferences) and C-10 (feedback control that cannot deliver) are conditions. C-12 is UNDETERMINED for the preview: the user-accessible backup import path was not verified.
- Production is also blocked by C-04 and by the absence of authentication, account data ownership and synchronization.
- New in 4D: C-01's cause is confirmed (section 10); the UI-07 suite has a second, independent failure cause (D-NEW-01); `f04-f12` failed 3 of 5 completed runs; `npm audit` reports 2 vulnerable package entries, both traced to a development-only path.

## 3. Repository and commit baseline
**Table A**

| Item | Value | Status |
|---|---|---|
| Repository | `devssiyam/learning-app`, branch `main` | VERIFIED |
| Current HEAD (local and remote) | `e362d750b79fdc14f148ea3615bc5bf52c3dfa56` (merge of PR #49) | VERIFIED |
| 4A baseline | `3f82e5277866ef39a18f401f555a8988a86f9acb` (merge of PR #46) | VERIFIED |
| 4B validated main | `ea7e5654abae019f1671b75db765f0010069e73c` (merge of PR #47) | VERIFIED |
| 4C planning main | `446670f1e246c82dfe8cc9d32efa6a71f8a14ede` (merge of PR #48) | VERIFIED |
| Working tree before writing | Clean | VERIFIED |
| Runtime | Linux, Node v22.24.0, npm 10.9.9 | VERIFIED |
| Browser | Playwright 1.66.1 from the lockfile, headless shell build 1243 (Chrome for Testing 159.0.8154.112) | VERIFIED |
| Not available | Physical devices, Safari, Firefox, screen reader, deployed host, CI workflow | NOT VERIFIED |

## 4. Previous audit documents (`audit/stage-4/`)
| Document | Git blob | Added by |
|---|---|---|
| `LEARNX_STAGE_4_FINAL_AUDIT.md` | `d5b09c2` | `a16a16e` |
| `STAGE_4_HANDOFF.md` | `9bdfe00` | `a16a16e` |
| `LEARNX_STAGE_4B_VALIDATION.md` | `4160d07` | `d6db788` |
| `STAGE_4B_HANDOFF.md` | `b6f8a72` | `d6db788` |
| `LEARNX_STAGE_4C_REMEDIATION_PLAN.md` | `f864f55` | `ca9c224`, revised `3b37933` |
| `STAGE_4C_HANDOFF.md` | `29ebc09` | `ca9c224`, revised `3b37933` |

All six exist once, match the blobs in those commits, and were read in full.

**Conflicts found**
1. `STAGE_4_HANDOFF.md` says "4D report: completed". No 4D report existed in the repository before this one. Repository history is authoritative: 4D had not been done.
2. The same file names report commit `a8a4aec…` and calls the branch unpushed. That object is not in the fetched history; the merged commit is `a16a16e`. The text is stale.

Neither affects a finding or task. The existing documents were left unchanged.

## 5. Commit history and application-code changes
`git diff --name-status 3f82e52 HEAD` lists six added files, all in `audit/stage-4/`.

| Change type | Since 4A |
|---|---|
| Documentation (audit) | 6 files: `a16a16e`, `d6db788`, `ca9c224`, `3b37933`, plus merges `ea7e565`, `446670f`, `e362d75` |
| Application source | None |
| Tests | None |
| Dependencies and lockfile | None |
| Build and configuration | None |

No task has been implemented, partly implemented or superseded, and no application regression risk was introduced.

## 6. Finding inventory reconciliation
**Table B.** IDs and titles as in 4C. Severity shows 4A → 4B. "Open" means present on `e362d75`. V-numbers refer to section 10.

| ID | Title | 4B status | Severity | Current code state | 4C disposition | Task | 4D assessment |
|---|---|---|---|---|---|---|---|
| S4-01 | App cannot be reloaded or reopened offline | CONFIRMED | P1 → P1 | Open | A. Implement | C-02 | Reproduced (V-09) |
| S4-02 | Account screens look real; any email with a 6+ character password proceeds | CONFIRMED | P1 → P1 | Open | B. After prerequisite | C-03 | Reproduced (V-12). Log in also accepts a 1-character password |
| S4-03 | Study days, daily hours and tracks cannot be changed after setup | CONFIRMED | P1 → P1 | Open | A | C-04 | Reproduced (V-13) |
| S4-04 | A running focus session is lost on reload | CONFIRMED | P2 → P2 | Open | A | C-08 | Reproduced (V-18) |
| S4-05 | Past dates are accepted for new and rescheduled sessions | CONFIRMED | P2 → P3 | Open | C. Investigate | INV-01 | Reproduced on both paths (V-19) |
| S4-06 | Only the latest deletion can be undone | CONFIRMED | P2 → P3 | Open | E. Defer | — | SOURCE only: single `undoInfo` value, code unchanged. Not re-reproduced |
| S4-07 | Escape discards a typed note without warning | CONFIRMED | P2 → P2 | Open | A | C-06 | Reproduced for Escape, outside click, Back (V-14) |
| S4-08 | Global search misses note text after the first 70 characters | CONFIRMED | P2 → P2 | Open | A | C-13 | Reproduced (V-22) |
| S4-09 | Success and "Saved locally" shown while writes fail | CONFIRMED | P2 → P2 | Open | A | C-05 | Reproduced for add session, note, import (V-16) |
| S4-10 | "Today" is fixed to Asia/Dhaka for every user | CONFIRMED | P2 → P2 | Open | C. Investigate | INV-02 | Reproduced (V-20) |
| S4-11 | Feedback always fails without a server endpoint | CONFIRMED | P2 → P2 | Open | D. Stage 5 / backend | C-10 | Reproduced (V-21) |
| S4-12 | No "No internet connection" state for videos | CONFIRMED | P2 → P2 | Open | A | C-09 | Reproduced (V-11) |
| S4-13 | Core dependencies are declared as "latest" | PARTIAL | P2 → P3 | Open | A | C-15 | SOURCE: 8 direct packages are "latest" |
| S4-14 | UI-07 suite fails near month end | CONFIRMED | P2 → P3 | Open | A | C-11 | Suite fails today, for a second cause (V-04) |
| S4-15 | Low contrast on "Saved locally" (light theme, desktop) | CONFIRMED | P3 → P3 | Open | A | C-14 | Reproduced, 3.58:1 (V-24) |
| S4-16 | Imported resources are not checked for URL scheme or shape | PARTIAL | P3 → P2 | Open | A | C-12 | Malformed stored-state crash reproduced (V-23). Import workflow NOT VERIFIED in 4D; `javascript:` case not re-run |
| S4-17 | README describes things the app does not do | CONFIRMED | P3 → P3 | Open | B | C-17 | SOURCE: README still lists Learning Preferences, Track Management, Demo choice, plan preview, and says no resources are seeded although three demo videos ship |
| S4-18 | A test run rewrites tracked screenshots | CONFIRMED | P3 → P3 | Open | A | C-16 | Reproduced in a scratch copy: 37 files changed (V-03) |
| S4-19 | One moderate npm audit advisory | CONFIRMED | P3 → P3 | Open | E. Defer | — | Still open; transitive, development-only path (V-06, V-25) |
| B-NEW-01 | First visit to Syllabus while offline crashes the whole app, and "Try again" does not recover | NEW, VERIFIED | P1 | Open | A | C-01 | Reproduced; cause confirmed (V-07) |
| B-NEW-02 | Unsaved Topic Hub note draft is discarded on navigation | NEW, VERIFIED | P2 | Open | A | C-07 | Reproduced (V-15) |
| B-NEW-03 | Small dialog text is below 4.5:1 contrast | NEW, VERIFIED | P3 | Open | A | C-14 | Reproduced (V-24) |

**Counts (recalculated):** 22 findings = 19 original (17 CONFIRMED, 2 PARTIALLY CONFIRMED) + 3 new. Severity: P0 0, P1 4, P2 9, P3 9. Dispositions: A 15, B 2, C 2, D 1, E 2, F 0.

## 7. Stage 4C task reconciliation
**Table C.** Expected scope and full acceptance criteria are in 4C section 10 (and section 11 for INV tasks), under the same task ID. Remaining work for every NOT STARTED task is the whole task. None has dependencies unless listed.

| Task | Title | Source | 4C priority | Disposition | Status | Verification required | Dependencies | 4C release relevance | 4D note |
|---|---|---|---|---|---|---|---|---|---|
| C-01 | Open the Syllabus offline without an app-wide error | B-NEW-01 | IMMEDIATE | A | NOT STARTED | Offline first-visit test; Syllabus and search suites | — | Potential blocker | Cause confirmed; 4C's static-import approach addresses it |
| C-02 | Make the app load and reload offline | S4-01 | IMMEDIATE | A | NOT STARTED | Offline reload and two-build update tests; real host | Host facts, for release verification | Potential blocker | Hosting still unknown |
| C-03 | Replace account-like screens with an honest local entry | S4-02 | BEFORE RELEASE | B | BLOCKED | Onboarding and draft-resume tests | DEC-1 | Potential blocker | Needed for any build without real authentication |
| C-04 | Let the learner change study days, daily time and tracks | S4-03 | BEFORE RELEASE | A | NOT STARTED | Per-field, reload, Auto-plan tests | — | Potential blocker | Largest task |
| C-05 | Report success only when data was saved | S4-09 | BEFORE RELEASE | A | NOT STARTED | Fault injection | — | Core workflow | Import case confirmed again |
| C-06 | Protect the note dialog draft | S4-07 | BEFORE RELEASE | A | NOT STARTED | Three close paths | — | Core workflow | |
| C-07 | Protect the unsaved Topic Hub draft | B-NEW-02 | BEFORE RELEASE | A | NOT STARTED | Navigation tests per topic | — | Core workflow | Preserve drafts per topic; Save creates one note; Cancel discards; no silent creation; reload and tab close out of scope |
| C-08 | Keep the focus timer across reload | S4-04 | BEFORE RELEASE | A | NOT STARTED | Controlled clock; two tabs | Closed-expiry rule, decided in task | Core workflow | |
| C-09 | Show "No internet connection" for videos when offline | S4-12 | BEFORE RELEASE | A | NOT STARTED | Offline/online test | — | Core workflow | |
| C-10 | Hide the feedback entry until delivery is configured | S4-11 | BEFORE RELEASE | D | BLOCKED | Builds with and without endpoint | DEC-2 | Non-blocking | 4D gate: CONDITIONAL (section 14) |
| C-11 | Make the UI-07 suite independent of the date | S4-14 | BEFORE RELEASE | A | NOT STARTED | Mid-month, month-end and prefix-collision dates | — | Non-blocking | Add D-NEW-01; 4D gate: CONDITIONAL |
| C-12 | Validate imported resources and fields before use | S4-16 | NEXT ITERATION | A | NOT STARTED | Crafted and real round-trip | — | Non-blocking | |
| C-13 | Search the whole note body | S4-08 | NEXT ITERATION | A | NOT STARTED | Late-word test | — | Non-blocking | |
| C-14 | Bring small muted text to 4.5:1 | S4-15, B-NEW-03 | NEXT ITERATION | A | NOT STARTED | axe, both themes | — | Non-blocking | Also scan Reschedule (V-24) |
| C-15 | Pin direct dependencies to their locked versions | S4-13 | NEXT ITERATION | A | NOT STARTED | Lockfile diff, `npm ci`, build | — | Non-blocking | |
| C-16 | Keep test runs from changing tracked screenshots | S4-18 | NEXT ITERATION | A | NOT STARTED | `git status` after run | — | Optional | |
| C-17 | Align the README with the released app | S4-17 | NEXT ITERATION | B | BLOCKED | Claim-by-claim walkthrough | C-03, C-04 | Optional | |
| INV-01 | Decide whether past-dated sessions are allowed | S4-05 | NEXT ITERATION | C | INVESTIGATION REQUIRED | Depends on answer | Owner | Non-blocking | |
| INV-02 | Decide which time zone defines "today" | S4-10 | BEFORE RELEASE | C | INVESTIGATION REQUIRED | Two time zones | Owner | Core workflow | |

**Counts (recalculated):** 19 tasks = 17 remediation + 2 investigations. Priority: IMMEDIATE 2, BEFORE RELEASE 10, NEXT ITERATION 7 (findings: 2, 10, 8, plus 2 deferred without tasks). Status: NOT STARTED 14, BLOCKED 3 (C-03, C-10, C-17), INVESTIGATION REQUIRED 2. Of the 17 remediation tasks, none is started.

## 8. Stage 4A–4C process quality
**Table D**

| Stage | Reliable | Weak or unsupported | Gaps |
|---|---|---|---|
| 4A audit | No finding proved false; reproduction steps worked where re-run | Syllabus marked PASS although it crashes offline; claimed 1366 visual review showed only a loading state for Syllabus (4B section 15) | Dialogs, onboarding, light theme |
| 4B validation | Statuses and severity changes are reasoned and consistent with 4D probes; three real defects added | Several items reused 4A observations instead of repeating them | Calculations not independently recomputed |
| 4C planning | Traceability complete; dependencies and product decisions kept open; C-01 cause inference proved correct | Approaches not prototyped; behaviour not re-run; C-11 approach does not cover D-NEW-01 | Hosting unknown |

**Overall:** sound, with moderate coverage. **Independence:** Claude produced 4A, 4B, 4C and this 4D, so shared blind spots are possible. This is not an external audit.

**Is the 4C roadmap safe to use?** Yes, with D-NEW-01 added to C-11. No other correction is needed before implementation.

## 9. Evidence and verification methodology
- Git: `rev-parse`, `log`, `diff --name-status`, `ls-tree`, `ls-remote`.
- `npm ci`, `npm run build`, `npm audit`, run in a scratch copy so tests could not alter the clone.
- Each `tests/e2e/*.mjs` except `run-all.mjs` (so `engine-data.mjs` was included), against `vite preview` on port 4173.
- Temporary Playwright probes outside the repository: fresh contexts, invented data, `localStorage` seeding, offline emulation, forced `setItem` failure, fixed clock and time zone. They are not committed, so section 10 states each procedure.
- axe-core 4.10.2, `color-contrast` rule only, reduced motion, installed outside the repository.

## 10. Targeted verification results
**Table E.** All are runtime checks in headless Chromium unless marked SOURCE.

| Ref | Procedure | Actual outcome | Remaining uncertainty |
|---|---|---|---|
| V-01 | Git baseline checks | As in sections 3–5 | — |
| V-02 | `npm ci`; `npm run build` | PASS; 1717 modules; lazy `CurriculumScreen` chunk 12.71 kB (4.49 gzip) | — |
| V-03 | 41 e2e files | 39 PASS, 2 FAIL (`f04-f12`, `ui07-ui08-ui09`). `pr13` first exceeded a 110 s runner limit, then passed 166/166 with 240 s. `pr27-verify` changed 37 tracked files in the scratch copy | Full suite is **not** passing |
| V-04 | Read UI-07 failure; run a temporary copy with selector `^="<day>,"` | Original: `^="Sunday, Jan 3"` matches Jan 3 and Jan 31 (2 cells). Copy: 84 checks pass | Month-end failure not re-run in 4D (4B evidence) |
| V-05 | `f04-f12`: 1 suite run plus 5 reruns; logs re-read during revision | 5 completed runs: 3 failed (suite run, reruns 1 and 3) with a 15 s `filechooser` timeout, 2 passed (reruns 2 and 4). Rerun 5 is invalid: it ended with `ERR_CONNECTION_REFUSED` when the preview server stopped at the command time limit | Cause not established. Intermittent, so not a deterministic failure; app defect neither shown nor ruled out |
| V-06 | `npm audit`; `npm audit --omit=dev` | 2 moderate vulnerable package entries, 2 distinct advisories: `minimatch` 11.0.15 (GHSA-p9q2-3w37-w9wr, GHSA-69rp-mmxg-f33g) and `@isaacs/nonrecursive-glob-match` 1.1.4 (GHSA-69rp). Without dev dependencies: 0 | Registry data as of the run date |
| V-07 | Load Home, go offline, open Syllabus; Try again offline and online; `import()` the chunk; reload | Full error screen, navigation gone. Try again fails both times. Direct `import()` succeeds after reconnect. Reload online recovers at `#/curriculum`; test note intact | **Confirmed cause:** React's lazy component keeps the rejected load; the boundary reset cannot retry it. Browser module cache ruled out in this Chromium only |
| V-08 | Visit Syllabus online, go offline, revisit | Renders | Same page session only |
| V-09 | Offline: Plan, Notes, Progress, Settings, Home; count service workers and manifest; reload | Routes render. 0 workers, 0 manifest. Reload: `ERR_INTERNET_DISCONNECTED`. No external request seen in the logged first-visit session | Deployed host behaviour |
| V-10 | Save a note offline, reconnect, reload; upload a PDF, go offline, Preview | Note persists. PDF viewer opens with a `blob:` frame | PDF page rendering and offline reload not verified |
| V-11 | Offline, play a bundled video | `iframe` rendered, no "No internet connection" text, "Open on YouTube" shown | Real YouTube playback |
| V-12 | Fresh profile: Create account and Log in with invented details; open Sign-in options | Both reach "Profile & Setup". Password not found in `localStorage`. Dialog offers Learner/Admin, Google, Apple, GitHub. README line 3 calls the app local-only; onboarding does not say so on the auth screen | Whether users rely on it is a judgement |
| V-13 | List Settings controls | Sign-in, theme, export, import, two resets, feedback, photo. No study-day, time or track control. Source messages still point to them | — |
| V-14 | Note dialog: type, then Escape / outside click / Back | Closed with no confirmation; reopened empty | Touch gestures |
| V-15 | Topic Hub new note, type, open Plan, return to topic | Draft gone; 0 notes stored | Browser Back path rests on 4B |
| V-16 | Force `setItem` to throw: add session, save note, import backup, reload | "Study session added", "Note saved" and "Backup restored" appear beside the failure toast; footer "Saved locally"; imported note absent after reload | Real quota exhaustion |
| V-17 | Store `{bad`, make the recovery-copy write fail, reload | Warning "Nothing will be saved this session"; raw data unchanged | Further actions in this mode not exercised |
| V-18 | Start focus, wait 3 s, reload | 44:57 returns to 45:00 | Expiry while closed |
| V-19 | Add session dated 2020-01-01; custom reschedule to 2020-01-01 | Both saved | — |
| V-20 | America/New_York, clock 2027-06-10T20:00Z | App shows Friday, Jun 11; device day is Thursday, Jun 10 | — |
| V-21 | Send feedback on the preview build | "Feedback delivery is not configured on this deployment"; message kept | Deployed configuration |
| V-22 | Search palette: early word, then word past position 120 | 1 result; 0 results | — |
| V-23 | Write a resource with an object as title directly into `localStorage` (seeded state, not a backup import), reload, open the topic's Resources, PDFs & Links | Whole-app error screen. This shows a downstream rendering crash on malformed stored state | Import path NOT VERIFIED in 4D. 4B section 6 (S4-16) records crafted backups in the browser; its steps were not preserved and 4D did not repeat them |
| V-24 | axe contrast at 320 and 1280, both themes: Home, Add session, Search, Reset, Reschedule | Footer 3.58 (light, 1280). Search heading 3.58 light, 4.4 dark. Dialog eyebrow 3.26 (Reset) and 3.58 (Reschedule) light, 4.4 (Reschedule) dark. Minutes hint 4.3 dark. Required: 4.5:1 (WCAG 2.2 AA 1.4.3) | Not every dialog or state |

| V-25 | `npm ls --all`; lockfile `dev` flags; search `src`, `vite.config.ts`, `index.html` for imports; search `dist/assets` for package names | Path: `shadcn` 4.24.1 (direct devDependency) → `ts-morph` → `@ts-morph/common` → `minimatch` → `@isaacs/nonrecursive-glob-match`. All flagged dev; both installed versions are in the advisory ranges; no import found; no name found in the bundle (weak evidence on minified output). `npm audit` reports a fix as available | Fix not applied or tested. Whether tooling use can feed it untrusted patterns is not assessed |

## 11. Current frontend implementation state
**Working in the checks run:** build; 39 of 41 suites (covering sessions, auto-plan, reschedule, undo, notes, import, reset, recovery backups); offline navigation between already loaded routes; local persistence; unreadable-data protection.

**Not working:** offline reload, first offline Syllabus visit, preference editing, draft protection, honest save feedback, timer recovery, offline video message, full note search, feedback delivery, malformed stored-resource handling, small-text contrast.

**Not implemented:** authentication, account data ownership, synchronization, cloud backup.

Progress and study-time calculations rest on existing suites; they were not independently recomputed.

## 12. Local-only preview readiness
A **public** preview is assessed here. A **private development preview** used by the owner can run today with these defects known; no written release criteria exist for it, so it gets no verdict.

**Table F**

| Area | Check | Result |
|---|---|---|
| Usability | App loads and routes navigate | Met online |
| Usability | Error recovery | Not met (C-01; V-23 for seeded malformed state) |
| Offline | Reload and reopen after first visit | Not met (C-02) |
| Offline | Syllabus available | Not met on first visit (C-01) |
| Offline | Local data read and write while loaded | Met (V-10) |
| Learning | Syllabus, topics, planning, sessions | Met per suites |
| Learning | Study preference editing | Not met (C-04) |
| Learning | Notes and drafts | Not met (C-06, C-07) |
| Data | Export, import, reset: normal path | Passes in the suites that exercise them and passed in V-03 (`browser`, `pr17`, `pr27`, `stage3f`, `ui11-ui23`, among others); `f04-f12` is intermittent (D-OBS-01). PDFs are excluded from backup (disclosed) |
| Data | Import: storage-write failure | Not met: "Backup restored" is shown although nothing was saved (V-16, C-05) |
| Data | Import: malformed resource data | NOT VERIFIED through the import path (C-12, gate UNDETERMINED) |
| Data | No silent loss | Not met (drafts, timer, single-level undo) |
| Data | Honest behaviour when storage fails or data is corrupt | Partly: corrupt data handled (V-17); false success on write failure (C-05) |
| Integrity | No fake account success; stated local-only limits | Not met (C-03) |
| Integrity | No simulated cloud-sync success | None observed |
| Integrity | Feedback works or is hidden | Not met (C-10). Conditional gate, section 14 |
| Usability | Responsive layout | Met per 4A matrix and suites; not rerun as a matrix |
| Usability | Contrast | Not met (C-14) |
| Usability | Keyboard, themes | Met per suites; screen reader and zoom not verified |
| Suitability | Preview limits described; no cloud backup claim | Not met on screen |

**Verdict: NOT READY.**

## 13. Login-enabled production readiness
**Table G**

| Area | Requirement | Current state |
|---|---|---|
| Authentication | Real sign-up, sign-in, sign-out, sessions, ownership, recovery | Not implemented |
| Initial setup | Authenticate, retrieve data, prepare offline copy, handle failure | Not implemented |
| Offline-first | Offline access after setup | Not met (C-01, C-02) |
| Offline-first | Offline sessions, notes, progress | Local only; works while loaded |
| Offline-first | Reconnect and synchronize | Not implemented |
| Data integrity | Ownership, conflicts, duplicates, cross-device, account backup | Not implemented |
| Operations | Hosting, environment configuration | Not in repository; NOT VERIFIED |
| Operations | Error reporting, security boundaries, support | None observed in repository; NOT VERIFIED |
| Operations | Dependency security (S4-19) | Development-only path; applicability UNDETERMINED |
| User-facing | Feedback works or is hidden (C-10) | Not met; conditional |
| Verification | Reliable regression suite (C-11, D-OBS-01) | Not met; conditional |

**Verdict: NOT READY.**

## 14. Release-gate register
**Table H.** Target A = public local-only preview; B = production. Every item is NOT STARTED unless section 7 says otherwise. Clearance means the 4C acceptance criteria pass, with evidence.

| Gate | A | B | User impact | Evidence | Action and clearance | Depends on | Uncertainty |
|---|---|---|---|---|---|---|---|
| C-01 | BLOCKED | BLOCKED | App lost until online reload | V-07 | C-01; offline first-visit test | — | Failed chunk after deploy untested |
| C-02 | BLOCKED | BLOCKED | App cannot open offline | V-09 | C-02; offline reload and update tests, real host | Hosting | Host behaviour |
| C-03 | BLOCKED | BLOCKED | False belief in account and backup | V-12 | A: C-03. B: real authentication (G-P1) | DEC-1 | — |
| C-04 | CONDITIONAL | BLOCKED | Plan cannot fit the learner | V-13 | C-04. PROPOSED condition for A: implement it, or owner accepts fixed preferences, the preview says so and dead-end messages are removed | Owner approval | Preview scope undefined |
| C-05 | CONDITIONAL | CONDITIONAL | Unsaved data reported as saved | V-16 | C-05; fault injection | — | Real quota |
| C-06 | CONDITIONAL | CONDITIONAL | Typed note lost | V-14 | C-06 | — | Touch |
| C-07 | CONDITIONAL | CONDITIONAL | Typed note lost | V-15 | C-07 | — | — |
| C-08 | CONDITIONAL | CONDITIONAL | Study time lost | V-18 | C-08 | — | — |
| C-09 | CONDITIONAL | CONDITIONAL | Unexplained blank video | V-11 | C-09 | — | Real playback |
| INV-02 | UNDETERMINED | UNDETERMINED | Wrong day outside Bangladesh | V-20 | Record decision | Owner | Audience |
| C-10 | CONDITIONAL | CONDITIONAL | Visible action cannot succeed; error is honest and the message is kept | V-21 | Before release the control is either connected to a real, working destination (delivery verified) or hidden/removed from the public interface | DEC-2 | Deployed configuration |
| C-11 + D-NEW-01 | CONDITIONAL | CONDITIONAL | None directly; UI-07/08/09 regressions can go unchecked | V-03, V-04 | Repository suite passes on the C-11 and D-NEW-01 dates before it is used to clear a gate | — | Month-end case rests on 4B |
| D-OBS-01 (`f04-f12`) | CONDITIONAL | CONDITIONAL | None shown; weakens evidence for the Import button and file input | V-05 | Find the cause or stabilise the run, or document another verification of F04/F12 | — | Cause unknown |
| C-12 | UNDETERMINED | CONDITIONAL | Crash on malformed stored data; whether a backup file can produce it was not verified in 4D | V-23; 4B S4-16 | A: import a crafted backup and record the result (below). B: verify the same path, and C-12 before imports feed account data (PROPOSED) | — | Import-path exposure NOT VERIFIED in 4D |
| C-13 | NOT A BLOCKER | NOT A BLOCKER | Search misses text | V-22 | Later | — | — |
| C-14 | NOT A BLOCKER | CONDITIONAL | Small text hard to read | V-24 | C-14 if AA is a production requirement | Owner | No stated target |
| C-15, C-16, INV-01, S4-06 | NOT A BLOCKER | NOT A BLOCKER | Low | Section 6 | Later | — | — |
| S4-19 | NOT A BLOCKER | UNDETERMINED | None shown to app users | V-06, V-25 | B: assess advisory applicability to tooling, build and CI use | Deployment and CI setup | Audit observation, not a verified vulnerability |
| C-17 | NOT A BLOCKER | CONDITIONAL | Misleading documentation | SOURCE | Update before release | C-03, C-04 | — |
| G-P1 Authentication | — | BLOCKED | No accounts | V-12 | Plan in Stage 5, build in Stage 6; real sign-up/in/out tests | Stage 5 | — |
| G-P2 Initial setup and sync | — | BLOCKED | No account data or recovery | SOURCE | Same; offline, conflict and duplicate tests | G-P1 | — |
| G-P3 Hosting, security, error reporting, support | — | UNDETERMINED | Unknown | Not in repository | Define and verify on deployment | Owner | All |

**Why C-10 is CONDITIONAL, not BLOCKED:** no data is lost, no core learning workflow depends on it, and the failure is reported honestly (4C: important but non-blocking). It is still a visible action that cannot succeed, so it must be resolved before public release. This does not choose between DEC-2's options.

**Why C-11 and D-OBS-01 are CONDITIONAL:** neither is a shown user-facing defect. The affected suites cannot be relied on to clear a gate, and no adequate alternative verification is documented: V-04 is a one-date scratch experiment.

**Why S4-19 is NOT A BLOCKER for the preview:** the path is development-only (V-25), the audit without dev dependencies reports 0, and no app import was found. This is not a finding that the advisories are harmless.

**Why C-12 is UNDETERMINED for the preview:** Import backup is open to any user. V-23 shows that malformed stored data crashes the view, but it seeded `localStorage` directly. 4B reported that crafted backups in the browser were accepted and caused the crash, but its reproduction steps were not preserved and 4D did not repeat them. That is not enough to clear the gate or to confirm a blocker.

**To resolve it:** in a fresh profile, import a backup that holds a resource with an object as its title, using Import backup. Then reload, open that topic's PDFs & Links, and record the file and steps. If the import is rejected or the value is made safe and the view renders, C-12 becomes NOT A BLOCKER. If the view crashes, it becomes CONDITIONAL: before release, C-12 is implemented and verified.

## 15. Stage 4C roadmap review
Task IDs, grouping and sequence stand: C-11, C-01, C-02, C-05, C-06, C-07, C-08, C-04, C-03, C-09, C-10, INV-02, C-12, C-13, C-14, C-15, C-16, INV-01, C-17. Serialise edits to `src/app/App.tsx`. C-01 and C-02 stay separate: precaching would hide the offline trigger but not the unrecoverable lazy load.

**D-NEW-01 (PROPOSED, extends C-11; C-11 itself is unchanged):** make the month-cell selector match one date exactly. Fixing the clock alone can leave the `Jan 3` / `Jan 31` collision on other dates. Accept when the suite passes with clocks at mid-month, month end and a collision date, with no fewer checks.

**D-OBS-01 (watch item, formerly U-2):** separate from C-11, and not a 4C task. Investigate `f04-f12` before using it as completion evidence. Passing reruns do not resolve it. Needed: diagnostics at the failing step and repeated runs with a stable server; PROPOSED pass rule: 20 consecutive passes.

**UI-07** is a confirmed test defect (ambiguous selector), not a verified application defect. The 84-check pass in V-04 was a diagnostic experiment on a scratch copy. The repository test is unmodified and still fails.

U-1 (onboarding saves sessions without showing them) was not re-checked and stays unverified.

## 16. Required remaining remediation
**Table K**

| Order | Task(s) | Outcome and reason | Priority | Depends on | Acceptance / verification | Target |
|---|---|---|---|---|---|---|
| 1 | C-11, D-NEW-01; D-OBS-01 | Trustworthy regression evidence | BEFORE RELEASE | — | 4C C-11 and section 15 | A, B |
| 2 | C-01 | No app-wide offline crash | IMMEDIATE | — | 4C C-01 | A, B |
| 3 | C-02 | Offline reload | IMMEDIATE | Hosting for release check | 4C C-02 | A, B |
| 4 | C-05 | Honest saving (data integrity) | BEFORE RELEASE | — | 4C C-05 | A, B |
| 5 | C-06, C-07, C-08 | No lost notes or study time | BEFORE RELEASE | — | 4C entries | A, B |
| 6 | C-04 | Editable preferences | BEFORE RELEASE | — | 4C C-04 | A, B |
| 7 | C-03 | Honest entry | BEFORE RELEASE | DEC-1 | 4C C-03 | A |
| 8 | C-09, C-10 | Honest offline and feedback states | BEFORE RELEASE | DEC-2 for C-10 | 4C entries | A, B |
| 9 | INV-02 | Date rule | BEFORE RELEASE | Owner | 4C INV-02 | A, B |
| 10 | C-12 to C-16, INV-01, C-17 | Hardening, usability, hygiene | NEXT ITERATION | As 4C; C-12 may be needed earlier for A (row below) | 4C entries | B mainly |
| Before preview decision | C-12 import-path check (verification only) | Settle the preview gate | Gate step; C-12 stays NEXT ITERATION | — | Section 14 | A |
| 11 | Stage 5, then Stage 6 | Authentication, ownership, sync | Required for B | Sections 20, 21 | To be defined in Stage 5 | B |

Deferred: S4-06, S4-19. Verified complete: none.

## 17. Product decisions requiring approval
**Table I.** No approval was found in the repository for any of these. Owner approval is required for each.

| ID | Status | Question (4C wording) | Related | Why it matters; options and risks | Recommendation (PROPOSED) | If left open | Blocks |
|---|---|---|---|---|---|---|---|
| DEC-1 | OPEN | "is a local-only preview published before the login-enabled production release, or does publication wait for login?" | C-03, S4-02 | Preview: early feedback, but data can be lost with browser data and C-01–C-03 must be done. Wait: less rework, no early users | None; it depends on the owner's launch goal | C-03 stays blocked | Preview |
| DEC-2 | OPEN | "hide feedback, or provide an endpoint?" | C-10, S4-11 | Hide or remove: no dead action, no reports. Connect: reports arrive, needs a server and data handling | None. Either option can meet the release condition in section 14; the owner chooses | Neither target can clear the C-10 gate | Public preview and production (conditional) |
| INV-01 | OPEN | "Is back-logging past study intended?" | S4-05 | Three behaviours, section 17.1 | PROPOSED per behaviour, section 17.1 | Inconsistent limits remain | Neither target |
| INV-02 | OPEN | "Are users outside Bangladesh in scope?" | S4-10 | Two decisions, section 17.2 | Section 17.2 | Date rule undefined for Stage 5 | Preview and production (undetermined); needed in Stage 5 |

DEC-1 affects what Stage 5 must plan for existing local data, but does not block starting it.

### 17.1 INV-01: past-dated sessions
No repository requirement covers any of these (4C INV-01). Current behaviour is not evidence of intent.

| Behaviour | Observed now | Recommended default (PROPOSED) | Decision needed |
|---|---|---|---|
| A. Record a completed session for a past date | SOURCE: no dedicated form; Add session creates an upcoming, not-done session. Adding a past one and then marking it complete: NOT VERIFIED | Allow, as an explicit completed entry | Is this wanted, and how does it count in progress? |
| B. Create a new scheduled session in the past | VERIFIED: accepted (V-19); SOURCE: saved as upcoming | Reject | Allow or reject |
| C. Reschedule a session to a past date | VERIFIED: a typed past date is accepted and saved as rescheduled (V-19); SOURCE: the input sets a minimum of today | Reject | Allow or reject |

Task: INV-01 (NEXT ITERATION). Release gate: NOT A BLOCKER for either target. The answer is needed for Stage 5 validation rules (P-13).

### 17.2 INV-02: audience and time zone
| Decision | Current state | Options | Recommendation |
|---|---|---|---|
| A. Audience: are users outside Bangladesh intended? | Not documented: no statement found in `README.md` or `docs/*.md`. Bangladesh-first has no documentary support; Bangladesh-only is not approved | International; Bangladesh-first; Bangladesh-only | None |
| B. Time-zone policy for scheduling, session dates, history, date calculations and display | VERIFIED: "today" is Asia/Dhaka (V-20). SOURCE: sessions store a date string and start time with no zone | Fixed Asia/Dhaka; device zone; a saved per-user zone | PROPOSED: decide after A, and state how existing and travelling users' dates are treated |

Choosing international support does not by itself choose a policy. Both parts need owner approval. Task: INV-02 (BEFORE RELEASE); gate UNDETERMINED for both targets.

## 18. Technical questions and assumptions
- Hosting platform, base path and cache headers: unknown.
- What happens to existing browser data when accounts arrive: undecided.
- Timer expiry while closed (C-08): rule undecided.
- INFERRED: a failed chunk load after a new deployment would behave like C-01. Not tested.
- Owner-stated offline requirement and "No internet connection" message are not recorded in repository requirements.

## 19. Testing, accessibility, compatibility and deployment limits
NOT VERIFIED: physical devices and touch; Safari/iOS; Firefox; screen readers; 200% zoom; real YouTube; PDF page rendering; large data and real storage quota; performance; deployed hosting; service-worker update behaviour; CI (no workflow); lint (no script). The 168-cell responsive matrix was not rerun as a matrix. Backup import of malformed resources and the applicability of the S4-19 advisories were not verified. Source was not reviewed line by line.

## 20. Stage 5 backend planning input
**Table J.** Priority: R = required for Stage 5, I = important for Stage 5, D = deferred to Stage 6. Facts are SOURCE from `src/` at `e362d75`. No schema, API or technology is proposed.

| Req | Purpose and link | Collect or decide | Available now | Missing | Depends on | Pri | Expected Stage 5 output | Before Stage 6 |
|---|---|---|---|---|---|---|---|---|
| P-01 | Accounts (S4-02) | Identity, sign-in methods, account lifecycle, deletion, roles (an Admin tab exists) | Demo UI; `entryMethod` demo/signin/signup | All real requirements | DEC-1 | R | Account requirements | Yes |
| P-02 | Data ownership | Which data belongs to a user | Single local state, no user ID | Boundaries | P-01 | R | Ownership list | Yes |
| P-03 | Existing local data | Keep, merge or discard on first sign-in; legacy compatibility | Key `zero-job-ready-react-v1`; PDFs in IndexedDB `zero-job-ready-resource-files-v1` | Migration rule | P-01, DEC-1 | R | Migration requirements | Yes |
| P-04 | Profile and preferences (C-04) | Fields to keep per account | name, photo, startDate, targetDate, dailyMinutes, availableDays, restDays, includeExt, active/paused tracks, allocation, Home side tracks, theme | Which are editable and synced | C-04 | R | Field inventory | Yes |
| P-05 | Curriculum content | Programs, tracks, phases, topics, subtopics; owner; versioning | `curriculum.json`: 15 phases, 33 modules, 137 topics, 568 subtopics; 5 track IDs; `reference.json` has `programVersion`; source in `docs/reference/` | Update policy | — | R | Content catalogue and ownership | Yes |
| P-06 | Videos and links | Metadata, source, usage rights, availability | 3 bundled demo videos on topic 1.1.1; user resources: youtube, link, pdf | Wider catalogue; rights review | P-05 | R | Resource register | Yes |
| P-07 | PDFs and offline assets | Which must be available offline; size limits; backup | User uploads, 30 MB each, not in JSON backup | Catalogue, storage and sync intent | P-06 | R | Asset and download requirements | Yes |
| P-08 | Learning records | Sessions, planned and actual minutes, statuses, notes, progress, review flags, confidence | Present in local state | Retention, deletion, history | P-02 | R | Record inventory | Yes |
| P-09 | Offline-first | Required offline data, initial preparation, sync boundaries, recovery | Local persistence; no shell caching | All sync rules | C-02, P-02 | R | Offline requirements | Yes |
| P-10 | Conflicts and duplicates | Two devices editing or deleting the same item | Cross-tab adoption only | Rules | P-09 | R | Conflict questions with answers | Yes |
| P-11 | Dates (INV-02) | Audience, then zone policy for scheduling, session dates, history, calculations and display | "Today" hard-coded to Asia/Dhaka | Both decisions | Owner | R | Audience statement and date rule | Yes |
| P-12 | Identifiers and integrity | Stable IDs and relationships; versioning | Topic IDs; subtopic IDs derived from topic ID and position; client-generated note and resource IDs | Uniqueness across devices; effect of curriculum edits | P-05 | I | Integrity rules | Yes |
| P-13 | Validation (C-12, INV-01) | Acceptance of imported and synced data; rule for each past-date behaviour | Partial client normalisation | Rules for resources and dates | C-12, INV-01 | I | Validation requirements | Yes |
| P-14 | Seed data | What ships with a new account | Curriculum and demo videos | Decision | P-05, P-06 | I | Seed list | Yes |
| P-15 | Feedback (S4-11) | Destination, recipient, contact-email handling | Form with category, message, email | Destination | DEC-2 | I | Delivery requirement | No |
| P-16 | Operations | Hosting, environments, error reporting, access control, support | Nothing in repository | All | Owner | I | Constraints list | Yes |
| P-17 | Build of auth, sync, feedback endpoint | — | — | — | P-01 to P-16 | D | None in Stage 5 | Stage 6 work |

## 21. Stage 6 implementation boundary
Stage 5 plans and prepares data. Stage 6 implements authentication, account ownership, synchronization, server storage and feedback delivery, and integrates them with the frontend. None of these exists today. Stage 4C tasks are frontend work and can proceed independently of Stage 5 once approved; completing them does not make production ready.

## 22. Recommended next actions
1. Review and merge these two documents.
2. Answer DEC-1, DEC-2, INV-01 and INV-02.
3. Run the C-12 import-path check before deciding on a preview.
4. Approve Stage 5 separately, starting with P-01 to P-03.
5. Approve frontend remediation separately, in the section 16 order.

## 23. Stage 4D completion verdict
**COMPLETE WITH LIMITATIONS.** All 22 findings and 19 tasks are reconciled and both targets assessed. Limits: section 19, four open decisions, an unexplained flaky suite, and no independent reviewer. This verdict concerns the audit only; neither release target is ready.
