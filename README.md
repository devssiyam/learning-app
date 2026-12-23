# Zero to Job Ready — V8 Learning Workspace

A mobile-first, local-only learning workspace built around the supplied curriculum. The interface uses the V8 neutral palette, locally embedded fonts and customized shadcn New York components (Radix). Note formatting uses plain Markdown to preserve existing backups. No real provider authentication, backend, cloud sync, push, or reminders are connected.

## Project structure

```text
src/
  app/          App shell and error boundary
  features/     one folder per feature (onboarding, syllabus, topic, notes, feedback)
  components/   ui (shadcn) and shared components
  content/      curriculum and reference JSON
  lib/          small helpers
  types/        shared types
  assets/       fonts
  styles/       global CSS (import order is set in main.tsx)
tests/
  e2e/          behaviour checks
  screenshots/  screenshot scripts
scripts/        content tooling
docs/           checklist, audits, source references
```

## Run locally

```bash
npm ci
npm run dev
npm run build
```

## Learning tracks

- **Main Track — Full-Stack Development:** primary roadmap and default scheduling priority.
- **Side Tracks — DSA, Generative AI, System Design:** independent modules and progress; can be paused/resumed without deleting anything.
- **Career & Engineering Practice:** an additional Side Track that keeps Interview Preparation, Open Source Contribution, and Technical Presence organized instead of dropping source curriculum content.

The original curriculum phases, module/topic ordering, stable topic IDs, optional extensions, and totals remain sourced from `docs/reference/Zero_to_job_ready_v1.0.md`. `src/content/curriculum.json` now carries canonical Track IDs at Phase, Module and Topic level plus 568 unique stable Subtopic IDs derived from each preserved Topic ID and curriculum position. Existing browser data migrates in place: old sessions are assigned a Track from their topic where possible, legacy note links migrate to stable topic IDs, old indexed Subtopic checks migrate to ID-keyed progress, and new track preferences/resources receive safe defaults.

## First launch

Welcome offers Demo, Sign in, and Sign up choices, all explicitly local-only. A resumable three-step flow collects weekly availability, daily hours, dates, optional extensions and active Tracks; Main Track is required. A personalized first-week preview labels each session by Track and is not persisted until **Confirm plan**. Setup may be skipped.

## Main workspace

- **Home:** Main Track progress is the lead card with topic totals, next milestone and schedule status. Side Track progress, daily/weekly session counts and focus time are distinct; topic navigation and session completion are separate actions.
- **Plan:** Track and status filters; every session displays Track identity, duration once, collapsible subtopic progress, conflict/workload warnings, rescheduling and undo. Auto-plan spreads available time using Track allocation, prioritizes Main Track by default, previews changes, and only adds sessions after confirmation. Existing/completed/manual sessions are not overwritten.
- **Syllabus:** Track → module → topic navigation, Continue Learning, subtopic completion and review markers, status filters, and direct access to the Topic Learning Hub. The source curriculum content/order is unchanged.
- **Topic Learning Hub:** shared responsive detail page opened from Home, Plan, Syllabus, Continue Learning and linked Notes. Overview includes the curriculum facts and subtopics. Resources support real user-supplied YouTube links, reference/practice URLs, and local PDFs (preview/download). No fabricated resources are seeded. Notes autosave locally, support multiple notes per topic and optional stable subtopic links.
- **Notes:** All Notes and Browse by Topic views; search plus Track/topic/date/type filters, personal/topic distinction, updated/created sorting, editing, undoable deletion, and direct Topic Hub navigation.
- **Progress:** overall and Track-wise progress; schedule status (Ahead/On Track/Behind/Insufficient Data), rolling weekly planned/completed blocks, available-day metrics, planned hours vs timer-recorded focus hours, and a history-gated completion estimate clearly labeled as an estimate.
- **Settings:** Account & Authentication, Learning Preferences, Track Management/allocation, Appearance & Accessibility, Data & Privacy, and Danger Zone. Track pause preserves progress. Progress reset and workspace reset are separate, confirmed actions.

## Data, resources and backup

Learning state is stored in localStorage. Topic IDs are curriculum IDs; subtopic IDs are deterministic topic-ID/index keys, so they remain stable against label edits. Sessions carry Track and Topic IDs; Topic completion is independent of Session completion. Focus timer completions record actual focused minutes.

Resource links and Note/Track metadata are included in JSON backup. PDF file bytes are stored in IndexedDB rather than localStorage, are not included in JSON backup, and remain on the device where uploaded; export a separate PDF copy before moving devices. A full workspace reset removes both app data and local PDF files.

## Resource availability

The supplied curriculum source contains no per-topic lecture URLs or PDF files. To honor the “no invented curriculum/resources” requirement, the app starts with honest empty states. Learners can add real links and PDFs in the Topic Learning Hub; YouTube links are validated as YouTube domains.

## QA and previews

`docs/IMPLEMENTATION_CHECKLIST.md` contains the exhaustive feature checklist and latest verification record. Screenshot scripts in `tests/screenshots/` write to `previews/`, which Git ignores. Verification covers fresh/resumable onboarding, track allocation and pause/resume, cross-screen Hub navigation, stable subtopic progress/review/position, autosaved notes, YouTube URL validation, PDF upload/preview, backup-safe resource handling, existing plan safety, and 320px/tablet/desktop overflow checks.

Authentication remains a demo UI only. The app is not production-connected to identity, storage, or cloud services.

## V8 browser regression suite

After `npm ci`, run `npx playwright install chromium`, `npm run build` and `npm run preview`. In a second terminal run `npm run test:browser`. Set `QA_ALL_WIDTHS=1` to capture the full responsive screenshot matrix. Set `APP_URL` to override the preview URL or `CHROMIUM_PATH` to use an installed Chromium executable.

The suite uses fresh browser contexts, exercises the local demo (not real identity providers), advances the browser clock for timing and scheduling checks, and writes screenshots and test exports to a new temporary directory. It checks YouTube link handling, not external playback. The PDF round-trip uses a print of the syllabus. After restoring a backup without the local PDF, choose **Preview → Reconnect PDF** and select the original file. JSON backups do not embed file bytes.
