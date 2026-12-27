// Stage 3D regression suite: UI-07 (monthly scheduled markers),
// UI-08 (syllabus search reveals collapsed phases), UI-09 (visible
// Side Tracks explanation).
//
// UI-07 (pre-fix): dayStatusFor returned a single 'overdue' dot or none;
// days with scheduled sessions showed nothing visually (aria-only).
// Fix: days with applicable scheduled sessions (statusOf upcoming/
// inProgress/rescheduled, excluding today which keeps its existing
// no-dot convention) render an additional accent-green .day-dot.scheduled
// in both week strip and month grid; when both markers apply they sit
// side by side (scheduled immediately before overdue in the DOM).
// Completed/missed sessions never count as scheduled; multiple sessions
// on one day still render exactly one scheduled dot.
// UI-08 (pre-fix): syllabus Accordion was uncontrolled; searching filtered
// phases/topics but collapsed phases stayed shut, hiding matches.
// Fix: controlled accordion — manual open state is kept separately and,
// while a search is active, phases with results are forced open without
// overwriting manual state (toggles on forced phases are ignored during
// search). Clearing the search restores the manual accordion state.
// UI-09 (pre-fix): the Manage Side Tracks description ("Choose which
// Side Tracks show their sessions on Home…") was sr-only (1x1 clipped).
// Fix: description is visible. Wording verified against the actual
// homeSideTracks consumption (Home today's-topics only); switch
// behaviour/semantics unchanged.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const URL_ = process.env.APP_URL || 'http://localhost:4173'
const STORE = 'zero-job-ready-react-v1'
const todayDhaka = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
const TODAY = todayDhaka()
const addDays = (iso, d) => { const x = new Date(`${iso}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10) }
const fmtDay = (iso) => new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'short', day: 'numeric' }).format(new Date(`${iso}T00:00:00Z`))
const mk = (id, date, status = 'upcoming', extra = {}) => ({ id, title: id, date, startTime: '09:00', minutes: 45, custom: true, done: status === 'completed', status, createdAt: 1797000000000, ...extra })
const shots = fs.mkdtempSync(path.join(os.tmpdir(), 's3d-'))
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
let passed = 0
const ok = (cond, msg) => { assert.ok(cond, msg); passed++; console.log('ok -', msg) }

async function newPage(w, h) {
  const context = await browser.newContext({ viewport: { width: w, height: h } })
  const page = await context.newPage()
  page.setDefaultTimeout(12000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.trackErrors = () => errors
  page.vw = w
  return { context, page }
}
const readState = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), STORE)
async function seed(page, { sessions = [], profile = {} } = {}) {
  await page.goto(URL_)
  await page.waitForSelector('.launch-welcome, .home-screen')
  await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [STORE, {
    onboardingComplete: true, theme: 'dark',
    profile: { name: 'Tester', dailyMinutes: 180, availableDays: [0, 1, 2, 3, 4, 5, 6], restDays: [], startDate: TODAY, ...profile },
    topics: {}, subs: {}, reviewNeeded: {}, confidence: {}, subtopicProgress: {}, sessions, notes: [], resources: [],
  }])
  await page.reload()
  await page.waitForSelector('.home-screen')
}
const nav = (page, label) => page.locator(page.vw >= 940 ? `.side-nav button:has-text("${label}")` : `.mobile-nav button:has-text("${label}")`).first().click()

const seedSessions = () => [
  mk('today-up', TODAY),
  mk('future-up', addDays(TODAY, 2)),
  mk('future-re', addDays(TODAY, 3), 'rescheduled'),
  mk('past-missed', addDays(TODAY, -1)),
  mk('past-done', addDays(TODAY, -2), 'completed'),
  mk('past-prog', addDays(TODAY, -3), 'inProgress'),
  mk('past-both-missed', addDays(TODAY, -3)),
  mk('future-multi-1', addDays(TODAY, 5)),
  mk('future-multi-2', addDays(TODAY, 5), 'rescheduled', { startTime: '11:00' }),
]
async function monthCell(page, iso) {
  const loc = page.locator(`.month-day[aria-label^="${fmtDay(iso)}"]`)
  assert.equal(await loc.count(), 1, `month cell for ${iso} (${fmtDay(iso)}) exists`)
  return loc
}
async function dotsOf(cell) {
  return cell.evaluate((c) => [...c.querySelectorAll('i.day-dot')].map((d) => ({
    cls: d.className,
    rect: (() => { const r = d.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right } })(),
  })))
}

// ---------- UI-07: scheduled markers in Monthly (and week strip) ----------
console.log('== UI-07 monthly scheduled indicators ==')
for (const [w, h] of [[390, 844], [320, 568], [1280, 900]]) {
  const { context, page } = await newPage(w, h)
  await seed(page, { sessions: seedSessions() })
  await nav(page, 'Plan'); await page.waitForSelector('.plan-screen'); await page.waitForTimeout(300)
  await page.locator('.plan-view-switch button:has-text("Monthly")').click()
  await page.waitForSelector('.month-grid'); await page.waitForTimeout(400)

  const future = await dotsOf(await monthCell(page, addDays(TODAY, 2)))
  ok(future.length === 1 && future[0].cls.includes('scheduled'), `${w}px UI-07: future day with upcoming session shows exactly the scheduled dot (got ${JSON.stringify(future.map((d) => d.cls))})`)
  const futureRe = await dotsOf(await monthCell(page, addDays(TODAY, 3)))
  ok(futureRe.length === 1 && futureRe[0].cls.includes('scheduled'), `${w}px UI-07: future day with rescheduled session shows scheduled dot`)
  const multi = await dotsOf(await monthCell(page, addDays(TODAY, 5)))
  ok(multi.filter((d) => d.cls.includes('scheduled')).length === 1 && multi.length === 1, `${w}px UI-07: two sessions on one day still render a single scheduled dot (got ${multi.length})`)
  const missed = await dotsOf(await monthCell(page, addDays(TODAY, -1)))
  ok(missed.length === 1 && missed[0].cls.includes('overdue') && !missed[0].cls.includes('scheduled'), `${w}px UI-07: past missed-only day shows overdue dot only`)
  const done = await monthCell(page, addDays(TODAY, -2))
  ok((await dotsOf(done)).length === 0, `${w}px UI-07: all-completed day shows no marker`)
  ok(/all sessions completed/.test((await done.getAttribute('aria-label')) || ''), `${w}px UI-07: all-completed aria label preserved`)
  const today = await monthCell(page, TODAY)
  ok((await dotsOf(today)).length === 0, `${w}px UI-07: today keeps existing no-dot convention`)
  const bothCell = await monthCell(page, addDays(TODAY, -3))
  const both = await dotsOf(bothCell)
  const sched = both.find((d) => d.cls.includes('scheduled'))
  const over = both.find((d) => d.cls.includes('overdue'))
  ok(both.length === 2 && sched && over, `${w}px UI-07: day with both scheduled (inProgress) and overdue (missed) shows two distinct markers (got ${JSON.stringify(both.map((d) => d.cls))})`)
  ok(sched.rect.right <= over.rect.x + 0.5, `${w}px UI-07: both markers side by side without overlap (scheduled right=${Math.round(sched.rect.right)}, overdue x=${Math.round(over.rect.x)})`)
  const bothLabel = (await bothCell.getAttribute('aria-label')) || ''
  ok(/overdue unfinished sessions/.test(bothLabel) && /scheduled/.test(bothLabel), `${w}px UI-07: both-states aria label mentions overdue and scheduled ("${bothLabel}")`)
  const futureLabel = (await (await monthCell(page, addDays(TODAY, 5))).getAttribute('aria-label')) || ''
  ok(/2 sessions scheduled/.test(futureLabel), `${w}px UI-07: future aria label wording preserved ("${futureLabel}")`)
  if (w === 390) await page.screenshot({ path: path.join(shots, 'ui07-month-390.png') })

  // Week strip shares dayStatusFor: scheduled dot appears there too.
  await page.locator('.plan-view-switch button:has-text("Weekly")').click()
  await page.waitForSelector('.day-strip'); await page.waitForTimeout(300)
  const stripCell = (iso) => page.locator(`.day-strip button[aria-label^="${fmtDay(iso)}"]`)
  for (let i = 0; i < 3 && (await stripCell(addDays(TODAY, 2)).count()) === 0; i++) {
    await page.locator('[aria-label="Next week"]').click(); await page.waitForTimeout(250)
  }
  const stripFuture = await stripCell(addDays(TODAY, 2))
  ok(await stripFuture.locator('i.day-dot.scheduled').count() === 1, `${w}px UI-07: week strip also shows the scheduled dot`)
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- UI-08: syllabus search reveals collapsed phases ----------
console.log('== UI-08 syllabus search expansion ==')
const phaseItem = (page, name) => page.locator('.phase-accordion-item', { hasText: name }).first()
async function searchDnsFlow(page, w, { manualFirst }) {
  await seed(page)
  await nav(page, 'Syllabus'); await page.waitForSelector('.curriculum-accordion'); await page.waitForTimeout(500)
  const topic = page.locator('[id="topic-1.1.2"]')
  const found1 = phaseItem(page, 'Foundations')
  if (manualFirst) {
    // Manually expand a different phase before searching.
    const other = page.locator('.phase-accordion-item').nth(1)
    await other.locator('.phase-trigger').click()
    await page.waitForTimeout(400)
    ok((await other.locator('.phase-trigger').getAttribute('aria-expanded')) === 'true', `${w}px UI-08: manual expansion works before search`)
    ok((await found1.locator('.phase-trigger').getAttribute('aria-expanded')) === 'false', `${w}px UI-08: Foundations starts collapsed`)
  }
  ok(!(await topic.isVisible().catch(() => false)), `${w}px UI-08: DNS topic hidden before search (collapsed phase)`)
  await page.getByLabel('Filter curriculum').fill('DNS')
  await page.waitForTimeout(600)
  ok((await found1.locator('.phase-trigger').getAttribute('aria-expanded')) === 'true', `${w}px UI-08: search auto-expands the matching collapsed phase`)
  ok(await topic.isVisible(), `${w}px UI-08: matching topic 1.1.2 revealed while searching`)
  ok((await topic.innerText()).includes('Addressing & DNS'), `${w}px UI-08: revealed topic is the DNS match`)
  await page.getByLabel('Filter curriculum').fill('')
  await page.waitForTimeout(600)
  ok((await found1.locator('.phase-trigger').getAttribute('aria-expanded')) === 'false', `${w}px UI-08: clearing search restores collapsed state`)
  ok(!(await topic.isVisible().catch(() => false)), `${w}px UI-08: DNS topic hidden again after clearing`)
  if (manualFirst) {
    const other = page.locator('.phase-accordion-item').nth(1)
    ok((await other.locator('.phase-trigger').getAttribute('aria-expanded')) === 'true', `${w}px UI-08: manually expanded phase survives search + clear (manual state not overwritten)`)
  }
}
{
  const { context, page } = await newPage(390, 844)
  await searchDnsFlow(page, 390, { manualFirst: true })
  await page.screenshot({ path: path.join(shots, 'ui08-after-clear-390.png') })
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}
for (const [w, h] of [[320, 568], [1280, 900]]) {
  const { context, page } = await newPage(w, h)
  await searchDnsFlow(page, w, { manualFirst: false })
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- UI-09: visible explanation, unchanged toggle behaviour ----------
console.log('== UI-09 side tracks explanation ==')
for (const [w, h] of [[390, 844], [320, 568], [1280, 900]]) {
  const { context, page } = await newPage(w, h)
  const dsaSession = { id: 'dsa-today', title: 'DSA probe', date: TODAY, startTime: '13:00', minutes: 45, custom: false, done: false, status: 'upcoming', trackId: 'dsa', topicCode: '9.1.1', createdAt: 1797000000000 }
  await seed(page, { sessions: [dsaSession] })
  const homeShowsDsa = async () => (await page.locator('.home-screen').innerText()).includes('Complexity Analysis')
  ok(await homeShowsDsa(), `${w}px UI-09: DSA side-track topic shown on Home initially (default visible)`)
  await page.locator('[data-manage-side-tracks]').click()
  await page.waitForSelector('.manage-tracks-dialog'); await page.waitForTimeout(450)
  const descOk = await page.evaluate(() => {
    const dlg = document.querySelector('.manage-tracks-dialog')
    const desc = [...dlg.querySelectorAll('p')].find((e) => e.textContent.includes('show their sessions on Home'))
    if (!desc) return { found: false }
    const r = desc.getBoundingClientRect()
    const cs = getComputedStyle(desc)
    return { found: true, text: desc.textContent.replace(/\s+/g, ' ').trim(), w: r.width, h: r.height, position: cs.position, clipClass: desc.classList.contains('sr-only') }
  })
  ok(descOk.found && descOk.h > 10 && descOk.w > 100 && descOk.position === 'static' && !descOk.clipClass, `${w}px UI-09: explanation visibly rendered (h=${Math.round(descOk.h)}px, position=${descOk.position})`)
  ok(/show their sessions on Home/.test(descOk.text) && /never changed/.test(descOk.text), `${w}px UI-09: explanation text accurate ("${descOk.text.slice(0, 90)}…")`)
  const dsaSwitch = page.locator('.manage-tracks-dialog [role="switch"][aria-label="Show Data Structures & Algorithms sessions on Home"]')
  ok((await dsaSwitch.getAttribute('aria-checked')) === 'true', `${w}px UI-09: DSA switch starts checked with unchanged semantics`)
  await dsaSwitch.click()
  await page.waitForTimeout(400)
  let st = await readState(page)
  ok(!(st.profile.homeSideTracks || []).includes('dsa'), `${w}px UI-09: toggling off persists homeSideTracks without dsa`)
  await page.locator('.manage-tracks-dialog .dialog-actions button:has-text("Close")').click()
  await page.waitForTimeout(400)
  ok(!(await homeShowsDsa()), `${w}px UI-09: DSA topic removed from Home after toggle off`)
  // State and learning data untouched by the toggle:
  ok(st.sessions.some((s) => s.id === 'dsa-today'), `${w}px UI-09: session data unchanged by visibility toggle`)
  await page.locator('[data-manage-side-tracks]').click()
  await page.waitForSelector('.manage-tracks-dialog'); await page.waitForTimeout(400)
  const dsaSwitch2 = page.locator('.manage-tracks-dialog [role="switch"][aria-label="Show Data Structures & Algorithms sessions on Home"]')
  ok((await dsaSwitch2.getAttribute('aria-checked')) === 'false', `${w}px UI-09: switch state persists across dialog reopen`)
  await dsaSwitch2.click()
  await page.waitForTimeout(400)
  await page.locator('.manage-tracks-dialog .dialog-actions button:has-text("Close")').click()
  await page.waitForTimeout(400)
  ok(await homeShowsDsa(), `${w}px UI-09: DSA topic back on Home after toggling on`)
  if (w === 390) {
    await page.locator('[data-manage-side-tracks]').click()
    await page.waitForSelector('.manage-tracks-dialog'); await page.waitForTimeout(400)
    await page.screenshot({ path: path.join(shots, 'ui09-manage-390.png') })
  }
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

console.log(`\nui07-ui08-ui09-verify: ${passed} checks passed; screenshots in ${shots}`)
await browser.close()
