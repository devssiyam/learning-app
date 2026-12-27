// F01 + F09 regression suite (Topic status integrity).
//
// F01: the App-level adapter collapsed the Hub's three-state status to a
// boolean, so Continue (todo->doing) and Reopen (done->doing) both persisted
// 'todo'. The Hub now emits its intended status end-to-end, and a completed
// topic no longer presents Continue (its action is Reopen).
// F09: saveSub unconditionally re-derived the parent status from checkboxes,
// demoting an explicitly completed topic to 'doing' on any uncheck. A topic
// whose current status is 'done' is now protected; only explicit Reopen
// demotes it, after which the established derived rules apply again.
//
// All assertions read the persisted localStorage state (before/after reload).
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const URL_ = process.env.APP_URL || 'http://localhost:4173'
const STORE = 'zero-job-ready-react-v1'
const curriculum = JSON.parse(fs.readFileSync(new URL('../../src/content/curriculum.json', import.meta.url), 'utf8'))
const topics = curriculum.flatMap((p) => p.modules.flatMap((m) => m.topics))
const A = topics.find((t) => t.subtopics.length >= 3) || topics.find((t) => t.subtopics.length >= 2)
const B = topics.find((t) => t.id !== A.id && t.subtopics.length >= 2)
assert.ok(A && B && A.subtopics.length >= 2, 'curriculum fixtures found')
const subId = (t, i) => t.subtopicIds?.[i] || `${t.id}:subtopic:${i + 1}`
const n = A.subtopics.length
console.log(`fixtures: A=${A.code} (${n} subtopics) B=${B.code} (${B.subtopics.length} subtopics)`)
const shots = fs.mkdtempSync(path.join(os.tmpdir(), 'f01-f09-'))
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
const topicStatus = async (page, code) => (await readState(page)).topics?.[code]
async function seed(page, topicsState, subs, reviewNeeded = {}) {
  await page.goto(URL_)
  await page.waitForSelector('.launch-welcome, .home-screen')
  await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [STORE, {
    onboardingComplete: true, profile: { name: 'Tester' }, notes: [], sessions: [],
    topics: topicsState, subs, reviewNeeded,
  }])
  await page.reload()
  await page.waitForSelector('.home-screen')
}
async function openHub(page, topic) {
  const sel = page.vw >= 940 ? '.side-nav button:has-text("Syllabus")' : '.mobile-nav button:has-text("Syllabus")'
  await page.locator(sel).first().click()
  await page.waitForSelector('.curriculum-tools')
  await page.locator('.phase-trigger').first().click()
  await page.waitForTimeout(300)
  await page.fill('input[placeholder*="Find a phase"]', topic.title)
  await page.waitForSelector('.topic-open')
  await page.evaluate((code) => {
    const el = [...document.querySelectorAll('.topic-open')].find((e) => e.textContent.includes(code))
    el?.click()
  }, topic.code)
  await page.waitForSelector('.topic-hub')
  await page.waitForTimeout(250)
}
const pill = async (page) => (await page.locator('.status-pill').innerText()).trim()
const actionTexts = async (page) => page.locator('.hub-actions button').allInnerTexts().then((a) => a.map((t) => t.trim()))
async function clickAction(page, label) {
  await page.locator('.hub-actions button', { hasText: label }).first().click()
  await page.waitForTimeout(350)
}
const checkSub = (page, i) => page.locator(`button[aria-label="Complete ${A.subtopics[i]}"]`).click()
const uncheckSub = (page, i) => page.locator(`button[aria-label="Mark incomplete ${A.subtopics[i]}"]`).click()

// ---------- F01 lifecycle: todo -> doing (Continue), Pause, doing, Complete ----------
console.log('== F01 status lifecycle ==')
{
  const { context, page } = await newPage(390, 844)
  const aSubs0 = Array(n).fill(false)
  const bSubs0 = [true, ...Array(B.subtopics.length - 1).fill(false)]
  await seed(page, { [A.code]: 'todo', [B.code]: 'todo' }, { [A.code]: aSubs0, [B.code]: bSubs0 })
  await openHub(page, A)
  ok((await pill(page)) === 'Not started', 'F01: todo topic pill = Not started')
  let acts = await actionTexts(page)
  ok(acts.includes('Continue') && acts.includes('Complete') && !acts.includes('Reopen topic'), `F01: todo actions are Continue/Complete (got ${acts.join('/')})`)
  await clickAction(page, 'Continue')
  ok((await topicStatus(page, A.code)) === 'doing', 'F01: Continue from todo persists doing (not todo)')
  ok((await pill(page)) === 'In progress', 'F01: pill agrees after Continue')
  acts = await actionTexts(page)
  ok(acts.includes('Pause topic'), 'F01: doing topic presents its existing Pause action')
  // Reload: doing survives.
  await page.reload()
  await page.waitForSelector('.topic-hub')
  ok((await topicStatus(page, A.code)) === 'doing' && (await pill(page)) === 'In progress', 'F01: doing persists after reload')
  // Existing Pause action for an in-progress topic -> todo (preserved semantics).
  await clickAction(page, 'Pause topic')
  ok((await topicStatus(page, A.code)) === 'todo', 'F01: Pause persists todo (existing behaviour)')
  await clickAction(page, 'Continue')
  ok((await topicStatus(page, A.code)) === 'doing', 'F01: Continue again persists doing')
  // Complete -> done, Reopen presented, Continue gone.
  await clickAction(page, 'Complete')
  ok((await topicStatus(page, A.code)) === 'done', 'F01: Complete persists done')
  ok((await pill(page)) === 'Completed', 'F01: pill agrees after Complete')
  acts = await actionTexts(page)
  ok(acts.includes('Reopen topic') && !acts.includes('Continue') && !acts.includes('Pause topic'), `F01: completed topic presents Reopen, not Continue (got ${acts.join('/')})`)
  await page.reload()
  await page.waitForSelector('.topic-hub')
  ok((await topicStatus(page, A.code)) === 'done' && (await actionTexts(page)).includes('Reopen topic'), 'F01: done + Reopen persist after reload')
  ok((await topicStatus(page, B.code)) === 'todo', 'F01: other topic status untouched')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- F09 protection + explicit reopen + derived rules resume ----------
console.log('== F09 completion protection & reopen ==')
{
  const { context, page } = await newPage(390, 844)
  const aSubs0 = A.subtopics.map((_, i) => i !== 1) // [true,false,true,...]
  const bSubs0 = [true, ...Array(B.subtopics.length - 1).fill(false)]
  await seed(page, { [A.code]: 'done', [B.code]: 'doing' }, { [A.code]: aSubs0, [B.code]: bSubs0 }, { [subId(A, 2)]: true })
  await openHub(page, A)
  ok((await pill(page)) === 'Completed', 'F09: seeded done topic pill = Completed')
  // Check the unchecked subtopic: stays done.
  await checkSub(page, 1)
  await page.waitForTimeout(300)
  let st = await readState(page)
  ok(st.topics[A.code] === 'done' && st.subs[A.code][1] === true, 'F09: checking a subtopic preserves done')
  // Uncheck a checked subtopic: stays done (the original F09 defect demoted to doing).
  await uncheckSub(page, 0)
  await page.waitForTimeout(300)
  st = await readState(page)
  ok(st.topics[A.code] === 'done' && st.subs[A.code][0] === false, 'F09: unchecking a subtopic preserves done')
  // Review flag change (seeded on): toggling it off/on must not alter done.
  await page.locator(`button[aria-label="Remove review marker from ${A.subtopics[2]} for review"]`).click()
  await page.waitForTimeout(300)
  st = await readState(page)
  ok(st.topics[A.code] === 'done' && st.reviewNeeded[subId(A, 2)] === false, 'F09: review flag removal does not alter done')
  await page.locator(`button[aria-label="Mark ${A.subtopics[2]} for review"]`).click()
  await page.waitForTimeout(300)
  st = await readState(page)
  ok(st.topics[A.code] === 'done' && st.reviewNeeded[subId(A, 2)] === true, 'F09: review flag sets without altering done')
  ok(st.topics[B.code] === 'doing' && JSON.stringify(st.subs[B.code]) === JSON.stringify(bSubs0), 'F09: other topic untouched by A edits')
  // Reload: exact status/subs/review survive.
  await page.reload()
  await page.waitForSelector('.topic-hub')
  st = await readState(page)
  const expectedSubs = A.subtopics.map((_, i) => i !== 0) // sub0 unchecked, sub1 checked, rest as seeded (i>=2 true)
  ok(st.topics[A.code] === 'done' && JSON.stringify(st.subs[A.code]) === JSON.stringify(expectedSubs), 'F09: done + exact sub states survive reload')
  ok(st.reviewNeeded[subId(A, 2)] === true, 'F09: review flag survives reload')
  // Explicit Reopen -> doing, progress + review preserved.
  await clickAction(page, 'Reopen topic')
  st = await readState(page)
  ok(st.topics[A.code] === 'doing', 'F09: explicit Reopen persists doing')
  ok(JSON.stringify(st.subs[A.code]) === JSON.stringify(expectedSubs) && st.reviewNeeded[subId(A, 2)] === true, 'F09: Reopen preserves subtopic progress + review flags')
  ok((await pill(page)) === 'In progress' && (await actionTexts(page)).includes('Pause topic'), 'F09: after Reopen, pill/actions reflect doing')
  // Subsequent edits follow established derived rules for non-completed topics:
  // uncheck everything -> todo; check one -> doing.
  for (let i = 0; i < n; i++) {
    const pressed = await page.locator(`button[aria-label="Mark incomplete ${A.subtopics[i]}"]`).count()
    if (pressed) await uncheckSub(page, i)
    await page.waitForTimeout(150)
  }
  st = await readState(page)
  ok(st.topics[A.code] === 'todo' && st.subs[A.code].every((v) => !v), 'F09: after Reopen, unchecking all derives todo (existing rules)')
  await checkSub(page, 0)
  await page.waitForTimeout(300)
  st = await readState(page)
  ok(st.topics[A.code] === 'doing' && st.subs[A.code][0] === true, 'F09: after Reopen, checking one derives doing')
  await page.reload()
  await page.waitForSelector('.topic-hub')
  st = await readState(page)
  ok(st.topics[A.code] === 'doing' && st.subs[A.code][0] === true, 'F09: post-reopen derived state survives reload')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- Non-completed derived rules unchanged (todo/doing auto transitions) ----------
console.log('== Non-completed derived progress unchanged ==')
{
  const { context, page } = await newPage(390, 844)
  await seed(page, { [A.code]: 'todo', [B.code]: 'todo' }, { [A.code]: Array(n).fill(false), [B.code]: [true, ...Array(B.subtopics.length - 1).fill(false)] })
  await openHub(page, A)
  await checkSub(page, 0)
  await page.waitForTimeout(300)
  let st = await readState(page)
  ok(st.topics[A.code] === 'doing', 'derived: first check on todo -> doing (existing rule)')
  for (let i = 1; i < n; i++) { await checkSub(page, i); await page.waitForTimeout(150) }
  st = await readState(page)
  ok(st.topics[A.code] === 'done' && st.subs[A.code].every(Boolean), 'derived: checking all subs -> done (existing auto-complete preserved)')
  // Now explicitly done by derivation: one uncheck must not demote (F09 protection covers current done).
  await uncheckSub(page, 0)
  await page.waitForTimeout(300)
  st = await readState(page)
  ok(st.topics[A.code] === 'done' && st.subs[A.code][0] === false, 'derived-done also protected from silent demotion')
  ok(st.topics[B.code] === 'todo', 'derived: other topic unchanged throughout')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- Responsive: Hub actions readable at mobile widths + desktop ----------
console.log('== Hub actions across widths ==')
for (const [w, h] of [[320, 568], [360, 640], [430, 932], [1280, 900]]) {
  const { context, page } = await newPage(w, h)
  await seed(page, { [A.code]: 'done' }, { [A.code]: A.subtopics.map((_, i) => i !== 1) })
  await openHub(page, A)
  const acts = await actionTexts(page)
  ok(acts.includes('Reopen topic') && !acts.includes('Continue'), `${w}px: completed topic shows Reopen (not Continue)`)
  const geo = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('.hub-actions button')].map((b) => {
      const r = b.getBoundingClientRect()
      return { x: r.x, y: r.y, w: r.width, h: r.height, text: b.textContent.trim(), sw: b.scrollWidth, cw: b.clientWidth }
    })
    return { btns, overflow: document.documentElement.scrollWidth <= innerWidth + 1 }
  })
  ok(geo.btns.every((b) => b.h >= 44 && b.w > 0 && b.x >= 0 && b.x + b.w <= w + 1), `${w}px: hub action targets >=44px tall and inside viewport`)
  ok(geo.btns.every((b) => b.sw <= b.cw + 1), `${w}px: hub action labels not clipped`)
  ok(geo.overflow, `${w}px: no horizontal page overflow at hub`)
  if (w === 320) await page.screenshot({ path: path.join(shots, 'hub-actions-320.png') })
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

console.log(`\nf01-f09-verify: ${passed} checks passed; screenshots in ${shots}`)
await browser.close()
