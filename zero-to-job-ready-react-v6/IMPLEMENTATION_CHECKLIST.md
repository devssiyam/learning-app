# Improvement Plan — V6 Completion Checklist

**Project:** Zero to Job Ready mobile learning workspace  
**Visual constraint:** Existing charcoal/indigo dark glass identity retained  
**Auth/back-end scope:** Demo-only. No provider auth, cloud sync, push or reminders are connected.

## Phase 1 — Track Architecture + Data Model

- [x] Main Track is **Full-Stack Development** and remains active; auto-plan uses it as the default scheduling priority.
- [x] Independent Side Tracks: **DSA**, **Generative AI**, and **System Design**.
- [x] Additional **Career & Engineering Practice** Side Track retains interview prep, open-source and technical-presence source curriculum instead of omitting it.
- [x] Track IDs are stable and curriculum phases map deterministically into their Tracks.
- [x] Track modules, topics and progress are calculated independently from source topic IDs.
- [x] Track selection and relative allocation are configurable; new onboarding uses Main-first allocation.
- [x] Side Tracks pause/resume without clearing progress; Main Track cannot be paused.
- [x] Every persisted Study Session has a Track ID and Topic ID when associated; legacy sessions are migrated without replacing dates/completion.
- [x] The regenerated curriculum stores canonical Track IDs on each Phase, Module and Topic; parser output is reproducible.
- [x] Topic and Subtopic completion are independent from Session completion.
- [x] Stable Subtopic IDs are emitted in curriculum data, derive from stable Topic ID + immutable curriculum index, and are unique across all 568 Subtopics.
- [x] Subtopic progress is persisted by stable Subtopic ID; legacy topic-code/index arrays migrate in place. Last viewed Subtopic persists.
- [x] Notes and resources support stable Topic/Subtopic IDs. Resource metadata is separate from PDF bytes.
- [x] Legacy localStorage settings, sessions, notes, completion and subtopic state are preserved and normalized with safe Track/resource defaults.

## Phase 2 — Topic Learning Hub + Subtopic Experience

- [x] One dedicated responsive Topic Learning Hub is reachable from Home, Plan, Syllabus, Continue Learning, Progress and linked Notes.
- [x] Hub Overview displays title/code, Track, Module, curriculum estimate, subtopic progress, curriculum-provided subtopics and honest absence of unprovided description/objectives.
- [x] Every subtopic can be selected, completed/reopened, marked Review Needed, and assigned as the user's learning position.
- [x] Topic completion and subtopic completion stay separately available; subtopic completion updates topic-progress status.
- [x] Continue shortcut prioritizes in-progress, then last-viewed, then next unfinished active-track topic.
- [x] Topic status filters include Not Started, In Progress, Completed and Review Needed (including subtopic review markers).

## Phase 3 — Resources + YouTube/PDF + Topic Notes

- [x] Hub resource entry supports real user-supplied YouTube links and reference/practice links; validates web URLs and checks YouTube host when chosen.
- [x] No fake YouTube URLs, sample PDFs or invented curriculum content are seeded.
- [x] Hub supports local PDF upload, browser preview, download, association to Topic/Subtopic, and resource removal after explicit confirmation.
- [x] PDF bytes live in IndexedDB, not localStorage. UI explicitly warns JSON backup excludes PDF bytes and reset removes local files.
- [x] Multiple resources per Topic are supported; honest empty state appears when none are available.
- [x] Hub Notes and Global Notes use the shared NoteEditorFields component; multiple notes per Topic, optional Subtopic relation, autosave, edit and delete are supported.
- [x] Note changes persist across Hub tab/screen navigation and browser reload.

## Phase 4 — Home + Plan + Syllabus Integration

### Home
- [x] Main Track is the primary progress element with completed/total Topics, next milestone and On Track/Behind/Insufficient Data status.
- [x] Side Tracks appear in a secondary progress section; Settings exposes track management.
- [x] Focus Timer remains above the Home agenda.
- [x] Home reports daily and weekly planned/completed session counts; Focus hours are labeled separately from sessions/topics.
- [x] Topic titles navigate to Hub; session completion action remains separate.

### Plan
- [x] Filter sessions by Track and status; all Sessions show Track identity.
- [x] Duration appears once; Subtopic lists collapse by default and show completion counts, expanding automatically for In Progress.
- [x] Topic titles navigate to Hub; status, conflict, workload, rescheduling, custom dates and Undo remain functional.
- [x] Auto-plan uses active Track allocations with Main-first default priority; paused Tracks are not generated into.
- [x] Auto-plan is preview-only until confirmation; existing completed and manually protected sessions are preserved and additions remain additive-only.

### Syllabus
- [x] Track → Module → Topic → Subtopic structure filters the supplied curriculum without changing its contents/order.
- [x] Track filter supports active and paused curriculum; optional extension toggle is retained.
- [x] Continue Learning opens the shared Hub using in-progress / last-viewed / next unfinished priority.
- [x] Every Topic title opens Hub; topic/subtopic completion and review status remain accessible.

## Phase 5 — Global Notes + Progress + Settings

### Global Notes
- [x] All Notes and Browse by Topic views, hierarchically grouped Track → Module → Topic → Subtopic.
- [x] Full-text search; filters by Track, Topic, date and type; updated/created sorting.
- [x] Personal vs Topic-linked distinctions, direct linked-Topic navigation, subtopic relation, shared editor and undoable delete.

### Progress
- [x] Overall and Track-wise topic progress.
- [x] Weekly planned/completed sessions and study-day metrics.
- [x] Planned study hours and timer-recorded actual focused hours are separate.
- [x] Ahead / On Track / Behind / Insufficient Data are distinct labels.
- [x] Projection needs sufficient history, is computed from recorded learning history and is explicitly an estimate, never a guarantee.
- [x] Recovery route remains actionable and does not silently change the plan.
- [x] Mobile progress sections stack full-width.

### Settings
- [x] Organized into Account & Authentication, Learning Preferences, Track Management, Appearance & Accessibility, Data & Privacy and Danger Zone.
- [x] Schedule, active Tracks and relative allocation can be edited.
- [x] Backup/restore remains available; PDF-backup limitation is stated next to controls.
- [x] Progress reset and workspace reset are separate, each with explicit affected data; full reset removes local PDFs too.

## Phase 6 — Scheduling Improvements + Responsive Polish

- [x] Session/note titles are visually prominent; date/time remain grouped; required fields and inline errors are visible.
- [x] Loading/success/error feedback, toasts and Undo remain enabled for relevant actions.
- [x] Reduced-motion preference is honored; touch-first controls remain usable at mobile widths.
- [x] Responsive checks cover 320px phone, 768px tablet and 1280px desktop viewports without horizontal document overflow.
- [x] Topic Hub and PDF viewer are responsive; 320px Note dialog action label is fully visible.
- [x] Empty/error states cover unavailable curriculum descriptions/resources, no matching notes, missing local PDF, invalid URL/file, no sessions and empty Track states.

## Phase 7 — Testing + Data Migration Verification

- [x] `npm run build` — TypeScript and Vite production build passed after the final UI edits.
- [x] Curriculum parser rerun matched `src/curriculum.json` byte-for-byte.
- [x] Original Markdown importer validation retained: 15 phases, 33 modules, 137 topics, 715 core hours + 190 optional extension hours = 905 total hours.
- [x] Existing-project migration QA: legacy Topic-code note/session links migrated to stable Topic IDs, session completion/date/body preserved, Track defaults applied, and old Subtopic arrays migrated to ID-keyed progress.
- [x] First-launch QA: active Track selection persisted; first-week plan preview remained uncommitted until explicit confirm; preview includes Main and selected Side Tracks; confirmation populated track-tagged sessions.
- [x] Topic Hub QA: reached from Home, Plan and Syllabus; topic/subtopic completion, review and last-viewed subtopic persisted.
- [x] Resources QA: invalid non-YouTube host rejected for YouTube type, user-supplied URL saved, local PDF stored in IndexedDB and previewed; remove action required explicit confirmation; full workspace reset cleared PDF records (count 1 → 0).
- [x] Notes QA: Hub autosaved Topic/Subtopic note; Global Notes and Browse by Topic displayed it; Note dialog validated and saved at 320px.
- [x] Track QA: DSA filter isolated curriculum; track management paused/resumed a Side Track without erasing progress.
- [x] Responsive/browser QA: Home, Plan, Syllabus, Notes, Progress, Settings and Topic Hub had no JavaScript page errors or horizontal document overflow at 320px, 768px and 1280px.
- [x] Preview screenshots refreshed: `previews/topic-hub-mobile.png`, `previews/topic-hub-desktop.png`, `previews/note-editor-320.png`, `previews/onboarding-tracks-mobile.png` and prior onboarding/Home/Plan/Syllabus/Notes/Progress/Settings previews.

## Explicit limitations / deferred scope

- [x] Source curriculum provides no lecture URLs or PDFs. App starts without invented resources; users add their actual materials.
- [x] PDF file bytes stay in the browser's IndexedDB and are not part of JSON backup; copy PDFs separately to move devices.
- [x] Real Google/GitHub authentication, cloud sync, server persistence, push notifications and reminders remain deferred; all account paths are labeled local-only demo.
