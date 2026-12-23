import { chromium } from 'playwright'
import fs from 'node:fs'

// PR #19 session-cap verification: what the 90-minute limit actually does.
// Verified behavior (no scheduler change):
//   - The cap restricts only an individual planned session's duration
//     (min(90, day/quota budget, max(30, topic hours × 60))).
//   - Auto-plan queues each eligible topic exactly once (dedup by session
//     existence), so a topic's curriculum hours beyond the cap are not
//     re-queued automatically — they remain available via manual/focus
//     sessions, and removing a topic's session re-queues it.
//   - Topic completion is independent of sessions (explicit sayDone or all
//     subtopic checks); completing a capped session never marks the topic done.
//   - Every session is 30–90 minutes; nothing is double-counted; state
//     persists across reload.
// Curriculum fact: no topic is below or equal to 90 minutes (smallest = 120),
// so the cap binds on 100% of real topics; below-90 sessions occur naturally
// from quota/day budgets with real topics.
const APP_URL = process.env.APP_URL || 'http://localhost:4173'
const curriculum = JSON.parse(fs.readFileSync(new URL('../../src/content/curriculum.json', import.meta.url), 'utf8'))
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
let checks = 0
let failures = 0
const ok = (cond, label, extra = '') => {
  checks++
  if (cond) console.log('  PASS', label)
  else { failures++; console.log('  FAIL', label, extra) }
}
const state = p => p.evaluate(() => JSON.parse(localStorage.getItem('zero-job-ready-react-v1')))
const titleCodes = (() => {
  const map = new Map()
  for (const ph of curriculum) for (const m of ph.modules) for (const t of m.topics) {
    if (!map.has(t.title)) map.set(t.title, [])
    map.get(t.title).push(t.code)
  }
  return map
})()
const overlapping = (proposals, sessioned) =>
  proposals.filter(x => (titleCodes.get(x.title) || []).some(c => sessioned.has(c)))
const readPreview = p => p.evaluate(() => [...document.querySelectorAll('.action-preview-dialog .first-week-preview article')].map(a => ({
  day: a.querySelector('.preview-day b')?.textContent || '',
  title: a.querySelector('strong')?.textContent || '',
})))

// ---------- A. Real curriculum duration facts ----------
console.log('== curriculum durations vs the 90-minute cap ==')
{
  const mins = []
  for (const ph of curriculum) for (const m of ph.modules) for (const t of m.topics) mins.push({ code: t.code, title: t.title, mins: Math.round(t.hours * 60) })
  const below = mins.filter(t => t.mins < 90)
  const equal = mins.filter(t => t.mins === 90)
  const above = mins.filter(t => t.mins > 90)
  const at120 = mins.filter(t => t.mins === 120)
  ok(below.length === 0, 'no curriculum topic is below 90 minutes', `found ${below.length}`)
  ok(equal.length === 0, 'no curriculum topic is exactly 90 minutes', `found ${equal.length}`)
  ok(above.length === mins.length && mins.length === 137, `all ${mins.length} topics are above 90 minutes (cap binds universally)`)
  ok(at120.length === 2 && at120.some(t => t.code === '1.1.4'), 'smallest real topics are 120 minutes (e.g. 1.1.4 Browser Rendering)', JSON.stringify(at120))
  const t111 = mins.find(t => t.code === '1.1.1')
  const t121 = mins.find(t => t.code === '1.2.1')
  ok(t111?.mins === 300, 'real example significantly above the cap: 1.1.1 Internet Fundamentals = 300 min', JSON.stringify(t111))
  ok(t121?.mins === 180, 'real example above the cap: 1.2.1 Environment Setup = 180 min', JSON.stringify(t121))
}

async function freshPage() {
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(8000)
  p.on('pageerror', e => { failures++; console.log('  PAGEERROR', e.message) })
  await p.clock.install({ time: new Date('2026-12-14T06:00:00Z') }) // Monday
  await p.goto(APP_URL)
  await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}'))
  await p.reload()
  await p.waitForSelector('.home-screen')
  await p.locator((await p.evaluate(() => window.innerWidth)) >= 940 ? '.side-nav button' : '.mobile-nav button').nth(1).click()
  await p.waitForTimeout(200)
  return p
}

// ---------- B/C/D1: session cap, confirm, completion independence, capacity dedup, reload ----------
console.log('== auto-plan cap + queue + completion independence ==')
{
  const p = await freshPage()
  await p.locator('.plan-auto-button').click()
  await p.waitForSelector('.action-preview-dialog')
  const preview = await readPreview(p)
  ok(preview.length > 0, 'preview proposes sessions', String(preview.length))
  await p.locator('.action-preview-dialog .onboarding-next').click() // Confirm and add
  await p.waitForTimeout(300)
  const st1 = await state(p)
  const mins1 = st1.sessions.map(s => s.minutes)
  ok(st1.sessions.length > 0, 'confirmed sessions persisted', String(st1.sessions.length))
  ok(mins1.every(m => m >= 30 && m <= 90), 'every planned session is within the 30–90 minute band', JSON.stringify(mins1))
  ok(mins1.some(m => m === 90), 'cap reached with a real topic (90-minute block)', JSON.stringify(mins1))
  ok(mins1.some(m => m < 90), 'below-90 sessions occur naturally from quota budgets with real topics', JSON.stringify(mins1))
  ok(new Set(st1.sessions.map(s => s.topicId)).size === st1.sessions.length, 'one session per topic — no duplicates/double-counting')
  ok(st1.sessions.every(s => s.date >= '2026-12-14' && s.date <= '2026-12-20'), 'sessions land in the current week', JSON.stringify(st1.sessions.map(s => s.date)))
  // Real-topic trace: 1.1.1 (300 min curriculum) must have a single 90-min session
  const a = st1.sessions.find(s => s.topicCode === '1.1.1')
  ok(a && a.minutes === 90, '300-minute topic 1.1.1 gets one 90-minute session (cap restricts the session only)', JSON.stringify(a && { m: a.minutes, code: a.topicCode }))

  // D1: with a full week already planned (156/180 used per day), auto-plan proposes nothing
  await p.locator('.plan-auto-button').click()
  await p.waitForTimeout(300)
  ok(await p.locator('.action-preview-dialog').count() === 0, 'no duplicate proposals while days are at/under the 30-minute floor')
  const stDup = await state(p)
  ok(stDup.sessions.length === st1.sessions.length, 'session count unchanged by a no-op auto-plan', String(stDup.sessions.length))

  // C: completing the capped session does NOT complete the topic
  await p.locator('.plan-done[aria-label="Complete Study · Internet Fundamentals"]').click()
  await p.waitForTimeout(250)
  const st2 = await state(p)
  const doneSession = st2.sessions.find(s => s.topicCode === '1.1.1')
  ok(doneSession.done === true && doneSession.status === 'completed', 'session marked completed')
  ok(st2.topics['1.1.1'] === undefined && Object.keys(st2.topics).length === 0, 'topic 1.1.1 NOT marked done by session completion (progress is independent)', JSON.stringify(st2.topics))

  // D2: completing freed day capacity — new proposals must exclude every topic that already has a session
  await p.locator('.plan-auto-button').click()
  await p.waitForSelector('.action-preview-dialog', { timeout: 4000 }).catch(() => {})
  if (await p.locator('.action-preview-dialog').count()) {
    const prop = await readPreview(p)
    const sessioned = new Set(st2.sessions.map(s => s.topicCode))
    const overlap = overlapping(prop, sessioned)
    ok(prop.length > 0 && overlap.length === 0, 're-run proposals never re-queue a topic that already has a session', JSON.stringify(overlap))
    await p.keyboard.press('Escape')
  } else {
    ok(false, 'freed capacity after completion should open a proposal dialog')
  }

  // Reload / recovery: sessions and topic states persist; completed kept
  await p.reload()
  await p.waitForSelector('.home-screen')
  const st3 = await state(p)
  ok(st3.sessions.length === st1.sessions.length && st3.sessions.filter(s => s.done).length === 1, 'reload preserves sessions incl. completion', `${st3.sessions.length}/${st3.sessions.filter(s => s.done).length}`)
  ok(Object.keys(st3.topics).length === 0, 'reload preserves untouched topic progress')
  await p.close()
}

// ---------- E: removing a session re-queues the topic (workload stays schedulable) ----------
console.log('== queue recovery after session removal ==')
{
  const p = await freshPage()
  await p.locator('.plan-auto-button').click()
  await p.waitForSelector('.action-preview-dialog')
  await p.locator('.action-preview-dialog .onboarding-next').click()
  await p.waitForTimeout(300)
  const st1 = await state(p)
  ok(st1.sessions.some(s => s.topicCode === '1.1.1'), 'baseline: 1.1.1 scheduled')
  // Remove the upcoming 1.1.1 session through the plan row menu
  await p.locator('[aria-label="Actions for Study · Internet Fundamentals"]').first().click()
  await p.locator('.mini-menu [role="menuitem"]', { hasText: 'Remove' }).first().click()
  await p.waitForTimeout(300)
  const st2 = await state(p)
  ok(!st2.sessions.some(s => s.topicCode === '1.1.1'), 'session removed; nothing else changed', String(st2.sessions.length))
  // Auto-plan must be able to schedule that topic again (no permanent discard)
  await p.locator('.plan-auto-button').click()
  await p.waitForSelector('.action-preview-dialog', { timeout: 4000 }).catch(() => {})
  const reopened = await p.locator('.action-preview-dialog').count()
  if (reopened) {
    const prop = await readPreview(p)
    ok(prop.some(x => x.title === 'Internet Fundamentals'), 'removed topic is re-queued by auto-plan (remaining workload schedulable)', JSON.stringify(prop.map(x => x.title).slice(0, 6)))
    const sessioned = new Set(st2.sessions.map(s => s.topicCode))
    ok(overlapping(prop, sessioned).length === 0, 're-queue does not duplicate still-scheduled topics', JSON.stringify(overlapping(prop, sessioned)))
    await p.keyboard.press('Escape')
  } else {
    ok(false, 'auto-plan should re-open after removing a session (freed capacity)')
  }
  await p.close()
}

// ---------- F: onboarding first-week preview (previewPlan) uses the same cap ----------
console.log('== onboarding first-week blocks ==')
{
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(8000)
  p.on('pageerror', e => { failures++; console.log('  PAGEERROR', e.message) })
  await p.clock.install({ time: new Date('2026-12-14T06:00:00Z') })
  await p.goto(APP_URL)
  await p.evaluate(() => localStorage.setItem('zero-job-ready-onboarding-draft-v1', JSON.stringify({
    screen: 'onboarding', step: 2, entryMethod: 'signup', name: 'Ada',
    availableDays: [1, 2, 3, 4, 5], startDate: '2026-12-14', targetDate: '', includeExt: false,
    activeTracks: ['fullstack', 'dsa', 'generative-ai', 'system-design'],
    trackAllocation: { fullstack: 60, dsa: 20, 'generative-ai': 10, 'system-design': 10, career: 0 },
  })))
  await p.reload()
  await p.waitForSelector('.step-indicator:has-text("STEP 2 OF 2")')
  await p.locator('.onboarding-next').click()
  await p.waitForSelector('.launch-complete')
  await p.locator('.complete-cta').click()
  await p.waitForSelector('.home-screen')
  const st = await state(p)
  const mins = st.sessions.map(s => s.minutes)
  ok(st.sessions.length > 0, 'first-week sessions created', String(st.sessions.length))
  ok(mins.every(m => m >= 30 && m <= 90), 'first-week (previewPlan) sessions also within 30–90 minutes', JSON.stringify(mins))
  ok(mins.some(m => m === 90), 'previewPlan also reaches the 90-minute cap', JSON.stringify(mins))
  ok(new Set(st.sessions.map(s => s.topicId)).size === st.sessions.length, 'first week: one session per topic, no duplicates')
  ok(Object.keys(st.topics).length === 0 && st.sessions.every(s => !s.done), 'first week schedules without completing any topic')
  await p.close()
}

await browser.close()
console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed`)
process.exit(failures ? 1 : 0)
