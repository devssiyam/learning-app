import { chromium } from 'playwright'
import fs from 'node:fs'

// PR #19 estimate verification: the displayed Estimated completion must match the
// scheduler's eligible workload (active tracks + extension scope, topic hours at the
// existing 180-minute daily capacity over the selected study days), stay distinct
// from the target date, and the programme duration row must stay config-derived.
// Expected values are computed independently here from src/content/curriculum.json using the
// documented eligibility rule — not copied from the app.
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

// Independent mirror of the scheduler rule (App.autoPlanWeek / allTopics filters):
// phase track active AND extension scope matches; duration = topic.hours * 60.
const trackForPhase = p =>
  p.trackId ||
  (p.track === 'side'
    ? (p.name.toLowerCase().includes('system design') ? 'system-design'
      : p.name.toLowerCase().includes('generative ai') ? 'generative-ai' : 'career')
    : p.track === 'parallel'
      ? (p.name.toLowerCase().includes('dsa') ? 'dsa' : 'career')
      : 'fullstack')
const DAILY = 180
function expected({ activeTracks, includeExt, availableDays, startDate }) {
  const active = new Set(activeTracks)
  let minutes = 0
  const tracksTouched = new Set()
  for (const p of curriculum) {
    if (!includeExt && p.extension) continue
    const track = trackForPhase(p)
    if (!active.has(track)) continue
    tracksTouched.add(track)
    for (const m of p.modules) for (const t of m.topics) minutes += (t.hours || 0) * 60
  }
  const weeks = minutes / (DAILY * availableDays.length)
  const end = new Date(`${startDate}T12:00:00`)
  end.setDate(end.getDate() + Math.ceil(weeks) * 7)
  const iso = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`
  const formatted = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(end)
  return { minutes, weeks, iso, formatted, tracksTouched: [...tracksTouched] }
}
// Config-derived programme duration (what the programme row must display)
const coreWeeks = Math.max(...curriculum.filter(p => !p.extension).map(p => p.weeks[1]))
const totalWeeks = Math.max(...curriculum.map(p => p.weeks[1]))
// Proof material: career track content the scheduler excludes when inactive
const careerMinutes = curriculum
  .filter(p => trackForPhase(p) === 'career')
  .flatMap(p => p.modules.flatMap(m => m.topics))
  .reduce((a, t) => a + (t.hours || 0) * 60, 0)
const careerCoreMinutes = curriculum
  .filter(p => trackForPhase(p) === 'career' && !p.extension)
  .flatMap(p => p.modules.flatMap(m => m.topics))
  .reduce((a, t) => a + (t.hours || 0) * 60, 0)

const BASE_DRAFT = {
  screen: 'onboarding', step: 2, entryMethod: 'signup', name: 'Ada',
  availableDays: [1, 2, 3, 4, 5], startDate: '2026-01-05', targetDate: '', includeExt: false,
  activeTracks: ['fullstack', 'dsa', 'generative-ai', 'system-design'],
  trackAllocation: { fullstack: 60, dsa: 20, 'generative-ai': 10, 'system-design': 10, career: 0 },
}
async function readEstimate(patch) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(8000)
  await p.goto(APP_URL)
  await p.evaluate(d => localStorage.setItem('zero-job-ready-onboarding-draft-v1', d), JSON.stringify({ ...BASE_DRAFT, ...patch }))
  await p.reload()
  await p.waitForSelector('.launch-setup')  // PR27: seeded legacy draft (screen:'onboarding') resumes on the combined setup screen
  const out = await p.evaluate(() => ({
    estimate: document.querySelector('.estimate-value')?.textContent?.trim() || '',
    programme: document.querySelector('.programme-row')?.textContent?.replace(/\s+/g, ' ').trim() || '',
    start: document.querySelector('#onboardStart')?.value || '',
    target: document.querySelector('#onboardTarget')?.value || '',
    days: [...document.querySelectorAll('.onboard-days button')].filter(b => b.getAttribute('aria-pressed') === 'true').length,
    hoursInput: !!document.querySelector('input[type=number]') || /hours per day|daily study hours/i.test(document.body.innerText),
  }))
  await p.close()
  return out
}

console.log('== eligibility sanity (independent expectations) ==')
{
  ok(careerMinutes > 0 && careerCoreMinutes > 0, 'career-track content exists and would change the total if wrongly counted', `core=${careerCoreMinutes} ext=${careerMinutes}`)
  const def = expected(BASE_DRAFT)
  const withCareer = expected({ ...BASE_DRAFT, activeTracks: [...BASE_DRAFT.activeTracks, 'career'] })
  const fullstackOnly = expected({ ...BASE_DRAFT, activeTracks: ['fullstack'] })
  ok(withCareer.minutes === def.minutes + careerCoreMinutes, 'expected() applies the career exclusion arithmetically (core scope)', `${withCareer.minutes} = ${def.minutes} + ${careerCoreMinutes}`)
  ok(def.minutes > fullstackOnly.minutes, 'expected() counts side tracks (eligible content not omitted)', `${def.minutes} > ${fullstackOnly.minutes}`)
  ok(def.tracksTouched.length === 4 && withCareer.tracksTouched.length === 5, 'expected() track sets', JSON.stringify({ def: def.tracksTouched, all: withCareer.tracksTouched }))
}

console.log('== displayed estimate vs scheduler eligibility ==')
{
  // 1. Default active tracks, core scope, 5 days
  const c1 = await readEstimate({})
  const e1 = expected(BASE_DRAFT)
  ok(c1.estimate === e1.formatted, 'default: displayed == independent expectation (active 4 tracks, core)', `${c1.estimate} vs ${e1.formatted}`)
  ok(c1.estimate !== expected({ ...BASE_DRAFT, activeTracks: [...BASE_DRAFT.activeTracks, 'career'] }).formatted, 'default: career content excluded from the estimate')
  ok(c1.programme.includes('39 weeks') && coreWeeks === 39, 'programme row duration comes from curriculum config (core weeks)', `${c1.programme} / config=${coreWeeks}`)
  ok(c1.days === 5 && c1.hoursInput === false, 'default five study days, no daily-hours input')

  // 2. Career track enabled
  const c2 = await readEstimate({ activeTracks: [...BASE_DRAFT.activeTracks, 'career'] })
  const e2 = expected({ ...BASE_DRAFT, activeTracks: [...BASE_DRAFT.activeTracks, 'career'] })
  ok(c2.estimate === e2.formatted, 'career enabled: displayed == expectation (excluded content now counted)', `${c2.estimate} vs ${e2.formatted}`)
  ok(c2.estimate !== c1.estimate, 'career enable changes the estimate', `${c1.estimate} -> ${c2.estimate}`)

  // 3. Side track disabled (dsa off)
  const noDsa = ['fullstack', 'generative-ai', 'system-design']
  const c3 = await readEstimate({ activeTracks: noDsa })
  const e3 = expected({ ...BASE_DRAFT, activeTracks: noDsa })
  ok(c3.estimate === e3.formatted, 'dsa disabled: displayed == expectation', `${c3.estimate} vs ${e3.formatted}`)
  ok(new Date(c3.estimate) < new Date(c1.estimate), 'disabling a track moves the estimate earlier', `${c3.estimate} < ${c1.estimate}`)

  // 4. Fullstack only (eligible side content must be included in the default case)
  const c4 = await readEstimate({ activeTracks: ['fullstack'] })
  const e4 = expected({ ...BASE_DRAFT, activeTracks: ['fullstack'] })
  ok(c4.estimate === e4.formatted, 'fullstack only: displayed == expectation', `${c4.estimate} vs ${e4.formatted}`)
  ok(new Date(c4.estimate) < new Date(c1.estimate), 'side tracks are part of the default estimate (not omitted)', `${c4.estimate} < ${c1.estimate}`)

  // 5. Extensions enabled / disabled
  const c5 = await readEstimate({ includeExt: true })
  const e5 = expected({ ...BASE_DRAFT, includeExt: true })
  ok(c5.estimate === e5.formatted, 'extensions on: displayed == expectation', `${c5.estimate} vs ${e5.formatted}`)
  ok(c5.programme.includes('52 weeks') && totalWeeks === 52, 'programme row switches to config total (52 weeks)', `${c5.programme} / config=${totalWeeks}`)
  ok(new Date(c5.estimate) > new Date(c1.estimate), 'extensions extend the estimate', `${c5.estimate} > ${c1.estimate}`)
  const activeExtMinutes = curriculum
    .filter(p => p.extension && BASE_DRAFT.activeTracks.includes(trackForPhase(p)))
    .flatMap(p => p.modules.flatMap(m => m.topics))
    .reduce((a, t) => a + (t.hours || 0) * 60, 0)
  ok(e5.minutes === e1.minutes + activeExtMinutes && activeExtMinutes > 0, 'extension minutes = active-track extension content only', `${e5.minutes} = ${e1.minutes} + ${activeExtMinutes}`)

  // 6. Different study-day selections
  const threeDays = [1, 3, 5]
  const c6 = await readEstimate({ availableDays: threeDays })
  const e6 = expected({ ...BASE_DRAFT, availableDays: threeDays })
  ok(c6.estimate === e6.formatted && c6.days === 3, 'three study days: displayed == expectation', `${c6.estimate} vs ${e6.formatted}`)
  ok(new Date(c6.estimate) > new Date(c1.estimate), 'fewer days moves the estimate later', `${c6.estimate} > ${c1.estimate}`)
  const weekend = [0, 6]
  const c7 = await readEstimate({ availableDays: weekend })
  const e7 = expected({ ...BASE_DRAFT, availableDays: weekend })
  ok(c7.estimate === e7.formatted, 'two study days: displayed == expectation', `${c7.estimate} vs ${e7.formatted}`)

  // 7. Different start date
  const c8 = await readEstimate({ startDate: '2027-03-01' })
  const e8 = expected({ ...BASE_DRAFT, startDate: '2027-03-01' })
  ok(c8.estimate === e8.formatted && c8.start === '2027-03-01', 'start date shift: displayed == expectation', `${c8.estimate} vs ${e8.formatted}`)
  ok(new Date(c8.estimate) > new Date(c1.estimate), 'later start moves the estimate later')

  // 8. Target date set vs unset — never replaces the estimate
  const c9 = await readEstimate({ targetDate: '2030-06-01' })
  ok(c9.estimate === c1.estimate, 'target date does not change the estimated completion', `${c9.estimate} vs ${c1.estimate}`)
  ok(c9.target === '2030-06-01', 'target date still displayed in its own control', c9.target)
  ok(c9.programme === c1.programme, 'target date does not change programme duration')
}

await browser.close()
console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed`)
process.exit(failures ? 1 : 0)
