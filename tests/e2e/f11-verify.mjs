// F11 regression suite: search-result navigation for Sessions and Notes.
//
// Original finding: selecting a Session or Note result in the command
// palette navigated only to the generic Plan/Notes screen, dropping the
// selected record's identity. Topic results already opened the exact topic
// hub. On Plan the landing day was always "today" (other-day and other-week
// sessions invisible without manual navigation); on Notes, a lingering
// browse view / search query / filter could hide the selected card entirely.
//
// Fix (searchAction in App.tsx): Session results apply the same Plan
// day/week/month targeting jumpToMissed uses (setPlanOffset /
// setPlanMonthOffset / setSelectedPlanDay from the session's own date);
// Note results reset the Notes view to the unfiltered list (setNotesView
// 'all', clearNoteFilters, clear query) before navigating. Topic path
// unchanged.
//
// These checks fail against the pre-fix handler: sessions land on Today
// (wrong header, Complete button for the selected session absent) and the
// hostile-state note stays hidden. Dates are Asia/Dhaka-deterministic and
// browser contexts pin timezoneId, so the week is fixed on any machine TZ.
// Exact-record hooks: Plan cards carry aria-label="Complete <session
// title>" (planSessionCard), Note cards carry the note title in an <h3>.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const URL_ = process.env.APP_URL || 'http://localhost:4173'
const STORE = 'zero-job-ready-react-v1'
const dhakaToday = () => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date())
  const p = (t) => parts.find(x => x.type === t)?.value || ''
  return `${p('year')}-${p('month')}-${p('day')}`
}
const parseISO = (v) => { const [y, m, d] = v.split('-').map(Number); return { y, m, d } }
const addDays = (isoDate, n) => {
  const { y, m, d } = parseISO(isoDate)
  const dt = new Date(Date.UTC(y, m - 1, d)); dt.setUTCDate(dt.getUTCDate() + n)
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`
}
const mondayOf = (isoDate) => {
  const { y, m, d } = parseISO(isoDate)
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return addDays(isoDate, -((dow + 6) % 7))
}
const longDay = (isoDate) => {
  const { y, m, d } = parseISO(isoDate)
  return new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)))
}
const TODAY = dhakaToday()
const MON = mondayOf(TODAY)
const day = (off) => addDays(MON, off)
// A weekday this week that is never today, so the pre-fix landing ("Today")
// cannot accidentally satisfy the session checks.
const OTHER = TODAY === MON ? day(3) : day(0)
const NEXTWEEK = day(9)
const FAR = addDays(TODAY, 40)

const curriculum = JSON.parse(fs.readFileSync(new URL('../../src/content/curriculum.json', import.meta.url), 'utf8'))
const T0 = curriculum[0].modules[0].topics[0]
const T1 = curriculum[0].modules[0].topics[1]

const now = Date.now()
const S = (id, title, date, topicId, minutes) => ({ id, title, date, minutes, createdAt: now, topicId })
const sessions = [
  S('f11-sess-a', 'Quantum Bonsai Session', OTHER, T0.id, 30),
  S('f11-sess-b', 'Zephyr Mountain Drill', OTHER, T1.id, 25),      // same-day sibling, distinct record
  S('f11-sess-c', 'Velvet Harbor Review', NEXTWEEK, T0.id, 35),    // next week
  S('f11-sess-d', 'Crimson Ledger Deep Dive', FAR, T1.id, 45),     // next month+
  S('f11-sess-e', 'Today Harbor Session', TODAY, T0.id, 20),       // today (control)
]
const notesSeed = [
  { id: 'f11-note-a', title: 'Amber Falcon Insight', body: 'first amber body', topicId: T0.id, createdAt: now - 3000, updatedAt: now - 2000 },
  { id: 'f11-note-b', title: 'Amber Falcon Followup', body: 'second amber body', topicId: T0.id, createdAt: now - 1000, updatedAt: now - 1000 },
  { id: 'f11-note-p', title: 'Personal Quasar Memo', body: 'personal body', createdAt: now - 4000, updatedAt: now - 3000 },
]

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
let passed = 0
const ok = (cond, msg) => { assert.ok(cond, msg); passed++; console.log('ok -', msg) }

const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dhaka' })
const page = await context.newPage()
page.setDefaultTimeout(30000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))

await page.goto(URL_)
await page.waitForSelector('.launch-welcome, .home-screen')
await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [STORE, {
  onboardingComplete: true, theme: 'dark',
  profile: { name: 'Tester', dailyMinutes: 180, availableDays: [0, 1, 2, 3, 4, 5, 6], restDays: [], startDate: day(-30) },
  topics: {}, subs: {}, reviewNeeded: {}, confidence: {}, subtopicProgress: {}, sessions, notes: notesSeed, resources: [],
}])
await page.reload(); await page.waitForSelector('.home-screen'); await page.waitForTimeout(300)

const searchPick = async (query, itemText) => {
  await page.locator('[aria-label="Search"]').first().click()
  await page.waitForSelector('[data-slot="command-input"]')
  await page.locator('[data-slot="command-input"]').fill(query)
  await page.waitForTimeout(400)
  await page.locator(`[role="option"]:has-text("${itemText}")`).first().click()
  await page.waitForTimeout(800)
}
const planState = () => page.evaluate(() => ({
  hash: location.hash,
  header: document.querySelector('.plan-day-header h2')?.textContent.trim() || null,
  headerDate: document.querySelector('.plan-day-header span')?.textContent.trim() || null,
  completeLabels: [...document.querySelectorAll('.plan-agenda .plan-done')].map(b => b.getAttribute('aria-label')),
}))
const noteCards = () => page.evaluate(() => [...document.querySelectorAll('.note-card h3')].map(h => h.textContent.trim()))
const toDashboard = async () => { await page.goto(URL_ + '#/dashboard'); await page.waitForSelector('.home-screen'); await page.waitForTimeout(250) }

// --- Topic path (control: must keep working) ---
await searchPick(T0.title, T0.title)
ok(await page.evaluate((id) => location.hash === `#/topic/${id}`, T0.id), 'topic result opens exact topic hub route')
ok((await page.evaluate(() => document.querySelector('.topic-hub h1, .topic-hub h2')?.textContent.trim())) === T0.title, 'topic hub shows the selected topic')
await toDashboard()

// --- Session: other day this week, with same-day sibling ---
await searchPick('Quantum Bonsai', 'Quantum Bonsai Session')
{
  const st = await planState()
  ok(st.hash === '#/plan', 'session result navigates to Plan')
  ok(st.header === longDay(OTHER), `session lands on its own day (${st.header} === ${longDay(OTHER)}, not Today)`)
  ok(st.completeLabels.includes('Complete Quantum Bonsai Session'), 'exact selected session card is on the agenda')
  ok(st.completeLabels.includes('Complete Zephyr Mountain Drill'), 'same-day sibling session is present too (day context, not record filtering)')
}
await toDashboard()

// --- Session: next week ---
await searchPick('Velvet Harbor', 'Velvet Harbor Review')
{
  const st = await planState()
  ok(st.header === longDay(NEXTWEEK), 'next-week session lands on its own weekday')
  ok(st.completeLabels.includes('Complete Velvet Harbor Review'), 'exact next-week session card is on the agenda')
  ok(!st.completeLabels.includes('Complete Quantum Bonsai Session'), 'this-week session is not confused with the selected one')
}
await toDashboard()

// --- Session: Monthly view, session in a later month ---
await page.goto(URL_ + '#/plan'); await page.waitForSelector('.plan-view-switch'); await page.waitForTimeout(300)
await page.locator('.plan-view-switch button:has-text("Monthly")').first().click(); await page.waitForTimeout(400)
await toDashboard()
await searchPick('Crimson Ledger', 'Crimson Ledger Deep Dive')
{
  const st = await planState()
  const { y, m, d } = parseISO(FAR)
  const expectMonth = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)))
  ok(st.headerDate === `${expectMonth} ${d}`, `monthly view lands on the session month/day (${st.headerDate})`)
  ok(st.completeLabels.includes('Complete Crimson Ledger Deep Dive'), 'exact later-month session card is on the agenda in Monthly view')
}
await toDashboard()

// --- Session: today (control) ---
await searchPick('Today Harbor', 'Today Harbor Session')
{
  const st = await planState()
  ok(st.header === 'Today', 'today session still lands on Today')
  ok(st.completeLabels.includes('Complete Today Harbor Session'), 'exact today session card is on the agenda')
}
await toDashboard()

// --- Note: default state ---
await searchPick('Amber Falcon Insight', 'Amber Falcon Insight')
ok((await noteCards()).includes('Amber Falcon Insight'), 'note result shows the selected note card (default state)')
ok(await page.evaluate(() => document.querySelector('.notes-view-tabs [aria-selected="true"]')?.textContent.trim().startsWith('All notes')), 'All-notes view is active after note selection')
await toDashboard()

// --- Note: hostile query state (no-match query lingering in Notes) ---
await page.goto(URL_ + '#/notes'); await page.waitForSelector('.note-search input')
await page.fill('.note-search input', 'zzz-no-match'); await page.waitForTimeout(400)
ok((await noteCards()).length === 0, 'hostile setup: non-matching query hides every card')
await toDashboard()
await searchPick('Amber Falcon Followup', 'Amber Falcon Followup')
ok((await noteCards()).includes('Amber Falcon Followup'), 'selected note is visible despite the lingering hostile query')
ok((await page.locator('.note-search input').inputValue()) === '', 'notes search query is cleared by note navigation')
await toDashboard()

// --- Note: hostile browse view (personal note via By-topic view) ---
await page.goto(URL_ + '#/notes'); await page.waitForSelector('.notes-view-tabs')
await page.locator('.notes-view-tabs button:has-text("By topic")').click(); await page.waitForTimeout(400)
ok(await page.evaluate(() => document.querySelector('.notes-view-tabs [aria-selected="true"]')?.textContent.trim() === 'By topic'), 'hostile setup: browse view active')
await toDashboard()
await searchPick('Personal Quasar', 'Personal Quasar Memo')
ok(await page.evaluate(() => document.querySelector('.notes-view-tabs [aria-selected="true"]')?.textContent.trim().startsWith('All notes')), 'browse view is reset to All notes by note navigation')
ok((await noteCards()).includes('Personal Quasar Memo'), 'exact personal note card is visible after navigation from browse state')

// --- Data integrity: navigation must not mutate records/associations ---
{
  const stored = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), STORE)
  ok(stored.sessions.length === 5 && sessions.every(s => stored.sessions.some(x => x.id === s.id && x.date === s.date && x.title === s.title)), 'sessions unchanged (ids, dates, titles)')
  ok(stored.notes.length === 3 && notesSeed.every(n => stored.notes.some(x => x.id === n.id && x.title === n.title && (x.topicId || '') === (n.topicId || ''))), 'notes unchanged (ids, titles, topic associations)')
}

ok(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`)
await context.close()
await browser.close()
console.log(`F11 PASS ${passed} checks`)
