// F03 + UI-24 regression suite.
//
// F03: onboarding completion must route through the same persistState guard
// that blocks writes when saved data was unreadable and could not be backed
// up. The pre-fix direct localStorage.setItem(STORE, ...) in
// confirmOnboarding overwrote the protected value.
// UI-24: the persistent unreadable-data warning must be in-flow (not a
// bottom toast) so it never overlaps the Welcome screen's Get Started
// action on mobile, while remaining visible and non-dismissible.
//
// Scenarios (real app flow, deterministic storage failures):
//  A. Fresh installation: normal onboarding persists, no warning anywhere.
//  B. Unreadable storage + backup failure (blocked): original value and any
//     pre-existing backup stay byte-for-byte unchanged through a full
//     onboarding attempt; DONE stays on setup with an honest error and the
//     draft preserved. Welcome warning/Get Started checked at
//     320x568, 360x640, 375x667, 390x844, 430x932 (dark), 390 light render,
//     and 1280 desktop.
//  C. Unreadable storage + backup success (backed-up): copy kept, onboarding
//     persists a fresh workspace through the guard, copy never touched, and
//     the warning remains visible (sticky) in the main app after scrolling.
//  D. Valid existing data: untouched, no warning.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const URL_ = process.env.APP_URL || 'http://localhost:4173'
const STORE = 'zero-job-ready-react-v1'
const DRAFT = 'zero-job-ready-onboarding-draft-v1'
const shots = fs.mkdtempSync(path.join(os.tmpdir(), 'f03-ui24-'))
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
let passed = 0
const ok = (cond, msg) => { assert.ok(cond, msg); passed++; console.log('ok -', msg) }

async function newPage(viewport) {
  const context = await browser.newContext({ viewport })
  const page = await context.newPage()
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.trackErrors = () => errors
  return { context, page }
}
const overlaps = (a, b) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
async function welcomeChecks(page, w, h, label) {
  await page.waitForSelector('.launch-welcome')
  await page.waitForTimeout(450) // a persistent toast would have appeared by now
  const warn = page.locator('.storage-warning[role="alert"]')
  ok(await warn.count() === 1, `${label}: in-flow warning visible with role=alert`)
  const wText = await warn.innerText()
  ok(/saved data couldn't be read/.test(wText), `${label}: warning describes unreadable data`)
  ok(await page.locator('[data-sonner-toast]').count() === 0, `${label}: no persistent store-read toast`)
  const wbox = await warn.boundingBox()
  const gbox = await page.locator('.welcome-get-started').boundingBox()
  ok(!!wbox && wbox.y >= 0 && wbox.y + wbox.height <= h + 1, `${label}: warning fully inside ${w}x${h} viewport`)
  ok(!!gbox && gbox.y >= 0 && gbox.y + gbox.height <= h + 1, `${label}: Get Started fully inside ${w}x${h} viewport (no scroll needed)`)
  ok(!overlaps(wbox, gbox), `${label}: warning does not overlap Get Started`)
  const hit = await page.evaluate(() => {
    const b = document.querySelector('.welcome-get-started').getBoundingClientRect()
    const el = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)
    return el?.closest('button')?.className || ''
  })
  ok(/welcome-get-started/.test(hit), `${label}: Get Started centre hit-tests to the button`)
  // If the launch screen scrolls at all, the sticky warning must stay visible.
  await page.evaluate(() => { const s = document.querySelector('.first-launch-screen'); if (s) s.scrollTop = s.scrollHeight })
  await page.waitForTimeout(150)
  const wbox2 = await warn.boundingBox()
  ok(!!wbox2 && wbox2.y >= 0 && wbox2.y < h, `${label}: warning stays visible at max launch scroll`)
  await page.screenshot({ path: path.join(shots, `${label}.png`) })
}
// Per-onboarding-step presentation check: warning present, primary action
// reachable in the viewport (scrolling the launch screen if needed), no
// warning/primary overlap at that scroll position, no horizontal overflow.
// Returns the warning text for wording assertions.
async function noOverlapWarning(page, primarySel, label) {
  const warn = page.locator('.storage-warning[role="alert"]')
  ok(await warn.count() === 1, `${label}: warning present`)
  const vh = page.viewportSize().height
  let pbox = await page.locator(primarySel).boundingBox()
  if (pbox && (pbox.y < 0 || pbox.y + pbox.height > vh)) {
    await page.locator(primarySel).scrollIntoViewIfNeeded()
    await page.waitForTimeout(250)
    pbox = await page.locator(primarySel).boundingBox()
  }
  const wbox = await warn.boundingBox()
  ok(!!pbox && pbox.y >= 0 && pbox.y + pbox.height <= vh + 1, `${label}: primary action visible in viewport`)
  ok(!!wbox && !overlaps(wbox, pbox), `${label}: warning does not overlap primary action`)
  const hov = await page.evaluate(() => {
    const s = document.querySelector('.first-launch-screen')
    return s ? s.scrollWidth <= s.clientWidth + 1 : document.documentElement.scrollWidth <= innerWidth + 1
  })
  ok(hov, `${label}: no horizontal overflow`)
  return warn.innerText()
}
async function completeAuth(page) {
  await page.locator('.welcome-get-started').click()
  await page.waitForSelector('.launch-auth')
  await page.fill('#authEmail', 'ada@example.com')
  await page.fill('#authPassword', 'correct-horse-battery')
  await page.locator('.auth-submit-button').click()
  await page.waitForSelector('.launch-setup')
}
const luminance = (rgb) => {
  const [r, g, b] = rgb.match(/[\d.]+/g).slice(0, 3).map((v) => { const c = Number(v) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05) }

// ---------- A. fresh installation: normal onboarding persists, no warning ----------
console.log('== A fresh install ==')
{
  const { context, page } = await newPage({ width: 390, height: 844 })
  await page.goto(URL_)
  await page.waitForSelector('.launch-welcome')
  ok(await page.locator('.storage-warning').count() === 0, 'A: no warning on fresh install')
  await completeAuth(page)
  await page.fill('#onboardName', 'Ada Lovelace')
  await page.locator('.setup-done').click()
  await page.waitForSelector('.launch-ready')
  await page.locator('.enter-learnx').click()
  await page.waitForSelector('.home-screen')
  const st = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), STORE)
  ok(st.onboardingComplete === true && st.profile.name === 'Ada Lovelace', 'A: onboarding completion persisted')
  ok(await page.locator('.storage-warning').count() === 0, 'A: no warning in main app on fresh install')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- B. unreadable + backup failure (blocked) ----------
console.log('== B unreadable + backup failure ==')
const BROKEN = '{"onboardingComplete":tru3,"profile":{"name":"Original User"'
const PREV_BACKUP = 'previous-backup-copy'
async function blockedPage(w, h) {
  const { context, page } = await newPage({ width: w, height: h })
  await page.goto(URL_)
  await page.waitForSelector('.launch-welcome')
  await page.evaluate(([k, broken, prev]) => {
    localStorage.setItem(k, broken)
    localStorage.setItem(`${k}-unreadable`, prev)
  }, [STORE, BROKEN, PREV_BACKUP])
  // Deterministic backup failure: every write to an "-unreadable" key throws,
  // exactly the readState catch path that leaves storeReadProblem='blocked'.
  await page.addInitScript((store) => {
    const orig = Storage.prototype.setItem
    Storage.prototype.setItem = function (k, v) {
      if (String(k).startsWith(`${store}-unreadable`)) { const e = new Error('backup write failed (F03 test)'); e.name = 'QuotaExceededError'; throw e }
      return orig.call(this, k, v)
    }
  }, STORE)
  await page.reload()
  return { context, page }
}
for (const [w, h] of [[320, 568], [360, 640], [375, 667], [390, 844], [430, 932]]) {
  const { context, page } = await blockedPage(w, h)
  await welcomeChecks(page, w, h, `B-dark-${w}x${h}`)
  const txt = await page.locator('.storage-warning').innerText()
  ok(/Nothing will be saved this session, so the stored data stays untouched/.test(txt), `B-dark-${w}x${h}: blocked wording preserved`)
  // Protected values untouched by launch alone.
  const after = await page.evaluate(([k]) => [localStorage.getItem(k), localStorage.getItem(`${k}-unreadable`)], [STORE])
  ok(after[0] === BROKEN && after[1] === PREV_BACKUP, `B-dark-${w}x${h}: original + previous backup unchanged after launch`)
  // Get Started is genuinely tappable (navigates to auth).
  await page.locator('.first-launch-screen').evaluate((s) => { s.scrollTop = 0 })
  await page.locator('.welcome-get-started').click()
  await page.waitForSelector('.launch-auth')
  ok(true, `B-dark-${w}x${h}: Get Started click reaches auth`)
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}
// Light-theme render of the warning (theme tokens live in the unreadable
// STORE, so flip the document theme the same way App's effect does).
{
  const { context, page } = await blockedPage(390, 844)
  await page.waitForSelector('.storage-warning')
  const read = () => page.evaluate(() => {
    const el = document.querySelector('.storage-warning')
    const cs = getComputedStyle(el)
    return { color: cs.color, bg: cs.backgroundColor, text: el.innerText }
  })
  const dark = await read()
  ok(contrast(dark.color, dark.bg) >= 4.5, `B: dark warning text contrast ${contrast(dark.color, dark.bg).toFixed(2)}:1 >= 4.5`)
  await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; document.documentElement.classList.remove('dark') })
  await page.waitForTimeout(200)
  const light = await read()
  ok(contrast(light.color, light.bg) >= 4.5, `B: light warning text contrast ${contrast(light.color, light.bg).toFixed(2)}:1 >= 4.5`)
  await welcomeChecks(page, 390, 844, 'B-light-390x844')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}
// Desktop secondary: affected Welcome layout at 1280px.
{
  const { context, page } = await blockedPage(1280, 800)
  await welcomeChecks(page, 1280, 800, 'B-dark-1280x800')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}
// Full onboarding attempt in blocked state (390px): DONE must not write.
{
  const { context, page } = await blockedPage(390, 844)
  await page.waitForSelector('.storage-warning')
  await completeAuth(page)
  await page.fill('#onboardName', 'Blocked Tester')
  await page.waitForTimeout(200)
  await page.locator('.setup-done').click()
  await page.waitForSelector('.launch-setup .onboarding-errors[role="alert"]')
  const err = await page.locator('.launch-setup .onboarding-errors').innerText()
  ok(/Nothing was changed/.test(err), 'B: DONE in blocked state shows honest no-write error')
  ok(await page.locator('.launch-ready').count() === 0, 'B: DONE does not falsely advance to Ready')
  const after = await page.evaluate(([k, dk]) => ({
    store: localStorage.getItem(k),
    backup: localStorage.getItem(`${k}-unreadable`),
    draftName: JSON.parse(localStorage.getItem(dk) || 'null')?.name,
  }), [STORE, DRAFT])
  ok(after.store === BROKEN, 'B: original storage byte-for-byte unchanged after DONE')
  ok(after.backup === PREV_BACKUP, 'B: protected recovery copy not removed/overwritten')
  ok(after.draftName === 'Blocked Tester', 'B: onboarding draft preserved for retry')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- C. unreadable + backup success (backed-up) ----------
console.log('== C unreadable + backup success ==')
{
  const { context, page } = await newPage({ width: 390, height: 844 })
  await page.goto(URL_)
  await page.waitForSelector('.launch-welcome')
  await page.evaluate(([k, broken]) => localStorage.setItem(k, broken), [STORE, BROKEN])
  await page.reload()
  await page.waitForSelector('.storage-warning')
  await page.waitForTimeout(450)
  const backup = await page.evaluate((k) => localStorage.getItem(`${k}-unreadable`), STORE)
  ok(backup === BROKEN, 'C: unreadable value copied to backup key before writes')
  const txt = await page.locator('.storage-warning').innerText()
  ok(/A copy of your previous saved data was kept in this browser\. You're setting up a new workspace\./.test(txt), 'C: backed-up wording describes setup during onboarding')
  ok(await page.locator('[data-sonner-toast]').count() === 0, 'C: no persistent store-read toast')
  await completeAuth(page)
  await page.fill('#onboardName', 'Ada Lovelace')
  await page.locator('.setup-done').click()
  await page.waitForSelector('.launch-ready')
  await page.locator('.enter-learnx').click()
  await page.waitForSelector('.home-screen')
  const state = await page.evaluate((k) => ({ backup: localStorage.getItem(`${k}-unreadable`), json: JSON.parse(localStorage.getItem(k)) }), STORE)
  ok(state.backup === BROKEN, 'C: recovery copy byte-for-byte intact after onboarding')
  ok(state.json.onboardingComplete === true && state.json.profile.name === 'Ada Lovelace', 'C: fresh workspace persisted through the guard')
  const warn = page.locator('.storage-warning[role="alert"]')
  ok(await warn.count() === 1, 'C: warning remains in main app')
  const mainTxt = await warn.innerText()
  ok(/You're using a new workspace\./.test(mainTxt), 'C: backed-up wording describes using the new workspace in main app')
  ok(!/empty workspace|setting up/.test(mainTxt), 'C: main-app warning no longer claims an empty/setting-up workspace')
  await page.evaluate(() => { const m = document.querySelector('.main-column'); m.scrollTop = m.scrollHeight })
  await page.waitForTimeout(300)
  const box = await warn.boundingBox()
  ok(!!box && box.y >= 0 && box.y < 844, 'C: warning sticky-visible after scrolling main app to bottom')
  await page.screenshot({ path: path.join(shots, 'C-main-scrolled.png') })
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- D. valid existing data ----------
console.log('== D valid existing data ==')
{
  const { context, page } = await newPage({ width: 390, height: 844 })
  await page.goto(URL_)
  await page.waitForSelector('.launch-welcome')
  await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ onboardingComplete: true, profile: { name: 'Grace Hopper' }, notes: [], sessions: [] })), STORE)
  await page.reload()
  await page.waitForSelector('.home-screen')
  ok(await page.locator('.storage-warning').count() === 0, 'D: no warning for valid data')
  const name = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).profile.name, STORE)
  ok(name === 'Grace Hopper', 'D: valid stored data intact')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- E. backed-up warning accuracy across onboarding steps ----------
// The backed-up message must describe the actual state: "setting up" during
// onboarding (welcome/auth/setup/ready), "using" after entering the app —
// never the stale "empty workspace" claim once a workspace exists.
console.log('== E backed-up wording across onboarding steps ==')
for (const [w, h] of [[320, 568], [390, 844]]) {
  const { context, page } = await newPage({ width: w, height: h })
  await page.goto(URL_)
  await page.waitForSelector('.launch-welcome')
  await page.evaluate(([k, b]) => localStorage.setItem(k, b), [STORE, BROKEN])
  await page.reload()
  await page.waitForSelector('.launch-welcome')
  let txt = await noOverlapWarning(page, '.welcome-get-started', `E-${w} welcome`)
  ok(/You're setting up a new workspace\./.test(txt) && !/using a new workspace|empty workspace/.test(txt), `E-${w}: welcome wording = setting up (not empty/using)`)
  await page.locator('.welcome-get-started').click()
  await page.waitForSelector('.launch-auth')
  txt = await noOverlapWarning(page, '.auth-submit-button', `E-${w} auth`)
  ok(/setting up a new workspace/.test(txt), `E-${w}: auth wording = setting up`)
  await page.fill('#authEmail', 'ada@example.com')
  await page.fill('#authPassword', 'correct-horse-battery')
  await page.locator('.auth-submit-button').click()
  await page.waitForSelector('.launch-setup')
  await page.fill('#onboardName', 'Ada Lovelace')
  txt = await noOverlapWarning(page, '.setup-done', `E-${w} setup`)
  ok(/setting up a new workspace/.test(txt), `E-${w}: setup wording = setting up`)
  await page.screenshot({ path: path.join(shots, `E-setup-${w}.png`) })
  await page.locator('.setup-done').click()
  await page.waitForSelector('.launch-ready')
  txt = await noOverlapWarning(page, '.enter-learnx', `E-${w} ready`)
  ok(/setting up a new workspace/.test(txt), `E-${w}: ready wording = setting up (app not entered yet)`)
  await page.screenshot({ path: path.join(shots, `E-ready-${w}.png`) })
  await page.locator('.enter-learnx').click()
  await page.waitForSelector('.home-screen')
  txt = await page.locator('.storage-warning[role="alert"]').innerText()
  ok(/You're using a new workspace\./.test(txt) && !/empty workspace|setting up/.test(txt), `E-${w}: main-app wording = using (not empty/setting up)`)
  const backup = await page.evaluate((k) => localStorage.getItem(`${k}-unreadable`), STORE)
  ok(backup === BROKEN, `E-${w}: recovery copy intact after full flow`)
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

// ---------- F. blocked warning accuracy across onboarding steps ----------
console.log('== F blocked wording across onboarding steps ==')
{
  const { context, page } = await blockedPage(320, 568)
  await page.waitForSelector('.launch-welcome')
  let txt = await noOverlapWarning(page, '.welcome-get-started', 'F-320 welcome')
  ok(/Nothing will be saved this session, so the stored data stays untouched/.test(txt) && !/copy of your previous/.test(txt), 'F: welcome blocked wording truthful (no backup claimed)')
  await page.locator('.welcome-get-started').click()
  await page.waitForSelector('.launch-auth')
  txt = await noOverlapWarning(page, '.auth-submit-button', 'F-320 auth')
  ok(/Nothing will be saved this session/.test(txt), 'F: auth blocked wording truthful')
  await page.fill('#authEmail', 'ada@example.com')
  await page.fill('#authPassword', 'correct-horse-battery')
  await page.locator('.auth-submit-button').click()
  await page.waitForSelector('.launch-setup')
  await page.fill('#onboardName', 'Blocked Tester')
  txt = await noOverlapWarning(page, '.setup-done', 'F-320 setup')
  ok(/Nothing will be saved this session/.test(txt), 'F: setup blocked wording truthful')
  await page.locator('.setup-done').click()
  await page.waitForSelector('.launch-setup .onboarding-errors[role="alert"]')
  const after = await page.evaluate(([k, prev]) => [localStorage.getItem(k), localStorage.getItem(`${k}-unreadable`)], [STORE, PREV_BACKUP])
  ok(after[0] === BROKEN && after[1] === PREV_BACKUP, 'F: blocked DONE cannot advance; original + recovery copy unchanged')
  assert.deepEqual(page.trackErrors(), [])
  await context.close()
}

console.log(`\nf03-ui24-verify: ${passed} checks passed; screenshots in ${shots}`)
await browser.close()
