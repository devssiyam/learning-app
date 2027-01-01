# Stage 4B Handoff

- Repository: `devssiyam/learning-app`; branch `audit/stage-4b-validation`
- 4A baseline: `3f82e5277866ef39a18f401f555a8988a86f9acb`
- Main validated: `ea7e5654abae019f1671b75db765f0010069e73c` (only 4A documents added since baseline)
- Status: **COMPLETE WITH LIMITATIONS**
- 4A documents: `audit/stage-4/LEARNX_STAGE_4_FINAL_AUDIT.md`, `audit/stage-4/STAGE_4_HANDOFF.md`
- 4B documents: `audit/stage-4/LEARNX_STAGE_4B_VALIDATION.md`, `audit/stage-4/STAGE_4B_HANDOFF.md`

## Original findings
| ID | Status | Severity | Class |
|---|---|---|---|
| S4-01 | CONFIRMED | P1 | FRONTEND DEFECT |
| S4-02 | CONFIRMED | P1 | FRONTEND UX / FEEDBACK ISSUE (real login: CROSS-LAYER DEPENDENCY) |
| S4-03 | CONFIRMED | P1 | FRONTEND DEFECT |
| S4-04 | CONFIRMED | P2 | FRONTEND DEFECT |
| S4-05 | CONFIRMED | P3 (was P2) | REQUIREMENT UNCLEAR |
| S4-06 | CONFIRMED | P3 (was P2) | FRONTEND DEFECT |
| S4-07 | CONFIRMED | P2 | FRONTEND DEFECT |
| S4-08 | CONFIRMED | P2 | FRONTEND DEFECT |
| S4-09 | CONFIRMED | P2 | FRONTEND UX / FEEDBACK ISSUE |
| S4-10 | CONFIRMED | P2 | REQUIREMENT UNCLEAR |
| S4-11 | CONFIRMED | P2 | BACKEND DEPENDENCY (hiding the entry is frontend) |
| S4-12 | CONFIRMED | P2 | FRONTEND DEFECT |
| S4-13 | PARTIALLY CONFIRMED | P3 (was P2) | FRONTEND DEFECT (maintenance) |
| S4-14 | CONFIRMED | P3 (was P2) | FRONTEND DEFECT (test only) |
| S4-15 | CONFIRMED | P3 | FRONTEND DEFECT |
| S4-16 | PARTIALLY CONFIRMED | P2 (was P3) | FRONTEND DEFECT |
| S4-17 | CONFIRMED | P3 | FRONTEND DEFECT (documentation) |
| S4-18 | CONFIRMED | P3 | FRONTEND DEFECT (test only) |
| S4-19 | CONFIRMED | P3 | FRONTEND DEFECT (tooling) |

## New findings
| ID | Severity | Title |
|---|---|---|
| B-NEW-01 | P1 | First visit to Syllabus while offline crashes the whole app, and "Try again" does not recover |
| B-NEW-02 | P2 | Unsaved Topic Hub note draft is discarded on navigation |
| B-NEW-03 | P3 | Small dialog text is below 4.5:1 contrast |

- Needing further evidence: none. Unverified observations: U-1 (onboarding saves sessions unseen), U-2 (intermittent file-chooser test).
- Resolved since 4A: none.
- Disagreements: report section 15. Severity changes: S4-05 P2→P3, S4-06 P2→P3, S4-13 P2→P3, S4-14 P2→P3, S4-16 P3→P2.
- Gaps: report sections 11 and 14. Independence is limited because Claude wrote both stages.
- Dependencies: real login and feedback delivery need a backend; misleading auth screens and missing offline shell are frontend matters. Time zone (S4-10) and back-logging (S4-05) need an owner decision.

## Starting point for Stage 4C
After the owner approves 4B: take the 22 entries (19 original, 3 new) with the reassessed severities as input. P1 set: S4-01, S4-02, S4-03, B-NEW-01. 4A's section 14 sequence predates 4B and should not be reused without review.

## Continuing without repeating work
Read this file, then report sections 6, 9, 11 and 14. Check whether `main` moved past `ea7e565`; if so, review only the new commits. Do not edit the 4A documents. To run tests: `npm ci`, `npm run build`, `npx vite preview --port 4173`, then `CHROMIUM_PATH=<chromium> APP_URL=http://localhost:4173 node tests/e2e/<file>.mjs`. `pr27-verify.mjs` modifies tracked screenshots; restore them. `ui07` fails on some calendar dates.
