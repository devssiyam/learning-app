import { chromium } from 'playwright'
import fs from 'node:fs'

// PR #16 verification — Progress screen refinement.
// §12 checks1–20: Topic Completed horizontal layout (percentage left,
// existing count + label right, progress bar below; calculations unchanged),
// standalone Active Tracks card removed (track data untouched), Recent
// Activity ON/OFF control removed (three-dot menu + history intact; menu
// action still functional on a second page; Plan completion control still
// works), Finish Forecast keep/restore evidence (ported projection formula),
// Weekly Insights + Track Progress unchanged (ported calculations),
// Curriculum Progress heading summary removed (phase rows intact),
// How It Works popover intact, persistence/no-data-loss, navigation sweep,
// and the §13 responsive × theme geometry sweep (320/390/768/1280/1440 ×
// light/dark). Screenshots are captured by pr16-shots.mjs.
const URL = process.env.APP_URL || 'http://localhost:4173'
const KEY = 'zero-job-ready-react-v1'
const PIN = '2026-12-18T06:00:00Z' // Friday — deterministic week + Dhaka-local date below
const TODAY = '2026-12-18'
const phasesData = JSON.parse(fs.readFileSync('src/content/curriculum.json', 'utf8'))

let passed = 0
let failed = 0
const ok = (cond, msg, extra) => {
  if (cond) {
    passed++
    console.log(`  ok ${msg}`)
  } else {
    failed++
    console.error(`FAIL ${msg}${extra !== undefined ? ` :: ${JSON.stringify(extra)}` : ''}`)
  }
}

// --- ports of the app's own calculations (src/app/App.tsx, src/lib/utils) -----
const trackFor = (phase) =>
  phase.trackId ||
  (phase.track === 'side'
    ? (phase.name.toLowerCase().includes('system design') ? 'system-design'
      : phase.name.toLowerCase().includes('generative ai') ? 'generative-ai' : 'career')
    : phase.track === 'parallel'
      ? (phase.name.toLowerCase().includes('dsa') ? 'dsa' : 'career')
      : 'fullstack')
const allTopics = phasesData.flatMap((p) =>
  p.modules.flatMap((m) => m.topics.map((t) => ({ topic: t, module: m, phase: p, trackId: trackFor(p) }))),
)
const trackCatalog = [
  { id: 'fullstack', name: 'Full-Stack Development', type: 'Main Track' },
  { id: 'dsa', name: 'Data Structures & Algorithms', type: 'Side Track' },
  { id: 'generative-ai', name: 'Generative AI', type: 'Side Track' },
  { id: 'system-design', name: 'System Design', type: 'Side Track' },
  { id: 'career', name: 'Career & Engineering Practice', type: 'Side Track' },
]
const topicStatus = (state, code) => {
  const saved = state.topics[code]
  if (saved) return saved
  const row = allTopics.find((x) => x.topic.code === code)
  const checks = state.subs[code] || []
  if (row && checks.length >= row.topic.subtopics.length && row.topic.subtopics.length > 0 &&
      row.topic.subtopics.every((_, i) => checks[i])) return 'done'
  return checks.some(Boolean) ? 'doing' : 'todo'
}
const overviewOf = (state) => {
  const active = new Set(state.profile.activeTracks)
  const topics = allTopics.filter((x) => active.has(x.trackId) && (state.profile.includeExt || !x.phase.extension))
  const phases = phasesData.filter((p) => active.has(trackFor(p)) && (state.profile.includeExt || !p.extension))
  const done = topics.filter((x) => topicStatus(state, x.topic.code) === 'done').length
  const progress = Math.min(1, done / Math.max(1, topics.length))
  return { topics, phases, done, total: topics.length, progress }
}
const asDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1) }
const addDays = (s, n) => { const d = asDate(s); d.setDate(d.getDate() + n); return d }
const dayDiff = (a, b) => Math.round((asDate(b) - asDate(a)) / 86400000)
const fmtDate = (s, opts) => new Intl.DateTimeFormat(undefined, opts).format(asDate(s))
const fmtDuration = (minutes) => {
  const m = Math.max(0, Math.round(minutes))
  if (m < 60) return `${m}m`
  const h = Math.floor(m / 60)
  const rest = m % 60
  return rest ? `${h}h ${rest}m` : `${h}h`
}
// projectedDays: done>0 && observedDays>=5 && dataSpanDays>=5 →
// ceil(remaining / (done / span)) days at the measured completion pace.
const projectedOf = (state) => {
  const ov = overviewOf(state)
  const historyStart = (() => { const d = asDate(TODAY); d.setDate(d.getDate() - 6); return d.toISOString().slice(0, 10) })()
  const recent = state.sessions.filter((s) => s.date >= historyStart && s.date <= TODAY)
  const observed = new Set(recent.map((s) => s.date)).size
  const earliest = state.sessions.filter((s) => s.done || s.status === 'completed').map((s) => s.date).sort()[0]
  const span = earliest ? dayDiff(earliest, TODAY) + 1 : 0
  if (!(ov.done > 0 && observed >= 5 && span >= 5)) return null
  const days = Math.ceil(Math.max(0, ov.total - ov.done) / (ov.done / span))
  return fmtDate(addDays(TODAY, days).toISOString().slice(0, 10), { month: 'short', day: 'numeric', year: 'numeric' })
}
const weekFocusOf = (state) => {
  const monday = (() => { const d = asDate(TODAY); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d })()
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday); d.setDate(monday.getDate() + i)
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    return {
      date,
      label: fmtDate(date, { weekday: 'short' }),
      long: fmtDate(date, { weekday: 'long' }),
      minutes: state.sessions.reduce((sum, s) => sum + (s.date === date ? (s.actualMinutes || 0) : 0), 0),
    }
  })
}
const statsForTrack = (state, id) => {
  const list = allTopics.filter((x) => x.trackId === id && (state.profile.includeExt || !x.phase.extension))
  const done = list.filter((x) => topicStatus(state, x.topic.code) === 'done').length
  return { done, total: list.length }
}
const phaseProgressOf = (state, phase) => {
  const list = phase.modules.flatMap((m) => m.topics)
  return [list.filter((t) => topicStatus(state, t.code) === 'done').length, list.length]
}
const completedSorted = (state) =>
  state.sessions.filter((s) => s.done || s.status === 'completed').sort((a, b) => b.createdAt - a.createdAt)

// --- browser ---------------------------------------------------------------
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const pageErrors = []
const listen = (pg) => {
  pg.on('pageerror', (e) => pageErrors.push(String(e)))
  pg.on('console', (m) => { if (m.type() === 'error') pageErrors.push('console: ' + m.text()) })
}
const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
listen(p)
p.setDefaultTimeout(8000)
await p.clock.install({ time: new Date(PIN) })

async function themeState(pg) {
  return pg.evaluate(() => {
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
// PR #13 theme flow: Settings → Appearance keeps React state, persisted
// state, data-theme and .dark in sync (never a bare attribute write).
async function setTheme(pg, t) {
  await pg.locator('.profile-trigger').click()
  await pg.waitForSelector('.theme-choice')
  await pg.locator('.theme-choice button[aria-label="' + (t === 'light' ? 'Light theme' : 'Charcoal theme') + '"]').click()
  await pg.waitForTimeout(150)
  await pg.locator('.top-back').click()
  await pg.waitForTimeout(150)
  const s = await themeState(pg)
  const wantDark = t === 'dark'
  const good = s.theme === t && s.dark === wantDark && (s.bg >= 384) === !wantDark && (s.fg >= 384) === wantDark
  if (!good) throw new Error(`theme ${t} not applied: ${JSON.stringify(s)}`)
}
const nav = (pg, i) =>
  pg.locator((pg.viewportSize().width >= 940 ? '.side-nav' : '.mobile-nav') + ' button').nth(i).click()
const getState = (pg) => pg.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY)
// Seed completed sessions (Recent Activity, weekly minutes, forecast inputs)
// and done topics (completion percentage) — pr10/pr11 seeding pattern.
async function seed(pg) {
  const codes = phasesData.find((x) => !x.extension).modules.flatMap((m) => m.topics.map((t) => t.code)).slice(0, 3)
  await pg.evaluate(({ codes, key, today }) => {
    const state = JSON.parse(localStorage.getItem(key))
    for (const code of codes) state.topics[code] = 'done'
    const now = Date.now()
    const rows = [
      [today, 'API integration', 45],
      ['2026-12-17', 'Database modeling', 60],
      ['2026-12-16', 'Component refactor', 35],
      ['2026-12-15', 'Algorithm drill', 50],
      ['2026-12-14', 'Video lesson', 30],
      ['2026-12-13', 'Code review', 25],
    ]
    const sessions = rows.map(([date, title, actualMinutes], i) => ({
      id: `pr16-${i}`, title, date, startTime: '09:00', minutes: actualMinutes, actualMinutes,
      done: true, status: 'completed', custom: true, createdAt: now - i * 1000, updatedAt: now - i * 1000,
    }))
    state.sessions = [...state.sessions.filter((s) => !String(s.id).startsWith('pr16-')), ...sessions]
    localStorage.setItem(key, JSON.stringify(state))
  }, { codes, key: KEY, today: TODAY })
  await pg.reload()
  await pg.waitForTimeout(250)
}

// ---------------------------------------------------------------------------
await p.goto(URL)
await p.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await p.reload(); await p.waitForSelector('.home-screen')
await p.waitForTimeout(250)
await seed(p)
await setTheme(p, 'light')
await nav(p, 4)
await p.waitForSelector('.analytics')
const baseline = await getState(p) // pre-interaction snapshot (data-loss checks)
const exp = overviewOf(baseline)

console.log('PR16 C1 — Topic Completed card (layout + unchanged calculations)')
{
  const c = await p.evaluate(() => {
    const card = document.querySelector('.progress-signal.current')
    const strong = card?.querySelector('strong')
    const count = card?.querySelector('.signal-count')
    const meter = card?.querySelector('[role=progressbar]')
    const fill = meter?.querySelector('i')
    const sb = strong?.getBoundingClientRect()
    const cb = count?.getBoundingClientRect()
    const kb = card?.getBoundingClientRect()
    const overlap = sb && cb ? !(cb.right <= sb.left || cb.left >= sb.right || cb.bottom <= sb.top || cb.top >= sb.bottom) : null
    return {
      cards: document.querySelectorAll('.progress-signals .progress-signal').length,
      tracksCards: document.querySelectorAll('.progress-signal.tracks').length,
      label: card?.querySelector('span')?.textContent ?? null,
      pct: strong?.textContent ?? null,
      count: count?.querySelector('b')?.textContent ?? null,
      countLabel: count?.querySelector('small')?.textContent ?? null,
      now: meter?.getAttribute('aria-valuenow') ?? null,
      fillW: fill?.style.width ?? null,
      valueMax: meter?.getAttribute('aria-valuemax') ?? null,
      overviewText: document.querySelector('.progress-signals')?.innerText ?? '',
      sb: sb && { x: sb.x, y: sb.y, w: sb.width, h: sb.height },
      cb: cb && { x: cb.x, y: cb.y, w: cb.width, h: cb.height },
      kb: kb && { x: kb.x, y: kb.y, w: kb.width, h: kb.height },
      display: card ? getComputedStyle(document.querySelector('.progress-signals')).display : null,
      countDisplay: count ? getComputedStyle(count).display : null,
      route: document.querySelector('.analytics') ? 'analytics' : 'none',
      overlap,
      rightOf: sb && cb ? cb.x >= sb.x + sb.width - 2 : null,
      sameRow: sb && cb ? cb.y < sb.y + sb.height && cb.y + cb.height > sb.y : null,
      inCard: cb && kb ? cb.x >= kb.x - 1 && cb.x + cb.width <= kb.x + kb.width + 1 && cb.y >= kb.y - 1 && cb.y + cb.height <= kb.y + kb.height + 1 : null,
      hScroll: document.documentElement.scrollWidth <= window.innerWidth + 1,
    }
  })
  const wantPct = `${Math.round(exp.progress * 100)}%`
  ok(c.cards === 1 && c.tracksCards === 0, '#6 exactly one Overview card, no Active Tracks card', JSON.stringify({ cards: c.cards, tracks: c.tracksCards }))
  ok(!/Active tracks/i.test(c.overviewText), '#6 no Active Tracks text in Overview', c.overviewText.slice(0, 120))
  ok(c.label === 'Topics completed', 'Topic Completed label kept', c.label)
  ok(c.pct === wantPct && c.now === String(Math.round(exp.progress * 100)), '#1 percentage uses the existing calculation', JSON.stringify({ pct: c.pct, want: wantPct, now: c.now }))
  ok(c.count === `${exp.done} of ${exp.total}` && c.countLabel === 'active-track topics', '#2 completed/total count + label correct', JSON.stringify({ count: c.count, want: `${exp.done} of ${exp.total}` }))
  ok(c.rightOf && c.sameRow && c.inCard && !c.overlap, '#3 count sits right of the percentage, same row, inside the card', JSON.stringify({ rightOf: c.rightOf, sameRow: c.sameRow, inCard: c.inCard, overlap: c.overlap, sb: c.sb, cb: c.cb, display: c.display, countDisplay: c.countDisplay }))
  ok(c.valueMax === '100' && c.fillW !== null && Math.abs(parseFloat(c.fillW) - exp.progress * 100) < 0.01, '#5 progress bar value matches the existing calculation', JSON.stringify({ fillW: c.fillW, want: exp.progress * 100 }))
  ok(c.hScroll, 'no horizontal overflow on the Overview (desktop)', c.hScroll)
}

console.log('PR16 C2 — Recent Activity (no ON/OFF control, menu + records intact)')
{
  const a = await p.evaluate(() => {
    const rows = [...document.querySelectorAll('.recent-activity-section .session-row')]
    return {
      n: rows.length,
      titles: rows.map((r) => r.querySelector('.session-copy b')?.textContent),
      metas: rows.map((r) => r.querySelector('.session-copy span')?.textContent),
      menus: rows.filter((r) => r.querySelector('[aria-label^="More actions"]')).length,
      switches: rows.filter((r) => r.querySelector('[role=switch], input[type=checkbox]')).length,
      empty: document.querySelector('.recent-activity-section .empty-inline')?.textContent || null,
    }
  })
  const want = completedSorted(baseline).slice(0, 5)
  ok(a.n === 5 && a.menus === 5, '#9 rows keep their three-dot menus', JSON.stringify({ n: a.n, menus: a.menus }))
  ok(a.switches === 0, '#8 ON/OFF control removed from Recent Activity rows', a.switches)
  ok(JSON.stringify(a.titles) === JSON.stringify(want.map((s) => s.title)), '#10 activity ordering preserved (createdAt desc)', JSON.stringify(a.titles))
  ok(a.metas[0]?.includes('Dec 18') && a.metas.every((m) => !m.includes('09:00')), '#10 timestamps preserved, no fabricated times', JSON.stringify(a.metas))
  // Menu opens with its existing actions (non-destructive).
  await p.locator('.recent-activity-section .mini-menu-trigger').first().click()
  await p.waitForSelector('.mini-menu')
  const items = await p.locator('.mini-menu [role=menuitem]').allTextContents()
  ok(items.some((t) => t.includes('Mark not done')) && items.some((t) => t.includes('Remove session')), '#9 menu actions intact', items)
  await p.keyboard.press('Escape')
  await p.waitForTimeout(120)
}

console.log('PR16 C3 — Finish Forecast (retained: genuine projection over real data)')
{
  const f = await p.evaluate(() => ({
    section: !!document.querySelector('.finish-forecast'),
    heading: document.querySelector('.finish-forecast h2')?.textContent ?? null,
    strong: document.querySelector('.finish-forecast strong')?.textContent ?? null,
    analyticsText: document.querySelector('.analytics')?.innerText ?? '',
  }))
  const want = projectedOf(baseline)
  ok(f.section && f.heading === 'Finish Forecast', '#12 section kept with its heading (matches inspected implementation)', f.heading)
  if (want === null) ok(f.strong === 'Pending', '#13 insufficient data → Pending preserved', f.strong)
  else ok(f.strong === want, '#13 projection matches the existing pace formula over actual data', JSON.stringify({ got: f.strong, want }))
  ok(!/Finished/.test(f.analyticsText), '#15 no "Finished" status label on the Progress screen', '')
  ok(f.strong === 'Pending' || /^[A-Z][a-z]{2} \d{1,2}, \d{4}$/.test(f.strong || ''), '#15 shows Pending or a real date', f.strong)
}

console.log('PR16 C4 — Weekly Insights unchanged (ported week aggregation)')
{
  const w = await p.evaluate(() => ({
    chart: !!document.querySelector('.focus-chart'),
    empty: document.querySelector('.focus-chart-empty')?.textContent || null,
    bars: [...document.querySelectorAll('.focus-chart-bar')].map((b) => b.getAttribute('aria-label')),
    labels: [...document.querySelectorAll('.focus-chart-labels span')].map((s) => s.textContent),
  }))
  const days = weekFocusOf(baseline)
  const total = days.reduce((s, d) => s + d.minutes, 0)
  if (total === 0) {
    ok(w.empty === 'No focus activity this week.', '#16 empty chart state preserved', w.empty)
  } else {
    const wantBars = days.map((d) => `${d.long}: ${d.minutes ? fmtDuration(d.minutes) : 'no focus time'}`)
    ok(w.chart && w.bars.length === 7, '#16 chart renders its seven day columns', w.bars.length)
    ok(JSON.stringify(w.bars) === JSON.stringify(wantBars), '#16 bar values match the existing week aggregation', JSON.stringify({ got: w.bars, want: wantBars }))
    ok(JSON.stringify(w.labels) === JSON.stringify(days.map((d) => d.label)), '#16 chart day labels unchanged', w.labels)
  }
}

console.log('PR16 C5 — Track Progress unchanged (all tracks, ported values)')
{
  const t = await p.evaluate(() => [...document.querySelectorAll('.track-card')].map((c) => ({
    name: c.querySelector('.track-card-top b')?.textContent,
    pct: c.querySelector('.track-card-top strong')?.textContent,
    meta: c.querySelector('.track-card-bottom small')?.textContent,
    label: c.querySelector('[role=progressbar]')?.getAttribute('aria-label'),
  })))
  ok(t.length === trackCatalog.length, '#17 every track still rendered', JSON.stringify(t.map((x) => x.name)))
  let allMatch = t.length === trackCatalog.length
  const detail = []
  trackCatalog.forEach((track, i) => {
    const stats = statsForTrack(baseline, track.id)
    const pct = `${Math.round(stats.done / Math.max(1, stats.total) * 100)}%`
    const status = baseline.profile.pausedTracks.includes(track.id) ? 'Paused'
      : baseline.profile.activeTracks.includes(track.id) ? 'Active' : 'Not selected'
    const wantMeta = `${stats.done}/${stats.total} topics · ${status}`
    const got = t[i]
    const match = got && got.name === track.name && got.pct === pct && got.meta === wantMeta && got.label === `${track.name} completion`
    if (!match) { allMatch = false; detail.push({ track: track.name, got, want: { pct, wantMeta } }) }
  })
  ok(allMatch, '#17 track names, completion values and status text unchanged', detail)
}

console.log('PR16 C6 — Curriculum Progress heading cleanup + phase content intact')
{
  const c = await p.evaluate(() => {
    const section = document.querySelector('.phase-progress-section')
    const rows = [...document.querySelectorAll('.phase-progress-row')]
    return {
      pill: section?.querySelector('.quiet-pill')?.textContent || '',
      pillCount: section?.querySelectorAll('.quiet-pill').length ?? -1,
      heading: section?.querySelector('h2')?.textContent ?? null,
      rowTexts: rows.map((r) => r.innerText.replace(/\n/g, ' | ')),
      badges: rows.map((r) => r.querySelector('.phase-number')?.textContent ?? null),
      counts: rows.map((r) => r.querySelector('.phase-meter-wrap > span')?.textContent),
      widths: rows.map((r) => r.querySelector('.phase-meter i')?.style.width),
      meters: rows.length ? rows.every((r) => r.querySelector('.phase-meter')) : false,
      analyticsText: document.querySelector('.analytics')?.innerText ?? '',
    }
  })
  ok(c.pillCount === 0 && c.pill === '', '#19 phase/hour summary removed from the heading', JSON.stringify({ pill: c.pill, count: c.pillCount }))
  ok(!/\d+ phases · \d+ hours/.test(c.analyticsText), '#19 no "X phases · Y hours" text anywhere on the screen', '')
  ok(c.heading === 'Curriculum Progress', 'heading text kept', c.heading)
  const phases = exp.phases
  ok(c.rowTexts.length === phases.length, '#18 phase rows match the active-track phases', JSON.stringify({ got: c.rowTexts.length, want: phases.length }))
  let rowsOk = c.rowTexts.length === phases.length
  const bad = []
  phases.forEach((phase, i) => {
    const [done, total] = phaseProgressOf(baseline, phase)
    const wantCount = `${done}/${total}`
    const hasMeta = new RegExp(`Weeks ${phase.weeks[0]}–${phase.weeks[1]} · ${fmtDuration(phase.hours*60)}`).test(c.rowTexts[i] || '')  // PR27 round 2 compact h/m
    const hasName = (c.rowTexts[i] || '').includes(phase.name)
    const hasNum = c.badges?.[i] === String(phase.num) // round-6 spec: simple unpadded number
    if (!(hasMeta && hasName && hasNum && c.counts[i] === wantCount)) {
      rowsOk = false
      bad.push({ phase: phase.name, got: c.rowTexts[i], count: c.counts[i], wantCount })
    }
  })
  ok(rowsOk && c.meters, '#18 phase names, ordering, meta, meters and completion values intact', bad)
  // How it works (#20)
  await p.locator('.progress-heading button').click()
  await p.waitForSelector('.popover-card')
  const pop = await p.locator('.popover-card').innerText()
  ok(pop.includes('How progress is counted'), '#20 How it works popover opens with its explanation', pop.slice(0, 60))
  await p.getByText('Understood', { exact: true }).click()
  await p.waitForTimeout(150)
  ok((await p.locator('.popover-card').count()) === 0, '#20 popover closes via its action', '')
}

console.log('PR16 C7 — persistence: no data lost or modified, navigation intact')
{
  await p.reload()
  await p.waitForTimeout(300)
  const after = await getState(p)
  ok(JSON.stringify(after.sessions) === JSON.stringify(baseline.sessions), 'progress data survives reload (sessions untouched)', '')
  ok(JSON.stringify(after.topics) === JSON.stringify(baseline.topics), 'topic completion survives reload (untouched)', '')
  ok(JSON.stringify(after.profile.activeTracks) === JSON.stringify(baseline.profile.activeTracks) &&
     JSON.stringify(after.profile.pausedTracks) === JSON.stringify(baseline.profile.pausedTracks),
     '#7 active/side track selection data unchanged', JSON.stringify(after.profile.activeTracks))
  const sections = ['.home-screen', '.plan-screen', '.curriculum-accordion', '.notes-screen', '.analytics']
  const seen = []
  for (let i = 0; i < sections.length; i++) {
    await nav(p, i)
    await p.waitForSelector(sections[i])
    seen.push(sections[i])
  }
  ok(seen.length === 5, 'navigation across all five screens still works', seen)
}

console.log('PR16 C8 — responsive × theme sweep (§13)')
{
  const geometry = async (label, width) => {
    const g = await p.evaluate(() => {
      const card = document.querySelector('.progress-signal.current')
      const strong = card?.querySelector('strong')
      const count = card?.querySelector('.signal-count')
      const sb = strong?.getBoundingClientRect()
      const cb = count?.getBoundingClientRect()
      const kb = card?.getBoundingClientRect()
      const overlap = sb && cb ? !(cb.right <= sb.left || cb.left >= sb.right || cb.bottom <= sb.top || cb.top >= sb.bottom) : true
      const rows = [...document.querySelectorAll('.recent-activity-section .session-row')]
      return {
        hScroll: document.documentElement.scrollWidth <= window.innerWidth + 1,
        rightOf: sb && cb ? cb.x >= sb.x + sb.width - 2 : false,
        overlap,
        inCard: cb && kb ? cb.x >= kb.x - 1 && cb.x + cb.width <= kb.x + kb.width + 1 && cb.y >= kb.y - 1 && cb.y + cb.height <= kb.y + kb.height + 1 : false,
        clipped: card ? card.scrollWidth > card.clientWidth + 1 : true,
        strongVisible: !!sb && sb.width > 0 && sb.height > 0,
        rowsOk: rows.length > 0 && rows.every((r) => {
          const menu = r.querySelector('.mini-menu-trigger')?.getBoundingClientRect()
          const copy = r.querySelector('.session-copy')?.getBoundingClientRect()
          const rb = r.getBoundingClientRect()
          return menu && copy && menu.left >= copy.right - 1 && menu.right <= rb.right + 1 && menu.left >= rb.left - 1 &&
            !r.querySelector('[role=switch]') && r.scrollWidth <= r.clientWidth + 1
        }),
        pill: document.querySelectorAll('.phase-progress-section .quiet-pill').length,
        heading: document.querySelector('.phase-progress-section h2')?.textContent || null,
      }
    })
    ok(g.hScroll, `${label} no horizontal overflow`, '')
    ok(!g.overlap && g.inCard && !g.clipped && g.strongVisible, `${label} Overview metrics readable, no overlap/clipping`, JSON.stringify({ overlap: g.overlap, inCard: g.inCard, clipped: g.clipped }))
    if (width >= 768) ok(g.rightOf, `${label} count right of percentage`, g.rightOf)
    ok(g.rowsOk, `${label} Recent Activity rows aligned, no switches, no clipped rows`, '')
    ok(g.pill === 0 && g.heading === 'Curriculum Progress', `${label} Curriculum heading clean`, JSON.stringify({ pill: g.pill, heading: g.heading }))
  }
  const widths = [1440, 1280, 768, 390, 320]
  await nav(p, 4)
  await p.waitForSelector('.analytics')
  for (const theme of ['light', 'dark']) {
    await p.setViewportSize({ width: 1440, height: 900 })
    await setTheme(p, theme)
    for (const w of widths) {
      await p.setViewportSize({ width: w, height: w < 500 ? 780 : 900 })
      await nav(p, 4)
      await p.waitForSelector('.analytics')
      await p.waitForTimeout(120)
      await geometry(`${theme}/${w}`, w)
    }
  }
}

console.log('PR16 C9 — preserved controls still functional (second page, then mutations)')
{
  const p2 = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  listen(p2)
  p2.setDefaultTimeout(8000)
  await p2.clock.install({ time: new Date(PIN) })
  await p2.goto(URL)
  await p2.evaluate(() => localStorage.setItem('zero-job-ready-react-v1', '{}')); await p2.reload(); await p2.waitForSelector('.home-screen')
  await p2.waitForTimeout(250)
  await seed(p2)
  // Recent Activity three-dot action still works (Mark not done → row leaves).
  await nav(p2, 4)
  await p2.waitForSelector('.recent-activity-section .session-row')
  const beforeTitles = await p2.locator('.recent-activity-section .session-copy b').allTextContents()
  await p2.locator('.recent-activity-section .mini-menu-trigger').first().click()
  await p2.waitForSelector('.mini-menu')
  await p2.getByRole('menuitem', { name: 'Mark not done' }).click()
  await p2.waitForTimeout(250)
  const afterTitles = await p2.locator('.recent-activity-section .session-copy b').allTextContents()
  const st2 = await getState(p2)
  ok(beforeTitles[0] === 'API integration' && !afterTitles.includes('API integration'),
    '#9b menu action still mutates correctly (reopened row leaves Recent Activity)',
    { before: beforeTitles[0], after: afterTitles })
  ok(st2.sessions.find((s) => s.id === 'pr16-0')?.done === false, '#9b underlying toggle handler preserved (session reopened)', '')
  // Unrelated ON/OFF control elsewhere: Plan completion button still works (#11).
  await nav(p2, 1)
  await p2.waitForSelector('.plan-session')
  const doneBtn = p2.locator('.plan-done').first()
  const wasPressed = await doneBtn.getAttribute('aria-pressed')
  await doneBtn.click()
  await p2.waitForTimeout(200)
  const nowPressed = await doneBtn.getAttribute('aria-pressed')
  ok(wasPressed !== nowPressed, '#11 Plan completion control still toggles', { wasPressed, nowPressed })
  await p2.close()
}

ok(pageErrors.length === 0, 'no page errors across the whole run', pageErrors)
await browser.close()
console.log(`\npr16-verify: ${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
