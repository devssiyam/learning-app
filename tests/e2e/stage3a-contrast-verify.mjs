// Stage 3A regression suite: UI-03 (dark gradient-zone contrast),
// UI-04 (light small-label contrast), UI-18 (Topic Note link color),
// UI-22 (forced-colors selected states).
//
// Contrast is measured two ways on the real rendered app:
//  1. Screenshot sampling — the element is screenshotted in place and the
//     median pixel of the frame around it is its effective background
//     (handles translucent cards over the gradient exactly as painted).
//  2. Composited-gradient worst case — foreground vs the gradient colour at
//     the 83% stop (the MOB-03 methodology from PR28) for gradient-direct
//     text, via ancestor compositing in-page.
// WCAG AA thresholds: 4.5:1 normal text, 3:1 large text.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const URL_ = process.env.APP_URL || 'http://localhost:4173'
const STORE = 'zero-job-ready-react-v1'
const curriculum = JSON.parse(fs.readFileSync(new URL('../../src/content/curriculum.json', import.meta.url), 'utf8'))
const t1 = curriculum[0].modules[0].topics[0]
const TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
const shots = fs.mkdtempSync(path.join(os.tmpdir(), 'stage3a-'))
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
let passed = 0
const ok = (cond, msg) => { assert.ok(cond, msg); passed++; console.log('ok -', msg) }
const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4) }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]) }
const contrast = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05) }
const parseRGB = (s) => { const m = String(s).match(/[\d.]+/g); return m ? m.slice(0, 3).map(Number) : null }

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
async function seed(page, theme) {
  await page.goto(URL_)
  await page.waitForSelector('.launch-welcome, .home-screen')
  await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [STORE, {
    onboardingComplete: true, theme,
    profile: { name: 'Tester', dailyMinutes: 180, availableDays: [0, 1, 2, 3, 4, 5, 6], restDays: [], startDate: TODAY },
    topics: { '1.1.1': 'done', '1.1.2': 'doing' }, subs: {}, reviewNeeded: {}, confidence: {}, subtopicProgress: {},
    sessions: [
      { id: 's1', title: 'Focus A', date: TODAY, startTime: '09:00', minutes: 120, custom: true, done: false, status: 'upcoming', createdAt: 1797000000000 },
      { id: 's2', title: 'Focus B', date: TODAY, startTime: '11:30', minutes: 120, custom: true, done: false, status: 'upcoming', createdAt: 1797000000000 },
    ],
    notes: [{ id: 'n1', title: 'Linked note', body: 'Body text for contrast', topicId: t1.id, topicCode: t1.code, createdAt: 1797000000000, updatedAt: 1797000000000 }],
    resources: [],
  }])
  await page.reload()
  await page.waitForSelector('.home-screen')
  await page.waitForTimeout(300)
}
const nav = (page, label) => page.locator(page.vw >= 940 ? `.side-nav button:has-text("${label}")` : `.mobile-nav button:has-text("${label}")`).first().click()

// Screenshot-sampled contrast at the element's natural reading position.
async function shotContrast(page, sel) {
  await page.evaluate((s) => { document.querySelector(s)?.scrollIntoView({ block: 'center' }) }, sel)
  await page.waitForTimeout(250)
  const meta = await page.evaluate((s) => {
    const el = document.querySelector(s)
    if (!el) return null
    const r = el.getBoundingClientRect()
    const cs = getComputedStyle(el)
    return { x: r.x, y: r.y, w: r.width, h: r.height, color: cs.color, size: parseFloat(cs.fontSize), weight: parseInt(cs.fontWeight) || 400, text: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40) }
  }, sel)
  assert.ok(meta, `element present: ${sel}`)
  const vw = page.vw, vh = await page.evaluate(() => innerHeight)
  const clip = {
    x: Math.max(0, meta.x - 6), y: Math.max(0, meta.y - 6),
    width: Math.min(vw - Math.max(0, meta.x - 6), meta.w + 12), height: Math.min(vh - Math.max(0, meta.y - 6), meta.h + 12),
  }
  const png = await page.screenshot({ clip })
  const bg = await page.evaluate(async (b64) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + b64
    await img.decode()
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height
    const ctx = cv.getContext('2d'); ctx.drawImage(img, 0, 0)
    const d = ctx.getImageData(0, 0, cv.width, cv.height).data
    const rs = [], gs = [], bs = []
    for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) {
      if (x < 3 || y < 3 || x >= cv.width - 3 || y >= cv.height - 3) {
        const i = (y * cv.width + x) * 4; rs.push(d[i]); gs.push(d[i + 1]); bs.push(d[i + 2])
      }
    }
    const med = (a) => { a.sort((p, q) => p - q); return a[Math.floor(a.length / 2)] }
    return [med(rs), med(gs), med(bs)]
  }, png.toString('base64'))
  const fg = parseRGB(meta.color)
  return { cr: contrast(fg, bg), fg, bg, ...meta }
}
const needOf = (m) => (m.size >= 24 || (m.size >= 18.66 && m.weight >= 700)) ? 3 : 4.5
async function assertShot(page, sel, label) {
  const m = await shotContrast(page, sel)
  const need = needOf(m)
  ok(m.cr >= need, `${label}: screenshot-sampled contrast ${m.cr.toFixed(2)}:1 >= ${need} (fg=${m.fg} bg=${m.bg} "${m.text}")`)
  return m
}

// Composited contrast vs the gradient colour at the 83% position (MOB-03 method).
const HELPERS = `
function parseC(str){const m=String(str).match(/rgba?\\(([\\d.]+)[, ]+([\\d.]+)[, ]+([\\d.]+)(?:[,\\/ ]+([\\d.]+))?\\)/);if(!m)return null;return [Number(m[1]),Number(m[2]),Number(m[3]),m[4]===undefined?1:Number(m[4])]}
function lum2(c){const f=x=>{x/=255;return x<=0.03928?x/12.92:Math.pow((x+0.055)/1.055,2.4)};return 0.2126*f(c[0])+0.7152*f(c[1])+0.0722*f(c[2])}
function cr2(a,b){return (Math.max(lum2(a),lum2(b))+0.05)/(Math.min(lum2(a),lum2(b))+0.05)}
function over2(top,bot){const ao=top[3]+bot[3]*(1-top[3]);if(ao<=0)return [0,0,0,0];return [(top[0]*top[3]+bot[0]*bot[3]*(1-top[3]))/ao,(top[1]*top[3]+bot[1]*bot[3]*(1-top[3]))/ao,(top[2]*top[3]+bot[2]*bot[3]*(1-top[3]))/ao,ao]}
function gradStops(img){const out=[];const re=/rgba?\\([\\d., /%]+\\)(?:\\s*([\\d.]+)%)?/g;let m;while((m=re.exec(img))){const c=parseC(m[0]);if(c)out.push({c,pct:m[1]!==undefined?Number(m[1])/100:null})}out.forEach((s,j)=>{if(s.pct===null)s.pct=out.length===1?0:j/(out.length-1)});return out}
function gradAt(stops,frac){if(!stops.length)return null;if(frac<=stops[0].pct)return stops[0].c;for(let i=1;i<stops.length;i++){if(frac<=stops[i].pct){const a=stops[i-1],b=stops[i];const t=(frac-a.pct)/Math.max(1e-9,b.pct-a.pct);return [a.c[0]+(b.c[0]-a.c[0])*t,a.c[1]+(b.c[1]-a.c[1])*t,a.c[2]+(b.c[2]-a.c[2])*t,1]}}return stops[stops.length-1].c}
function effBg83(el){
  const layers=[];let node=el;
  while(node){const cs=getComputedStyle(node);layers.push({bg:parseC(cs.backgroundColor),img:cs.backgroundImage,rect:node.getBoundingClientRect()});if(cs.backgroundColor&&parseC(cs.backgroundColor)?.[3]>=1&&node!==el)break;node=node.parentElement}
  let acc=[0,0,0,0];
  for(const L of layers){
    if(L.img&&L.img.includes('linear-gradient')){return over2(acc,gradAt(gradStops(L.img),0.83))}
    if(L.bg&&L.bg[3]>0)acc=over2(acc,L.bg);
    if(acc[3]>=1)return acc;
  }
  return over2(acc,[255,255,255,1]);
}
window.__worst83=(sel)=>{const el=document.querySelector(sel);if(!el)return null;const cs=getComputedStyle(el);const fg0=parseC(cs.color);const bg=effBg83(el);if(!fg0||!bg)return null;const fg=fg0[3]<1?over2(fg0,bg):fg0;return {cr:Math.round(cr2(fg,bg)*100)/100,bg:bg.slice(0,3).map(v=>Math.round(v))}}
`
async function assertWorst83(page, sel, label) {
  await page.evaluate((s) => { document.querySelector(s)?.scrollIntoView({ block: 'center' }) }, sel)
  await page.waitForTimeout(200)
  await page.evaluate(new Function(HELPERS))
  const r = await page.evaluate((s) => window.__worst83(s), sel)
  assert.ok(r, `worst83 measured: ${sel}`)
  ok(r.cr >= 4.5, `${label}: contrast ${r.cr}:1 >= 4.5 even at the 83% gradient position (bg=${r.bg})`)
}
async function openHub(page) {
  await nav(page, 'Syllabus')
  await page.waitForSelector('.curriculum-tools')
  await page.fill('input[placeholder*="Find a phase"]', t1.title)
  await page.waitForTimeout(400)
  if (!(await page.locator('.topic-open').first().isVisible().catch(() => false))) {
    await page.locator('.phase-trigger').first().click()
    await page.waitForTimeout(350)
  }
  await page.waitForSelector('.topic-open')
  await page.evaluate((code) => { [...document.querySelectorAll('.topic-open')].find((e) => e.textContent.includes(code))?.click() }, t1.code)
  await page.waitForSelector('.topic-hub')
  await page.waitForTimeout(300)
}
const gradToken = (page) => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--screen-grad').replace(/\s+/g, ''))
const DARK_GRAD = 'linear-gradient(180deg,#070b0a0%,#070b0a46%,#0b1f1857%,#062a1e65%,#043f2d72%,#005d4080%,#0b7a5788%,#14906a95%,#1a9e74100%)'
const LIGHT_GRAD = 'linear-gradient(180deg,#f1f7f30%,#f1f7f346%,#e6f2eb58%,#daeee370%,#cde9da82%,#c2e5d392%,#b8e0cc100%)'

// ---------- DARK: UI-03 + UI-18 ----------
console.log('== DARK theme (UI-03, UI-18) ==')
{
  const { context, page } = await newPage(390, 844)
  await seed(page, 'dark')
  ok((await gradToken(page)) === DARK_GRAD, 'gradient token unchanged (dark --screen-grad exact)')
  await nav(page, 'Plan'); await page.waitForSelector('.plan-screen'); await page.waitForTimeout(300)
  await assertShot(page, '.plan-day-summary.over', 'UI-03 dark conflict summary')
  await assertShot(page, '.session-conflict', 'UI-03 dark session-conflict warning')
  await assertWorst83(page, '.session-conflict', 'UI-03 dark session-conflict (backed)')
  await page.screenshot({ path: path.join(shots, 'stage3a-plan-dark.png') })
  await nav(page, 'Progress'); await page.waitForTimeout(350)
  await assertShot(page, '.signal-count small', 'UI-03 dark progress subtext')
  await assertWorst83(page, '.signal-count small', 'UI-03 dark progress subtext')
  await assertShot(page, '.track-group-label', 'UI-03 dark progress group label')
  await assertWorst83(page, '.track-group-label', 'UI-03 dark progress group label')
  await assertShot(page, '.track-card-bottom small', 'UI-03 dark track-card subtext')
  await assertWorst83(page, '.track-card-bottom small', 'UI-03 dark track-card subtext')
  await nav(page, 'Syllabus'); await page.waitForSelector('.curriculum-tools')
  await page.locator('.phase-trigger').first().click(); await page.waitForTimeout(350)
  await assertShot(page, '.phase-number', 'control dark phase-number (unchanged, already passing)')
  await openHub(page)
  await assertShot(page, '.hub-subtopic-open small', 'UI-03 hub SUBTOPICS label (MOB-03, verified still passing)')
  await nav(page, 'Notes'); await page.waitForTimeout(350)
  const linkColor = await page.evaluate(() => getComputedStyle(document.querySelector('.note-topic-link')).color)
  ok(linkColor === 'rgb(29, 149, 103)', `UI-18 dark: Topic Note link uses accent token #1D9567 (got ${linkColor})`)
  await assertShot(page, '.note-topic-link', 'UI-18 dark link contrast')
  await page.locator('.note-topic-link').hover()
  await page.waitForTimeout(200)
  const hoverColor = await page.evaluate(() => getComputedStyle(document.querySelector('.note-topic-link')).color)
  ok(hoverColor === 'rgb(29, 149, 103)', `UI-18 dark: link hover also accent token (got ${hoverColor})`)
  await page.evaluate(() => { location.hash = '#/settings' }); await page.waitForTimeout(550)
  await assertShot(page, '.danger-card small', 'UI-03 dark danger label')
  await assertWorst83(page, '.danger-card small', 'UI-03 dark danger label')
  await assertShot(page, '.danger-outline.destructive', 'UI-03 dark danger destructive button')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- LIGHT: UI-04 + UI-18 ----------
console.log('== LIGHT theme (UI-04, UI-18) ==')
{
  const { context, page } = await newPage(390, 844)
  await seed(page, 'light')
  ok((await gradToken(page)) === LIGHT_GRAD, 'gradient token unchanged (light --screen-grad exact)')
  await assertShot(page, '.home-greet .eyebrow', 'UI-04 light home date')
  await assertWorst83(page, '.home-greet .eyebrow', 'UI-04 light home date')
  await nav(page, 'Progress'); await page.waitForTimeout(350)
  await assertShot(page, '.track-group-label', 'UI-04 light progress group label')
  await assertWorst83(page, '.track-group-label', 'UI-04 light progress group label')
  await assertShot(page, '.signal-count small', 'UI-04 light progress subtext')
  await nav(page, 'Syllabus'); await page.waitForSelector('.curriculum-tools')
  await page.locator('.phase-trigger').first().click(); await page.waitForTimeout(350)
  await assertShot(page, '.phase-number', 'UI-04 light syllabus phase number')
  await nav(page, 'Notes'); await page.waitForTimeout(350)
  await assertShot(page, '.note-type-label', 'UI-04 light notes type label')
  const linkColor = await page.evaluate(() => getComputedStyle(document.querySelector('.note-topic-link')).color)
  ok(linkColor === 'rgb(14, 113, 80)', `UI-18 light: Topic Note link uses accent token #0E7150 (got ${linkColor})`)
  await assertShot(page, '.note-topic-link', 'UI-18 light link contrast')
  await page.locator('.note-topic-link').hover()
  await page.waitForTimeout(200)
  const hoverColor = await page.evaluate(() => getComputedStyle(document.querySelector('.note-topic-link')).color)
  ok(hoverColor === 'rgb(14, 113, 80)', `UI-18 light: link hover also accent token (got ${hoverColor})`)
  await nav(page, 'Plan'); await page.waitForSelector('.plan-screen'); await page.waitForTimeout(300)
  await assertShot(page, '.plan-day-summary.over', 'UI-04 light conflict summary (PR21 tone restored)')
  await assertWorst83(page, '.plan-day-summary.over', 'UI-04 light conflict summary')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- UI-22: forced-colors selected states ----------
console.log('== UI-22 forced-colors ==')
{
  const { context, page } = await newPage(390, 844)
  await seed(page, 'dark')
  await nav(page, 'Plan'); await page.waitForSelector('.plan-screen'); await page.waitForTimeout(300)
  const styleOf = (sel) => page.evaluate((s) => {
    const el = document.querySelector(s); if (!el) return null
    const cs = getComputedStyle(el)
    return { outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth, bg: cs.backgroundColor, color: cs.color }
  }, sel)
  const segActive = '.plan-view-switch button.active', segIdle = '.plan-view-switch button:not(.active)'
  const daySel = '.day-strip button.selected', dayIdle = '.day-strip button:not(.selected)'
  let a = await styleOf(segActive), b = await styleOf(segIdle)
  ok(a && a.bg !== b.bg && a.outlineStyle === 'none', 'UI-22 baseline normal: segmented selected distinguished by fill, no outline')
  await page.emulateMedia({ forcedColors: 'active' })
  await page.waitForTimeout(300)
  a = await styleOf(segActive); b = await styleOf(segIdle)
  ok(a.outlineStyle === 'solid' && a.outlineWidth === '2px' && b.outlineStyle === 'none', `UI-22 forced: segmented selected has 2px Highlight outline (got ${JSON.stringify(a)} vs idle ${JSON.stringify(b)})`)
  a = await styleOf(daySel); b = await styleOf(dayIdle)
  ok(a.outlineStyle === 'solid' && a.outlineWidth === '2px' && b.outlineStyle === 'none', 'UI-22 forced: day-strip selected outlined, unselected not')
  await page.evaluate(() => { location.hash = '#/settings' }); await page.waitForTimeout(550)
  a = await styleOf('.theme-choice button[aria-pressed="true"]'); b = await styleOf('.theme-choice button[aria-pressed="false"]')
  ok(a && b && a.outlineStyle === 'solid' && a.outlineWidth === '2px' && b.outlineStyle === 'none', 'UI-22 forced: theme toggle pressed outlined, unpressed not')
  await page.emulateMedia({ forcedColors: 'none' })
  await page.waitForTimeout(250)
  a = await styleOf('.theme-choice button[aria-pressed="true"]')
  ok(a.outlineStyle === 'none' && a.bg === 'rgba(29, 149, 103, 0.16)', `UI-22 restored: normal theme-toggle appearance unchanged after forced-colors off (got ${JSON.stringify(a)})`)
  await page.evaluate(() => { location.hash = '#/plan' }); await page.waitForTimeout(400)
  a = await styleOf(segActive)
  ok(a.outlineStyle === 'none' && a.bg === 'rgb(255, 255, 255)', 'UI-22 restored: normal segmented fill unchanged, no outline')
  await page.emulateMedia({ forcedColors: 'none' })
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- Responsive spot checks (light failures at widths) ----------
console.log('== responsive spot checks ==')
for (const w of [320, 360, 375, 430]) {
  const { context, page } = await newPage(w, 844)
  await seed(page, 'light')
  await assertShot(page, '.home-greet .eyebrow', `UI-04 light home date @${w}px`)
  if (w === 320) await page.screenshot({ path: path.join(shots, 'stage3a-home-light-320.png') })
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}
{
  const { context, page } = await newPage(1280, 900)
  await seed(page, 'light')
  await nav(page, 'Syllabus'); await page.waitForSelector('.curriculum-tools')
  await page.locator('.phase-trigger').first().click(); await page.waitForTimeout(350)
  await assertShot(page, '.phase-number', 'UI-04 light phase-number @1280px desktop')
  await nav(page, 'Notes'); await page.waitForTimeout(350)
  await assertShot(page, '.note-type-label', 'UI-04 light note-type-label @1280px desktop')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

console.log(`\nstage3a-contrast-verify: ${passed} checks passed; screenshots in ${shots}`)
await browser.close()
