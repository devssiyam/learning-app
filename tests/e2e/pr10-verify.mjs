import { chromium } from 'playwright'

// PR #10 targeted verification: Progress screen structure, chart aggregation,
// forecast states, activity rows, track hierarchy, responsive sweep.
const URL = process.env.APP_URL || 'http://localhost:4173'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
let checks = 0
let failures = 0
const pageErrors = []
const ok = (cond, label, extra = '') => {
  checks++
  if (cond) console.log('  PASS', label)
  else { failures++; console.log('  FAIL', label, extra) }
}

const PINNED = new Date('2026-12-16T06:00:00Z') // Wednesday — deterministic week (Mon Dec 14 – Sun Dec 20)
const H2S = ['Overview', 'Recent Activity', 'Finish Forecast', 'Weekly Insights', 'Track Progress', 'Curriculum Progress']

async function newPage(width, height, { clock = false } = {}) {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(8000)
  p.on('pageerror', (e) => pageErrors.push(String(e)))
  p.on('console', (m) => { if (m.type() === 'error') pageErrors.push('console: ' + m.text()) })
  if (clock) await p.clock.install({ time: PINNED })
  await p.goto(URL)
  await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await p.reload(); await p.waitForSelector('.home-screen')
  return p
}
const nav = (p, i) =>
  p.locator(p.viewportSize().width >= 940 ? '.side-nav button' : '.mobile-nav button').nth(4).click()
const setTheme = async (p, t) => {
  await p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), t)
  await p.waitForTimeout(80)
}
const noHScroll = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)

// Write sessions into the persisted state (Focus Timer record shape: actualMinutes).
async function seed(p, build) {
  await p.evaluate((buildSrc) => {
    const KEY = 'zero-job-ready-react-v1'
    const state = JSON.parse(localStorage.getItem(KEY))
    // eslint-disable-next-line no-new-func
    const fn = new Function('state', 'now', buildSrc)
    fn(state, Date.now())
    localStorage.setItem(KEY, JSON.stringify(state))
  }, build)
  await p.reload()
}
const weekSeeds = `
  const today = new Date()
  const monday = new Date(today); monday.setDate(today.getDate() - ((today.getDay() + 6) % 7))
  const iso = d => d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0')
  const daysPassed = Math.floor((today - monday) / 86400000)
  const week = [[0,45],[1,100],[2,25]].filter(([o]) => o <= daysPassed).map(([o,m]) => {
    const d = new Date(monday); d.setDate(monday.getDate()+o)
    return { id:'qa-w'+o, title:'Focus session', date:iso(d), minutes:25, actualMinutes:m, done:true, custom:true, createdAt: now - 900000 + o }
  })
  // A record from LAST week must not leak into the current-week chart.
  const lastSun = new Date(monday); lastSun.setDate(monday.getDate()-1)
  const leak = { id:'qa-leak', title:'Focus session', date:iso(lastSun), minutes:25, actualMinutes:999, done:true, custom:true, createdAt: now - 950000 }
  state.sessions = [...state.sessions.filter(s => !String(s.id).startsWith('qa-')), ...week, leak]
`

async function assertStructure(p, label) {
  const h2s = await p.locator('.analytics h2').allTextContents()
  ok(JSON.stringify(h2s) === JSON.stringify(H2S), `${label} exact section order`, JSON.stringify(h2s))
  const absent = await p.evaluate(() => ({
    nextReview: !!document.querySelector('.review-card, .review-filter-link'),
    reviewHeading: [...document.querySelectorAll('h2')].some(h => h.textContent === 'Next review'),
    pace: document.body.innerText.includes('Study pace'),
    recovery: document.body.innerText.includes('Recovery suggestion'),
    facts: !!document.querySelector('.progress-facts'),
    phaseName: document.body.innerText.includes('Phase-by-phase'),
    insightGrid: !!document.querySelector('.insight-grid'),
    oldCopy: document.body.innerText.includes('Not enough data') || document.body.innerText.includes('Estimate based on') || document.body.innerText.includes('Requires 5 days'),
  }))
  ok(!absent.nextReview && !absent.reviewHeading, `${label} Next review removed`)
  ok(!absent.pace && !absent.recovery && !absent.facts, `${label} pace/recovery/facts removed`, JSON.stringify(absent))
  ok(!absent.phaseName && !absent.insightGrid && !absent.oldCopy, `${label} old headings/copy removed`, JSON.stringify(absent))
}

async function assertOverview(p, label) {
  const m = await p.evaluate(() => {
    const cards = [...document.querySelectorAll('.progress-signals .progress-signal')]
    const meter = document.querySelector('.progress-signals [role=progressbar]')
    const pct = cards[0]?.querySelector('strong')?.textContent
    return {
      cards: cards.length,
      labels: cards.map(c => c.querySelector('span')?.textContent),
      pct,
      meterNow: meter?.getAttribute('aria-valuenow'),
      topicSub: (cards[0]?.querySelector('.signal-count')?.innerText || '').replace(/\s+/g, ' ').trim(),
      howItWorks: !![...document.querySelectorAll('.progress-heading button')].find(b => b.textContent.includes('How it works')),
    }
  })
  // PR #16: the standalone Active Tracks card was removed; the Topic
  // Completed card keeps its percentage with the count + label to the right.
  ok(m.cards === 1 && m.labels[0] === 'Topics completed', `${label} overview = single Topic Completed metric`, JSON.stringify(m))
  ok(/^\d+%$/.test(m.pct || '') && m.meterNow === (m.pct || '').replace('%', ''), `${label} topics % consistent with meter`, JSON.stringify(m))
  ok(/\d+ of \d+ active-track topics/.test(m.topicSub || ''), `${label} topics denominator kept`, String(m.topicSub))
  ok(m.howItWorks, `${label} How it works present`)
  // popover functional
  await p.locator('.progress-heading button').click()
  await p.waitForSelector('.popover-card')
  ok((await p.locator('.popover-card').innerText()).includes('How progress is counted'), `${label} How it works opens`)
  await p.keyboard.press('Escape')
}

async function assertForecastPending(p, label) {
  const f = await p.evaluate(() => {
    const el = document.querySelector('.finish-forecast')
    return { text: el?.innerText || '', strong: el?.querySelector('strong')?.textContent || '' }
  })
  ok(f.strong === 'Pending', `${label} forecast = Pending`, JSON.stringify(f))
  ok(!/Requires 5 days|Not enough data|Estimate based/.test(f.text), `${label} no forecast explanation text`)
}

async function assertChart(p, label) {
  const c = await p.evaluate(() => {
    const bars = [...document.querySelectorAll('.focus-chart-bar')]
    const labels = [...document.querySelectorAll('.focus-chart-labels span')]
    const scale = [...document.querySelectorAll('.focus-chart-scale span')].map(s => s.textContent)
    const todayIdx = (new Date().getDay() + 6) % 7
    return {
      n: bars.length,
      aria: bars.map(b => b.getAttribute('aria-label')),
      heights: bars.map(b => Math.round(b.getBoundingClientRect().height * 10) / 10),
      todayIdx,
      todayAccent: bars[todayIdx]?.classList.contains('is-today'),
      zeroCount: bars.filter(b => b.classList.contains('is-zero')).length,
      labels: labels.map(s => s.textContent),
      labelsToday: labels[todayIdx]?.classList.contains('is-today'),
      scale,
      groupLabel: document.querySelector('.focus-chart')?.getAttribute('aria-label'),
      plotH: Math.round(document.querySelector('.focus-chart-plot')?.getBoundingClientRect().height || 0),
    }
  })
  ok(c.n === 7, `${label} seven bars`, String(c.n))
  ok(c.plotH >= 140, `${label} plot has valid height`, String(c.plotH))
  ok(c.aria[0]?.includes('45m') && c.aria[1]?.includes('1h 40m') && c.aria[2]?.includes('25m'), `${label} actual compact h/m durations in labels`, JSON.stringify(c.aria))
  ok(c.aria.every(a => !a.includes('999')), `${label} last-week record excluded from week`)
  ok(c.todayIdx >= 0 && c.todayAccent && c.labelsToday, `${label} today accent`, JSON.stringify({ t: c.todayIdx, a: c.todayAccent }))
  ok(c.scale[0] === '2h' && c.scale[2] === '0', `${label} clean scale ticks`, JSON.stringify(c.scale))
  const r = c.heights[1] / c.heights[0]
  ok(Math.abs(r - 100 / 45) < 0.15, `${label} bar heights proportional (100/45)`, `${r.toFixed(2)} vs ${(100 / 45).toFixed(2)} heights=${JSON.stringify(c.heights)}`)
  const mon = new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(new Date(2026, 11, 14))
  ok(c.labels[0] === mon && c.labels.length === 7, `${label} Monday-first weekday labels`, JSON.stringify(c.labels))
  ok(c.zeroCount >= 1, `${label} zero days present (genuine zeros)`, String(c.zeroCount))
  ok(c.groupLabel === 'Focus time this week by day', `${label} group aria-label`)
  // tooltip on hover
  await p.locator('.focus-chart-bar').first().hover()
  await p.waitForSelector('.focus-chart-tip')
  const tip = await p.locator('.focus-chart-tip').innerText()
  ok(/45m/.test(tip) && /Mon/.test(tip), `${label} hover tooltip = day + duration`, tip)
  // tooltip on keyboard focus
  await p.mouse.move(0, 0)
  await p.waitForTimeout(120)
  ok((await p.locator('.focus-chart-tip').count()) === 0, `${label} tooltip hides on leave`)
  await p.locator('.focus-chart-bar').nth(2).focus()
  await p.waitForSelector('.focus-chart-tip')
  ok((await p.locator('.focus-chart-tip').innerText()).includes('25m'), `${label} focus shows tooltip (keyboard)`)
}

async function assertChartEmpty(p, label) {
  const e = await p.evaluate(() => ({
    empty: !!document.querySelector('.focus-chart-empty'),
    bars: document.querySelectorAll('.focus-chart-bar').length,
    text: document.querySelector('.focus-chart-empty')?.textContent || '',
  }))
  ok(e.empty && e.bars === 0, `${label} chart empty state`, JSON.stringify(e))
  ok(/No focus activity this week/.test(e.text), `${label} empty copy minimal`)
}

async function assertActivity(p, label, { seeded }) {
  const a = await p.evaluate(() => {
    const rows = [...document.querySelectorAll('.recent-activity-section .session-row')]
    return {
      n: rows.length,
      titles: rows.map(r => r.querySelector('.session-copy b')?.textContent),
      metas: rows.map(r => r.querySelector('.session-copy span')?.textContent),
      menus: rows.filter(r => r.querySelector('[aria-label^="More actions"]')).length,
      switches: rows.filter(r => r.querySelector('[role=switch]')).length,
      empty: document.querySelector('.recent-activity-section .empty-inline')?.textContent || null,
      badge: document.querySelectorAll('.recent-activity-section .session-minutes').length,
    }
  })
  if (seeded) {
    ok(a.n === 5, `${label} up to 5 rows`, String(a.n))
    ok(a.titles[0] === 'Activity A', `${label} reverse-chronological first row`, JSON.stringify(a.titles))
    ok(a.metas[0]?.includes('Dec 16'), `${label} newest date first`, String(a.metas[0]))
    ok(a.metas.every(m => !m.includes('09:00')), `${label} no fabricated start times`, JSON.stringify(a.metas))
    // PR #16: the ON/OFF switch was removed from Recent Activity rows; the
    // three-dot menu remains on every row.
    ok(a.menus === 5 && a.switches === 0, `${label} rows keep menu, no ON/OFF control`, JSON.stringify({ m: a.menus, s: a.switches }))
    ok(a.badge === 0, `${label} no repeated duration badge`)
  } else {
    ok(a.n === 0 && /completed sessions will show up/.test(a.empty || ''), `${label} minimal empty state`, JSON.stringify(a))
  }
}

async function assertTracks(p, label) {
  const t = await p.evaluate(() => {
    const groups = [...document.querySelectorAll('.track-group')]
    const cards = [...document.querySelectorAll('.track-card')]
    return {
      labels: groups.map(g => g.querySelector('.track-group-label')?.textContent),
      mainCount: document.querySelectorAll('.track-card-main').length,
      sideCount: document.querySelectorAll('.track-card-side').length,
      mainName: document.querySelector('.track-card-main .track-card-top b')?.textContent,
      rows: cards.map(c => ({
        name: c.querySelector('.track-card-top b')?.textContent,
        pct: c.querySelector('.track-card-top strong')?.textContent,
        meter: c.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow'),
        meta: c.querySelector('.track-card-bottom small')?.textContent,
        cont: !!c.querySelector('.track-continue'),
      })),
      groupTags: cards.filter(c => c.querySelector('.track-type-tag')).length,
    }
  })
  ok(JSON.stringify(t.labels) === JSON.stringify(['Main Track', 'Side Tracks']), `${label} two levels`, JSON.stringify(t.labels))
  ok(t.mainCount === 1 && t.sideCount === 4, `${label} main + side counts`, JSON.stringify(t))
  ok(t.mainName === 'Full-Stack Development', `${label} main track primary`, String(t.mainName))
  ok(t.rows.every(r => /^\d+%$/.test(r.pct) && r.meter === r.pct.replace('%', '')), `${label} pct consistent with bar`, JSON.stringify(t.rows))
  ok(t.rows.every(r => /\d+\/\d+ topics · (Active|Paused|Not selected)/.test(r.meta)), `${label} status + denominators`, JSON.stringify(t.rows.map(r => r.meta)))
  ok(t.rows.every(r => r.cont), `${label} Continue preserved on all cards`)
  ok(t.groupTags === 0, `${label} no repeated type tags`)
}

async function assertCurriculum(p, label) {
  const c = await p.evaluate(() => ({
    pill: document.querySelector('.phase-progress-section .quiet-pill')?.textContent || '',
    rows: document.querySelectorAll('.phase-progress-row').length,
    first: document.querySelector('.phase-progress-row')?.innerText.replace(/\n/g, ' | ') || '',
    meters: document.querySelectorAll('.phase-progress-row .phase-meter').length,
    counts: [...document.querySelectorAll('.phase-progress-row .phase-meter-wrap>span')].map(s => s.textContent),
  }))
  // PR #16: the "X phases · Y hours" heading summary was removed.
  ok(c.pill === '', `${label} curriculum heading summary removed`, c.pill)
  ok(c.rows >= 4 && c.meters === c.rows, `${label} phase rows + meters`, JSON.stringify(c))
  ok(c.counts.every(x => /^\d+\/\d+$/.test(x)), `${label} done/total counts`, JSON.stringify(c.counts))
  ok(/Weeks \d+–\d+ · (?:\d+h(?: \d+m)?|\d+m)/.test(c.first), `${label} phase meta intact (compact h/m)`, c.first)
}

// ---------------- suites ----------------
console.log('== structure / overview / empty states ==')
for (const theme of ['dark', 'light']) {
  for (const [w, h] of [[320, 720], [768, 900], [1280, 900]]) {
    const label = `${w}-${theme}`
    const p = await newPage(w, h)
    await setTheme(p, theme)
    await nav(p)
    await p.waitForSelector('.progress-heading')
    await assertStructure(p, label)
    await assertOverview(p, label)
    await assertForecastPending(p, label)
    await assertActivity(p, label, { seeded: false })
    await assertChartEmpty(p, label)
    await assertCurriculum(p, label)
    ok(await noHScroll(p), `${label} no horizontal scroll`)
    await p.close()
  }
}

console.log('== chart + activity with seeded data ==')
for (const [w, h] of [[1280, 900], [390, 844]]) {
  for (const theme of ['dark', 'light']) {
    const label = `${w}-${theme}-data`
    const p = await newPage(w, h, { clock: true })
    await setTheme(p, theme)
    await seed(p, weekSeeds + `
      const base = now - 500000
      const act = [0,1,2,3,4,5,6].map(i => ({
        id:'qa-act'+i, title:'Activity '+String.fromCharCode(65+i), date:'2026-12-'+String(16-Math.min(i,5)).padStart(2,'0'),
        minutes:30, done:true, custom:true, createdAt: base + (6-i)*1000,
      }))
      state.sessions = [...state.sessions, ...act]
    `)
    await nav(p)
    await p.waitForSelector('.focus-chart, .focus-chart-empty')
    await assertChart(p, label)
    await assertActivity(p, label, { seeded: true })
    await assertForecastPending(p, label) // 3 seeded week dates <5 observed days → Pending stays
    await assertTracks(p, label)
    ok(await noHScroll(p), `${label} no horizontal scroll`)
    await p.close()
  }
}

console.log('== forecast with sufficient history (PR #4 formula inputs) ==')
{
  const p = await newPage(1280, 900, { clock: true })
  await seed(p, `
    state.topics['1.1.1'] = 'done'
    const days = ['2026-12-10','2026-12-11','2026-12-12','2026-12-13','2026-12-14','2026-12-15']
    state.sessions = days.map((d,i) => ({ id:'qa-h'+i, title:'History', date:d, minutes:30, done:true, custom:true, createdAt: now - (6-i)*1000 }))
  `)
  await nav(p)
  await p.waitForSelector('.finish-forecast')
  const f = await p.locator('.finish-forecast strong').innerText()
  ok(/\w{3} \d{1,2}, \d{4}/.test(f), 'forecast shows calculated date with sufficient data', f)
  ok(f !== 'Pending', 'forecast not Pending with sufficient data', f)
  await p.close()
}

console.log('== real Focus Timer record flows into chart ==')
{
  const p = await newPage(1280, 900, { clock: true })
  await p.locator('.focus-controls .black-action').click() // Start focus (45:00)
  await p.clock.fastForward(45 * 60 * 1000)
  await p.waitForTimeout(300)
  await p.reload()
  await nav(p)
  await p.waitForSelector('.focus-chart, .focus-chart-empty')
  const aria = await p.locator('.focus-chart-bar').nth(2).getAttribute('aria-label') // Wed = today, pinned clock
  ok(/45m/.test(aria || ''), 'focus timer completion recorded as today activity', String(aria))
  const sessions = await p.evaluate(() => JSON.parse(localStorage.getItem('zero-job-ready-react-v1')).sessions.filter(s => s.title === 'Focus session'))
  ok(sessions.length === 1 && sessions[0].actualMinutes === 45 && sessions[0].date === '2026-12-16', 'timer record shape/date', JSON.stringify(sessions))
  await p.close()
}

console.log('== track + curriculum function ==')
{
  const p = await newPage(1280, 900)
  await nav(p)
  await p.waitForSelector('.track-groups')
  await assertTracks(p, 'fn')
  await assertCurriculum(p, 'fn')
  await p.locator('.track-card-main .track-continue').click()
  await p.waitForSelector('.topic-hub')
  ok(true, 'Continue opens Topic Hub')
  await p.close()
}

console.log('== responsive sweep ==')
for (const theme of ['dark', 'light']) {
  for (const [w, h] of [[360, 780], [430, 860], [1024, 860], [1440, 900]]) {
    const label = `sweep-${w}-${theme}`
    // Pin the clock: the seeded week and the app's Dhaka-based week must agree
    // regardless of the wall-clock hour the suite runs (PR12).
    const p = await newPage(w, h, { clock: true })
    await setTheme(p, theme)
    await seed(p, weekSeeds)
    await nav(p)
    await p.waitForSelector('.progress-heading')
    const h2s = await p.locator('.analytics h2').allTextContents()
    ok(JSON.stringify(h2s) === JSON.stringify(H2S), `${label} order`, JSON.stringify(h2s))
    ok(await noHScroll(p), `${label} no h-scroll`)
    const bars = await p.locator('.focus-chart-bar').count()
    ok(bars === 7, `${label} seven bars`, String(bars))
    const nextRev = await p.locator('.review-card').count()
    ok(nextRev === 0, `${label} no Next review`)
    const overlap = await p.evaluate(() => {
      const els = [...document.querySelectorAll('.analytics .section-heading, .focus-chart, .track-card, .forecast-card, .progress-signal')]
      for (const el of els) {
        const r = el.getBoundingClientRect()
        if (r.right > window.innerWidth + 1 || r.left < -1) return true
      }
      return false
    })
    ok(!overlap, `${label} no element overflow`)
    await p.close()
  }
}

await browser.close()
if (pageErrors.length) {
  console.log('PAGE/CONSOLE ERRORS:', [...new Set(pageErrors)])
  failures += pageErrors.length
}
console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed`)
process.exit(failures ? 1 : 0)
