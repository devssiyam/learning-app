import { chromium } from 'playwright'
import fs from 'node:fs'

// PR #21 — LearnX audit findings FX-001…FX-013: targeted verification of every
// fix plus regression checks for the areas the fixes touch. Run with:
//   CHROMIUM_PATH=/tmp/wrapper-chromium APP_URL=http://localhost:4173 node tests/pr21-audit-fixes.mjs
const URL = process.env.APP_URL || 'http://localhost:4173'
const SHOTS = process.env.SHOTS_DIR || '/tmp/pr21-shots'
fs.mkdirSync(SHOTS, { recursive: true })

const T = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
const shift = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const TOPIC_ID = 'topic-b4489546-7225-4c9f-8477-bb768a775538'

const BASE = {
  onboardingComplete: true,
  profile: { name: 'Ada', startDate: T, targetDate: shift(T, 240), targetOptional: false, dailyMinutes: 180, availableDays: [1, 2, 3, 4, 5], restDays: [0, 6], includeExt: true, entryMethod: 'demo', activeTracks: ['fullstack', 'dsa', 'generative-ai', 'system-design'], pausedTracks: [], trackAllocation: { fullstack: 60, dsa: 20, 'generative-ai': 10, 'system-design': 10, career: 0 }, homeSideTracks: [] },
  topics: { '1.1.1': 'done', '1.1.2': 'doing' }, reviewNeeded: { '1.1.1': true }, confidence: {},
  subs: { '1.1.1': [true, false, false, false] }, subtopicProgress: {},
  sessions: [
    { id: 'c1', title: 'Study · Internet Fundamentals', date: T, startTime: '09:00', minutes: 60, topicCode: '1.1.1', trackId: 'fullstack', done: true, status: 'completed', custom: false, createdAt: Date.now() - 90000000, actualMinutes: 55 },
    { id: 'o1', title: 'Study · HTML Document Structure', date: T, startTime: '11:00', minutes: 45, topicCode: '1.1.2', trackId: 'fullstack', done: false, status: 'upcoming', custom: false, createdAt: Date.now() - 80000000 },
    { id: 'o2', title: 'Custom block A', date: T, startTime: '13:00', minutes: 60, trackId: 'fullstack', done: false, status: 'upcoming', custom: true, createdAt: Date.now() - 70000000 },
    { id: 'o3', title: 'Custom block B', date: T, startTime: '15:00', minutes: 60, trackId: 'fullstack', done: false, status: 'upcoming', custom: true, createdAt: Date.now() - 60000000 },
  ],
  notes: [{ id: 'n1', title: 'Linked note', body: 'Body text', topicId: TOPIC_ID, updatedAt: Date.now(), createdAt: Date.now() }],
  resources: [{ id: 'r-video', topicId: TOPIC_ID, title: 'Demo video', url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' }],
  theme: 'dark',
}
const mkState = mut => { const s = JSON.parse(JSON.stringify(BASE)); if (mut) mut(s); return s }

let checks = 0
let failures = 0
const pageErrors = []
const ok = (cond, label, extra = '') => {
  checks++
  if (cond) console.log('  PASS', label)
  else { failures++; console.log('  FAIL', label, extra) }
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })

async function newPage(mut, { width = 1280, height = 900, seedDraft = null, fresh = false } = {}) {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(8000)
  p.setDefaultNavigationTimeout(20000)
  p.on('pageerror', e => pageErrors.push(String(e)))
  // Seed once — never on reload, so persistence round-trips can be asserted.
  if (!fresh) await p.addInitScript(s => { try { if (!localStorage.getItem('zero-job-ready-react-v1')) localStorage.setItem('zero-job-ready-react-v1', JSON.stringify(s)) } catch {} }, mkState(mut))
  if (seedDraft) await p.addInitScript(d => { try { localStorage.setItem('zero-job-ready-onboarding-draft-v1', JSON.stringify(d)) } catch {} }, seedDraft)
  await p.goto(URL)
  return p
}
const nav = async (p, label) => {
  const side = p.locator('.side-nav button:has-text("' + label + '")')
  const mob = p.locator('.mobile-nav button:has-text("' + label + '")')
  if (await side.isVisible().catch(() => false)) await side.click()
  else await mob.click()
  await p.waitForTimeout(450)
}
const shot = async (p, name) => { await p.screenshot({ path: `${SHOTS}/${name}.png` }) }

// Composited-contrast helper (walks background layers, alpha-composites, WCAG ratio).
const checkContrast = sel => {
  const parse = c => { const m = String(c).match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(',').map(s => parseFloat(s)); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 } }
  const over = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 })
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b) }
  const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05) }
  const bgOf = el => {
    let e = el, stack = []
    while (e) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0) stack.push(c); if (c && c.a >= 0.999) break; e = e.parentElement }
    const body = parse(getComputedStyle(document.body).backgroundColor)
    let base = body && body.a > 0 ? body : { r: 255, g: 255, b: 255, a: 1 }
    for (let i = stack.length - 1; i >= 0; i--) base = over(stack[i], base)
    return base
  }
  const el = document.querySelector(sel)
  if (!el) return { missing: true }
  let txt = el
  const walk = e => { for (const n of e.childNodes) { if (n.nodeType === 3 && n.textContent.trim()) return e } for (const c of e.children) { const r = walk(c); if (r) return r } return null }
  txt = walk(el) || el
  const fg = parse(getComputedStyle(txt).color)
  if (!fg) return { missing: true }
  const bg = bgOf(txt)
  const comp = fg.a < 1 ? over(fg, bg) : fg
  return { ratio: +ratio(comp, bg).toFixed(2), color: getComputedStyle(txt).color, size: getComputedStyle(txt).fontSize }
}

// Effective hit size: visual rect + pseudo-element expansion from ::after insets.
const hitSize = sel => {
  const el = document.querySelector(sel)
  if (!el) return { missing: true }
  const r = el.getBoundingClientRect()
  const af = getComputedStyle(el, '::after')
  const px = v => (v === 'auto' || v === 'none' ? 0 : Math.abs(parseFloat(v) || 0))
  const expands = af.content && af.content !== 'none' && af.position === 'absolute'
  const top = expands ? px(af.top) : 0, bottom = expands ? px(af.bottom) : 0
  const left = expands ? px(af.left) : 0, right = expands ? px(af.right) : 0
  return {
    w: +(r.width + left + right).toFixed(1), h: +(r.height + top + bottom).toFixed(1),
    visualW: +r.width.toFixed(1), visualH: +r.height.toFixed(1),
    rect: { l: r.left, t: r.top, r: r.right, b: r.bottom, cx: r.left + r.width / 2, cy: r.top + r.height / 2 },
    pseudo: expands ? { top: af.top, bottom: af.bottom, left: af.left, right: af.right } : null,
  }
}

// ===================== FX-001 (a): guarded theme/store persistence =====================
console.log('== FX-001a guarded store persistence ==')
{
  const p = await newPage()
  await p.waitForSelector('.home-screen')
  await p.click('.profile-trigger')
  await p.waitForSelector('.settings-page', { timeout: 5000 })
  await p.evaluate(() => {
    window.__origSetItem = Storage.prototype.setItem
    Storage.prototype.setItem = function () { const e = new Error('storage blocked (PR21 test)'); e.name = 'QuotaExceededError'; throw e }
  })
  // theme flip must still apply visually while storage is broken
  await p.click('button[aria-label="Light theme"]')
  await p.waitForTimeout(400)
  ok(await p.evaluate(() => document.documentElement.dataset.theme) === 'light', 'FX-001: theme applies in-memory when storage write fails')
  const errToast1 = await p.locator('[data-sonner-toast]').filter({ hasText: "Couldn't save" }).count()
  ok(errToast1 === 1, 'FX-001: failed write surfaces clear feedback once', `count=${errToast1}`)
  // second failure in the same streak must not repeat the error
  await p.click('button[aria-label="Charcoal theme"]')
  await p.waitForTimeout(400)
  const errToast2 = await p.locator('[data-sonner-toast]').filter({ hasText: "Couldn't save" }).count()
  ok(errToast2 === 1, 'FX-001: repeated failures do not re-display the same error', `count=${errToast2}`)
  ok(await p.evaluate(() => document.documentElement.dataset.theme) === 'dark', 'FX-001: UI stays usable and responsive during storage failure')
  // restore storage -> next write succeeds and clears the failure with feedback
  await p.evaluate(() => { Storage.prototype.setItem = window.__origSetItem })
  await p.click('button[aria-label="Light theme"]')
  await p.waitForTimeout(500)
  const okToast = await p.locator('[data-sonner-toast]').filter({ hasText: 'saved successfully' }).count()
  ok(okToast === 1, 'FX-001: later successful write confirms the save', `count=${okToast}`)
  const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('zero-job-ready-react-v1') || 'null')?.theme)
  ok(stored === 'light', 'FX-001: successful write persists the chosen theme', `stored=${stored}`)
  await p.goto(URL); await p.waitForSelector('.home-screen')
  const reloadedTheme = await p.waitForFunction(() => document.documentElement.dataset.theme === 'light', null, { timeout: 4000 }).then(() => 'light').catch(() => p.evaluate(() => document.documentElement.dataset.theme))
  ok(reloadedTheme === 'light', 'FX-001: persisted theme restored after reload', `got=${reloadedTheme}`)
  await shot(p, 'fx001-settings-light')
  await p.close()
}

// ===================== FX-001 (b): guarded onboarding draft =====================
console.log('== FX-001b guarded onboarding draft ==')
{
  const draft = { screen: 'onboarding', step: 1, entryMethod: 'signup', name: '', availableDays: [1, 2, 3, 4, 5], startDate: T, targetDate: '', includeExt: false, activeTracks: ['fullstack', 'dsa', 'generative-ai', 'system-design'], trackAllocation: { fullstack: 40, dsa: 25, 'generative-ai': 15, 'system-design': 10, career: 10 } }
  const p = await newPage(null, { fresh: true, seedDraft: draft })
  await p.waitForSelector('#onboardName', { timeout: 8000 })
  const nameInput = p.locator('#onboardName')
  await p.evaluate(() => {
    window.__origSetItem = Storage.prototype.setItem
    Storage.prototype.setItem = function () { const e = new Error('storage blocked (PR21 test)'); e.name = 'QuotaExceededError'; throw e }
  })
  await nameInput.fill('Storage Blocked')
  await p.waitForTimeout(400)
  const errToast = await p.locator('[data-sonner-toast]').filter({ hasText: "Couldn't save onboarding progress" }).count()
  ok(errToast === 1, 'FX-001: draft write failure gives clear feedback once', `count=${errToast}`)
  ok((await nameInput.inputValue()) === 'Storage Blocked', 'FX-001: onboarding keeps working in-memory after draft write failure')
  await p.evaluate(() => { Storage.prototype.setItem = window.__origSetItem })
  await nameInput.fill('Storage Recovered')
  await p.waitForTimeout(500)
  const okToast = await p.locator('[data-sonner-toast]').filter({ hasText: 'Onboarding progress saved' }).count()
  ok(okToast === 1, 'FX-001: later draft write success clears the failure', `count=${okToast}`)
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('zero-job-ready-onboarding-draft-v1') || 'null')?.name)
  ok(saved === 'Storage Recovered', 'FX-001: draft persisted once storage works', `saved=${saved}`)
  await p.close()
}

// ===================== FX-001 (c): top-level Error Boundary =====================
console.log('== FX-001c error boundary ==')
{
  const p = await newPage()
  await p.waitForSelector('.home-screen')
  await p.evaluate(() => { window.__LEARNX_FORCE_RENDER_ERROR = true })
  await p.click('.side-nav button:has-text("Plan")')
  await p.waitForSelector('.error-boundary-fallback', { timeout: 5000 })
  const fb = await p.evaluate(() => ({
    text: document.querySelector('.error-boundary-fallback')?.textContent || '',
    role: document.querySelector('.error-boundary-fallback')?.getAttribute('role'),
    hasButton: Boolean(document.querySelector('.error-boundary-fallback button')),
  }))
  ok(fb.role === 'alert' && /Something went wrong/.test(fb.text) && fb.hasButton, 'FX-001: top-level boundary shows simple recovery fallback', JSON.stringify(fb).slice(0, 160))
  await shot(p, 'fx001-error-boundary')
  await p.click('.error-boundary-fallback button')
  await p.waitForSelector('.side-nav', { timeout: 5000 })
  ok(await p.locator('.side-nav').isVisible(), 'FX-001: Try again recovers the app')
  ok(await p.evaluate(() => window.__LEARNX_FORCE_RENDER_ERROR === false), 'FX-001: recovery clears the fault so the app stays usable')
  await p.close()
}

// ===================== FX-002…005: light contrast + dark regression =====================
console.log('== FX-002..005 contrast ==')
{
  const p = await newPage(s => { s.theme = 'light' })
  await p.waitForSelector('.home-screen')
  await nav(p, 'Notes')
  await p.waitForSelector('.note-card')
  const note = await p.evaluate(checkContrast, '.note-topic-link')
  ok(!note.missing && note.ratio >= 4.5, 'FX-002: note topic link >=4.5:1 in light theme', JSON.stringify(note))
  await shot(p, 'fx002-notes-light')
  await nav(p, 'Syllabus')
  if (!(await p.locator('.topic-entry').count())) { await p.locator('.phase-trigger').first().click(); await p.waitForTimeout(400) }
  const chip = await p.evaluate(checkContrast, '.review-chip')
  ok(!chip.missing && chip.ratio >= 4.5, 'FX-004: review chip >=4.5:1 in light theme', JSON.stringify(chip))
  await shot(p, 'fx004-syllabus-light')
  await nav(p, 'Home')
  await p.click('button.home-add')
  await p.waitForSelector('.session-dialog')
  const req = await p.evaluate(checkContrast, '.required-mark')
  ok(!req.missing && req.ratio >= 4.5, 'FX-003: required mark >=4.5:1 in light theme', JSON.stringify(req))
  await shot(p, 'fx003-add-session-light')
  await p.keyboard.press('Escape')
  await p.close()

  // overload day summary (.over) in light theme
  const p2 = await newPage(s => {
    s.theme = 'light'
    s.sessions = [
      { id: 'ov1', date: T, startTime: '09:00', minutes: 120, topicId: 'x', subtopicIds: [], done: false, status: 'upcoming', custom: true, createdAt: Date.now() - 50000, title: 'Over A' },
      { id: 'ov2', date: T, startTime: '14:00', minutes: 75, topicId: 'x', subtopicIds: [], done: false, status: 'upcoming', custom: true, createdAt: Date.now() - 40000, title: 'Over B' },
    ]
  })
  await p2.waitForSelector('.home-screen')
  await nav(p2, 'Plan')
  const over = await p2.evaluate(checkContrast, '.plan-day-summary.over')
  ok(!over.missing && over.ratio >= 4.5, 'FX-005: overloaded day summary >=4.5:1 in light theme', JSON.stringify(over))
  await shot(p2, 'fx005-overload-light')
  await p2.close()

  // dark-theme regression: existing colors still pass
  const p3 = await newPage()
  await p3.waitForSelector('.home-screen')
  await nav(p3, 'Syllabus')
  if (!(await p3.locator('.topic-entry').count())) { await p3.locator('.phase-trigger').first().click(); await p3.waitForTimeout(400) }
  const chipD = await p3.evaluate(checkContrast, '.review-chip')
  ok(!chipD.missing && chipD.ratio >= 4.5, 'FX-004: dark review chip still >=4.5:1', JSON.stringify(chipD))
  await nav(p3, 'Home')
  await p3.click('button.home-add')
  await p3.waitForSelector('.session-dialog')
  const reqD = await p3.evaluate(checkContrast, '.required-mark')
  ok(!reqD.missing && reqD.ratio >= 4.5, 'FX-003: dark required mark still >=4.5:1', JSON.stringify(reqD))
  await p3.keyboard.press('Escape')
  await nav(p3, 'Notes')
  await p3.waitForSelector('.note-card')
  const noteD = await p3.evaluate(checkContrast, '.note-topic-link')
  ok(!noteD.missing && noteD.ratio >= 4.5, 'FX-002: dark note topic link still >=4.5:1', JSON.stringify(noteD))
  await p3.close()
}

// ===================== FX-006: completed sessions are not remaining workload =====================
console.log('== FX-006 conflict calculation ==')
{
  const p = await newPage()
  await p.waitForSelector('.home-screen')
  await nav(p, 'Plan')
  const fx6 = await p.evaluate(() => {
    const cards = [...document.querySelectorAll('.plan-session')]
    const done = cards.find(c => c.classList.contains('completed'))
    return {
      completedConflict: done?.querySelector('.session-conflict')?.textContent?.trim() || null,
      daySummary: document.querySelector('.plan-day-summary')?.textContent || null,
      dayAlert: document.querySelector('.day-load-alert')?.textContent || null,
    }
  })
  ok(!fx6.completedConflict, 'FX-006: completed session card shows no phantom load conflict', JSON.stringify(fx6.completedConflict))
  ok(/2h 45m planned/.test(fx6.daySummary || ''), 'FX-006: day summary counts 165 open minutes as 2h 45m (not 225)', fx6.daySummary)
  ok(!fx6.dayAlert, 'FX-006: day-load alert stays quiet below availability', String(fx6.dayAlert))

  // Day-load recalculation is dynamic: completing an open session removes its
  // minutes, reopening restores them, and remove + Undo restores the load.
  await p.locator('.plan-session .plan-done').nth(1).click() // o1 (open, 45min)
  await p.waitForTimeout(400)
  const afterComplete = await p.evaluate(() => document.querySelector('.plan-day-summary')?.textContent || '')
  ok(/2h planned/.test(afterComplete), 'FX-006: completing an open session drops it from day load (165 -> 120 = 2h)', afterComplete)
  await p.locator('.plan-session .plan-done').nth(1).click() // reopen o1
  await p.waitForTimeout(400)
  const afterReopen = await p.evaluate(() => document.querySelector('.plan-day-summary')?.textContent || '')
  ok(/2h 45m planned/.test(afterReopen), 'FX-006: reopening restores the session to day load (120 -> 165 = 2h 45m)', afterReopen)
  await p.locator('.mini-menu-trigger').nth(1).click() // o1 menu -> Remove
  await p.waitForTimeout(250)
  await p.locator('.mini-menu [role="menuitem"]:has-text("Remove")').click()
  await p.waitForTimeout(400)
  const afterRemove = await p.evaluate(() => document.querySelector('.plan-day-summary')?.textContent || '')
  ok(/2h planned/.test(afterRemove), 'FX-006: removing an open session drops it from day load', afterRemove)
  await p.locator('.undo-banner button').click()
  await p.waitForTimeout(400)
  const afterUndo = await p.evaluate(() => document.querySelector('.plan-day-summary')?.textContent || '')
  ok(/2h 45m planned/.test(afterUndo), 'FX-006: Undo restores the session and the day load (back to 165)', afterUndo)

  // Add Session: totals exclude the completed session (165 open + new)
  await nav(p, 'Home')
  await p.click('button.home-add')
  await p.waitForSelector('.session-dialog')
  await p.fill('#sessionTitle', 'PR21 conflict probe')
  await p.click('.session-dialog .black-action')
  await p.waitForTimeout(500)
  const add45 = await p.evaluate(() => document.querySelector('.dialog-conflict')?.textContent || '')
  ok(/workload is 210 minutes/.test(add45), 'FX-006: Add Session 45min -> 210 total (completed excluded)', add45)
  await p.evaluate(() => {
    const r = document.querySelector('.range-input')
    const set = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    set.call(r, '60'); r.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await p.waitForTimeout(300)
  const add60 = await p.evaluate(() => document.querySelector('.dialog-conflict')?.textContent || '')
  ok(/workload is 225 minutes/.test(add60), 'FX-006: Add Session 60min -> 225 total (completed excluded)', add60)
  ok(!/285/.test(add60), 'FX-006: completed minutes never re-added in Add Session', add60)

  // Conflict protection stays intact: overlaps are computed against OPEN
  // sessions only (09:30 touches just the completed block -> no overlap;
  // 11:30 touches open o1 -> exactly one overlap).
  const setTime = async v => p.evaluate(t => {
    const el = document.querySelector('.session-dialog input[type=time]')
    const set = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    set.call(el, t); el.dispatchEvent(new Event('input', { bubbles: true }))
  }, v)
  await setTime('09:30')
  await p.waitForTimeout(300)
  const overlapCompleted = await p.evaluate(() => document.querySelector('.dialog-conflict')?.textContent || '')
  ok(!/Overlaps/.test(overlapCompleted), 'FX-006: completed session does not create phantom overlaps', overlapCompleted)
  await setTime('11:30')
  await p.waitForTimeout(300)
  const overlapOpen = await p.evaluate(() => document.querySelector('.dialog-conflict')?.textContent || '')
  ok(/Overlaps 1 existing session/.test(overlapOpen), 'FX-006: ordinary open-vs-open overlap conflict still detected', overlapOpen)
  await p.keyboard.press('Escape')
  await p.waitForTimeout(300)

  // Reschedule: moving an open session within the day must ignore the completed one
  await nav(p, 'Plan')
  await p.locator('.mini-menu-trigger').nth(2).click() // o2 (open, 60min)
  await p.waitForTimeout(300)
  await p.locator('.mini-menu [role="menuitem"]:has-text("Choose custom date")').click()
  await p.waitForTimeout(400)
  const resch = await p.evaluate(() => document.querySelector('.reschedule-dialog .session-conflict')?.textContent?.trim() || null)
  ok(!resch, 'FX-006: Reschedule excludes completed workload (165 <= 180 -> no conflict)', String(resch))
  await p.keyboard.press('Escape')
  await p.waitForTimeout(300)

  // Override: the corrected totals still gate the save, and explicitly
  // confirming the conflict persists the session.
  await nav(p, 'Home')
  await p.click('button.home-add')
  await p.waitForSelector('.session-dialog')
  await p.fill('#sessionTitle', 'PR21 override probe')
  await setTime('11:30')
  await p.evaluate(() => { // pin duration so the expected total is deterministic (165 open + 45)
    const r = document.querySelector('.session-dialog .range-input')
    const set = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    set.call(r, '45'); r.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await p.waitForTimeout(300)
  await p.click('.session-dialog .black-action') // first attempt renders the conflict gate
  await p.waitForTimeout(400)
  const overrideConflict = await p.evaluate(() => document.querySelector('.dialog-conflict')?.textContent || '')
  ok(/workload is 210 minutes/.test(overrideConflict) && /Overlaps 1 existing session/.test(overrideConflict), 'FX-006: override gate shows corrected open-only totals', overrideConflict)
  await p.click('.dialog-conflict [role=checkbox]')
  await p.click('.session-dialog .black-action')
  await p.waitForTimeout(600)
  const dialogClosed = (await p.locator('.session-dialog').count()) === 0
  const savedCount = await p.evaluate(() => JSON.parse(localStorage.getItem('zero-job-ready-react-v1') || '{}')?.sessions?.length)
  ok(dialogClosed && savedCount === 5, 'FX-006: explicit override saves the session (4 -> 5)', JSON.stringify({ dialogClosed, savedCount }))
  await nav(p, 'Plan')
  await p.waitForTimeout(500)
  await shot(p, 'fx006-plan-dark')
  await p.close()
}

// ===================== FX-007: hit areas >= 24x24 =====================
console.log('== FX-007 hit targets ==')
{
  const widths = [1280, 320]
  for (const width of widths) {
    const p = await newPage(null, { width })
    await p.waitForSelector('.home-screen')
    await nav(p, 'Plan')
    const done = await p.evaluate(hitSize, '.plan-done')
    ok(!done.missing && done.w >= 24 && done.h >= 24, `FX-007@${width}: plan completion control ${done.w}x${done.h} >=24`, JSON.stringify(done))
    const title = await p.evaluate(hitSize, '.topic-title-link')
    ok(!title.missing && title.w >= 24 && title.h >= 24, `FX-007@${width}: topic title link hit ${title.w}x${title.h} >=24`, JSON.stringify(title))
    // plan subtopic completion rows (label-wrapped checkbox = actual target)
    const subOpen = await p.locator('.plan-subtopics summary').first().isVisible().catch(() => false)
    if (subOpen) {
      await p.locator('.plan-subtopics summary').first().click()
      await p.waitForTimeout(250)
      const sub = await p.evaluate(() => { const l = document.querySelector('.plan-subtopic-list label'); if (!l) return null; const r = l.getBoundingClientRect(); return { w: +r.width.toFixed(1), h: +r.height.toFixed(1) } })
      ok(sub && sub.h >= 24 && sub.w >= 24, `FX-007@${width}: plan subtopic row hit ${sub && sub.w}x${sub && sub.h} >=24 (label-wrapped)`, JSON.stringify(sub))
    }
    await nav(p, 'Syllabus')
    if (!(await p.locator('.topic-entry').count())) { await p.locator('.phase-trigger').first().click(); await p.waitForTimeout(400) }
    const sw = await p.evaluate(hitSize, '.ext-toggle [data-slot=switch]')
    ok(!sw.missing && sw.w >= 24 && sw.h >= 24, `FX-007@${width}: extensions switch hit ${sw.w}x${sw.h} >=24`, JSON.stringify(sw))
    // hit expansion must not reach beyond the control (no overlapping targets)
    if (width === 1280) {
      const reach = await p.evaluate(() => {
        const el = document.querySelector('.ext-toggle [data-slot=switch]')
        if (!el) return { missing: true }
        const r = el.getBoundingClientRect()
        const cx = r.left + r.width / 2
        const inside = document.elementFromPoint(cx, r.top - 4)
        const outside = document.elementFromPoint(cx, r.top - 10)
        return { insideIsSwitch: inside === el || Boolean(inside?.closest?.('[data-slot=switch]')), outsideIsSwitch: outside === el }
      })
      ok(reach.insideIsSwitch === true, 'FX-007: expanded switch region is clickable', JSON.stringify(reach))
      ok(reach.outsideIsSwitch === false, 'FX-007: switch expansion stays within its bounds (no overlap)', JSON.stringify(reach))
    }
    const link = await p.evaluate(hitSize, '.note-topic-link')
    // note link lives on Notes; measure topic-open hours target here instead
    const open = await p.evaluate(hitSize, '.topic-open')
    ok(!open.missing && open.w >= 24 && open.h >= 24, `FX-007@${width}: syllabus topic row target ${open.w}x${open.h} >=24`, JSON.stringify(open))
    await nav(p, 'Notes')
    await p.waitForSelector('.note-card')
    const nl = await p.evaluate(hitSize, '.note-topic-link')
    ok(!nl.missing && nl.w >= 24 && nl.h >= 24, `FX-007@${width}: notes topic link hit ${nl.w}x${nl.h} >=24`, JSON.stringify(nl))
    await nav(p, 'Progress')
    const bar = await p.evaluate(hitSize, '.focus-chart-bar.is-zero')
    ok(!bar.missing && bar.w >= 24 && bar.h >= 24, `FX-007@${width}: zero focus-chart bar hit ${bar.w}x${bar.h} >=24`, JSON.stringify(bar))
    // expanded bar boxes must not collide with the neighbouring bar's box
    const barGap = await p.evaluate(() => {
      const bars = [...document.querySelectorAll('.focus-chart-bar')].map(b => b.getBoundingClientRect())
      let minGap = Infinity
      for (let i = 1; i < bars.length; i++) minGap = Math.min(minGap, bars[i].left - (bars[i - 1].right + 8))
      return +minGap.toFixed(1)
    })
    ok(barGap >= 0, `FX-007@${width}: expanded bar hit boxes do not overlap neighbours (margin ${barGap}px)`, String(barGap))
    await p.close()
  }
  // onboarding controls (draft step 2)
  const p = await newPage(null, {
    fresh: true,
    seedDraft: { screen: 'onboarding', step: 2, entryMethod: 'signup', name: 'Probe', availableDays: [1, 2, 3, 4, 5], startDate: T, targetDate: shift(T, 200), includeExt: false, activeTracks: ['fullstack', 'dsa', 'generative-ai', 'system-design'], trackAllocation: { fullstack: 40, dsa: 25, 'generative-ai': 15, 'system-design': 10, career: 10 } },
  })
  await p.waitForSelector('.onboard-days', { timeout: 8000 })
  const day = await p.evaluate(hitSize, '.onboard-days button')
  ok(!day.missing && day.w >= 24 && day.h >= 24, 'FX-007: onboarding weekday control ' + day.w + 'x' + day.h + ' >=24', JSON.stringify(day))
  const labelHit = await p.evaluate(() => { const l = document.querySelector('.onboarding-toggle'); const r = l.getBoundingClientRect(); return { w: +r.width.toFixed(1), h: +r.height.toFixed(1) } })
  ok(labelHit.h >= 24 && labelHit.w >= 24, 'FX-007: onboarding extension toggle row (label-wrapped) ' + labelHit.w + 'x' + labelHit.h + ' >=24', JSON.stringify(labelHit))
  const before = await p.evaluate(() => document.querySelector('.onboarding-toggle [data-slot=checkbox]')?.getAttribute('data-state'))
  await p.click('.onboarding-toggle span')
  await p.waitForTimeout(200)
  const after = await p.evaluate(() => document.querySelector('.onboarding-toggle [data-slot=checkbox]')?.getAttribute('data-state'))
  ok(before === 'unchecked' && after === 'checked', 'FX-007: onboarding toggle remains keyboard/label operable', `${before}->${after}`)
  await shot(p, 'fx007-onboarding-step2')
  await p.close()
}

// ===================== FX-008: duplicate topic panel removed =====================
console.log('== FX-008 topic panel removal ==')
{
  const p = await newPage()
  await p.waitForSelector('.home-screen')
  await nav(p, 'Syllabus')
  if (!(await p.locator('.topic-entry').count())) { await p.locator('.phase-trigger').first().click(); await p.waitForTimeout(400) }
  const dom = await p.evaluate(() => ({
    detailsCount: document.querySelectorAll('details.topic-entry').length,
    entries: document.querySelectorAll('.topic-entry').length,
    panels: document.querySelectorAll('.topic-details').length,
    summaries: document.querySelectorAll('.topic-entry summary').length,
    openButtons: [...document.querySelectorAll('.topic-entry .topic-open')].map(b => b.tagName),
    dead: document.querySelectorAll('.subtopic-row, .topic-footer, .status-label, .sub-check-wrap').length,
  }))
  ok(dom.detailsCount === 0 && dom.summaries === 0, 'FX-008: unreachable details/summary panel markup removed', JSON.stringify(dom))
  ok(dom.panels === 0 && dom.dead === 0, 'FX-008: no hidden panel leftovers in the DOM', JSON.stringify(dom))
  ok(dom.entries > 0 && dom.openButtons.every(t => t === 'BUTTON'), 'FX-008: topic rows are plain buttons', JSON.stringify(dom.openButtons.slice(0, 3)))
  await p.locator('.topic-open').first().click()
  await p.waitForSelector('.topic-hub', { timeout: 5000 })
  const overview = await p.evaluate(() => {
    const text = document.querySelector('.topic-hub')?.textContent || ''
    const buttons = [...document.querySelectorAll('.topic-hub button')].map(b => (b.textContent || b.getAttribute('aria-label') || '').trim())
    return {
      hasDone: /Mark incomplete|Reopen topic/i.test(text),
      hasReview: buttons.some(t => t === 'Review' || t === 'Needs review'), // PR27 round 2 bottom label
      hasSubtopicChecks: buttons.some(t => /^Complete /.test(t)),
    }
  })
  await p.click('.hub-tabs button:has-text("Notes")')
  await p.waitForTimeout(350)
  const hasNewNote = await p.evaluate(() => [...document.querySelectorAll('.topic-hub button')].some(b => /New note/i.test((b.textContent || '').trim())))
  const hub = { ...overview, hasNewNote }
  ok(hub.hasDone && hub.hasReview && hub.hasNewNote && hub.hasSubtopicChecks, 'FX-008: hub keeps every panel action (done/review/note/subtopics)', JSON.stringify(hub))
  await shot(p, 'fx008-topic-hub')
  await p.click('.hub-back')
  await p.waitForTimeout(500)
  if (!(await p.locator('.topic-entry').count())) { await p.locator('.phase-trigger').first().click(); await p.waitForTimeout(350) }
  ok(await p.locator('.topic-entry').count() > 0, 'FX-008: row navigation back to syllabus intact')
  await p.close()
}

// ===================== FX-009:8px ->10px label scale =====================
console.log('== FX-009 typography ==')
{
  const p = await newPage()
  await p.waitForSelector('.home-screen')
  await nav(p, 'Syllabus')
  if (!(await p.locator('.topic-entry').count())) { await p.locator('.phase-trigger').first().click(); await p.waitForTimeout(400) }
  const syl = await p.evaluate(() => {
    const g = s => { const e = document.querySelector(s); return e ? getComputedStyle(e).fontSize : null }
    const badge = document.querySelector('.hours-badge')
    const card = document.querySelector('.module-card')
    const row = document.querySelector('.topic-open')
    return {
      hoursBadge: g('.hours-badge'), topicHours: g('.topic-open small:not(.review-chip)'), moduleBuild: g('.module-build b'),
      reviewChip: g('.review-chip'),
      badgeInCard: badge && card ? badge.getBoundingClientRect().right <= card.getBoundingClientRect().right + 1 : null,
      rowOverflow: row ? row.scrollWidth <= row.clientWidth + 2 : null,
    }
  })
  // PR26 redesign: type scale lifted from the 10px audit floor to the new 13px meta size.
  ok(syl.hoursBadge === '13px', 'FX-009: hours badge matches PR26 scale at13px', syl.hoursBadge)
  ok(syl.topicHours === '10px', 'FX-009: topic hour label is10px', syl.topicHours)
  ok(syl.moduleBuild === '10px', 'FX-009: module build label is10px', syl.moduleBuild)
  ok(syl.reviewChip === '11px', 'FX-009: review chip hierarchy preserved at11px', syl.reviewChip)
  ok(syl.badgeInCard !== false, 'FX-009: hours badge still fits its card', String(syl.badgeInCard))
  ok(syl.rowOverflow !== false, 'FX-009: topic rows do not overflow at desktop', String(syl.rowOverflow))
  await shot(p, 'fx009-syllabus-dark')
  await nav(p, 'Progress')
  const prog = await p.evaluate(() => {
    const g = s => { const e = document.querySelector(s); return e ? getComputedStyle(e).fontSize : null }
    return { phaseNumber: g('.phase-progress-label .phase-number'), phaseSmall: g('.phase-progress-label small') }
  })
  ok(prog.phaseNumber === '12.5px', 'FX-009: progress phase number matches PR26 scale at12.5px', prog.phaseNumber)
  ok(prog.phaseSmall === '13.5px', 'FX-009: progress week/hour summary matches PR26 scale at13.5px', prog.phaseSmall)
  await shot(p, 'fx009-progress-dark')
  await p.close()

  const pm = await newPage(null, { width: 320 })
  await pm.waitForSelector('.home-screen')
  await nav(pm, 'Syllabus')
  if (!(await pm.locator('.topic-entry').count())) { await pm.locator('.phase-trigger').first().click(); await pm.waitForTimeout(400) }
  const mob = await pm.evaluate(() => {
    const row = document.querySelector('.topic-open')
    const badge = document.querySelector('.hours-badge')
    const card = document.querySelector('.module-card')
    return {
      rowOverflow: row ? row.scrollWidth <= row.clientWidth + 2 : null,
      badgeInCard: badge && card ? badge.getBoundingClientRect().right <= card.getBoundingClientRect().right + 1 : null,
      hScroll: document.documentElement.scrollWidth <= window.innerWidth + 1,
    }
  })
  ok(mob.rowOverflow !== false && mob.badgeInCard !== false && mob.hScroll, 'FX-009@320: no wrap/overflow regressions', JSON.stringify(mob))
  await shot(pm, 'fx009-syllabus-320')
  await pm.close()
}

// ===================== FX-010: dialog opacity (no reliance on backdrop-filter) =====================
console.log('== FX-010 dialog opacity ==')
{
  for (const theme of ['light', 'dark']) {
    const p = await newPage(s => { s.theme = theme })
    await p.waitForSelector('.home-screen')
    await nav(p, 'Plan')
    // Plan from next week: late in the current week (e.g. Friday before a rest-day
    // Saturday) there may be no plannable day left, and Auto-plan then toasts
    // instead of opening the preview dialog.
    await p.locator('[aria-label="Next week"]').click()
    await p.waitForTimeout(300)
    await p.click('button:has-text("Auto-plan"):visible')
    await p.waitForTimeout(500)
    const auto = await p.evaluate(() => {
      const d = document.querySelector('.app-dialog')
      if (!d) return { missing: true }
      const cs = getComputedStyle(d)
      const m = cs.backgroundColor.match(/rgba?\(([^)]+)\)/)
      const parts = m ? m[1].split(',').map(Number) : []
      return { alpha: parts.length > 3 ? parts[3] : 1, bg: cs.backgroundColor, bf: cs.backdropFilter }
    })
    ok(!auto.missing && auto.alpha >= 0.99, `FX-010/${theme}: Auto-plan dialog opaque (${auto.bg})`, JSON.stringify(auto))
    ok(auto.bf === 'none', `FX-010/${theme}: no backdrop-filter dependency`, auto.bf)
    await shot(p, `fx010-autoplan-${theme}`)
    await p.keyboard.press('Escape')
    await p.waitForTimeout(300)
    await nav(p, 'Home')
    await p.click('button.home-add')
    await p.waitForSelector('.session-dialog')
    const add = await p.evaluate(() => {
      const d = document.querySelector('.app-dialog')
      const cs = getComputedStyle(d)
      const m = cs.backgroundColor.match(/rgba?\(([^)]+)\)/)
      const parts = m ? m[1].split(',').map(Number) : []
      return { alpha: parts.length > 3 ? parts[3] : 1, bg: cs.backgroundColor, bf: cs.backdropFilter }
    })
    ok(add.alpha >= 0.99, `FX-010/${theme}: Add Session dialog opaque (${add.bg})`, JSON.stringify(add))
    ok(add.bf === 'none', `FX-010/${theme}: Add Session has no backdrop-filter`, add.bf)
    await shot(p, `fx010-addsession-${theme}`)
    await p.close()
  }
}

// ===================== FX-011 + FX-012: toast font and bounds =====================
console.log('== FX-011/FX-012 toasts ==')
{
  const p = await newPage()
  await p.waitForSelector('.home-screen')
  await nav(p, 'Home')
  await p.click('button.home-add')
  await p.waitForSelector('.session-dialog')
  await p.click('.session-dialog .black-action')
  await p.waitForTimeout(600)
  const t = await p.evaluate(() => {
    const el = document.querySelector('[data-sonner-toast]')
    if (!el) return { found: false }
    const r = el.getBoundingClientRect()
    return { found: true, font: getComputedStyle(el).fontFamily, vw: innerWidth, l: r.left, r: r.right }
  })
  ok(t.found && /^Inter/.test(t.font), 'FX-011: toast uses Inter', t.font)
  ok(t.found && t.l >= 0 && t.r <= t.vw, `FX-011/012@1280: toast within viewport`, JSON.stringify([t.l, t.r, t.vw]))
  await shot(p, 'fx011-toast-desktop')
  await p.close()

  const pm = await newPage(null, { width: 320 })
  await pm.waitForSelector('.home-screen')
  await nav(pm, 'Home')
  await pm.click('button.home-add')
  await pm.waitForSelector('.session-dialog')
  await pm.click('.session-dialog .black-action')
  await pm.waitForTimeout(600)
  const tm = await pm.evaluate(() => {
    const el = document.querySelector('[data-sonner-toast]')
    const ol = document.querySelector('[data-sonner-toaster]')
    const out = { vw: innerWidth }
    if (el) { const r = el.getBoundingClientRect(); out.toast = { l: +r.left.toFixed(1), r: +r.right.toFixed(1) }; out.font = getComputedStyle(el).fontFamily }
    if (ol) { const r = ol.getBoundingClientRect(); out.ol = { l: +r.left.toFixed(1), r: +r.right.toFixed(1) } }
    return out
  })
  ok(Boolean(tm.toast), 'FX-012: toast rendered at320', JSON.stringify(tm))
  ok(tm.toast && tm.toast.l >= 0 && tm.toast.r <= tm.vw, 'FX-012: toast inside viewport at320', JSON.stringify(tm))
  ok(tm.ol && tm.ol.l >= 0 && tm.ol.r <= tm.vw, 'FX-012: toast CONTAINER inside viewport at320', JSON.stringify(tm))
  ok(/^Inter/.test(tm.font || ''), 'FX-011: toast uses Inter at320', tm.font)
  await shot(pm, 'fx012-toast-320')
  await pm.close()
}

// ===================== FX-013: iframe fullscreen declaration =====================
console.log('== FX-013 video iframe ==')
{
  const p = await newPage()
  await p.waitForSelector('.home-screen')
  const consoleMsgs = []
  p.on('console', m => consoleMsgs.push(m.text()))
  await nav(p, 'Syllabus')
  if (!(await p.locator('.topic-entry').count())) { await p.locator('.phase-trigger').first().click(); await p.waitForTimeout(400) }
  await p.locator('.topic-open').first().click()
  await p.waitForSelector('.topic-hub')
  await p.click('.hub-tabs button:has-text("Resources")')
  await p.waitForTimeout(400)
  const play = p.locator('.resource-play').first()
  if (await play.isVisible().catch(() => false)) {
    await play.click()
    await p.waitForSelector('iframe', { timeout: 5000 })
    const frame = await p.evaluate(() => {
      const f = document.querySelector('.video-frame iframe')
      if (!f) return { missing: true }
      return { allowFullScreen: f.hasAttribute('allowfullscreen'), allow: f.getAttribute('allow') || '' }
    })
    ok(frame.allowFullScreen === false, 'FX-013: redundant allowFullScreen attribute removed', JSON.stringify(frame))
    ok(/fullscreen/.test(frame.allow), 'FX-013: fullscreen permission kept in allow list', frame.allow)
    const warn = consoleMsgs.filter(m => /allowFullScreen/i.test(m))
    ok(warn.length === 0, 'FX-013: no allowFullScreen console warning', warn.join(' | ').slice(0, 200))
    await shot(p, 'fx013-video-iframe')
  } else {
    ok(false, 'FX-013: video resource with Play button not found for iframe check')
  }
  await p.close()
}

await browser.close()

// The forced render error from FX-001(c) is expected; everything else fails.
const unexpected = pageErrors.filter(e => !/forced render error \(test hook\)|storage blocked \(PR21 test\)/.test(e))
if (unexpected.length) {
  console.log('PAGE ERRORS:', [...new Set(unexpected)])
  failures += unexpected.length
}
console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed`)
process.exit(failures ? 1 : 0)
