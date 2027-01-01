<div align="center">

# LearnX

### Zero to Job Ready

**A mobile-first, local-first learning workspace that turns a structured curriculum into a plan you can follow.**

![Status](https://img.shields.io/badge/status-frontend-2e7d32)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![UI](https://img.shields.io/badge/UI-shadcn%2Fui%20%2B%20Radix-111111)
![Tests](https://img.shields.io/badge/tests-Playwright-45ba4b)

[Highlights](#highlights) · [Quick Start](#quick-start) · [Architecture](#architecture) · [Testing](#testing) · [Roadmap](#roadmap)

</div>

---

## Overview

LearnX brings your syllabus, study plan, notes, resources and progress into one focused workspace. It is built around a supplied curriculum, with a Green visual identity, locally embedded fonts and customized shadcn/ui (New York) components on Radix.

> [!NOTE]
> LearnX currently runs entirely in the browser. Authentication is a demo UI only. No identity provider, backend, cloud sync, push notifications or reminders are connected.

## Highlights

| Area | What you get |
|---|---|
| **Home** | Main Track progress, next milestone, schedule status, Side Track progress, session counts and focus time |
| **Plan** | Auto-planning with preview and confirmation, Track and status filters, rescheduling, undo and workload warnings |
| **Syllabus** | Track → Module → Topic navigation, Continue Learning, subtopic completion and review markers |
| **Topic Hub** | Overview, subtopics, YouTube and reference links, local PDFs and autosaved notes |
| **Notes** | Search and filters, browsing by Topic, subtopic linking, editing and undoable deletion |
| **Progress** | Planned vs. focused hours, weekly blocks, schedule status and a clearly labelled completion estimate |
| **Settings** | Learning preferences, Track allocation, accessibility, data and privacy controls |

## Learning Tracks

| Track | Focus | Behaviour |
|---|---|---|
| **Main** | Full-Stack Development | Required, with default scheduling priority |
| **Side** | DSA, Generative AI, System Design | Independent progress; pause or resume anytime |
| **Career & Engineering Practice** | Interview Preparation, Open Source, Technical Presence | An additional Side Track |

Pausing a Track never deletes its progress.

## First Launch

1. Choose **Demo**, **Sign in** or **Sign up** (all local-only).
2. Set your availability, daily hours, dates, optional extensions and active Tracks in a resumable three-step flow.
3. Review your personalized first week, then select **Confirm plan**. Nothing is saved to the plan before this.

Setup can also be skipped.

## Quick Start

**Prerequisites:** Node.js and npm

```bash
git clone https://github.com/devssiyam/learning-app.git
cd learning-app
npm ci
npm run dev
```

Create a production build:

```bash
npm run build
```

## Architecture

```text
src/
├── app/          App shell and error boundary
├── features/     Onboarding, syllabus, topic, notes, feedback
├── components/   shadcn/ui and shared components
├── content/      Curriculum and reference JSON
├── lib/          Helpers
├── types/        Shared types
├── assets/       Fonts
└── styles/       Global CSS (import order set in main.tsx)
tests/
├── e2e/          Behaviour checks
└── screenshots/  Screenshot scripts
scripts/          Content tooling
docs/             Checklist, audits, source references
```

## Data and Privacy

| Data | Stored in | In JSON backup |
|---|---|---|
| Learning state, sessions and notes | `localStorage` | Yes |
| Resource links and Track metadata | `localStorage` | Yes |
| PDF file contents | `IndexedDB` | **No** |

> [!IMPORTANT]
> PDFs stay on the device where you upload them. Keep a separate copy before switching devices. After restoring a backup without a local PDF, choose **Preview → Reconnect PDF** and select the original file. A full workspace reset removes both app data and local PDFs.

Progress reset and workspace reset are separate actions, and each requires confirmation.

## Curriculum Integrity

- Phases, ordering, stable Topic IDs, optional extensions and totals come from [`docs/reference/Zero_to_job_ready_v1.0.md`](docs/reference/Zero_to_job_ready_v1.0.md).
- [`src/content/curriculum.json`](src/content/curriculum.json) carries Track IDs at Phase, Module and Topic level, plus 568 unique Subtopic IDs.
- Subtopic IDs derive from the Topic ID and curriculum position, so editing a label does not break progress.
- Existing browser data migrates in place, including sessions, note links and subtopic checks.
- No lectures or PDFs are invented or pre-seeded. Resources start empty for you to fill, and YouTube links are validated by domain.
- Note formatting uses plain Markdown to preserve existing backups.

## Testing

```bash
npm ci
npx playwright install chromium
npm run build
npm run preview
```

Then, in a second terminal:

```bash
npm run test:browser
```

| Variable | Purpose |
|---|---|
| `QA_ALL_WIDTHS=1` | Capture the full responsive screenshot matrix |
| `APP_URL` | Override the preview URL |
| `CHROMIUM_PATH` | Use an installed Chromium executable |

The suite uses fresh browser contexts and the local demo, and advances the browser clock for timing and scheduling checks. Its screenshots and exports go to a new temporary directory. The PDF round-trip uses a print of the syllabus. YouTube link handling is tested, but not external playback.

Coverage includes onboarding, Track allocation and pause/resume, Topic Hub navigation, subtopic progress, note autosave, resources and backup, plan safety, and overflow checks from 320px to desktop.

The scripts in `tests/screenshots/` write to `previews/` (ignored by Git). The full checklist and latest verification record are in [`docs/IMPLEMENTATION_CHECKLIST.md`](docs/IMPLEMENTATION_CHECKLIST.md).

## Roadmap

- [ ] Backend planning and data preparation
- [ ] Backend implementation
- [ ] Production release with real login and offline-first support

---

<div align="center">

**LearnX**: plan with purpose, learn with focus.

</div>
