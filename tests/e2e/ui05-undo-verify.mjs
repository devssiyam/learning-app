// UI-05 regression suite (single Delete/Undo notification).
//
// Defect: session deletion fired BOTH a sonner toast ("Session removed ·
// Undo is available…") and the separate .undo-banner recovery bar for the
// same action; at mobile widths the toast (bottom) and banner overlap, and
// the banner's long text squeezed beside the Undo button wraps into many
// narrow lines at 320px. Fix: the undo banner is the single notification
// for undoable actions (no duplicate toast), and at narrow widths it stacks
// message over a full-width Undo button. Deletion/Undo behaviour, the
// 8-second window, and persistence are unchanged.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const URL_ = process.env.APP_URL || 'http://localhost:4173'
const STORE = 'zero-job-ready-react-v1'
const curriculum = JSON.parse(fs.readFileSync(new URL('../../src/content/curriculum.json', import.meta.url), 'utf8'))
const t1 = curriculum[0].modules[0].topics[0]
const todayDhaka = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
const addDays = (iso, d) => { const x = new Date(`${iso}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10) }
const TODAY = todayDhaka()
const A = { id: 'sess-alpha', title: 'Undo Alpha', date: TODAY, startTime: '09:00', minutes: 45, custom: true, done: false, status: 'upcoming', createdAt: 1797000000000 }
const B = { id: 'sess-beta', title: 'Undo Beta', date: TODAY, startTime: '11:00', minutes: 45, custom: true, done: false, status: 'upcoming', createdAt: 1797000000000 }
const NOTE = { id: 'note-ui05', title: 'UI05 note', body: 'note body', topicId: t1.id, topicCode: t1.code, createdAt: 1797000000000, updatedAt: 1797000000000 }
const shots = fs.mkdtempSync(path.join(os.tmpdir(), 'ui05-'))
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
let passed = 0
const ok = (cond, msg) => { assert.ok(cond, msg); passed++; console.log('ok -', msg) }

async function newPage(w, h, clockMonday = false) {
  const context = await browser.newContext({ viewport: { width: w, height: h } })
  const page = await context.newPage()
  page.setDefaultTimeout(12000)
  if (clockMonday) await page.clock.install({ time: new Date('2026-12-14T06:00:00Z') })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.trackErrors = () => errors
  page.vw = w
  return { context, page }
}
const readState = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), STORE)
async function seed(page, { sessions = [A, B], notes = [], dailyMinutes = 180 } = {}) {
  await page.goto(URL_)
  await page.waitForSelector('.launch-welcome, .home-screen')
  await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [STORE, {
    onboardingComplete: true, theme: 'dark',
    profile: { name: 'Tester', dailyMinutes, availableDays: [0, 1, 2, 3, 4, 5, 6], restDays: [], startDate: TODAY },
    topics: {}, subs: {}, reviewNeeded: {}, confidence: {}, subtopicProgress: {}, sessions, notes, resources: [],
  }])
  await page.reload()
  await page.waitForSelector('.home-screen')
}
const nav = (page, label) => page.locator(page.vw >= 940 ? `.side-nav button:has-text("${label}")` : `.mobile-nav button:has-text("${label}")`).first().click()
async function deleteSession(page, title) {
  await page.locator(`button[aria-label="Actions for ${title}"]`).first().click()
  await page.waitForTimeout(300)
  await page.locator('.mini-menu [role="menuitem"]:has-text("Remove")').first().click()
  await page.waitForTimeout(450)
}
const bannerInfo = (page) => page.evaluate(() => {
  const banners = [...document.querySelectorAll('.undo-banner')]
  const b = banners[0]
  if (!b) return { count: 0 }
  const r = b.getBoundingClientRect()
  const btn = b.querySelector('button')
  const br = btn?.getBoundingClientRect()
  const span = b.querySelector('span')
  const sr = span?.getBoundingClientRect()
  return {
    count: banners.length, text: b.innerText.replace(/\s+/g, ' ').trim(),
    x: r.x, y: r.y, w: r.width, h: r.height,
    btn: br && { x: br.x, y: br.y, w: br.width, h: br.height, text: btn.textContent.trim() },
    spanW: sr?.width,
    overflow: document.documentElement.scrollWidth <= innerWidth + 1,
  }
})
const toastTexts = (page) => page.locator('[data-sonner-toast]').allInnerTexts().then((a) => a.map((t) => t.replace(/\s+/g, ' ').trim())).catch(() => [])
const viewPad = (page) => page.evaluate(() => getComputedStyle(document.querySelector('.view-area')).paddingBottom)

// ---------- Main flow per width: one notification, geometry, Undo restores ----------
console.log('== UI-05 single notification + Undo restore (widths) ==')
for (const [w, h] of [[320, 568], [360, 640], [375, 667], [390, 844], [430, 932], [1280, 900]]) {
  const { context, page } = await newPage(w, h)
  await seed(page)
  await nav(page, 'Plan'); await page.waitForSelector('.plan-screen'); await page.waitForTimeout(300)
  await deleteSession(page, A.title)
  const info = await bannerInfo(page)
  ok(info.count === 1, `${w}px: exactly one undo banner after deletion (got ${info.count})`)
  ok(/Session removed/.test(info.text) && /Undo available for 8 seconds/.test(info.text), `${w}px: banner carries the deletion message + Undo availability (got "${info.text}")`)
  const toasts = await toastTexts(page)
  ok(!toasts.some((t) => /Session removed/.test(t)), `${w}px: NO duplicate toast for the same deletion (toasts=${JSON.stringify(toasts)})`)
  ok(info.x >= -1 && info.x + info.w <= w + 1 && info.y >= 0, `${w}px: banner inside viewport (x=${Math.round(info.x)} w=${Math.round(info.w)} h=${Math.round(info.h)})`)
  ok(info.btn && info.btn.x >= info.x - 1 && info.btn.x + info.btn.w <= info.x + info.w + 1 && info.btn.y >= info.y - 1 && info.btn.y + info.btn.h <= info.y + info.h + 1 && info.btn.text === 'Undo', `${w}px: Undo button fully inside banner, no overlap (btn=${JSON.stringify(info.btn)})`)
  ok(info.btn.h >= 40, `${w}px: Undo comfortably tappable (height ${Math.round(info.btn.h)}px)`)
  if (w === 320) ok(info.btn.w >= 240, `320px: message stacks full-width above Undo (btn w=${Math.round(info.btn.w)}, span w=${Math.round(info.spanW)})`)
  ok(info.overflow, `${w}px: no horizontal overflow`)
  if (w === 320) await page.screenshot({ path: path.join(shots, 'ui05-delete-320.png') })
  if (w === 1280) await page.screenshot({ path: path.join(shots, 'ui05-delete-1280.png') })
  await page.locator('.undo-banner button').click()
  await page.waitForTimeout(400)
  const st = await readState(page)
  const restored = st.sessions.find((s) => s.id === A.id)
  ok(restored && restored.date === A.date && restored.startTime === A.startTime && restored.minutes === A.minutes && restored.title === A.title, `${w}px: Undo restores the exact deleted session (persisted)`)
  ok((await bannerInfo(page)).count === 0, `${w}px: banner dismissed after Undo`)
  await page.reload(); await page.waitForSelector('.app-shell'); await page.waitForTimeout(250)
  ok((await readState(page)).sessions.some((s) => s.id === A.id), `${w}px: restored session survives reload`)
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- Repeated deletions: single banner, latest association ----------
console.log('== UI-05 repeated deletions ==')
{
  const { context, page } = await newPage(390, 844)
  await seed(page)
  await nav(page, 'Plan'); await page.waitForSelector('.plan-screen'); await page.waitForTimeout(300)
  await deleteSession(page, A.title)
  await deleteSession(page, B.title)
  const info = await bannerInfo(page)
  ok(info.count === 1, `repeated: still exactly one banner (got ${info.count})`)
  const toasts = await toastTexts(page)
  ok(!toasts.some((t) => /Session removed/.test(t)), `repeated: no stacked duplicate toasts (got ${JSON.stringify(toasts)})`)
  await page.locator('.undo-banner button').click()
  await page.waitForTimeout(400)
  const ids = (await readState(page)).sessions.map((s) => s.id).sort()
  assert.deepEqual(ids, [B.id])
  ok(true, 'repeated: Undo restores the most recently deleted session (existing single-level Undo semantics)')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- Note deletion shares the single banner ----------
console.log('== UI-05 note deletion ==')
{
  const { context, page } = await newPage(390, 844)
  await seed(page, { sessions: [], notes: [NOTE] })
  await nav(page, 'Notes'); await page.waitForTimeout(400)
  await page.locator('[aria-label="Actions for UI05 note"]').click()
  await page.waitForTimeout(300)
  await page.locator('.mini-menu [role="menuitem"]:has-text("Delete Note")').click()
  await page.waitForTimeout(450)
  const info = await bannerInfo(page)
  ok(info.count === 1 && /Note deleted/.test(info.text), `note: single banner with deletion message (got cnt=${info.count} "${info.text}")`)
  ok(!(await toastTexts(page)).some((t) => /Note deleted/.test(t)), 'note: no duplicate toast')
  await page.locator('.undo-banner button').click()
  await page.waitForTimeout(400)
  ok((await readState(page)).notes.some((n) => n.id === NOTE.id && n.title === NOTE.title), 'note: Undo restores the note (persisted)')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- Reschedule: single banner, no duplicate success toast ----------
console.log('== UI-05 reschedule single notification ==')
{
  const { context, page } = await newPage(390, 844)
  await seed(page, { sessions: [A] })
  await nav(page, 'Plan'); await page.waitForSelector('.plan-screen'); await page.waitForTimeout(300)
  await page.locator(`button[aria-label="Actions for ${A.title}"]`).click()
  await page.waitForTimeout(300)
  await page.locator('.mini-menu [role="menuitem"]:has-text("Choose custom date")').click()
  await page.waitForSelector('.reschedule-dialog')
  await page.locator('.reschedule-dialog .onboarding-next').click()
  await page.waitForTimeout(500)
  const info = await bannerInfo(page)
  const expectedDate = addDays(TODAY, 1)
  ok(info.count === 1 && /Session rescheduled/.test(info.text), `reschedule: single banner announces the move (got cnt=${info.count} "${info.text}")`)
  ok(!(await toastTexts(page)).some((t) => /Session rescheduled/.test(t)), 'reschedule: no duplicate success toast overlapping the banner')
  const moved = (await readState(page)).sessions.find((s) => s.id === A.id)
  ok(moved && moved.date === expectedDate, `reschedule: session moved to tomorrow (got ${moved?.date})`)
  await page.locator('.undo-banner button').click()
  await page.waitForTimeout(400)
  const restored = (await readState(page)).sessions.find((s) => s.id === A.id)
  ok(restored && restored.date === A.date, 'reschedule: Undo restores the original date')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- Expiry: after 8s banner gone, deletion stands (fake clock) ----------
console.log('== UI-05 expiry (8s window) ==')
{
  const { context, page } = await newPage(390, 844, true)
  const mon = { ...A, date: '2026-12-14' }
  await seed(page, { sessions: [mon] })
  await nav(page, 'Plan'); await page.waitForSelector('.plan-screen'); await page.waitForTimeout(300)
  const basePad = await viewPad(page)
  await deleteSession(page, A.title)
  ok((await bannerInfo(page)).count === 1, 'expiry: banner present right after deletion')
  ok((await viewPad(page)) === '232px', `expiry: Plan padding is 232px while banner visible (baseline ${basePad})`)
  await page.clock.fastForward(8100)
  await page.waitForFunction(() => !document.querySelector('.undo-banner'))
  ok(true, 'expiry: banner auto-dismisses after the existing 8-second window')
  ok((await viewPad(page)) === basePad, `expiry: extra padding removed when banner expires (back to baseline ${basePad})`)
  ok((await readState(page)).sessions.length === 0, 'expiry: deletion stands without Undo (persisted)')
  await page.reload(); await page.waitForSelector('.app-shell'); await page.waitForTimeout(250)
  const st = await readState(page)
  ok(st.sessions.length === 0 && (await bannerInfo(page)).count === 0, 'expiry: deleted state survives reload, no stale banner')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- Rebalance: banner carries the actual moved-session count ----------
console.log('== UI-05 rebalance count in banner ==')
const mkSess = (id, title, start) => ({ id, title, date: TODAY, startTime: start, minutes: 45, custom: true, done: false, status: 'upcoming', createdAt: 1797000000000 })
async function runRebalance(page, sessions, expectCount, expectedWord) {
  await seed(page, { sessions, dailyMinutes: 90 })
  await nav(page, 'Plan'); await page.waitForSelector('.plan-screen'); await page.waitForTimeout(300)
  await page.waitForSelector('.day-load-alert'); await page.waitForTimeout(200)
  await page.locator('.day-load-alert button:has-text("Rebalance")').click()
  await page.waitForSelector('.rebalance-dialog'); await page.waitForTimeout(300)
  const listed = await page.locator('.rebalance-list article').count()
  ok(listed === expectCount, `rebalance: preview lists ${expectCount} actual move(s) (got ${listed})`)
  await page.locator('.rebalance-dialog .onboarding-next').click()
  await page.waitForTimeout(500)
  const info = await bannerInfo(page)
  ok(info.count === 1 && info.text.includes(`Day rebalanced · ${expectCount} ${expectedWord} moved`), `rebalance: single banner shows the actual moved count (got cnt=${info.count} "${info.text}")`)
  ok(!(await toastTexts(page)).some((t) => /rebalanced/i.test(t)), 'rebalance: no duplicate toast')
  return info
}
{
  const { context, page } = await newPage(390, 844)
  const five = [mkSess('r1', 'Reb One', '09:00'), mkSess('r2', 'Reb Two', '10:00'), mkSess('r3', 'Reb Three', '11:00'), mkSess('r4', 'Reb Four', '12:00'), mkSess('r5', 'Reb Five', '13:00')]
  await runRebalance(page, five, 3, 'sessions')
  let st = await readState(page)
  ok(['r3', 'r4', 'r5'].every((id) => { const s = st.sessions.find((x) => x.id === id); return s && s.date !== TODAY && s.status === 'rescheduled' }) && ['r1', 'r2'].every((id) => st.sessions.find((x) => x.id === id)?.date === TODAY), 'rebalance: exactly the 3 overflow sessions moved, others untouched (persisted)')
  await page.locator('.undo-banner button').click(); await page.waitForTimeout(400)
  st = await readState(page)
  ok(five.every((orig) => { const s = st.sessions.find((x) => x.id === orig.id); return s && s.date === orig.date && s.startTime === orig.startTime }), 'rebalance: Undo restores all moved sessions to their original date/time (persisted)')
  ok((await bannerInfo(page)).count === 0, 'rebalance: banner dismissed after Undo')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}
{
  const { context, page } = await newPage(390, 844)
  const three = [mkSess('s1', 'Reb Single A', '09:00'), mkSess('s2', 'Reb Single B', '10:00'), mkSess('s3', 'Reb Single C', '11:00')]
  const info = await runRebalance(page, three, 1, 'session')
  ok(!/1 sessions/.test(info.text), `rebalance singular: correct singular wording (got "${info.text}")`)
  await page.locator('.undo-banner button').click(); await page.waitForTimeout(400)
  const st = await readState(page)
  ok(three.every((orig) => st.sessions.find((x) => x.id === orig.id)?.date === TODAY), 'rebalance singular: Undo restores the moved session')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- 320x568: banner visible, but remaining-row controls stay accessible ----------
console.log('== UI-05 320px banner obstruction ==')
{
  const { context, page } = await newPage(320, 568)
  await seed(page)
  await nav(page, 'Plan'); await page.waitForSelector('.plan-screen'); await page.waitForTimeout(300)
  const basePad = await viewPad(page)
  await deleteSession(page, A.title)
  ok((await viewPad(page)) === '232px', `320px obstruct: Plan bottom padding is 232px while banner visible (baseline ${basePad})`)
  const geo = () => page.evaluate(() => {
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, bottom: b.bottom } }
    const banner = document.querySelector('.undo-banner')
    const navEl = document.querySelector('.mobile-nav')
    const card = [...document.querySelectorAll('.plan-session')].find((el) => el.textContent.includes('Undo Beta'))
    const done = card?.querySelector('button[aria-label="Complete Undo Beta"]')
    const dots = document.querySelector('button[aria-label="Actions for Undo Beta"]')
    const dr = dots?.getBoundingClientRect()
    const hitEl = dr ? document.elementFromPoint(dr.x + dr.width / 2, dr.y + dr.height / 2) : null
    return {
      banner: r(banner), nav: r(navEl), done: r(done), dots: r(dots),
      dotsHit: !hitEl ? 'null' : (hitEl === dots || dots?.contains(hitEl)) ? 'HITTABLE' : `${hitEl.tagName}.${hitEl.className}`,
    }
  })
  const overlaps = (a, b) => !!a && !!b && a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
  const before = await geo()
  ok(before.banner && before.banner.bottom <= before.nav.y - 4 && before.banner.y >= 0, `320px obstruct: complete banner visible above bottom nav (banner ${Math.round(before.banner.y)}..${Math.round(before.banner.bottom)}, nav top ${Math.round(before.nav.y)})`)
  ok(overlaps(before.dots, before.banner), '320px obstruct: precondition — at rest position the remaining row actions sit behind the fixed banner zone')
  // Simulate the user scrolling the content up (swipe): with the banner
  // visible there must now be enough scroll room to uncover the row.
  await page.evaluate(() => { const mc = document.querySelector('.main-column'); mc.scrollTop = mc.scrollHeight })
  await page.waitForTimeout(300)
  const after = await geo()
  ok(after.done && after.done.bottom <= after.banner.y + 1, `320px obstruct: after scrolling up, Complete toggle clears the banner (bottom ${Math.round(after.done?.bottom ?? -1)} <= banner top ${Math.round(after.banner.y)})`)
  ok(after.dots && after.dots.bottom <= after.banner.y + 1, `320px obstruct: after scrolling up, Actions button clears the banner (bottom ${Math.round(after.dots?.bottom ?? -1)} <= banner top ${Math.round(after.banner.y)})`)
  ok(after.dotsHit === 'HITTABLE', `320px obstruct: Actions button is the hit target at its center (hit=${after.dotsHit})`)
  await page.locator('button[aria-label="Actions for Undo Beta"]').click()
  await page.waitForSelector('.mini-menu')
  ok(true, '320px obstruct: real click on remaining-row Actions opens its menu while the banner is visible')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(250)
  await page.screenshot({ path: path.join(shots, 'ui05-obstruct-320.png') })
  await page.locator('.undo-banner button').click()
  await page.waitForTimeout(400)
  ok((await readState(page)).sessions.some((s) => s.id === A.id), '320px obstruct: Undo still restores the deleted session afterwards')
  ok((await viewPad(page)) === basePad, `320px obstruct: extra padding removed once banner dismissed (back to baseline ${basePad})`)
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- Plan-only padding scope at 360/390 (Notes must not inherit it) ----------
console.log('== UI-05 Plan-only banner padding scope ==')
for (const [w, h] of [[360, 640], [390, 844]]) {
  const { context, page } = await newPage(w, h)
  await seed(page)
  await nav(page, 'Plan'); await page.waitForSelector('.plan-screen'); await page.waitForTimeout(300)
  const basePad = await viewPad(page)
  await deleteSession(page, A.title)
  ok((await bannerInfo(page)).count === 1, `${w}px pad-scope: banner visible after deletion`)
  ok((await viewPad(page)) === '232px', `${w}px pad-scope: Plan gets 232px bottom padding while banner visible (baseline ${basePad})`)
  await page.locator('.undo-banner button').click(); await page.waitForTimeout(400)
  ok((await viewPad(page)) === basePad, `${w}px pad-scope: padding removed after banner dismissed (back to ${basePad})`)
  ok((await readState(page)).sessions.some((s) => s.id === A.id), `${w}px pad-scope: Undo behaviour preserved`)
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- Notes at 320: visible banner, but NO Plan-specific padding ----------
console.log('== UI-05 Notes screen padding unaffected ==')
{
  const { context, page } = await newPage(320, 568)
  await seed(page, { sessions: [], notes: [NOTE] })
  await nav(page, 'Notes'); await page.waitForTimeout(400)
  const basePad = await viewPad(page)
  const baseScrollH = await page.evaluate(() => document.querySelector('.main-column').scrollHeight)
  await page.locator('[aria-label="Actions for UI05 note"]').click()
  await page.waitForTimeout(300)
  await page.locator('.mini-menu [role="menuitem"]:has-text("Delete Note")').click()
  await page.waitForTimeout(450)
  const info = await bannerInfo(page)
  ok(info.count === 1 && /Note deleted/.test(info.text), `notes320: single banner for note deletion (got cnt=${info.count} "${info.text}")`)
  const pad = await viewPad(page)
  ok(pad === basePad && pad !== '232px', `notes320: NO Plan-specific 232px padding on Notes while banner visible (pad=${pad}, baseline=${basePad})`)
  await page.locator('.undo-banner button').click(); await page.waitForTimeout(400)
  ok((await readState(page)).notes.some((n) => n.id === NOTE.id), 'notes320: Undo restores the note')
  const afterScrollH = await page.evaluate(() => document.querySelector('.main-column').scrollHeight)
  ok((await viewPad(page)) === basePad && afterScrollH === baseScrollH, `notes320: Notes layout/scroll unchanged after Undo (pad=${await viewPad(page)}, scrollH ${baseScrollH}->${afterScrollH})`)
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

console.log(`\nui05-undo-verify: ${passed} checks passed; screenshots in ${shots}`)
await browser.close()
