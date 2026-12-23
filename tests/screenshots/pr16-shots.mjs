import { chromium } from 'playwright'
import path from 'node:path'
import fs from 'node:fs'

// PR #16 before/after evidence: the Progress screen — Overview (Topic
// Completed card with the horizontal metric layout / Active Tracks card
// removal), Recent Activity rows without the ON/OFF switch, Finish Forecast
// (retained), Weekly Insights, Track Progress, and the Curriculum Progress
// heading — representative desktop/tablet/mobile widths in both themes.
// Theme is applied through the app's own Settings → Appearance flow
// (PR #13 verified approach); the rendered theme is asserted before capture.
// State is seeded (completed sessions + done topics) so the real
// calculations render — see pr16-verify.mjs for the assertions.
// PREFIX=pr16-before runs against the baseline build; PREFIX=pr16-after
// against the PR build. Never use other PREFIX values (tracked filenames).
const PREFIX = process.env.PREFIX || 'pr16-after'
const OUT = 'previews'
const URL = process.env.APP_URL || 'http://localhost:4173'
// Friday 2026-12-18 — several elapsed weekdays so the weekly chart and the
// forecast sufficiency guards (>=5 observed days, >=5 day data span) hold.
const PIN = '2026-12-18T06:00:00Z'
const KEY = 'zero-job-ready-react-v1'

const phasesData = JSON.parse(fs.readFileSync('src/content/curriculum.json', 'utf8'))
const seedPhase = phasesData.find((p) => !p.extension)
const seedCodes = seedPhase.modules.flatMap((m) => m.topics.map((t) => t.code)).slice(0, 3)

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const errors = []

async function newPage(width, height) {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(8000)
  await p.clock.install({ time: new Date(PIN) })
  await p.addInitScript(() => {
    const hide = () => {
      const style = document.createElement('style')
      style.textContent = '[data-sonner-toaster]{display:none!important}'
      document.head.appendChild(style)
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hide, { once: true })
    else hide()
  })
  return p
}
async function themeState(p) {
  return p.evaluate(() => {
    const html = document.documentElement
    const sum = (c) => { const m = c.match(/[\d.]+/g); return m ? Number(m[0]) + Number(m[1]) + Number(m[2]) : -1 }
    return {
      theme: html.dataset.theme || '',
      dark: html.classList.contains('dark'),
      bg: sum(getComputedStyle(document.body).backgroundColor),
      fg: sum(getComputedStyle(document.body).color),
    }
  })
}
async function setTheme(p, t) {
  await p.locator('.profile-trigger').click()
  await p.waitForSelector('.theme-choice')
  await p.locator('.theme-choice button[aria-label="' + (t === 'light' ? 'Light theme' : 'Charcoal theme') + '"]').click()
  await p.waitForTimeout(150)
  await p.locator('.top-back').click()
  await p.waitForTimeout(150)
  const s = await themeState(p)
  const wantDark = t === 'dark'
  const ok =
    s.theme === t &&
    s.dark === wantDark &&
    (s.bg >= 384) === !wantDark &&
    (s.fg >= 384) === wantDark
  if (!ok) throw new Error(`theme ${t} not applied correctly: ${JSON.stringify(s)}`)
}
async function shot(p, name) {
  await p.waitForTimeout(220)
  await p.screenshot({ path: path.join(OUT, `${PREFIX}-${name}.png`), fullPage: true })
  console.log('shot', `${PREFIX}-${name}`)
}
async function shotEl(p, selector, name) {
  await p.waitForTimeout(150)
  await p.locator(selector).first().screenshot({ path: path.join(OUT, `${PREFIX}-${name}.png`) })
  console.log('shot', `${PREFIX}-${name}`)
}
async function enterApp(p) {
  await p.goto(URL)
  await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await p.reload(); await p.waitForSelector('.home-screen')
  await p.waitForTimeout(250)
}
const nav = (p, i) =>
  p.locator((p.viewportSize().width >= 940 ? '.side-nav' : '.mobile-nav') + ' button').nth(i).click()

// Seed completed sessions (Recent Activity rows, weekly chart minutes,
// forecast inputs) and done topics (completion percentage) through the
// persisted state — same pattern as pr10-verify/pr11-verify.
async function seedProgressState(p) {
  await p.evaluate(({ codes, key }) => {
    const state = JSON.parse(localStorage.getItem(key))
    for (const code of codes) state.topics[code] = 'done'
    const now = Date.now()
    const rows = [
      ['2026-12-18', 'API integration', 45],
      ['2026-12-17', 'Database modeling', 60],
      ['2026-12-16', 'Component refactor', 35],
      ['2026-12-15', 'Algorithm drill', 50],
      ['2026-12-14', 'Video lesson', 30],
      ['2026-12-13', 'Code review', 25],
    ]
    const sessions = rows.map(([date, title, actualMinutes], i) => ({
      id: `pr16-${i}`,
      title,
      date,
      startTime: '09:00',
      minutes: actualMinutes,
      actualMinutes,
      done: true,
      status: 'completed',
      custom: true,
      createdAt: now - i * 1000,
      updatedAt: now - i * 1000,
    }))
    state.sessions = [...state.sessions.filter((s) => !String(s.id).startsWith('pr16-')), ...sessions]
    localStorage.setItem(key, JSON.stringify(state))
  }, { codes: seedCodes, key: KEY })
  await p.reload()
  await p.waitForTimeout(250)
}
async function gotoProgress(p) {
  await nav(p, 4)
  await p.waitForSelector('.analytics')
}

async function shoot(width, height, theme, full, elements) {
  const p = await newPage(width, height)
  await enterApp(p)
  await seedProgressState(p)
  await setTheme(p, theme)
  await gotoProgress(p)
  await shot(p, full)
  for (const [selector, name] of elements) await shotEl(p, selector, `${name}-${width}-${theme}`)
  await p.close()
}

const topicCard = ['.progress-signal.current', 'topic-card']
const recentActivity = ['.recent-activity-section', 'recent-activity']
const curriculumHeading = ['.phase-progress-section .section-heading', 'curriculum-heading']

// Desktop light — full sweep of every required subject.
await shoot(1440, 900, 'light', 'progress-full-1440-light', [
  ['.progress-signals', 'overview'],
  topicCard,
  recentActivity,
  ['.finish-forecast', 'finish-forecast'],
  ['.weekly-insights', 'weekly-insights'],
  ['.track-progress-section', 'track-progress'],
  curriculumHeading,
])
// Desktop dark — full screen + the two changed Overview/Activity subjects.
await shoot(1440, 900, 'dark', 'progress-full-1440-dark', [topicCard, recentActivity])
// Representative desktop width.
await shoot(1280, 900, 'light', 'progress-full-1280-light', [])
// Tablet.
await shoot(768, 1024, 'light', 'progress-full-768-light', [])
// Mobile light — full + changed subjects.
await shoot(390, 844, 'light', 'progress-full-390-light', [topicCard, recentActivity, curriculumHeading])
// Mobile dark — full + topic card.
await shoot(390, 844, 'dark', 'progress-full-390-dark', [topicCard])
// Narrowest supported width.
await shoot(320, 720, 'light', 'progress-full-320-light', [])

if (errors.length) {
  console.error('page errors:', errors)
  process.exit(1)
}
await browser.close()
console.log('done', PREFIX)
