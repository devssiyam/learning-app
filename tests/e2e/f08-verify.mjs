// F08 regression suite: Home "minutes studied" vs Progress "focus time".
// Investigation verdict: NOT a calculation defect. The two charts cover the
// same Mon-Sun week but intentionally measure different things, as every
// label states: Home = completed sessions at (actualMinutes ?? planned
// minutes); Progress Weekly Insights = recorded actualMinutes only (written
// solely by the Focus Timer). This suite locks both formulas (recomputed
// from persisted state), their distinction on identical data, the week
// boundary, and the empty states — so the difference stays intentional and
// neither formula drifts accidentally.
// PR #42 correction: explicit actualMinutes: 0 is a valid recorded zero and
// must NOT fall back to planned minutes on Home (nullish ?? semantics,
// matching migrateSession which preserves 0 but maps missing -> undefined).
// Scenario D locks this; it fails against the previous truthy (||) fallback.
// Dates are computed in Asia/Dhaka (the app's todayISO timezone) and browser
// contexts pin timezoneId, so the week is deterministic on any machine TZ.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const URL_ = process.env.APP_URL || 'http://localhost:4173'
const STORE = 'zero-job-ready-react-v1'
// Asia/Dhaka-deterministic dates (mirror app todayISO; UTC date arithmetic
// keeps the Mon-Sun week identical regardless of the host machine timezone).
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
const week = [0, 1, 2, 3, 4, 5, 6].map(day)

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
let passed = 0
const ok = (cond, msg) => { assert.ok(cond, msg); passed++; console.log('ok -', msg) }

async function newPage(w, h) {
  const context = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Asia/Dhaka' })
  const page = await context.newPage()
  page.setDefaultTimeout(30000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.trackErrors = () => errors
  return { context, page }
}
async function seed(page, sessions) {
  await page.goto(URL_)
  await page.waitForSelector('.launch-welcome, .home-screen')
  await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [STORE, {
    onboardingComplete: true, theme: 'dark',
    profile: { name: 'Tester', dailyMinutes: 180, availableDays: [0, 1, 2, 3, 4, 5, 6], restDays: [], startDate: day(-30) },
    topics: {}, subs: {}, reviewNeeded: {}, confidence: {}, subtopicProgress: {}, sessions, notes: [], resources: [],
  }])
  await page.reload(); await page.waitForSelector('.home-screen'); await page.waitForTimeout(400)
}
const S = (id, date, o) => ({ id, title: id, date, createdAt: Date.now(), ...o })

// Oracles recomputed from persisted state (mirror the app formulas exactly).
function formulas(state) {
  const statusOf = (s) => (s.done || s.status === 'completed') ? 'completed' : s.status === 'inProgress' ? 'inProgress' : 'other'
  return {
    home: week.map(d => state.sessions.filter(s => s.date === d && statusOf(s) === 'completed').reduce((n, s) => n + (s.actualMinutes ?? s.minutes), 0)),
    focus: week.map(d => state.sessions.reduce((n, s) => n + (s.date === d ? (s.actualMinutes || 0) : 0), 0)),
  }
}
const parseFmtDuration = (txt) => {
  if (/no focus time/.test(txt)) return 0
  const h = /(\d+)h/.exec(txt), m = /(\d+)m/.exec(txt)
  return (h ? Number(h[1]) * 60 : 0) + (m ? Number(m[1]) : 0)
}
async function readHome(page) {
  return page.evaluate(() => ({
    group: document.querySelector('.week-chart')?.getAttribute('aria-label') || null,
    days: [...document.querySelectorAll('.week-chart .week-day')].map(e => {
      const lbl = e.getAttribute('aria-label') || ''
      return { lbl, mins: Number(/(\d+) minutes studied/.exec(lbl)?.[1] ?? NaN) }
    }),
  }))
}
async function readProgress(page) {
  await page.goto(URL_ + '#/progress'); await page.waitForSelector('.weekly-insights'); await page.waitForTimeout(400)
  return page.evaluate(() => ({
    group: document.querySelector('.focus-chart')?.getAttribute('aria-label') || null,
    empty: document.querySelector('.focus-chart-empty')?.textContent?.trim() || null,
    bars: [...document.querySelectorAll('.focus-chart-bar')].map(b => b.getAttribute('aria-label') || ''),
  }))
}
async function persisted(page) {
  return page.evaluate((k) => JSON.parse(localStorage.getItem(k)), STORE)
}

// ---------- Scenario A: mixed week — both formulas + the F08 distinction ----------
console.log('== F08 mixed week: home studied-minutes vs progress focus-time ==')
{
  const { context, page } = await newPage(390, 844)
  const sessions = [
    S('s1-mon-planner', day(0), { minutes: 60, done: true, status: 'completed' }),                    // completed, planned only
    S('s2-tue-focus', day(1), { minutes: 25, actualMinutes: 25, done: true, status: 'completed' }),  // Focus Timer record
    S('s3-wed-actual40', day(2), { minutes: 60, actualMinutes: 40, done: true, status: 'completed' }), // recorded actual < planned
    S('s4-thu-upcoming', day(3), { minutes: 30, done: false, status: 'upcoming' }),                  // not studied
    S('s5-fri-inprogress', day(4), { minutes: 45, actualMinutes: 15, done: false, status: 'inProgress' }),
    S('s6-prevsun', day(-1), { minutes: 90, done: true, status: 'completed' }),                      // last week: boundary
  ]
  await seed(page, sessions)
  const exp = formulas(await persisted(page))
  // Explicit expectations for this exact seed (guards the oracle itself):
  assert.deepEqual(exp.home, [60, 25, 40, 0, 0, 0, 0])
  assert.deepEqual(exp.focus, [0, 25, 40, 0, 15, 0, 0])

  const home = await readHome(page)
  ok(home.group === 'Study minutes this week', `390px F08: Home chart labelled as study minutes ("${home.group}")`)
  ok(home.days.length === 7 && home.days.every((d, i) => d.lbl.startsWith(longDay(week[i]))), '390px F08: Home has all 7 Mon-Sun days in order')
  ok(JSON.stringify(home.days.map(d => d.mins)) === JSON.stringify(exp.home), `390px F08: Home minutes == completed(actual ?? planned) formula (${home.days.map(d => d.mins).join(',')})`)
  ok(home.days[0].mins === 60, '390px F08: completed planner session counts its planned 60 studied minutes on Home')

  const prog = await readProgress(page)
  ok(prog.group === 'Focus time this week by day', `390px F08: Progress chart labelled as focus time ("${prog.group}")`)
  const progMins = prog.bars.map(parseFmtDuration)
  ok(JSON.stringify(progMins) === JSON.stringify(exp.focus), `390px F08: Progress minutes == recorded-actualMinutes formula (${progMins.join(',')})`)
  ok(/no focus time/.test(prog.bars[0]), '390px F08: same completed planner session contributes NO focus time on Progress (intentional distinction)')
  ok(progMins[4] === 15, '390px F08: in-progress recorded focus counts toward Progress focus time (but not Home studied)')
  ok(!prog.bars.join(' ').includes('90') && !home.days.map(d => d.lbl).join(' ').includes('90 minutes'), '390px F08: last-week session excluded from both charts (week boundary)')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- Scenario B: planner-only study — the exact auditor scenario ----------
console.log('== F08 planner-only week: studied time without focus activity ==')
{
  const { context, page } = await newPage(1280, 900)
  await seed(page, [
    S('p1', day(0), { minutes: 60, done: true, status: 'completed' }),
    S('p2', day(1), { minutes: 45, done: true, status: 'completed' }),
  ])
  const exp = formulas(await persisted(page))
  assert.deepEqual(exp.home, [60, 45, 0, 0, 0, 0, 0])
  assert.deepEqual(exp.focus, [0, 0, 0, 0, 0, 0, 0])
  const home = await readHome(page)
  ok(JSON.stringify(home.days.map(d => d.mins)) === JSON.stringify(exp.home), `1280px F08: Home shows studied minutes for planner-only week (${home.days.map(d => d.mins).join(',')})`)
  const prog = await readProgress(page)
  ok(prog.bars.length === 0 && /No focus activity this week/.test(prog.empty || ''), `1280px F08: Progress shows its focus-time empty state (different metric, honestly labelled; got "${prog.empty}")`)
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- Scenario C: no sessions at all ----------
console.log('== F08 zero state ==')
{
  const { context, page } = await newPage(390, 844)
  await seed(page, [])
  const home = await readHome(page)
  ok(home.days.length === 7 && home.days.every(d => d.mins === 0), '390px F08: Home shows 0 studied minutes on every day with no sessions')
  const prog = await readProgress(page)
  ok(prog.bars.length === 0 && /No focus activity this week/.test(prog.empty || ''), '390px F08: Progress shows focus empty state with no sessions')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}


// ---------- Scenario D: explicit actualMinutes: 0 vs missing (PR #42) ----------
console.log('== F08 explicit-zero handling ==')
{
  const { context, page } = await newPage(390, 844)
  await seed(page, [
    S('z1-mon-explicit0', day(0), { minutes: 60, actualMinutes: 0, done: true, status: 'completed' }), // recorded zero
    S('z2-tue-missing', day(1), { minutes: 60, done: true, status: 'completed' }),                     // no recorded actual
    S('z3-wed-actual40', day(2), { minutes: 60, actualMinutes: 40, done: true, status: 'completed' }), // positive actual
  ])
  const exp = formulas(await persisted(page))
  assert.deepEqual(exp.home, [0, 60, 40, 0, 0, 0, 0])
  assert.deepEqual(exp.focus, [0, 0, 40, 0, 0, 0, 0])
  const home = await readHome(page)
  ok(JSON.stringify(home.days.map(d => d.mins)) === JSON.stringify(exp.home), `390px F08: Home minutes == nullish-fallback formula (${home.days.map(d => d.mins).join(',')})`)
  ok(home.days[0].mins === 0, '390px F08: explicit actualMinutes 0 contributes 0 studied minutes (no planned fallback)')
  ok(home.days[1].mins === 60, '390px F08: missing actualMinutes falls back to planned 60')
  ok(home.days[2].mins === 40, '390px F08: positive actualMinutes (40) wins over planned (60)')
  const prog = await readProgress(page)
  const progMins = prog.bars.map(parseFmtDuration)
  ok(JSON.stringify(progMins) === JSON.stringify(exp.focus), `390px F08: Progress remains recorded-focus-only (${progMins.join(',')})`)
  ok(/no focus time/.test(prog.bars[0]) && /no focus time/.test(prog.bars[1]), '390px F08: neither explicit-0 nor missing actual counts as focus time')
  ok(/40m/.test(prog.bars[2]), '390px F08: positive actual still counts as focus time on Progress')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

console.log(`\nf08-verify: ${passed} checks passed`)
await browser.close()
