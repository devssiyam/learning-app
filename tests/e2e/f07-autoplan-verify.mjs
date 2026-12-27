// F07 regression suite (Auto-plan midnight wrap).
//
// Defect: autoPlanWeek packs each day's proposals after the latest existing/
// planned session end + 15min, formatting the start with minutesToTime,
// which wraps modulo 24. With an existing 23:00 session the raw start is
// 24:00+, so proposals were misdated to 00:00 on the SAME calendar date.
// Fix: the scheduler compares the raw (unwrapped) start minute and stops
// generating for that day when start+duration would cross midnight; the
// existing week loop then carries remaining need to the next eligible day,
// and work that fits nowhere stays unplanned (existing "days are already
// full" toast) instead of being falsely scheduled overnight.
//
// Deterministic fixtures use the repo's clock convention (frozen Monday
// 2026-12-14T06:00Z == 12:00 Asia/Dhaka, as in cap-verify.mjs), a single
// active track, and all other fullstack core topics masked done so the
// eligible queue is exactly the first four curriculum topics in order.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const URL_ = process.env.APP_URL || 'http://localhost:4173'
const STORE = 'zero-job-ready-react-v1'
const WEEK = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'] // Mon..Sun
const MON = WEEK[0], TUE = WEEK[1], WED = WEEK[2]
const curriculum = JSON.parse(fs.readFileSync(new URL('../../src/content/curriculum.json', import.meta.url), 'utf8'))
const trackForPhase = (p) =>
  p.trackId ||
  (p.track === 'side'
    ? (p.name.toLowerCase().includes('system design') ? 'system-design'
      : p.name.toLowerCase().includes('generative ai') ? 'generative-ai' : 'career')
    : p.track === 'parallel'
      ? (p.name.toLowerCase().includes('dsa') ? 'dsa' : 'career')
      : 'fullstack')
const fsCore = curriculum.flatMap((p) => (!p.extension && trackForPhase(p) === 'fullstack' ? p.modules.flatMap((m) => m.topics) : []))
const chosen = fsCore.slice(0, 4)
assert.ok(chosen.length === 4 && chosen.every((t) => t.hours >= 2), 'fixtures: first four fullstack core topics')
const [T1, T2] = chosen.map((t) => t.title)
const doneMask = Object.fromEntries(fsCore.filter((t) => !chosen.includes(t)).map((t) => [t.code, 'done']))
console.log(`fixtures: queue=${chosen.map((t) => t.title).join(' / ')}`)
const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m }
const weekdayOf = (iso) => new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(new Date(`${iso}T12:00:00Z`))
const labelOf = (iso) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date(`${iso}T12:00:00Z`))
const dateByLabel = new Map(WEEK.map((d) => [`${weekdayOf(d)}|${labelOf(d)}`, d]))
const shots = fs.mkdtempSync(path.join(os.tmpdir(), 'f07-'))
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
let passed = 0
const ok = (cond, msg) => { assert.ok(cond, msg); passed++; console.log('ok -', msg) }

async function newPage(w, h) {
  const context = await browser.newContext({ viewport: { width: w, height: h } })
  const page = await context.newPage()
  page.setDefaultTimeout(12000)
  await page.clock.install({ time: new Date('2026-12-14T06:00:00Z') })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.trackErrors = () => errors
  page.vw = w
  return { context, page }
}
const readState = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), STORE)
const sess = (id, title, date, startTime, minutes) => ({ id, title, date, startTime, minutes, custom: true, done: false, status: 'upcoming', createdAt: 1797000000000 })
const pickS = (s) => s && ({ id: s.id, title: s.title, date: s.date, startTime: s.startTime, minutes: s.minutes, done: s.done, status: s.status })
async function seed(page, sessions, { dailyMinutes = 180, theme = 'dark' } = {}) {
  await page.goto(URL_)
  await page.waitForSelector('.launch-welcome, .home-screen')
  await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [STORE, {
    onboardingComplete: true, theme,
    profile: {
      name: 'Tester', dailyMinutes, availableDays: [0, 1, 2, 3, 4, 5, 6], restDays: [],
      startDate: MON, targetDate: '2027-06-14', targetOptional: true, includeExt: false,
      activeTracks: ['fullstack'], trackAllocation: { fullstack: 60, dsa: 20, 'generative-ai': 10, 'system-design': 10, career: 0 },
    },
    topics: { ...doneMask }, subs: {}, reviewNeeded: {}, confidence: {}, subtopicProgress: {},
    sessions, notes: [], resources: [],
  }])
  await page.reload()
  await page.waitForSelector('.home-screen')
}
async function openAutoPlan(page) {
  const sel = page.vw >= 940 ? '.side-nav button:has-text("Plan")' : '.mobile-nav button:has-text("Plan")'
  await page.locator(sel).first().click()
  await page.waitForSelector('.plan-screen')
  await page.locator('.plan-auto-button').click()
  await page.waitForSelector('.action-preview-dialog')
  await page.waitForTimeout(250)
}
const readPreview = (page) => page.evaluate((labels) => {
  return [...document.querySelectorAll('.action-preview-dialog .first-week-preview article')].map((a) => {
    const wd = a.querySelector('.preview-day b')?.textContent?.trim() || ''
    const lab = a.querySelector('.preview-day small')?.textContent?.trim() || ''
    const meta = a.innerText.match(/(\d{2}:\d{2}) · (\d+) min/)
    return {
      date: labels[`${wd}|${lab}`] || `?${wd}|${lab}`,
      title: (a.querySelector('strong')?.textContent || '').replace(/^Study · /, '').trim(),
      startTime: meta?.[1] || '', minutes: Number(meta?.[2] || 0),
    }
  })
}, Object.fromEntries(dateByLabel))
function checkInvariants(page, proposals, existing, dailyMinutes, label) {
  ok(proposals.every((p) => p.startTime && toMin(p.startTime) >= 9 * 60), `${label}: every proposal starts at/after the 09:00 scheduling-window opening`)
  ok(proposals.every((p) => toMin(p.startTime) + p.minutes <= 24 * 60), `${label}: no proposal crosses midnight (start+duration <= 24:00 same date) — no 00:xx wrap`)
  const sorted = [...proposals].sort((a, b) => `${a.date}|${a.startTime}`.localeCompare(`${b.date}|${b.startTime}`))
  assert.deepEqual(proposals, sorted)
  ok(true, `${label}: proposals in chronological order`)
  for (const day of WEEK) {
    const todays = proposals.filter((p) => p.date === day)
    const exist = existing.filter((s) => s.date === day)
    const total = todays.reduce((n, p) => n + p.minutes, 0) + exist.reduce((n, s) => n + s.minutes, 0)
    if (todays.length) ok(total <= dailyMinutes, `${label}: ${day} load ${total} <= daily target ${dailyMinutes}`)
    let cursor = 0
    for (const e of [...exist].sort((a, b) => a.startTime.localeCompare(b.startTime))) cursor = Math.max(cursor, toMin(e.startTime) + e.minutes + 15)
    for (const p of todays) {
      if (cursor) assert.ok(toMin(p.startTime) >= cursor, `${label}: ${day} ${p.startTime} respects prior end+15min break (${cursor})`)
      cursor = toMin(p.startTime) + p.minutes + 15
    }
  }
  ok(true, `${label}: existing sessions and 15-min breaks respected, no overlaps`)
  ok(new Set(proposals.map((p) => `${p.date}|${p.title}`)).size === proposals.length, `${label}: no topic proposed twice on the same day`)
}

// ---------- TEST A/B/E: original defect, end-of-day limit, preview==persistence ----------
console.log('== F07 Test A/B/E: 23:00 existing session, midnight boundary, confirm+persist ==')
{
  const { context, page } = await newPage(390, 844)
  const late = sess('sess-late-mon', 'Late existing block', MON, '23:00', 45)
  await seed(page, [late])
  const before = (await readState(page)).sessions.map(pickS)
  assert.deepEqual(before, [pickS(late)].map((x) => ({ ...x })))
  await openAutoPlan(page)
  const preview = await readPreview(page)
  ok(preview.length === 13, `F07/A: 13 proposals generated across the week (got ${preview.length})`)
  ok(preview.filter((p) => p.date === MON).length === 0, 'F07/A: NO proposal lands on Monday — the 23:00 session leaves no valid slot (pre-fix produced 00:00 Monday proposals)')
  const tue = preview.filter((p) => p.date === TUE)
  assert.deepEqual(tue, [
    { date: TUE, title: T1, startTime: '09:00', minutes: 90 },
    { date: TUE, title: T2, startTime: '10:45', minutes: 90 },
  ])
  ok(true, 'F07/A+B: remaining need carries to the next eligible day at the normal 09:00 start (existing multi-day week behaviour)')
  checkInvariants(page, preview, [late], 180, 'F07/A')
  // Confirm -> persisted must equal preview exactly (Test E).
  await page.locator('.action-preview-dialog .onboarding-next').click()
  await page.waitForFunction(() => !document.querySelector('.action-preview-dialog'))
  const persisted = (await readState(page)).sessions
  ok(persisted.length === 14, `F07/E: confirm persists 13 new + 1 existing (got ${persisted.length})`)
  const added = persisted.filter((s) => s.id !== 'sess-late-mon')
    .map((s) => ({ date: s.date, title: s.title.replace(/^Study · /, ''), startTime: s.startTime, minutes: s.minutes }))
  assert.deepEqual(added, preview)
  ok(true, 'F07/E: persisted proposals match the preview exactly (date/start/duration/title)')
  ok(added.every((s) => s.minutes >= 30 && s.minutes <= 90), 'F07/E: persisted durations within existing 30–90 band')
  const lateAfter = persisted.find((s) => s.id === 'sess-late-mon')
  assert.deepEqual(pickS(lateAfter), pickS(late))
  ok(true, 'F07/E: pre-existing 23:00 session unmodified (id/date/time/duration/status)')
  await page.reload()
  await page.waitForSelector('.app-shell')
  await page.waitForTimeout(300)
  const reloaded = (await readState(page)).sessions
    .filter((s) => s.id !== 'sess-late-mon')
    .map((s) => ({ date: s.date, title: s.title.replace(/^Study · /, ''), startTime: s.startTime, minutes: s.minutes }))
  assert.deepEqual(reloaded, preview)
  ok(true, 'F07/E: confirmed schedule identical after reload')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- Cancel does not persist (Test E) ----------
console.log('== F07 cancel behaviour ==')
{
  const { context, page } = await newPage(390, 844)
  const late = sess('sess-late-mon', 'Late existing block', MON, '23:00', 45)
  await seed(page, [late])
  await openAutoPlan(page)
  ok((await readPreview(page)).length === 13, 'F07/cancel: preview generated')
  await page.locator('.action-preview-dialog .secondary-dialog-button').click()
  await page.waitForFunction(() => !document.querySelector('.action-preview-dialog'))
  const st = await readState(page)
  ok(st.sessions.length === 1 && st.sessions[0].id === 'sess-late-mon', 'F07/cancel: nothing persisted on cancel')
  await page.locator('.plan-auto-button').click()
  await page.waitForSelector('.action-preview-dialog')
  ok((await readPreview(page)).length === 13, 'F07/cancel: reopening regenerates the same preview (no duplicates persisted)')
  await page.locator('.action-preview-dialog .secondary-dialog-button').click()
  await page.waitForFunction(() => !document.querySelector('.action-preview-dialog'))
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- TEST B: no valid time anywhere -> stops, nothing falsely scheduled ----------
console.log('== F07 Test B: every day blocked late -> no proposals, existing toast ==')
{
  const { context, page } = await newPage(390, 844)
  const lates = WEEK.map((d, i) => sess(`sess-late-${i}`, `Late block ${i + 1}`, d, '23:00', 45))
  await seed(page, lates, { dailyMinutes: 480 })
  const sel = page.vw >= 940 ? '.side-nav button:has-text("Plan")' : '.mobile-nav button:has-text("Plan")'
  await page.locator(sel).first().click()
  await page.waitForSelector('.plan-screen')
  await page.locator('.plan-auto-button').click()
  await page.waitForTimeout(700)
  ok((await page.locator('.action-preview-dialog').count()) === 0, 'F07/B: no preview dialog — generation stops instead of wrapping to 00:xx')
  const toasts = (await page.locator('[data-sonner-toast]').allInnerTexts().catch(() => [])).join(' ')
  ok(/already full|No study days/i.test(toasts), `F07/B: existing "days are already full" feedback shown (got: ${toasts.trim() || 'none'})`)
  const st = await readState(page)
  assert.deepEqual(st.sessions.map(pickS), lates.map(pickS))
  ok(true, 'F07/B: only the seven pre-existing sessions persist — unscheduled work not falsely marked scheduled')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- TEST C: existing sessions inside/near the window constrain proposals ----------
console.log('== F07 Test C: existing-session constraints ==')
{
  const { context, page } = await newPage(390, 844)
  const existing = [
    sess('sess-c-mon-am', 'Morning existing', MON, '09:00', 90),
    sess('sess-c-mon-late', 'Late existing', MON, '22:30', 60),
    sess('sess-c-tue-am', 'Tue morning existing', TUE, '09:00', 90),
  ]
  await seed(page, existing)
  await openAutoPlan(page)
  const preview = await readPreview(page)
  ok(preview.filter((p) => p.date === MON).length === 0, 'F07/C: Monday remaining 30min cannot fit before midnight after 22:30+60 (raw start 23:45 +30 crosses 24:00) — nothing proposed, no overnight 23:45 session')
  const tue = preview.filter((p) => p.date === TUE)
  assert.deepEqual(tue, [{ date: TUE, title: T1, startTime: '10:45', minutes: 90 }])
  ok(true, 'F07/C: Tuesday proposal starts after existing 09:00–10:30 session + 15min break (10:45), using remaining 90min daily budget')
  const wedFirst = preview.find((p) => p.date === WED)
  ok(wedFirst && wedFirst.startTime === '09:00' && wedFirst.title === T1, 'F07/C: next eligible day resumes at normal 09:00 window opening')
  checkInvariants(page, preview, existing, 180, 'F07/C')
  await page.locator('.action-preview-dialog .secondary-dialog-button').click()
  await page.waitForFunction(() => !document.querySelector('.action-preview-dialog'))
  const st = await readState(page)
  assert.deepEqual(st.sessions.map(pickS), existing.map(pickS))
  ok(true, 'F07/C: existing sessions unmodified; cancel persisted nothing')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- TEST F/D: ordinary daytime scheduling unchanged ----------
console.log('== F07 Test F/D: normal daytime auto-plan unchanged ==')
{
  const { context, page } = await newPage(390, 844)
  await seed(page, [])
  await openAutoPlan(page)
  const preview = await readPreview(page)
  ok(preview.length === 13, `F07/F: 13 proposals for the eligible queue (got ${preview.length})`)
  const mon = preview.filter((p) => p.date === MON)
  assert.deepEqual(mon, [
    { date: MON, title: T1, startTime: '09:00', minutes: 90 },
    { date: MON, title: T2, startTime: '10:45', minutes: 90 },
  ])
  ok(true, 'F07/F: default 09:00 start, 90-min cap, 15-min break, 180-min Monday total — identical to pre-fix daytime behaviour')
  checkInvariants(page, preview, [], 180, 'F07/F')
  await page.locator('.action-preview-dialog .secondary-dialog-button').click()
  await page.waitForFunction(() => !document.querySelector('.action-preview-dialog'))
  ok((await readState(page)).sessions.length === 0, 'F07/F: cancelled daytime preview persisted nothing')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- Responsive + themes ----------
console.log('== F07 preview layout across widths/themes ==')
for (const [w, h] of [[320, 568], [360, 640], [375, 667], [430, 932], [1280, 900]]) {
  const { context, page } = await newPage(w, h)
  await seed(page, [])
  await openAutoPlan(page)
  const preview = await readPreview(page)
  ok(preview.length === 13 && preview.every((p) => p.date !== '?'), `${w}px: all 13 proposals readable with mapped dates`)
  const geo = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('.action-preview-dialog .dialog-actions button')].map((b) => {
      const r = b.getBoundingClientRect()
      return { text: b.textContent.trim(), x: r.x, y: r.y, w: r.width, h: r.height, sw: b.scrollWidth, cw: b.clientWidth }
    })
    const d = document.querySelector('.action-preview-dialog').getBoundingClientRect()
    const first = document.querySelector('.action-preview-dialog .first-week-preview article')?.getBoundingClientRect()
    return { btns, dlg: { x: d.x, w: d.width }, first: first && { x: first.x, w: first.width }, overflow: document.documentElement.scrollWidth <= innerWidth + 1 }
  })
  ok(geo.dlg.x >= -1 && geo.dlg.x + geo.dlg.w <= w + 1, `${w}px: preview dialog inside viewport`)
  ok(geo.btns.every((b) => b.h >= 40 && b.w > 0), `${w}px: Cancel/Confirm targets usable (${geo.btns.map((b) => `${b.text}:${Math.round(b.h)}px`).join(', ')})`)
  ok(geo.btns.every((b) => b.sw <= b.cw + 1), `${w}px: action labels not clipped`)
  ok(geo.overflow, `${w}px: no horizontal page overflow`)
  await page.locator('.action-preview-dialog .onboarding-next').scrollIntoViewIfNeeded()
  ok(await page.locator('.action-preview-dialog .onboarding-next').isVisible(), `${w}px: Confirm reachable within scrollable preview`)
  if (w === 320) await page.screenshot({ path: path.join(shots, 'f07-preview-320.png') })
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}
{
  const { context, page } = await newPage(390, 844)
  await seed(page, [], { theme: 'light' })
  await openAutoPlan(page)
  const bg = await page.evaluate(() => getComputedStyle(document.querySelector('.action-preview-dialog')).backgroundColor)
  ok((await readPreview(page)).length === 13 && bg !== '' && !/transparent|rgba\(0, 0, 0, 0\)/.test(bg), `F07: preview readable in light theme (dialog bg=${bg})`)
  await page.screenshot({ path: path.join(shots, 'f07-preview-light-390.png') })
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

console.log(`\nf07-autoplan-verify: ${passed} checks passed; screenshots in ${shots}`)
await browser.close()
