// F06 regression suite (Reschedule empty-date validation).
//
// Defect: the Reschedule dialog accepted a cleared Date and persisted
// date:"" (confirmReschedule -> moveSession had no guard; on reload the
// migration then substituted the session's creation date). Fix: the
// submission path rejects a non-valid-ISO date before any update — the
// dialog stays open with an inline error near the Date field, the original
// session is untouched, and no success feedback is shown. moveSession (the
// sole writer) also guards in the update path. Existing behaviour is
// preserved: the picker keeps min=today (no new past-date rule was added or
// removed), valid dates reschedule exactly as before.
//
// Assertions inspect the persisted localStorage session before/after reload.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const URL_ = process.env.APP_URL || 'http://localhost:4173'
const STORE = 'zero-job-ready-react-v1'
const TITLE = 'F06 study block'
// App todayISO() uses Asia/Dhaka; mirror it so fixtures land on the visible day.
const todayDhaka = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
const addDays = (iso, days) => {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}
const TODAY = todayDhaka()
const TOMORROW = addDays(TODAY, 1)
const TARGET = addDays(TODAY, 14)
const TARGET2 = addDays(TODAY, 21)
const SESSION_ID = 'sess-f06-1'
const baseSession = () => ({
  id: SESSION_ID, title: TITLE, date: TODAY, startTime: '09:00', minutes: 45,
  trackId: 'fullstack', done: false, status: 'upcoming', custom: true, createdAt: Date.now(),
})
console.log(`fixtures: today=${TODAY} tomorrow=${TOMORROW} target=${TARGET} target2=${TARGET2}`)
const shots = fs.mkdtempSync(path.join(os.tmpdir(), 'f06-'))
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
const readSession = async (page) => (await readState(page)).sessions.find((s) => s.id === SESSION_ID)
const pick = (s) => s && ({
  id: s.id, title: s.title, date: s.date, startTime: s.startTime, minutes: s.minutes,
  trackId: s.trackId, done: s.done, status: s.status, custom: s.custom,
  rescheduledFrom: s.rescheduledFrom ?? null, createdAt: s.createdAt,
})
async function seed(page, theme = 'dark') {
  await page.goto(URL_)
  await page.waitForSelector('.launch-welcome, .home-screen')
  await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [STORE, {
    onboardingComplete: true, theme,
    profile: { name: 'Tester', dailyMinutes: 180, availableDays: [0, 1, 2, 3, 4, 5, 6], restDays: [], startDate: TODAY },
    notes: [], sessions: [baseSession()], topics: {}, subs: {}, reviewNeeded: {}, confidence: {}, subtopicProgress: {},
  }])
  await page.reload()
  await page.waitForSelector('.home-screen')
}
async function openReschedule(page) {
  const sel = page.vw >= 940 ? '.side-nav button:has-text("Plan")' : '.mobile-nav button:has-text("Plan")'
  await page.locator(sel).first().click()
  await page.waitForSelector('.plan-screen')
  await page.locator(`button[aria-label="Actions for ${TITLE}"]`).click()
  await page.waitForTimeout(300)
  await page.locator('.mini-menu [role="menuitem"]:has-text("Choose custom date")').click()
  await page.waitForSelector('.reschedule-dialog')
  await page.waitForTimeout(250)
}
const confirmBtn = (page) => page.locator('.reschedule-dialog .onboarding-next')
const errorEl = (page) => page.locator('#rescheduleDateError')

// ---------- TEST A + C: empty date rejected, session preserved, then recovery ----------
console.log('== F06 empty-date rejection + recovery ==')
{
  const { context, page } = await newPage(390, 844)
  await seed(page)
  const original = pick(await readSession(page))
  ok(original && original.date === TODAY, 'F06: seeded session persisted with known date')
  await openReschedule(page)
  const prefill = await page.inputValue('#rescheduleDate')
  ok(prefill === TOMORROW, `F06: dialog prefills tomorrow (got ${prefill})`)
  const minAttr = await page.locator('#rescheduleDate').getAttribute('min')
  ok(minAttr === TODAY, `F06/TestD: existing picker rule preserved (min=${minAttr} = today, unchanged by this fix)`)
  await page.fill('#rescheduleDate', '')
  ok((await page.inputValue('#rescheduleDate')) === '', 'F06: date input cleared')
  ok(await confirmBtn(page).isEnabled(), 'F06: Confirm reachable to attempt submission (validation lives in submit path, not a disabled button)')
  await confirmBtn(page).click()
  await page.waitForTimeout(450)
  ok(await errorEl(page).isVisible(), 'F06: validation message appears after empty submit')
  ok(/date is required/i.test(await errorEl(page).innerText()), 'F06: message states a date is required')
  ok(await page.locator('.reschedule-dialog').isVisible(), 'F06: dialog stays open (not closed as success)')
  const toasts = await page.locator('[data-sonner-toast]').allInnerTexts().catch(() => [])
  ok(!toasts.some((t) => /rescheduled/i.test(t)), 'F06: no success feedback shown for rejected submit')
  ok((await page.locator('.reschedule-preview-card').innerText()).includes('No date selected'), 'F06: preview does not present a fabricated date for empty input')
  const after = pick(await readSession(page))
  assert.deepEqual(after, original)
  ok(true, 'F06: persisted session byte-identical after rejected submit (id/date/status/metadata unchanged)')
  // Geometry: error sits directly under the Date input, inside the dialog.
  const geo = await page.evaluate(() => {
    const r = (el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height } }
    return { input: r(document.querySelector('#rescheduleDate')), err: r(document.querySelector('#rescheduleDateError')), dlg: r(document.querySelector('.reschedule-dialog')) }
  })
  ok(geo.err.y >= geo.input.y + geo.input.h - 2 && geo.err.y < geo.input.y + geo.input.h + 90, 'F06: error rendered near (below) the Date field')
  ok(geo.err.x >= geo.dlg.x - 1 && geo.err.x + geo.err.w <= geo.dlg.x + geo.dlg.w + 1, 'F06: error inside dialog horizontally')
  // Reload: original date still preserved.
  await page.reload()
  await page.waitForSelector('.app-shell')
  await page.waitForTimeout(300)
  const reloaded = pick(await readSession(page))
  assert.deepEqual(reloaded, original)
  ok(true, 'F06: original session unchanged after reload')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// Recovery continues in a fresh context state: seed again, fail submit, fix date, succeed.
{
  const { context, page } = await newPage(390, 844)
  await seed(page)
  const original = pick(await readSession(page))
  await openReschedule(page)
  await page.fill('#rescheduleDate', '')
  await confirmBtn(page).click()
  await page.waitForSelector('#rescheduleDateError')
  ok(await errorEl(page).isVisible(), 'F06/C: error shown on empty submit')
  await page.fill('#rescheduleDate', TARGET)
  await page.waitForFunction(() => !document.querySelector('#rescheduleDateError'))
  ok(true, 'F06/C: error clears after a valid date is selected')
  await confirmBtn(page).click()
  await page.waitForFunction(() => !document.querySelector('.reschedule-dialog'))
  const moved = await readSession(page)
  ok(moved.date === TARGET, `F06/C: valid confirm persists selected date (got ${moved.date})`)
  ok(moved.rescheduledFrom === original.date, 'F06/C: rescheduledFrom records original date')
  assert.deepEqual(pick({ ...moved, date: original.date, status: original.status, rescheduledFrom: null }), original)
  ok(true, 'F06/C: id/title/time/duration/track/done/createdAt unchanged by reschedule')
  const st = await readState(page)
  ok(st.sessions.length === 1, 'F06/C: no duplicate session created')
  ok(moved.status === 'rescheduled' && moved.done === false, 'F06/C: existing reschedule status semantics preserved')
  await page.reload()
  await page.waitForSelector('.app-shell')
  const afterReload = await readSession(page)
  ok(afterReload.date === TARGET && afterReload.rescheduledFrom === original.date, 'F06/C: new date survives reload')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- TEST B: valid date, no prior error ----------
console.log('== F06 valid-date reschedule ==')
{
  const { context, page } = await newPage(390, 844)
  await seed(page)
  const original = pick(await readSession(page))
  await openReschedule(page)
  await page.fill('#rescheduleDate', TARGET2)
  await page.waitForTimeout(200)
  ok((await page.locator('#rescheduleDateError').count()) === 0, 'F06/B: no validation error for a valid date')
  await confirmBtn(page).click()
  await page.waitForFunction(() => !document.querySelector('.reschedule-dialog'))
  const moved = await readSession(page)
  ok(moved.date === TARGET2 && moved.id === SESSION_ID && moved.title === TITLE
    && moved.startTime === original.startTime && moved.minutes === original.minutes
    && moved.trackId === original.trackId && moved.done === original.done, 'F06/B: intended session updated, unrelated fields preserved')
  await page.reload()
  await page.waitForSelector('.app-shell')
  ok((await readSession(page)).date === TARGET2, 'F06/B: new date persists after reload')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- Responsive + light theme: validation layout ----------
console.log('== F06 dialog layout across widths/themes ==')
for (const [w, h] of [[320, 568], [360, 640], [430, 932], [1280, 900]]) {
  const { context, page } = await newPage(w, h)
  await seed(page)
  await openReschedule(page)
  await page.fill('#rescheduleDate', '')
  await confirmBtn(page).click()
  await page.waitForSelector('#rescheduleDateError')
  ok(await errorEl(page).isVisible(), `${w}px: validation visible on empty submit`)
  const geo = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('.reschedule-dialog .dialog-actions button')].map((b) => {
      const r = b.getBoundingClientRect()
      return { text: b.textContent.trim(), x: r.x, y: r.y, w: r.width, h: r.height, sw: b.scrollWidth, cw: b.clientWidth }
    })
    const d = document.querySelector('.reschedule-dialog').getBoundingClientRect()
    const e = document.querySelector('#rescheduleDateError').getBoundingClientRect()
    return { btns, dlg: { x: d.x, y: d.y, w: d.width, h: d.height }, err: { x: e.x, y: e.y, w: e.width }, overflow: document.documentElement.scrollWidth <= innerWidth + 1 }
  })
  ok(geo.dlg.x >= -1 && geo.dlg.x + geo.dlg.w <= w + 1, `${w}px: dialog inside viewport`)
  ok(geo.err.x >= geo.dlg.x - 1 && geo.err.x + geo.err.w <= geo.dlg.x + geo.dlg.w + 1, `${w}px: error inside dialog`)
  ok(geo.btns.every((b) => b.h >= 40 && b.w > 0), `${w}px: Confirm/Cancel targets usable (${geo.btns.map((b) => `${b.text}:${Math.round(b.h)}px`).join(', ')})`)
  ok(geo.btns.every((b) => b.sw <= b.cw + 1), `${w}px: action labels not clipped`)
  ok(geo.overflow, `${w}px: no horizontal page overflow`)
  await confirmBtn(page).scrollIntoViewIfNeeded()
  ok(await confirmBtn(page).isVisible(), `${w}px: Confirm reachable (scrolls into view if needed)`)
  if (w === 320) await page.screenshot({ path: path.join(shots, 'f06-dialog-320.png') })
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}
{
  const { context, page } = await newPage(390, 844)
  await seed(page, 'light')
  await openReschedule(page)
  await page.fill('#rescheduleDate', '')
  await confirmBtn(page).click()
  await page.waitForSelector('#rescheduleDateError')
  const color = await page.evaluate(() => getComputedStyle(document.querySelector('#rescheduleDateError')).color)
  ok(await errorEl(page).isVisible() && color !== '' && color !== 'rgba(0, 0, 0, 0)', `F06: validation readable in light theme (color=${color})`)
  await page.screenshot({ path: path.join(shots, 'f06-dialog-light-390.png') })
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

console.log(`\nf06-reschedule-verify: ${passed} checks passed; screenshots in ${shots}`)
await browser.close()
