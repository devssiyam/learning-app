// Stage 3C regression suite: UI-10 (Add Session Duration visibility),
// UI-12 (duration slider touch target), UI-21 (Rebalance/Auto-plan
// confirmation labels).
//
// UI-10 (reproduced pre-fix at 320x568/360x640): .dialog-form was capped
// at 55svh with overflow:auto, leaving the Duration slider fully below
// the form's visible box with no scroll affordance. Fix (mobile sheet):
// the session dialog uses calc(100svh - 4px) and its form flexes to fill
// the sheet (actions pinned below), so Duration is visible without
// scrolling at the target viewports; thin scrollbar remains if the form
// ever overflows (conflict state).
// UI-12 (pre-fix): .range-input height was 5px (the visual track height),
// giving a ~5px touch target. Fix: 44px input box; native slim track and
// thumb rendering unchanged; min/max/step/value behaviour untouched.
// UI-21 (pre-fix at 320px): confirmation buttons had a fixed height and
// inherited overflow-wrap:anywhere — "Confirm rebalance (3)" clipped
// (scrollHeight 58 > clientHeight 52) and broke "rebalance" mid-word.
// Fix (<=480px, both dialogs): actions stack full-width, buttons grow
// with their label (min-height 44px), words wrap whole.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const URL_ = process.env.APP_URL || 'http://localhost:4173'
const STORE = 'zero-job-ready-react-v1'
const todayDhaka = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
const TODAY = todayDhaka()
const mk = (id, title, start, mins = 45) => ({ id, title, date: TODAY, startTime: start, minutes: mins, custom: true, done: false, status: 'upcoming', createdAt: 1797000000000 })
const shots = fs.mkdtempSync(path.join(os.tmpdir(), 's3c-'))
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
async function seed(page, { sessions = [], dailyMinutes = 180 } = {}) {
  await page.goto(URL_)
  await page.waitForSelector('.launch-welcome, .home-screen')
  await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [STORE, {
    onboardingComplete: true, theme: 'dark',
    profile: { name: 'Tester', dailyMinutes, availableDays: [0, 1, 2, 3, 4, 5, 6], restDays: [], startDate: TODAY },
    topics: {}, subs: {}, reviewNeeded: {}, confidence: {}, subtopicProgress: {}, sessions, notes: [], resources: [],
  }])
  await page.reload()
  await page.waitForSelector('.home-screen')
}
const nav = (page, label) => page.locator(page.vw >= 940 ? `.side-nav button:has-text("${label}")` : `.mobile-nav button:has-text("${label}")`).first().click()
async function openAddSession(page) {
  await page.locator('.home-add').first().click()
  await page.waitForSelector('.session-dialog'); await page.waitForTimeout(450)
}
// Geometry of the Duration label+slider relative to the dialog/form boxes.
async function durationGeo(page) {
  return page.evaluate(() => {
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, bottom: b.bottom } }
    const dlg = document.querySelector('.session-dialog')
    const form = dlg?.querySelector('.dialog-form')
    const slider = dlg?.querySelector('input.range-input')
    const label = [...(dlg?.querySelectorAll('.field-label') || [])].find((e) => e.textContent.includes('Duration'))
    const hint = dlg?.querySelector('.minutes-hint')?.textContent.trim()
    const fr = form?.getBoundingClientRect(), sr = slider?.getBoundingClientRect(), lr = label?.getBoundingClientRect(), dr = dlg?.getBoundingClientRect()
    const hit = (dy) => { if (!sr) return 'no-slider'; const t = document.elementFromPoint(sr.x + sr.width / 2, sr.y + sr.height / 2 + dy); return t === slider ? 'SLIDER' : t ? `${t.tagName.toLowerCase()}.${t.className}` : 'null' }
    const within = (inner, outer) => !!inner && !!outer && inner.y >= outer.y - 1 && inner.bottom <= outer.bottom + 1 && inner.x >= outer.x - 1 && inner.x + inner.width <= outer.x + outer.width + 1
    return {
      hint, formScrollH: form?.scrollHeight, formClientH: form?.clientHeight,
      slider: r(slider), sliderClientH: slider?.clientHeight,
      attrs: slider ? { min: slider.min, max: slider.max, step: slider.step, val: slider.value } : null,
      labelVisible: within(lr, fr) && within(lr, dr),
      sliderVisible: within(sr, fr) && within(sr, dr),
      hitCenter: hit(0), hitPlus18: hit(18), hitMinus18: hit(-18),
    }
  })
}
// Confirm-button label integrity: no clipping, no word broken across lines.
async function buttonIntegrity(page, sel) {
  return page.evaluate((s) => {
    const btn = document.querySelector(s)
    if (!btn) return { missing: true }
    const broken = []
    const walker = document.createTreeWalker(btn, NodeFilter.SHOW_TEXT)
    let n
    while ((n = walker.nextNode())) {
      const re = /\S+/g; let m
      while ((m = re.exec(n.textContent))) {
        const wr = document.createRange()
        wr.setStart(n, m.index); wr.setEnd(n, m.index + m[0].length)
        const rects = [...wr.getClientRects()].filter((x) => x.height > 0)
        if (rects.length > 1 && Math.abs(rects[0].y - rects[rects.length - 1].y) > 2) broken.push(m[0])
      }
    }
    const b = btn.getBoundingClientRect()
    return {
      label: btn.textContent.replace(/\s+/g, ' ').trim(),
      clientH: btn.clientHeight, scrollH: btn.scrollHeight, h: b.height, w: b.width,
      broken, wrap: getComputedStyle(btn).overflowWrap,
    }
  }, sel)
}

// ---------- UI-10: Duration discoverable without scrolling ----------
console.log('== UI-10 duration visibility ==')
for (const [w, h] of [[320, 568], [360, 640], [375, 667], [390, 844], [430, 932], [1280, 900]]) {
  const { context, page } = await newPage(w, h)
  await seed(page, { sessions: [mk('a', 'Probe A', '09:00')] })
  await openAddSession(page)
  const g = await durationGeo(page)
  ok(g.hint === '45 min' && g.attrs.val === '45', `${w}px UI-10: default duration preserved (hint="${g.hint}", value=${g.attrs.val})`)
  ok(g.labelVisible && g.sliderVisible, `${w}px UI-10: Duration label + slider fully visible without scrolling the form (form ${g.formScrollH}<=${g.formClientH})`)
  ok(g.formScrollH <= g.formClientH + 1, `${w}px UI-10: no hidden inner-scroll fold (scrollH=${g.formScrollH}, clientH=${g.formClientH})`)
  if (w === 320) await page.screenshot({ path: path.join(shots, 'ui10-addsession-320.png') })
  if (w === 1280) await page.screenshot({ path: path.join(shots, 'ui10-addsession-1280.png') })
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- UI-12: slider target, value semantics, editing ----------
console.log('== UI-12 slider usability ==')
for (const [w, h] of [[320, 568], [390, 844], [1280, 900]]) {
  const { context, page } = await newPage(w, h)
  await seed(page)
  await openAddSession(page)
  const g = await durationGeo(page)
  ok(g.attrs.min === '15' && g.attrs.max === '240' && g.attrs.step === '15', `${w}px UI-12: min/max/step unchanged (15/240/15)`)
  ok(g.sliderClientH >= 44, `${w}px UI-12: interaction box height >= 44px (got ${g.sliderClientH}px)`)
  ok(g.hitCenter === 'SLIDER' && g.hitPlus18 === 'SLIDER' && g.hitMinus18 === 'SLIDER', `${w}px UI-12: hit target extends ±18px around slider center (c=${g.hitCenter}, +18=${g.hitPlus18}, -18=${g.hitMinus18})`)
  const slider = page.locator('.session-dialog input.range-input')
  await slider.focus()
  await page.keyboard.press('ArrowRight')
  let g2 = await durationGeo(page)
  ok(g2.attrs.val === '60' && g2.hint === '60 min', `${w}px UI-12: ArrowRight +15 updates value and displayed duration (${g2.attrs.val}, "${g2.hint}")`)
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft')
  g2 = await durationGeo(page)
  ok(g2.attrs.val === '30' && g2.hint === '30 min', `${w}px UI-12: ArrowLeft steps back down (${g2.attrs.val}, "${g2.hint}")`)
  await slider.press('End')
  g2 = await durationGeo(page)
  ok(g2.attrs.val === '240', `${w}px UI-12: End reaches max 240 (${g2.attrs.val})`)
  await page.keyboard.press('ArrowRight')
  g2 = await durationGeo(page)
  ok(g2.attrs.val === '240', `${w}px UI-12: value clamps at max (${g2.attrs.val})`)
  // Pointer interaction on the track (real mouse click at ~75% width).
  const box = await slider.boundingBox()
  await page.mouse.click(box.x + box.width * 0.75, box.y + box.height / 2)
  await page.waitForTimeout(250)
  g2 = await durationGeo(page)
  const v = Number(g2.attrs.val)
  ok(v > 45 && v % 15 === 0 && v <= 240, `${w}px UI-12: track click sets a stepped value >45 (got ${v})`)
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- UI-10/12: edit duration and save a session with it ----------
console.log('== UI-10 edited duration persists on save ==')
{
  const { context, page } = await newPage(320, 568)
  await seed(page)
  await openAddSession(page)
  const slider = page.locator('.session-dialog input.range-input')
  await slider.focus()
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight')
  const g = await durationGeo(page)
  ok(g.attrs.val === '90' && g.hint === '90 min', `save-flow: duration edited to 90 before save (${g.attrs.val}, "${g.hint}")`)
  await page.locator('#sessionTitle').fill('UI10 duration session')
  await page.locator('.session-dialog button:has-text("Add to plan")').click()
  await page.waitForTimeout(500)
  const saved = (await readState(page)).sessions.find((s) => s.title === 'UI10 duration session')
  ok(saved && saved.minutes === 90 && saved.date === TODAY, `save-flow: saved session carries the edited 90 min duration (got ${saved?.minutes} min on ${saved?.date})`)
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- UI-21: Rebalance confirmation label ----------
console.log('== UI-21 rebalance confirm ==')
for (const [w, h] of [[320, 568], [390, 844], [1280, 900]]) {
  const { context, page } = await newPage(w, h)
  const five = [mk('r1', 'Reb One', '09:00'), mk('r2', 'Reb Two', '10:00'), mk('r3', 'Reb Three', '11:00'), mk('r4', 'Reb Four', '12:00'), mk('r5', 'Reb Five', '13:00')]
  await seed(page, { sessions: five, dailyMinutes: 90 })
  await nav(page, 'Plan'); await page.waitForSelector('.plan-screen'); await page.waitForTimeout(300)
  await page.waitForSelector('.day-load-alert'); await page.waitForTimeout(200)
  await page.locator('.day-load-alert button:has-text("Rebalance")').click()
  await page.waitForSelector('.rebalance-dialog'); await page.waitForTimeout(400)
  const bi = await buttonIntegrity(page, '.rebalance-dialog .onboarding-next')
  ok(bi.label === 'Confirm rebalance (3)', `${w}px UI-21 rebalance: complete label present (got "${bi.label}")`)
  ok(bi.scrollH <= bi.clientH + 1, `${w}px UI-21 rebalance: label not clipped (scrollH=${bi.scrollH} <= clientH=${bi.clientH})`)
  ok(bi.broken.length === 0, `${w}px UI-21 rebalance: no word broken mid-word (broken=${JSON.stringify(bi.broken)})`)
  ok(bi.h >= 44, `${w}px UI-21 rebalance: comfortable touch target height (got ${Math.round(bi.h)}px)`)
  if (w === 320) {
    // Scroll the dialog so the actions are in view, then confirm for real.
    await page.evaluate(() => { const d = document.querySelector('.rebalance-dialog'); d.scrollTop = d.scrollHeight })
    await page.waitForTimeout(300)
    await page.screenshot({ path: path.join(shots, 'ui21-rebalance-320.png') })
  }
  await page.locator('.rebalance-dialog .onboarding-next').click()
  await page.waitForTimeout(500)
  const st = await readState(page)
  const moved = st.sessions.filter((s) => ['r3', 'r4', 'r5'].includes(s.id) && s.date !== TODAY && s.status === 'rescheduled')
  ok(moved.length === 3, `${w}px UI-21 rebalance: confirmation still performs the rebalance (3 moved, persisted)`)
  ok(await page.locator('.undo-banner').count() === 1, `${w}px UI-21 rebalance: single undo notification after confirm`)
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- UI-21: Auto-plan confirmation label ----------
console.log('== UI-21 auto-plan confirm ==')
for (const [w, h] of [[320, 568], [390, 844], [1280, 900]]) {
  const { context, page } = await newPage(w, h)
  await seed(page)
  await nav(page, 'Plan'); await page.waitForSelector('.plan-screen'); await page.waitForTimeout(300)
  await page.locator('button:has-text("Auto-plan")').first().click()
  await page.waitForSelector('.action-preview-dialog'); await page.waitForTimeout(400)
  const proposed = await page.locator('.action-preview-dialog .first-week-preview article').count()
  const bi = await buttonIntegrity(page, '.action-preview-dialog .onboarding-next')
  ok(new RegExp(`^Confirm and add ${proposed}$`).test(bi.label), `${w}px UI-21 auto-plan: complete label matches proposed count (got "${bi.label}", proposed ${proposed})`)
  ok(bi.scrollH <= bi.clientH + 1, `${w}px UI-21 auto-plan: label not clipped (scrollH=${bi.scrollH} <= clientH=${bi.clientH})`)
  ok(bi.broken.length === 0, `${w}px UI-21 auto-plan: no word broken mid-word (broken=${JSON.stringify(bi.broken)})`)
  ok(bi.h >= 44, `${w}px UI-21 auto-plan: comfortable touch target height (got ${Math.round(bi.h)}px)`)
  if (w === 320) {
    await page.evaluate(() => { const d = document.querySelector('.action-preview-dialog'); d.scrollTop = d.scrollHeight })
    await page.waitForTimeout(300)
    await page.screenshot({ path: path.join(shots, 'ui21-autoplan-320.png') })
  }
  await page.locator('.action-preview-dialog .onboarding-next').click()
  await page.waitForTimeout(600)
  const st = await readState(page)
  ok(st.sessions.length === proposed && proposed > 0, `${w}px UI-21 auto-plan: confirmation still adds the proposed sessions (persisted ${st.sessions.length}/${proposed})`)
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- UI-10 breakpoint scope: sheet at 480, original centred dialog at 481 ----------
console.log('== UI-10 breakpoint boundary 480/481 ==')
async function dlgInfo(page) {
  return page.evaluate(() => {
    const dlg = document.querySelector('.session-dialog')
    const cs = getComputedStyle(dlg)
    const b = dlg.getBoundingClientRect()
    return { x: b.x, y: b.y, w: b.width, h: b.height, bottom: b.bottom, maxH: parseFloat(cs.maxHeight), padTop: cs.paddingTop, display: cs.display }
  })
}
{
  const { context, page } = await newPage(480, 640)
  await seed(page, { sessions: [mk('a', 'Probe A', '09:00')] })
  await openAddSession(page)
  const d = await dlgInfo(page)
  const g = await durationGeo(page)
  ok(Math.round(d.x) === 0 && Math.round(d.w) === 480 && Math.round(d.bottom) === 640, `480px boundary: mobile bottom-sheet layout retained (x=${Math.round(d.x)} w=${Math.round(d.w)} bottom=${Math.round(d.bottom)})`)
  ok(Math.abs(d.maxH - 636) < 1.5 && d.display === 'flex', `480px boundary: UI-10 sheet rule active at <=480 (maxH=${d.maxH}, display=${d.display})`)
  ok(g.labelVisible && g.sliderVisible, '480px boundary: Duration visible without scrolling')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}
for (const h of [640, 568]) {
  const { context, page } = await newPage(481, h)
  await seed(page, { sessions: [mk('a', 'Probe A', '09:00')] })
  await openAddSession(page)
  const d = await dlgInfo(page)
  const g = await durationGeo(page)
  const expectedCap = 0.88 * h
  ok(Math.abs(d.maxH - expectedCap) < 2, `481x${h} boundary: UI-10 rule NOT applied above 480 (maxH=${d.maxH} ≈ 88dvh ${expectedCap}, got ${(d.maxH / h * 100).toFixed(0)}% of viewport)`)
  ok(d.display === 'grid' && d.padTop === '30px', `481x${h} boundary: original centred-dialog styling restored (display=${d.display}, padTop=${d.padTop})`)
  ok(g.sliderVisible, `481x${h} boundary: Duration slider visible in original layout`)
  const slider = page.locator('.session-dialog input.range-input')
  await slider.focus(); await page.keyboard.press('ArrowRight')
  const g2 = await durationGeo(page)
  ok(g2.attrs.val === '60' && g2.hint === '60 min', `481x${h} boundary: Duration editable in original layout (value=${g2.attrs.val})`)
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

console.log(`\nui10-ui12-ui21-verify: ${passed} checks passed; screenshots in ${shots}`)
await browser.close()
