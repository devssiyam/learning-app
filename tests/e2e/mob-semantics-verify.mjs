import { chromium } from 'playwright'

// MOB-10 / MOB-14 semantic regression suite (focused review follow-up).
// MOB-10: badge/head/aria count must equal rendered notification entries in
//         every case (overdue sessions aggregate into ONE category entry;
//         upcoming shows the next 4 sessions; due/upcoming are disjoint by date).
// MOB-14: Progress phase list is active-track scoped (Phase 8 appears iff the
//         Career track is active); Syllabus browse scope is all tracks and its
//         scope option is labelled accordingly ("All tracks").
const URL = process.env.APP_URL || 'http://localhost:4173'
const KEY = 'zero-job-ready-react-v1'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
let failures = 0
let checks = 0
const ok = (cond, label, extra = '') => {
  checks++
  if (cond) console.log('  PASS', label)
  else { failures++; console.log('  FAIL', label, extra) }
}
const errs = []

const todayDhaka = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
const shift = (iso, d) => { const x = new Date(iso + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10) }

async function newPage() {
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(15000)
  p.on('pageerror', e => errs.push(e.message.slice(0, 120)))
  await p.goto(URL)
  // Mirror a post-onboarding profile: default active tracks, Career paused.
  await p.evaluate((key) => {
    localStorage.setItem(key, JSON.stringify({
      onboardingComplete: true,
      profile: {
        activeTracks: ['fullstack', 'dsa', 'generative-ai', 'system-design'],
        pausedTracks: ['career'],
      },
      sessions: [],
    }))
  }, KEY)
  await p.reload(); await p.waitForSelector('.home-screen')
  return p
}
const nav = async (p, name) => {
  await p.evaluate((n) => { const b = [...document.querySelectorAll('.side-nav button,.mobile-nav button')].find(x => x.textContent.trim().startsWith(n)); b?.click() }, name)
  await p.waitForTimeout(800)
}
async function setSessions(p, specs) {
  const today = todayDhaka()
  await p.evaluate(({ key, specs, today }) => {
    const st = JSON.parse(localStorage.getItem(key))
    const sh = (iso, d) => { const x = new Date(iso + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10) }
    st.sessions = specs.map((s, i) => ({ id: 'seed' + i, title: s.title, date: sh(today, s.offset), startTime: '09:00', minutes: 45, done: false, status: s.status || 'upcoming' }))
    localStorage.setItem(key, JSON.stringify(st))
  }, { key: KEY, specs, today })
  await p.reload(); await p.waitForSelector('.app-shell'); await p.waitForTimeout(500)
}
async function readNotifications(p) {
  await p.locator('.top-actions button[aria-label^="Notifications"]').first().click()
  await p.waitForTimeout(700)
  const r = await p.evaluate(() => {
    const btn = document.querySelector('.top-actions button[aria-label^="Notifications"]')
    const items = [...document.querySelectorAll('.notification-item')].map(e => e.textContent.replace(/\s+/g, ' ').trim())
    const head = document.querySelector('.notification-head span')?.textContent?.trim() || null
    const empty = document.querySelector('.notification-empty')?.textContent?.trim() || null
    const planBadge = [...document.querySelectorAll('.side-nav button,.mobile-nav button')].find(b => b.textContent.trim().startsWith('Plan'))?.querySelector('.nav-count')?.textContent?.trim() || null
    return { aria: btn?.getAttribute('aria-label'), head, entries: items.length, items, empty, planBadge }
  })
  await p.keyboard.press('Escape'); await p.waitForTimeout(400)
  return r
}
const ariaCount = (aria) => { const m = /(\d+) item/.exec(aria || ''); return m ? Number(m[1]) : 0 }

console.log('== MOB-10 notification semantics ==')
{
  const p = await newPage()

  await setSessions(p, [])
  let r = await readNotifications(p)
  ok(r.aria === 'Notifications' && r.entries === 0 && r.head === null && /caught up/.test(r.empty || ''), 'MOB-10 C0 empty: no badge count, empty state', JSON.stringify(r))

  await setSessions(p, [1, 2, 3].map(i => ({ title: 'Missed ' + i, offset: -i })))
  r = await readNotifications(p)
  ok(r.entries === 1 && r.head === '1' && ariaCount(r.aria) === 1, 'MOB-10 C1 3 missed: count equals the single aggregate entry', JSON.stringify(r))
  ok(r.items[0]?.includes('3 overdue sessions'), 'MOB-10 C1 aggregate entry names all 3 overdue sessions', JSON.stringify(r.items))
  ok(r.planBadge === '3', 'MOB-10 C1 sidebar Plan badge shows raw missed count (separate concept)', JSON.stringify(r.planBadge))

  await setSessions(p, [{ title: 'Future A', offset: 0 }, { title: 'Future B', offset: 1 }])
  r = await readNotifications(p)
  ok(r.entries === 2 && r.head === '2' && ariaCount(r.aria) === 2 && r.items.some(t => t.includes('Future A')) && r.items.some(t => t.includes('Future B')), 'MOB-10 C2 2 upcoming: count equals entries', JSON.stringify(r))

  await setSessions(p, [...[1, 2, 3].map(i => ({ title: 'Missed ' + i, offset: -i })), ...[0, 1, 2, 3, 4, 5].map(i => ({ title: 'Future ' + i, offset: i }))])
  r = await readNotifications(p)
  ok(r.entries === 5 && r.head === '5' && ariaCount(r.aria) === 5, 'MOB-10 C3 3 missed + 6 future: 1 aggregate + next-4 entries', JSON.stringify(r))
  ok(r.items[0]?.includes('3 overdue sessions') && !r.items.some(t => t.includes('Future 4')) && !r.items.some(t => t.includes('Future 5')), 'MOB-10 C3 capped at next 4 upcoming, aggregate first', JSON.stringify(r.items))
  ok(new Set(r.items.map(t => t.slice(0, 24))).size === r.entries, 'MOB-10 C3 no duplicated entries (due/upcoming disjoint)')

  await setSessions(p, [{ title: 'Started Yesterday', offset: -1, status: 'inProgress' }])
  r = await readNotifications(p)
  ok(r.entries === 0 && /caught up/.test(r.empty || ''), 'MOB-10 C4 inProgress past session is neither missed nor upcoming (statusOf precedence)', JSON.stringify(r))

  await p.close()
}

console.log('== MOB-14 phase/track scope ==')
{
  const p = await newPage()
  const progressNums = () => p.evaluate(() => [...document.querySelectorAll('.phase-progress-row .phase-number')].map(e => e.textContent.trim()))
  const progressNames = () => p.evaluate(() => [...document.querySelectorAll('.phase-progress-row .phase-progress-label b')].map(e => e.textContent.trim()))
  const overviewTotal = () => p.evaluate(() => { const m = /of (\d+)/.exec(document.querySelector('.signal-count b')?.textContent || ''); return m ? Number(m[1]) : null })
  const careerCardText = () => p.evaluate(() => ([...document.querySelectorAll('.track-card')].find(c => c.textContent.includes('Career'))?.textContent.replace(/\s+/g, ' ').trim() || ''))
  const syllabusNums = () => p.evaluate(() => [...document.querySelectorAll('.phase-accordion-item .phase-number')].map(e => e.textContent.trim()))
  const pickerOptions = async () => {
    await p.locator('#syllabusTrack').click(); await p.waitForTimeout(600)
    const opts = await p.evaluate(() => [...document.querySelectorAll('[role="menuitemradio"]')].map(e => e.textContent.trim()))
    await p.keyboard.press('Escape'); await p.waitForTimeout(400)
    return opts
  }

  await nav(p, 'Progress')
  let nums = await progressNums()
  ok(JSON.stringify(nums) === JSON.stringify(['1', '2', '3', '4', '5', '6', '7', '9']), 'MOB-14 default (Career paused): Progress omits Phase 8 only', JSON.stringify(nums))
  const caption = await p.evaluate(() => document.querySelector('.phase-progress-section .section-subtext')?.textContent?.trim() || '')
  ok(/active tracks/.test(caption), 'MOB-14 Progress caption states the active-track scope', caption)
  ok((await careerCardText()).includes('Paused'), 'MOB-14 default: Career track card reads Paused', await careerCardText())
  const totalInactive = await overviewTotal()
  ok(totalInactive === 106, 'MOB-14 default overview total excludes Career topics (106)', String(totalInactive))

  await nav(p, 'Syllabus')
  ok((await syllabusNums()).includes('8'), 'MOB-14 Syllabus browse-all still lists Phase 8 by default')
  let opts = await pickerOptions()
  ok(opts[0] === 'All tracks', 'MOB-14 Syllabus scope option is labelled truthfully (All tracks)', JSON.stringify(opts))
  ok(opts.some(o => o.includes('Career & Practice · Paused')), 'MOB-14 Syllabus Career suffix matches Track Progress state (Paused)', JSON.stringify(opts))

  // Career active state
  await p.evaluate((key) => {
    const st = JSON.parse(localStorage.getItem(key))
    if (!st.profile.activeTracks.includes('career')) st.profile.activeTracks.push('career')
    st.profile.pausedTracks = (st.profile.pausedTracks || []).filter(id => id !== 'career')
    localStorage.setItem(key, JSON.stringify(st))
  }, KEY)
  await p.reload(); await p.waitForSelector('.app-shell'); await p.waitForTimeout(500)

  await nav(p, 'Progress')
  nums = await progressNums()
  ok(nums.includes('8') && (await progressNames()).includes('Interview Preparation'), 'MOB-14 Career active: Progress includes Phase 8 with real data', JSON.stringify(nums))
  ok((await careerCardText()).includes('Active'), 'MOB-14 Career active: track card reads Active', await careerCardText())
  const totalActive = await overviewTotal()
  ok(totalActive === 110, 'MOB-14 Career active overview total includes Career topics (110)', String(totalActive))

  await nav(p, 'Syllabus')
  opts = await pickerOptions()
  ok(opts.some(o => o.includes('Career & Practice · Active')), 'MOB-14 Syllabus Career suffix reads Active when active', JSON.stringify(opts))

  await p.close()
}

ok(errs.length === 0, 'no page errors across the run', errs.slice(0, 3).join(' | '))
console.log(`\nmob-semantics-verify: ${checks - failures} passed, ${failures} failed`)
await browser.close()
process.exit(failures ? 1 : 0)
