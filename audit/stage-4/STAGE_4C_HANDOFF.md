# Stage 4C Handoff

- Repository `devssiyam/learning-app`, branch `main`, HEAD `446670f1e246c82dfe8cc9d32efa6a71f8a14ede`
- 4A baseline `3f82e5277866ef39a18f401f555a8988a86f9acb`; 4B validated `ea7e5654abae019f1671b75db765f0010069e73c` (COMPLETE WITH LIMITATIONS)
- Previous documents in `audit/stage-4/`: LEARNX_STAGE_4_FINAL_AUDIT.md, STAGE_4_HANDOFF.md, LEARNX_STAGE_4B_VALIDATION.md, STAGE_4B_HANDOFF.md
- 4C documents: LEARNX_STAGE_4C_REMEDIATION_PLAN.md, STAGE_4C_HANDOFF.md (PR #49, branch `audit/stage-4c-remediation-plan`; revised after owner review)
- Stage boundary: Stage 5 is backend planning and data preparation; Stage 6 implements backend integration, authentication and synchronization
- Verdict: **COMPLETE WITH LIMITATIONS**

## Counts
19 original Stage 4A findings (17 CONFIRMED, 2 PARTIALLY CONFIRMED) plus 3 verified Stage 4B findings, 22 in total. Severity, all 22: P0 0, P1 4, P2 9, P3 9 (original 19 after 4B: P1 3, P2 8, P3 8; new 3: one each). Changes: S4-05, 06, 13, 14 P2→P3; S4-16 P3→P2.

| Disposition | Findings | Count |
|---|---|---|
| A. IMPLEMENT | S4-01, S4-03, S4-04, S4-07, S4-08, S4-09, S4-12, S4-13, S4-14, S4-15, S4-16, S4-18, B-NEW-01, B-NEW-02, B-NEW-03 | 15 |
| B. IMPLEMENT AFTER PREREQUISITE | S4-02, S4-17 | 2 |
| C. INVESTIGATE BEFORE IMPLEMENTATION | S4-05, S4-10 | 2 |
| D. STAGE 5 / BACKEND DEPENDENCY | S4-11 | 1 |
| E. DEFER | S4-06, S4-19 | 2 |
| F. NO REMEDIATION REQUIRED | — | 0 |
| Total |  | 22 |

| Execution priority | Findings | Tasks |
|---|---|---|
| IMMEDIATE | 2 | 2 |
| BEFORE RELEASE | 10 | 10 |
| NEXT ITERATION | 8 | 7 |
| DEFERRED | 2 | 0 |
| Total | 22 | 19 |

## Tasks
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

## Dependencies and order
DEC-1 → C-03; DEC-2 → C-10; C-03 and C-04 → C-17; INV tasks await the owner. Order: C-11, C-01, C-02, C-05, C-06, C-07, C-08, C-04, C-03, C-09, C-10, INV-02, C-12, C-13, C-14, C-15, C-16, INV-01, C-17. Serialise App.tsx edits (includes C-07).

## Potential release blockers
C-01 (B-NEW-01), C-02 (S4-01), C-03 (S4-02), C-04 (S4-03).
- **Local-only preview** (only if DEC-1 allows one): labelled as a preview, no fake account screens (C-03).
- **Login-enabled production release** (intended): also blocked until real authentication is implemented in Stage 6.

## Frontend, backend, deferred
| Class | Tasks |
|---|---|
| FRONTEND-ONLY | C-01, C-02, C-04, C-05, C-06, C-07, C-08, C-09, C-11, C-12, C-13, C-14, C-15, C-16, C-17 |
| CROSS-LAYER | C-10 |
| BACKEND-DEPENDENT | — |
| REQUIREMENT/PRODUCT DECISION REQUIRED | C-03, INV-01, INV-02 |

Planning in Stage 5 and implementation in Stage 6: authentication and synchronization (S4-02), feedback delivery (S4-11). Deferred: S4-06, S4-19. Resolved: none.

## Limitations
Unresolved owner decisions: DEC-1 (publish a local-only preview or wait for login), DEC-2 (hide feedback or provide an endpoint), INV-01 (past-dated sessions), INV-02 (time zone for "today"). Also unknown hosting, U-1, U-2, no real-device or assistive-technology testing, no independent reviewer.

## Starting point for Stage 4D
After owner approval: check whether main moved past `446670f`; read plan sections 2, 17, 18 and 20 and 4B section 14; record which tasks have been implemented and verified; state which release target is being assessed (local-only preview or login-enabled production); then assess readiness. If none are implemented, all four potential blockers remain open.
