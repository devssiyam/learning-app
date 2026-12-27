// UI-02 + UI-06 regression suite.
//
// UI-02: the filled active icon circle (44px, 42px under 480px) inside pr26's
// 66px (64px under 480px) dock plus button padding (13px) and gap/label
// exceeded the dock height; with overflow:hidden the active label was clipped.
// Active circle is now 36px (34px under 480px) — same 20px glyph — so
// icon+gap+label+padding fits at every width with the label fully visible.
//
// UI-06: .main-column is the single persistent scroller. A route-keyed layout
// effect now resets its scrollTop when (and only when) the primary route
// changes — local interactions (week switch, accordion, filter toggle, tab
// switches inside a screen, dialogs) never reset it.
//
// Assertions use real DOM geometry (bounding boxes, scroll metrics), not
// class names alone. Mobile nav is exercised at 320/360/375/390/430;
 // scroll behaviour at 390 (mobile) with a 1280 desktop spot-check.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const URL_ = process.env.APP_URL || 'http://localhost:4173'
const STORE = 'zero-job-ready-react-v1'
const curriculum = JSON.parse(fs.readFileSync(new URL('../../src/content/curriculum.json', import.meta.url), 'utf8'))
const firstTopic = curriculum[0].modules[0].topics[0]
const shots = fs.mkdtempSync(path.join(os.tmpdir(), 'ui02-ui06-'))
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
let passed = 0
const ok = (cond, msg) => { assert.ok(cond, msg); passed++; console.log('ok -', msg) }

const seedState = () => ({
  onboardingComplete: true,
  profile: { name: 'Scroll Tester' },
  notes: [
    { id: 'n1', title: 'Linked note one', body: 'First linked note body for local interaction checks and scrolling.', topicId: firstTopic.id, topicCode: firstTopic.code, createdAt: 1700000000000000, updatedAt: 1700000100000000 },
    { id: 'n2', title: 'Linked note two', body: 'Second linked note body for local interaction checks and scrolling.', topicId: firstTopic.id, topicCode: firstTopic.code, createdAt: 1700000000000000, updatedAt: 1700000200000000 },
  ],
  // Sessions across the coming week (Asia/Dhaka dates, matching the app's
  // todayISO) so the Plan screen is tall enough to scroll meaningfully.
  sessions: Array.from({ length: 14 }, (_, i) => {
    const d = new Date(Date.now() + ((i % 7) + (i >= 7 ? 7 : 0)) * 86400000 + 12 * 3600000)
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d)
    const p = (t) => parts.find((x) => x.type === t)?.value || ''
    return { id: `seed-${i}`, title: `Study session ${i + 1}`, date: `${p('year')}-${p('month')}-${p('day')}`, startTime: '09:00', minutes: 45, topicId: firstTopic.id, topicCode: firstTopic.code, trackId: 'fullstack', custom: true, done: false, status: 'upcoming', createdAt: 1700000000000000 }
  }),
})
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
async function seed(page) {
  await page.goto(URL_)
  await page.waitForSelector('.launch-welcome, .home-screen')
  await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [STORE, seedState()])
  await page.reload()
  await page.waitForSelector('.home-screen')
}
const navSel = (w, label) => `${w >= 940 ? '.side-nav' : '.mobile-nav'} button:has-text("${label}")`
async function navTo(page, label) {
  await page.locator(navSel(page.vw, label)).first().click()
  await page.waitForTimeout(300)
}
const scrollPos = (page) => page.evaluate(() => {
  const m = document.querySelector('.main-column')
  return { top: m.scrollTop, max: m.scrollHeight - m.clientHeight }
})
async function scrollTo(page, y) {
  await page.evaluate((v) => { document.querySelector('.main-column').scrollTop = v }, y)
  await page.waitForTimeout(200)
  return scrollPos(page)
}

// ---------- UI-02: mobile bottom navigation geometry at every width ----------
console.log('== UI-02 mobile navigation ==')
const LABELS = ['Home', 'Plan', 'Syllabus', 'Notes', 'Progress']
for (const [w, h] of [[320, 568], [360, 640], [375, 667], [390, 844], [430, 932]]) {
  const { context, page } = await newPage(w, h)
  await seed(page)
  await page.waitForSelector('.mobile-nav')
  const texts = await page.locator('.mobile-nav button span').allInnerTexts()
  ok(LABELS.every((l) => texts.map((t) => t.trim()).includes(l)), `${w}: all five primary labels present (${texts.map((t) => t.trim()).join('/')})`)
  const navBox0 = await page.locator('.mobile-nav').boundingBox()
  let widthsAtHome = null
  for (const label of LABELS) {
    await navTo(page, label)
    const geo = await page.evaluate(() => {
      const nav = document.querySelector('.mobile-nav')
      const btns = [...nav.querySelectorAll('button')].map((b) => {
        const r = b.getBoundingClientRect()
        const span = b.querySelector('span')
        const sr = span.getBoundingClientRect()
        const svg = b.querySelector('svg')?.getBoundingClientRect()
        return {
          label: span.textContent.trim(), x: r.x, y: r.y, w: r.width, h: r.height,
          sx: sr.x, sy: sr.y, sw: sr.width, sh: sr.height,
          overflowX: span.scrollWidth > span.clientWidth + 1, overflowY: span.scrollHeight > span.clientHeight + 1,
          svgH: svg?.height || 0, active: b.classList.contains('active'), current: b.getAttribute('aria-current'),
        }
      })
      return { navW: nav.clientWidth, navScrollW: nav.scrollWidth, items: btns }
    })
    const es = geo.items.filter((i) => i.label === label)
    ok(es.length === 1 && es[0].active && es[0].current === 'page', `${w}: ${label} is the single active item (aria-current)`)
    const e = es[0]
    ok(e.sy >= e.y && e.sy + e.sh <= e.y + e.h + 0.5, `${w}: active ${label} label fully inside button vertically (span ${e.y + e.h - (e.sy + e.sh)}px spare)`)
    ok(!e.overflowX && !e.overflowY, `${w}: active ${label} label not clipped (scroll ${e})`.slice(0, 120))
    ok(e.svgH <= 40, `${w}: active ${label} icon box ${e.svgH}px within dock budget`)
    ok(geo.items.every((i) => i.w >= 44 && i.h >= 44), `${w}: every nav target >=44px on ${label} screen`)
    ok(geo.items.every((i) => i.sh >= 10), `${w}: every label has readable height on ${label} screen`)
    const sorted = [...geo.items].sort((a, b2) => a.x - b2.x)
    ok(sorted.every((it, i) => i === 0 || it.x >= sorted[i - 1].x + sorted[i - 1].w - 0.5), `${w}: items do not overlap on ${label} screen`)
    ok(geo.navScrollW <= geo.navW + 1, `${w}: no horizontal overflow inside dock on ${label} screen`)
    if (label === 'Home') widthsAtHome = geo.items.map((i) => Math.round(i.w))
    if (label === 'Plan' && widthsAtHome) {
      const wp = geo.items.map((i) => Math.round(i.w))
      ok(JSON.stringify(wp) === JSON.stringify(widthsAtHome), `${w}: item widths stable between active states (${widthsAtHome} vs ${wp})`)
    }
  }
  const navBox1 = await page.locator('.mobile-nav').boundingBox()
  ok(Math.abs(navBox1.height - navBox0.height) <= 1, `${w}: dock height stable across active switches (${navBox0.height}px)`)
  await navTo(page, 'Home')
  await page.screenshot({ path: path.join(shots, `ui02-${w}.png`) })
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- UI-06: scroll reset on primary route change only ----------
console.log('== UI-06 scroll behaviour (390px) ==')
{
  const { context, page } = await newPage(390, 640)
  await seed(page)
  const home = await scrollPos(page)
  ok(home.max > 150, `UI-06: home is scrollable (max ${Math.round(home.max)}px)`)
  let pos = await scrollTo(page, 500)
  ok(pos.top > 150, `UI-06 setup: scrolled home to ${pos.top}px (clamped to content)`)
  // Same-route tap preserves scroll (not a destination change).
  const beforeTap = (await scrollTo(page, 300)).top
  await page.locator('.mobile-nav button:has-text("Home")').click()
  await page.waitForTimeout(300)
  pos = await scrollPos(page)
  ok(pos.top === beforeTap, `UI-06: tapping current screen does not reset scroll (${pos.top}px)`)
  // Primary destination change resets to top.
  await navTo(page, 'Plan')
  await page.waitForSelector('.plan-screen')
  pos = await scrollPos(page)
  ok(pos.top === 0, `UI-06: Home->Plan opens at top (${pos.top}px)`)
  // Local interaction (week switch) while scrolled preserves position.
  const beforeWeek = (await scrollTo(page, 300)).top
  ok(beforeWeek > 0, `UI-06 setup: plan scrolled to ${beforeWeek}px`)
  await page.locator('[aria-label="Next week"]').click()
  await page.waitForTimeout(400)
  pos = await scrollPos(page)
  ok(pos.top === beforeWeek, `UI-06: week switch (local) preserves scroll (${pos.top}px)`)
  await navTo(page, 'Progress')
  await page.waitForSelector('.analytics')
  pos = await scrollPos(page)
  ok(pos.top === 0, `UI-06: Plan->Progress opens at top (${pos.top}px)`)
  // Notes: local filter toggle while scrolled preserves position.
  await navTo(page, 'Notes')
  await page.waitForSelector('.notes-screen')
  pos = await scrollPos(page)
  ok(pos.top === 0, `UI-06: ->Notes opens at top (${pos.top}px)`)
  const notesMax = await scrollPos(page)
  if (notesMax.max > 150) {
    await scrollTo(page, 150)
    await page.locator('.note-filter-toggle').click()
    await page.waitForTimeout(300)
    pos = await scrollPos(page)
    ok(pos.top === 150, `UI-06: filter toggle (local) preserves scroll (${pos.top}px)`)
  } else console.log(`ok-skip - notes screen not tall enough for filter-toggle scroll check (max ${Math.round(notesMax.max)}px)`)
  // Syllabus: accordion toggle while scrolled preserves position.
  await navTo(page, 'Syllabus')
  await page.waitForSelector('.curriculum-tools')
  pos = await scrollPos(page)
  ok(pos.top === 0, `UI-06: ->Syllabus opens at top (${pos.top}px)`)
  await page.locator('.phase-trigger').first().click()
  await page.waitForSelector('.topic-open')
  const beforeAcc = (await scrollTo(page, 120)).top
  ok(beforeAcc > 0, `UI-06 setup: syllabus scrolled to ${beforeAcc}px`)
  // Expanding a lower phase is a local interaction: no route change, no reset.
  // Dispatch without scroll-into-view so the test itself doesn't move scroll.
  await page.locator('.phase-trigger').nth(1).evaluate((el) => el.click())
  await page.waitForTimeout(400)
  pos = await scrollPos(page)
  ok(pos.top === beforeAcc, `UI-06: accordion toggle (local) preserves scroll (${pos.top}px)`)
  // Direct destination: opening a topic hub starts at the hub top.
  await page.locator('.phase-trigger').first().click()
  await page.waitForSelector('.topic-open')
  await page.locator('.topic-open').first().click()
  await page.waitForSelector('.topic-hub')
  pos = await scrollPos(page)
  ok(pos.top === 0, `UI-06: direct topic open starts at hub top (${pos.top}px)`)
  // History: Back returns to syllabus at top; Forward returns to hub at top.
  await page.goBack()
  await page.waitForTimeout(500)
  ok(/#\/curriculum/.test(page.url()), 'UI-06: Back returns to syllabus route')
  pos = await scrollPos(page)
  ok(pos.top === 0, `UI-06: Back destination starts at top (${pos.top}px)`)
  await page.goForward()
  await page.waitForTimeout(500)
  await page.waitForSelector('.topic-hub')
  pos = await scrollPos(page)
  ok(pos.top === 0, `UI-06: Forward destination starts at top (${pos.top}px)`)
  // Primary Back across screens: scrolled Plan -> Progress -> Back lands Plan at top.
  await page.locator('.mobile-nav button:has-text("Plan")').click()
  await page.waitForSelector('.plan-screen')
  await scrollTo(page, 400)
  await navTo(page, 'Progress')
  await page.waitForSelector('.analytics')
  await page.goBack()
  await page.waitForTimeout(500)
  await page.waitForSelector('.plan-screen')
  pos = await scrollPos(page)
  ok(pos.top === 0, `UI-06: history Back to Plan starts at top (${pos.top}px)`)
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- UI-06: fresh direct-route entry + desktop spot-check ----------
console.log('== UI-06 direct entry & desktop ==')
{
  const { context, page } = await newPage(390, 844)
  await page.goto(`${URL_}#/plan`)
  await page.waitForSelector('.launch-welcome, .home-screen')
  await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [STORE, seedState()])
  await page.reload()
  await page.waitForSelector('.plan-screen')
  const pos = await scrollPos(page)
  ok(pos.top === 0, `UI-06: fresh direct #/plan entry starts at top (${pos.top}px)`)
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}
{
  const { context, page } = await newPage(1366, 700)
  await seed(page)
  let pos = await scrollTo(page, 500)
  ok(pos.top > 50, `UI-06 desktop: scrolled home to ${pos.top}px (clamped to content)`)
  await navTo(page, 'Plan')
  await page.waitForSelector('.plan-screen')
  pos = await scrollPos(page)
  ok(pos.top === 0, `UI-06 desktop: sidebar navigation resets scroll (${pos.top}px)`)
  ok(await page.locator('.side-nav').isVisible(), 'desktop sidebar visible and functional')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

console.log(`\nui02-ui06-verify: ${passed} checks passed; screenshots in ${shots}`)
await browser.close()
